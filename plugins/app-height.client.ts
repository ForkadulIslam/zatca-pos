/**
 * Some mobile browsers keep the page taller than the visible area. The bottom
 * toolbar (or an old Android WebView) covers the end of the POS screen, so the
 * totals and the Pay button disappear.
 *
 * `window.innerHeight` reports that taller size. `visualViewport.height` reports
 * the part you can really see. We keep the visible height in --app-h and the
 * shell uses `h-[var(--app-h)]`, so the bottom of the screen always shows.
 */
export default defineNuxtPlugin(() => {
  const root = document.documentElement
  const viewport = window.visualViewport ?? null

  // A drop bigger than this while a field is focused is the on-screen keyboard.
  const KEYBOARD_DROP = 140

  let lastHeight = 0

  function isTyping() {
    const el = document.activeElement as HTMLElement | null
    if (!el) return false
    return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable
  }

  function applyHeight() {
    const height = Math.round(viewport ? viewport.height : window.innerHeight)
    if (height <= 0) return

    // Keep the layout steady while the keyboard is open or closing.
    if (lastHeight > 0 && lastHeight - height > KEYBOARD_DROP && isTyping()) return

    if (height !== lastHeight) {
      lastHeight = height
      root.style.setProperty('--app-h', `${height}px`)
    }
  }

  applyHeight()
  // Late layout changes (toolbars, fonts) can move the first measurement.
  window.setTimeout(applyHeight, 300)

  window.addEventListener('resize', applyHeight)
  window.addEventListener('orientationchange', applyHeight)
  // The bottom toolbar can show or hide without a window resize.
  viewport?.addEventListener('resize', applyHeight)
  viewport?.addEventListener('scroll', applyHeight)
})
