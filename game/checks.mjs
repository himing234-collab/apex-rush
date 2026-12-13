import {Race,Track,clamp} from './race.js'
import assert from 'node:assert/strict'
import {award,Trace,benchmark} from './trial.js'
function lap(id,mode,setup,period){
 let track=new Track(id),r=new Race(track,()=>{},mode,setup),target=2,steer=0,nitro=false
 let trace=new Trace(track)
 r.start(true)
 for(let i=0;i<120*210&&!r.done;i++){
  if(!(i%period)){
   let k0=track.bend(r.s+18),best=Infinity,choice=target
   for(let lane of [-6,-2,2,6]){
    let cost=Math.abs(lane-r.x)*.42+Math.abs(lane-380*k0)*.3+Math.abs(lane-target)*.57
    for(let b of r.cars){
     let gap=b.s-r.s
     if(gap< -4.6||gap>11+Math.max(r.v-b.v,14)*1.14)continue
     let sep=Math.abs(lane-b.x)
     if(sep<2.62)cost+=850/(6+Math.max(gap,0))
     if(gap<9&&b.x>=Math.min(r.x,lane)&&b.x<=Math.max(r.x,lane))cost+=100
    }
    if(cost<best){choice=lane;best=cost}
   }
   target=choice
   const error=(target-r.x)-r.vx*.135+k0*r.v*r.v*.029
   steer=Math.abs(error)>.44?Math.sign(error):0
   nitro=!r.blocked&&r.boost>12&&Math.abs(k0)<.0048
  }
  r.tick(1/120,{accel:true,brake:false,steer,hand:false,boost:nitro})
  assert.ok(Number.isFinite(r.v)&&r.v<=93&&r.v>=0)
  assert.ok(Math.abs(r.x)<=7.65 && r.boost>=0 && r.boost<=100)
  trace.append(r)
 }
 assert.equal(r.done,true)
 assert.equal(r.timedOut,false)
 assert.equal(r.s,track.len)
 assert.equal(r.splits.length,3)
 assert.ok(r.splits[0]<r.splits[1] && r.splits[1]<r.splits[2])
 assert.equal(r.time,r.splits[2])
 if(mode===1){
  assert.ok(trace.valid)
  assert.ok(Math.abs(trace.at(track.len)-r.time)<.001)
  for(let t=4;t<r.time-2;t+=3)assert.ok(Math.abs(trace.at(trace.car(t).s)-t)<.001)
 }
 console.log([id,mode,setup,r.time.toFixed(2),r.place,award(r),r.hits,r.near].join(' '))
}
for(let mode of [0,1,2])for(let id=0;id<3;id++)for(let s of [0,1,2])lap(id,mode,s,12)

