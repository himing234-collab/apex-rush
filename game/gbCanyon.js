import {route} from './gbRoute.js'

// The road and its kerbs belong to the race renderer. This set fits underneath
// both bridge lips. In particular the jump corridor contains no invisible span.
export function buildCanyon({T,scene,point,texture}){
 const {PI,sin,cos,min,max,abs,hypot,floor,pow}=Math
 const TAU=2*PI,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
 const C=(hex,k=1)=>new T.Color(hex).multiplyScalar(k)
 const lerp=(a,b,t)=>a+(b-a)*t
 let seed=173493
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const range=(a,b)=>lerp(a,b,rand()),signed=()=>2*rand()-1
 const P=(s,x=0,y=0)=>{const t=route(s);return V(t.x+x*cos(t.yaw),y,t.z+x*sin(t.yaw))}
 const root=new T.Group()
 root.name='Red Canyon / the divide'
 scene.add(root)
 const attach=(mesh,group=root)=>{group.add(mesh);return mesh}
 const chunks=new Map(),parts=[],Z=V(0,0,1),dummy=new T.Object3D()
 const dark=0x202332,black=0x15192a,mute=0x43495a,silver=0xa4afbf,iron=0x903a26,oxide=0xb34420
 const yellow=0xff930a,amber=0xff6513,ivory=0xffe4a2,green=0x4fffc9
 // One shared indexed sandstone skin. Shelves cast baked ambient shadows,
 // and the lateral planes collect raking orange light from the horizon.
 const strata=texture(512,512,(g,w,h)=>{
  g.fillStyle='#ebe5dc';g.fillRect(0,0,w,h)
  const id=g.getImageData(0,0,w,h),px=id.data
  const tone=[]
  for(let i=0;i<512;i++)tone.push(1-.09*rand()-.28*pow(rand(),14))
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(x+y*w)*4,dx=TAU*x/w,dy=TAU*y/h
   const j=floor(y+2.4*sin(5*dx+sin(2*dy))+.73*sin(dx*13+dy)+sin(dy*3+dx)*1.8)&511
   const seam=.65*sin(dx*7+sin(dy*2))+.19*sin(dx*20+dy*3)+.05*sin(dx*71+dy)
   const t=253*(tone[j]+rand()*.089+.07*seam-.053*pow(max(0,sin(dx*21+dy+seam)),5))
   px[i]=t;px[i+1]=t-.8;px[i+2]=t-.4
  }
  g.putImageData(id,0,0)
 })
 strata.anisotropy=2
 const sandstone=new T.MeshBasicMaterial({map:strata,vertexColors:true,side:T.DoubleSide})
 const flat=new T.MeshBasicMaterial({side:T.DoubleSide})
 const cube=new T.BoxGeometry(1,1,1)
 function bucket(s){
  const n=floor((s-1290)/110)
  if(!chunks.has(n))chunks.set(n,{s:1345+110*n,pos:[],uv:[],co:[],ii:[],matrices:[],colors:[]})
  return chunks.get(n)
 }
 function quad(b,A,B,D,E,color,u=0,v=0,u2=1,v2=1){
  const k=b.pos.length/3
  b.pos.push(A.x,A.y,A.z,B.x,B.y,B.z,D.x,D.y,D.z,E.x,E.y,E.z)
  b.uv.push(u,v,u2,v,u2,v2,u,v2)
  const {r,g,b:blue}=color
  for(let i=0;i<4;i++)b.co.push(r,g,blue)
  b.ii.push(k,k+1,k+2,k,k+2,k+3)
 }
 function save(s,c,bright=1){
  dummy.updateMatrix()
  const b=bucket(s)
  b.matrices.push(dummy.matrix.clone());b.colors.push(C(c,bright))
 }
 function box(s,x,y,w,h,d,c,bright=1,zRot=0,yRot=0){
  dummy.position.copy(point(s,x,y));dummy.rotation.set(0,-route(s).yaw+yRot,zRot,'YXZ')
  dummy.scale.set(w,h,d);save(s,c,bright)
 }
 const vec=V()
 function bar(s,A,B,w,c,bright=1,h=w){
  vec.subVectors(B,A);const len=vec.length()
  if(len<1e-4)return
  dummy.position.copy(A).lerp(B,.5)
  dummy.quaternion.setFromUnitVectors(Z,vec.normalize())
  dummy.scale.set(w,h,len+.02);save(s,c,bright)
 }
 const profile=[
  [0,1.24,0x482530],[.30,1.09,0x85351e],[.51,.99,0xb44a23],[.53,1,0x6c241b],
  [.54,1.009,0xcb6332],[.64,.94,0xb24a29],[.673,.91,0xe5702f],[.681,.921,0x81281c],
  [.706,.92,0xf57c38],[.777,.89,0xd15327],[.792,.9,0x6c281a],[.808,.893,0xe78843],
  [.818,.73,0xf79947],[.835,.723,0x8b4124],[.942,.69,0xc14f23],[.955,.704,0x6f2318],
  [.973,.736,0xc2602d],[.985,.709,0xf19648],[1,.58,0xffac52]
 ]
 function mesa(s,x,rx,rz,top,n=10,base=-72,rough=.15){
  const b=bucket(s),ctr=P(s,x),h=top-base,w=range(.79,1.24)
  const start=rand()*TAU,ang=rand()*PI,lean=.107*signed(),bump=rand()
  let last=[]
  const rays=Array.from({length:n},(_,i)=>{
   const a=start+TAU*(i+.21*signed())/n
   // Broad lobes run the full height, leaving readable vertical ribs.
   const amp=1+rough*(.55*sin(3*a)+.85*signed())
   return [cos(a)*amp,sin(a)*amp,rand(),rand()]
  })
  let v0=0
  for(let k=0;k<profile.length;k++){
   if(n<9&&![0,2,5,10,11,12,14,17,18].includes(k))continue
   const [v,r,color]=profile[k],slopeX=lean*rx*v
   const ring=rays.map(([u,z,f,g],i)=>{
    const dr=r*(1+.057*sin(f*13+v*9)+.021*signed())
    const dz=(u*sin(ang)+z*cos(ang))*dr
    const dx=(u*cos(ang)-z*sin(ang))*dr
    const y=base+h*(v+.048*sin(v*PI*2+bump*6.28)*sin(v*PI))+(f-.5)*min(2.43,.038*h)+.047*rx*dx+sin(z+bump+v)*.026*h
    return V(ctr.x+rx*dx+slopeX,y,ctr.z+rz*dz)
   })
   if(k>0)for(let i=0;i<n;i++){
    const j=(i+1)%n,A=last[i],B=last[j],D=ring[j],E=ring[i]
    const nx=B.z-A.z,nz=A.x-B.x,l=hypot(nx,nz)||1
    const sun=(nx*.81-nz*.59)/l,facet=.86+.29*rays[i][3]
    const ledge=(r-profile[k-1][1])<-.062?1.55:1
    const tint=C(color,w*facet*ledge*(.49+1.08*max(-.29,sun))*(.29+v*.71))
    tint.b+=.012+.009*(1-v);tint.g+=.003
    quad(b,A,B,D,E,tint,3*i/n,v0*h/33,3*(i+1)/n,v*h/33)
   }
   last=ring;v0=v
  }
  const cap=V(ctr.x+lean*rx,top+.18,ctr.z)
  for(let i=0;i<n;i++)quad(b,last[i],last[(i+1)%n],cap,cap,C(0xffb25b,w))
 }
 // Leave a broad break in the east wall so the jump reads against the sun.
 for(const side of [-1,1]){
  for(let i=0;i<17;i++){
   const s=1365+i*35+range(-11,11)
   if(side>0&&s>1680&&s<1915)continue
   mesa(s,side*range(84,127),range(19,35),range(18,34),range(8,81),7)
  }
  for(let i=0;i<32;i++){
   const s=1388+i*17+range(-4,4)
   const rx=range(6.1,15)
   mesa(s,(30+rx+rand()*17)*side,rx,range(7,14),range(-32,7),7)
  }
 }
 const spires=[
  [1374,-49,12,14,32],[1401,-65,17,17,56],[1422,57,17,14,33],
  [1444,47,12,11,51],[1489,-53,17,18,48],[1518,46,12,13,24],
  [1583,-49,13,17,63],[1622,37,11,10,32],[1624,41,6,7,44],
  [1664,-46,19,14,63],[1682,-38,10,9,30],[1701,43,14,13,36],
  [1718,-56,12,14,18],[1743,49,13,12,26],[1761,-44,12,13,48],
  [1784,-60,15,13,69],[1807,-44,8,9,26],[1842,69,16,16,22],
  [1874,-50,17,13,52],[1918,43,12,11,46],[1949,59,15,14,20]
 ]
 for(const [s,x,rx,rz,h] of spires){
  mesa(s,x,rx,rz,h,13)
  mesa(s+rz*.84,x+Math.sign(x)*rx*.19,rx*.46,rz*.61,h*.62,9)
  mesa(s-rz*.68,x+Math.sign(x)*rx*.61,rx*.38,rz*.48,h*.88,8)
 }
 // The natural arch is built as a connected radial vault. No flat card.
 function vault(s){
  const b=bucket(s)
  for(let d of [-1,1]){
   mesa(s+2,39*d,15,16,36,13)
   mesa(s-8,34*d,9,8,28,10)
  }
  const previous=[]
  for(let i=0;i<=24;i++){
   const a=PI*i/24,h=12+sin(a)*18,span=29*cos(a)
   const depth=8+2.1*sin(a*7)
   const row=[[0,-depth,0],[.14,-depth-1,0],[.32,-depth+.5,0],[.41,-depth-.25,0],[.79,-depth,0],[.89,-depth-.5,0],[1,-depth*.79,0],[1,depth,0],[0,depth,0],[0,-depth,0]].map(([t,d])=>P(s+d,span*(1+t*.15),h+t*(11+sin(a*6)*2)+sin(a*13)*.56))
   if(i)for(let j=1;j<row.length;j++){
    const col=[0,0x7b321e,0xcc5b29,0x83371e,0xcc5f2b,0xa94c20,0xee8c3c,0xffbc63,0xda7335,0x60241c][j]
    quad(b,previous[j-1],row[j-1],row[j],previous[j],C(col,.94+.23*sin(a*4)),(i-1)/8,j/7,i/8,(j+1)/7)
   }
   for(let j=0;j<row.length;j++)previous[j]=row[j]
  }
 }
 vault(1554)
 // A river of molten rock at the floor of the chasm. Both banks are irregular.
 for(let j=0;j<115;j++){
  const s=1340+j*6,b=bucket(s)
  function cross(s){
   const center=sin(s*.047)*12
   return [-180,-41,center-14,center-7,center+9,center+14,41,180].map((x,i)=>P(s,x,[-49,-58,-72,-74,-74,-69,-59,-49][i]+sin(s*.17+i)*.89))
  }
  const l=cross(s),r=cross(s+6)
  for(let k=0;k<7;k++)quad(b,l[k],l[k+1],r[k+1],r[k],C([0x472731,0x7c2a1c,0xff5212,0xffa019,0xff5b06,0x702c23,0x452534][k],k===3?1.57:.88),0,j*.17,1,(j+1)*.17)
 }
 // Steel understructure follows the actual ramp and the narrowing far deck.
 // The final girder stops before each lip so the chasm remains visually open.
 const half=s=>s>=1750&&s<=1820?8.34+(s-1750)/14:13.34
 for(const [start,end] of [[1348,1689.999],[1750,1952]]){
  const count=Math.ceil((end-start)/5.7)
  for(let j=0;j<count;j++){
   const a=lerp(start,end,j/count),b=lerp(start,end,(j+1)/count),s=(a+b)*.5
   const w=half(s)
   box(s,0,-1.25,w*2+.08,.51,.57,black)
   for(const d of [-1,1]){
    const anchor=(u,dx,h)=>point(u,d*(half(u)+dx),h)
    bar(s,anchor(a,-.28,-.57),anchor(b,-.28,-.57),.56,mute,1,.89)
    bar(s,anchor(a,-.06,-.95),anchor(b,-.06,-.95),.13,amber,1.4)
    bar(s,anchor(a,-2.12,-1.4),anchor(b,-2.12,-5.22),.38,iron)
    bar(s,anchor(a,-2.12,-5.22),anchor(b,-2.12,-5.22),.39,black)
    bar(s,anchor(a,-2.12,-1.4),anchor(a,-2.12,-5.22),.32,mute)
    bar(s,anchor(a,-2.12,-5.22),anchor(a,-.24,-1.25),.29,dark)
    if(j%6===1){
     box(s,d*(w-5.2),-38,2.82,74,3.95,mute)
     box(s,d*(w-5.2),-8,3.23,6.26,4.74,iron)
     box(s,d*(w-5.2),-11.5,3.34,.6,4.92,yellow)
     bar(s,point(s,d*(w-5.2),-14),point(s,-d*(w-5.2),-30),.68,black)
     bar(s,point(s,d*(w-5.2),-17),point(s,d*(w-.21),-2),1.11,silver,.76)
     for(let m=0;m<4;m++)box(s,d*(w-5.2),-20-m*14,3.04,1.04,4.12,iron)
    }
   }
   if(j%6===1)box(s,0,-4.1,w*2-1.7,2.63,5,dark)
  }
 }
 for(const [lip,dir] of [[1689.999,1],[1750,-1]]){
  const w=half(lip)
  box(lip,0,-.82,w*2,1.5,.35,mute)
  box(lip,0,-.27,w*2,.29,.39,dir>0?amber:green,2.8)
  box(lip,0,-3.1,w*2-1.26,.46,.54,dark)
  for(let j=-4;j<4;j++){
   bar(lip,point(lip,w*j/4,-1.27),point(lip,w*(j+1)/4,-3.1),.33,iron)
   bar(lip,point(lip,w*j/4,-3.1),point(lip,w*(j+1)/4,-1.27),.29,silver,.47)
  }
  for(let j=0;j<42;j++){
   const x=w*(2*j/41-1),len=range(.58,3.54)
   const a=point(lip,x,-range(.52,1.42)),b=V(a.x+.21*signed(),a.y-.92*rand(),a.z-dir*len*.57)
   bar(lip,a,b,.08,black)
   bar(lip,b,V(b.x+.37*signed(),b.y-range(.33,2.47),b.z-dir*len*.43),.112,j%4?oxide:yellow)
  }
 }
 // Directional countdown boards. The warm approach and turquoise exit use
 // different shapes as well as different colours for low-contrast displays.
 const sign=texture(1024,768,(g,w,h)=>{
  g.textAlign='center';g.textBaseline='middle'
  for(let j=0;j<3;j++){
   g.save();g.translate(0,j*256)
   g.fillStyle='#111521';g.fillRect(0,0,w,256)
   g.fillStyle='#ffb62b';g.fillRect(0,0,w,14);g.fillRect(0,242,w,14)
   g.font='italic 900 170px Inter,Arial';g.fillStyle='#fff8e7';g.fillText([150,100,50][j],485,137)
   g.font='italic 900 95px Inter,Arial';g.fillStyle='#ffbb2f';g.fillText('M',728,163)
   for(let d of [-1,1])for(let i=0;i<3;i++){
    const x=512+d*(309+i*61)
    g.beginPath();g.moveTo(x,128);g.lineTo(x+46*d,44);g.lineTo(x+88*d,44)
    g.lineTo(x+42*d,128);g.lineTo(x+88*d,212);g.lineTo(x+46*d,212);g.fill()
   }
   g.restore()
  }
 })
 const signMat=new T.MeshBasicMaterial({map:sign,side:T.DoubleSide})
 for(let i=0;i<3;i++){
  const s=1540+50*i
  const geo=new T.PlaneGeometry(8.16,2.04),uv=geo.attributes.uv
  for(let j=0;j<4;j++)uv.setY(j,(2-i+uv.getY(j)*.96+.02)/3)
  for(const d of [-1,1]){
   const x=d*20.2
   const plate=attach(new T.Mesh(geo,signMat))
   plate.position.copy(point(s-.09,x,5.25));plate.rotation.y=-route(s).yaw-d*.21
   box(s,x,.32,.42,7.57,.55,black)
   box(s,x,4.13,8.2,.17,.43,mute,1,0,-d*.21)
   box(s,x,6.38,8.2,.17,.43,mute,1,0,-d*.21)
   bar(s,point(s,d*12,-2),point(s,x,-2),.38,mute)
   bar(s,point(s,d*12,-3),point(s,x,3),.28,dark)
  }
 }
 for(const d of [-1,1]){
  for(const [s,col] of [[1689,amber],[1751,green],[1767,green]]){
   const x=16.9*d,hi=s===1767?6.5:9.4
   box(s,x,hi/2-2,1.08,hi+4,1.21,black)
   box(s,x,hi/2-1,.84,hi+1,1.38,oxide)
   for(let i=0;i<6;i++)box(s,x,hi*(.045+.161*i),1.09,.43,1.42,i%2?col:ivory,2.2)
   box(s,x,hi,.97,.9,1.41,col,4)
   for(let i=0;i<3;i++)for(let k of [-1,1]){
    box(s,x+d*(1.57+i*1.28),hi*.68+k*.95,.53,2.51,.3,col,2.8,-d*k*.61)
   }
   bar(s,point(s,6*d,-4),point(s,x,-3),.65,dark)
   bar(s,point(s,7*d,-4.2),point(s,x,3),.37,mute)
   // Galvanised guy wires stay behind the arrow boards and outside the tyre line.
   const guy=s===1689?-1:1
   for(let k=0;k<2;k++){
    const end=point(s+guy*(16+k*12),d*15.92,-.1)
    const start=point(s,x,hi-1.18-k*1.33)
    bar(s,start,end,.096,black)
    bar(s,start,start.clone().lerp(end,.11),.144,ivory,1.28)
    bar(s,end,end.clone().lerp(start,.09),.18,mute)
    bar(s,end,point(s+guy*(16+k*12),d*6.57,-1.63),.31,dark)
   }
  }
 }
 // Wind farm silhouettes on the eastern rim, with a single batched rotor draw.
 const turbines=[]
 for(const [s,x,y,r] of [[1438,-83,83,17],[1496,-119,93,22],[1566,92,74,21],[1606,125,98,23],[1632,81,72,15],[1820,114,56,18],[1876,140,78,23],[1907,89,61,14]]){
  const foot=P(s,x),hub=P(s,x,y)
  mesa(s,x,r*1.05,r*.84,y-2.27*r,8)
  bar(s,foot,hub,1.26,0xcabcb0)
  box(s,x,y,2.24,2.5,5,0xe1daaf)
  box(s,x,y+1.64,.5,.64,.5,0xff2b12,3)
  turbines.push({s,x,y,r,base:P(s,x,y).add(V(0,0,2.76)),theta:rand()*TAU})
 }
 const blades=attach(new T.InstancedMesh(cube,flat,turbines.length*9))
 blades.frustumCulled=false;blades.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const bladeParts=[[.283,.573,.079,0xe1daca],[.743,.386,.051,0xf1dbbd],[.962,.087,.039,0xd94e20]]
 for(let j=0;j<turbines.length*9;j++)blades.setColorAt(j,C(bladeParts[j%3][3]))
 function spin(t){
  let j=0
  for(const {r,base,theta} of turbines)for(let i=0;i<3;i++){
   const a=i*TAU/3+theta+.51*t
   for(const [v,l,w] of bladeParts){
    dummy.position.set(base.x-sin(a)*r*v,base.y+cos(a)*r*v,base.z)
    dummy.rotation.set(0,0,a);dummy.scale.set(r*w,r*l,.29);dummy.updateMatrix()
    blades.setMatrixAt(j++,dummy.matrix)
   }
  }
  blades.instanceMatrix.needsUpdate=true
 }
 for(const {s,pos,uv,co,ii,matrices,colors} of chunks.values()){
  const group=attach(new T.Group());parts.push({s,group})
  if(pos.length){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(co,3))
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   geo.setIndex(ii)
   attach(new T.Mesh(geo,sandstone),group)
  }
  if(matrices.length){
   const bits=new T.InstancedMesh(cube,flat,matrices.length)
   matrices.forEach((m,i)=>{bits.setMatrixAt(i,m);bits.setColorAt(i,colors[i])})
   attach(bits,group)
  }
 }
 chunks.clear()
 const count=530,loc=[],amount=[]
 for(let i=0;i<count;i++){
  const p=P(range(1420,1930),range(12.8,40)*(i%2?-1:1),range(-15,17))
  loc.push(p.x,p.y,p.z);amount.push(rand(),rand())
 }
 const embers=new T.BufferGeometry()
 embers.setAttribute('position',new T.Float32BufferAttribute(loc,3))
 embers.setAttribute('vSeed',new T.Float32BufferAttribute(amount,2))
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:{value:0}},
  vertexShader:`attribute vec2 vSeed;uniform float time;varying float glow;
  void main(){
   vec3 p=position+vec3(sin(vSeed.x+time*.61)*3.,sin(time*.7+vSeed.x*27.)*5.,cos(vSeed.y+time)*2.);
   vec4 m=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*m;
   gl_PointSize=clamp((39.+104.*vSeed.y)/max(1.,-m.z),1.,15.);
   glow=(1.-smoothstep(28.,122.,-m.z))*(.64+.28*sin(7.*time+vSeed.x*42.));
  }`,
  fragmentShader:`varying float glow;void main(){
   vec2 v=gl_PointCoord-.5;v.x*=1.7;
   gl_FragColor=vec4(2.3,.53,.042,glow*max(0.,1.-4.*dot(v,v)));}`
 })
 attach(new T.Points(embers,mat))
 root.visible=false
 return function updateCanyon(s,time){
  root.visible=s>1020&&s<2040
  if(!root.visible)return
  for(const part of parts)part.group.visible=part.s>s-167&&part.s<s+548
  spin(time);mat.uniforms.time.value=time
 }
}
