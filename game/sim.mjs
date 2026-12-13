import {Race,Track,clamp} from './race.js'
for(let id=0;id<3;id++){
const track=new Track(id)
for(let difficulty of [0,1,2,3]){
 let count={},r=new Race(track,n=>count[n]=(count[n]??0)+1),desired=2,steer=0
 for(let i=0;i<120*180&&!r.done;i++){
 if(i%14===0){
  let cost=Infinity
  for(let l of [-6,-2,2,6]){
   let risk=Math.abs(l-r.x)*.34+Math.abs(l)*.12+Math.abs(l-desired)*.6
   if(difficulty>1)for(let b of r.cars)if(b.s-r.s>=-4&&b.s-r.s<10+Math.max(r.v-b.v,12)*1.18&&Math.abs(l-b.x)<2.8)risk+=40/(.05+Math.max(b.s-r.s,1)*.05)
   if(risk<cost){desired=l;cost=risk}
  }
  const err=(desired-r.x)-r.vx*.12
  steer=difficulty==0?0:Math.abs(err)>.52?Math.sign(err):0
 }
 r.tick(1/120,{accel:true,brake:false,steer,hand:false,boost:difficulty===3&&true})
 if(!Number.isFinite(r.s))throw Error('physics')
 }
 console.log({id,difficulty,s:r.s,dist:r.rivals.map(b=>Math.round(r.s-b.s)),time:r.time.toFixed(2),place:r.place,...count})
}
}
