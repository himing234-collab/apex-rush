import {Expedition} from './roamScene.js'
import {Navigator} from './roamMap.js'
import {destinations as worlds,gate,dist,fmt,clock} from './roamData.js'
import {clamp} from './race.js'
import {icon} from './icons.js'
import a0 from './atlas/0.webp'
import a1 from './atlas/1.webp'
import a2 from './atlas/2.webp'
import a3 from './atlas/3.webp'
import a4 from './atlas/4.webp'
import a5 from './atlas/5.webp'
import a6 from './atlas/6.webp'
import a7 from './atlas/7.webp'
import a8 from './atlas/8.webp'
const art=[a0,a1,a2,a3,a4,a5,a6,a7,a8]
const count=n=>(n>>>0).toString(2).replaceAll('0','').length
const step=1/120,storage='apex-expedition-1',nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
export function installRoam({$,prefs,create,startAudio,audio,input,press,clearKeys,setMode,say,sound,save,quit}){
 let stage='',host,level,nav,selection=0,t0=0,acc=0,target,challenge,photo,drag,view=0,notice=0,stored=true
 const write=(id,val)=>{if($(id).textContent!==String(val))$(id).textContent=val}
 const bits=Array(9).fill(0),best=Array(9).fill(0)
 try{
  const data=JSON.parse(localStorage.getItem(storage)||'{}')
  for(let i=0;i<9;i++){
   bits[i]=(data.bits?.[i]|0)&31
   if(Number.isFinite(data.best?.[i])&&data.best[i]>0)best[i]=data.best[i]
  }
  if(Number.isInteger(data.last)&&worlds[data.last])selection=data.last
  if([0,1,2].includes(data.view))view=data.view
 }catch{}
 const store=()=>{
  try{localStorage.setItem(storage,JSON.stringify({bits,best,last:level.id,view}))}
  catch{if(stored)say('浏览器阻止了存档，本次探索将在关闭后重置');stored=false}
 }
 const buttons=[...document.querySelectorAll('#revs i')]
 $('atCards').innerHTML=worlds.map((d,i)=>'<button data-w="choose" data-idx="'+i+'" style="--tone:'+d.accent+'"><img alt=""><small>'+fmt(i+1)+'</small><b>'+d.name+'</b><i></i></button>').join('')
 const cards=[...$('atCards').children]
 const choose=i=>{
  selection=(i+9)%9
  const d=worlds[selection]
  $('atlas').style.setProperty('--tone',d.accent)
  $('vista').style.backgroundImage='url("'+art[selection]+'")'
  write('atIndex',fmt(selection+1)+' / 09');write('atEnglish',d.en)
  write('atTitle',d.name);write('atCar',d.model);write('atStyle',d.body)
  write('atStory',d.story)
  write('atDrive',level?.id===selection?'继续探索':'进入世界')
  write('totalStamps',fmt(bits.reduce((s,b)=>s+count(b),0)))
  for(let j=0;j<9;j++){
   const card=cards[j];card.classList.toggle('chosen',j===selection)
   card.setAttribute('aria-pressed',String(j===selection))
   if(!card.firstChild.src)card.firstChild.src=art[j]
   card.lastChild.style.width=count(bits[j])*20+'%'
  }
  cards[selection].scrollIntoView({block:'nearest',inline:'nearest'})
 }
 function switchTo(next){
  stage=next;clearKeys();drag=null
  if(level)level.lookGoal=0
  for(const id of ['atlas','exploreHud','routeBook','pit','snapshot'])$(id).hidden=next!==id
  if(next)setMode(next==='exploreHud'?'explore':'roam')
  if(next==='exploreHud'){t0=performance.now();audio.pause(false);host.renderer.setAnimationLoop(tick)}
  else{host?.renderer.setAnimationLoop(null);audio.pause(true)}
 }
 function atlas(){
  switchTo('atlas')
  write('atReturn',level?'返回驾驶':'主菜单')
  choose(level?level.id:selection)
 }
 function home(){
  switchTo('');level?.dispose();level=nav=challenge=target=photo=null
  $('loading').hidden=true;quit()
 }
 const auto=()=>{
  if(!level)return null
  const candidates=level.points.filter((_,i)=>!(bits[level.id]&(1<<i)))
  return candidates.sort((a,b)=>dist(level.driver,a)-dist(level.driver,b))[0]||null
 }
 async function depart(id,warp=false){
  if(stage==='load')return
  if(level?.id===id){resume();return}
  switchTo('load')
  const loading=$('loading');loading.hidden=false;loading.classList.toggle('crossing',warp)
  loading.querySelector('b').textContent='正在前往 '+worlds[id].name+'　/　'+worlds[id].model
  try{
   await nextFrame();await nextFrame()
   if(warp)await new Promise(r=>setTimeout(r,390))
   host=await create();host.resize(prefs.quality)
   level?.dispose();level=nav=challenge=photo=null
   level=new Expedition(host,id,power=>audio.event('impact',{part:'front',intensity:power}))
   selection=id;target=auto();nav=new Navigator(level)
   if(warp)level.driver.speed=18
   level.step(.0001,{steer:0});acc=0
   write('regNum',fmt(id+1)+' / 09');write('regName',level.spec.name)
   $('newStamp').hidden=true;notice=0
   updateStamps();store()
   level.draw(.016,view,target);hud()
   if(warp){
    $('fieldFlash').animate([{opacity:1,background:'#bfffff'},{opacity:0,background:'#9e8eff'}],{duration:900})
    toast('抵达 '+level.spec.name,level.spec.model)
   }
   switchTo('exploreHud')
   if(document.hidden)pause()
  }catch(err){
   console.error(err);home();say('世界加载失败，请检查 WebGL 2 和图形加速')
  }finally{loading.hidden=true;loading.classList.remove('crossing');loading.querySelector('b').textContent='正在准备赛道'}
 }
 function updateStamps(){
  const n=count(bits[level.id])
  write('stampCount',n+' / 5  地标')
  $('stampBars').innerHTML='<i class="lit"></i>'.repeat(n)+'<i></i>'.repeat(5-n)
 }
 function toast(title,detail){
  $('newStamp').innerHTML='<strong>'+title+'</strong><small>'+detail+'</small>'
  $('newStamp').hidden=false;notice=2.6
 }
 function stepProgress(){
  const {driver:p,points,id}=level
  for(const [i,t] of points.entries()){
   if(dist(p,t)>14)continue
   if(!(bits[id]&(1<<i))){
    bits[id]|=1<<i;updateStamps();store();p.fuel=100
    const full=bits[id]===31
    toast(t[2],bits.every(b=>b===31)?'九界全探索　 /　 45 地标':full?'本区探索完成　 /　 5 地标':'新地标　 /　 氮气已充满')
    audio.event('pass')
   }
   if(target!==t)continue
   if(!challenge)target=auto()
   else{
    challenge.index++
    if(challenge.index===5){
     const record=!best[id]||challenge.time<best[id]
     if(record){best[id]=challenge.time;store()}
     toast(record?'环游新纪录':'环游完成',clock(challenge.time))
     challenge=null;target=null
    }else{
     target=points[challenge.index];p.fuel=100
     toast('通过 '+t[2],'环游计时　 /　 '+challenge.index+' of 5')
    }
   }
  }
  if(target&&!points.includes(target)&&target!==gate&&dist(p,target)<12){target=null;toast('到达路标',level.spec.name)}
 }
 function tick(now){
  if(stage!=='exploreHud')return
  let dt=clamp((now-t0)/1000,0,.12);t0=now
  acc+=dt;const k=input(),p=level.driver
  while(acc>=step){
   level.step(step,k);acc-=step
   if(challenge)challenge.time+=step
   stepProgress()
  }
  if(notice>0&&(notice-=dt)<=0)$('newStamp').hidden=true
  audio.update(dt,Math.abs(p.speed),p.rpm,+k.accel,p.drift,p.boost,level.id<2?.3:0)
  level.draw(dt,view,target);hud()
 }
 function hud(){
  const p=level.driver
  nav.update(target);nav.draw($('miniMap'),bits[level.id])
  write('speed',String(Math.round(Math.abs(p.speed)*3.6)).padStart(3,'0'))
  write('gear',p.gear);$('fuel').style.width=p.fuel+'%'
  buttons.forEach((b,i)=>b.classList.toggle('on',i<p.rpm*buttons.length))
  $('runStatus').hidden=!challenge
  if(challenge)write('runStatus','环游　'+challenge.index+'/5　　 '+clock(challenge.time))
  const edge=Math.max(Math.abs(p.x),Math.abs(p.z))>616
  const near=dist(p,gate)<33
  $('phaseJump').hidden=!near||!!challenge
  if(near)write('phaseJump','E　穿越至 '+worlds[(level.id+1)%9].name+'　»')
  write('navInfo',target?'◆　'+target[2]+'　 '+Math.ceil(nav.distance)+' m':'＋　打开地图设置路标')
  write('fieldTip',edge?'已到区域边界　·　请转向或按 R 返回公路':near&&!challenge?'':p.lock?'松开 Shift 重新蓄能':p.drift>.42?'漂移　'+Math.round(p.driftMeters)+' m':Math.abs(p.speed)<.5?'W 加速　 S 倒车　 空格漂移　 Shift 氮气　 M 地图':'')
  $('fieldFlash').style.opacity=String(Math.max(p.shake,level.boost))
  $('fieldFlash').classList.toggle('bump',p.shake>.1)
 }
 function resume(){
  if(!level){home();return}
  photo=null;selection=level.id;switchTo('exploreHud');hud()
 }
 function pause(){
  switchTo('pit')
  const p=level.driver
  write('pitName',level.spec.name+'  /  '+level.spec.model)
  write('pitStats','本次行驶 '+(p.mileage/1000).toFixed(2)+' km　·　最高 '+Math.round(p.maxSpeed*3.6)+' km/h')
  write('pitQuality','画质 · '+['流畅','均衡','精细'][prefs.quality])
  write('pitMute',prefs.mute?'开启声音':'静音')
 }
 function book(){
  switchTo('routeBook')
  const {id,spec,points}=level
  write('bookTitle',spec.name+'　'+count(bits[id])+' / 5')
  $('locations').innerHTML=[...points,gate].map((t,i)=>{
   const got=bits[id]&(1<<i)
   return '<button class="'+(t===target?'selected ':'')+(got?'done':'')+'" data-w="location" data-idx="'+i+'"><i>'+(i===5?'↗':i+1)+'</i><b>'+t[2]+'</b><small>'+(got?'已抵达':i===5?'前往下一界':'未探索')+'</small></button>'
  }).join('')
  write('bookChallenge',challenge?'结束环游计时':'挑战五站环游')
  write('recordText',challenge?'切换目的地将结束计时':(best[id]?'最佳 '+clock(best[id])+'　·　':'')+'从起点出发，依次通过 5 个地标')
  nav.update(target);nav.draw($('fullMap'),bits[id],true)
 }
 function newTarget(t){
  challenge=null;target=t;resume()
 }
 function challengeRun(){
  if(challenge){newTarget(auto());return}
  challenge={index:0,time:0};target=level.points[0]
  level.driver.place(0,45,0);level.reset()
  toast('五站环游','依次经过 5 个地标');resume()
 }
 function tow(){
  level.driver.tow();level.reset();resume();say('已返回公路')
 }
 const drawPhoto=()=>level.draw(0,view,null,photo)
 function shoot(){
  switchTo('snapshot')
  photo={angle:Math.abs(level.look)>.18?level.look:.83,height:1.06,roll:0,fov:42};$('fieldZoom').value=42;$('fieldRoll').value=0
  drawPhoto()
 }
 function saveShot(){
  drawPhoto()
  $('world').toBlob(blob=>{
   if(!blob){say('无法保存照片');return}
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='APEX-'+level.spec.en+'-'+Date.now()+'.png';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  })
 }
 function act(name,item){
  if(!stage||stage==='load')return
  if(name!=='mute')startAudio()
  switch(name){
   case 'choose':choose(+item.dataset.idx);break
   case 'depart':depart(selection);break
   case 'jump':if(!challenge&&dist(level.driver,gate)<33)depart((level.id+1)%9,true);break
   case 'home':home();break
   case 'map':book();break
   case 'location':newTarget(level.points[+item.dataset.idx]||gate);break
   case 'challenge':challengeRun();break
   case 'clear':newTarget(null);break
   case 'back':case 'resume':resume();break
   case 'atlas':atlas();break
   case 'pause':pause();break
   case 'photo':shoot();break
   case 'save':saveShot();break
   case 'tow':tow();break
   case 'mute':prefs.mute=!prefs.mute;sound();pause();break
   case 'quality':prefs.quality=(prefs.quality+1)%3;host.resize(prefs.quality);save();level.draw(0,view,target);pause();break
   case 'cam':view=(view+1)%3;store();say(['追尾视角','远景视角','车头视角'][view]);break
  }
 }
 document.addEventListener('click',e=>{
  const item=e.target.closest('[data-w]')
  if(item){item.blur();act(item.dataset.w,item)}
  else if(e.target===$('fullMap'))newTarget(nav.pin(e,$('fullMap')))
 })
 const heldKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight']
 document.addEventListener('keydown',e=>{
  if(!stage||stage==='load'||e.metaKey||e.altKey||e.ctrlKey)return
  let c=e.code
  if(stage==='exploreHud'&&heldKeys.includes(c)){
   e.preventDefault();press(c);return
  }
  if(e.target.closest('button')&&(c==='Enter'||c==='Space'))return
  if(e.repeat)return
  if(c==='Escape'||c==='KeyP'){stage==='exploreHud'?pause():resume();return}
  if(stage==='atlas'){
   if(c==='Enter'||c==='Space'){e.preventDefault();act('depart')}
   if(c==='ArrowLeft'||c==='KeyA')choose(selection-1)
   if(c==='ArrowRight'||c==='KeyD')choose(selection+1)
   if(/^Digit[1-9]$/.test(c))choose(+c.slice(-1)-1)
   if(c==='Tab'){e.preventDefault();resume()}
   return
  }
  if(stage==='pit'){
   const action=({KeyM:'map',KeyR:'tow',Tab:'atlas',KeyF:'photo',Enter:'resume'})[c]
   if(action){e.preventDefault();act(action)}
   return
  }
  if(stage!=='exploreHud'){
   if(c==='KeyF'&&stage==='snapshot'||c==='KeyM'&&stage==='routeBook')resume()
   return
  }
  const action=({KeyC:'cam',KeyR:'tow',KeyM:'map',KeyF:'photo',Tab:'atlas',KeyE:'jump'})[c]
  if(action){e.preventDefault();act(action)}
 })
 $('world').addEventListener('pointerdown',e=>{
  if(stage==='exploreHud'&&view!==2){
   drag={x:e.clientX,id:e.pointerId,a:level.look}
   e.target.setPointerCapture(e.pointerId);return
  }
  if(stage!=='snapshot')return
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,a:photo.angle,b:photo.height}
  e.target.setPointerCapture(e.pointerId)
 })
 $('world').addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return
  if(stage==='exploreHud'){level.lookGoal=clamp(drag.a-(e.clientX-drag.x)*.009,-Math.PI,Math.PI);return}
  if(stage!=='snapshot')return
  photo.angle=drag.a-(e.clientX-drag.x)*.009
  photo.height=clamp(drag.b+(e.clientY-drag.y)*.018,-.41,6.2)
  drawPhoto()
 })
 $('world').addEventListener('lostpointercapture',()=>{drag=null;if(level)level.lookGoal=0})
 $('snapshot').addEventListener('input',()=>{
  photo.fov=+$('fieldZoom').value;photo.roll=+$('fieldRoll').value*Math.PI/180;drawPhoto()
 })
 addEventListener('blur',()=>{if(stage==='exploreHud')pause()})
 addEventListener('resize',()=>{
  if(!level||!stage||stage==='load')return
  host.resize(prefs.quality)
  if(stage!=='atlas')level.draw(0,view,target,photo)
 })
 $('world').addEventListener('webglcontextlost',()=>{if(stage==='exploreHud')pause()})
 return {open:atlas,get active(){return !!stage},get driving(){return stage==='exploreHud'}}
}
