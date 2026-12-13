import * as T from 'three'
import {V,sin,cos,abs,mix,PI,clamp,ss,fade,vehicleAt} from './route'
import {seeded} from '../game/race'
import {tex,canvas} from '../game/lighting'
const val=value=>({value})
export function backdrop(image){
 const map=new T.ShaderMaterial({
  uniforms:{art:val(image),offset:val(0)},depthWrite:false,depthTest:false,
  vertexShader:`varying vec3 ray;void main(){
   ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
   gl_Position=vec4(position.xy,1.,1.);}`,
  fragmentShader:`uniform float offset;uniform sampler2D art;varying vec3 ray;
  void main(){
    vec3 d=normalize(ray);
    float a=atan(d.x,-d.z);
    float x=1.-abs(mod(.51+a/3.14159+offset,2.)-1.);
    float v=.456+asin(d.y)*.885;
    vec3 rgb=texture2D(art,vec2(x,clamp(v,.002,.998))).rgb;
    rgb=mix(rgb,vec3(.011,.023,.086),smoothstep(.90,1.19,v));
    rgb=mix(vec3(.008,.012,.045),rgb,smoothstep(-.045,.127,v));
    gl_FragColor=vec4(rgb*1.55,1.);
  }`
 })
 const m=new T.Mesh(new T.PlaneGeometry(2,2),map);m.frustumCulled=false;m.renderOrder=-888
 return m
}
export function asphalt(tex,ref,W,H){
 tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;tex.anisotropy=8
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{map:val(tex),mirror:val(ref),resolution:val(new T.Vector2(W,H)),cars:val([new T.Vector4(),new T.Vector4()]),kind:val(0)},
 vertexShader:`varying vec2 road;varying float dist;void main(){road=uv;vec4 mv=modelViewMatrix*vec4(position,1.);dist=-mv.z;gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`uniform sampler2D mirror,map; uniform vec2 resolution;uniform vec4 cars[2];uniform float kind;
 varying vec2 road;varying float dist;
 float line(float x,float w){float pix=max(.001,fwidth(x)*.63);return 1.-smoothstep(w-pix,w+pix,abs(x));}
 void main(){
   float x=abs(road.x),s=road.y;
   vec2 uv=gl_FragCoord.xy/resolution;
   float dirt=texture2D(map,road/5.).g;
   float wet=texture2D(map,road*.058).g;
   float grain=texture2D(map,road*.56).g;
   float rip=(dirt-.25)*.173+(wet-.25)*.054+(grain-.25)*.167;
   vec2 p=vec2(uv.x,1.-uv.y)+vec2(.28,1.)*rip;
   float blur=.003+.013*(1.-uv.y);
   vec3 col=texture2D(mirror,p).rgb*.40;
   col+=texture2D(mirror,p+vec2(.0,blur)).rgb*.20;
   col+=texture2D(mirror,p-vec2(.0,blur)).rgb*.20;
   col+=texture2D(mirror,p+vec2(.0,2.1*blur)).rgb*.10;
   col+=texture2D(mirror,p-vec2(.0,2.1*blur)).rgb*.10;
   vec3 alb=vec3(.029,.034,.064)*(dirt*2.54+grain*2.1);
   float sh=clamp(1.45-3.*wet-1.03*dirt,.13,.76);
   sh*=mix(.49,.84,smoothstep(0.,25.,dist));
   if(kind==2.)sh*=.69;
   col=alb+sh*min(col,vec3(2.3));
   float edge=line(x-4.48,.094);
   float stripe=line(x-.113,.052);
   if(kind==0.)stripe=line(x,.083)*line(mod(s+4.,8.)-4.,2.17);
   vec3 paint=vec3(.65,.66,.78)*edge+stripe*(kind==0.?vec3(.85):vec3(1.,.49,.054));
   if(kind==2.&&s<0.&&s> -152.){
    float diag=line(mod(s+abs(x)*.93,7.)-3.5,.54);
    paint+=diag*smoothstep(3.1,3.32,x)*step(x,4.15)*vec3(.86,.31,.035);
   }
   float pool=1.-smoothstep(0.,12.,abs(mod(s+12.,24.)-12.));
   col+=vec3(.067,.043,.039)*pool*smoothstep(1.4,5.,x);
   if(kind==0.&&s<0.)col+=mix(vec3(.29,.002,.03),vec3(.002,.104,.25),step(0.,road.x))*smoothstep(.0,5.6,x)*(.31+pool);
   col+=paint*clamp(1.45*dirt+grain-.15,.06,.82);
   for(int i=0;i<2;i++){
    vec4 info=cars[i];
    vec2 v=road-info.xy;
    float a=info.z;
    v=mat2(cos(a),sin(a),-sin(a),cos(a))*v;
    float tail=exp(-abs(v.y+2.82)*.88-pow(abs(abs(v.x)-.64)*2.47,2.));
    col+=vec3(.58,.001,.006)*tail;
    if(info.w>0.)col+=vec3(.001,.34,2.)*tail;
    float hl=smoothstep(1.,3.,v.y)*(1.-smoothstep(4.,19.,v.y))*(1.-smoothstep(.3,1.28+v.y*.158,abs(abs(v.x)-.64)));
    col+=vec3(.22,.312,.493)*hl*max(.3,3.62*dirt);
    float d=length(v/vec2(1.23,2.73));
    col*=.104+.896*smoothstep(.69,1.31,d);
   }
   if(kind==1.&&road.x< -4.65&&s>123.&&s<322.){
    col=vec3(.019,.034,.06)+.73*min(vec3(1.3),texture2D(mirror,p+vec2(.0015,.027)*sin(91.*s+84.*x)).rgb);
    col*=mix(.35,1.,smoothstep(.0,.42,abs(s-cars[0].y+1.4)));
   }else col*=1.-.6*smoothstep(4.61,5.74,x);
   gl_FragColor=vec4(mix(col,vec3(.082,.085,.232),.74*smoothstep(25.,214.,dist)),1.);
 }`})
 return mat
}
export function vapor(scene){
 const rng=seeded(39408)
 const smoke=tex(canvas(256,256,(g)=>{
  for(let i=0;i<154;i++){
   let x=128+(.5-rng())*128,y=128+(.5-rng())*114,r=rng()*35+27
   let d=g.createRadialGradient(x,y,0,x,y,r)
   d.addColorStop(0,'#ffffff4a');d.addColorStop(.41,'#ebeaff2e');d.addColorStop(1,'#a49afa00')
   g.fillStyle=d;g.fillRect(0,0,256,256)
  }
 }))
 const G=new T.Group();scene.add(G)
 const clouds=Array.from({length:76},(_,j)=>{
  let m=new T.SpriteMaterial({map:smoke,opacity:0,depthWrite:false,transparent:true,color:j<44?0xcccde9:0xa9a6cd,rotation:rng()*6.28})
  let item=new T.Sprite(m);G.add(item)
  return {item,k:j%2?1:-1,red:j>=44,idx:j<44?j:j-44,z:rng(),x:rng()-.5,y:rng()}
 })
 const N=682,position=new T.Float32BufferAttribute(new Float32Array(N*6),3),color=new T.Float32BufferAttribute(new Float32Array(N*6),3)
 const geo=new T.BufferGeometry();geo.setAttribute('position',position);geo.setAttribute('color',color)
 const droplets=new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.98,depthWrite:false,blending:T.AdditiveBlending}))
 droplets.frustumCulled=false;G.add(droplets)
 const sparks=Array.from({length:N},()=>[rng(),rng(),rng(),rng(),rng()])
 const streaks=[]
 for(let red of [false,true])for(let k of [-1,1]){
  const g=new T.BufferGeometry(),p=new T.Float32BufferAttribute(new Float32Array(38*6),3),color=[],idx=[]
  g.setAttribute('position',p)
  for(let j=0;j<38;j++){
   const x=j/37
   for(let k=0;k<2;k++)color.push(.94*(1-x)**2,.002,.006)
   if(j)idx.push(2*j-2,2*j-1,2*j,2*j-1,2*j+1,2*j)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(idx)
  const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  m.material.forceSinglePass=true;m.frustumCulled=false;G.add(m)
  streaks.push({red,k,p,m})
 }
 const tracks=[]
 for(let i of [0,1])for(let j of [-1,1]){
  const g=new T.BufferGeometry(),p=new T.Float32BufferAttribute(new Float32Array(600),3),idx=[]
  g.setAttribute('position',p)
  for(let k=2;k<200;k+=2)idx.push(k-2,k-1,k,k-1,k+1,k)
  g.setIndex(idx)
  const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.66,color:0x050714,depthWrite:false}))
  m.frustumCulled=false;G.add(m);tracks.push({m,p,i,j})
 }
 return {G,draw(R,t,active){
  for(let {red,k,p,m} of streaks){
   const a=vehicleAt(R,t,red)
   m.visible=(!red||active)&&a.drift>.03
   if(!m.visible)continue
   m.material.opacity=a.drift*.71
   for(let j=0;j<38;j++){
    let z=j/37
    let d=vehicleAt(R,t-z*.175,red)
    let q=d.point(k*.73,.768,2.27)
    p.setXYZ(2*j,q.x,q.y-.047*(1-z),q.z)
    p.setXYZ(2*j+1,q.x,q.y+.047*(1-z),q.z)
   }
   p.needsUpdate=true
  }
  for(let {item,k,red,idx,z,x,y} of clouds){
   const age=(idx+z)*.023
   const a=vehicleAt(R,t-age,red)
   const impact=R.id===2?fade(26.99,27.05,27.19,27.39,t-age):0
   const f=clamp(a.drift*1.13+impact)
   item.visible=f>.05&&(!red||active)
   if(!item.visible)continue
   let p=a.point(.94*k,.139,1.45)
   p.x+=age*x*1.7;p.y+=age*(.51+1.47*y);p.z+=z*age*1.26
   item.position.copy(p)
   item.scale.setScalar(.47+age*(5.21+3.1*z))
   item.material.opacity=f*(red?.217:.492)*clamp(1-age/1.04)
  }
  for(let {m,p,i,j} of tracks){
   m.visible=(R.id===1||R.id===3)&&(!i||active)
   if(!m.visible)continue
   for(let u=0;u<100;u++){
    let a=vehicleAt(R,t-u*.026,i),w=.124*a.drift
    for(let n=0;n<2;n++){
     let q=a.point(j*.91+(n*2-1)*w,0,1.36)
     q.y=R.at(a.s-1.36*cos(a.yaw)-j*.91*sin(a.yaw)).y+.013
     p.setXYZ(u*2+n,q.x,q.y,q.z)
    }
   }
   p.needsUpdate=true
  }
  const water=R.id===1&&t>13.16&&t<15.52
  const touchdown=R.id===2&&t>27&&t<27.55
  droplets.visible=water||touchdown
  if(droplets.visible){
   for(let n=0;n<N;n++){
    const [a,b,c,d,e]=sparks[n],k=water?((a+t*4.5)%1)*.245:(t-27)
    const where=vehicleAt(R,t-k*.66)
    let q=where.point(water?-1.04:(b<.5?-1:1)*.89,.018,water?(e<.82?-1.4:1.43):1.71)
    let dir=V((water?-1:1)*(c-.23)*3.15,.59+4.51*d,2.82+6.4*b)
    if(touchdown)dir.z=10*b
    q.addScaledVector(dir,k);q.y-=9*k*k
    const l=q.clone().addScaledVector(dir,.003+e*.023)
    const v=water?where.ditch*(1-k*3.7)*1.68:clamp(1-k*2)
    position.setXYZ(n*2,...q);position.setXYZ(n*2+1,...l)
    color.setXYZ(n*2,...(water?[.61*v,1.53*v,2.72*v]:[5.65*v,1.93*v,.46*v]))
    color.setXYZ(n*2+1,0,0,0)
   }
   position.needsUpdate=true;color.needsUpdate=true
  }
 }}
}
