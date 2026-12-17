import * as T from 'three'
import {makeRoamCar} from './roamCars.js'
import {buildCity} from './roamCities.js'
import {buildWild} from './roamWild.js'
import {makeTraffic} from './traffic.js'
import {canvas,tex} from './lighting.js'
import {makeAtmosphere,weather} from './roamSky.js'
import {clamp,lerp,seeded} from './race.js'
import {destinations,Streets,Driver,cityPoints,gate,wrap} from './roamData.js'
import {drivingEffects} from './effects.js'
const {PI,sin,cos,hypot,atan2}=Math
function shadowMap(){
 return tex(canvas(128,128,g=>{
  const grad=g.createRadialGradient(64,64,0,64,64,64)
  for(const [t,c] of [[0,'#fff'],[.51,'#fffe'],[.7,'#fffc'],[.83,'#fff6'],[1,'#fff0']])grad.addColorStop(t,c)
  g.fillStyle=grad;g.fillRect(0,0,128,128)
 }))
}
function ground(map,w,d,c,opacity,glow=false){
 const o=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,color:c,transparent:true,depthWrite:false,opacity,blending:glow?T.AdditiveBlending:T.NormalBlending}))
 o.rotation.x=-PI/2;o.position.y=.062;return o
}
function gateway(scene,height){
 const g=new T.Group();scene.add(g)
 g.position.set(gate[0],height(gate[0],gate[1])+3.15,gate[1])
 const build=(r,tube,c,len=PI*2,angle=0,z=0)=>{
  const m=new T.Mesh(new T.TorusGeometry(r,tube,6,88,len),new T.MeshBasicMaterial({color:c}))
  m.rotation.z=angle;m.position.z=z;g.add(m);return m
 }
 build(7.4,.27,0x212044);build(7.35,.11,0xffffff,PI*2,0,.24)
 build(6.95,.066,0x71fffa);build(7.95,.049,0xeb6cff)
 const band=build(7.74,.12,0x70ffff,PI*.62,.5)
 const ticks=new T.InstancedMesh(new T.BoxGeometry(.15,.62,.2),new T.MeshBasicMaterial({color:0xd590ff}),92)
 for(let i=0;i<92;i++){
  const a=2*PI*i/92
  ticks.setMatrixAt(i,new T.Matrix4().makeRotationZ(a).scale(new T.Vector3(1,i%4?.36:1,1)).setPosition(-sin(a)*8.21,cos(a)*8.21,0))
 }
 g.add(ticks)
 const portal=new T.Mesh(new T.CircleGeometry(7.02,80),new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{time:{value:0}},
  vertexShader:`varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 q;uniform float time;void main(){
   float r=length(q),a=atan(q.y,q.x);
   float w=sin(14.*a-26.*r+time*2.+sin(3.*a+time)*2.);
   float d=pow(r,6.)*.65+pow(r,2.)*(.29+.13*w)*(.65+.35*sin(r*96.-time*5.));
   gl_FragColor=vec4(mix(vec3(.22,.93,1.),vec3(.74,.14,1.),.5+.5*sin(4.*a+time)),d+.035);
   #include <colorspace_fragment>
  }`
 }))
 g.add(portal)
 return time=>{ticks.rotation.z=-time*.18;band.rotation.z=time;portal.material.uniforms.time.value=time}
}
function signal(scene){
 const pointer=new T.Group()
 const mat=new T.MeshBasicMaterial({color:0xffd127,side:T.DoubleSide})
 const stone=new T.Mesh(new T.OctahedronGeometry(.92),mat)
 stone.scale.set(.83,1.24,.83);stone.position.y=4.6
 const ring=new T.Mesh(new T.RingGeometry(4.45,4.67,72),mat)
 ring.rotation.x=-PI/2;ring.position.y=.21
 const rays=new T.Mesh(new T.CylinderGeometry(.18,.1,55,7,1,true),new T.MeshBasicMaterial({color:0xffde54,transparent:true,opacity:.31,depthWrite:false}))
 rays.position.y=28;pointer.add(rays,stone,ring);scene.add(pointer)
 return (time,t,height)=>{
  pointer.visible=!!t&&t!==gate
  if(!pointer.visible)return
  pointer.position.set(t[0],height(t[0],t[1]),t[1])
  stone.rotation.y=time*1.6;stone.position.y=4.65+.32*sin(time*2.8)
  ring.scale.setScalar(1+.07*sin(time*3))
 }
}
function commuters(scene,rand,shadow,id){
 const cars=[],contact=ground(shadow,3.5,6.3,0x050712,.86)
 for(let i=0;i<88;i++){
  const row=i%11-5,dir=(i%4<2?1:-1),along=i%2
  const root=makeTraffic([0xffa32e,0x202945,0xeaeffb,0xca1948,0x5699b3,0x456992][i%6],i%3)
  root.add(contact.clone());scene.add(root)
  const offset=row*120+dir*(i<44?6:10)
  let x=along?offset:rand()*1240-620,z=along?rand()*1240-620:offset
  if(Math.abs(x)<12&&Math.abs(z)<100)z+=215
  // A pair of heading-away drivers frame the opening boulevard.
  if(row===0&&dir===1&&along)z=i<44?-16:-143
  if(row===0&&dir===-1&&along)z=i<44?-65:-232
  const dx=along?0:dir,dz=along?-dir:0
  root.rotation.y=-atan2(dx,-dz)
  cars.push({root,x,z,dx,dz,v:10+rand()*9,wait:0,active:true})
 }
 return cars
}
function updateTraffic(cars,p,dt,time){
 for(const o of cars){
  o.wait=Math.max(0,o.wait-dt)
  const dx=p.x-o.x,dz=p.z-o.z,front=dx*o.dx+dz*o.dz
  const blocked=front>0&&front<8&&Math.abs(dx*o.dz-dz*o.dx)<2.25
  const along=o.x*o.dx+o.z*o.dz
  const cross=120*Math.ceil(along/120)-along
  const red=cross>16&&cross<19&&((time%18<9)===!!o.dx)
  if(!o.wait&&!blocked&&!red){
   o.x+=o.dx*dt*o.v;o.z+=o.dz*dt*o.v
   if(Math.abs(o.x)>660)o.x*=-.995
   if(Math.abs(o.z)>660)o.z*=-.995
  }
  o.root.visible=o.active=dx*dx+dz*dz<160*160
  if(o.active)o.root.position.set(o.x,.045,o.z)
 }
}
export class Expedition{
 constructor(host,id,impact){
  this.host=host;this.id=id;this.spec=destinations[id];this.time=0
  this.camera=new T.PerspectiveCamera(56,innerWidth/innerHeight,.095,1750)
  this.camera.rotation.order='YXZ'
  const scene=this.scene=new T.Scene(),rand=seeded(31119+id*19),streets=this.streets=new Streets()
  const sky=host.sky.material.uniforms.photo.value,roadTex=host.road.uniforms.tar.value
  this.cube=makeAtmosphere(host.renderer,scene,id,sky)
  const ctx={scene,id,rand,roadTex,T,road:streets.road,block:streets.block}
  const land=this.land=(id<2?buildCity(ctx):buildWild(ctx))||{}
  this.height=land.height||(()=>0)
  this.points=land.points||cityPoints(id)
  this.driver=new Driver(this.spec,streets,this.height,impact)
  // Sample the streets at car height for the glossy paint, glass and rims.
  if(id<2){
   land.update?.(0,0,this.driver)
   const reflection=this.reflection=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
   const probe=new T.CubeCamera(.3,550,reflection)
   probe.position.set(0,1.24,45)
   // Road reflections use a projected texture. Skip that pass while baking the probe.
   const pavement=scene.children.find(o=>o.material?.uniforms?.viewport)
   if(pavement)pavement.visible=false
   try{probe.update(host.renderer,scene)}finally{if(pavement)pavement.visible=true}
  }
  this.car=makeRoamCar(id);scene.add(this.car.root)
  if(this.reflection)this.car.root.traverse(o=>{
   if(o.material?.isMeshStandardMaterial&&o.material.roughness<.4){
    o.material.envMap=this.reflection.texture
    o.material.envMapIntensity=id===0?1.52:.92
   }
  })
  const shadow=shadowMap()
  this.car.root.add(ground(shadow,3.86,6.54,0x070819,.94))
  const glow=ground(shadow,4.5,6.1,this.spec.accent,[0,1,3,4,7].includes(id)?.36:.045,true)
  glow.position.y=.076;this.car.root.add(glow)
  this.pool=ground(shadow,3.8,2.3,0xff0428,.28,true);this.pool.position.set(0,.083,2.15);this.car.root.add(this.pool)
  this.traffic=id<2?commuters(scene,rand,shadow,id):[]
  this.fx=drivingEffects(scene)
  this.breath=weather(scene,id,rand)
  this.portal=gateway(scene,this.height);this.pointer=signal(scene)
  this.yaw=this.lift=this.boost=0
  this.high=[2,6,8].includes(id)
  this.look=0;this.lookGoal=0
 }
 step(dt,keys){
  this.time+=dt
  updateTraffic(this.traffic,this.driver,dt,this.time)
  this.driver.tick(dt,keys,this.traffic)
 }
 reset(){
  this.yaw=this.driver.yaw;this.fx.clear();this.boost=this.look=this.lookGoal=0
 }
 draw(dt,mode,target,photo){
  const {driver:p,height,car,time,host,scene,camera:cam}=this
  const {x,z,y,yaw,speed,steer,boost,brake}=p,cs=cos(yaw),sn=sin(yaw)
  const pitch=atan2(height(x+sn*1.44,z-cs*1.44)-height(x-sn*1.44,z+cs*1.44),2.88)
  const roll=atan2(height(x+cs,z+sn)-height(x-cs,z-sn),2)
  car.root.position.set(x,y+.036,z)
  car.root.rotation.set(pitch,-yaw,roll-steer*clamp(Math.abs(speed)/22)*.038,'YXZ')
  car.update(dt,{speed,steer,brake,boost,time})
  this.pool.material.opacity=brake?.78:this.id===0?.4:.15
  this.land.update?.(dt,time,p)
  this.portal(time);this.pointer(time,photo?null:target,height)
  this.breath?.(time,p)
  this.yaw+=wrap(p.yaw-p.slip*.51-this.yaw)*(1-Math.exp(-dt*9.3))
  this.boost=lerp(this.boost,+boost,6.4,dt)
  const h=this.high?.48:0,v=clamp(Math.abs(speed)/80),aspect=cam.aspect=innerWidth/innerHeight
  cam.up.set(0,1,0)
  this.look=lerp(this.look,this.lookGoal,11,dt)
  const angle=photo?photo.angle-yaw:mode===2?-yaw:-this.yaw+this.look
  const back=photo?photo.distance||Math.max(6.48,5.4/aspect):[7.15+h,10+h,-1.42][mode]+this.boost*.25
  let distance=back
  const sx=sin(angle),sz=cos(angle)
  for(let i=1.8;i<back;i+=.37)if(this.streets.occluded(x+sx*i,z+sz*i,.26)){distance=i-.37;break}
  const dx=distance*sx,dz=distance*sz
  const eyeline=photo?photo.height+.84+h*.6:[2.88+h,4.35+h,1.48+h][mode]+.12*v
  const slope=clamp((height(x+sn*7,z-cs*7)-height(x-sn*6,z+cs*6))/13,-.27,.27)
  this.lift=lerp(this.lift,slope,9.2,dt)
  let eye=Math.max(y+eyeline-(photo?0:distance*this.lift*.88),height(x+dx,z+dz)+.49)
  cam.position.set(x+dx,eye,z+dz)
  if(photo){
   cam.fov=photo.fov+(aspect<1?16:0)
   cam.lookAt(x,y+.67+h*.7,z);cam.rotateZ(photo.roll||0)
   if(photo.offset)cam.setViewOffset(1600,900,photo.offset,photo.vertical||0,1600,900)
  }else{
   const shake=p.shake*.11+this.boost*.008
   cam.position.x+=shake*sin(131*time);cam.position.y+=shake*cos(90*time)
   cam.rotation.set(Math.atan(this.lift*.91)-[.183,.215,.045][mode],angle,steer*v*.024+.06*shake,'YXZ')
   cam.fov=[54,55,68][mode]+clamp((1.47-aspect)*23,0,26)+this.boost*8+v*4
   if(distance<back-1.2&&mode!==2)cam.rotation.x-=.14
  }
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  car.root.visible=!!photo||mode!==2&&distance>2.66
  this.fx.group.visible=!photo
  if(dt&&!photo){
   const road={at:(d,u)=>({x:x+sn*(d-p.mileage)+cs*u,y,z:z-cs*(d-p.mileage)+sn*u})}
   this.fx.update({track:road,s:p.mileage,x:0,v:Math.abs(speed),hit:p.shake*.56,side:p.steer>0?1:-1,part:'front',drift:p.drift,braking:brake},dt,car.root,this.boost,time)
  }
  this.land.beforeRender?.(host.renderer,cam)
  host.renderer.render(scene,cam)
  if(photo?.offset)cam.clearViewOffset()
 }
 dispose(){
  this.land.dispose?.()
  for(const c of this.traffic)this.scene.remove(c.root) // shared traffic meshes also serve the classic tracks
  const owned=new Set(),tar=this.host.road.uniforms.tar.value
  this.scene.traverse(n=>{
   if(n.geometry)owned.add(n.geometry)
   if(n.material)for(const m of [].concat(n.material)){
    owned.add(m)
    for(const val of Object.values(m))if(val?.isTexture&&val!==tar&&!val.isRenderTargetTexture)owned.add(val)
    if(m.uniforms)for(const u of Object.values(m.uniforms))if(u.value?.isTexture&&u.value!==tar&&!u.value.isRenderTargetTexture)owned.add(u.value)
   }
  })
  for(const c of this.traffic){
   const shade=c.root.children.at(-1)
   owned.add(shade.geometry);owned.add(shade.material)
  }
  for(const item of owned)item.dispose()
  this.reflection?.dispose();this.cube.dispose();this.scene.clear()
 }
}
