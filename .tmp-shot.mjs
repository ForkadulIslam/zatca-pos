import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const port = 9223
const proc = spawn(chrome, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  `--remote-debugging-port=${port}`,
  '--user-data-dir=C:/Users/HP/AppData/Local/Temp/cdp-purchase-profile',
  'about:blank'
], { stdio: 'ignore' })

const sleep = (ms) => new Promise(r => setTimeout(r, ms))

async function json(url) {
  const res = await fetch(url)
  return res.json()
}

let ws
let msgId = 0
const pending = new Map()
const errors = []

function send(method, params = {}) {
  const id = ++msgId
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
}

try {
  let targets
  for (let i = 0; i < 40; i++) {
    try {
      targets = await json(`http://127.0.0.1:${port}/json/list`)
      if (targets.length) break
    } catch {}
    await sleep(250)
  }
  const page = targets.find(t => t.type === 'page')
  ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise(r => ws.addEventListener('open', r, { once: true }))
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result)
    } else if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text)
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map(a => a.value ?? a.description ?? '').join(' '))
    }
  })

  await send('Runtime.enable')
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1250, deviceScaleFactor: 1, mobile: false })

  await send('Page.navigate', { url: 'http://localhost:3001/login' })
  await sleep(4000)

  await send('Runtime.evaluate', {
    expression: `localStorage.setItem('zatca_pos_auth', JSON.stringify({
      access_token: 'test-token',
      expires_at: Date.now() + 3600000,
      user: { id: 1, name: 'Test Admin', role: 'company', login_id: 'test', company_id: 1 }
    }))`
  })

  await send('Page.navigate', { url: 'http://localhost:3001/admin/purchase' })
  await sleep(6000)

  const title = await send('Runtime.evaluate', { expression: 'document.body.innerText.slice(0, 500)', returnByValue: true })
  console.log('BODY:', title.result.value)
  console.log('ERRORS:', errors.length ? errors : 'none')

  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  writeFileSync('.tmp-purchase.png', Buffer.from(shot.data, 'base64'))
  console.log('screenshot saved')
} catch (error) {
  console.error('FAILED', error.message, errors)
  process.exitCode = 1
} finally {
  try { ws?.close() } catch {}
  proc.kill()
}
