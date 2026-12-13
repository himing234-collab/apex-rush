import * as T from 'three'
import {drivingEffects} from './effects.js'
import {makeCityMats,district} from './city.js'
import {makeSea,makeSky,roadMaterial,environment,canvas,tex} from './lighting.js'
import {makeTraffic} from './traffic.js'
import {makeCar} from './car.js'
import {clamp,lerp,blend} from './race.js'
const {sin,cos}=Math, V=T.Vector3
function spotMat(){
 return new T.MeshBasicMaterial({
  color:0x090616,transparent:true,depthWrite:false,
  map:tex(canvas(128,256,(g,w,h)=>{
   g.translate(w/2,h/2);g.scale(1,2)
   let grad=g.createRadialGradient(0,0,0,0,0,64)
   for(let [p,c] of [[0,'#fff'],[.6,'#fffe'],[.76,'#fffb'],[1,'#fff0']])grad.addColorStop(p,c)
   g.fillStyle=grad;g.fillRect(-64,-64,128,128)
  }))})
}
function createSmoke(){
 const t=tex(canvas(128,128,(g,w,h)=>{
  const grad=g.createRadialGradient(64,64,0,64,64,64)
  grad.addColorStop(0,'#fddecdce');grad.addColorStop(.35,'#ffefec85');grad.addColorStop(1,'#f7e2f000')
  g.fillStyle=grad;g.fillRect(0,0,128,128)
 }))
 const mat=new T.SpriteMaterial({map:t,opacity:.31,transparent:true,depthWrite:false})
 const parts=[]
 const root=new T.Group()
 for(let i=0;i<32;i++){let spr=new T.Sprite(mat.clone());spr.visible=false;root.add(spr);parts.push({spr,t:0})}
 let p=0
 return {root,update(dt,r,car){
   for(let a of parts){
    if(a.t<=0)continue
    a.t-=dt
    a.spr.position.y+=dt*.96
    a.spr.material.opacity=a.t*.56
    a.spr.scale.setScalar(3.6-a.t*4.7)
    a.spr.visible=a.t>0
   }
   if((r.drift>.13||r.braking||r.hit>.48)&&r.v>10){
    for(let k of [-1,1]){
     const a=parts[p++%parts.length]
     a.spr.visible=true;a.t=.55;a.spr.material.rotation=Math.random()*5
     a.spr.position.copy(car.localToWorld(new V(k*.95,.22,1.94)))
    }
   }
  }}
}
function ghostCar(){
 const g=makeTraffic(0x32f4ff,0)
 const shader=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{strength:{value:1}},
  vertexShader:`varying float edge; varying vec3 xyz;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    edge=pow(1.-abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz))),1.7);
    xyz=position;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying float edge;varying vec3 xyz;uniform float strength;
  void main(){
   float tick=smoothstep(.75,1.,cos(xyz.y*90.));
   gl_FragColor=vec4(.10+edge*.73,.85+.15*edge,1.,strength*(.11+.48*edge+tick*.068));
  }`
 })
 g.traverse(node=>{if(node.isMesh)node.material=shader})
 g.visible=false;g.uniforms=shader.uniforms
 return g
}
export class World{
 static async create(node,urls){
  const loader=new T.TextureLoader()
  const images=await Promise.all(urls.map(u=>loader.loadAsync(u)))
  images[0].colorSpace=images[1].colorSpace=T.SRGBColorSpace
  return new World(node,...images)
 }
 constructor(node,sky,palm,tar){
  this.renderer=new T.WebGLRenderer({canvas:node,antialias:true,alpha:false,powerPreference:'high-performance'})
  this.renderer.autoClear=true
  this.scene=new T.Scene()
  this.scene.environment=environment(sky.image)
  this.scene.environmentIntensity=1.56
  this.hem=new T.HemisphereLight(0xfff5ff,0x877096,1.7)
  this.sun=new T.DirectionalLight(0xffdea1,2.05)
  this.sun.position.set(-.48,.48,-1)
  this.fill=new T.DirectionalLight(0x99caff,.75)
  this.fill.position.set(1,.57,.5)
  this.neon=new T.PointLight(0x5bdfff,0,8,2)
  this.scene.add(this.hem,this.sun,this.fill,this.neon)
  this.sky=makeSky(sky);this.sea=makeSea();this.scene.add(this.sky,this.sea)
  this.normal=new V();this.vector=new V()
  this.camera=new T.PerspectiveCamera(56,1,.12,490)
  this.camera.rotation.order='YXZ'
  this.reflect=this.camera.clone()
  this.target=new T.WebGLRenderTarget(512,288,{depthBuffer:true})
  this.road=roadMaterial(tar,this.target.texture)
  this.mats=makeCityMats(palm,this.road)
  this.fx=drivingEffects(this.scene);this.car=makeCar()
  this.ghost=ghostCar();this.scene.add(this.car.root,this.ghost)
  this.smoke=createSmoke();this.scene.add(this.smoke.root)
  this.shadow=new T.Mesh(new T.PlaneGeometry(3.47,6.34),spotMat())
  this.shadow.rotation.x=-Math.PI*.5;this.shadow.position.y=.025
  this.car.root.add(this.shadow)
  this.cities=[];this.traffic=[];this.track=null
  this.time=0;this.cam=0;this.yaw=0;this.boost=0;this.angle=.78;this.tilt=0;this.quality=1
  this.resize()
 }
 resize(q=this.quality){
  const aspect=innerWidth/innerHeight,r=this.renderer
  this.quality=q
  const pixel=Math.min(devicePixelRatio,1.55,Math.sqrt([840000,1890000,3686400][q]/innerWidth/innerHeight))
  r.setPixelRatio(pixel);r.setSize(innerWidth,innerHeight,false)
  this.camera.aspect=aspect
  this.camera.updateProjectionMatrix()
  this.target.setSize(Math.floor(r.domElement.width*[.29,.46,.63][q]),Math.floor(r.domElement.height*[.29,.46,.63][q]))
  this.road.uniforms.size.value.set(r.domElement.width,r.domElement.height)
 }
 prepare(r,paint){
  const track=r.track
  this.car.setColor(paint);this.fx.clear()
  this.yaw=0;this.boost=0;this.tilt=0
  this.smoke.update(1,r,this.car.root);this.smoke.root.children.forEach(o=>o.visible=false)
  if(this.track!==track){
   for(let c of this.cities){
    this.scene.remove(c.group)
    c.group.children.forEach(m=>m.geometry.dispose())
   }
   this.cities=[]
   this.track=track
   const night=track.id===2
   this.sea.visible=!night;this.sea.material.uniforms.cool.value=track.id
   this.scene.fog=new T.FogExp2([0xe8978c,0x849fc9,0x656197][track.id],.00465)
   this.sky.material.uniforms.mode.value=this.road.uniforms.mode.value=track.id
   this.road.uniforms.end.value=track.len
   this.sun.intensity=night?.64:2.05;this.hem.intensity=night?1.22:1.75
   this.fill.color.set(night?0xbb78fd:0x9abaff)
   this.fill.intensity=night?1.65:.83
   this.scene.environmentIntensity=night?1.03:1.5
   for(let s=-200;s<track.len+500;s+=200){
    const c=district(track,this.mats,s)
    this.scene.add(c.group);this.cities.push(c)
   }
  }
  this.traffic.forEach(o=>this.scene.remove(o))
  this.traffic=r.cars.map(c=>{
   const car=makeTraffic(c.col,c.kind)
   car.add(this.shadow.clone())
   this.scene.add(car)
   return car
  })
 }
 draw(r,dt,garage=false,launch=0,photo=null){
  this.time+=dt
  const {track,renderer,scene,camera:cam,reflect:mirror,car}=this
  const view=this.cam
  const t=this.time
  const actor=track.at(r.s,r.x),h=actor.h,slope=track.grade(r.s),pitchAngle=Math.atan(slope)
  this.sea.position.set(actor.x,-2.35,actor.z);this.sea.material.uniforms.tick.value=t
  const pulse=r.s/14,phase=Math.sin(pulse)
  const inArcade=track.id===2&&[[840,1120],[2184,2856],[3824,4112]].some(([a,b])=>r.s>a&&r.s<b)
  const tunnel=track.tunnel(r.s)
  this.sun.intensity=track.id===2?.64-.55*tunnel:track.id===1?1.77:2.05
  this.scene.environmentIntensity=track.id===2?1.03-.54*tunnel:1.5
  this.neon.intensity=track.id===2?(inArcade?18+30*tunnel:6)*(1+.4*Math.cos(pulse*3)):0
  if(track.id===2){
   this.neon.color.setRGB(.56-.43*phase,.53+.41*phase,1)
   const shine=track.at(r.s+1.6*Math.cos(pulse),r.x+2.3*phase)
   this.neon.position.set(shine.x,shine.y+3.85,shine.z)
  }
  car.setWear(r.wear)
  car.root.position.set(actor.x,actor.y+.012,actor.z)
  this.yaw=r.yaw
  car.root.rotation.set(pitchAngle,-h,0,'YXZ');car.root.rotateY(-this.yaw)
  car.update(dt,r.v,r.turn,r.braking,r.nitro,t)
  if(dt>0)this.smoke.update(dt,r,car.root)
  if(dt>0)this.fx.update(r,dt,car.root,this.boost,t)
  this.road.uniforms.car.value.set(r.x,r.s)
  this.road.uniforms.drive.value.set(this.yaw,this.boost,r.braking?2.8:1)
  for(const c of this.cities){
   c.group.visible=c.start<r.s+480&&c.start>r.s-(photo||garage?670:245)
   if(c.group.visible&&dt>0)c.group.userData.wind?.(t)
  }
  for(let i=0;i<this.traffic.length;i++){
   const c=r.cars[i],mesh=this.traffic[i]
   mesh.visible=!garage&&c.s>r.s-(photo?210:14)&&c.s<r.s+245
   if(!mesh.visible)continue
   const pos=track.at(c.s,c.x)
   mesh.position.set(pos.x,pos.y+.016,pos.z)
   mesh.rotation.set(Math.atan(track.grade(c.s)),-pos.h-c.vx*.018,0,'YXZ')
  }
  this.boost=lerp(this.boost,r.nitro?1:0,5.4,dt)
  const boost=this.boost
  const wide=clamp((1.6-cam.aspect)*23,0,27)
  car.root.visible=true
  if(photo){
   const phi=photo.angle-h
   let dist=cam.aspect<1?Math.max(8.2,5/cam.aspect):6.45
   const side=sin(phi+h)
   if(Math.abs(side)>.01)dist=Math.min(dist,Math.max(3.75,(8.59-r.x*Math.sign(side))/Math.abs(side)))
   const lift=clamp(Math.abs(r.x+side*dist)-8.6,0,1)
   const eye=Math.max(.45+2.25*lift,.71+photo.height)
   cam.position.set(actor.x+sin(phi)*dist,actor.y+eye-slope*dist*cos(phi+h),actor.z+cos(phi)*dist)
   cam.fov=photo.fov+(cam.aspect<1?16:0)
   cam.lookAt(actor.x,actor.y+.61,actor.z);cam.rotateZ(photo.roll)
  }else if(garage){
   const phi=this.angle-h
   const dist=(cam.aspect<1?Math.max(8.9,5/cam.aspect):Math.max(7.25,12/cam.aspect))
   cam.position.set(actor.x+sin(phi)*dist,actor.y+1.65+this.tilt,actor.z+cos(phi)*dist)
   cam.fov=(cam.aspect<1?60:42)
   cam.lookAt(actor.x+(cam.aspect>1.18?-1.44*cos(phi):0),actor.y+(cam.aspect<1?-1.08:.59),actor.z-(cam.aspect>1.18?-1.44*sin(phi):0))
  }else{
   const speed=r.v/80,curve=track.bend(r.s+12)
   const pitch=[.184,.205,.060][view]
   const dist=([6.57,8.6,-1.31][view]+boost*.24)
   const y=[2.46,3.58,1.22][view]+.075*speed
   const swing=view===2?0:clamp(r.vx*.041,-.7,.7)+r.drift*r.turn*.4
   const a=h+(view===2?this.yaw*.18:curve*4+this.yaw*.102)
   const shake=r.shake*.14+.009*boost
   const dx=-swing-2.58*launch
   const back=dist-.72*launch
   cam.position.set(actor.x-sin(h)*back+cos(h)*dx+shake*sin(112*t),actor.y+y-back*slope+shake*cos(128*t)-.89*launch,actor.z+cos(h)*back+sin(h)*dx)
   cam.rotation.set(pitchAngle-pitch+.064*launch+shake*.1*sin(t*62),-a-launch*.45,r.turn*.022*r.v/70+curve*.72+shake*.08,'YXZ')
   cam.fov=[55,55,67][view]+wide+boost*7+speed*4-9*launch
   if(view===2)car.root.visible=false
  }
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  mirror.copy(cam)
  // Reflect the camera about the local road tangent, so highlights follow the inclines.
  const normal=this.normal.set(-sin(h)*slope,1,cos(h)*slope).normalize()
  const distance=this.vector.copy(cam.position).sub(car.root.position).dot(normal)
  mirror.position.addScaledVector(normal,-2*(distance+.012))
  mirror.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal).negate()
  mirror.lookAt(cam.getWorldDirection(this.vector).reflect(normal).add(mirror.position))
  this.sea.visible=false
  for(let c of this.cities)c.pavement.visible=false
  this.ghost.visible=false
  car.root.visible=garage||!!photo
  this.shadow.visible=false
  this.fx.group.visible=false;renderer.setRenderTarget(this.target)
  renderer.render(scene,mirror)
  this.sea.visible=track.id!==2
  for(let c of this.cities)c.pavement.visible=true
  this.shadow.visible=true
  car.root.visible=view!==2||garage||!!photo
  const ref=r.ghost
  if(ref&&!photo&&!garage&&ref.s-r.s>=-5&&ref.s-r.s<235){
   const pos=track.at(ref.s,ref.x)
   const gap=Math.hypot(ref.s-r.s,(ref.x-r.x)*1.6)
   this.ghost.position.set(pos.x,pos.y+.03,pos.z)
   this.ghost.rotation.set(Math.atan(track.grade(ref.s)),-pos.h-ref.yaw,0,'YXZ')
   this.ghost.visible=gap>1.8
   this.ghost.uniforms.strength.value=clamp((gap-1.8)/6)
  }
  renderer.setRenderTarget(null);this.fx.group.visible=!garage
  renderer.render(scene,cam)
 }
}
