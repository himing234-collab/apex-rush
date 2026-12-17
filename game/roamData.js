// World metadata, free driving integrator and navigation. All distances in metres.
import {clamp,lerp} from './race.js'
export const destinations=[
 ['霓虹港','NEON HARBOR','夜刃 K9','宽体街跑','雨夜沿着高架桥向北，穿过闪烁的巨幅霓虹。','FF49A3',78,1.02,1.07],
 ['星环城','ORBITAL CITY','白隼 S1','电驱原型车','在轨道城的白色塔群间，追逐穿梭机的投影。','63EFFF',86,1.14,1],
 ['撒哈拉','SAHARA','沙蝎 D6','沙漠越野皮卡','冲出车辙，沿金色沙脊追赶最后一线夕阳。','FFB641',64,.84,1.06],
 ['极光冰原','POLAR LIGHTS','冰鲨 P4','四驱拉力轿跑','对准极光，松开手刹，让轮胎在冰面上滑行。','6CFFD9',71,.57,1.04],
 ['熔火岛','CALDERA','赤焰 V8','赛道特别版','循着火山灰与熔岩的微光，寻找火口的边缘。','FF673C',81,.96,.95],
 ['赤岩峡谷','RED CANYON','响尾蛇 R2','后驱肌肉车','顺着岩层的弧线，在砂岩巨壁间甩出长弯。','FF9259',74,.8,.96],
 ['翡翠雨林','EMERALD WILDS','森蚺 X5','丛林探险车','沿着潮湿的林间小径，驶入树冠深处。','A7F969',61,.91,1.14],
 ['天空之镜','MIRROR SALT','流银 L7','长尾极速跑车','天地在盐湖交界。拉直方向，用尽一整管氮气。','FCA9F8',91,.93,.9],
 ['喜马拉雅','HIMALAYA','雪豹 H3','高山救援越野','迎着雪峰攀升，留意坡顶之后的急弯。','A3DCFF',66,.78,1.08]
].map(([name,en,model,body,story,accent,vmax,grip,turn],id)=>({name,en,model,body,story,accent:'#'+accent,vmax,grip,turn,id}))
export const gate=[0,-82,'穿越门']
export const cityPoints=id=>[[0,-120,id?'星门大道':'霓虹天桥'],[-240,-240,id?'升降塔':'午夜电台'],[360,-360,id?'卫星广场':'紫光穹顶'],[360,240,id?'喷泉广场':'光栅广场'],[-360,360,id?'空港航站':'南港码头']]
export const dist=(p,t)=>Math.hypot(p.x-t[0],p.z-t[1])
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const fmt=n=>String(n).padStart(2,'0')
export const clock=s=>fmt(Math.floor(s/60))+':'+fmt(Math.floor(s)%60)+'.'+Math.floor(s*10%10)
export class Streets{
 constructor(){
  this.roads=[];this.blocks=[];this.cells=new Map()
 }
 block=(x,z,w,h)=>{
  const b=[x-w,z-h,x+w,z+h];this.blocks.push(b)
  for(let X=Math.floor((b[0]-4)/32);X<=Math.floor((b[2]+4)/32);X++)
   for(let Z=Math.floor((b[1]-4)/32);Z<=Math.floor((b[3]+4)/32);Z++){
    const key=1024*X+Z
    if(!this.cells.has(key))this.cells.set(key,[])
    this.cells.get(key).push(b)
   }
 }
 road=(...segment)=>this.roads.push(segment)
 nearby(x,z){return this.cells.get(1024*Math.floor(x/32)+Math.floor(z/32))||[]}
 // The same cross sections supply the camera, road grip, map and tow service.
 closest(x,z){
  let best=Infinity,result
  for(const [a,b,c,d,width] of this.roads){
   const u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1))
   const X=a+t*u,Z=b+t*v,r=(X-x)**2+(Z-z)**2
   if(r<best){best=r;result={x:X,z:Z,yaw:Math.atan2(u,-v),width:width||12,dist:Math.sqrt(r)}}
  }
  return result||{x:0,z:45,yaw:0,width:14,dist:Infinity}
 }
 occluded(x,z,r=.4){
  return this.nearby(x,z).some(([a,b,c,d])=>x>a-r&&x<c+r&&z>b-r&&z<d+r)
 }
}
export class Driver{
 constructor(spec,streets,height,hit){
  this.spec=spec;this.streets=streets;this.height=height;this.hit=hit
  this.fuel=100;this.mileage=0;this.driftMeters=0;this.maxSpeed=0
  this.place(0,45,0)
 }
 place(x,z,yaw,speed=0){
  Object.assign(this,{x,z,yaw,speed,steer:0,brake:false,boost:false,drift:0,slip:0,shake:0,rpm:.13,gear:1,cool:0,groundClock:0,lock:false,reverse:0})
  this.y=this.height(x,z);this.fuel=100
 }
 tow(){
  let {x,z,yaw}=this.streets.closest(this.x,this.z)
  if(Math.cos(yaw-this.yaw)<0)yaw+=Math.PI
  if(Math.max(Math.abs(x),Math.abs(z))>617||this.streets.occluded(x,z,2.6))this.place(0,45,0)
  else this.place(x,z,yaw)
 }
 impact(nx,nz,power){
  if(this.cool>0||power<2)return
  this.cool=.32;this.shake=clamp(power/38)
  this.hit?.(this.shake)
 }
 tick(dt,k,traffic){
  const spec=this.spec,v=this.speed,a=Math.abs(v),offroad=spec.id>1
  if((this.groundClock-=dt)<=0){
   this.groundClock=.11
   const s=this.streets.closest(this.x,this.z)
   this.loose=offroad&&s.dist>s.width*.53
  }
  this.shake*=Math.exp(-5.2*dt);this.cool-=dt
  this.steer=lerp(this.steer,k.steer,k.steer?8.9:13,dt)
  this.brake=!!(k.brake||k.hand)
  if(!k.boost)this.lock=false
  this.boost=!!(k.boost&&!this.lock&&!k.brake&&this.fuel>0&&v>2)
  this.fuel=clamp(this.fuel+dt*(this.boost?-26:4.8+this.drift*19),0,100)
  if(!this.fuel)this.lock=true
  const trail=[2,6,8].includes(spec.id)
  const max=spec.vmax*(this.loose?(trail?.94:.8):1)
  const gas=!!k.accel&&!k.brake
  const slope=(this.height(this.x+Math.sin(this.yaw)*2,this.z-Math.cos(this.yaw)*2)-this.y)/2
  if(k.brake&&v>0)this.speed=Math.max(0,v-28*dt)
  else if(k.brake)this.speed=Math.max(-16,v-10*dt)
  else if(gas||this.boost)this.speed+=dt*((v<0?24:13.7+2.4*(spec.id===1))*(1-.6*clamp(v/max)**2)+(this.boost?16:0))
  else this.speed=Math.sign(v)*Math.max(0,a-dt*(2.45+.0017*a*a))
  this.speed-=dt*clamp(slope,-.36,.36)*9*clamp(a/5)
  const limit=max+(this.boost?19:0)
  if(this.speed>limit)this.speed=Math.max(limit,v-dt*15)
  if(k.hand)this.speed=Math.sign(this.speed)*Math.max(0,Math.abs(this.speed)-dt*(gas?11:14))
  const drift=!!(k.hand&&a>7&&Math.abs(this.steer)>.14)
  this.drift=lerp(this.drift,+drift,drift?7:3.7,dt)
  const turn=this.steer*spec.turn*Math.sign(v)*Math.min(a*.202,2.14/(1+a*.021))*(1+this.drift*.63)
  this.yaw=wrap(this.yaw+turn*dt)
  const grip=spec.grip*(this.loose?.82:1)
  this.slip=clamp((this.slip+turn*dt)*Math.exp(-dt*grip*(this.drift>0.25?2.4:10)), -1.05,1.05)
  const dir=this.yaw-this.slip,dx=Math.sin(dir),dz=-Math.cos(dir)
  this.x+=dx*this.speed*dt;this.z+=dz*this.speed*dt
  const resolve=(nx,nz,push)=>{
   this.x+=nx*push;this.z+=nz*push
   const into=-(nx*dx+nz*dz)*this.speed
   if(into<=0)return
   this.impact(nx,nz,into)
   const factor=Math.abs(nx*dx+nz*dz)
   if(factor>.57)this.speed*=-.17
   else{
    this.speed*=1-factor*.57
    this.slip=wrap(this.yaw-Math.atan2(dx+nx*factor*Math.sign(v)*1.08,-dz-nz*factor*Math.sign(v)*1.08))
   }
  }
  for(const axis of ['x','z']){
   if(Math.abs(this[axis])>647){
    const n=-Math.sign(this[axis])
    resolve(axis==='x'?n:0,axis==='z'?n:0,Math.abs(this[axis])-647)
   }
  }
  // Two axle discs slide along the sides of architecture and rocks.
  const sn=Math.sin(this.yaw),cs=Math.cos(this.yaw)
  for(const offset of [-1.14,1.14]){
   let X=this.x+offset*sn,Z=this.z-offset*cs
   for(const [l,t,r,b] of this.streets.nearby(X,Z)){
    const u=X-clamp(X,l,r),w=Z-clamp(Z,t,b),len=Math.sqrt(u*u+w*w)
    if(len>0&&len<1.13)resolve(u/len,w/len,1.13-len)
    else if(!len){
     const delta=Math.min(X-l,r-X,Z-t,b-Z)
     if(delta===X-l)resolve(-1,0,delta+1.13)
     else if(delta===r-X)resolve(1,0,delta+1.13)
     else if(delta===Z-t)resolve(0,-1,delta+1.13)
     else resolve(0,1,delta+1.13)
    }
   }
   for(const o of traffic){
    if(!o.active||Math.abs(X-o.x)>5||Math.abs(Z-o.z)>5)continue
    const s=clamp((X-o.x)*o.dx+(Z-o.z)*o.dz,-1.22,1.22)
    const u=X-o.x-o.dx*s,w=Z-o.z-o.dz*s,len=Math.hypot(u,w)
    if(len>.001&&len<2.05){resolve(u/len,w/len,2.05-len);o.wait=.75}
   }
  }
  this.y=this.height(this.x,this.z)
  this.mileage+=a*dt;this.driftMeters+=a*dt*this.drift;this.maxSpeed=Math.max(this.maxSpeed,a)
  this.gear=this.speed<-.2?'R':Math.min(7,1+Math.floor(a/12))
  this.rpm=clamp(.13+(this.gear==='R'?a/21:(a%12)/18+(this.gear>1?.23:0))+.11*gas+.14*this.drift)
 }
}
