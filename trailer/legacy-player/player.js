// Only the web build includes the film. The offline game has no network dependency.
export function installPlayer({canOpen, quiet, restore}) {
  const get = id => document.getElementById(id)
  const box = get('cinema')
  const video = get('film')
  const trigger = get('watch')
  const play = get('film-start')
  const error = get('film-error')
  let source,compact
  const requested = () => ({'#trailer':'gravity','#gravity':'gravity','#storm':'storm'})[location.hash]
  let opener=trigger,previous=''
  let fallback = false

  function start() {
    play.hidden = true
    video.play().catch(e => {
      // A direct link without a user gesture may not auto-play with audio.
      if (box.open && !video.error && e.name !== 'AbortError') play.hidden = false
    })
  }
  function show() {
    const film=requested()
    if (!film) return
    if (!box.open) {
      if (!canOpen()) return
      quiet()
      box.showModal()
    }
    const storm=film==='storm'
    const title=storm?'风暴':'逆重力'
    get('film-title').textContent=title
    box.querySelector('.film-name small').textContent=storm?'玩法预告　/　00:56':'概念预告　/　01:12'
    get('other-film').href=storm?'#gravity':'#storm'
    get('other-film').textContent=storm?'切换《逆重力》':'切换《风暴》'
    get('film-hd').href='https://github.com/himing234-collab/apex-rush/releases/download/'+(storm?'v3.0.0/APEX-RUSH-3.0-Storm':'gravity-break-race/APEX-RUSH-Gravity-Break')+'-1440p60.mp4'
    video.setAttribute('aria-label','APEX RUSH '+title)
    source='./media/'+film+'.mp4'
    compact='./media/'+film+'-mobile.mp4'
    error.querySelector('a').href=source
    video.poster='./assets/'+film+'.jpg'
    error.hidden = true
    fallback = false

    video.src = (matchMedia('(max-width: 900px)').matches || navigator.connection?.saveData)
      ? compact : source
    video.focus({preventScroll: true})
    start()
  }
  function followLink() {
    if (requested()) show()
    else if (box.open) box.close()
  }
  function resetLink() {
    if (requested()) history.replaceState(null,'',location.pathname + location.search + previous)
  }
  document.addEventListener('click', e => {
    const link=e.target.closest('#watch,#stormWatch,.filmLink')
    if(!link)return
    opener=link
    previous=location.hash==='#race'?'#race':''
    const fragment=link.id==='stormWatch'?'#storm':'#gravity'
    if (!canOpen()) return
    if (location.hash !== fragment) history.replaceState(null,'',fragment)
    show()
  })
  video.addEventListener('playing', () => { play.hidden = true })
  video.addEventListener('error', () => {
    if (!box.open || !video.hasAttribute('src')) return
    if (!fallback) {
      fallback = true
      video.src = video.src.endsWith('-mobile.mp4') ? source : compact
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
    opener.focus({preventScroll:true})
  })
  window.addEventListener('hashchange', followLink)
  followLink()
}
