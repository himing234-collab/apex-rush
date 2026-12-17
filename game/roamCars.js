import * as T from 'three'

// Each design has its own longitudinal section. Units are metres, forward = -Z.
// Stations: nose, front axle, waist, rear axle, tail. Cabin: screen foot,
// A-pillar top, roof end, window foot, crown height, glazed half-width.
//                    half length / axle / tyre radius / sill / flare / crown
const designs = [
  {tag:'K9', title:'NIGHTBLADE', paint:0x8b36ff, trim:0x1afffa, accent:0xff238b,
   shape:[2.29,1.39,.36,.145,.105,.080], width:[.955,1.065,.93,1.108,1.024], deck:[.605,.75,.825,.91,.945],
   cabin:[-1.06,-.31,.44,1.47,1.258,.638]},
  {tag:'S1', title:'FALCON', paint:0xf2f8ff, trim:0x00d9ff, accent:0x006aff,
   shape:[2.395,1.452,.374,.13,.112,.129], width:[.884,1.101,.902,1.129,.972],deck:[.475,.613,.753,.743,.829],
   cabin:[-1.39,-.52,.19,1.27,1.098,.47]},
  {tag:'D6',title:'SCORPION',paint:0xffaf17, trim:0xffd870, accent:0xff4916,
   shape:[2.322,1.49,.499,.415,.109,.069],width:[.981,1.075,.964,1.084,.995],deck:[1.059,1.195,1.201,1.178,1.109],
   cabin:[-1.065,-.598,.287,.503,1.823,.749]},
  {tag:'P4',title:'POLAR',paint:0x06ecd6, trim:0xf0ff3d, accent:0x0081fe,
   shape:[2.074,1.29,.394,.238,.086,.072],width:[.933,1.016,.894,1.019,.944],deck:[.809,.921,.929,.951,.964],
   cabin:[-1.102,-.488,.865,1.701,1.46,.658]},
  {tag:'V8',title:'CALDERA',paint:0xff4710,trim:0xffae0d,accent:0xff2716,
   shape:[2.308,1.396,.376,.134,.1,.125],width:[.922,1.104,.92,1.144,1.071],deck:[.54,.712,.814,.893,.942],
   cabin:[-1.25,-.421,.25,1.604,1.167,.569]},
  {tag:'R2',title:'RATTLER',paint:0xed2021,trim:0xffdb89,accent:0xff9f22,
   shape:[2.391,1.389,.397,.213,.067,.05],width:[.96,1.012,.969,1.05,.985],deck:[.779,.896,.9,.919,.952],
   cabin:[-.885,-.205,.58,1.619,1.304,.668]},
  {tag:'X5',title:'ANACONDA',paint:0xb3ef12,trim:0xff8517,accent:0xffbc07,
   shape:[2.206,1.388,.47,.389,.093,.051],width:[.938,1.005,.936,1.006,.923],deck:[1.063,1.138,1.137,1.117,1.154],
   cabin:[-1.067,-.733,1.457,1.907,1.847,.741]},
  {tag:'L7',title:'QUICKSILVER',paint:0xcbd6ed,trim:0xcf65ff,accent:0x6e24eb,
   shape:[2.473,1.472,.365,.128,.08,.088],width:[.901,1.069,.891,1.071,.857],deck:[.476,.645,.758,.783,.76],
   cabin:[-1.343,-.458,.229,1.881,1.145,.511]},
  {tag:'H3',title:'SNOWCAT',paint:0xf8f5ef,trim:0xff4523,accent:0xe00d1e,
   shape:[2.357,1.434,.452,.341,.098,.072],width:[.961,1.048,.932,1.048,.961],deck:[.988,1.092,1.079,1.126,1.095],
   cabin:[-1.117,-.598,.935,1.819,1.714,.726]}
]

const {abs,cos,sin,sqrt,PI,max,min}=Math, TAU=PI*2
const sides=[-1,1], sat=x=>max(0,min(x,1)), lerp=(a,b,t)=>a+(b-a)*t
const ease=x=>sat(x)**2*(3-2*sat(x))
const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
const vec=arr=>new T.Vector3(...arr)
const ink=0x080b13, carbon=0x212333, nickel=0xc8d4e1, rubber=0x17171c, glass=0x041526, frost=0xe6ffff

// Interpolate section data with a flat tangent at crests, retaining the
// shoulder highlight without overshooting at the wheel arch.
function profile(X,Y){
 const slope=i=>(Y[i+1]-Y[i])/(X[i+1]-X[i])
 const t=X.map((_,i)=>{
  if(i===0||i===X.length-1)return slope(i?i-1:0)
  const a=slope(i-1),b=slope(i)
  return a*b<=0?0:2*a*b/(a+b)
 })
 return z=>{
  let i=0
  while(i<X.length-2&&z>X[i+1]) i++
  const d=X[i+1]-X[i],u=sat((z-X[i])/d)
  return lerp(Y[i],Y[i+1],ease(u))+d*u*(1-u)*(t[i]*(1-u)-t[i+1]*u)
 }
}

