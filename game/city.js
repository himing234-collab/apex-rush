import * as T from 'three'
import {canvas,tex} from './lighting.js'
import {seeded} from './race.js'

const PI=Math.PI
function towers(){
 const rng=seeded(19)
 let m=tex(canvas(1024,1024,(g,w,h)=>{
  g.fillStyle='#13182e';g.fillRect(0,0,w,h)
  for(let i=0;i<32;i++){
   let u=i*32
   g.fillStyle='#353852';g.fillRect(u,0,2,h)
   for(let j=0;j<32;j++){
    let y=j*32
    const glow=rng()>.64
    g.fillStyle=glow?['#ffb986','#f3cea1','#a4b6cc','#bd9089','#fa915f'][rng()*5|0]:['#1b2540','#242b44','#30324b','#192038'][rng()*4|0]
    g.fillRect(u+3,y+2,27,22)
    g.fillStyle='#16152c6a';g.fillRect(u+3,y+5,27,4);g.fillRect(u+21,y,1.5,25)
    g.fillStyle=glow?'#fff1cb':'#454663';g.fillRect(u+4,y+2,24*rng(),2)
    if(rng()>.5){g.fillStyle='#0609209e';g.fillRect(u+1,y+19,31,6)}
    g.fillStyle='#535371';g.fillRect(u,y+30,32,1.5)
   }
  }
 }))
 m.wrapS=m.wrapT=T.RepeatWrapping;return m
}

function signMap(){
 return tex(canvas(2048,4096,(g,w,h)=>{
 for(let i=0;i<8;i++){
  let y=i*256
  const [bg,ink,label]=[
   ['#131328','#ffcf17','APEX  //  RUSH'],
   ['#ffce12','#101422','CHECKPOINT'],
   ['#f9f5e5','#101323','FINISH'],
   ['#08665c','#ffffff','SOL BAY    ↑    COAST 01'],
   ['#101531','#fb609c','N I G H T   R U N'],
   ['#253cf0','#fff9dc','SOL  •  RADIO    98.6'],
   ['#fc6e35','#1c1224','FULL   THROTTLE'],
   ['#131327','#ffe112','']
  ][i]
  g.fillStyle=bg;g.fillRect(0,y,w,256);g.fillStyle=ink
  if(i===7){
   for(let k=0;k<6;k++){
    g.beginPath()
    for(let [x,b] of [[26,9],[138,9],[230,128],[138,247],[26,247],[118,128]])g.lineTo((k*256+x)*4/3,y+b)
    g.fill()
   }
   continue
  }
  g.save();g.translate(w/2,y+136);g.transform(1,0,-.18,1,0,0)
  g.textBaseline='middle';g.textAlign='center';g.font='900 167px Inter,Arial'
  g.fillText(label,0,0,1600);g.restore()
  for(let k=0;k<3;k++)for(let j=0;j<4;j++)if(i!==3&&(k+j)%2===0){
   g.fillRect(k*64,y+j*64,64,64);g.fillRect(w-192+k*64,y+j*64,64,64)
  }
 }
 // The lower half of the same atlas contains four portrait LED murals.
 const posters=[
  ['#100942','#f22999','#ffd480','NOVA','01   /   STUDIO'],
  ['#032547','#0ad2cc','#ecffa0','WAVE','SOL     RADIO'],
  ['#351345','#df3217','#ffbf33','RUSH','GT    SERIES'],
  ['#0e144b','#563afa','#86f4ff','ECHO','HI-FI   AUDIO']
 ]
 for(let i=0;i<4;i++){
  const [dark,hot,tint,name,line]=posters[i],x=512*i
  g.save();g.translate(x,2048);g.beginPath();g.rect(0,0,512,2048);g.clip()
  const bg=g.createLinearGradient(0,0,376,1920);bg.addColorStop(0,dark);bg.addColorStop(.54,hot);bg.addColorStop(1,dark)
  g.fillStyle=bg;g.fillRect(0,0,512,2048)
  g.lineWidth=11;g.strokeStyle=tint;g.strokeRect(22,22,468,2004)
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=tint;g.font='900 58px Inter, Arial';g.fillText(line,256,120,390)
  g.save();g.translate(248,635);g.rotate(i%2?.49:-.38)
  if(i%2===0){
   g.fillStyle=tint;g.beginPath();g.arc(0,0,280,0,2*PI);g.fill()
   g.fillStyle=dark
   for(let j=0;j<10;j++)g.fillRect(-300,-80+42*j,600,3+j*3)
  }else{
   for(let j=0;j<12;j++){g.beginPath();g.ellipse(0,23*j-122,284-13*j,145,0,0,2*PI);g.stroke()}
  }
  g.restore()
  g.fillStyle='#fff';g.font='950 230px Inter, Arial'
  for(let j=0;j<4;j++)g.fillText(name[j],256,1078+j*229)
  g.fillStyle='#0004';for(let j=0;j<2048;j+=9)g.fillRect(0,j,512,2)
  g.restore()
 }
 }))
}
function material(map,props={}){return new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,map,...props})}
export function makeCityMats(palm,road){
 const glow=tex(canvas(128,128,(g,w,h)=>{
  let grad=g.createRadialGradient(64,64,0,64,64,64)
  ;['#fffde7','#ffbb64aa','#ff843337','#ff68210f','#ff5e0000'].forEach((a,i)=>grad.addColorStop([0,.083,.23,.51,1][i],a))
  g.fillStyle=grad;g.fillRect(0,0,w,h)
 }))
 const solid=material(null),leaf=material(palm,{alphaTest:.40}),tower=material(towers()),sign=material(signMap())
 const light=material(glow,{transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false})
 light.forceSinglePass=true
 return {road,solid,leaf,tower,sign,light}
}
class Batch {
 constructor(parent,mat){this.mat=mat;this.parent=parent;this.p=[];this.col=[];this.uv=[];this.idx=[];this.rgb=new T.Color()}
 quad(a,b,c,d,col=0xffffff,tl=0,tb=0,tr=1,tt=1){
  let n=this.p.length/3
  this.idx.push(n,n+1,n+2,n,n+2,n+3)
  this.p.push(...a,...b,...c,...d)
  this.uv.push(tl,tb,tr,tb,tr,tt,tl,tt)
  this.rgb.set(col);for(let i=0;i<4;i++)this.col.push(this.rgb.r,this.rgb.g,this.rgb.b)
 }
 rod(a,b,r,col){
  let A=new T.Vector3(...a),B=new T.Vector3(...b),dir=B.clone().sub(A).normalize()
  let q=new T.Vector3(0,0,1)
  if(Math.abs(dir.z)>.89)q.set(0,1,0)
  q.cross(dir).normalize().multiplyScalar(r)
  for(let i=0;i<2;i++){
   this.quad(A.clone().sub(q).toArray(),A.clone().add(q).toArray(),B.clone().add(q).toArray(),B.clone().sub(q).toArray(),col)
   q.cross(dir)
  }
 }
 // Solid rectangular members. The front and return faces are lit separately.
 box(f,x,y,z,w,h,d,front,side=0x211f38,top=0x766680){
  const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,l=z-d/2,r=z+d/2
  for(let i of [l,r])this.quad(f(a,c,i),f(b,c,i),f(b,e,i),f(a,e,i),front)
  for(let i of [a,b])this.quad(f(i,c,l),f(i,c,r),f(i,e,r),f(i,e,l),side)
  for(let i of [c,e])this.quad(f(a,i,l),f(a,i,r),f(b,i,r),f(b,i,l),i===c?side:top)
 }
 finish(){
  if(!this.p.length)return
  let g=new T.BufferGeometry()
  g.setIndex(this.idx);g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  const mesh=new T.Mesh(g,this.mat)
  this.parent.add(mesh);return mesh
 }
}

