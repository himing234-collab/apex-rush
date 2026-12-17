import * as T from 'three'
import {angle} from './gravityRace.js'
const {sin,cos,abs,max,min}=Math
export function effects({scene,point,rand,host}){
 const count=400
 const attr=k=>new T.BufferAttribute(new Float32Array(count*k),k)
 const geo=new T.BufferGeometry(),pos=attr(3),params=attr(2),color=attr(3),resolution={value:720}
 geo.setAttribute('position',pos);geo.setAttribute('bill',params);geo.setAttribute('tint',color)
 const cloud=new T.Points(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{res:resolution},
  vertexShader:`uniform float res;attribute vec2 bill;attribute vec3 tint;varying vec4 v;
  void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(245.,res*bill.x/max(-p.z,.15));v=vec4(tint,bill.y*smoothstep(.5,2.8,-p.z));}`,
  fragmentShader:`varying vec4 v;void main(){vec2 a=gl_PointCoord*2.-1.;gl_FragColor=vec4(v.rgb,v.a*pow(max(1.-dot(a,a),0.),2.2));}`}))
 cloud.frustumCulled=false;scene.add(cloud)
 const trails=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.73,blending:T.AdditiveBlending}),280)
 trails.frustumCulled=false;scene.add(trails)
 const seeds=Array.from({length:count},()=>[rand(),rand(),rand(),rand()])
 const tmp=new T.Object3D(),rgb=new T.Color()
 function bar(i,a,b,size,c,k){
  tmp.position.lerpVectors(a,b,.5);tmp.lookAt(a);tmp.scale.set(size,size,max(.01,a.distanceTo(b)))
  tmp.updateMatrix();trails.setMatrixAt(i,tmp.matrix)
  trails.setColorAt(i,rgb.set(c).multiplyScalar(k))
 }
 return (race,time,dt)=>{
  let n=0,m=0
  resolution.value=host.renderer.domElement.height
  for(const a of race.cars){
   if((a.s<race.p.s-4.4&&abs(a.x-race.p.x)<2.08)||a.finish||a.fall||a.air||abs(a.s-race.p.s)>80||a.v<5)continue
   const turbo=a.boost||a.burst>0,skid=max(a.drift,a.brake?.45:0,a.landing*.84)
   for(let d of [-1,1]){
    if(turbo)for(let j=0;j<4;j++){
     const len=min(1,a.v/53)*(1.8+sin(time*37+a.i+j)*.51+1.3*j)
     const left=a.x+d*(.65+.035*j),y=.38+.028*j
     const p=point(a.s-2.48,left,y)
     bar(m++,p,point(a.s-len-2.47,left-len*a.dx/a.v,y-.045),.095-j*.019,a.id===4?0xff6511:j===0?0xacfaff:0x187cff,2.32-j*.31)
    }
    let ct=skid>.09?42:11
    for(let i=0;i<ct&&n<count;i++){
     const [b,w,k]=seeds[n],u=(time*(1.76+k*.37)+b)%1
     const p=point(a.s-1.48-u*(skid>0?13:8),a.x+d*(.9+u*w*1.85)-a.dx*u*.21,.16+u*k*(.69+skid*1.51))
     pos.setXYZ(n,p.x,p.y,p.z)
     color.setXYZ(n,.37,.51,.72)
     params.setXY(n,.19+u*(1.5+1.64*skid),(.072+.24*skid)*(1-u)**1.43*min(1,a.v/20))
     n++
    }
   }
   if(a.hit||a.landing>.1)for(let i=0;i<38&&m<279;i++){
    const [k,r,h]=seeds[m],d=k<.5?-1:1,u=(time*3.4+h)%1,x=a.x+d*(1+u*3*r),y=.17+u*(1-u)*5*k
    bar(m++,point(a.s-2-u*9,x,y),point(a.s-2.1-r*.86-u*9,x+d*.16*r,y+.08*(.5-u)),.015+k*.02,k>.72?0xffdc69:0xff6111,3)
   }
  }
  pos.needsUpdate=color.needsUpdate=params.needsUpdate=true;geo.setDrawRange(0,n)
  trails.count=m;trails.instanceMatrix.needsUpdate=true;if(trails.instanceColor)trails.instanceColor.needsUpdate=true
 }
}
