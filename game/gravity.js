import {GravityRace,events,goals,specs,tracks} from './gravityRace.js'
import {gravityScene} from './gravityScene.js'
import {makeLens} from './gbLens.js'
import {garage} from './gbStudio.js'
import {destinations} from './roamData.js'
import {mapHUD} from './gbTelemetry.js'
import {gridSound} from './gbSound.js'
import {capture,runReplay} from './gbReplay.js'

const {min,max,ceil,round,abs}=Math
const medal=['未上榜','铜牌','银牌','金牌']
const pad=n=>String(n).padStart(2,'0')
const fmt=n=>n.toFixed(2)+' s'
const key='apex-gravity-34'
const tags=['GRAND PRIX','FLOODLIGHT','NEON FOLD','ORBITAL','RED CANYON']
const hints=['倒计时最后 0.4 秒踩下油门，触发完美起步。','跟在对手身后吸收尾流，借青色加速带超车。','提前变线避障，或跟随破墙的对手穿过缺口。','攀升时保持 90 km/h 以上，入环前留好氮气。','对准中线，以 225 km/h 以上起跳。腾空时按漂移键完成桶滚。']
const btn=(act,text,cls='',extra='')=>`<button type="button" class="${cls}" data-gb="${act}" ${extra}>${text}</button>`
const arrow=`<svg viewBox="0 0 24 24"><path d="M8 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3"/></svg>`
export function installGravity({$,create,input,prefs,clearKeys,setMode,quit,audio,say,startAudio}){
 let laps=2
 const slot=()=>event+"-"+laps
 let recorder,review,previous,host,draw,studio,lens,race,event=0,id=0,state='',far=false,last=0,acc=0,drag=null,ready,loadIndex=0,inertia=0,records={}
 const panel=$('gbPanel'),hud=$('gbHud')
 hud.innerHTML=`<div id="gbTrack"><i id="gbBar"></i></div>
 <div id="gbHead"><div id="gbPos"><span id="gbRank">9</span><b> / 9</b></div><div class="gbLeg"><div id="gbStage"></div><span id="gbDelta"></span></div>
 <div id="gbTime"></div>${btn('cam','视角')}${btn('pause','Ⅱ','','aria-label="暂停"')}</div>
 <div id="gbGuide"></div><div id="gbCue"></div><div id="gbNotice"></div>
 <div id="gbSkill"><span id="gbPoints"></span><i id="gbMulti"></i><div><b id="gbStreak"></b></div></div>
 <canvas width="740" height="490" id="gbMap"></canvas>
 <div id="gbGauge"><div id="gbRPM"></div><div id="gbGear"></div><i id="gbSpeed">0</i> <small>KM/H</small>
 <div class="gbFuel"><span>N₂O</span><div><i id="gbNitro"></i></div><b id="gbTank"></b></div></div>`
 const motors=gridSound(audio)
 const mini=mapHUD($('gbMap'))
 const text=(name,value)=>{const elem=$(name);if(elem.textContent!==String(value))elem.textContent=value}
 try{
  const d=JSON.parse(localStorage.getItem(key)||'{}')
  if(specs[d.id])id=d.id
  if(events[d.event])event=d.event
  if([1,2,3].includes(d.laps))laps=d.laps
  records=d.records||{};far=!!d.far
 }catch{}
 function save(){try{localStorage.setItem(key,JSON.stringify({id,far,laps,event,records}))}catch{}}
 function screen(next){
  if(next!=='race'&&next!=='pause')motors.close()
  state=next;clearKeys();drag=null
  host?.renderer.setAnimationLoop(null)
  setMode(next==='race'?'gravity':'grid')
  panel.dataset.place=state
  panel.hidden=next==='race';hud.hidden=next!=='race'
  audio.pause(next!=='race')
  if(next==='race'){last=performance.now();acc=0;host.renderer.setAnimationLoop(frame)}
 }
 function ensure(){
  return ready??=create().then(w=>{
   host=w;w.resize(prefs.quality);lens=makeLens(host.renderer);studio=garage(host,lens)
  })
 }
 const cls=(b,test)=>{b.classList.toggle('chosen',test);b.setAttribute('aria-pressed',String(test))}
 function refresh(){
  const a=destinations[id],p=specs[id],r=records[slot()]
  panel.querySelectorAll('.gbRace').forEach((b,i)=>cls(b,i===event))
  panel.querySelectorAll('.gbCar').forEach((b,i)=>cls(b,i===id))
  panel.style.setProperty('--gbAccent',a.accent)
  text('gbDescription',laps+' 圈 · '+(tracks[event].LAP*laps/1000).toFixed(1)+' km　'+['综合赛','夜场追逐','楼群折叠','每圈双环','每圈双跳'][event]+'　'+(r?.medal?medal[r.medal]:''))
  
  panel.querySelectorAll('.lapPick').forEach((b,i)=>cls(b,i+1===laps))
  text('gbPB',r?fmt(r.time):'—')
  text('gbTarget',fmt(goals(event,laps)[0]))
  text('gbTitle',a.model);text('gbType',p.title+'　/　'+a.body)
  text('gbIndex',pad(id+1)+'  /  09')
  $('gbStats').innerHTML=[['极速',p.top/80,round(p.top*3.6)],['加速',p.accel/30,p.accel],['抓地',p.grip/100,p.grip],['氮气',p.nitro/100,p.nitro],['漂移',p.drift/100,p.drift]].map(([label,n,v])=>`<span>${label}<b>${v}</b><i style="--n:${n*100}%"></i></span>`).join('')
 }
 function fail(err){console.error(err);ready=null;exit();say('未能启动 3D 车库，请检查 WebGL 2')}
 function menu(){
  screen('menu')
  panel.innerHTML=`<div class="gbStudio">
   <div class="gbBrand"><svg viewBox="0 0 50 32"><path d="M0 31 18 1H29L11 31ZM16 31 34 1H43L25 31ZM30 31 43 10 50 31H41L40 26 37 31Z"/></svg><b>APEX RUSH</b><small>　/　3.4</small></div>
   <div class="gbNav">${WITH_TRAILER?'<button class="filmLink">▶ 预告片 ×2</button>':''}${btn('help','驾驶指南')}${btn('exit','主菜单 ↗')}</div>
   <aside class="gbRail">
    <div class="gbWord"><svg viewBox="0 0 352 105" aria-label="逆重力"><g transform="translate(23,1) skewX(-12)" fill="#eefaff" fill-rule="evenodd"><path transform="translate(0,0)" d="M2 3H19L26 24H10ZM2 34H25V75L35 84H104L96 98H29L17 89L1 102V83L10 76V48H2ZM34 0H52L58 12H44ZM78 0H96L87 12H70ZM29 15H102L96 28H73V53H83V33H98V65H73L62 79H40L54 65H32V33H47V53H57V28H29Z"/><path transform="translate(112,0)" d="M10 6L95 1L89 12L59 14V18H101L96 29H59V33H94V68H59V72H94V82H59V86H102L96 98H-1V86H42V82H7V72H42V68H7V33H42V29H0V18H42V15L10 17ZM23 42V46H42V42ZM23 54V59H42V54ZM59 42V46H78V42ZM59 54V59H78V54Z"/><path transform="translate(224,0)" d="M36 1H56L55 20H100L93 89L82 99H52L58 83H74L80 36H53L48 63L20 99H-3L29 56L33 36H2L7 20H35Z"/></g></svg></div><div class="gbKicker">GRAVITY BREAK　 /　 <b>逆重力杯</b></div>
    <div class="gbList">${events.map(([name,start,end],i)=>btn('e'+i,`<small>${i===0?'GP':pad(i)}</small><strong>${name}</strong><span>${(end/1000).toFixed(1)} km</span>`,'gbRace')).join('')}</div>
    <div class="lapSet">圈数　${[1,2,3].map(n=>btn('l'+n,n+' 圈','lapPick')).join('')}</div>
    <div class="gbBests">金牌 <b id="gbTarget"></b>　 最佳 <b id="gbPB"></b></div>
    <p id="gbDescription"></p>
   </aside>
   <div id="gbTurn" aria-label="拖动旋转赛车，滚轮缩放，双击复位"></div>
   <div class="gbInfo"> <div class="gbModel">${btn('prev',arrow,'','aria-label="上一辆"')}<div><b id="gbTitle"></b><small id="gbType"></small></div>${btn('next',arrow,'','aria-label="下一辆"')}</div>
    <div id="gbStats"></div></div>
   <div class="gbGarageFoot"><div class="gbMeta"><b>选择赛车　 <span id="gbIndex"></span></b><small>拖动旋转　 /　 左右换车　 /　 上下选赛道</small></div>
   <div class="gbGrid">${destinations.map((v,i)=>btn('c'+i,`<img alt=""><span>${v.model.split(' ')[1]}</span>`,'gbCar',`aria-label="${v.model}"`)).join('')}
   ${btn('go','发车 '+arrow,'gbPrimary')}</div></div>
   <span id="gbWarm">正在集结车队…</span></div>`
  refresh()
  ensure().then(()=>{
   if(state!=='menu')return
   $('gbWarm').hidden=true
   const thumbs=panel.querySelectorAll('.gbCar img')
   last=performance.now();loadIndex=0
   host.renderer.setAnimationLoop(now=>{
    if(state!=='menu')return
    const dt=min(.083,max(0,(now-last)/1000));last=now
    if(loadIndex<9){thumbs[loadIndex].src=studio.thumbnail(loadIndex);loadIndex++}
    if(!drag&&abs(inertia)>.0001){studio.orbit(inertia*dt,0);inertia*=Math.exp(-6*dt)}
    studio.draw(id,dt,!!drag)
   })
  }).catch(fail)
 }
 async function start(){
  if(state==='load')return
  startAudio();audio.menu();screen('load');save()
  panel.innerHTML='<div class="gbBoot"><b>APEX RUSH</b>　 /　赛道准备中</div>'
  try{
   await ensure()
   await new Promise(requestAnimationFrame)
   if(state!=='load')return
   host.resize(prefs.quality)
   if(draw?.event!==event){
    draw?.dispose()
    draw=gravityScene(host,lens,tracks[event])
   }
   race=new GravityRace(event,id,laps);recorder=capture();previous=records[slot()]
   draw(race,0,far);screen('race');update();audio.event('count')
  }catch(err){fail(err)}
 }
 function exit(){
  state='';motors.close();save();panel.hidden=hud.hidden=true;quit()
  if(location.hash==='#race')history.replaceState(null,'',location.pathname+location.search)
 }
 function help(){
  screen('help');panel.innerHTML=`<article class="gbCard"><em>DRIVER BRIEF　 /　 逆重力杯</em><h1>驾驶指南</h1>
  <p>每条赛道可选 1–3 圈，按数字键或点击选择。WASD 或方向键驾驶，Shift 喷射，空格漂移。最后 0.4 秒再按下油门，可完美起步。手机横屏使用左右按键和踏板。</p>
  <p>贴近前车吸收尾流，变线超车。入弯时按住转向和漂移，出现「松开喷射」后放开漂移键。青色箭头补充氮气，撞击会中断连击。</p>
  <p>环道保持 90 km/h 以上。断桥前回到中线并超过 225 km/h，起跳瞬间按漂移键桶滚，成功落地补回 35 点氮气。</p>
  <p>名次按过线顺序计算，奖牌看完赛时间。C 切换视角，Esc 暂停，R 重新发车。</p>${btn('menu','回到车库','gbPrimary')}</article>`
 }
 function stop(done=false){
  screen(done?'result':'pause')
  const best=previous,pb=done&&(!best||race.t<best.time)
  if(pb){
   records[slot()]={time:race.t,medal:race.medal,splits:race.splits.map(r=>r.time)}
   save()
  }
  const numbers=[['用时',fmt(race.t)],['极速',round(race.maxSpeed*3.6)+' km/h'],['超车',race.passes+' 次'],['漂移',round(race.driftMeters)+' m'],['连击','×'+race.maxCombo],['积分',race.score]]
  const list=race.splits.map((v,i)=>{
   let gap=v.time-best?.splits?.[i]-(race.splits[i-1]?.time||0)+(best?.splits?.[i-1]||0)
   return `<div><span>${'第 '+(i+1)+' 圈'}</span><b>P${v.place}</b><span>${fmt(v.time-(race.splits[i-1]?.time||0))}</span><i style="color:${gap>0?'#ff9f74':'#69f9dc'}">${Number.isFinite(gap)?(gap>0?'+':'')+gap.toFixed(2):'—'}</i></div>`
  }).join('')
  panel.innerHTML=`<article class="gbCard"><em>${tags[event]}　 /　 ${destinations[id].model}</em>
   <h1>${done?(race.place===1?'冠军':'第 '+race.place+' 名'):'比赛暂停'}<small>${done?medal[race.medal]+(pb?'　个人新纪录':''):'P'+race.place+' / 9'}</small></h1>
   <div class="gbNumbers">${numbers.map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join('')}</div>
   ${list?'<div class="gbSplits">'+list+'</div>':''}
   <p>金 / 银 / 铜　${goals(event,laps).map(t=>t.toFixed(2)).join('　/　')} 秒　 ·　 复位 ${race.failures} 次</p>
   <div class="gbChoices">${done?btn('replay','观看回放 ▶'):''}${done?'':btn('resume','继续比赛','gbPrimary')}${btn('go','重新发车',done?'gbPrimary':'')}${btn('menu','换车 / 选赛道')}${btn('exit','主菜单')}</div></article>`
 }
 function update(){
  const p=race.p,s=p.s,c=race.count,t=race.t,v=round(p.v*3.6)
  text('gbRank',race.place)
  text('gbStage',(p.completed+1)+'/'+laps+' 圈　'+(event?events[event][0]:s<420?'夜场争位':s<880?'折叠都市':s<1350?'垂直环道':s<1960?'断桥飞跃':s<2450?'港湾回头弯':s<3170?'海底隧道':s<4200?'悬索大桥':s<4704?'末弯':p.completed+1<race.laps?'过线':'终点冲刺')+'  ·  '+ceil(max(0,race.end-s))+' M')
  text('gbTime',pad(Math.floor(t/60))+':'+(t%60).toFixed(2).padStart(5,'0'))
  text('gbSpeed',v);text('gbGear',p.gear)
  $('gbNitro').style.width=p.gas+'%';text('gbTank',round(p.gas))
  $('gbRPM').style.setProperty('--rpm',min(100,p.rpm*100)+'%')
  $('gbBar').style.width=100*(p.completed+(s-race.start)/(race.end-race.start))/race.laps+'%'
  text('gbPoints',race.score+' PTS');text('gbMulti',race.combo?'×'+race.combo:'')
  $('gbStreak').style.width=(race.comboTime*25)+'%'
  const split=race.splits.at(-1),best=records[slot()]
  if(split&&t-split.time<2.25){
   const gap=split.time-best?.splits?.[race.splits.length-1]
   text('gbDelta',Number.isFinite(gap)?'累计 '+(gap>0?'+':'')+gap.toFixed(2)+' s':'累计 '+fmt(split.time))
  }else text('gbDelta',p.completed&&t-split.time<5?'上圈 '+fmt(split.time-(race.splits.at(-2)?.time||0)):best?'PB  '+fmt(best.time):'P'+race.place+'  /  '+tags[event])
  const lip=race.track.jump(s),loop=race.track.loop(s)
  const turn=race.track.turns.find(([a,b])=>b>s+21&&a<s+max(70,p.v*1.38))
  let guide=''
  if(p.fall)guide=race.note
  else if(s>=lip&&p.air>0)guide=p.spin?'360°　/　桶滚':'按漂移键桶滚'
  else if(s>lip-220&&s<lip)guide='中线起跳　'+ceil(lip-s)+' m　·　225+ km/h'
  else if(s>loop-37&&s<loop+360)guide=(s>loop+140&&s<loop+260?'倒挂　 /　':'磁轨　 /　')+'保持 90+ km/h'
  else if(turn&&turn[0]<race.end)guide=(turn[2]>0?'↱ 右弯':'↰ 左弯')+(turn[0]>s?'　'+ceil(turn[0]-s)+' m':'')
  else if(race.end-s<125)guide=(p.completed+1<race.laps?'下一圈　 /　':'冲线　 /　')+ceil(race.end-s)+' m'
  text('gbGuide',c||t<.55?'':guide)
  text('gbCue',c?ceil(c):t<.55?'GO':'')
  $('gbCue').classList.toggle('green',c<.4)
  text('gbNotice',c?(c<.4?'现在加速！':'倒计时变绿时按油门'):p.fall?'':p.slide>16?'松开漂移键喷射':p.drift>.22?'漂移　'+round(p.slide)+' m':race.until>t?race.note:p.draft>.34?'尾流回充':p.boost?'氮气喷射':v<2?'按 W 或 ↑ 加速':'')
  mini(race)
 }
 function frame(now){
  if(state!=='race')return
  const dt=min(.12,max(0,(now-last)/1000)),k=input(),before=race.count,p=race.p,hit=p.hit,gear=p.gear,passes=race.passes,air=p.air
  last=now;acc+=dt
  while(acc>=1/120&&!p.finish){race.tick(1/120,k);recorder.take(race);acc-=1/120}
  if(ceil(before)!==ceil(race.count))audio.event(race.count?'count':'go')
  if(!hit&&p.hit)audio.event('impact',{part:'front',intensity:.5})
  if(air>0&&p.landing>.5)audio.event('impact',{part:'front',intensity:.26})
  if(gear<p.gear)audio.event('shift')
  if(race.passes>passes)audio.event('pass')
  audio.update(dt,p.v,p.rpm,k.accel&&!p.air?1:.11,p.drift,p.boost||p.burst>0,p.s>415&&p.s<839?.54:0)
  motors.frame(race);draw(race,dt,far);update()
  if(p.finish)stop(true)
 }
 function action(a){
  if(!state||state==='load')return
  if(a==='exit')exit()
  else if(a==='replay'){
   screen('replay')
   review=runReplay({host,draw,tape:recorder.tape(),panel,audio,startAudio,onEnd:()=>{review=null;stop(true)}})
  }
  else if(a==='go')start()
  else if(a==='resume')screen('race')
  else if(a==='pause')stop()
  else if(a==='cam'){far=!far;save()}
  else if(a==='menu')menu()
  else if(a==='help')help()
  else if(state==='menu'){
   if(/^l[123]$/.test(a)){laps=+a[1]}
   if(/^e\d$/.test(a))event=+a[1]
   if(/^c\d$/.test(a))id=+a[1]
   if(a==='prev'||a==='next')id=(id+(a==='prev'?8:1))%9
   if(!a.startsWith('e')){inertia=0;studio?.reset()}
   refresh();audio.event('click')
  }
 }
 panel.addEventListener('pointerdown',e=>{
  if(e.target.id!=='gbTurn'||!studio)return
  e.target.setPointerCapture(e.pointerId);inertia=0;drag={x:e.clientX,y:e.clientY,id:e.pointerId}
 })
 panel.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=(e.clientX-drag.x)*.012
  studio.orbit(dx,(e.clientY-drag.y)*.01);inertia=min(4,max(-4,dx*19))
  drag.x=e.clientX;drag.y=e.clientY
 })
 panel.addEventListener('lostpointercapture',()=>{drag=null})
 panel.addEventListener('dblclick',e=>{if(e.target.id==='gbTurn'){studio?.reset();inertia=0}})
 panel.addEventListener('wheel',e=>{if(e.target.id==='gbTurn'){e.preventDefault();studio?.zoom(e.deltaY*.002)}},{passive:false})
 document.addEventListener('click',e=>{const b=e.target.closest('[data-gb]');if(b){b.blur();action(b.dataset.gb)}})
 window.addEventListener('blur',()=>{if(state==='race')stop();else review?.blur()})
 window.addEventListener('resize',()=>review?.resize())
 return {menu,get active(){return !!state},key(c){
  if(state==='replay'){
   if(c==='Escape')$('gbLeave').click()
   if(c==='Space'||c==='KeyP'||c==='Enter')review.toggle()
   if(c==='KeyC')review.view()
   return
  }
  if(c==='Escape'||c==='KeyP')action(state==='race'?'pause':state==='pause'?'resume':state==='help'?'menu':'exit')
  else if(c==='Enter')action(state==='pause'?'resume':state==='race'?'cam':state==='help'?'menu':'go')
  else if(c==='KeyR')action('go')
  else if(c==='KeyC')action('cam')
  else if(state==='menu'&&/^Digit[123]$/.test(c))action('l'+c.at(-1))
  else if(state==='menu'&&['ArrowLeft','ArrowRight'].includes(c))action(c==='ArrowRight'?'next':'prev')
  else if(state==='menu'&&['ArrowUp','ArrowDown'].includes(c))action('e'+((event+(c==='ArrowUp'?4:1))%5))
 }}
}
