import assert from 'node:assert/strict'
import {GravityRace,events,pads,gates,specs,targets} from './gravityRace.js'
const dt=1/120
const tick=(race,n,k)=>{for(let j=0;j<n;j++)race.tick(dt,k)}
const sum=a=>a.reduce((total,x)=>total+x,0)
const clean=r=>{
 const p=r.p
 assert.ok(Number.isFinite(p.x+p.v+p.s+p.slip+p.rpm))
 assert.ok(p.gas>=0&&p.gas<=100&&p.v>=0&&p.v<=99)
 assert.ok(r.place>=1&&r.place<=9)
}
function play(event,id,policy,laps=2){
 const r=new GravityRace(event,id,laps)
 assert.equal(new Set(r.cars.map(a=>a.id)).size,9)
 assert.equal(r.medal,0)
 let air=false
 for(let j=0;j<210*120&&!r.p.finish;j++){
  const {s,x}=r.p
  const pad=r.track.pads.find(([q])=>q>=s&&q-s<78)
  const gate=r.track.gates.find(([q])=>q>=s-4&&q-s<54)
  const target=s>r.track.jump(s)-40&&s<r.track.jump(s)+140?0:gate?-Math.sign(gate[1])*2:pad?pad[1]:0
  const steer=Math.abs(target-x)>.75?Math.sign(target-x):0
  if(policy==='straight')r.tick(dt,{accel:true,steer:0,boost:true})
  else if(policy==='expert')r.tick(dt,{accel:r.count<.3,steer,hand:r.p.air>0,boost:s<r.start+145||s>342&&s<410||s>885&&s<1060||s>1540&&s<1689||s>1790})
  else r.tick(dt,{accel:true,steer,boost:s<225||s>880&&s<1070||s>1560})
  if(r.p.air>0)air=true
  clean(r)
 }
 assert.ok(r.p.finish,[id,event,r.p.s,r.failures].join('/'))
 if(r.track.jumps.length)assert.ok(air)
 assert.equal(r.splits.length,r.laps)
 assert.equal(r.splits.at(-1).time,r.t)
 assert.ok(r.passes<=8&&r.nears<=r.passes&&r.maxCombo<=9)
 const end=r.t
 r.tick(dt,{accel:true})
 assert.equal(end,r.t)
 return r
}

let wins=0
for(let event=0;event<events.length;event++){
 const [gold,silver,bronze]=targets[event]
 assert.ok(gold<silver&&silver<bronze)
 for(let id=0;id<9;id++)if(play(event,id).place===1)wins++
}
assert.ok(wins)
// Unsteered boost cannot replace line choice. The same nine cars race both strategies.
const straight=specs.map((_,id)=>play(0,id,'straight'))
const expert=specs.map((_,id)=>play(0,id,'expert'))
const mean=(runs,k)=>sum(runs.map(r=>r[k]))/runs.length
assert.ok(mean(expert,'t')+2<mean(straight,'t'))
assert.ok(mean(straight,'place')>mean(expert,'place')+2)
assert.ok(expert.some(r=>r.medal===3))
assert.ok(straight.every(r=>r.place>1))
assert.deepEqual(play(0,0,'expert').splits,expert[0].splits)

// The eight opponents still compete and finish if the user stays on the grid.
const idle=new GravityRace()
tick(idle,120*190,{})
assert.equal(idle.cars.filter(c=>c.finish).length,8)
assert.equal(idle.p.s,0)
assert.ok(new Set(idle.cars.map(c=>c.finish)).size>5)
for(const [s,v,x] of [[970,17,0],[1689,30,0],[1689,65,11]]){
 const r=new GravityRace()
 r.count=0;Object.assign(r.p,{s,v,x})
 for(let i=0;i<480&&!r.failures;i++)r.tick(dt,{steer:0})
 assert.equal(r.failures,1)
 assert.ok(r.p.s<s&&r.p.ghost>0)
}
const jump=new GravityRace(4,0,1)
for(let i=0;i<12000&&!jump.p.finish;i++)jump.tick(dt,{steer:0,accel:true,boost:true,hand:jump.p.air>0})
assert.equal(jump.rolls,2)
assert.ok(jump.p.finish)