// Batch all surface patches by finish. Wheels share one rotating geometry,
// independent of the spring-mounted chassis and steering knuckles.
function tooling(){
 const groups=new Map(),color=new T.Color()
 function add(mat,c,g){
  if(!groups.has(mat))groups.set(mat,{v:[],n:[],i:[],c:[],uv:[]})
  const b=groups.get(mat),base=b.v.length/3
  if(!g.attributes.normal) g.computeVertexNormals()
  const {position:p,normal:n,uv}=g.attributes
  color.set(c)
  for(let i=0;i<p.count;i++){
   b.v.push(p.getX(i),p.getY(i),p.getZ(i))
   b.n.push(n.getX(i),n.getY(i),n.getZ(i))
   b.c.push(color.r,color.g,color.b)
   if(mat.map)b.uv.push(uv?.getX(i)||0,uv?.getY(i)||0)
  }
  if(g.index)for(const j of g.index.array)b.i.push(base+j)
  else for(let j=0;j<p.count;j++)b.i.push(base+j)
  g.dispose()
 }
 function pack(parent){
  for(const [mat,b] of groups){
   const g=new T.BufferGeometry()
   for(const [name,v] of [['position',b.v],['normal',b.n],['color',b.c],['uv',b.uv]])
    if(v.length) g.setAttribute(name,new T.Float32BufferAttribute(v,name==='uv'?2:3))
   g.setIndex(b.i)
   const m=new T.Mesh(g,mat)
   m.castShadow=!!mat.isMeshStandardMaterial
   parent.add(m)
  }
  groups.clear()
 }
 function sheet(mat,c,U,V,fn){
  const v=[],tri=[],uv=[]
  for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
   v.push(...fn(i/U,j/V))
   if(mat.map)uv.push(i/U,j/V)
   if(!i||!j)continue
   const k=j*(U+1)+i
   tri.push(k-U-2,k-U-1,k,k,k-1,k-U-2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  if(mat.map)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(tri);add(mat,c,g)
 }
 function box(m,c,x,y,z,w,h,l,a=0,b=0,d=0){
  add(m,c,new T.BoxGeometry(w,h,l).rotateX(a).rotateY(b).rotateZ(d).translate(x,y,z))
 }
 function drum(m,c,x,y,z,r,len,axis='z',n=20){
  const g=new T.CylinderGeometry(r,r,len,n)
  if(axis==='z')g.rotateX(PI/2)
  if(axis==='x')g.rotateZ(PI/2)
  add(m,c,g.translate(x,y,z))
 }
 function ring(m,c,x,y,z,r,t,axis='z',n=24){
  const g=new T.TorusGeometry(r,t,5,n)
  if(axis==='x')g.rotateY(PI/2)
  if(axis==='y')g.rotateX(PI/2)
  add(m,c,g.translate(x,y,z))
 }
 function bar(m,c,p,q,r=.012,n=6){
  const dir=vec(q).sub(vec(p)),g=new T.CylinderGeometry(r,r,dir.length(),n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()))
  add(m,c,g.translate(...vec(p).lerp(vec(q),.5).toArray()))
 }
 function tube(m,c,points,r=.006,n=points.length){
  const curve=new T.CatmullRomCurve3(points.map(vec))
  add(m,c,new T.TubeGeometry(curve,n,r,5,false))
 }
 function blade(m,c,x,w,poly){
  const outline=new T.Shape(poly.map(([y,z])=>new T.Vector2(-z,y)))
  const g=new T.ExtrudeGeometry(outline,{depth:w,bevelSegments:1,bevelSize:.003,bevelThickness:.003})
  add(m,c,g.rotateY(PI/2).translate(x-w/2,0,0))
 }
 return {add,pack,sheet,box,drum,ring,bar,tube,blade}
}

