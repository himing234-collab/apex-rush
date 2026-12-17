import {clamp} from './gravityRace.js'
const {min,max,abs,cos,sin,PI}=Math
const fields=['s','x','air','dx','slip','steer','v','hit','fall','landing','vy','draft','rpm','drift','burst','gas']
const stride=4,limit=8100
// Sample the fixed physics clock, never the display clock. Only the most recent
// drive lives in memory. Long sessions retain the last 270 seconds.
export function capture(){
 const frames=[]
 let index=0,step=0
 function take(r){
  if(r.count)return
  if(step++%stride&&!r.p.finish)return
  frames[index++%limit]={t:r.t,place:r.place,cars:r.cars.map(a=>({...a})),bashes:new Map(r.bashes)}
 }
 function tape(){
  const track=index>limit?frames.slice(index%limit).concat(frames.slice(0,index%limit)):frames
  const start=track[0].t,end=track.at(-1).t
  function seek(t){
   const f=clamp((t-start)*30,0,track.length-1)
   const a=track[Math.floor(f)],b=track[Math.ceil(f)],u=clamp((t-a.t)/max(.00001,b.t-a.t),0,1)
   const snap=u<.5?a:b
   const cars=snap.cars.map((car,j)=>{
    const low=a.cars[j],high=b.cars[j]
    if(abs(low.s-high.s)>8)return car
    const out={...car}
    for(const key of fields)out[key]=low[key]+(high[key]-low[key])*u
    if(high.roll>low.roll)out.roll=low.roll+(high.roll-low.roll)*u
    return out
   })
   return {cars,p:cars[4],t,place:snap.place,bashes:snap.bashes}
  }
  return {start,end,seek}
 }
 return {take,tape}
}

// A cut list in metres. Cameras travel with the run, so restarting a jump
// or crossing a sector slowly keeps the focus on the actual driver.
export function trackCamera(cam,point,race,mode,track){
 const {route,angle,gates}=track
 const p=race.p,s=p.s,x=p.x,air=max(0,p.air),q=route(s),a=angle(s)
 const ahead=(dx,h,length)=>{
  const at=point(s,x,air)
  at.x+=dx*cos(q.yaw)+length*sin(q.yaw)
  at.y+=h*cos(a)+length*sin(a)
  at.z+=dx*sin(q.yaw)+(h*sin(a)-length*(track.id?cos(a):1))*cos(q.yaw)
  return at
 }
 const place=(dx,h,length,fov,roll=0,level=false,aim=0)=>{
  const cx=clamp(x+dx,-11.61,11.61)-x
  // Rise above passing traffic and solid hazard panels along the shot line.
  for(const other of race.cars){
   if(other===p||other.finish||other.fall)continue
   const along=(other.s-s)/(length||.01)
   if(along>.1&&along<1.72){
    const u=clamp(along,0,1)
    const gap=abs(other.x-x-u*cx)
    h+=max(0,3.64-h)*clamp(2.64-gap,0,1)*clamp((1.72-along)*2.4,0,1)
   }
  }
  for(const [q,dx] of gates){
   const delta=q-s
   if(abs(x-dx)>6.8)continue
   h+=max(0,4.15-h)*clamp((16-abs(delta))/8,0,1)
  }
  cam.position.copy(ahead(cx,h,length))
  cam.up.set(0,level?1:cos(a),level?0:sin(a)*cos(q.yaw))
  cam.lookAt(ahead(0,.83,aim))
  cam.rotateZ(roll)
  cam.fov=fov+max(0,1-cam.aspect)*32
 }
 // Move to the nearest unoccupied side for the fixed low camera.
 let side=x>0?-1:1
 if(mode===2){
  place(side*1.93,1.18,6.34,43,.024)
  return
 }
 if(track.id){place(side*3,air>0?3.6:2.2,Math.floor(s/175)%2?9:-8,52,.032);return}
 if(s<106)place(-2.4+s*.033,5.1-.032*s,13.2-.059*s,53,-.07+s*.0009)
 else if(s<249)place(3.35,1.31,-5.55,48,.094)
 else if(s<410)place(-4.2,4.22,10.78,41,.053)
 else if(s<556)place(1.85,1.62,-6.8,59,-.075)
 else if(s<715)place(-3.15,1.15,5.51,48,.1)
 else if(s<905)place(4.15-(s-715)*.022,2.48,-7.7,58,.067)
 else if(s<979)place(-3.3,1.7,6.2,52,.11)
 else if(s<1220){
  // The middle camera looks across the inside of the ring with a level horizon.
  const u=(s-979)/241
  place(-10.48,9.18+4*sin(u*PI),-5.84+12*u,47,-.09+.21*u,true)
 }else if(s<1340)place(1.28,1.2,-5.22,54,-.14)
 else if(s<1520)place(-4.18,2.04,8.1,42,.06)
 else if(s<1690)place(2.37,1.26,-6.63,52,-.082)
 else if(air>.02&&s<1837){
  const u=clamp((s-1690)/137,0,1)
  place(-8.63,1.96+2.4*sin(u*PI),-7.14+14.1*u,41,.18-.31*u)
 }else if(s<1980)place(-2.9,2.15,-6.84,49,-.09)
 else if(s<2110)place(2.45,1.27,-5.73,52,.09)
 else if(s>2170)place(3.2*sin(s*.011),2.7+1.25*cos(s*.018),Math.floor(s/225)%2?9:-8,52,.038)
 else place(-2.95,1.93,10.16-(s-2110)*.04,41,.047)
}