export function district(track,mats,start){
 const group=new T.Group()
 const road=new Batch(group,mats.road),solid=new Batch(group,mats.solid),tree=new Batch(group,mats.leaf),light=new Batch(group,mats.light),tower=new Batch(group,mats.tower),sign=new Batch(group,mats.sign)
 const rng=seeded(track.seed+start)
 const pos=(s,x,y)=>{let p=track.at(s,x);return [p.x,y+p.y,p.z]}
 const local=(s,x=0)=>{
  const p=track.at(s,x),sin=Math.sin(p.h),cos=Math.cos(p.h)
  return (u,y,t=0)=>[p.x+u*cos+t*sin,y+p.y,p.z+u*sin-t*cos]
 }

 const panel=(n,a,b,c,d,flip=false)=>sign.quad(a,b,c,d,0xffffff,flip?.998:.002,.9375-n/16+.001,flip?.002:.998,1-n/16-.001)
 const halo=(f,x,y,z,w,h,c)=>light.quad(f(x-w,y-h,z),f(x+w,y-h,z),f(x+w,y+h,z),f(x-w,y+h,z),c)
 const stop=start+200
 const kind=track.id
 const bridge=s=>kind===1?(s>=64&&s<4280):kind===0&&(s>=1456&&s<2144)
 const city=s=>kind===2||(kind===0&&s>2360&&s<3260)
 const gallery=s=>kind===2&&((s>=848&&s<1112)||(s>=2192&&s<2848)||(s>=3832&&s<4104))
 const tunnel=s=>kind===2&&s>=2192&&s<2848
 const pier=s=>kind===0&&((s>=25&&s<216)||(s>832&&s<1150))
 const inChunk=s=>s>=start&&s<stop
 if(kind===0&&inChunk(191)){
  const f=local(191,-73)
  // Double steel rim on a piled pier. Build the gantries into the same batch as the quay.
  solid.box(f,9,-.28,0,98,1.05,21,0x2a2136,0x433342,0x574458)
  for(let n=-39;n<58;n+=3){
   solid.box(f,n,-2,-9.65,.72,4,.82,0x29213a)
   solid.rod(f(n,.23,-9),f(n,1.27,-9),.09,0x5f4758)
   solid.rod(f(n,1.27,-9),f(n+3,1.27,-9),.065,0xffb675)
  }
  const hub=29,r=24,n=32
  const rotor=new Batch(group,mats.solid),seats=new Batch(group,mats.solid),bulbs=new Batch(group,mats.light)
  const pivot=new T.Vector3(...f(0,hub,0)),axis=new T.Vector3(...f(0,hub,-1)).sub(pivot).normalize()
  const pt=(i,rad,z)=>f(rad*Math.cos(i*2*PI/n),hub+rad*Math.sin(i*2*PI/n),z)
  for(let z of [-2.2,2.2]){
   for(let j=0;j<n;j++){
    for(let k of [j,j+.5]){
     rotor.rod(pt(k,r,z),pt(k+.5,r,z),.42,0x312039)
     rotor.rod(pt(k,r-1.65,z),pt(k+.5,r-1.65,z),.19,0x38273f)
     rotor.rod(pt(k,r+1.06,z),pt(k+.5,r+1.06,z),.126,0xffbf65)
     if(z<0){
      rotor.rod(pt(k,r-.04,-2.67),pt(k+.5,r-.04,-2.67),.166,0xff5e9a)
      rotor.rod(pt(k,r-1.65,-2.43),pt(k+.5,r-1.65,-2.43),.115,0xffdea2)
     }
    }
    rotor.rod(pt(j,r,z),pt(j+.5,r-1.65,z),.086,0xf99c73)
    rotor.rod(pt(j,r,z),pt(j-.5,r-1.65,z),.086,0xf9ae80)
    rotor.rod(pt(j,r,z),pt(j,0,z),.082,j%4===0?0xff6797:0x372438)
    rotor.rod(pt(j,5,z),pt(j+1,5,z),.20,0xffc272)
    if(z>0)continue
    const x=r*Math.cos(j*2*PI/n),y=hub+r*Math.sin(j*2*PI/n)
    rotor.rod(f(x,y,-2.9),f(x,y,2.9),.11,0x39314b)
    seats.box(f,x,y-.92,-3.05,2.44,1.87,1.56,0x281936,0x7b3154,0xffb482)
    seats.box(f,x,y-.68,-3.87,1.77,.83,.14,j%2?0xffce8d:0xff90b6)
    bulbs.quad(f(x-2.7,y-2.91,-4.12),f(x+2.7,y-2.91,-4.12),f(x+2.7,y+1.89,-4.12),f(x-2.7,y+1.89,-4.12),j%2?0xff975a:0xff3876)
   }
   for(let k of [-1,1]){
    solid.rod(f(14*k,.17,z*2.2),f(0,hub,z*2.2),.7,0x321f39)
    solid.rod(f(14*k,.17,z*2.2-.76),f(0,hub,z*2.2-.76),.146,0xff915f)
   }
  }
  const ring=rotor.finish()
  ring.geometry.translate(-pivot.x,-pivot.y,-pivot.z);ring.position.copy(pivot)
  const carts=[seats.finish(),bulbs.finish()].map(mesh=>{
   const attr=mesh.geometry.attributes.position
   attr.setUsage(T.DynamicDrawUsage)
   return {attr,initial:attr.array.slice(),stride:attr.array.length/n}
  })
  // The wheel rotates while each hanging car stays level.
  group.userData.wind=t=>{
   const phase=t*.123
   ring.quaternion.setFromAxisAngle(axis,phase)
   for(let j=0;j<n;j++){
    const p=pt(j+phase*n/(2*PI),r,0),start=pt(j,r,0)
    for(const {attr,initial,stride} of carts){
     for(let i=j*stride;i<(j+1)*stride;i+=3)for(let k=0;k<3;k++)attr.array[i+k]=initial[i+k]+p[k]-start[k]
    }
   }
   carts.forEach(c=>c.attr.needsUpdate=true)
  }
  solid.box(f,0,hub,0,3,3,11,0xffd049)
  halo(f,0,hub,-5.8,8,8,0xff8358)
 }
 if(kind===0){
  for(const [s,x] of [[514,-78],[567,-52],[1040,-67],[1304,-99],[2260,-74],[3410,-58],[3484,-81]]){
   if(!inChunk(s))continue
   const frame=local(s,x),level=track.at(s).y+1.1,h=18+(s%9)
   const f=(x,y,z=0)=>frame(x,y-level,z)
   solid.quad(f(-9,-2),f(7,-2),f(10,.4),f(-11,.4),0x282139)
   solid.quad(f(-10.8,.13),f(9.8,.13),f(10,.52),f(-11,.52),0xf8c7a8)
   solid.rod(f(1,.32),f(1,h+1),.12,0x463047)
   solid.rod(f(-9,1.38),f(1,h-.08),.047,0x463047)
   solid.rod(f(9,.78),f(1,h-1.1),.047,0x463047)
   solid.box(f,-.35,.87,-.3,7,.99,1.7,0x64536a)
   for(let i=-3;i<3;i++)solid.box(f,i,.92,-1.25,.7,.55,.26,0xffbe78)
   solid.quad(f(-8,2.3),f(.6,2.3),f(.6,h),f(-1,h-5),0xffd3b1)
   solid.quad(f(1.5,3),f(9,1.32),f(2,h-4),f(1.5,h-3),0xf19d83)
   solid.quad(f(-7.6,2.78,-.1),f(.4,2.78,-.1),f(.4,3.52,-.1),f(-7.3,3.52,-.1),0xbb5d56)
   halo(f,1,h+1,0,1.5,1.5,0xffac73)
  }
 }
 // Everything below is in the same batches as the roadside scenery.
 if(kind===0&&inChunk(1132)){
  // The headland is anchored at sea level, not at the height of the elevated road.
  const frame=local(1132,-61),level=track.at(1132).y+2.34
  const f=(x,y,z=0)=>frame(x,y-level,z)
  const point=(i,r,y)=>f(Math.cos(i*PI/12)*r,y,Math.sin(i*PI/12)*r)
  const stone=seeded(914)
  for(let i=0;i<24;i++){
   const p=(j,r,y)=>point(j,r*(1+.095*Math.sin(7*j*PI/12)),y)
   solid.quad(p(i,34,-.2),p(i+1,34,-.2),p(i+1,18,7),p(i,18,7),[0x493646,0x614550,0x473547][i%3])
   solid.quad(p(i,18,7),p(i+1,18,7),p(i+1,11,10),p(i,11,10),stone()>.6?0x765460:0x5a3b4f)
   solid.quad(p(i,11,10),p(i+1,11,10),f(0,10),f(0,10),0x402f45)
   const band=(r,y,w,h,col)=>{
    const tint=new T.Color(col).multiplyScalar(.42+.58*(.5+.5*Math.cos((i-5)*PI/12)))
    solid.quad(point(i,r,y),point(i+1,r,y),point(i+1,w,h),point(i,w,h),tint)
   }
   band(7,9.9,6.8,11.6,0xc8a795)
   band(5,11.6,4.3,19.6,0xfce0ba)
   band(4.3,19.6,3.7,27.6,0xcb363c)
   band(3.7,27.6,3.1,35.6,0xffeed6)
   band(3.1,35.6,2.7,42.2,0xd43145)
   band(2.7,42.2,4.4,43.7,0xf5d1b3)
   band(4.4,43.7,4.4,44.5,0x252034)
   band(2.6,44.5,2.6,45.4,0x6a333e)
   band(2.52,45.4,2.52,49.2,0xffcc65)
   band(3.4,49.2,3.4,49.75,0x211b35)
   band(3.4,49.75,.2,52.7,0xb33542)
   solid.rod(point(i,4.28,44.5),point(i,4.28,45.85),.062,0x241a31)
   solid.rod(point(i,4.28,45.85),point(i+1,4.28,45.85),.07,0x241a31)
   if(i%3===0)solid.rod(point(i,2.56,45.4),point(i,2.56,49.4),.095,0x292039)
  }
  for(const [y,z] of [[17,-4.66],[25,-3.98],[33,-3.42],[40,-2.88]]){
   solid.box(f,0,y,z,1.1,1.81,.24,0x28273c)
   solid.box(f,0,y,z-.12,.54,.99,.14,0xffcc80)
  }
  solid.rod(f(0,52.3),f(0,55.83),.13,0x24172a)
  halo(f,0,47.3,-2.8,19,17,0xffae58);halo(f,0,47.3,-3,32,1.72,0xffefae)
  halo(f,0,47.3,-3.2,8,6,0xffffdd)
  halo(f,0,55.8,-.2,2,2,0xff6427)
  for(let n=0;n<12;n++){
   const x=stone()*36-18,z=stone()*9-34
   solid.box(f,x,.18,z,stone()*7+1,stone()*3+.7,stone()*4+3,0x332338,0x432f42,0x604051)
  }
 }
 if(kind===1){
  // An offshore wind farm marks the two summit runs.
  const sites=[[240,-80],[350,112],[540,-112],[690,-86],[865,112],[1230,109],[1900,-125],[2100,-86],[2240,93],[2350,-111],[2580,103],[3100,-119],[3640,98],[3880,-126],[4110,99]]
  const rotors=[]
  for(const [s,x] of sites){
   if(!inChunk(s))continue
   const frame=local(s,x),base=track.at(s).y+2.34
   const f=(x,y,z=0)=>frame(x,y-base,z),height=56+(s%31)
   const tint=0xa6bad8
   solid.box(f,0,1,0,6,4,6,0x29334c)
   solid.box(f,0,4,0,4.5,3.3,4.5,0xf38745)
   for(let j=0;j<10;j++){
    const a=(i,r,y)=>f(Math.cos(i*PI/5)*r,y,Math.sin(i*PI/5)*r)
    solid.quad(a(j,2.1,5),a(j+1,2.1,5),a(j+1,1.1,height),a(j,1.1,height),j<6?0xffe5c2:j<8?0x97accb:0xe8e3e0)
   }
   solid.box(f,0,height,0,4.22,3.94,7.53,tint,0x7f89b2,0xfff1d8)
   solid.box(f,0,height+2.1,1.4,.63,.44,.63,0xff5430);halo(f,0,height+2.4,1.4,3.1,3.1,0xff352e)
   const rotor=new Batch(group,mats.solid)
   const p=new T.Vector3(...f(0,height,-4.52))
   const axis=new T.Vector3(...f(0,height,-5.52)).sub(p).normalize()
   for(let i=0;i<3;i++){
    const a=i*2*PI/3+s
    const b=(r,d,z=-4.66)=>f(r*Math.cos(a)-d*Math.sin(a),height+r*Math.sin(a)+d*Math.cos(a),z)
    rotor.quad(b(.4,-1.04),b(.4,.86),b(7,1.92),b(7,-1.47),0xa6bad3)
    rotor.quad(b(7,-1.47),b(7,1.92),b(27,1.69),b(27,.51),0xe6e8eb)
    rotor.quad(b(7,-1.47),b(27,.51),b(27,.91),b(7,-.86),0x8c9cbb)
    rotor.quad(b(27,.51),b(27,1.69),b(30,1.64),b(30,1.01),0xef714b)
    rotor.quad(b(30,1.01),b(30,1.64),b(32,1.61),b(32,1.49),0xdce1ec)
   }
   solid.box(f,0,height,-4.8,2.85,2.9,2.54,0xefe8dd,tint)
   const mesh=rotor.finish()
   mesh.geometry.translate(-p.x,-p.y,-p.z);mesh.position.copy(p)
   rotors.push({mesh,axis,s})
  }
  if(rotors.length)group.userData.wind=t=>{for(const {mesh,axis,s} of rotors)mesh.quaternion.setFromAxisAngle(axis,t*(.43+s%19*.006))}
 }
 for(let s=start;s<stop;s+=4){
  const end=s+4
  road.quad(pos(s,-8.96,0),pos(s,8.96,0),pos(end,8.96,0),pos(end,-8.96,0),0xffffff,-8.96,s,8.96,end)
  for(const k of [-1,1]){
   const strip=(x,h,z,v,color)=>solid.quad(pos(s,x*k,h),pos(end,x*k,h),pos(end,z*k,v),pos(s,z*k,v),color)
   strip(8.93,-.22,8.93,.26,0x25253a)
   if(bridge(s))strip(9.67,-1.8,9.67,.26,0x282335)
   strip(8.93,.26,9.72,.26,0x666176)
   strip(9.14,.26,9.14,.55,0x262839)
   strip(9.14,.55,9.67,.55,0x988087)
   strip(9.123,.38,9.123,.49,0xcaa398)
   strip(9.12,.26,9.12,.34,0x373550)
   strip(9.03,.69,9.03,.80,0x565369)
   strip(9.03,.80,9.33,.80,0xc5968f)
   if(bridge(s)||kind===2){
    strip(9.01,.71,9.01,.767,(s%24===0)?0xfff5cc:(k===-1?0xff5a81:0x49defe))
   }
   if(s%8===0){
    const f=local(s,9.2*k)
    solid.rod(f(0,.5),f(0,.81),.083,0x303346)
    solid.quad(f(-.13,.55,-.09),f(.13,.55,-.09),f(.13,.78,-.09),f(-.13,.78,-.09),k===1?0xff4642:0xffbf3e)
   }
   if(!bridge(s)){
    const edge=city(s)?88:k===1?88:15
    strip(9.45,.19,edge,.19,0x292437)
    strip(edge,.19,edge,-21,0x292437)
    for(let j of [s,end])if(bridge(j-1)!==bridge(j)){
     solid.quad(pos(j,9.45*k,-4),pos(j,edge*k,-4),pos(j,edge*k,.19),pos(j,9.45*k,.19),0x302e42)
     solid.rod(pos(j,9.45*k,.22),pos(j,edge*k,.22),.13,0xac8169)
    }
    strip(10.13,.202,10.30,.202,0x72697c)
    strip(9.45,.205,10.12,.205,0x1f1b31)
    strip(10.3,.20,14,.20,s%16?0x353147:0x332e43)
    if(k<0&&!city(s)){
     strip(14.8,.2,14.8,.45,0x1a1628)
     strip(14.8,.45,15.1,.45,0xbf7769)
     if(s%8===0)solid.rod(pos(s,-14.9,.4),pos(s,-14.9,1.28),.07,0x2b213d)
     strip(14.9,1.22,14.9,1.29,0x251d37)
    }
    if(city(s)||k===1){
      strip(14,.2,14,.78,0x1d1c32)
      strip(14,.78,14.2,.81,0xac705e)
      strip(14.21,.23,14.21,1.22,0x17172a)
      strip(15,.23,15,1.36,0x1d2033)
      strip(16,.23,16,1.15,0x26233c)
      strip(16.5,.23,17,1.26,0x201f34)
      if(s%12===0)strip(13.98,.34,13.98,.423,0xffb68a)
    }
   }
   if(s%16===0&&k*track.bend(s)<-.0027){
    let f=local(s,9.42*k)
    solid.rod(f(.25*k,.25),f(.25*k,1.79),.055,0x292438)
    panel(7,f(-k*.23,.91,-1.74),f(k*.39,.91,2.67),f(k*.39,1.81,2.67),f(-k*.23,1.81,-1.74))
   }
  }
 }
 for(let s=Math.ceil(start/38)*38;s<stop;s+=38){
  if(gallery(s))continue
  for(let k of [-1,1]){
   if(k<0&&kind===0&&s>900&&s<1110)continue
   const f=local(s,k*9.67)
   solid.box(f,0,.59,0,.31,.9,.34,0x29243d)
   solid.rod(f(0,.25),f(0,7.9),.085,0x1e2437)
   solid.rod(f(0,7.86),f(-1.38*k,8.54),.062,0x20283c)
   solid.rod(f(-1.32*k,8.53),f(-2.34*k,8.53),.065,0x343443)
   solid.rod(f(-1.89*k,8.5),f(-2.92*k,8.44),.123,0x303245)
   solid.rod(f(-1.96*k,8.4),f(-2.9*k,8.34),.075,0xffffdf)
   const bulb=(w,h,c)=>light.quad(f(-2.4*k-w,8.38-h,-.17),f(-2.4*k+w,8.38-h,-.17),f(-2.4*k+w,8.38+h,-.17),f(-2.4*k-w,8.38+h,-.17),c)
   bulb(2.8,2.8,0xffce9d);bulb(4.1,.137,0xffffbb)
   if(!bridge(s)&&!city(s)&&k>0&&s%76===0){
    solid.rod(f(3,0),f(3,11.2),.13,0x201b29)
    solid.rod(f(1.8,10.55),f(4.2,10.55),.09,0x211a2f)
    if(!bridge(s+76)&&!city(s+76))for(let t=0;t<2;t++)for(let j=0;j<8;j++){
     const wire=i=>pos(s+i*9.5,11.7+t*1.62,10.67-1.65*Math.sin(i*PI/8))
     solid.rod(wire(j),wire(j+1),.029,0x231f36)
    }
   }
  }
 }
 for(let s=Math.ceil(start/17)*17;s<stop;s+=17){
  if(bridge(s)||gallery(s))continue
  for(const k of [-1,1]){
   if(rng()<(city(s)?.48:.13)||(k<0&&pier(s)))continue
   let f=local(s+rng()*7,k*(11.92+rng()*1.3))
   const h=10+rng()*11,w=h*(.19+rng()*.095),flip=rng()>.53
   tree.quad(f(-w,-.7,w*.29*k),f(w,-.7,-w*.29*k),f(w,h,-w*.29*k),f(-w,h,w*.29*k),kind===2?0x857fa6:0xc3c1da,flip?1:0,0,flip?0:1,1)
   const off=(flip?1:-1)*w*.17
   solid.box(f,off,.32,-off*.29*k,1.91,.26,1.78,0x40394b,0x302b40,0x201c30)
  }
 }
 for(let s=Math.ceil(start/30)*30;s<stop;s+=30){
  for(let k of [-1,1]){
   if(bridge(s)||tunnel(s)||(k===-1&&!city(s)))continue
   if(!city(s)&&rng()>.69)continue
   for(let i=0;i<(city(s)?2:1);i++){
    const high=city(s)||rng()>.33
    const a=6+7*rng(),b=8+rng()*6,h=high?(city(s)?19+rng()*67:12+rng()*32):5+rng()*6
    const cx=19+a+(city(s)?0:12+rng()*20)+i*33
    const f=local(s,k*cx)
    const n=Math.abs(s/30+6+(k+1)*2+i),type=n%4
    const hue=city(s)?[0x7183c0,0xe4d8ef,0x85c0ee,0xbda3da][type]:[0xb2c1f4,0xe4d2da,0xf0bcbf,0xd8d3e8][type]
    const scale=[1.7,2.5,1.35,2][type],v0=(n%16)/32,v1=v0+Math.round(h/[3.5,3,2.6,4][type])/32
    for(let j of [-1,1]){
     tower.quad(f(-a,-1,j*b),f(a,-1,j*b),f(a,h,j*b),f(-a,h,j*b),hue,0,v0,Math.round(a/scale)/16,v1)
     tower.quad(f(j*a,-1,-b),f(j*a,-1,b),f(j*a,h,b),f(j*a,h,-b),k>0?0xffcee1:hue,0,v0,Math.round(b/scale)/16,v1)
    }
    solid.quad(f(-a,h,-b),f(-a,h,b),f(a,h,b),f(a,h,-b),0x372c46)
    const edge=[0xfd788a,0xfdb073,0xe5cbd3,0x888cff,0x33dcff][rng()*5|0]
    solid.rod(f(-a,h,-b),f(a,h,-b),.20,edge)
    solid.rod(f(-k*a,h,b),f(-k*a,h,-b),.20,edge)
    if(rng()>.56)solid.rod(f(-k*a,.1,-b),f(-k*a,h,-b),.12,edge)
    if(high&&rng()>.47){
     solid.rod(f(0,h-3),f(0,h+8),.16,0x282b41);solid.rod(f(0,h+8),f(0,h+8.6),.2,0xff394c)
    }
    if(i!==0)continue
    const u=-k*a
    // Crowns, recesses and storefront canopies break up the repeated glazing.
    solid.box(f,u,3.74,0,3,.55,b*2+.13,0x283051,0x332238,0x473954)
    solid.rod(f(u-1.55*k,3.66,-b),f(u-1.55*k,3.66,b),.081,edge)
    if(type===0||type===2){
     solid.box(f,0,h+.94,0,1.67*a,1.94,b*1.67,0x282b45,0x28213d)
     solid.box(f,0,h+2.03,0,1.7*a,.34,b*1.7,edge,edge)
    }
    if(type===1){
     for(let y=8;y<h-1;y+=8){
      solid.box(f,0,y,0,a*2+.34,.62,b*2+.34,0x292536,0x201e34)
     }
    }else if(type===2){
     for(let z=-b+.6;z<b;z+=3.9)solid.box(f,u,.5*h,z,.58,h,.92,0x303451,0x302a41)
    }
    if(city(s)&&!gallery(s)&&n%3!==0&&s>=54&&Math.abs(track.len-s)>61){
     const poster=(Math.abs(s/30)+(k>0?2:0))%4
     const w=Math.min(6.35,(h-6.5)/3.66),x=u-k*.33,t=-b+.24,d=3.66*w
     solid.box(f,x,5.4+d*.5,t,w+.54,d+.54,.73,0x20182f)
     sign.quad(f(x-w*.5,5.4,t-.42),f(x+w*.5,5.4,t-.42),f(x+w*.5,d+5.4,t-.42),f(x-w*.5,d+5.4,t-.42),0xffffff,poster*.25+.001,.001,(poster+1)*.25-.001,.499)
     halo(f,x,5.36,t-.43,w*.9,.52,0xff8bbc)
    }
    if(n%3===0&&h>8)panel(4+Math.floor(n/3)%3,f(u-.55*k,4.36,-b+.16),f(u-.55*k,4.36,b-.16),f(u-.55*k,7.14,b-.16),f(u-.55*k,7.14,-b+.16),k>0)
   }
  }
 }
 // Suspension cables follow the deck, even where the route curves.
 const base=kind===1?192:1568,span=kind===1?288:224
 const tail=kind===1?4224:2016,begin=kind===1?64:1456,last=kind===1?4280:2144
 const rise=s=>{
  if(s<base)return .82+42.78*((s-begin)/(base-begin))**1.65
  if(s>tail)return .82+42.78*((last-s)/(last-tail))**1.65
  return 5.6+38*(1-2*((s-base)%span/span))**2
 }
 for(let s=start;s<stop;s+=8){
  if(!bridge(s))continue
  const f=local(s),arch=(s-base)%span===0
  const cool=(Math.floor(s/864)%2)===1
  const steel=cool?0x304167:0x672f45,edge=cool?0x8fe4ff:0xffa979
  for(let k of [-1,1]){
   const x=k*11.25
   const tint=k===-1?0xff758e:0x64d9ff
   const point=(t,dy)=>pos(t,x,rise(t)+dy)
   for(const n of [s,s+4]){
    solid.rod(point(n,0),point(n+4,0),.234,0x2a213a)
    solid.rod(point(n,.27),point(n+4,.27),.099,0xffc8a0)
   }
   solid.rod(f(x,.12),point(s,0),.047,0x3f344f)
   solid.rod(f(x,1.22),f(x,1.77),.082,tint)
   solid.rod(f(x,rise(s)-.23),f(x,rise(s)+.4),.164,0xffecce)
   halo(f,x,rise(s),-.28,1.45,1.45,0xff8152)
   // Tie the lights and hangers to a box girder instead of floating in the sky.
   solid.quad(pos(s,k*9.55,.22),pos(s+8,k*9.55,.22),pos(s+8,x,.22),pos(s,x,.22),0x343246)
   solid.quad(pos(s,x,.22),pos(s+8,x,.22),pos(s+8,x,-1.8),pos(s,x,-1.8),0x191528)
   if(s%72===48&&!arch){
    const base=track.at(s).y+3
    solid.box(f,k*7.76,-base*.5,0,3.85,base-.4,5.9,0x40364b,0x262138)
    solid.box(f,k*6,-1.73,0,11,1.26,6.84,0x413547,0x272339)
   }
   solid.rod(pos(s,x,1.2),pos(s+8,x,1.2),.077,0x4a3847)
   if(!arch)continue
   const bottom=track.at(s).y
   if(bottom>0)solid.box(f,x,-1.92-bottom*.5,0,3.8,bottom+1.82,5.4,0x43314c,0x2a243e)
   solid.box(f,x,21,0,2.82,48,4.1,steel,0x262137,0xc46759)
   solid.box(f,x,5,0,3.24,12,4.95,0x43314c,0x2a243e)
   solid.box(f,x,45,0,3.7,1.56,5.33,steel)
   solid.box(f,x,46,0,2.8,.34,4,edge)
   for(let dx of [-1.19,1.19])solid.rod(f(x+dx,0,-2.58),f(x+dx,44,-2.58),.106,edge)
   for(let h of [12,26,39]){
    solid.box(f,x,h,0,3.33,1.45,4.85,0x3b2745)
    solid.box(f,x,h,0,3.4,.20,4.9,edge)
   }
   solid.rod(f(x,46),f(x,49),.06,0x2e2741);halo(f,x,49,-.25,1.9,1.9,0xff2f31)
  }
  if(!arch)continue
  for(let h of [13,26,39]){
   for(let y of [h-1,h+1])solid.box(f,0,y,0,21.5,.41,3.96,steel,0x292338)
   for(let i=-5;i<5;i++){
    for(let side of [-1,1])solid.rod(f(i*2,h-side,-1.75),f((i+1)*2,h+side,-1.75),.127,steel)
   }
   solid.rod(f(-10,h-1.23,-2.06),f(10,h-1.23,-2.06),.1,edge)
  }
  for(let k of [-1,1])solid.rod(f(k*9.94,8.4),f(k*5.8,12.3),.38,steel)
 }
 if(kind===2){
  // Twin-colour cut-and-cover section. Match the shell edges to the road every four metres.
  for(let s=start;s<stop;s+=4){
   if(!tunnel(s))continue
   const f=local(s),entry=s===2192||s===2844
   for(let k of [-1,1]){
    const c=k===1?0x1ccfff:0xff287f,hot=k===1?0xceffff:0xffacd7
    const strip=(x,y,u,v,color)=>solid.quad(pos(s,k*x,y),pos(s+4,k*x,y),pos(s+4,k*u,v),pos(s,k*u,v),color)
    strip(10.72,.08,10.72,4.5,0x1e2036)
    strip(10.71,1.6,10.71,3.7,s%16===0?0x41415a:0x373753)
    strip(10.66,1,10.66,1.24,c)
    strip(10.66,1.38,10.66,1.45,hot)
    strip(10.64,3.94,10.64,4.07,c)
    strip(10.72,4.5,9.08,6.87,0x272442)
    strip(9.08,6.87,6,8.52,0x211c34)
    strip(6,8.52,0,8.52,0x111124)
    strip(8.36,7.05,7.68,7.4,c)
    strip(8.25,7.05,7.8,7.29,hot)
    strip(6,8.44,5.6,8.44,c)
    strip(3.22,8.41,2.94,8.41,0xc1d4e9)
    strip(.5,8.35,.34,8.35,0x393653)
    if(s%8===0){
     const rim=(x,y,u,v,r,color,z=0)=>solid.rod(f(k*x,y,z),f(k*u,v,z),r,color)
     rim(10.4,.1,10.4,4.4,.33,0x11132c)
     rim(10.4,4.4,8.8,6.64,.33,0x161532)
     rim(8.8,6.64,5.81,8.19,.33,0x15142e)
     rim(5.81,8.19,0,8.19,.3,0x12132a)
     if((s/8)%3===1||entry){
      rim(10.08,.25,10.08,4.34,.112,c,-.24)
      rim(10.08,4.34,8.59,6.4,.112,c,-.24)
      rim(8.59,6.4,5.75,7.89,.112,c,-.24)
      rim(5.75,7.89,.01,7.89,.097,c,-.24)
      halo(f,9.91*k,4.34,-.36,4.55,4.55,c)
      halo(f,5.67*k,7.73,-.36,3.7,3.7,c)
     }
    }
    if(entry){
     const h=local(s===2192?s:s+4)
     solid.box(h,k*12.29,5.7,0,4.12,11.4,4.73,0x282949)
     solid.box(h,k*5.13,10,0,10.32,2.88,4.66,0x201f35)
     for(let i=0;i<3;i++)solid.box(h,k*11.4,5.1+1.52*i,0,2.2,.35,4.89,c)
     solid.box(h,k*6.4,8.9,0,12.89,.18,4.89,c)
    }
   }
   if(s===2192)panel(4,f(-8,6.15,-2.46),f(8,6.15,-2.46),f(8,8.31,-2.46),f(-8,8.31,-2.46))
   if(s%104===0)for(let k of [-6,-2,2,6]){
    solid.box(f,k,6.83,0,2.32,1.32,.43,0x14162a)
    solid.rod(f(k,7.45),f(k,8.38),.073,0x151329)
    for(let m of [-1,1])solid.rod(f(k,6.47,-.28),f(k+.59*m,7.07,-.28),.119,0x50ffb1)
   }
  }
  // Slotted portals with continuous edge lighting along the three covered sections.
  for(let s=start;s<stop;s+=8){
   if(!gallery(s)||tunnel(s))continue
   const f=local(s),a=(s/8|0),segment=s<1200?0:s<3000?1:2
   const rails=[[0x3feaff,0xfe489a],[0xff943b,0xff436a],[0x866eff,0x51ffe2]][segment]
   const endcap=!gallery(s-8)||!gallery(s+8)
   const spine=(x,y,w,h,col)=>solid.quad(pos(s,x,y),pos(s+8,x,y),pos(s+8,w,h),pos(s,w,h),col)
   for(let k of [-1,1]){
    const c=rails[k===1?0:1]
    const pulse=a%6===0?0xfff5dd:c
    solid.box(f,k*10.6,3.1,0,1.08,6.2,1.18,0x241f3d,0x1c1833)
    solid.rod(f(k*10.6,5.94),f(k*6.85,9.38),.59,0x222141)
    solid.rod(f(k*10.04,.25,-.64),f(k*10.04,5.8,-.64),.104,pulse)
    solid.rod(f(k*10.04,5.8,-.64),f(k*6.69,8.89,-.64),.104,pulse)
    solid.rod(f(k*6.69,8.89,-.64),f(k*4.88,8.89,-.64),.086,pulse)
    spine(k*11.12,.2,k*11.12,1.65,0x1a1b32)
    spine(k*11.12,4.17,k*11.12,6.3,0x252545)
    spine(k*11.12,6.28,k*7.04,10.0,0x2c2647)
    spine(k*7.04,10,k*3.82,10,0x1c1d32)
    spine(k*10,4.38,k*10,4.51,c)
    spine(k*10,1.35,k*10,1.55,c)
    spine(k*3.84,9.18,k*4.17,9.18,c)
    if(a%2===0)halo(f,k*9.87,5.78,-.69,2.88,2.88,c)
   }
   solid.box(f,0,9.5,0,14,.99,1.08,0x26213b,0x1a1731)
   if(endcap||a%5===0){
    solid.rod(f(-4.87,8.89,-.67),f(4.87,8.89,-.67),.101,0xbdfbff)
   }
  }
  // Three skywalks use the existing glazed facade atlas.
  for(let s of [364,1950,3210,4530])if(inChunk(s)){
   const f=local(s)
   solid.box(f,0,13,0,48,4.85,6,0x1e213c,0x161728)
   tower.quad(f(-22,11.01,-3.09),f(22,11.01,-3.09),f(22,15,-3.09),f(-22,15,-3.09),0xffcfef,0,.4375,.77,.46875)
   for(let x=-22;x<22;x+=3.6)solid.rod(f(x,10.79,-3.19),f(x+3.6,15.21,-3.19),.172,0x121327)
   for(let k of [-1,1]){
    solid.box(f,k*16,5.25,0,1,10.6,2.15,0x3d3551)
    solid.rod(f(-22,12.99+k*2.36,-3.22),f(22,12.99+k*2.36,-3.22),.101,k===1?0xff5291:0x44e9ff)
   }
  }
 }
 const gates=[29,track.len/3,track.len*2/3,track.len]
 for(let s=Math.ceil(start/560)*560;s<stop;s+=560)if(s>0&&!gallery(s)&&gates.every(g=>Math.abs(g-s)>130)){
  let f=local(s)
  solid.rod(f(9.45,.21),f(9.45,8.6),.19,0x303246);solid.rod(f(9.45,7.2),f(-3,7.2),.22,0x25283d)
  panel(kind===0?3:kind===1?5:4,f(-4,6,-.29),f(9,6,-.29),f(9,8.5,-.29),f(-4,8.5,-.29))
 }
 gates.forEach((s,j)=>{
  if(s<start||s>=stop)return
  const f=local(s)
  for(let k of [-1,1]){
   for(let dx of [-.25,.25])solid.rod(f(k*9+dx,0),f(k*9+dx,8.63),.14,0x151627)
   solid.rod(f(k*8.76,0,-.18),f(k*8.76,8.5,-.18),.112,0xffd324)
   for(let n=0;n<8;n++)solid.rod(f(k*9-.33,n),f(k*9+.33,n+1),.10,0x171723)
  }
  solid.rod(f(-9,8.48),f(9,8.48),.17,0x101722)
  panel(j===0?0:j===3?2:1,f(-9.3,5.85,-.2),f(9.3,5.85,-.2),f(9.3,8.43,-.2),f(-9.3,8.43,-.2))
  solid.rod(f(-9,5.71),f(9,5.71),.094,0xffd82c)
 })
 const pavement=road.finish()
 ;[solid,tree,light,tower,sign].forEach(b=>b.finish())
 return {group,pavement,start}
}
