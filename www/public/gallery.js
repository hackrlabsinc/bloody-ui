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
    onError: (error) => fail('The gallery stopped working. Reload the page to restart it.', error),
  })
  if (app) root.querySelector('picture').remove()
  else fail('This is a picture of the gallery, because your browser has neither WebGPU nor WebGL2 turned on.')
} catch (error) {
  fail('The gallery didn’t load. Reload the page to try again.', error)
}
