import {installGravity} from './gravity.js'
import {installRoam} from './roam.js'
import {Race,Track,races,clamp,disciplines,setups} from './race'
import {pad,stamp,delta,register,record,medal,splits,goal,grid} from './records'
import {loadTrial} from './trial'
import {icon,drawIcons} from './icons'
import {AudioRig} from './sound'
import {World} from './world'
import sky from './sky.webp'
import palm from './palm.webp'
import road from './road.webp'

const $=id=>document.getElementById(id),btn=name=>document.querySelector('[data-action="'+name+'"]'),all=sel=>[...document.querySelectorAll(sel)]
let trial=null,photo=null,tempSetup=0,launchPress=0,wasDown=false,acc=0,splitMessage=0
const STEP=1/120
const colors=[['日冕黄',0xffb500],['熔岩红',0xf42128],['冰川蓝',0x1199fa],['紫电',0x903cf7],['月光银',0xc7d6e4],['曜石黑',0x161723]]
const prefs={id:0,paint:0,quality:1,fx:78,music:42,mute:false,radio:true,cam:0,mode:0,setup:0,ghost:1}
try{
 const old=JSON.parse(localStorage.getItem('apex-sol-1')||'{}')
 const saved=JSON.parse(localStorage.getItem('apex-sol-2')||'{}')
 for(const k of Object.keys(prefs))prefs[k]=saved[k]??old[k]??prefs[k]
}catch{}
for(const k of ['id','mode','cam','quality','paint','setup','ghost'])if(!Number.isInteger(prefs[k])||prefs[k]<0||prefs[k]>(k==='paint'?5:k==='ghost'?1:2))prefs[k]=0
function save(){try{localStorage.setItem('apex-sol-2',JSON.stringify(prefs))}catch(e){}}
const audio=new AudioRig()
let mode='menu',dialog='',world,track,race,launch=0,t0=0,busy=false,started=false,bonus=0,noticeId,drag=0,moved=0,paused=false,choice=0
const keys=new Set(),touch=new Map()
function say(text){$('notice').textContent=text;$('notice').style.opacity=1;clearTimeout(noticeId);noticeId=setTimeout(()=>$('notice').style.opacity=0,1680)}
function setMode(m){document.body.dataset.mode=mode=m;$('notice').style.opacity=0}
function setRoute(d=0){
 prefs.id=(prefs.id+d+3)%3
 let r=races[prefs.id]
 const stats=record(prefs.mode,prefs.id)
 $('rnum').title=stats.best?'最佳成绩 '+stamp(stats.best):'暂无纪录'
 all('[data-action=event]').forEach((b,i)=>{b.classList.toggle('chosen',i===prefs.mode);b.setAttribute('aria-pressed',i===prefs.mode)})
 btn('play').querySelector('strong').textContent=['开始竞速','挑战幽灵','开始穿流'][prefs.mode]
 btn('routes').title='赛道选择与成绩'
 $('routedetail').textContent=stats.best?'PB  '+stamp(stats.best):'赛道总览'
 $('rname').textContent=r.name
 $('rnum').textContent='0'+(prefs.id+1)+' / 03'
 $('rinfo').textContent=r.eng+'　·　'+(r.len/1000).toFixed(1)+' KM　·　'+r.ease
 save()
}
function sound(){
 const play=prefs.radio&&!prefs.mute&&prefs.music>0&&started
 btn('mute').innerHTML=icon(prefs.mute?'off':'volume')
 $('musicstate').innerHTML=icon(play?'pause':'play')
 $('radio').classList.toggle('on',play)
 audio.setVolume(prefs.mute?0:prefs.fx/100,play?prefs.music/100:0)
 save()
}
$('revs').innerHTML='<i></i>'.repeat(21)
const roaming=installRoam({
 $,prefs,audio,input,press:code=>keys.add(code),clearKeys,setMode,say,sound,save,quit,
 startAudio,create:async()=>{if(!world)world=await World.create($('world'),[sky,palm,road]);return world}
})
const gravity=installGravity({$,prefs,clearKeys,setMode,input,quit,audio,startAudio,say,create:async()=>{if(!world)world=await World.create($('world'),[sky,palm,road]);return world}})
drawIcons();setRoute();sound()
if(location.hash==='#race'||(!WITH_TRAILER&&!location.hash))gravity.menu()
if(location.hash==='#explore')roaming.open()
if (WITH_TRAILER) {
 const {installPlayer} = require('./pages/player.js')
 installPlayer({
  canOpen: () => (mode === 'menu'||(gravity.active&&$('gbPanel').dataset.place==='menu')) && !dialog && !busy,
  quiet: () => { clearKeys(); audio.setVolume(0,0) },
  restore: sound
 })
}
$('paint').innerHTML=colors.map(([name,hex],i)=>'<button title="'+name+'" aria-label="'+name+'" class="swatch" data-action="swatch" data-i="'+i+'" style="background:#'+hex.toString(16).padStart(6,'0')+'"></button>').join('')
const revs=all('#revs i')
function swatch(i){
 choice=i
 $('cname').textContent=colors[i][0]
 all('.swatch').forEach((el,k)=>el.classList.toggle('active',k===i))
 world.car.setColor(colors[i][1])
}

