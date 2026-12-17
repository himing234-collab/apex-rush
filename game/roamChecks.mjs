import assert from 'node:assert/strict'
import {destinations,Driver,Streets,dist,gate} from './roamData.js'
import {makeRoamCar} from './roamCars.js'
const flat=()=>0, dt=1/120
const run=(p,t,keys={})=>{
 for(let i=0;i<Math.round(t/dt);i++)p.tick(dt,{steer:0,...keys},[])
}
const streets=new Streets()
streets.road(0,600,0,-600,26)
streets.block(24,0,6,40)
assert.equal(streets.occluded(16,0),false)
assert.equal(streets.occluded(21,0),true)
const models=new Set()
for(const spec of destinations){
 const p=new Driver(spec,streets,flat)
 run(p,dt);assert.ok(Number.isFinite(p.rpm))
 let near=false
 for(let i=0;i<650;i++){
  p.tick(dt,{steer:0,accel:true},[])
  near ||= dist(p,gate)<2
 }
 assert.ok(near)
 p.place(0,500,0,spec.vmax)
 run(p,3.6,{accel:true,boost:true})
 assert.ok(p.speed<=spec.vmax+19&&p.speed>spec.vmax)
 run(p,1,{accel:true,boost:true});assert.equal(p.lock,true)
 const empty=p.fuel
 run(p,.5);assert.ok(p.fuel>empty)
 p.place(0,0,0)
 run(p,1,{brake:true});assert.ok(p.speed<0&&p.gear==='R'&&p.z>0)
 p.place(0,0,0,25)
 run(p,.7,{hand:true,steer:1,accel:true})
 assert.ok(p.yaw>.3&&p.x>0&&p.drift>.5&&p.driftMeters>2)
 p.place(0,0,Math.PI/2,56)
 run(p,.42);assert.ok(p.x<17&&p.speed<0&&p.shake>0)
 p.tow();assert.equal(p.x,0)
 p.place(0,-646,0,70);run(p,.25);assert.ok(p.z>=-647&&p.speed<0)
 const car=makeRoamCar(spec.id)
 car.update(dt,{speed:40,steer:-1,brake:false,boost:true,time:1})
 car.root.updateMatrixWorld()
 let vertices=0
 car.root.traverse(o=>{
  assert.ok(o.matrixWorld.elements.every(Number.isFinite))
  if(!o.isMesh)return
  const pos=o.geometry.attributes.position
  assert.ok(pos.array.every(Number.isFinite))
  vertices+=pos.count
 })
 assert.ok(vertices>10000)
 models.add(spec.model)
}
assert.equal(models.size,9)
console.log('PASS nine vehicles, mesh validity, portal approach, speed limits, fuel, reverse, drift, impacts, tow and bounds.')
