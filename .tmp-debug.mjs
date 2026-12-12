import { spawn } from 'node:child_process'

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const port = 9226
const proc = spawn(chrome, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  `--remote-debugging-port=${port}`,
  '--user-data-dir=C:/Users/HP/AppData/Local/Temp/cdp-purchase-profile4',
  'about:blank'
], { stdio: 'ignore' })

const sleep = (ms) => new Promise(r => setTimeout(r, ms))
let ws, msgId = 0
const pending = new Map()
const logs = []

function send(method, params = {}) {
  const id = ++msgId
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
}
async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  return res.result.value
}

try {
  let targets
  for (let i = 0; i < 40; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      if (targets.length) break
    } catch {}
    await sleep(250)
  }
  ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl)
  await new Promise(r => ws.addEventListener('open', r, { once: true }))
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result)
    } else if (msg.method === 'Runtime.consoleAPICalled') {
      logs.push(msg.params.type + ': ' + msg.params.args.map(a => a.value ?? a.description ?? '').join(' '))
    }
  })
  await send('Runtime.enable')
  await send('Page.enable')
  await send('Page.navigate', { url: 'http://localhost:3001/login' })
  await sleep(4000)
  await evaluate(`localStorage.setItem('zatca_pos_auth', JSON.stringify({
    access_token: 'test-token', expires_at: Date.now() + 3600000,
    user: { id: 1, name: 'Test Admin', role: 'company', login_id: 'test', company_id: 1 }
  }))`)
  await send('Page.navigate', { url: 'http://localhost:3001/admin/purchase' })
  await sleep(7000)

  console.log('apiBase:', await evaluate('window.__NUXT__?.config?.public?.apiBase'))
  console.log('selects:', await evaluate(`[...document.querySelectorAll('select')].map(s => s.options.length + ':' + [...s.options].map(o => o.textContent.trim()).join('|'))`))
  console.log('body:', (await evaluate('document.body.innerText')).slice(0, 1200))
  console.log('logs:', logs.slice(-12))
} catch (error) {
  console.error('FAILED', error.message)
} finally {
  try { ws?.close() } catch {}
  proc.kill()
}
