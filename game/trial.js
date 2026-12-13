import {Race,clamp,blend} from './race.js'
// Store the crossing time, lateral offset and yaw every four metres. Only
// cleanly completed trials replace the player's previous trajectory.
const step=4
export class Trace {
 constructor(track,data){
  this.track=track
  this.data=data||[0,200,0]
  this.prev=[0,0,2,0]
 }
 append(r){
  const a=this.prev
  for(let s=this.data.length/3*step;s<=r.s;s+=step){
   const f=clamp((s-a[0])/Math.max(r.s-a[0],1e-7))
   this.data.push(Math.round(1000*blend(a[1],r.time,f)),Math.round(100*blend(a[2],r.x,f)),Math.round(1000*blend(a[3],r.yaw,f)))
  }
  a[0]=r.s;a[1]=r.time;a[2]=r.x;a[3]=r.yaw
 }
 get valid(){
  if(this.data.length!==3*(1+this.track.len/step)||this.data[0]!==0)return false
  for(let i=3;i<this.data.length;i+=3){
   if(!(this.data[i]>this.data[i-3]&&Math.abs(this.data[i+1])<=780&&Math.abs(this.data[i+2])<750))return false
  }
  return true
 }
 at(s){
  const u=clamp(s/step,0,this.data.length/3-1),i=Math.min(Math.floor(u),this.data.length/3-2)
  return blend(this.data[3*i],this.data[3*i+3],u-i)/1000
 }
 car(t){
  const ms=t*1000,a=this.data
  let i=0,j=a.length/3-1
  if(ms>=a[j*3])return null
  while(j>i+1){const k=i+j>>1;if(a[3*k]<ms)i=k;else j=k}
  const f=clamp((ms-a[3*i])/(a[3*j]-a[3*i]))
  return {s:(i+f)*step,x:blend(a[3*i+1],a[3*j+1],f)/100,yaw:blend(a[3*i+2],a[3*j+2],f)/1000}
 }
}
const targets=new Map()
export function benchmark(track){
 if(targets.has(track.id))return targets.get(track.id)
 const test=new Race(track,()=>{},1,0),trace=new Trace(track)
 for(let i=0;!test.done&&i<16000;i++){
  let curve=track.bend(test.s+28)
  const target=clamp(curve*620,-4.8,4.8)
  const turn=clamp((target-test.x-test.vx*.21)*.38+curve*test.v*test.v*.014,-1,1)
  const boost=(test.s>85&&test.s<188)||(test.s>track.len*.48&&test.s<track.len*.505)||test.s>track.len-130
  test.tick(1/120,{accel:true,brake:false,steer:turn,hand:false,boost})
  trace.append(test)
 }
 targets.set(track.id,trace)
 return trace
}
export function loadTrial(track,load=true){
 let data
 try{data=JSON.parse(localStorage.getItem('apex-trace21-'+track.id))}catch{}
 const trace=new Trace(track,data)
 const own=!!(load&&Array.isArray(data)&&trace.valid)
 return {own,ghost:own?trace:benchmark(track),run:new Trace(track)}
}
export const trialGoal=track=>Math.ceil(benchmark(track).at(track.len)*10)/10
export function award(r){
 if(!r.done||r.timedOut)return 0
 if(r.mode===0)return 4-r.place
 if(r.mode===1){const diff=r.time-trialGoal(r.track);return diff<=0?3:diff<=4?2:1}
 return r.remaining>=8?3:r.remaining>=3?2:1
}
