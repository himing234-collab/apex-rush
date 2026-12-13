import * as T from 'three'
import {makeCar} from './coupe'
import {V,sin,cos,abs,mix,clamp,ss,fade,route,cuts,block,vehicleAt,setupCam} from './route'
import {art,land} from './scenery'
import {backdrop,asphalt,vapor} from './fx'
import {post,target} from './post'
import {environment} from '../game/lighting'
import {graphics} from './type'
export async function boot(W,H,aa=2){
 const renderer=new T.WebGLRenderer({powerPreference:'high-performance',preserveDrawingBuffer:true})
 renderer.setSize(W,H);document.body.appendChild(renderer.domElement)
 const load=new T.TextureLoader(),[pano,tar,env]=await Promise.all(['/pan.png','/road.webp','/sky.webp'].map(p=>load.loadAsync(p)))
 pano.colorSpace=T.SRGBColorSpace;pano.anisotropy=4
 const C=new T.PerspectiveCamera(48,W/H,.042,620),mirror=C.clone()
 const scene=new T.Scene()
 const sky=backdrop(pano)
 scene.environment=environment(env.image)
 scene.environmentIntensity=1.37
 scene.add(sky)
 scene.fog=new T.FogExp2(0x464a7e,.0068)
 const amb=new T.HemisphereLight(0xfff5fa,0x756ea1,1.62)
 const sun=new T.DirectionalLight(0xffb878,2.82),fill=new T.DirectionalLight(0x7da1ff,1.93)
 sun.position.set(-1,.44,-.54);fill.position.set(1,.76,.64)
 const pin=new T.PointLight(0xffdcab,13,12,2)
 scene.add(amb,sun,fill,pin)
 const ref=target(W*.5,H*.5,true),asph=asphalt(tar,ref.texture,W,H)
 const A=art()
 const levels=Array.from({length:4},(_,i)=>{
  const R=route(i),{G,pavement}=land(R,A,asph)
  scene.add(G);G.visible=false
  return {R,G,pavement}
 })
 const fx=vapor(scene)
 const cars=[false,true].map((red)=>{
  const car=makeCar(red)
  scene.add(car.root)
  car.setColor(red?0xf32a31:0xffb614)
  car.paint.roughness=.205;car.paint.clearcoatRoughness=.081
  car.lamp.color.setScalar(1.57)
  const items=[]
  for(let sign of [-1,1]){
   for(let b of [-1,1]){
    for(let j=0;j<2;j++){
     const material=new T.SpriteMaterial({color:b<0?0x9edaff:0xff140f,blending:T.AdditiveBlending,depthWrite:false,map:A.lit,transparent:true,fog:false})
     const item=new T.Sprite(material)
     item.position.set(sign*.654,b<0?.538:.767,b<0?-2.35:2.33)
     item.scale.set(j===0?1.41:3.6,j===0?1.41:.094,1);item.renderOrder=3
     car.chassis.add(item);items.push({item,b,j})
    }
   }
  }
  car.bulbs=items
  return car
 })
 const main=target(W,H,true,aa);main.depthTexture=new T.DepthTexture(W,H,T.UnsignedIntType)
 const ui=await graphics(W,H),pp=post(renderer,W,H,main,ui.texture)
 function render(t,i,frameTime){
  const id=block(i),{R,G,pavement}=levels[id]
  G.visible=true
  const a=vehicleAt(R,t),b=vehicleAt(R,t,true),encounter=id===1||id===0&&t>3.02||id===2&&frameTime<22.5
  const dist=setupCam(C,R,t,i,a,b,frameTime)
  const inTunnel=id===0?1-ss(5.05,5.92,t):0
  sky.material.uniforms.offset.value=[.175,.193,.115,.01][id]
  scene.fog.density=id===2?.0043:.0069
  const nearLight=.5+.5*cos(a.s*.261799)
  scene.environmentIntensity=1.32-.56*inTunnel
  amb.intensity=1.24-.54*inTunnel
  sun.intensity=(1-.88*inTunnel)*2.75
  pin.intensity=inTunnel?52+17*cos(a.s*1.25):12+49*nearLight
  pin.color.set(inTunnel?(sin(a.s*.46)>0?0x3ac2ff:0xff478f):0xffddbb)
  pin.position.copy(R.at(a.s+2.16*sin(.31*a.s),a.d+2.4*sin(a.s*.15),4.6))
  const u=asph.uniforms;u.kind.value=id
  for(let j=0;j<2;j++){
   const c=cars[j],d=j?b:a
   c.root.visible=!j||encounter
   u.cars.value[j].set(d.d,c.root.visible?d.s:1e4,d.yaw,+d.boost)
   if(!c.root.visible)continue
   c.root.quaternion.copy(d.q);c.root.position.copy(d.p)
   const steer=clamp(-1.43*d.yaw,-1,1)
   c.update(1,45,steer,d.brake,d.boost,t)
   c.chassis.position.y=.004*sin(44*t)+.074*d.bounce
   c.chassis.rotation.x=.026*d.bounce+(d.brake?-.014:.009)
   c.chassis.rotation.z=-.041*steer
   for(let w of c.wheels)w.wheel.rotation.x=-d.rpm/.356
   const L=t<1.5?.045+ss(.184,.234,t):1
   c.brake.color.setScalar((d.brake?4.6:1.84)*L);c.auraMat.uniforms.brightness.value=(d.brake?1.29:.72)*L
   const angle=C.position.clone().sub(d.p).normalize().dot(V(0,0,1).applyQuaternion(d.q))
   for(const {item,b,j} of c.bulbs){
    const strength=ss(.05,.88,angle*b)*L
    item.material.opacity=strength*(b<0?(j?.63:1.25):(j?.46:.93))*(d.brake&&b===1?1.53:1)
    item.visible=item.material.opacity>.01
   }
  }
  fx.draw(R,t,encounter)
  const normal=V(0,1,0).applyEuler(new T.Euler(R.pitch(a.s),-a.h,0,'YXZ'))
  mirror.copy(C)
  const plane=R.at(a.s)
  mirror.position.addScaledVector(normal,-2*C.position.clone().sub(plane).dot(normal))
  mirror.up.set(0,1,0).applyQuaternion(C.quaternion).reflect(normal).negate()
  mirror.lookAt(C.getWorldDirection(V()).reflect(normal).add(mirror.position))
  pavement.visible=false;fx.G.visible=false
  renderer.setRenderTarget(ref);renderer.render(scene,mirror)
  pavement.visible=true;fx.G.visible=true
  renderer.setRenderTarget(main);renderer.render(scene,C)
  G.visible=false
  return dist
 }
 function frame(time,n=1,rate=30){
  const i=Math.max(0,cuts.findLastIndex(s=>s<=time))
  const t=Math.min(time,32.988)
  if(time>=18.95&&time<19.5||time>=7.1&&time<7.75||time>=22.29&&time<22.69||time>=29.39&&time<29.78)n*=2
  let focus=0
  if(time<33||!window.frozen){
   for(let j=0;j<n;j++){
    const dt=((j+.5)/n-.5)*.62/rate
    focus=render(t+dt,Math.min(20,i),t);pp.add(j,n)
   }
   window.frozen=time>=33
  }
  let level=ss(0,.22,time)*(1-.74*ss(32.94,33.28,time))*(1-ss(35.49,35.99,time))
  let flash=0
  for(let s of [1.5,5.85,9,13.46,19.85,22.5,27,30,33]){
   flash=Math.max(flash,(s===33?.99:s===27?.52:.186)*Math.exp(-abs(time-s)*33))
  }
  ui.draw(time,i)
  const fast=fade(3,3.31,5.62,6,t)+fade(8.99,9.56,10.31,10.76,t)+fade(14.97,15.57,18.5,19.6,t)+fade(19.8,20.38,22.6,23.22,t)+fade(27,27.4,29.79,30.03,t)
  pp.finish(time,level,flash,fast,focus,[0,2,9,13,20].includes(i)?1:0)
  return renderer.domElement
 }
 return {frame,renderer}
}
