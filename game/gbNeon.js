import {metroAtlas} from './metroAtlas.js'
import {batch} from './roamCities.js'
import {angle} from './gravityRace.js'
const {sin,cos,PI,max,min,abs}=Math
export function neon({T,scene,point,put,rand,flare,track}){
 const {route}=track
 const map=metroAtlas(T,true,rand),mat=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide})
 const neon=[0x3ef2ff,0xff5126,0x9d69ff,0x37ffd2,0xff295b,0x4c97ff]
 const ink=0x0b1124,steel=0x304475,white=0xffffff,ice=0xa7edff
 const ads=n=>[1027,259+128*(n%6),1018,122]
 const win=(w,h)=>[1+32*(rand()*5|0),1,32*Math.min(26,Math.ceil(w/1.85))-2,32*Math.min(31,Math.ceil(h/2.41))-2]
 const blocks=[],wings=[]
 function tower(m,x,y,z,w,h,d,j,lit=true){
  const c=neon[j%6]
  m.box(x,y+h*.5,z,w,h,d,white,.84,win(w,h))
  m.box(x,y+h+.9,z,w+.42,1.84,d+.42,steel)
  m.box(x,y+h+1.87,z,w+.74,.28,d+.74,c,2.7)
  if(j%3!==1){
   m.box(x,y+h+3,z,w*.68,2.8,d*.66,ink)
   m.box(x,y+h+5,z,w*.54,2,d*.45,steel)
   m.box(x,y+h+9,z,.41,11,.41,steel)
   m.box(x,y+h+14.6,z,.52,.7,.52,0xff4422,5)
  }
  for(let d1 of [-1,1]){
   m.box(x+w*.5*d1,y+h*.5,z+d*.5,.36,h,.46,steel)
   m.box(x+w*.5*d1,y+h*.5,z+d*.5+.26,.13,h*.91,.17,c,1.9)
  }
  for(let t=8;t<h;t+=9.3)m.box(x,y+t,z,w+.6,.55,d+.6,ink)
  if(lit){
   let x1=x-w*.47,x2=x1+min(w*.46,h*.18),z1=z+d*.5+.62,y1=y+1.9,y2=y1+min(h*.8,23)
   m.box((x1+x2)/2,(y2+y1)/2,z1-.21,x2-x1+.61,y2-y1+.61,.33,ink)
   m.quad([x1,y1,z1],[x2,y1,z1],[x2,y2,z1],[x1,y2,z1],white,[3+(j%8)*256,1027,250,1018],1.6)
  }
 }
 for(const start of (track.id===2?[150,1090,2250,3190]:[432]))for(let i=0;i<18;i++)for(let d of [-1,1]){
  const s=start+i*23,q=route(s),j=2*i+Number(d>0),c=neon[j%6]
  let m=batch(T,scene,mat)
  const sign=(x,y,w,h,uv)=>{
   const l=w*.5*d
   m.quad([x,y,-l],[x,y,l],[x,y+h,l],[x,y+h,-l],white,uv,1.24)
  }
  m.box(d*26,4,0,17,8,22.85,ink)
  sign(d*17.4,.36,21.6,4,[1027,3,1016,250])
  sign(d*17.1,4.91,21.6,2.32,ads(j))
  m.box(d*17.6,7.56,0,2.71,.45,22.58,c,2.1)
  m.box(d*16.65,4.21,0,2.49,.28,22.35,white,1.6)
  for(let z=-11;z<12;z+=5.5){
   m.box(d*16.48,2.12,z,.58,4.21,.71,steel)
   m.box(d*16.13,2.37,z,.068,3.64,.097,c,3.5)
  }
  m.box(26*d,11,0,12.3,6,17,steel)
  m.box(26*d,11,0,13,2.38,18,c,1.45)
  const base=m.finish()
  base.position.copy(point(s));base.rotation.y=-q.yaw
  blocks.push([base,s])
  m=batch(T,scene,mat)
  const h=32+rand()*32
  tower(m,0,0,0,15.7,h,14+rand()*3,j)
  for(let a of [-1,1])for(let k=0;k<h-12;k+=11){
   m.bar([a*7.9,k,8.98],[-a*7.9,k+11,8.98],.22,steel)
  }
  const body=m.finish(),hinge=new T.Group()
  hinge.position.copy(point(s,d*26,15));hinge.rotation.y=-q.yaw
  scene.add(hinge);hinge.add(body)
  wings.push({hinge,body,d,s,j})
  m=batch(T,scene,mat)
  for(let k=0;k<2;k++)tower(m,(43+k*27)*d,0,-k*7,18+rand()*6,38+rand()*100,18,j+k+3,false)
  const back=m.finish();back.position.copy(point(s));back.rotation.y=-q.yaw
  blocks.push([back,s])
  if(i%3===0)flare(s,d*16.21,5.28,8,9,c,.36)
 }
 // The track twists past a distant skyline. Keep the run-in and exit corridors free.
 if(!track.id){
 const foot=point(900)
 for(let b=0;b<5;b++){
  const m=batch(T,scene,mat)
  for(let i=0;i<23;i++){
   const d=i%2?1:-1,x=foot.x+31+d*(67+rand()*158),z=foot.z+rand()*370-174
   tower(m,x,-64,z,12+rand()*14,46+rand()*161,14+rand()*12,i+b*5,i%4===1)
  }
  blocks.push([m.finish(),1060+b*21])
 }
 // Orbital spine, tangent-aligned arch trusses and radially indexed lights.
 for(let j=0;j<16;j++){
  const s=909+25*j,c=j%3===1?0xff6630:0x17e5ff
  const m=batch(T,scene,mat)
  const at=(t,r,z)=>[cos(t)*r,4.1+sin(t)*r,z]
  for(let i=0;i<40;i++){
   let a=PI*(i/32-.11),h=PI*((i+1)/32-.11)
   for(let r of [14.69,16.24]){
    m.bar(at(a,r,0),at(h,r,0),.59,steel)
    m.bar(at(a,r,.35),at(h,r,.35),.175,r<15?c:ice)
   }
   m.bar(at(a,14.8,0),at(h,16.17,0),.18,ice)
   if(i%4===0)m.bar(at(a,14.7,.46),at(a,16.24,.46),.44,c)
  }
  const arc=m.finish()
  arc.position.copy(point(s));arc.rotation.x=angle(s);blocks.push([arc,s])
  for(let d of [-1,1]){
   put(s,15.27*d,-2,1.81,5.19,2.5,steel)
   put(s,15.27*d,-2,1.98,1.82,2.72,c,2)
   flare(s,14*d,7,5,6,c,.66)
  }
 }
 for(let s=897;s<=1303;s+=3)for(const d of [-1,1]){
  put(s,d*14,-.43,2.79,1.33,3.47,0x375b83)
  put(s,d*15.2,.25,.34,.49,3.46,0x95ecff,2.1)
  put(s,d*13.42,1.64,.27,.17,3.41,s%12?0x02edff:0xffffff,3)
 }
 }
 return (s,t)=>{
  for(const [m,q] of blocks)m.visible=q>s-270&&q<s+420
  for(const {hinge,body,d,s:q,j} of wings){
   hinge.visible=q>s-120&&q<s+300
   const k=min(1,max(0,(s-q+112)/82)),u=k*k*(3-2*k)
   body.rotation.z=d*u*(j%4===0||j%4===3?1.42:.44)
   hinge.position.y=15+u*(j%2?11:1.4)
   body.rotation.x=.043*sin(q*.13)*u
  }
 }
}
