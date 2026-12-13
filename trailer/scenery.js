import * as T from 'three'
import {V,sin,cos,abs,mix,PI,landing,clamp,ss} from './route'
import {seeded} from '../game/race'
import {tex,canvas} from '../game/lighting'
const gl=(c,m=1)=>new T.Color(c).multiplyScalar(m)
class Bank{
 constructor(mat){this.mat=mat;this.pos=[];this.uv=[];this.c=[];this.idx=[]}
 q(a,b,c,d,col=0xffffff,u=0,v=0,x=1,y=1){
  const j=this.pos.length/3
  this.idx.push(j,j+1,j+2,j,j+2,j+3)
  const clr=new T.Color(col)
  for(let p of [a,b,c,d]){this.pos.push(...p);this.c.push(...clr)}
  this.uv.push(u,v,x,v,x,y,u,y)
 }
 bar(a,b,r,color){
  let n=b.clone().sub(a).normalize(),d=V(0,1,0)
  if(abs(n.y)>.95)d=V(0,0,1)
  d.cross(n).normalize().multiplyScalar(r)
  for(let j=0;j<2;j++){
   this.q(a.clone().sub(d),a.clone().add(d),b.clone().add(d),b.clone().sub(d),color);d.cross(n)
  }
 }
 box(f,x,y,z,w,h,d,c,k=0x19192d,t=0x756b83){
  const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,u=y+h/2,v=y-h/2
  for(let i of [a,b])this.q(f(i,u,l),f(i,u,r),f(i,v,r),f(i,v,l),k)
  for(let i of [l,r])this.q(f(a,v,i),f(b,v,i),f(b,u,i),f(a,u,i),c)
  for(let i of [v,u])this.q(f(a,i,l),f(b,i,l),f(b,i,r),f(a,i,r),i===u?t:k)
 }
 done(group){
  if(!this.idx.length)return
  const geo=new T.BufferGeometry()
  geo.setIndex(this.idx)
  for(let [n,a,d] of [['position',this.pos,3],['color',this.c,3],['uv',this.uv,2]])geo.setAttribute(n,new T.Float32BufferAttribute(a,d))
  const m=new T.Mesh(geo,this.mat);group.add(m);return m
 }
}
const mat=(map,p={})=>new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,map,...p})
export function art(){
 const rng=seeded(701)
 const woods=tex(canvas(1536,1024,(g,w,h)=>{
  for(let n=0;n<3;n++){
   g.save();g.translate(n*512+256,1024)
   g.fillStyle='#4e414e';g.beginPath();g.moveTo(-10,0);g.lineTo(0,-974);g.lineTo(13,0);g.fill()
   for(let j=0;j<136;j++){
    const r=.035+j*.0066,y=-997+r*912,L=(.7+rng()*.45)*r**.82*241*(j%2?1:-1)
    g.strokeStyle='#423646';g.lineWidth=5*r+1
    g.beginPath();g.moveTo(0,y);g.lineTo(L,y+44*r);g.stroke()
    const C=['#39384b','#4a485c','#8a8191','#5c5665','#b7a9ab'][rng()*5|0]
    for(let k=0;k<30;k++){
     const p=rng(),x=L*p,z=y+p*56*r
     g.fillStyle=k%7?C:'#292336'
     g.beginPath();g.moveTo(x,z-14*r);g.lineTo(x+14*r,z+7*r);g.lineTo(x+25*r*(rng()-.52),z+75*r*rng()+9);g.lineTo(x-16*r,z+8*r);g.fill()
     for(let h=0;h<8;h++)g.fillRect(x+(rng()-.5)*48*r,z+rng()*42*r,2,6*r+1)
    }
   }
   g.restore()
  }
 }))
 const mineral=tex(canvas(1024,1024,g=>{
  const random=seeded(8333)
  g.fillStyle='#747aa9';g.fillRect(0,0,1024,1024)
  for(let i=0;i<12500;i++){
   const x=random()*1024,y=random()*1024,s=random()**4*85+3
   g.fillStyle=['#2a33526e','#1c173531','#cfa8ba56','#8b96c499','#3d3c67a8'][random()*5|0]
   g.beginPath();g.moveTo(x,y);g.lineTo(x+s*.62,y-s*.31);g.lineTo(x+s*.47,y+s*random());g.lineTo(x-s*random()*.36,y+s*1.68);g.fill()
  }
 }))
 mineral.wrapS=mineral.wrapT=T.RepeatWrapping
 const ads=tex(canvas(1024,1024,(g,w,h)=>{
  for(let [i,s,b,c] of [[0,'', '#271e32','#ffae26'],[1,'APEX  //  RUSH','#101022','#fff9da'],[2,'SOL  PASS   ↗','#0d4846','#bbefea'],[3,'', '#141019','#f9b014']]){
   g.save();g.translate(0,i*256);g.fillStyle=b;g.fillRect(0,0,1024,256);g.strokeStyle=c;g.fillStyle=c
   if(i===0||i===3){
    for(let j=-1;j<6;j++){g.beginPath();for(let [x,y] of [[-32,0],[80,0],[206,128],[80,256],[-32,256],[94,128]])g.lineTo(j*225+x,y);g.fill()}
   }else{
    g.lineWidth=6;g.strokeRect(7,7,1010,242);g.font='italic 950 150px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(s,512,144,925)
   }
   g.restore()
  }
 }))
 const lit=tex(canvas(128,128,g=>{const d=g.createRadialGradient(64,64,0,64,64,64);for(let i=0;i<=32;i++)d.addColorStop(i/32,'rgba(255,255,255,'+(.54*Math.exp(-.16*i)+.43*Math.exp(-i*.59))+')');g.fillStyle=d;g.fillRect(0,0,128,128)}))
 const glow=mat(lit,{transparent:true,depthWrite:false,blending:T.AdditiveBlending});glow.forceSinglePass=true
 return {mineral:mat(mineral),ads:mat(ads),glow,tree:mat(woods,{alphaTest:.514}),solid:mat(null),lit}
}
export function land(R,A,asphalt){
 const G=new T.Group(),id=R.id
 const CLIFF=new Bank(A.mineral),P=new Bank(asphalt),S=new Bank(A.solid),L=new Bank(A.glow),F=new Bank(A.tree),B=new Bank(A.ads)
 const rng=seeded(131+id)
 const start=[-304,-104,-272,-120][id],finish=[132,420,400,206][id]
 const at=R.at
 const frame=(s,x=0)=>{
  const p=at(s,x),h=R.angle(s)
  return (u,y,t=0)=>V(p.x+cos(h)*u+sin(h)*t,p.y+y,p.z+sin(h)*u-cos(h)*t)
 }
 const sign=(f,n,x,y,z,w,h,c=0xffffff)=>{
 if(n==1||n==2){
   let p=z+.097
   S.box((xx,yy,zz)=>f(x+xx,y+yy,p+zz),0,0,0,w,h,.131,0x23273e)
   for(let yy of [-.32,.32])S.bar(f(x-w*.5,y+h*yy,p+.114),f(x+w*.5,y+h*yy,p+.114),.071,0x644b65)
 }
 B.q(f(x-w/2,y-h/2,z),f(x+w/2,y-h/2,z),f(x+w/2,y+h/2,z),f(x-w/2,y+h/2,z),c,.002,.751-n*.25,.998,.999-n*.25)}
 const light=(f,x,y,z,w,h,c)=>L.q(f(x-w,y-h,z),f(x+w,y-h,z),f(x+w,y+h,z),f(x-w,y+h,z),c)
 const tree=(s,x,y,h,col)=>{
  const f=frame(s,x),u=.28*h,n=(rng()*3|0)/3
  for(let j=0;j<2;j++){
   const a=rng()*1.1+j*1.53,p=u*cos(a),q=u*sin(a)
   F.q(f(-p,y,-q),f(p,y,q),f(p,y+h,q),f(-p,y+h,-q),col,n+.002,0,n+.33,1)
  }
 }
 const strip=(s,e,x,y,u,v,c)=>S.q(at(s,x,y),at(e,x,y),at(e,u,v),at(s,u,v),c)
 for(let s=start;s<finish;s++){
  if(id===2&&s>=0&&s<116)continue
  const e=s+1,tube=id===0&&s<0,flume=id===1&&s>=123&&s<322
  let f=frame(s)
  const w=flume?4.67:5.66
  P.q(at(s,-w),at(s,5.66),at(e,5.66),at(e,-w),0xffffff,-w,s,5.66,e)
  if(flume){
   strip(s,e,-4.67,0,-4.75,-.105,0x524968)
   strip(s,e,-4.75,-.105,-5.44,-.105,0x0f162c)
   P.q(at(s,-5.4,-.093),at(s,-4.75,-.093),at(e,-4.75,-.093),at(e,-5.4,-.093),0xffffff,-5.4,s,-4.75,e)
   for(let j=0;j<6;j++)strip(s,e,-4.75-j*.108,-.091,-4.772-j*.108,-.091,j%2?0x182a48:0x304472)
   strip(s,e,-4.67,.002,-4.61,.002,0xfcca54)
   strip(s,e,-5.54,.016,-5.59,.016,0xe6c898)
   strip(s,e,-5.44,-.105,-5.51,.013,0x575271)
   strip(s,e,-5.51,.014,-5.69,.014,s%2?0x5c576e:0x37385a)
   for(let j=0;j<4;j++){
    const a=-4.83-rng()*.49,z=s+rng()*.39
    strip(z,z+.15+rng()*.38,a,-.087,a-.017,-.087,gl(0x7eb8fb,.35+rng()*.7))
   }
   if(s%3===0){
    for(let j=0;j<14;j++){
     const z=s+j*.052
     S.bar(at(z,-4.71,-.083),at(z,-5.41,-.083),.012,0x667c91)
    }
   }
   for(let j=0;j<2;j++){
    const x=-5.29+j*.058
    strip(s,e,x,-.075,x-.024,-.075,j?0x415d83:0x151e32)
   }
  }
  for(let k of [-1,1]){
   const wider=flume&&k===-1?1.3:0
   let rib=(x,y,z,v,c)=>strip(s,e,(x+wider)*k,y,(z+wider)*k,v,c)
   if(wider)strip(s,e,-5.65,0,-7.04,0,0x191831)
   rib(5.65,0,6.48,.04,0x3c3c58);rib(5.65,0,5.67,.19,0x878598);rib(5.67,.19,6.34,.19,0x6e6578)
   if(tube){
    let col=k>0?0x00d6ff:0xff165d,neo=gl(col,2.4)
    rib(6.34,.15,6.34,4.2,s%6?0x282542:0x332953)
    rib(6.34,4.2,4.05,6.03,0x1f2039);rib(4.05,6.03,0,6.03,0x0a0e1d)
    rib(6.31,.54,6.31,.64,neo);rib(6.28,3.4,6.28,3.52,neo);rib(2.65,5.98,2.76,5.98,gl(0xc5e0ff,2))
    if(s%5===0){
     const c=s%20===0?gl(0xffedca,3.4):neo
     for(let [a,b,x,y] of [[6.2,.18,6.2,4.11],[6.2,4.11,4.06,5.84],[4.06,5.84,.1,5.84]]){
      S.bar(f(a*k,b),f(x*k,y),.14,0x101125)
      S.bar(f(a*k,b,-.15),f(x*k,y,-.15),.064,c)
     }
     light(f,5.93*k,4.21,-.23,2,2,c)
    }
    continue
   }
   const isEdge=id===2
   const rock=(id===1&&k===1&&s>100||id===1&&k<0&&s<=100||id===3&&k===1)
   const h=R.angle(s+1)-R.angle(s)
   let side=isEdge?0x38425f:0x626d95
   if(s%3===0){
    S.box(f,k*(6+wider),.55,0,.135,.89,.15,0x81778a,0x3f455c)
    S.box(f,k*(5.85+wider),.923,0,.128,.134,.089,gl(k>0?0xff5441:0xffbd46,2.5))
   }
   rib(5.92,.54,5.82,.64,0x2f3245);rib(5.82,.64,5.88,.76,side);rib(5.88,.76,5.81,.84,0x43496d);rib(5.81,.84,5.94,.931,0xb0a4b3)
   if(s%6===0&&k*h<-.009){
    const signface=frame(s,6.2*k)
    S.bar(signface(0,.9),signface(0,2.26),.05,0x28253b)
    B.q(signface(-.24*k,1.22,-1.02),signface(.24*k,1.22,1.02),signface(.24*k,2.05,1.02),signface(-.24*k,2.05,-1.02),gl(0xffffff,1.38),.004,.751,.996,.999)
   }
   if(s%24===0&&(!isEdge||s<-12||s>128)){
    const b=frame(s,(6.37+wider)*k)
    S.bar(b(0,0),b(0,7.61),.077,0x192037);S.bar(b(0,7.55),b(-1.24*k,8.04),.058,0x1c263e)
    S.box(b,-1.73*k,8.06,0,1.24,.146,.36,0x272638)
    let c=gl(k===1?0xa6daff:0xffb376,4)
    S.box(b,-1.76*k,7.97,0,1.06,.082,.33,c,c,c)
    light(b,-1.73*k,7.9,-.25,2.19,2.1,c)
    light(b,-1.73*k,7.9,-.25,5,.094,c)
   }
   if(isEdge){
    rib(6.32,.2,6.32,-2,0x29314e)
    rib(6.34,-1.35,6.34,-1.11,0xff8c35)
    rib(6.34,-1.09,6.34,-.99,gl(0xff975f,2))
    rib(6.36,-2,0,-2,0x121726)
    if(s%18===0){
     S.box(f,k*4.7,-45,0,2.6,87,3.95,0x232c4c,0x161831)
     S.bar(f(k*5,-10),f(k*5,-1,7),.59,0x273152)
     S.bar(f(k*5,-10),f(k*5,-1,-7),.59,0x273152)
    }
    continue
   }
   if(rock){
    rib(6.32,-.24,7.53,.12,0x141629)
    for(let i=0;i<5;i++){
     const profile=(x,j)=>at(x,k*(7.2+j*.61+sin(.31*x+j*.5)*.42),j*1.35+.24*sin(.41*x+j))
     S.q(profile(s,i),profile(e,i),profile(e,i+1),profile(s,i+1),[0x252743,0x262541,0x2a2942,0x1c1f31,0x1d2330][rng()*5|0])
    }
    rib(9.4,5.6,16,8,0x1a1b2d)
   }else{
    rib(6.32,.08,8,-1.22,0x17192a);rib(8,-1.22,16,-11,0x17192a)
   }
   if(s%2===0&&(rock||rng()>.39)){
    tree(s,k*(8+rng()*3),rock?2.7:-6,rock?10+15*rng():6+8*rng(),[0x504a70,0x473c66,0x574770,0x6f6278][rng()*4|0])
    tree(s+.6,k*(13+rng()*3.5),rock?4:-10,rock?17+13*rng():10+8*rng(),0x665680)
   }
   if(s%2===0){
    tree(s,k*(6.64+wider+rng()),-.7,.71+2.05*rng(),rng()>.7?0xab6a73:0x52627d)
   }
  }
 }
 if(id===2){
  for(let s of [0,116]){
   const f=frame(s)
   S.box(f,0,-1.29,0,12.66,2.22,.26,0x272445)
   sign(f,3,0,-.66,s===0?.16:-.16,12,.71)
   for(let k of [-1,1]){
    S.box(f,k*5.99,1.52,0,.37,3.23,.42,0x40263a)
    for(let y of [.81,1.51,2.21,2.94]){
     S.box(f,k*5.99,y,0,.388,.29,.43,gl(0xff4322,4),gl(0xff4322,4))
     light(f,k*5.99,y,-.33,1.44,1.41,0xff3c1e)
    }
   }
  }
  for(let s of [-124,-68,-26,147,212,276]){
   const f=frame(s)
   for(let k of [-1,1]){
    for(let x of [6.49,7.4])S.box(f,k*x,6,0,.37,16.5,1.65,0x393957)
    for(let y=0;y<14;y+=2)S.bar(f(k*6.48,y),f(k*7.4,y+1.9),.15,0xeb793d)
    S.bar(f(k*6.22,.39),f(k*6.22,12),.052,gl(0xff713e,3))
   }
   S.box(f,0,12.4,0,14,.58,1.42,0x312a4c)
   S.bar(f(-7,12,-.75),f(7,12,-.75),.077,gl(0xffcc8a,2.8))
   if(s===-68||s===212)sign(f,1,0,10.89,-.75,10.52,2.76)
  }
  // Basalt escarpments. The shelves retreat below the rocky lip.
  for(let side of [-1,1]){
   const s=side===1?118:-4
   function lip(j,k){
    const x=j*1.7,y=-4.9-abs(x)*.131+sin(x*.19)*2+sin(x*.48)*.74-3.1*k
    const z=side*(13-2.1*sin(x*.22)-2*cos(x*.75)-.43*k+1.3*cos(k*.79+x*.24)+.45*sin(x*34-k*9))
    return at(s+z,x+sin(k+j*29.18)*.47,y)
   }
   for(let j=-87;j<87;j++){
    for(let k=0;k<30;k++){
     const a=lip(j,k),b=lip(j+1,k),c=lip(j+1,k+1),d=lip(j,k+1)
     const shade=clamp(.61+.18*(a.z-b.z)*side+.23*rng()-.016*k,.09,1.23)
     CLIFF.q(a,b,c,d,gl(0x8983b9,shade),j*.088,-k*.17,j*.088+.088,-k*.17-.17)
     if(k<9&&rng()>.84)tree(s+(7-.27*k)*side,j*1.7,d.y-3.3,3.1+rng()*4,0x4e496e)
    }
    const a=lip(j,0),b=lip(j+1,0)
    S.q(a,b,b.clone().add(V(0,-3,-58*side)),a.clone().add(V(0,-3,-58*side)),0x1c1b34)
    if(abs(j)>5){
     tree(s+side*21,j*1.7,a.y-2.8,7+rng()*15,0x423859)
     tree(s+side*24,j*1.7,a.y-2,4+rng()*11,0x5d566f)
    }
   }
   // Concrete beam, lip warning slashes and broken underside reinforcement
   const f=frame(side===1?116:0)
   S.box(f,0,-1.57,0,12.69,1.12,.82,0x20243b)
   for(let j=-10;j<10;j++){
    S.bar(f(j*.59,-1.16,0),f(j*.59+rng()*.13,-1.21-rng()*.31,-side*(.31+rng()*.68)),.046,0x342336)
   }
  }
 }
 for(let s of id===1?[132,341]:id===3?[95]:[]){
  const f=frame(s)
  S.bar(f(6.3,.06),f(6.3,7.9),.114,0x14172c);S.bar(f(6.3,7),f(-2.41,7),.104,0x151731)
  S.box(f,1.58,6.98,-.13,8.02,2.12,.24,0x273048,0x121d2f)
  for(let y of [6.26,7.69])S.box(f,1.58,y,.046,8,.058,.14,0x69708b)
  sign(f,2,1.58,6.98,-.29,7.98,2.06)
 }
 const pavement=P.done(G);for(let b of [S,F,L,B,CLIFF])b.done(G)
 return {G,pavement}
}