function setup(i){
 tempSetup=i
 $('maxv').textContent=Math.floor(setups[i].max*3.6)+' KM/H'
 $('tunedesc').textContent=setups[i].hint
 all('.tunes button').forEach((b,k)=>b.classList.toggle('selected',k===i))
}
function open(which,html,canClose=true){
 dialog=which
 $('home').inert=$('garage').inert=$('hud').inert=true
 $('dialog').hidden=false;$('x').hidden=!canClose
 $('popup').dataset.type=which
 $('content').innerHTML=html
 $('popup').scrollTop=0
}
function hide(){
 $('home').inert=$('garage').inert=$('hud').inert=false
 dialog='';$('dialog').hidden=true
}
function routes(){open('routes',grid(prefs.mode,prefs.id))}

function heading(k,t){return '<div class="kicker">'+k+'</div><h1>'+t+'</h1>'}
function action(id,label,cls='alt'){return '<button class="'+cls+'" data-action="'+id+'">'+label+'</button>'}
function row(a,b){return '<div class="row"><span>'+a+'</span><div>'+b+'</div></div>'}
function guide(){
 const rows=[['开放世界 / 穿越门','E'],['探索地图 / 切换世界','M','Tab'],['油门 / 刹车','W S','↑ ↓'],['向左 / 向右','A D','← →'],['氮气加速','Shift'],['手刹漂移','Space'],['切换视角 / 摄影','C','F'],['暂停 / 继续','Esc','P'],['重新开始','R']]
 open('guide',heading('DRIVING SCHOOL','操作指南')+
 rows.map(([label,...values])=>row(label,values.map(group=>group.split(' ').map(v=>'<kbd>'+v+'</kbd>').join('')).join('　/　'))).join('')+
 '<p><b>九界穿越</b>　在主菜单选择开放世界。沿导航收集地标，或点击地图任意位置设路标。长按 S 倒车，按 R 回到公路。靠近穿越门按 E 前往下一站。</p>'+
 '<p><b>完美起步</b>　起跑灯条进入绿色区域再按住油门，获得额外初速和氮气。提前给油可以正常起步。</p>'+
 '<p><b>攻弯与超车</b>　提前转向，按手刹甩尾，松开后稳住车身结算漂移。跟在前车后方 6–29 米可吸尾流。氮气耗尽后先松开，蓄能过刻度再按。</p>'+
 '<p><b>'+disciplines[prefs.mode].name+'</b>　'+disciplines[prefs.mode].desc+' 点击主菜单的赛道名可查看奖牌和最佳成绩。</p>'+
 '<p><b>车身磨损</b>　碰撞会留下分区划痕和凹痕，右下角显示累计车损。超过 12% 后动力和极速逐渐下降，重开或换场自动修复。按 F 可以绕车查看。</p>'+
 '<p>手机支持多点触控，推荐横屏。暂停菜单可进入摄影模式。</p>'+action('close','知道了','go'))
}
function settings(){
 const slider=(k,label)=>'<div class="row">'+label+'<input type="range" min="0" max="100" value="'+prefs[k]+'" data-opt="'+k+'" aria-label="'+label+'"><b id="val'+k+'">'+prefs[k]+'%</b></div>'
 const pick=(k,label,items)=>'<div class="row">'+label+'<div class="option">'+items.map((v,i)=>'<button class="'+(prefs[k]===i?'selected':'')+'" data-action="change" data-opt="'+k+'" data-i="'+i+'">'+v+'</button>').join('')+'</div></div>'
 open('settings',heading('PREFERENCES','游戏设置')+'<div id="settings">'+slider('fx','音效')+slider('music','音乐')+
 pick('quality','画面质量',['流畅','均衡','精细'])+pick('cam','驾驶视角',['追尾','远景','车头'])+pick('ghost','幽灵车',['隐藏','显示'])+'</div>'+action('close','完成','go'))
}
const regions={left:'左侧',right:'右侧',front:'车头',rear:'车尾'}
function damageSummary(r){
 if(!r.hits)return row('车身状态','完好 · 零碰撞')
 const parts=Object.keys(regions).filter(k=>r.wear[k]>0).map(k=>regions[k]).join('、')
 return row('本局车损 '+r.damage+'%',parts+(r.loss>0?'　动力 −'+(r.loss*8.5).toFixed(1)+'%':'　动力正常'))
}
function pause(){
 if(!race||race.done||mode!=='run')return
 paused=true;clearKeys();audio.pause(true)
 const stats=record(prefs.mode,track.id)
 open('pause',heading('PIT STOP','比赛暂停')+row(track.name+' · '+disciplines[prefs.mode].name,stamp(race.time))+row('个人最佳',stats.best?stamp(stats.best):'暂无成绩')+damageSummary(race)+
 action('resume','继续比赛','go')+'<div class="duo">'+action('photo','摄影模式')+action('settings','游戏设置')+'</div>'+action('restart','重新开始')+action('quit','返回主菜单'))
}
function resume(){hide();t0=performance.now();paused=false;audio.pause(false)}
function quit(){
 clearKeys();audio.menu();paused=false;hide();setRoute();setMode('menu')
 world?.renderer.setAnimationLoop(null)
}
function finish(){
 audio.menu();clearKeys()
 const r=race
 trial?.run.append(r)
 const {prev,rank,pb,error}=register(r,trial?.run)
 const title=r.timedOut?'时间耗尽':r.mode===1?'计时完成':r.mode===2?'突围成功':['冠军','亚军','季军','第四名'][r.place-1]
 const speed=Math.floor(r.top*3.6)
 const compare=prev.best?'　'+delta(r.time-prev.best):''
 const results=r.timedOut?row('距终点',Math.ceil(track.len-r.s)+' M')+row('穿流提示','擦肩 +2 秒，过门续时'):
 row('完赛时间','<b style="color:var(--y)">'+stamp(r.time)+(pb?'　新纪录':'')+'</b>')+
 (r.mode===2?row('剩余时间',r.remaining.toFixed(2)+' s'):row('个人最佳',stamp(pb?r.time:prev.best)+compare))+
 splits(r,prev)
 open('finish',heading(track.eng+'　/　'+disciplines[r.mode].label,title)+(rank?'<div class="reward">'+medal(rank)+'</div>':'')+results+
 row('最高时速 / 碰撞',speed+' KM/H　·　'+r.hits+' 次')+damageSummary(r)+
 row(r.mode===1?'漂移距离 / 积分':'极限擦肩 / 积分',(r.mode===1?Math.floor(r.driftDistance)+' M':r.near+' 次')+'　·　'+Math.round(r.score)+' PTS')+
 (error?'<p>浏览器未能写入本次纪录。</p>':'')+
 action('restart',r.mode===1&&!r.timedOut?'追逐最佳幽灵':'再跑一次','go')+'<div class="duo">'+action('nextRace','下一条赛道')+action('quit','主菜单')+'</div>',false)
}
function handle(name,text){
 if(name==='bonus'){bonus=1.24;$('points').textContent=text}
 else if(name==='finish'||name==='failed'){audio.event(name);finish()}
 else {
  if(name==='checkpoint'){
   const prev=record(race.mode,track.id),idx=race.splits.length-1
   const split=race.splits[idx],old=prev.splits?.[idx]
   label('splitnow','S'+(idx+1)+'　'+stamp(split)+(old?'　'+delta(split-old):''))
   splitMessage=2.5
  }
  audio.event(name,text)
 }
}
function drawPhoto(){
 if(photo)world.draw(race,0,false,0,photo)
}
function photograph(){
 if(!world||mode!=='run'||race.done||busy)return
 paused=true;audio.pause(true);clearKeys();hide();setMode('photo')
 const dir=race.part==='left'?-1:race.part==='right'?1:race.x>0?-1:1
 const room=dir*race.x<3.1
 const angle=race.part==='front'?Math.PI-dir*.58:race.part==='rear'?dir*.34:race.part&&room?dir*.94:room?dir*.68:race.part?dir*.25:dir*.68
 photo={angle,height:.75,fov:48,roll:0}
 $('zoom').value=48;$('roll').value=0;$('photo').hidden=false
 drawPhoto()
}
function unphoto(){
 photo=null;drag=null;$('photo').hidden=true;setMode('run');world.draw(race,0);pause()
}
function capture(){
 if(!photo)return
 const canvas=$('world')
 drawPhoto()
 canvas.toBlob(blob=>{
  if(!blob){say('浏览器未能保存相片');return}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download='APEX-'+track.eng.replace(' ','-')+'-'+Date.now()+'.png'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),12000)
 },'image/png')
}
function clearKeys(){
 keys.clear();touch.clear()
 all('.pressed').forEach(e=>e.classList.remove('pressed'))
}
function input(){
 const held=(...codes)=>codes.some(c=>keys.has(c)||[...touch.values()].includes(c))
 return {accel:held('ArrowUp','KeyW'),brake:held('ArrowDown','KeyS'),hand:held('Space'),boost:held('ShiftLeft','ShiftRight'),steer:+held('ArrowRight','KeyD')- +held('ArrowLeft','KeyA')}
}
function waitFrame(){return new Promise(resolve=>requestAnimationFrame(resolve))}
async function enter(garage=false){
 if(busy)return
 busy=true;hide();clearKeys();audio.menu()
 $('loading').hidden=false
 try{
  await waitFrame();await waitFrame()
  if(!world)world=await World.create($('world'),[sky,palm,road])
  if(track?.id!==prefs.id)track=new Track(prefs.id)
  world.resize(prefs.quality)
  race=new Race(track,handle,garage?1:prefs.mode,prefs.setup)
  trial=!garage&&prefs.mode===1?loadTrial(track):null
  acc=launchPress=splitMessage=0;wasDown=false
  if(garage)race.x=0
  world.prepare(race,colors[prefs.paint][1])
  world.cam=prefs.cam
  if(garage){
   world.angle=.88;world.tilt=.1
   setup(prefs.setup);swatch(prefs.paint);choice=prefs.paint;drag=null;moved=0
  }
  launch=garage?0:3;bonus=0;paused=false
  $('hud').dataset.event=prefs.mode;$('count').textContent='';$('points').textContent=''
  $('hname').textContent=track.name+'  /  '+(track.len/1000).toFixed(1)+' KM'
  world.draw(race,.2,garage,!garage&&prefs.cam!==2?1:0)
  setMode(garage?'garage':'run')
  if(!garage){drawHUD(0);audio.event('count')}
  t0=performance.now()
  world.renderer.setAnimationLoop(frame)
  if(!garage&&!document.hasFocus()&&document.hidden)pause()
 }catch(err){
  console.error(err);quit()
  open('error',heading('WEBGL 2','无法启动 3D 画面')+'<p>请使用支持 WebGL 2 的 Chrome 或 Edge 浏览器，开启硬件加速后重新打开游戏。</p>'+action('close','返回','go'))
 }finally{busy=false;$('loading').hidden=true}
}
function frame(now){
 const dt=clamp((now-t0)/1000,0,.125);t0=now
 if(paused||mode==='menu'||busy||race.done)return
 if(mode==='garage'){
  if(!drag&&now-moved>2700)world.angle+=dt*.112
  world.draw(race,dt,true);return
 }
 const keysNow=input()
 if(launch>0){
  if(keysNow.accel&&!wasDown)launchPress=launch
  wasDown=keysNow.accel
  const before=Math.ceil(launch)
  launch=Math.max(0,launch-dt)
  if(Math.ceil(launch)!==before)audio.event(launch?'count':'go')
  if(!launch)race.start(keysNow.accel&&launchPress>0&&launchPress<=.36)
 }else{
  acc+=dt
  while(acc>=STEP&&!race.done){
   race.tick(STEP,keysNow);acc-=STEP
   if(!race.done)trial?.run.append(race)
  }
 }
 race.ghost=trial&&prefs.ghost?trial.ghost.car(race.time):null
 if(!race.done)audio.update(dt,race.v,launch&&keysNow.accel?.43:race.rpm,launch?+keysNow.accel:race.gas,race.drift,race.nitro,track.tunnel(race.s))
 const opening=prefs.cam===2?0:clamp((launch-1.25)/1.7)
 world.draw(race,dt,false,opening*opening*(3-2*opening))
 drawHUD(dt)
}

