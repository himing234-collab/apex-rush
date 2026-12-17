import {tracks,GravityRace} from './gravityRace.js'
import assert from 'node:assert/strict'
for(const tr of tracks.slice(1)){
 const {LAP,route,id}=tr
 let a=route(LAP-.01),b=route(0)
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.011)
 for(let laps=1;laps<=3;laps++){
  const r=new GravityRace(id,7,laps)
  for(let i=0;i<120*290&&!r.p.finish;i++)r.tick(1/120,{accel:true,boost:true})
  console.log(id,laps,r.t,r.splits.length,r.cars.map(c=>c.completed+(c.finish?1:0)))
  assert.equal(r.splits.length,laps)
  assert.equal(r.p.s,LAP)
 }
}
