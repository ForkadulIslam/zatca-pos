import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const port = 9227
const base = 'http://localhost:3001'
const proc = spawn(chrome, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  `--remote-debugging-port=${port}`,
  '--user-data-dir=C:/Users/HP/AppData/Local/Temp/cdp-purchase-profile5',
  'about:blank'
], { stdio: 'ignore' })

const sleep = (ms) => new Promise(r => setTimeout(r, ms))
let ws, msgId = 0
const pending = new Map()
const errors = []

function send(method, params = {}) {
  const id = ++msgId
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
}
async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? 'eval failed')
  return res.result.value
}
async function waitFor(expression, timeoutMs = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try { if (await evaluate(expression)) return true } catch {}
    await sleep(500)
  }
  return false
}

try {
  const suppliers = await (await fetch('http://127.0.0.1:3000/api/suppliers')).json()
  if (!suppliers.some(s => s.supplier_code === 'SUP-UI')) {
    const res = await fetch('http://127.0.0.1:3000/api/suppliers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        supplier_code: 'SUP-UI', name: 'Test Supplier Co', vat_number: '300000000000003',
        street: 'King St', building: '1', city: 'Riyadh', postal: '12211',
        city_subdivision: 'Al Olaya', plot: '10', crn: '1010101010'
      })
    })
    console.log('supplier create HTTP', res.status)
  }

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
    } else if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text)
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map(a => a.value ?? a.description ?? '').join(' '))
    }
  })
  await send('Runtime.enable')
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1250, deviceScaleFactor: 1, mobile: false })

  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `try {
      if (location.origin === '${base}') {
        localStorage.setItem('zatca_pos_auth', JSON.stringify({
          access_token: 'test-token', expires_at: Date.now() + 3600000,
          user: { id: 1, name: 'Test Admin', role: 'company', login_id: 'test', company_id: 1 }
        }))
      }
    } catch (e) {}`
  })

  await send('Page.navigate', { url: `${base}/admin/purchase` })
  const ready = await waitFor(`location.pathname === '/admin/purchase' && !!document.querySelector('tbody tr')`)
  console.log('page ready:', ready, 'path:', await evaluate('location.pathname'))

  const hasSupplier = await waitFor(`[...document.querySelectorAll('select option')].some(o => o.textContent.includes('SUP-UI'))`)
  console.log('supplier option present:', hasSupplier)

  await evaluate(`(() => {
    const el = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.textContent.includes('SUP-UI')))
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
    setter.call(el, [...el.options].find(o => o.textContent.includes('SUP-UI')).value)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })()`)

  await evaluate(`(() => {
    const el = document.querySelector('tbody tr input[type="text"]')
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setter.call(el, 'Test product')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.focus()
  })()`)
  const suggestion = await waitFor(`!![...document.querySelectorAll('button')].find(b => b.textContent.includes('Test product') && b.closest('[class*="z-"]'))`)
  console.log('suggestion visible:', suggestion)
  await evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Test product') && b.closest('[class*="z-"]')).click()`)
  await sleep(800)

  await evaluate(`(() => {
    const select = document.querySelector('tbody tr select')
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
    setter.call(select, '4')
    select.dispatchEvent(new Event('change', { bubbles: true }))
    const numbers = document.querySelectorAll('tbody tr input[type="number"]')
    const inputSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    inputSetter.call(numbers[0], '2'); numbers[0].dispatchEvent(new Event('input', { bubbles: true }))
    inputSetter.call(numbers[1], '100'); numbers[1].dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  await sleep(800)

  console.log('line rows:', await evaluate(`[...document.querySelectorAll('tbody tr')].map(r => r.innerText.replace(/\\n/g, ' '))`))
  console.log('totals:', await evaluate(`document.body.innerText.split('\\n').filter(l => /^[0-9]+\\.[0-9]{2}$/.test(l.trim()))`))

  const shot1 = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync('.tmp-purchase-filled.png', Buffer.from(shot1.data, 'base64'))

  const clicked = await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'حفظ')
    if (!button) return false
    button.click()
    return true
  })()`)
  console.log('save clicked:', clicked)
  await sleep(4000)

  const body = await evaluate('document.body.innerText')
  console.log('success present:', body.includes('تم حفظ فاتورة الشراء'))
  console.log('banner:', body.split('\\n').filter(l => l.includes('PUR-') || l.includes('تم حفظ فاتورة')).slice(0, 3))
  console.log('ERRORS:', errors.length ? errors : 'none')

  const shot2 = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync('.tmp-purchase-saved.png', Buffer.from(shot2.data, 'base64'))
} catch (error) {
  console.error('FAILED', error.message, errors)
  process.exitCode = 1
} finally {
  try { ws?.close() } catch {}
  proc.kill()
}