export function runReplay({host,draw,tape,panel,onEnd,audio,startAudio}){
 let pos=tape.start,play=true,rate=1,mode=0,last=performance.now(),dirty=true
 panel.innerHTML=`<div class="gbFilm"><strong>▶　比赛回放</strong><span id="gbLive"></span><button id="gbLeave">返回战绩　×</button></div>
 <div class="gbPlayback"><button id="gbPlay">暂停</button><button id="gbView">导演视角</button><button id="gbRate">1×</button>
 <input type="range" id="gbSeek" aria-label="回放时间" step=".01" min="${tape.start}" max="${tape.end}" value="${pos}"><span id="gbStamp"></span></div>`
 const get=id=>document.getElementById(id),bar=get('gbSeek')
 function toggle(){
  play=!play
  if(play){if(pos>=tape.end)pos=tape.start;startAudio()}
  audio.pause(!play);get('gbPlay').textContent=play?'暂停':pos>=tape.end?'重放':'播放'
 }
 function view(){
  mode=(mode+1)%3
  dirty=true;get('gbView').textContent=['导演视角','跟车视角','前方追拍'][mode]
 }
 bar.oninput=()=>{pos=Number(bar.value);dirty=true;if(play)toggle()}
 get('gbPlay').onclick=toggle
 get('gbView').onclick=view
 get('gbLeave').onclick=onEnd
 get('gbRate').onclick=()=>{rate=rate===1?.5:rate===.5?1.5:1;get('gbRate').textContent=rate+'×'}
 audio.pause(false)
 host.renderer.setAnimationLoop(now=>{
  const dt=min(.1,max(0,(now-last)/1000))*rate;last=now
  if(!play&&!dirty)return
  if(play)pos=min(tape.end,pos+dt)
  bar.value=pos
  const at=tape.seek(pos),p=at.p
  get('gbLive').textContent='P'+at.place+' / 9　　'+Math.round(p.v*3.6)+' KM/H'
  get('gbStamp').textContent=pos.toFixed(2)+' s'
  draw(at,dirty?0:dt,false,mode)
  if(play)audio.update(dt,p.v,p.rpm,.68,p.drift,p.boost,0)
  dirty=false
  if(play&&pos>=tape.end)toggle()
 })
 return {toggle,view,blur:()=>{if(play)toggle()},resize:()=>{dirty=true}}
}