export function makeRoamCar(id=0){
 const {tag,title,paint,trim,accent,shape,width,deck,cabin}=designs[id]
 const [L,A,R,B,F,H]=shape,[a,b,c,d,Y,W]=cabin
 const race=id===0||id===4, pod=id===1||id===7, truck=id===2||id===6||id===8
 const rally=id===3, classic=id===5, rough=truck||rally, electric=pod||id===0
 const root=new T.Group(),body=new T.Group()
 root.name='APEX '+title+' '+tag
 root.add(body)
 const {add,pack,sheet,box,drum,ring,bar,tube,blade}=tooling()
 const base={vertexColors:true,side:T.DoubleSide}
 const coat=new T.MeshPhysicalMaterial({...base,metalness:id===7?.65:.31,roughness:truck?.264:.17,clearcoat:.95,clearcoatRoughness:.084})
 const lens=new T.MeshStandardMaterial({...base,roughness:.109,metalness:.51,envMapIntensity:1.08})
 const matte=new T.MeshStandardMaterial({...base,roughness:.5,metalness:.16})
 const alloy=new T.MeshStandardMaterial({...base,roughness:.255,metalness:.68})
 const light=new T.MeshBasicMaterial({...base,toneMapped:false}), brake=light.clone()
 const Z=[-L,-A,0,A,L],w=profile(Z,width),h=profile(Z,deck)
 const gap=truck?.087:.052,arch=R+gap
 const wheelDist=z=>abs(abs(z)-A)
 const cut=z=>{
  const r=wheelDist(z)
  return r<=arch?R+sqrt(max(0,arch*arch-r*r)):lerp(R,B,ease((r-arch)/.075))
 }
 const xtra=z=>ease(1-wheelDist(z)/(.8+F))
 const corner=(x,z)=>z-Math.sign(z)*(truck?.066:classic?.052:pod?.236:.141)*(x/w(z))**4*ease((abs(z)-A-.175)/(L-A-.175))
 const curveHeight=z=>max(h(z)+H*xtra(z),cut(z)+.097)
 function top(u,z){
  const q=abs(u),x=w(z)*u
  const crown=lerp(h(z),curveHeight(z),ease((q-(pod?.38:.51))/.32))
  return [x,crown-.021*q*q-.052*q**18,corner(x,z)]
 }
 function side(s,v,z,offset=0){
  const y=lerp(top(1,z)[1],cut(z),v)
  const scoop=(pod?.123:race?.082:.041)*sin(v*PI)**2*(1-xtra(z))
  return [s*(w(z)+offset-scoop+.019*sin(v*PI)),y,corner(w(z),z)]
 }
 // Skin, armoured floor and carved doors.
 sheet(coat,paint,44,64,(u,v)=>top(2*u-1,L*(2*v-1)))
 box(matte,ink,0,B+.047,0,1.54,.16,2*L-.246)
 const endTrim=truck?.14:.078
 for(const s of sides){
  sheet(coat,paint,8,188,(u,v)=>side(s,u,L*(2*v-1)))
  for(const sign of sides){
   const z0=sign*A
   function archPoint(t,v){
    const angle=PI*(t-.5),r=arch+v*.07,z=z0+sin(angle)*r
    return [s*(w(z)+.012+F*(1-.46*v)+.016*sin(PI*v)),R+cos(angle)*r,z]
   }
   sheet(rough?matte:coat,rough?carbon:paint,36,4,archPoint)
   for(const v of [0,1])sheet(matte,v?carbon:ink,36,1,(u,t)=>{
    const [x,y,z]=archPoint(u,v)
    return [x-s*(v?F+.032:.42)*t,y,z]
   })
   for(const t of [0,1])sheet(rough?matte:coat,rough?carbon:paint,4,3,(u,v)=>{
    const [x,y,z]=archPoint(t,u)
    return [x-s*F*v*.43,lerp(y,B,v),z+(2*t-1)*.092*v]
   })
   box(matte,ink,s*.651,R,z0,.043,R*1.54,arch*2.035)
   if(truck||id===0||classic)for(let k=0;k<=8;k++){
    const [x,y,z]=archPoint(k/8,.43)
    drum(alloy,nickel,x,y,z,.009,.018,'x',8)
   }
   if(electric)tube(light,trim,seq(23,t=>archPoint(t,.09)),.007)
   for(const z of [sign*(A-arch-.189),sign*(A-arch-.115)]){
    if(rough||classic)continue
    tube(matte,ink,seq(7,v=>side(s,.18+v*.43,z+v*.049,.006)),.016)
   }
  }
  // Lower sill / boarding step, door shuts and mirror.
  const middle=A-arch
  if(id===8||id===2||id===6||rally){
   const stripe=id===8?accent:id===2?carbon:id===6?ink:0x305dd9
   const segment=(offset,depth,col)=>{
    sheet(coat,col,16,2,(u,v)=>{
     const z=lerp(.246,middle-.058,u)+v*.034
     return side(s,.767-u*.486-offset-v*depth,z,.007)
    })
   }
   segment(0,.146,stripe)
   segment(.184,.039,trim)
  }
  box(matte,ink,s*(w(0)+.018),B+.024,0,.162,.088,2*middle-.04)
  box(rough?alloy:coat,rough?0x515760:paint,s*(w(0)+.04),B+.072,0,.117,.065,2*middle-.127)
  bar(electric?light:coat,trim,[s*(w(0)+.102),B+.07,-middle+.067],[s*(w(0)+.119),B+.07,middle-.067],.014)
  for(const z of [-middle+.19,min(c+.14,middle-.137)]){
   tube(matte,ink,seq(10,v=>side(s,v,z-v*.042,.004)),.0046)
  }
  tube(matte,carbon,seq(15,v=>side(s,0,lerp(-middle+.18,middle-.109,v),.003)),.0046)
  const gripZ=min(c-.029,middle-.29)
  box(matte,ink,...side(s,.141,gripZ,.006),.036,.039,.166)
  box(alloy,nickel,...side(s,.14,gripZ,.028),.01,.017,.127)
  const xm=w(a)+.095,ym=h(a)+.125
  bar(matte,carbon,[s*.76,h(a)-.025,a+.271],[s*xm,ym,a+.216],.037)
  add(coat,id===8?accent:paint,new T.SphereGeometry(1,12,7).scale(.144,.068,.109).translate(s*xm,ym,a+.216))
  add(lens,0x556f8f,new T.SphereGeometry(1,12,7).scale(.114,.052,.048).translate(s*xm,ym,a+.286))
  if(id!==6&&id!==8&&id!==2){
   for(let i=0;i<4;i++){
    const z=-A-.111+i*.071
    tube(matte,ink,seq(7,t=>top(s*(.31+.283*t),z+.047*t)),.018)
   }
   tube(matte,carbon,seq(15,t=>top(s*.653,lerp(-L+.036,a,t))),.004)
  }
 }
 // Front and rear closeouts follow the same plan-view taper as the deck.
 for(const s of sides){
  sheet(coat,paint,48,2,(u,v)=>{
   const [x,y,z]=top(2*u-1,s*L)
   return [x,lerp(B,y,v),z]
  })
  sheet(matte,carbon,48,1,(u,v)=>{
   const x=(u*2-1)*w(s*L)
   return [x,B-endTrim*.52+endTrim*v,corner(x,s*L)+s*.02]
  })
  // Cap the exposed wheel-well and bumper undersides.
  sheet(matte,ink,36,2,(u,v)=>{
   const x=(u*2-1)*w(s*L)
   return [x,B-endTrim*.52,corner(x,s*L)+s*(.02-v*.364)]
  })
 }
 // The roof is a second spline with a vehicle-specific windscreen rake.
 const roofZ=[a,b,(b+c)/2,c,d]
 const roofH=profile(roofZ,[h(a)-.019,Y-.041,Y,Y-.037,h(d)-.023])
 const roofW=profile(roofZ,[w(a)*.831,W,W*.986,W+.027,w(d)*.816])
 function roof(u,z){
  return [u*roofW(z),roofH(z)-.04*u*u-.016*abs(u)**10,z-.061*u*u*cos((z-a)/(d-a)*PI)]
 }
 function windowPoint(s,v,z){
  const [x,y,z0]=roof(s,z)
  const p=top(s*.866,z)
  return [lerp(x,p[0],v)+s*.011*sin(PI*v),lerp(y,p[1]-.006,v),lerp(z0,p[2],v)]
 }
 const roofDark=pod||id===4||id===8
 for(const [z0,z1,glazed] of [[a,b,true],[b,c,roofDark],[c,d,true]]){
  sheet(glazed?lens:coat,glazed?glass:(id===2?carbon:paint),22,14,(u,v)=>roof(2*u-1,lerp(z0,z1,v)))
 }
 for(const s of sides){
  const post=b+(c-b)*(truck?.55:.83)
  const belt=pod?[[a,d,true]]:[[a,a+.101,false],[a+.101,post,true],[post,post+.066,false],[post+.066,c+.075,true],[c+.075,d,false]]
  for(const [z0,z1,glazed] of belt)sheet(glazed?lens:coat,glazed?glass:z0===post?ink:id===8?accent:paint,4,14,(u,v)=>windowPoint(s,u,lerp(z0,z1,v)))
  tube(coat,id===8?accent:paint,seq(30,t=>roof(s,lerp(a,d,t))),.029)
  tube(matte,ink,seq(30,t=>windowPoint(s,.948,lerp(a,d,t))),.012)
  if(electric)tube(light,trim,seq(20,t=>roof(s*.975,lerp(a+.108,d-.18,t))),.008)
 }
 for(const z of [b,c])tube(matte,ink,seq(16,t=>roof(t*2-1,z)),.009)
 if(!truck&&!rally&&!pod){
  for(let i=0;i<8;i++){
   const z=lerp(c+.11,d-.121,i/8)
   tube(matte,carbon,seq(12,t=>roof((t*2-1)*.985,z)),id===0?.025:.018)
  }
 }
 // Stripes are draped on the reference surface, not floating planes.
 const band=(fn,z0,z1,offset,width,c0,mat=coat)=>{
  sheet(mat,c0,5,32,(u,v)=>{
   const [x,y,z]=fn(offset+(u-.5)*width,lerp(z0,z1,v))
   return [x,y+.006,z]
  })
 }
 for(const [fn,z0,z1] of [[top,-L,a],[top,d,L],[roof,b,c]]){
  if(classic){
   for(const s of sides){
    band(fn,z0,z1,s*.14,.212,ink)
    band(fn,z0,z1,s*.275,.021,ink)
   }
  }else if(id===8){
   band(fn,z0,z1,0,.41,accent)
   for(const s of sides)band(fn,z0,z1,s*.249,.032,accent)
  }else if(id===0||id===3||id===2){
   band(fn,z0,z1,-.312,.228,carbon)
   band(fn,z0,z1,-.148,.037,trim,electric?light:coat)
  }else if(id===4||id===1){
   band(fn,z0,z1,0,.485,ink)
   band(fn,z0,z1,0,.027,trim)
  }
 }

 // Projector lights and air channels are laid along the actual nose arc.
 const N=w(-L),front=h(-L)-.136
 const nose=(x,dy=0,depth=.031)=>[x,front+dy,corner(x,-L)-depth]
 const reverse=(x,dy=0,depth=.031)=>[x,h(L)-.15+dy,corner(x,L)+depth]
 const panel=(p,material,col,X,height,dy,dep)=>{
  sheet(material,col,36,2,(u,v)=>p(X*(u*2-1),dy+height*(v-.5),dep))
 }
 panel(nose,lens,ink,N*.951,.185,0,.014)
 for(const v of [-1,1]){
  tube(matte,ink,seq(28,t=>nose((t*2-1)*N*.946,.091*v,.015)),.011)
  tube(alloy,0x566171,seq(24,t=>nose((t*2-1)*N*.402,.053*v,.022)),.0065)
 }
 for(const s of sides){
  bar(alloy,nickel,nose(s*.022,-.043,.034),nose(s*.051,.046,.034),.012)
  for(let k=0;k<10;k++)bar(matte,carbon,nose(s*(.091+k*.026),-.04,.021),nose(s*(.091+k*.026),.041,.021),.006)
 }
 if(!rough){
  sheet(matte,carbon,32,2,(u,v)=>{
   const x=(2*u-1)*(N+.052)
   return [x,B-.046+.018*v,corner(x,-L)-.123*v]
  })
  sheet(matte,carbon,32,1,(u,v)=>{
   const x=(2*u-1)*(N+.052)
   return [x,B-.028+.039*v,corner(x,-L)-.123]
  })
  tube(electric?light:coat,trim,seq(24,t=>[(2*t-1)*(N+.052),B-.021,corner((2*t-1)*(N+.052),-L)-.123]),.008)
 }
 const lower=front-B-.158
 panel(nose,matte,ink,N*.562,lower,-lower/2-.126,.023)
 for(let i=1;i<=4;i++){
  const py=-.126-lower*i/5
  tube(alloy,0x485165,seq(15,t=>nose((2*t-1)*N*.546,py,.029)),.009)
 }
 for(const s of sides){
  const x=s*N*.75
  if(truck||classic||rally){
   for(let j=0;j<2;j++){
    const center=x-s*j*.191
    drum(alloy,nickel,...nose(center,0,.036),.094,.075)
    drum(lens,glass,...nose(center,0,.078),.081,.023)
    drum(light,frost,...nose(center,0,.094),.058,.009)
    ring(light,trim,...nose(center,0,.094),.08,.008)
   }
  }else{
   for(const dy of [0,.047]){
    tube(light,dy?frost:trim,seq(15,t=>nose(s*N*(.42+t*.46),dy+(t-.5)*.064,.038)),dy?.018:.009)
   }
   for(let j=0;j<3;j++)box(light,frost,...nose(s*(.658+.048*j),-.038,.042),.019,.049,.017,0,0,s*.28)
  }
  sheet(matte,ink,12,3,(u,v)=>nose(s*N*(.634+u*.244+.057*v),-.125-(1-v)*lower,.021))
  for(let j=0;j<3;j++)tube(alloy,0x45485c,seq(6,u=>nose(s*N*(.692+u*.198),-.126-lower*(j+1)/4,.043)),.014)
 }
 // Tail signatures: full-width laser blade, twin turbines, three slats,
 // twin chevrons, round optics, or tall segmented trail lights.
 const TAIL=w(L),rear=h(L)-.15
 const haloMat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  uniforms:{power:{value:.72}},
  vertexShader:'varying vec2 xy; void main(){xy=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 xy; uniform float power; void main(){float k=max(0.,1.-length(xy));gl_FragColor=vec4(1.,.012,.029,power*k*k);}'
 })
 haloMat.forceSinglePass=true
 const halo=(x,y,width,height,depth=.083)=>{
  const m=new T.Mesh(new T.PlaneGeometry(width,height),haloMat)
  m.renderOrder=3
  m.position.set(...reverse(x,y,depth))
  m.rotation.y=x*(pod?.53:.32)
  body.add(m)
 }
 const red=0xff163e
 const slash=(s,x0,x1,y0,y1,r,col=red)=>{
  tube(brake,col,seq(10,t=>reverse(TAIL*s*lerp(x0,x1,t),lerp(y0,y1,t),.057)),r)
 }
 panel(reverse,lens,0x150a19,TAIL*.974,.207,0,.024)
 panel(reverse,matte,ink,TAIL*.943,.086,-.142,.019)
 for(const y of [.093,-.104]){
  tube(matte,ink,seq(30,u=>reverse((u*2-1)*TAIL*.964,y,.022)),.012)
 }
 for(const s of sides){
  if(id===0){
   slash(s,.062,.907,.034,.034,.023)
   slash(s,.062,.89,.033,.033,.006,0xffacdc)
   slash(s,.906,.794,.033,-.062,.016)
   slash(s,.794,.567,-.062,-.062,.016)
   for(let i=0;i<10;i++)slash(s,.236+i*.033,.262+i*.033,-.064,-.026,.007,0xff297d)
   halo(s*.53,.01,1.745,.512)
  }else if(id===4||rally){
   for(const x0 of [.537,.80]){
    const x=x0*s*TAIL
    drum(matte,ink,...reverse(x,0,.047),.131,.073)
    ring(alloy,0x52515a,...reverse(x,0,.086),.116,.008)
    drum(lens,0x750224,...reverse(x,0,.085),.102,.021)
    ring(brake,red,...reverse(x,0,.106),.092,.016)
    ring(brake,0xff6161,...reverse(x,0,.113),.071,.006)
    halo(x,0,.68,.67,.144)
   }
  }else if(pod){
   slash(s,.023,.908,.053,.012,.019)
   slash(s,.912,.571,.013,-.067,.022)
   if(id===1){
    slash(s,.232,.571,-.067,-.067,.012)
    for(let j=0;j<6;j++)slash(s,.394+j*.047,.431+j*.047,-.026,.011,.008)
   }else slash(s,.897,.104,.013,-.049,.009,0xf043ab)
   halo(s*.455,.006,1.53,.47)
  }else if(classic){
   for(let i=0;i<3;i++){
    const o=.499+i*.143
    box(alloy,nickel,...reverse(s*o,0,.032),.112,.195,.067,0,0,-s*.34)
    box(brake,red,...reverse(s*o,0,.069),.084,.172,.015,0,0,-s*.34)
    for(let j=-2;j<=2;j++)box(brake,0xff5a46,...reverse(s*(o+j*.011),j*.03,.079),.061,.007,.008,0,0,-s*.34)
   }
   halo(s*.65,0,.897,.544)
  }else{
   for(let j=0;j<4;j++){
    const dy=.055-j*.062
    slash(s,.706,.908,dy,dy,.021,j===0?0xff5911:red)
   }
   halo(s*.79,-.029,.678,.685)
  }
  // Twin polished blades at the tail centre.
  bar(alloy,nickel,reverse(s*.02,-.042,.063),reverse(s*.047,.04,.063),.011)
 }
 // Recessed rear valance, diffuser vanes, exhaust bezels.
 const pipeY=B+(truck?.073:.078), pipeX=(pod?.609:truck?.707:.731)
 const bumperTop=rear-.122,bumperLow=B+(id===7?.159:.188)
 const bumper=(u,v,delta=0)=>{
  const x=u*TAIL*(.969+.024*sin(v*PI)),y=lerp(bumperLow,bumperTop,v)
  const swell=.014+.066*sin(v*PI)**.58+.018*abs(u)**2
  return [x,y,corner(x,L)+swell+delta]
 }
 sheet(coat,id===8?accent:paint,40,10,(u,v)=>bumper(u*2-1,v))
 for(const v of [0,1])sheet(matte,ink,40,1,(u,t)=>bumper(u*2-1,v,-.073*t))
 sheet(matte,carbon,36,3,(u,v)=>{
  const [x,y,z]=bumper(u*2-1,0)
  return [x,lerp(B-.028,y,v),z+.052*(1-v)]
 })
 tube(matte,ink,seq(30,t=>bumper(t*2-1,.031,.006)),.013)
 for(const s of sides){
  sheet(coat,paint,10,3,(u,v)=>bumper(s,u,-.152*v))
  if(id===1)continue
  const slot=(u,v,extra)=>bumper(s*(.452+.393*u+.021*v),.284+.417*v,extra)
  sheet(lens,ink,12,4,(u,v)=>slot(u,v,.007))
  tube(light,rally||truck?0xff8521:0xdd0036,seq(14,u=>slot(u,.806,.012)),.008)
  for(let k=1;k<8;k++)bar(alloy,0x585460,slot(k/9,.097,.012),slot((k+.48)/9,.639,.012),.008)
  tube(matte,carbon,seq(15,u=>bumper(s*(.298+.63*u),.169,.005)),.006)
 }
 for(let i=-5;i<=5;i++)box(brake,0xe6161f,i*.023,B+.054,L+.092,.015,.038,.018)
 for(const s of sides){
  for(let j=0;j<4;j++){
   const x=s*(.247+j*.096)
   blade(matte,carbon,x,.022,[[B-.065,L-.404],[B-.044,L+.106],[B+.057,L+.07],[B+.141,L-.29]])
  }
  if(rough){
   box(matte,carbon,s*.512,B+.029,L+.007,.763,.119,.148)
   ring(alloy,accent,s*.418,B-.043,L+.071,.056,.018)
  }else{
   blade(matte,ink,s*(TAIL-.095),.048,[[B-.061,L-.416],[B-.039,L+.041],[B+.111,L-.002],[B+.172,L-.406]])
  }
  const x=pipeX*s
  drum(matte,ink,x,pipeY,L+.029,.114,.164)
  drum(alloy,0x929ca9,x,pipeY,L+.089,.102,.124)
  drum(matte,0x030408,x,pipeY,L+.154,.088,.008)
  ring(alloy,nickel,x,pipeY,L+.157,.094,.009)
  ring(electric?light:alloy,electric?trim:0x485686,x,pipeY,L+.157,.071,.007)
 }
 // One atlas holds a world-specific registration plate and door graphics.
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=1024
  const g=canvas.getContext('2d'),hex=n=>'#'+n.toString(16).padStart(6,'0')
  g.fillStyle='#0d101b';g.fillRect(0,0,1024,405)
  g.textAlign='center';g.fillStyle=hex(trim);g.font='italic 900 58px Arial'
  g.fillText('S O L   /   W O R K S',512,69)
  g.fillStyle='#ffffff';g.font='900 241px Arial';g.fillText('APX '+tag,512,314,905)
  g.fillStyle=hex(trim);g.fillRect(32,352,960,18)
  g.save();g.transform(1,0,-.24,1,211,0)
  g.fillStyle='#0e121f';g.fillRect(62,463,899,525)
  g.fillStyle=hex(trim);g.fillRect(62,463,51,525);g.fillRect(142,463,17,525)
  g.fillStyle='#ffffff';g.font='900 419px Arial';g.fillText(tag,578,834,748)
  g.fillStyle=hex(trim);g.font='bold 98px Arial';g.fillText(title,578,949,738)
  g.restore()
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  const decals=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,alphaTest:.5,toneMapped:false})
  function badge(U,V,point,y,h){
   const g=new T.PlaneGeometry(1,1,U,V)
   const {position:p,uv}=g.attributes
   for(let j=0;j<p.count;j++){
    const u=uv.getX(j),v=uv.getY(j)
    p.setXYZ(j,...point(u,v));uv.setY(j,y+h*v)
   }
   add(decals,0xffffff,g)
  }
  const y=rear-.275
  box(matte,ink,0,y,L+.067,.574,.227,.087)
  box(alloy,nickel,0,y,L+.116,.552,.209,.019)
  badge(1,1,(u,v)=>[(u-.5)*.533,y+(v-.5)*.195,L+.128],.61,.389)
  for(const s of sides)for(const t of sides)drum(alloy,nickel,s*.245,y+t*.081,L+.131,.007,.008,'z',6)
  for(const s of sides)badge(16,8,(u,v)=>side(s,.245+.563*(1-v),-.17-s*(u-.5)*.727,.012),.001,.569)
 }
 // Aero kits / expedition equipment. Every silhouette and rear deck is
 // designed around the primary chase view, as well as ground-level shots.
 function wing(span,y,z,depth,dihedral,plates){
  const foil=(t,v,bottom=0)=>{
   const u=2*t-1
   return [u*span,y+dihedral*u*u+.048*v+.023*sin(PI*v)-bottom,z+v*depth+.089*u*u]
  }
  sheet(coat,ink,26,5,foil)
  sheet(matte,carbon,26,3,(u,v)=>foil(u,v,.034))
  for(const v of [0,1])sheet(v?light:matte,v?trim:ink,26,1,(u,t)=>foil(u,v,.034*t))
  for(const s of sides){
   const x=span*.477*s,h0=h(z)-.034
   const za=z+depth*.31,zb=z+depth*.77
   bar(matte,carbon,[x,h0,za],[x,y,zb],.034)
   bar(matte,carbon,[x,h0,zb],[x,y,za],.029)
   box(matte,ink,x,h0+.039,z+depth*.56,.12,.043,depth)
   if(plates){
    const z0=z+.061,z1=z+depth+.172,y0=y+dihedral
    blade(coat,paint,span*s,.029,[[y0+.063,z0],[y0+.138,z1-.127],[y0+.123,z1],[y0-.091,z1-.045],[y0-.07,z0+.037]])
    bar(light,trim,[s*span,y0+.129,z1-.116],[s*span,y0+.125,z1],.008)
   }
  }
 }
 function rack(z0,z1,width){
  for(const s of sides){
   bar(matte,ink,[s*width,Y+.079,z0],[s*width,Y+.079,z1],.035)
   for(const z of [z0+.08,z1-.08])box(matte,ink,s*width,Y+.012,z,.067,.166,.088)
  }
  for(let i=0;i<=4;i++)box(alloy,carbon,0,Y+.051,lerp(z0,z1,i/4),width*2,.041,.045)
 }
 function lampBar(y,z,n,dir=-1){
  box(matte,ink,0,y,z,n*.127+.084,.121,.119)
  for(let j=0;j<n;j++){
   const x=(j-(n-1)/2)*.127
   box(light,j===0||j===n-1?trim:frost,x,y,z+dir*.061,.103,.073,.013)
   box(alloy,0x9ca1ad,x,y+.046,z+dir*.061,.114,.012,.012)
  }
 }
 function spare(x,y,z,drumAxis){
  const horizontal=drumAxis==='y',dz=horizontal?0:1,dy=horizontal?1:0
  drum(matte,rubber,x,y,z,.393,.249,drumAxis,42)
  ring(matte,ink,x,y+dy*.068,z+dz*.068,.378,.074,drumAxis,42)
  for(let i=0;i<34;i++){
   const k=i*TAU/34
   box(matte,carbon,x+sin(k)*.44,y+dz*cos(k)*.44,z+dy*cos(k)*.44,.059,horizontal?.218:.035,horizontal?.035:.218,0,dy*k,-dz*k)
  }
  drum(alloy,0x55596b,x,y+dy*.124,z+dz*.124,.239,.029,drumAxis)
  drum(matte,ink,x,y+dy*.149,z+dz*.149,.192,.014,drumAxis)
  ring(alloy,nickel,x,y+dy*.15,z+dz*.15,.217,.016,drumAxis)
  for(let i=0;i<6;i++){
   const k=TAU*i/6
   box(alloy,0xa5acb9,x+sin(k)*.096,y+dz*cos(k)*.096+dy*.163,z+dy*cos(k)*.096+dz*.163,.043,horizontal?.021:.202,horizontal?.202:.021,0,dy*k,-dz*k)
  }
  drum(alloy,trim,x,y+.184*dy,z+.184*dz,.05,.041,drumAxis)
 }
 if(id===0){
  wing(1.163,1.242,1.799,.316,.086,true)
  for(const s of sides){
   blade(matte,ink,s*.914,.056,[[.854,1.242],[1.026,1.852],[1.032,2.164],[.921,2.14]])
   for(let j=0;j<4;j++){
    const x=1.071*s,j0=.33+j*.109
    blade(matte,carbon,x,.046,[[B+.076,j0-.185],[B+.271,j0+.09],[B+.291,j0+.154],[B+.073,j0-.056]])
    bar(light,accent,[x,B+.081,j0-.182],[x,B+.274,j0+.098],.009)
   }
  }
 }
 if(id===1){
  for(const s of sides){
   const path=t=>[s*(.684+.242*t),1.005-.094*t,.135+2.159*t]
   sheet(coat,paint,18,3,(u,v)=>{
    const [x,y,z]=path(u);return [x+s*v*.152,y-.037*v,z-.097*v]
   })
   tube(light,trim,seq(22,path),.018)
   blade(coat,paint,s*.85,.103,[[.8,1.17],[1.221,2.054],[1.252,2.382],[.742,2.281]])
   bar(light,trim,[.85*s,1.226,2.067],[.85*s,1.257,2.381],.016)
   const x=.618*s
   drum(lens,ink,x,.489,L+.068,.156,.099)
   ring(light,trim,x,.489,L+.121,.125,.016)
   ring(alloy,nickel,x,.489,L+.119,.151,.006)
   for(let k=0;k<12;k++){
    const a=k*TAU/12
    box(alloy,0x7088a6,x+.077*sin(a),.489+.077*cos(a),L+.12,.009,.065,.012,0,0,-a+.36)
   }
   drum(light,accent,x,.489,L+.124,.035,.013)
   ring(light,frost,x,.489,L+.131,.039,.005)
  }
  wing(.847,.953,2.084,.207,.116,false)
 }
 if(id===2){
  box(matte,ink,0,1.184,1.319,1.53,.044,1.524)
  spare(0,1.349,1.413,'y')
  lampBar(Y+.073,b+.055,10)
  for(const s of sides){
   const upper=[s*.695,Y-.133,.382],rearRail=[s*.732,1.195,L-.112]
   bar(alloy,carbon,upper,rearRail,.057)
   bar(alloy,carbon,upper,[s*.768,1.181,.443],.06)
   bar(alloy,carbon,[s*.73,1.195,.431],rearRail,.049)
   bar(matte,ink,[s*.667,1.213,.601],[-s*.509,1.213,L-.091],.035)
   bar(coat,accent,[s*.435,1.206,.884],[-s*.467,1.214,1.884],.032)
   bar(coat,accent,[s*.435,1.206,.884],[0,1.568,1.413],.032)
   bar(coat,accent,[0,1.568,1.413],[-s*.467,1.214,1.884],.032)
   bar(alloy,ink,[s*.785,1.15,1.957],[s*.84,2.137,2.115],.009)
   box(coat,trim,s*.849,2.101,2.12,.066,.105,.046)
  }
  lampBar(Y-.116,c+.106,8,1)
  for(const s of sides){
   bar(matte,carbon,[s*.443,Y-.097,c+.087],[s*.406,Y+.053,b+.078],.027)
   bar(matte,carbon,[s*.454,Y-.107,c+.07],[-s*.486,h(a),d],.03)
  }
 }
 if(rally){
  wing(1.003,1.469,1.549,.268,.039,true)
  box(matte,ink,0,Y,-.168,.479,.133,.512,.062)
  box(coat,paint,0,Y+.052,-.171,.521,.049,.492,.103)
  for(const s of sides)for(let i=0;i<2;i++){
   const x=s*(.138+i*.248)
   drum(matte,ink,x,front+.068,-L-.115,.124,.129)
   ring(alloy,nickel,x,front+.068,-L-.183,.111,.012)
   drum(light,i?trim:frost,x,front+.068,-L-.182,.099,.014)
  }
  for(const s of sides)for(const z of [-A,A])box(matte,0x174b93,s*.894,.232,z+.492,.334,.288,.027,.129)
  bar(matte,ink,[0,Y,.7],[0,Y+.344,.841],.008)
 }
 if(id===4){
  wing(1.152,1.18,1.821,.288,.109,true)
  blade(matte,ink,0,.043,[[Y,.078],[1.346,1.912],[1.258,2.043],[.863,1.765]])
  for(const s of sides){
   blade(matte,carbon,s*.825,.071,[[.913,.503],[1.299,1.818],[1.213,1.985],[.802,1.405]])
   bar(coat,trim,[s*.825,.926,.515],[s*.825,1.303,1.821],.013)
   for(let i=0;i<5;i++){
    const x=s*(.149+i*.097)
    blade(matte,carbon,x,.016,[[B-.02,1.808],[B-.052,2.473],[.321,2.322],[.387,1.81]])
   }
  }
 }
 if(classic){
  box(matte,ink,0,.926,-1.333,.609,.171,.841,.013)
  box(alloy,nickel,0,.972,-1.726,.553,.121,.089)
  for(let i=-1;i<=1;i++)drum(matte,ink,i*.16,.973,-1.782,.059,.043)
  for(const s of sides)for(let i=0;i<2;i++){
   const z=.418+i*.201
   drum(alloy,0x747984,s*.958,B+.073,z,.091,.263,'x')
   drum(matte,ink,s*1.096,B+.073,z,.076,.021,'x')
  }
  tube(alloy,nickel,seq(22,u=>reverse((2*u-1)*TAIL,-.408,.103)),.041)
  sheet(coat,ink,20,3,(u,v)=>[(u*2-1)*.986,h(L)-.033+v*.144,L-.15+.147*v-.112*(u*2-1)**4])
 }
 if(id===6){
  rack(-.617,1.423,.618)
  lampBar(Y+.14,-.611,10)
  spare(0,1.35,L+.123,'z')
  box(matte,carbon,0,Y+.185,.468,1.081,.233,1.163)
  for(const s of sides){
   box(coat,accent,s*.361,Y+.306,.468,.053,.021,1.177)
   for(let j=0;j<4;j++)box(matte,ink,s*.556,Y+.194,.061+j*.248,.046,.222,.077)
   bar(matte,ink,[s*.61,1.213,L],[s*.61,1.781,1.647],.042)
  }
  for(const z of [-.119,.373,.853])box(alloy,0x585960,0,Y+.315,z,1.16,.026,.056)
  tube(matte,ink,[[.876,1.041,-1.535],[.941,1.246,-1.224],[.819,1.834,-.856],[.809,1.956,-.887]],.063)
  box(matte,ink,.804,1.991,-.923,.16,.122,.267)
  for(const s of sides)bar(matte,ink,[s*.644,B,-L-.066],[s*.644,1.156,-L-.058],.048)
  for(const y0 of [.491,.911,1.156])bar(matte,ink,[-.647,y0,-L-.072],[.647,y0,-L-.072],.045)
 }
 if(id===7){
  blade(coat,paint,0,.064,[[Y-.073,.21],[1.39,2.018],[1.345,2.35],[.738,2.278]])
  bar(light,trim,[0,1.115,.368],[0,1.398,2.023],.012)
  bar(light,trim,[0,1.344,2.355],[0,.785,2.286],.012)
  for(const s of sides){
   bar(coat,accent,[s*.036,1.303,2.183],[s*.036,.898,1.275],.022)
   bar(lens,glass,[s*.036,1.175,2.209],[s*.036,.893,1.594],.011)
  }
  for(const s of sides){
   blade(lens,ink,s*.723,.056,[[.878,.369],[1.163,2.179],[.826,2.372],[.769,1.566]])
   bar(light,trim,[s*.723,.887,.389],[s*.723,1.168,2.18],.01)
  }
  wing(.949,.835,2.147,.271,.116,false)
 }
 if(id===8){
  rack(-.397,.91,.567)
  const beacon=new T.MeshBasicMaterial({...base,toneMapped:false})
  box(matte,ink,0,Y+.103,-.392,1.211,.127,.165)
  for(const s of sides){
   box(beacon,0xff2d13,s*.417,Y+.131,-.391,.377,.121,.187)
   box(light,frost,s*.161,Y+.131,-.391,.159,.108,.184)
   // External ski pair, upturned tips and black bindings.
   blade(coat,accent,s*.486,.141,[[Y+.105,-1.069],[Y+.196,-1.256],[Y+.237,-1.282],[Y+.14,-1.047],[Y+.14,1.289],[Y+.105,1.259]])
   for(const z of [.015,.387])box(matte,carbon,s*.486,Y+.174,z,.121,.086,.117)
  }
  box(coat,accent,0,Y+.186,.403,.713,.208,.907)
  for(const [x,z] of [[.141,.443],[.443,.141]])box(light,frost,0,Y+.296,.399,x,.018,z)
  box(coat,accent,0,rear-.031,L+.046,.349,.221,.066)
  for(const [x,y] of [[.058,.177],[.177,.058]])box(light,frost,0,rear-.031,L+.082,x,y,.01)
  for(let k=0;k<2;k++){
   const z=1.917+k*.141
   box(alloy,carbon,0,h(z)+.026,z,1.071,.041,.046)
  }
  box(matte,ink,0,h(L)+.019,L-.073,.587,.051,.088)
  box(brake,red,0,h(L)+.024,L-.026,.559,.019,.008)
 }
 pack(body)
 // Wheel template, one draw call each once cloned. Cambered and mirrored.
 const wheels=[],wheelMaterial=new T.MeshStandardMaterial({...base,roughness:.424,metalness:.238})
 const prot=new T.Group(),tireWidth=truck?.183:.151,hubR=R*(truck?.536:rally?.665:.795)
 const tireR=R-(truck?.023:.009),sidewall=tireWidth+.011
 const m=wheelMaterial
 drum(m,rubber,0,0,0,tireR,tireWidth*2,'x',36)
 for(const s of sides)ring(m,rubber,s*(tireWidth-.026),0,0,tireR-.026,.034,'x',40)
 ring(m,0x343341,sidewall,0,0,tireR-.042,.005,'x',36)
 if(truck)for(let i=0;i<28;i++){
  const k=i*TAU/28
  box(m,0x22232a,0,(R-.021)*cos(k),(R-.021)*sin(k),tireWidth*1.96,.04,.071,k,.101*(i%2?1:-1))
 }
 drum(m,ink,sidewall,0,0,hubR,.009,'x',36)
 ring(m,electric?trim:nickel,sidewall,0,0,hubR,.014,'x',36)
 if(!pod){
  drum(m,0x5a5961,sidewall+.008,0,0,hubR*.761,.009,'x')
  drum(m,carbon,sidewall+.019,0,0,hubR*.411,.009,'x')
 }
 const spokes=classic?5:rally?14:pod?9:truck?7:6
 if(pod)drum(m,carbon,sidewall+.027,0,0,hubR*.882,.045,'x')
 for(let i=0;i<spokes;i++){
  const k=TAU*i/spokes,r=hubR*.542
  const tint=classic?nickel:id===0?trim:truck?0x9c8979:id===4?0x65606a:paint
  if(pod){
   box(m,tint,sidewall+.057,r*cos(k),r*sin(k),.011,hubR*.751,.072,k+.434)
  }else box(m,tint,sidewall+.029,r*cos(k),r*sin(k),.034,hubR*.856,rally?.022:.043,k+.182)
  drum(m,nickel,sidewall+.06,.05*cos(k),.05*sin(k),.008,.017,'x',6)
  if(truck)drum(m,trim,sidewall+.039,hubR*.917*cos(k),hubR*.917*sin(k),.012,.049,'x',6)
 }
 drum(m,ink,sidewall+.047,0,0,.071,.027,'x')
 drum(m,accent,sidewall+.065,0,0,.033,.019,'x',8)
 pack(prot)
 for(const s of sides)for(const sign of sides){
  const joint=new T.Group(),wheel=prot.clone(),z=sign*A
  joint.position.set(s*(w(z)+F*.814-tireWidth),R,z)
  wheel.scale.x=s
  joint.add(wheel);root.add(joint);wheels.push({wheel,joint,front:sign<0})
 }
 const plume=new T.Group(),jets=[]
 const jet=new T.MeshBasicMaterial({...base,blending:T.AdditiveBlending,transparent:true,opacity:.86,depthWrite:false,toneMapped:false})
 jet.forceSinglePass=true
 for(const [r,l,col] of [[.084,1.08,id===4?0xf23106:0x352af5],[.064,.683,id===4?0xffb706:0x46aaff],[.049,.329,0xd6ffff]]){
  sheet(jet,col,14,8,(u,v)=>[r*cos(u*TAU)*(1-v)**.66,r*sin(u*TAU)*(1-v)**.66,l*v])
 }
 pack(plume)
 for(const s of sides){
  const j=plume.clone();j.position.set(s*pipeX,pipeY,L+.163);j.visible=false
  body.add(j);jets.push(j)
 }
 function update(dt,{speed=0,steer=0,brake:braking=false,boost=false,time=0}={}){
  const alpha=1-Math.exp(-dt*9),moving=sat(abs(speed)/19)
  body.rotation.z=lerp(body.rotation.z,(rough?.057:.028)*moving*steer,alpha)
  body.rotation.x=lerp(body.rotation.x,braking&&speed>1?-.015:boost?.013:0,alpha)
  body.position.y=(rough?.01:.003)*moving*sin(time*(truck?22:43))
  for(const {wheel,joint,front} of wheels){
   wheel.rotation.x=(wheel.rotation.x-speed*dt/R)%TAU
   if(front)joint.rotation.y=lerp(joint.rotation.y,-steer*.334,alpha)
  }
  brake.color.setScalar(braking?3.25:.95)
  haloMat.uniforms.power.value=braking?1.347:.603
  for(let i=0;i<2;i++){
   jets[i].visible=!!boost
   jets[i].scale.z=1+.133*sin(time*85+i)+.146*cos(time*61)
  }
 }
 return {root,update}
}
