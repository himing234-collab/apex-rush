// Only the web build includes the film. The offline game has no network dependency.
export function installPlayer({canOpen, quiet, restore}) {
  const get = id => document.getElementById(id)
  const box = get('cinema')
  const video = get('film')
  const trigger = get('watch')
  const play = get('film-start')
  const error = get('film-error')
  const source = './media/limit-jp.mp4'
  const compact = './media/limit-mobile.mp4'
  const fragment = '#trailer'
  let fallback = false

  function start() {
    play.hidden = true
    video.play().catch(e => {
      // A direct link without a user gesture may not auto-play with audio.
      if (box.open && !video.error && e.name !== 'AbortError') play.hidden = false
    })
  }
  function show() {
    if (box.open || !canOpen()) return
    quiet()
    box.showModal()
    error.hidden = true
    fallback = false
    video.poster = './assets/poster.jpg'
    video.src = (matchMedia('(max-width: 900px)').matches || navigator.connection?.saveData)
      ? compact : source
    video.focus({preventScroll: true})
    start()
  }
  function followLink() {
    if (location.hash === fragment) show()
    else if (box.open) box.close()
  }
  function resetLink() {
    if (location.hash === fragment) history.replaceState(null,'',location.pathname + location.search)
  }
  trigger.addEventListener('click', () => {
    if (!canOpen()) return
    if (location.hash !== fragment) history.replaceState(null,'',fragment)
    show()
  })
  video.addEventListener('playing', () => { play.hidden = true })
  video.addEventListener('error', () => {
    if (!box.open || !video.hasAttribute('src')) return
    if (!fallback) {
      fallback = true
      video.src = video.src.endsWith('limit-mobile.mp4') ? source : compact
      start()
    } else {
      play.hidden = true
      error.hidden = false
    }
  })
  play.addEventListener('click', start)
  get('back-to-game').addEventListener('click', () => box.close())
  box.addEventListener('click', e => { if (e.target === box) box.close() })
  box.addEventListener('keydown', e => e.stopPropagation())
  box.addEventListener('close', () => {
    video.pause()
    video.removeAttribute('src')
    video.removeAttribute('poster')
    video.load()
    play.hidden = true
    resetLink()
    restore()
    trigger.focus({preventScroll:true})
  })
  window.addEventListener('hashchange', followLink)
  followLink()
}
