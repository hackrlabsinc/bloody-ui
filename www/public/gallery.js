import { start } from '/web/host.js'

const root = document.querySelector('#gallery')
const notice = document.querySelector('#notice')

function fail(message, error) {
  if (error) console.error(error)
  notice.textContent = message
  notice.hidden = false
}

try {
  const app = await start(root, {
    wasm: '/gallery.wasm',
    name: 'gallery',
    fonts: { sans: 'Inter', mono: 'Geist Mono' },
    isDark: !matchMedia('(prefers-color-scheme: light)').matches,
    minWidth: 640,
    onError: (error) => fail('The gallery crashed. Reload to restart it.', error),
  })
  if (app) root.querySelector('picture').remove()
  else fail('This is just a screenshot. The real one needs WebGPU or WebGL2.')
} catch (error) {
  fail('The gallery didn’t load. Try reloading.', error)
}
