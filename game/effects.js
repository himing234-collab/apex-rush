import * as T from 'three'
import {seeded,clamp} from './race.js'

export function drivingEffects(scene){
 const stream=new T.BufferGeometry()
 const N=154,lines=new T.Float32BufferAttribute(new Float32Array(N*6),3)
 stream.setAttribute('position',lines)
 const shades=new T.Float32BufferAttribute(new Float32Array(N*6),3)
 stream.setAttribute('color',shades)
 const mat=new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.54,fog:false})
 const sparks=new T.LineSegments(stream,mat)
 sparks.frustumCulled=false
 const seed=seeded(763),jets=Array.from({length:N},(_,i)=>({
  x:(i%2?1:-1)*(3+seed()*10),y:.2+seed()*9,z:seed()*34,w:.3+seed()*.85
 }))
 const skids=new T.BufferGeometry()
 const marks=new T.Float32BufferAttribute(new Float32Array(64*6*3),3)
 skids.setAttribute('position',marks)
 const rubber=new T.Mesh(skids,new T.MeshBasicMaterial({side:T.DoubleSide,color:0x130f23,transparent:true,depthWrite:false,opacity:.66}))
 rubber.frustumCulled=false
 const group=new T.Group()
 group.add(sparks,rubber);scene.add(group)
 let last=[],p=0,hit=0
 return {group,clear(){
   last=[];p=0;hit=0;marks.array.fill(0);marks.needsUpdate=true
  },update(r,dt,car,boost,time){
   const road=r.track,power=clamp((r.v-59)/27)
   const energy=boost*.74+power*power*.19
   sparks.visible=energy>.03||r.hit>.11
   if(sparks.visible){
    if(hit<r.hit)for(let i=0;i<50;i++){
     let j=jets[i]
     j.f=1.12*seed();j.g=.18+seed()*.43;j.k=.3+seed()*.7;j.side=r.side;j.off=seed()*2.4-.9
     if(r.part==='front'||r.part==='rear'){j.side=seed()*1.84-.92;j.off=(r.part==='front'?1:-1)*(1.9+seed()*.5)}
    }
    for(let i=0;i<N;i++){
     const j=jets[i];let a,b,col,y1,y2
     if(i<50&&r.hit>.1&&j.g){
      const age=.59-r.hit,bright=clamp(1-age*2.65)
      let s=r.s+j.off-age*(4+j.f*11)
      const x=r.x+j.side*(1.06-age*1.5*j.f)
      y1=Math.max(.065,j.g+age*j.k*3.2-8*age*age);y2=Math.max(.03,y1-.066*j.k)
      a=road.at(s,x);b=road.at(s-.12-j.f*.55,x-.03)
      col=[bright*2,bright*.73,bright*.28]
     }else{
      const z=((j.z-r.s*.73)%34+34)%34-6
      const f=energy*clamp(1-(z+3)/26)*j.w
      a=road.at(r.s+z,r.x+j.x);b=road.at(r.s+z+2.55*j.w,r.x+j.x)
      y1=y2=j.y
      col=[f*.46,f*.89,f]
     }
     lines.setXYZ(i*2,a.x,a.y+y1,a.z);lines.setXYZ(i*2+1,b.x,b.y+y2,b.z)
     shades.setXYZ(i*2,...col);shades.setXYZ(i*2+1,0,0,0)
    }
    lines.needsUpdate=shades.needsUpdate=true
   }
   hit=r.hit
   if((r.drift>.18||r.braking)&&r.v>8){
    car.updateMatrixWorld()
    for(let i=0;i<2;i++){
     const x=(i?1:-1)*.9
     const a=new T.Vector3(x-.126,.012,1.52).applyMatrix4(car.matrixWorld)
     const b=new T.Vector3(x+.126,.012,1.52).applyMatrix4(car.matrixWorld)
     if(last[i]){
      const [c,d]=last[i]
      for(let v of [a,b,c,b,d,c]){marks.setXYZ(p,v.x,v.y+.012,v.z);p=(p+1)%marks.count}
      marks.needsUpdate=true
     }
     last[i]=[a,b]
    }
   }else last=[]
  }}
}
