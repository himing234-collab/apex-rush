import {gate} from './roamData.js'
import {clamp} from './race.js'
const N=131,S=10,L=N*N,idx=(x,z)=>Math.round(x/S+65)+N*Math.round(z/S+65)
const at=i=>[(i%N-65)*S,(Math.floor(i/N)-65)*S]
const yellow='#ffda32',teal='#71f9f0',purple='#cc96ff'
function mapTexture(streets,id){
 const map=document.createElement('canvas')
 map.width=map.height=1400
 const g=map.getContext('2d');g.translate(700,700)
 g.fillStyle='#101b2c';g.fillRect(-700,-700,1400,1400)
 g.fillStyle=id<2?'#1d3048':'#1b3442';g.fillRect(-650,-650,1300,1300)
 g.lineWidth=1;g.strokeStyle='#93c5ee2e'
 for(let i=-600;i<=600;i+=100){
  g.beginPath();g.moveTo(i,-650);g.lineTo(i,650);g.moveTo(-650,i);g.lineTo(650,i);g.stroke()
 }
 g.fillStyle=id<2?'#0d192a':'#0d212d'
 for(const [l,t,r,b] of streets.blocks)g.fillRect(l,t,r-l,b-t)
 g.lineCap='round'
 for(let j=0;j<2;j++){
  g.strokeStyle=j?'#71879e':'#111e32'
  for(const [x,z,X,Z,w] of streets.roads){
   g.lineWidth=(w||14)+(j?0:4);g.beginPath();g.moveTo(x,z);g.lineTo(X,Z);g.stroke()
  }
 }
 g.strokeStyle='#f5b86595';g.lineWidth=3;g.setLineDash([8,8]);g.strokeRect(-650,-650,1300,1300)
 return map
}
// A* over a ten-metre grid. Cheap road cells guide the route through real junctions.
// The last metres to a freely placed pin can run off the surveyed network.
function network(streets,id){
 const cost=new Float32Array(L).fill(id<2?3.8:2.85)
 for(const [x,z,X,Z,w] of streets.roads){
  const n=Math.ceil(Math.hypot(X-x,Z-z)/3)
  for(let i=0;i<=n;i++){
   const k=idx(x+(X-x)*i/n,z+(Z-z)*i/n)
   cost[k]=1
   if(w>20)for(const j of [-N,-1,1,N])cost[k+j]=Math.min(1.2,cost[k+j])
  }
 }
 for(let i=0;i<L;i++)if(streets.occluded(...at(i),2))cost[i]=Infinity
 const score=new Float32Array(L),prev=new Int32Array(L),closed=new Uint8Array(L)
 return (p,t)=>{
  const start=idx(p.x,p.z),goal=idx(...t)
  score.fill(Infinity);prev.fill(-1);closed.fill(0)
  score[start]=0
  const q=[[0,start]]
  let best=start,h=Infinity
  while(q.length){
   const f=q.pop()[1]
   if(closed[f])continue
   closed[f]=1
   const gap=Math.hypot(f%N-goal%N,Math.floor(f/N)-Math.floor(goal/N))
   if(gap<h){best=f;h=gap}
   if(f===goal)break
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    if((!i&&!j)||f%N+i<0||f%N+i>=N)continue
    const v=f+i+N*j
    if(v<0||v>=L||closed[v]||!Number.isFinite(cost[v]))continue
    if(i&&j&&!Number.isFinite(cost[f+i]+cost[f+N*j]))continue
    const value=score[f]+cost[v]*(i&&j?1.41421:1)
    if(value>=score[v])continue
    score[v]=value;prev[v]=f
    const rank=value+Math.hypot(v%N-goal%N,Math.floor(v/N)-Math.floor(goal/N))
    let lo=0,hi=q.length
    while(lo<hi){const m=(lo+hi)>>1;if(q[m][0]>rank)lo=m+1;else hi=m}
    q.splice(lo,0,[rank,v])
   }
  }
  const path=[t]
  while(best!==start&&best!==-1){path.push(at(best));best=prev[best]}
  path.push([p.x,p.z])
  return path.reverse()
 }
}
export class Navigator{
 constructor(level){
  this.level=level;this.map=mapTexture(level.streets,level.id)
  this.route=network(level.streets,level.id);this.path=[]
 }
 update(target){
  const p=this.level.driver
  if(this.target!==target||!this.last||Math.hypot(p.x-this.last.x,p.z-this.last.z)>13){
   this.last={x:p.x,z:p.z}
   this.target=target;this.path=target?this.route(p,target):[]
  }
  if(this.path.length)this.path[0]=[p.x,p.z]
  let d=0
  for(let i=1;i<this.path.length;i++)d+=Math.hypot(this.path[i][0]-this.path[i-1][0],this.path[i][1]-this.path[i-1][1])
  this.distance=d
 }
 pin(event,canvas){
  const r=canvas.getBoundingClientRect()
  const x=clamp(1400*((event.clientX-r.left)/r.width-.5),-640,640)
  const z=clamp(1400*((event.clientY-r.top)/r.height-.5),-640,640)
  for(const t of [...this.level.points,gate])if(Math.hypot(t[0]-x,t[1]-z)<40)return t
  if(this.level.streets.occluded(x,z,2)){
   const a=this.level.streets.closest(x,z)
   return [a.x,a.z,'自定路标']
  }
  return [x,z,'自定路标']
 }
 draw(canvas,bits,full=false){
  const g=canvas.getContext('2d'),w=canvas.width,r=w/2,{driver:p,points,traffic}=this.level
  const k=full?w/1400:.81-Math.min(.31,Math.abs(p.speed)*.004)
  const dot=(x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
  g.clearRect(0,0,w,w);g.save();g.translate(r,r)
  if(!full){dot(0,0,r-5,'#081626');g.clip();g.rotate(-p.yaw)}
  g.scale(k,k)
  if(!full)g.translate(-p.x,-p.z)
  g.drawImage(this.map,-700,-700)
  if(this.path.length){
   g.beginPath();for(const t of this.path)g.lineTo(t[0],t[1])
   g.lineWidth=(full?7:6)/k;g.lineJoin='round';g.strokeStyle=yellow;g.stroke()
  }
  for(const v of traffic)if(v.active)dot(v.x,v.z,4/k,'#dceaff')
  const flag=(t,color,txt)=>{
   g.save();g.translate(t[0],t[1]);g.scale(1/k,1/k)
   if(!full)g.rotate(p.yaw)
   const a=full?22:12
   if(this.target===t){dot(0,0,a*1.6,'#ffdc3444');g.strokeStyle=yellow;g.lineWidth=3;g.stroke()}
   dot(0,0,a+3,'#09132b');dot(0,0,a,color)
   if(full){g.fillStyle='#091328';g.font='900 26px Inter, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,0,1)}
   g.restore()
  }
  points.forEach((t,i)=>flag(t,bits&(1<<i)?teal:yellow,i+1))
  flag(gate,purple,'↗')
  if(this.target&&!points.includes(this.target)&&this.target!==gate)flag(this.target,yellow,'+')
  g.translate(p.x,p.z);g.rotate(p.yaw);g.scale(1/k,1/k)
  if(full)g.scale(1.42,1.42)
  g.beginPath();g.moveTo(0,-21);g.lineTo(15,15);g.lineTo(0,8);g.lineTo(-15,15);g.closePath()
  g.fillStyle='white';g.strokeStyle='#08162c';g.lineWidth=6;g.stroke();g.fill();g.restore()
  if(!full){
   g.save();g.translate(r,r);g.strokeStyle='#ecf8ffbd';g.lineWidth=3;g.beginPath();g.arc(0,0,r-6,0,Math.PI*2);g.stroke()
   g.font='900 22px Inter';g.textAlign='center';g.fillStyle='#fff'
   g.fillText('N',-Math.sin(p.yaw)*(r-23),-Math.cos(p.yaw)*(r-23)+8)
   if(this.target){
    const a=Math.atan2(this.target[0]-p.x,p.z-this.target[1])-p.yaw
    if(Math.hypot(this.target[0]-p.x,this.target[1]-p.z)*k>r-12){
     g.rotate(a);g.fillStyle=yellow;g.beginPath();g.moveTo(0,-r);g.lineTo(12,-r+19);g.lineTo(-12,-r+19);g.fill()
    }
   }
   g.restore()
  }
 }
}