// Negative controls. No steering, no lift of the boost button.
const gas={accel:true,steer:0,brake:false,hand:false,boost:false}
for(let id=0;id<3;id++){
 const t=new Track(id)
 assert.ok(benchmark(t).valid)
 for(let boost of [true,false]){
  const r=new Race(t)
  let control={...gas,boost}
  for(let i=0;i<120*180&&!r.done;i++)r.tick(1/120,control)
  assert.ok(r.done&&r.place>1)
  assert.equal(r.boosts,boost?1:0)
  console.log('no steering',id,boost,r.time.toFixed(2),r.place,r.boosts)
 }
 const timeout=new Race(t,()=>{},2)
 while(!timeout.done&&timeout.time<36)timeout.tick(1/120,{...gas,accel:false})
 assert.ok(timeout.timedOut)
 assert.equal(award(timeout),0)
}
for(const [id,low,high] of [[0,0,19],[1,0,62],[2,-23,15]]){
 const track=new Track(id)
 const heights=track.path.map(p=>p.y)
 assert.equal(Math.min(...heights),low);assert.equal(Math.max(...heights),high)
 for(let s=0;s<track.len;s+=1){
  assert.ok(Math.abs(track.grade(s))<.13)
  assert.equal(track.at(s,6).y,track.at(s,-6).y)
  assert.ok(Math.abs(track.grade(s+1)-track.grade(s))<.002)
 }
 assert.equal(track.tunnel(2424),Number(id===2))
 assert.equal(track.tunnel(3000),0)
}
const track=new Track(0)
function solo(){return new Race(track,()=>{},1)}
const mock=(s,x,v=21)=>({s,x,v,lock:0,vx:0,ai:false})
// Overtakes must cross the other car, not merely end up ahead of it.
for(const [s,x,near] of [[-100,2,0],[10,4.42,1],[10,6,0],[10,2,0]]){
 const r=solo()
 r.v=50;r.cars=[mock(s,x)]
 for(let i=0;i<180;i++)r.tick(1/120,gas)
 assert.equal(r.near,near)
}
const wake=solo()
wake.cars=[mock(16,2,42)];wake.v=40;wake.boost=0
for(let i=0;i<120;i++)wake.tick(1/120,gas)
assert.ok(wake.draft>.99&&wake.boost>7)
let slide=solo()
slide.v=58;slide.x=-3;slide.s=255
for(let i=0;i<45;i++)slide.tick(1/120,{...gas,hand:true,steer:1})
assert.ok(slide.driftPending>0&&slide.score===0)
for(let i=0;i<88;i++)slide.tick(1/120,gas)
assert.ok(slide.score>0)
slide.driftPending=80;slide.impact(1)
assert.equal(slide.driftPending,0)
const scrape=solo()
scrape.x=7.62;scrape.v=48
for(let i=0;i<720;i++)scrape.tick(1/120,{...gas,steer:1})
assert.ok(scrape.v>8&&scrape.hits<=2)
const launch=solo()
launch.start(true)
assert.equal(launch.boost,94)
assert.ok(launch.v>0)
const hit=(s,x,speed,vx)=>{
 const r=solo()
 r.v=51;r.vx=vx
 const c=mock(s,x,speed);c.prev=s
 r.contact(c,0,1/120)
 assert.equal(r.hits,1)
 assert.equal(r.damage>0,true)
 const d=r.damage
 r.contact(c,0,1/120)
 assert.equal(r.damage,d)
 return r
}
const front=hit(4,2,12,0),slow=hit(4,2,48,0),rear=hit(-4,2,72,0)
const left=hit(.2,.3,47,-7),right=hit(.2,3.7,47,7)
for(const [run,part] of [[front,'front'],[rear,'rear'],[left,'left'],[right,'right']]){
 assert.equal(run.part,part)
 for(const k in run.wear)assert.equal(run.wear[k]>0,k===part)
}
assert.ok(front.damage>slow.damage && front.wear.front>slow.wear.front)
assert.equal(slow.loss,0)
assert.ok(scrape.wear.right>0&&scrape.wear.left===0)
assert.ok(scrape.hits===1)
let dent=solo(),pristine=solo()
for(let i=0;i<14;i++)dent.impact(1,'right',1)
assert.equal(dent.damage,100)
assert.equal(dent.wear.right,1)
assert.equal(dent.loss,1)
for(let i=0;i<400;i++){
 dent.tick(1/120,gas);pristine.tick(1/120,gas)
}
assert.ok(dent.v<pristine.v&&dent.v>0)
assert.equal(pristine.damage,0)
assert.ok(Object.values(pristine.wear).every(n=>n===0))
dent.v=pristine.v=73
for(let i=0;i<70;i++){
 dent.tick(1/120,gas);pristine.tick(1/120,gas)
}
assert.ok(dent.v<=74*.95&&pristine.v>dent.v)
const slopeTrack=new Track(1)
const up=new Race(slopeTrack,()=>{},1),down=new Race(slopeTrack,()=>{},1)
up.s=1840;down.s=2590
up.v=down.v=46
up.tick(1/120,gas);down.tick(1/120,gas)
assert.ok(up.v<down.v)
console.log('PASS elevations, grade, tunnel, front/rear/left/right, repeat contact, severity, damage limits, clean starts and acceleration.')
console.log('PASS 27 complete runs, six no-steering runs, timeouts, trace interpolation, launch, draft, near misses, drift and wall recovery.')