function close(){
 if(dialog==='pause')resume()
 else if(dialog==='finish')quit()
 else if(paused)pause()
 else hide()
}
function camera(){
 prefs.cam=(prefs.cam+1)%3;save()
 world.cam=prefs.cam;say(['追尾视角','远景视角','车头视角'][prefs.cam])
}
function startAudio(){
 if(!started){started=true;sound()}
 audio.unlock()
}
function fire(task,node){
 if(busy)return
 const old=started&&prefs.radio&&prefs.music>0&&!prefs.mute
 startAudio()
 if(task!=='mute'&&task!=='radio')audio.event('click')
 switch(task){
  case 'mute':prefs.mute=!prefs.mute;sound();break
  case 'radio':prefs.radio=!old;if(prefs.radio){prefs.mute=false;prefs.music=prefs.music||42}sound();break
  case 'fullscreen':
   try{(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>say('当前浏览器无法进入全屏'))}catch{say('当前浏览器无法进入全屏')}break
  case 'gravity':gravity.menu();break
  case 'explore':roaming.open();break
  case 'event':prefs.mode=+node.dataset.i;setRoute();break
  case 'routes':routes();break
  case 'select':prefs.id=+node.dataset.i;setRoute();hide();break
  case 'setup':setup(+node.dataset.i);break
  case 'photo':photograph();break
  case 'unphoto':unphoto();break
  case 'capture':capture();break
  case 'settings':settings();break
  case 'guide':guide();break
  case 'close':close();break
  case 'prev':setRoute(-1);break
  case 'next':setRoute(1);break
  case 'garage':enter(true);break
  case 'swatch':swatch(+node.dataset.i);break
  case 'closeGarage':prefs.paint=choice;prefs.setup=tempSetup;save();quit();break
  case 'nextRace':setRoute(1);enter();break
  case 'restart':case 'play':enter();break
  case 'cam':camera();break
  case 'pause':pause();break
  case 'resume':resume();break
  case 'quit':quit();break
  case 'change':
    prefs[node.dataset.opt]=+node.dataset.i
    node.parentElement.querySelector('.selected')?.classList.remove('selected')
    node.classList.add('selected');save()
    if(world){world.cam=prefs.cam;world.resize(prefs.quality);if(paused)world.draw(race,0)}
    break
 }
}
document.addEventListener('click',e=>{
 let el=e.target.closest('[data-action]')
 if(el){el.blur();fire(el.dataset.action,el)}
 else if(e.target===$('dialog')&&dialog!=='finish')close()
})
document.addEventListener('fullscreenchange',()=>btn('fullscreen').innerHTML=icon(document.fullscreenElement?'min':'max'))
document.addEventListener('input',e=>{
 const el=e.target,prop=el.dataset.opt
 if(photo){photo.fov=+$('zoom').value;photo.roll=+$('roll').value*Math.PI/180;drawPhoto();return}
 if(!prop||el.type!=='range')return
 prefs[prop]=+el.value
 $('val'+prop).textContent=el.value+'%'
 prefs.mute=false
 if(prop==='music')prefs.radio=true
 sound()
})
document.addEventListener('keydown',e=>{
 const c=e.code
 if(roaming.active||e.ctrlKey||e.metaKey||e.altKey)return
 if(gravity.active){
  if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Space','ShiftLeft','ShiftRight','KeyW','KeyA','KeyD','KeyS'].includes(c)){e.preventDefault();keys.add(c)}
  if(['Enter','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(c))e.preventDefault()
  if(!e.repeat)gravity.key(c)
  return
 }
 if(busy){if(['KeyW','ShiftLeft','ArrowUp','ShiftRight'].includes(c))keys.add(c);return}
 if(photo){if(!e.repeat&&(c==='Escape'||c==='KeyF'))unphoto();return}
 if(c==='Escape'||(c==='KeyP'&&mode==='run')){
  if(!e.repeat){if(dialog)close();else if(mode==='garage')fire('closeGarage');else if(mode==='run')pause()}
  return
 }
 if(e.target.closest('input,button')&&['Enter','Space','ArrowLeft','ArrowRight'].includes(c))return
 if(dialog){
  if(c==='Enter'&&!e.repeat){if(dialog==='pause')resume();else if(dialog==='finish')enter();else close()}
  return
 }
 if(mode==='menu'){
  if(c==='KeyG'&&!e.repeat){fire('gravity');return}
  if(!e.repeat&&c==='KeyE'){fire('explore');return}
  if(!e.repeat&&['Enter','Space','ArrowLeft','ArrowRight'].includes(c)){e.preventDefault();fire(c==='ArrowLeft'?'prev':c==='ArrowRight'?'next':'play')}
  return
 }
 if(mode==='garage'){
  if(c==='ArrowLeft'||c==='ArrowRight')swatch((choice+(c==='ArrowLeft'?-1:1)+colors.length)%colors.length)
  if(c==='Enter')fire('closeGarage')
  return
 }
 if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Space','ShiftLeft','ShiftRight','KeyW','KeyA','KeyD','KeyS'].includes(c)){e.preventDefault();keys.add(c)}
 if(!e.repeat&&c==='KeyF')photograph()
 if(!e.repeat&&c==='KeyC')camera()
 if(!e.repeat&&c==='KeyR')fire('restart')
})
document.addEventListener('keyup',e=>keys.delete(e.code))
document.addEventListener('pointerdown',e=>{
 const a=e.target.closest('[data-key]')
 if(a&&(mode==='run'||mode==='gravity'||roaming.driving)&&!dialog){
  e.preventDefault();a.setPointerCapture(e.pointerId)
  touch.set(e.pointerId,a.dataset.key);a.classList.add('pressed')
 }
 if(e.target===$('world')&&photo){drag={x:e.clientX,y:e.clientY,a:photo.angle,b:photo.height,id:e.pointerId};e.target.setPointerCapture(e.pointerId)}
 if(e.target===$('world')&&mode==='garage'){
  drag={x:e.clientX,y:e.clientY,a:world.angle,b:world.tilt,id:e.pointerId}
  e.target.setPointerCapture(e.pointerId)
 }
})
document.addEventListener('pointermove',e=>{
 if(photo&&drag&&drag.id===e.pointerId){photo.angle=drag.a-(e.clientX-drag.x)*.009;photo.height=clamp(drag.b+(e.clientY-drag.y)*.016,-.26,5.5);drawPhoto()}
 if(mode==='garage'&&drag&&drag.id===e.pointerId){
  world.angle=drag.a-(e.clientX-drag.x)*.0095
  world.tilt=clamp(drag.b+(e.clientY-drag.y)*.01,-.89,2.8)
 }
})
for(let action of ['pointerup','pointercancel','lostpointercapture']){
 document.addEventListener(action,e=>{
  touch.delete(e.pointerId);e.target.closest?.('[data-key]')?.classList.remove('pressed')
  if(drag&&drag.id===e.pointerId){drag=null;moved=performance.now()}
 })
}
addEventListener('blur',()=>{clearKeys();if(!dialog&&!busy&&mode==='run')pause()})
addEventListener('resize',()=>{if(world&&!roaming.active){world.resize(prefs.quality);if(photo)drawPhoto();if(mode==='run'&&(paused||race.done))world.draw(race,0)}})
$('world').addEventListener('webglcontextlost',e=>{e.preventDefault();if(mode==='run'&&!dialog)pause();say('图形设备连接中断，请重新打开游戏')})


const ctx=$('map').getContext('2d')
function drawMap(){
 const g=ctx,s=race.s,center=track.at(s,race.x),sin=Math.sin(center.h),cos=Math.cos(center.h)
 g.clearRect(0,0,360,360);g.save();g.translate(180,180)
 const dot=(x,y,r,clr)=>{g.fillStyle=clr;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
 dot(0,0,175,'#0610239e');g.strokeStyle='#ffffff66';g.lineWidth=2;g.stroke()
 g.clip()
 function point(d,x){
  const loc=track.at(d,x)
  const a=loc.x-center.x,b=loc.z-center.z
  return [(a*cos+b*sin)*1.52,75+(b*cos-a*sin)*1.52]
 }
 g.lineJoin='round'
 function route(x,thick,clr){
  g.beginPath();g.strokeStyle=clr;g.lineWidth=thick
  for(let i=s-100;i<s+225;i+=5)g.lineTo(...point(i,x))
  g.stroke()
 }
 for(let i of [-1,1]){route(52*i,3,'#ffffff38');route(85*i,3,'#ffffff25')}
 for(let k=Math.floor(s/55)-2;k<Math.floor(s/55)+5;k++){
  g.beginPath();g.moveTo(...point(k*55,-124));g.lineTo(...point(k*55,124));g.lineWidth=3;g.strokeStyle='#ffffff2c';g.stroke()
 }
 route(0,37,'#f9f9ffbd');route(0,29,'#5f6a80')
 g.beginPath();g.strokeStyle='#ffcf21';g.lineWidth=6
 for(let i=s;i<=Math.min(track.len,s+225);i+=3)g.lineTo(...point(i,0))
 g.stroke()
 for(let j=1;j<=3;j++)if(Math.abs(s-track.len*j/3)<200){
  g.beginPath();g.moveTo(...point(track.len*j/3,-11));g.lineTo(...point(track.len*j/3,11));g.lineWidth=6;g.strokeStyle='#fff';g.stroke()
 }
 for(let c of race.cars)if(c.s>s-92&&c.s<s+196)dot(...point(c.s,c.x),c.ai?8:4,c.ai?'#ff5b4b':'#eee')
 if(race.ghost)dot(...point(race.ghost.s,race.ghost.x),9,'#52efff')
 g.translate(0,75);g.rotate(world.yaw)
 g.beginPath();g.moveTo(0,-23);g.lineTo(17,15);g.lineTo(0,8);g.lineTo(-17,15);g.closePath()
 g.fillStyle='#ffcf21';g.strokeStyle='#071126';g.lineWidth=5;g.stroke();g.fill();g.restore()
}
function label(id,value){const el=$(id),str=String(value);if(el.textContent!==str)el.textContent=str}
const turnIcon=$('turnnote').querySelector('svg'),turnValue=$('turnnote').querySelector('span')
const marker=$('burn').querySelector('span'),ready=$('burn').querySelector('b')
const wearZones=Object.keys(regions).map(k=>[k,$('w'+k)])
let lastHit=-1
function showWear(r){
 if(r.hits!==lastHit){
  lastHit=r.hits
  $('wear').hidden=!r.hits
  if(!r.hits)return
  for(const [key,node] of wearZones){
   const level=r.wear[key]
   node.setAttribute('fill',level>.7?'#ff5646':level>.4?'#ff962f':level>0?'#ffdb33':'#58677f')
  }
  label('wearvalue',r.damage+'%')
  $('wear').style.color=r.damage>60?'#ff7462':r.damage>12?'#ffab4f':'#ffdb4d'
 }
 if(r.hits)label('wearpart',r.hit>0?regions[r.part]+'受损':'车损')
}
function actualHUD(r,dt){
 showWear(r)
 let left=false,right=false
 for(const c of r.cars){
  if(c.s-r.s<1.2&&c.s-r.s> -7.5&&Math.abs(c.x-r.x)<4.9){
   if(c.x<r.x-.9)left=true
   if(c.x>r.x+.9)right=true
  }
 }
 $('sideL').hidden=!left;$('sideR').hidden=!right
 let cue=0,degrees=0
 if(!launch&&r.v>17){
  for(let d=0;d<Math.min(160,r.v*1.85+12);d+=10){
   if(r.s+d>track.len)break
   let k=track.bend(r.s+d)
   if(Math.abs(k)>.00325){cue=d;degrees=k;break}
  }
 }
 $('turnnote').hidden=!degrees
 if(degrees){
  turnIcon.style.transform=degrees<0?'scaleX(-1)':''
  turnValue.textContent=cue>15?cue+' m':degrees<0?'左弯':'右弯'
  $('turnnote').classList.toggle('now',cue<25)
 }
 splitMessage=Math.max(0,splitMessage-dt)
 if(!splitMessage)label('splitnow','')
 const d=r.mode===1?r.time-trial.ghost.at(r.s):0
 label('rank',r.mode===0?r.place:r.mode===1?(r.time>0?delta(d):'±0.00 s'):Math.max(0,r.remaining).toFixed(1))
 label('field',r.mode===0?' / 4':r.mode===1?(trial.own?'个人幽灵':'标杆车'):' SEC')
 $('rank').style.color=r.mode===2&&r.remaining<7?'#ff705c':r.mode===1&&r.time>.3?(d>.005?'#ff967d':'#73ffdd'):''
 label('timer',stamp(r.time))
 let pace=r.draft>.32?'尾流蓄能　'+Math.floor(r.draft*100)+'%':r.blocked?'松开氮气键':''
 if(launch)pace=r.mode===0?'率先冲线':r.mode===1?goal(1,track.id):'擦肩 +2 s　过门续时'
 label('pace',pace)
 $('burn').hidden=!launch
 if(launch){
  marker.style.left=(100-100*launch/3)+'%'
  const valid=wasDown&&launchPress<=.36&&launchPress>0
  ready.textContent=valid?'完美起步':wasDown?'已给油':'进入绿色区域再给油'
  ready.style.color=valid?'#77ffdb':''
 }
}
function drawHUD(dt){
 const r=race
 label('speed',Math.floor(r.v*3.6).toString().padStart(3,'0'))
 label('gear',r.gear)
 actualHUD(r,dt)
 const amount=Math.min(100,r.s/track.len*100)
 label('percent',Math.floor(amount)+'%')
 $('fill').style.width=amount+'%'
 $('fuel').style.width=r.boost+'%'
 for(let j=0;j<revs.length;j++)revs[j].classList.toggle('on',j<r.rpm*revs.length)
 label('count',launch?Math.min(3,Math.ceil(launch)):r.time<.79?'GO!':'')
 label('hint',launch||r.v<.1?'W / ↑　油门　　 SPACE　漂移　　 SHIFT　氮气':'')
 label('score',r.mode===2?'擦肩　'+r.near+' 次':r.score>0?Math.round(r.score)+' PTS':'')
 $('count').style.opacity=launch?1:clamp((.79-r.time)*3)
 $('flare').style.opacity=Math.max(r.shake,world.boost)
 $('flare').style.background=r.shake>.1?'radial-gradient(ellipse,transparent 52%,#ff3b168a)':''
 bonus-=dt
 if(bonus<=0)label('points',r.driftPending>1?'漂移　+'+Math.floor(r.driftPending):'')
 $('points').style.opacity=bonus>0?Math.min(1,bonus*4):1
 drawMap()
}