function solo(s,x=0,v=56){
 const r=new GravityRace()
 r.cars=[r.p];r.count=0;Object.assign(r.p,{s,x,v})
 return r
}
const start=new GravityRace()
tick(start,274,{})
tick(start,28,{accel:true})
assert.ok(start.p.launch>0)
const early=new GravityRace()
tick(early,302,{accel:true})
assert.equal(early.p.launch,0)
const turn=solo(91),coast=solo(91),brake=solo(91)
tick(turn,40,{steer:1,hand:true,accel:true})
tick(coast,40,{steer:1,accel:true})
tick(brake,40,{steer:1,brake:true})
assert.ok(turn.p.slip>coast.p.slip+.15&&brake.p.v<coast.p.v-8)
turn.tick(dt,{accel:true})
assert.ok(turn.p.burst>0&&turn.driftMeters>=15)
const hold=solo(91)
tick(hold,48,{hand:true,accel:true})
hold.tick(dt,{accel:true})
assert.equal(hold.p.burst,0)

// The barrier has a common cooldown, independent of actor identity.
const [q,x]=gates[0],panel=solo(q-2.8,x)
panel.tick(dt,{})
assert.equal(panel.hits,1)
assert.equal(panel.bashes.get(q),panel.t)
for(const blocked of [false,true]){
 panel.t=blocked?1:.3;Object.assign(panel.p,{s:q-2.8,x,v:55,hit:0})
 panel.tick(dt,{})
 assert.equal(panel.hits,blocked?2:1)
}
const wake=solo(70)
wake.cars.push({...wake.p,i:1,s:85,id:2,lane:0})
tick(wake,24,{accel:true})
assert.ok(wake.p.draft>.25)
console.log('PASS 45 car/event combinations, '+wins+' wins, 18 paired cup runs, idle grid, recovery, timed launch, draft, drift, braking, shared barriers and barrel roll.')
console.log('Cup mean seconds, targeted vs unsteered:',mean(expert,'t').toFixed(2),mean(straight,'t').toFixed(2))

// The spectator tape must remain independent of later simulation and hold
// position when scrubbing past the finish.
const {capture}=await import('./gbReplay.js')
const recorder=capture(),run=new GravityRace(4,0,1)
for(let n=0;n<12000&&!run.p.finish;n++){
 run.tick(dt,{accel:true,boost:true,hand:run.p.air>0})
 recorder.take(run)
}
const replay=recorder.tape()
assert.equal(replay.end,run.p.finish)
assert.equal(replay.seek(0).p.s,0)
assert.equal(replay.seek(replay.end+10).p.s,4600)
const middle=replay.seek(3).p.s
run.p.s=-999
assert.equal(replay.seek(3).p.s,middle)
assert.equal(replay.seek(3).cars.length,9)
let peak=0
for(let i=0;i<replay.end;i+=.1){
 const a=replay.seek(i)
 assert.ok(a.cars.every(c=>Number.isFinite(c.s+c.air+c.dx)))
 peak=Math.max(peak,a.p.air)
}
assert.ok(peak>5)
console.log('PASS replay sampling, jump, seeking, finish, record isolation')

for(const laps of [1,3]){
 const r=play(0,7,'expert',laps)
 assert.equal(r.splits.length,laps)
 assert.equal(r.p.completed,laps-1)
 assert.equal(r.splits.at(-1).s,laps*4800)
 assert.ok(r.splits.every((line,i)=>line.time>(r.splits[i-1]?.time||0)))
}
const seam=solo(4799.9,0,75)
seam.cars.push({...seam.p,i:1,s:11,completed:1,id:2,lane:0})
seam.tick(dt,{accel:true})
assert.equal(seam.place,2)
assert.equal(seam.p.completed,1)
assert.ok(seam.p.draft>0&&!seam.p.finish&&seam.p.v>70)
const {route}=await import('./gbRoute.js')
for(let i=2160;i<4800;i++){
 const a=route(i),b=route(i+1)
 assert.ok(Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-1)<.001)
}
console.log('PASS 1/2/3 laps, loop closure, timing, position and drafting across finish line')
