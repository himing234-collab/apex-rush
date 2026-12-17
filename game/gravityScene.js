import {trackCamera} from './gbReplay.js'
import {venue} from './gbVenues.js'
import {makeLens} from './gbLens.js'
import {pavement} from './gbPavement.js'
import {circuit} from './gbCircuit.js'
import {neon} from './gbNeon.js'
import {buildCanyon} from './gbCanyon.js'
import {effects} from './gbEffects.js'
import * as T from 'three'
import {makeRoamCar} from './roamCars.js'
import {clamp} from './gravityRace.js'
const {sin,cos,PI,abs,max,min,exp}=Math
const V=(...p)=>new T.Vector3(...p),C=(n,k=1)=>new T.Color(n).multiplyScalar(k)
const cyan=0x19daff,gold=0xff6514,ice=0xc8eeff
export function gravityScene(host,render=makeLens(host.renderer),track){
 const {id,LAP,route,bend,turns,angle,edge,gates,pads,jump,loop}=track
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.1,770),R=host.renderer
 scene.environment=host.scene.environment;scene.environmentIntensity=1.24
 scene.background=C(0x09162e);scene.fog=new T.FogExp2(0x18315a,.0041)
 const sun=new T.DirectionalLight(0xffeddb,2.5);sun.position.set(-1,1.7,.6)
 const rim=new T.DirectionalLight(0x77cfff,2.4);rim.position.set(1,.5,-1)
 scene.add(sun,rim,new T.HemisphereLight(0xc8ecff,0x7684cc,1.28))
 const sky=new T.Mesh(new T.SphereGeometry(635,38,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{sunset:{value:0}},
 vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 d;uniform float sunset;void main(){
 vec3 n=normalize(d);float h=abs(n.y);
 vec3 tint=mix(vec3(.035,.102,.227),vec3(1.,.295,.065),sunset);
 vec3 col=mix(vec3(.003,.009,.042),tint,exp(-5.*h));
 vec2 a=vec2(atan(n.x,n.z),n.y)*330.;
 float star=step(.997,fract(sin(dot(floor(a),vec2(15.22,71.44)))*3501.66));
 float sun=length(n-normalize(vec3(.19,.192,-1.)));
 col+=vec3(.98,.83,.43)*(exp(-sun*13.)+.75*(1.-smoothstep(.051,.054,sun)))*sunset;
 gl_FragColor=vec4(col+star*(1.-sunset)*.55,1.);}`}))
 scene.add(sky)
 const box=new T.BoxGeometry(),solid=new T.MeshBasicMaterial({vertexColors:false}),tmp=new T.Object3D()
 const rad=400/(2*PI)
 function point(s,x=0,y=0){
  const q=route(s),a=angle(s)
  const b=s-jump(s),ramp=b>=-40&&b<=0?4.7*((b+40)/40)**2:0
  return V(q.x+x*cos(q.yaw),ramp+rad-(rad-y)*cos(a),q.z+x*sin(q.yaw)+y*sin(a)*cos(q.yaw))
 }
 const groups=new Map()
 function put(s,x,y,w,h,d,color,power=1,roll=0,turn=0,pitch=0){
  const key=Math.floor(s/100)
  if(!groups.has(key))groups.set(key,[])
  tmp.position.copy(point(s,x,y));tmp.rotation.set(angle(s)+pitch,turn-route(s).yaw,roll,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix()
  groups.get(key).push([tmp.matrix.clone(),C(color,power)])
 }
 function texture(w,h,fn){
  const b=document.createElement('canvas');b.width=w;b.height=h;fn(b.getContext('2d'),w,h)
  const t=new T.CanvasTexture(b);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
 }
 let seed=123;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const glow=texture(96,96,g=>{let a=g.createRadialGradient(48,48,0,48,48,48);for(const [r,c] of [[0,'#fff'],[.13,'#fffc'],[.4,'#fff4'],[1,'#fff0']])a.addColorStop(r,c);g.fillStyle=a;g.fillRect(0,0,96,96)})
 const soft=texture(96,96,g=>{let a=g.createRadialGradient(48,48,0,48,48,48);for(const [r,c] of [[0,'#fff'],[.57,'#fffe'],[1,'#fff0']])a.addColorStop(r,c);g.fillStyle=a;g.fillRect(0,0,96,96)})
 const lights=[]
 function flare(s,x,y,w=11,h=7,col=0x8ccbff,k=.76){
  const m=new T.Sprite(new T.SpriteMaterial({map:glow,color:col,opacity:k*.23,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  m.position.copy(point(s,x,y));m.scale.set(w,h,1);lights.push([s,m]);scene.add(m)
 }
 const kit={track,T,host,scene,point,put,texture,rand,flare}
 const reflect=pavement(kit)
 if(id<=1)circuit(kit)
 const noop=()=>{},city=!id||id===2?neon(kit):noop,canyon=id?noop:buildCanyon(kit),fx=effects(kit)
 const signTex=texture(1024,96,(g,w,h)=>{
  g.fillStyle='#061533';g.fillRect(0,0,w,h);g.font='italic 900 80px Inter,Arial';g.fillStyle='white';g.fillText('APEX',271,77);g.fillStyle='#ffcb11';g.fillText('RUSH',500,77)
  for(let j=0;j<5;j++)for(let d of [-1,1]){g.fillStyle=d>0?'#04beff':'#ff5216';g.save();g.translate(512+d*(300+40*j),48);g.scale(d,1);g.beginPath();g.moveTo(0,0);g.lineTo(28,-38);g.lineTo(52,-38);g.lineTo(24,0);g.lineTo(52,38);g.lineTo(28,38);g.fill();g.restore()}
 })
 const banner=new T.MeshBasicMaterial({map:signTex})
 function gantry(s){
  const m=new T.Mesh(new T.PlaneGeometry(28,2.63),banner);m.position.copy(point(s,0,9));m.rotation.y=-route(s).yaw;scene.add(m)
  for(const d of [-1,1]){put(s,d*13.8,4,.61,8,.91,cyan);put(s,0,9+d*1.38,28,.11,1,ice,3)}
 }
 if(id)venue(kit,gantry)
 else for(let s of [0,204,420,877,1400,1490,1980,2450,3170,4030,4570])gantry(s)
 for(const [a,b,k] of turns){
  const d=k>0?-1:1
  for(let j=0;j<5;j++){
   let s=a+(b-a)*(.27+.116*j)
   put(s,d*13.51,2.6,1.68,3.24,4.91,0x060e22)
   for(let f of [-1,1])for(let t of [-1,1]){
    put(s+f*1.9,d*12.55,2.6+t*.59,.38,1.63,.19,0xffc526,3.1,-t*d*.68)
   }
   put(s,d*12.64,2.06,.16,1.04,4.12,0x16355b)
  }
 }
 // Elevated waterfront, covered sprint and cable pylons on the return leg.
 if(!id)for(let s=2160;s<4704;s+=6){
  put(s,0,-.83,27,1.4,7.2,0x13233b)
  for(let d of [-1,1]){
   put(s,14*d,1.2,.36,.25,7.3,0x749cb1)
   if(s%24===0){
    put(s,14*d,4.4,.31,9,.4,0x354866)
    put(s,12.7*d,8.85,3,.19,.62,0xc7e4ff)
   }
   if(s>2740&&s<3140){
    put(s,14.4*d,5,.8,10,7,0x17273c)
    put(s,d*13.8,3,.2,.35,6.4,s%24?0xd98832:0x274064)
    put(s,d*6.8,10,14,1,7,0x11192a)
    put(s,d*6.8,9.45,.7,.12,4.5,0xb4d7ff)
    if(s%24===0)put(s,d*13.5,5,.8,10,1.6,0x39506b)
   }
   if(s>=3312&&s<=3888){
    const offset=(s-3312)%144
    if(!offset){
     put(s,d*15,22,2,55,3,0xb54b2a)
     put(s,d*7.5,44,16,2,2,0xdd6432)
     put(s,d*15,50,1,.7,1,0xff3300)
    }
    const y=6+36*((offset-72)/72)**2
    put(s,d*15,y/2,.13,y,.18,0x99aec7)
    if(s<3888){
     const a=point(s,d*15,y),b=point(s+6,d*15,6+36*((offset-66)/72)**2)
     tmp.position.lerpVectors(a,b,.5)
     tmp.quaternion.setFromUnitVectors(V(0,0,1),b.clone().sub(a).normalize())
     tmp.scale.set(.5,.5,a.distanceTo(b)+.12);tmp.updateMatrix()
     groups.get(Math.floor(s/100)).push([tmp.matrix.clone(),C(0xd3683a)])
    }
   }
   if(s%30===0){
    // Stagger windows and rooftop service cores along the harbour.
    const h=16+rand()**2*100,x=d*(64+rand()*48)
    put(s,x,h/2-14,22,h,21,0x142643)
    for(let j=0;j<8;j++)put(s,x-d*11.1,h*(.41+j*.072)-14,.25,.58,14,j%3?0x34688b:0xd69553,.59)
    put(s,x,h-14,22,.7,21,0x47718c)
    put(s,x,h-12,12,4,10,0x233552)
    for(let j=0;j<6;j++){
     const face=10.7
     put(s,x-8+j*3.2,h*.5-14,.42,h,21.4,0x233350)
     for(let k=0;k<14;k++)if(rand()>.61)
      put(s,x-8+j*3.2,h*(.26+k*.051)-14,1.35,.84,face*2.02,rand()>.8?0xb49065:0x528aa1,.53)
    }
   }
  }
 }
 for(let s=0;s<LAP;s+=3){
  if(s>jump(s)-1&&s<jump(s)+60)continue
  for(let d of [-1,1]){
   const x=d*(edge(s)+1.12)
   const railYaw=edge(s)<12?-d*.071:0
   put(s,x,.33,.54,.7,3.18*(1-x*bend(s)),0x203557,1,0,railYaw)
   put(s,x,.75,.55,.15,3.16*(1-x*bend(s)),d>0?cyan:gold,.93,0,railYaw)
   if(s%12===0)put(s,x,1.07,.44,1.58,.42,ice,2)
   if(!id&&s%24===0&&s>421&&s<850){
    put(s,15*d,6,.34,12,.47,0x637d9a)
    flare(s,13.3*d,11.45);put(s,14*d,11.8,3,.66,1.12,ice,4)
    put(s,15*d,6,.42,10,.24,d<0?gold:cyan,2)
   }
  }
 }
 for(const [s,x] of pads)for(let j=0;j<4;j++)for(let d of [-1,1])put(s-j*2,x+d*1.22,.095,2.94,.075,.66,0x16ffdf,1.24,0,-d*.5)
 const barriers=[]
 for(const [s,x] of gates){
  const panel=new T.Group();panel.position.copy(point(s,x));scene.add(panel)
  // The wall is assembled from individual crash cushions. Their collision
  // window comes from the simulation, including when an AI driver gets there first.
  const pieces=[]
  for(let i=-2;i<=2;i++){
   const chunk=new T.Group()
   chunk.position.set(i*.872,0,0)
   panel.add(chunk)
   function add(x,y,z,w,h,d,co,rz=0){
    const m=new T.Mesh(box,new T.MeshBasicMaterial({color:co}))
    m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=rz;chunk.add(m)
   }
   add(0,.86,0,.86,1.65,1.54,0xc32c08)
   add(0,.28,0,.85,.35,1.61,0x321c22)
   add(0,1.08,0,.36,1.29,1.6,0xffdf79,-.35)
   add(0,1.78,0,.86,.12,1.62,0xff5c03)
   add(0,1.92,0,.3,.15,.63,0xffab21)
   pieces.push({m:chunk,home:chunk.position.clone(),dx:i||.53})
  }
  barriers.push({s,x,panel,pieces})
  for(let d of [-1,1])put(s+1,x+d*2.5,.076,.12,.08,13,0xff5400,2)
 }
 for(const lip of track.jumps){
 for(let j=0;j<6;j++)for(let d of [-1,1])put(lip-2-j*4,d*3,.07,5.84,.11,.68,gold,3,0,-d*.43)
 for(let d of [-1,1])put(lip+61,7.6*d,4,.46,8,.5,0x45ffbd,4)
 for(let s=lip+60;s<lip+120;s+=4)for(let d of [-1,1])put(s,d*6.56,.08,.28,.1,3.4,0x49ffbb,3)
 }
 const batches=[]
 for(const [n,items] of groups){
  const m=new T.InstancedMesh(box,solid,items.length)
  items.forEach(([a,b],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,b)})
  scene.add(m);batches.push([n*100,m])
 }
 const probeRT=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const cubeCam=new T.CubeCamera(.32,395,probeRT)
 cubeCam.position.copy(point(57,0,1.8));sky.position.copy(cubeCam.position)
 cubeCam.update(R,scene);R.setRenderTarget(null)
 scene.environment=probeRT.texture
 const cars=Array.from({length:9},(_,i)=>{
  const car=makeRoamCar(i);scene.add(car.root)
  const head=new T.SpriteMaterial({map:glow,opacity:.35,color:0xbbeaff,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const tail=new T.SpriteMaterial({map:glow,opacity:.32,color:0xff1710,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  car.red=tail
  for(const d of [-1,1])for(const rear of [true,false]){
   const m=new T.Sprite(rear?tail:head)
   const truck=[2,6,8].includes(i)
   m.position.set(d*.71,truck?.95:rear?.74:.54,(rear?1:-1)*(i===3?2.16:i===7?2.57:2.45))
   m.scale.set(1.29,.51,1);car.root.add(m)
  }
  const shade=new T.Mesh(new T.PlaneGeometry(4.18,7.42),new T.MeshBasicMaterial({color:0x020612,map:soft,opacity:.96,transparent:true,depthWrite:false}))
  shade.rotation.x=-PI/2;shade.position.y=.055;car.root.add(shade);car.shade=shade
  return car
 })
 const light=nodeLight(0x76eaff),tail=nodeLight(0xff2716)
 function nodeLight(c){let l=new T.PointLight(c,7,8);scene.add(l);return l}
 let jet=0,sway=0,time=0
 const night=C(0x1b3558),dusk=C(0xfd9261)
 function draw(race,dt,far,replay=-1){
  const p=race.p,s=p.s,near=q=>q-LAP*Math.round((q-s)/LAP)
  time=race.t
  const golden=id===4?1:id?0:clamp(min(s-1295,1990-s)/145,0,1)
  sky.position.copy(point(s));sky.material.uniforms.sunset.value=golden
  scene.fog.color.copy(night).lerp(dusk,golden);scene.fog.density=.0046-.00095*golden
  scene.environmentIntensity=1.29+.05*cos(s*PI/12)
  sun.intensity=1.83+golden*.91+max(0,-cos(angle(s)))*1.1
  rim.intensity=1.44+golden*.88
  for(const [q,m] of lights)m.visible=near(q)>s-28&&near(q)<s+219
  city(s,race.t);canyon(s,race.t,dt)
  for(const {s:q,x,panel,pieces} of barriers){
   panel.visible=near(q)>s-22&&near(q)<s+280
   if(!panel.visible)continue
   const age=race.t-(race.bashes.get(q)??-Infinity)
   const broken=age<.9
   if(broken&&age>.36){panel.visible=false;continue}
   for(const {m,home,dx} of pieces){
    m.position.copy(home);m.rotation.set(0,0,0);m.scale.setScalar(1)
    if(broken){
     m.position.x+=dx*age*15
     m.position.y+=age*(5+abs(dx)*3-27*age)
     m.position.z-=age*(13+dx*3)
     m.rotation.x=age*16;m.rotation.z+=age*11*dx
     m.scale.setScalar(.44*max(.01,1-2.9*age))
    }
   }
   const u=q<900?clamp((s-near(q)+124)/55,0,1):1
   panel.position.copy(point(q,x+Math.sign(x)*12*(1-u)))
   panel.rotation.set(angle(q),-route(q).yaw,0,'YXZ')
  }
  for(const [q,m] of batches)m.visible=near(q)>s-210&&near(q)<s+490
  for(let a of race.cars){
   const car=cars[a.id],m=car.root
   m.visible=(!a.finish||a===p)&&abs(s-near(a.s))<215&&(replay===0||replay===2||a===p||near(a.s)>s-4.4||Math.abs(p.x-a.x)>2.08)&&(!a.ghost||a===p||Math.floor(a.ghost*9)%2)
   if(!m.visible)continue
   m.position.copy(point(a.s,a.x,.052+a.air))
   const pitch=a.air>0?Math.atan2(a.vy,max(1,a.v)):0,base=route(a.s)
   const helix=angle(a.s)/(2*PI)
   const yaw=base.yaw+Math.atan2(a.dx,max(23,a.v))+a.slip+63*6*helix*(1-helix)/400
   const b=a.s-jump(a.s)
   m.rotation.set(angle(a.s)+pitch+(b>-40&&b<0?.235*(b+40)/40:0),-yaw,-.003*a.dx+.85*a.fall,'YXZ')
   if(a.spin&&a.air>0){
    const roll=a.spin*PI*2*a.roll*a.roll*(3-2*a.roll)
    m.rotation.z+=roll
    m.position.y+=.71*(1-cos(roll));m.position.x+=.71*sin(roll)
   }
   car.shade.visible=!a.air
   car.red.opacity=a.brake?.76:.31
   car.update(dt,{speed:a.v,steer:a.steer,brake:a.brake,boost:a.boost||a.burst>0,time:race.t})
  }
  const u=angle(s)
  jet+=((p.boost||p.burst>0?1:0)-jet)*(dt?1-exp(-dt*9):1)
  sway+=(p.dx-sway)*(dt?1-exp(-dt*6.2):1)
  fx(race,time,dt)
  const turn=bend(s+12),speed=p.v/100
  const coil=clamp(min(s-loop(s)+13,loop(s)+411-s)/24,0,1)
  const height=(far?4.53:2.24)+speed*.64-.24*p.landing+.21*abs(sin(u)),distance=(far?10.6:7.68)+jet*.49
  const hero=cars[p.id].root
  light.position.copy(hero.localToWorld(V(0,.86,-3)));tail.position.copy(hero.localToWorld(V(0,.85,2.8)))
  tail.color.set(p.boost?0x078cff:0xff1705);tail.intensity=p.boost?16:4
  const air=max(0,p.air)
  cam.aspect=innerWidth/innerHeight
  const b=s-jump(s),fly=b>-40&&b<200
  const lift=fly?air+(b<=0?4.7*((b+40)/40)**2:0):0
  cam.position.copy(point(s-distance,p.x*.93-sway*.127,height+.82*air))
  if(fly){
   cam.position.y=height+lift
   cam.position.x+=Math.min(1,air/6)*Math.min(1,(b+40)/80)*4.6
  }
  cam.up.set(0,cos(u),sin(u)*cos(route(s).yaw))
  const aim=point(s+9,p.x*.79+turn*98,1.03+air*.67-1.22*coil)
  if(fly){aim.y=1.04+lift*.8;aim.x-=Math.min(1,air/6)*Math.min(1,(b+40)/80)*5.6}
  cam.lookAt(aim)
  cam.rotateZ(-sway*.0037-turn*speed*4.55+p.hit*.012*sin(time*79))
  cam.fov=51+min(13,p.v*.149)+jet*5+max(0,1-cam.aspect)*27
  if(replay===0||replay===2)trackCamera(cam,point,race,replay,track)
  cam.updateProjectionMatrix()
  reflect(race,cam)
  render(scene,cam,{time,speed,jet,hurt:p.hit*1.3,exposure:.81,quality:host.quality,flare:.015*p.landing})
 }

 draw.event=id
 draw.dispose=()=>{
  const assets=new Set()
  scene.traverse(m=>{
   if(m.isInstancedMesh)m.dispose()
   if(m.geometry)assets.add(m.geometry)
   for(const mat of [m.material].flat())if(mat){
    assets.add(mat)
    if(mat.map?.isCanvasTexture)assets.add(mat.map)
   }
  })
  for(const a of assets)a.dispose()
  probeRT.dispose();reflect.dispose()
 }
 return draw
}
