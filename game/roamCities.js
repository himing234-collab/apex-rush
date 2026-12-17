import {metroAtlas} from './metroAtlas.js'
const {PI,sin,cos,abs,max,min,sqrt}=Math
const sides=[-1,1],white=0xffffff
const banners=n=>[1027,259+128*n,1018,122]
const posters=n=>[3+n*256,1027,250,1018]
const flat=[2039,1017,0,0]
const lobby=[1027,3,1016,250]

// Bake static faces into spatial batches. Each block shares a single material,
// including the painted trim, window grids, LED panels and shop windows.
export function batch(T,scene,material){
 const p=[],c=[],u=[],ix=[],rgb=new T.Color()
 function quad(a,b,d,e,color=white,uv=flat,shade=1){
  const n=p.length/3
  ix.push(n,n+1,n+2,n,n+2,n+3)
  p.push(...a,...b,...d,...e)
  const [x,y,w,h]=uv, l=x/2048,r=(x+w)/2048,v=1-y/2048,q=1-(y+h)/2048
  u.push(l,q,r,q,r,v,l,v)
  rgb.setHex(color).multiplyScalar(shade)
  for(let i=0;i<4;i++)c.push(rgb.r,rgb.g,rgb.b)
 }
 function box(x,y,z,w,h,d,color,shade=.65,uv){
  const a=x-w*.5,b=x+w*.5,f=z+d*.5,r=z-d*.5,s=y-h*.5,t=y+h*.5
  quad([a,s,f],[b,s,f],[b,t,f],[a,t,f],color,uv)
  quad([b,s,r],[a,s,r],[a,t,r],[b,t,r],color,uv,.92)
  quad([b,s,f],[b,s,r],[b,t,r],[b,t,f],color,uv,shade)
  quad([a,s,r],[a,s,f],[a,t,f],[a,t,r],color,uv,shade*.86)
  quad([a,t,f],[b,t,f],[b,t,r],[a,t,r],color,flat,1.08)
  if(s>0)quad([a,s,f],[b,s,f],[b,s,r],[a,s,r],color,flat,shade*.54)
 }
 // Crossed ribbons for thin structural members.
 function bar(a,b,w,color){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1
  const inv=w*.5/(Math.hypot(dx,dz)||1)
  const x=dz*inv,z=-dx*inv
  const offset=(v,i)=>[v[0]+i[0],v[1]+i[1],v[2]+i[2]]
  const strip=(q)=>{const k=q.map(t=>-t);quad(offset(a,q),offset(b,q),offset(b,k),offset(a,k),color)}
  if(abs(dx)+abs(dz)<.0001){strip([w*.5,0,0]);strip([0,0,w*.5])}
  else{strip([x,0,z]);strip([dy*z/l,(dz*x-dx*z)/l,-dy*x/l])}
 }
 function finish(){
  if(!ix.length)return
  const g=new T.BufferGeometry()
  g.setIndex(ix);g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(u,2))
  const mesh=new T.Mesh(g,material)
  scene.add(mesh);return mesh
 }
 return {quad,box,bar,finish}
}

function asphalt({T,scene,roadTex,id}){
 const night=id===0
 const mirror=new T.PerspectiveCamera(),up=new T.Vector3(),dir=new T.Vector3()
 const target=new T.WebGLRenderTarget(384,216,{depthBuffer:true})
 const screen=new T.Vector2()
 const fog=scene.fog
 const mat=new T.ShaderMaterial({
  uniforms:{
   tar:{value:roadTex},ref:{value:target.texture},viewport:{value:screen},
   haze:{value:fog?.color??new T.Color(night?0x402961:0xa3dafa)},
   density:{value:fog?.density??.003},driver:{value:new T.Vector4()}
  },
  defines:night?{NIGHT:1}:{},
  vertexShader:`
   varying vec3 p;
   void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec3 p;
   uniform sampler2D tar,ref;
   uniform vec2 viewport;
   uniform vec4 driver;
   uniform vec3 haze;
   uniform float density;
   float stripe(float x,float width){
    float aa=max(.002,.63*fwidth(x));
    return 1.-smoothstep(width-aa,width+aa,abs(x));
   }
   void main(){
    vec2 rel=p.xz-cameraPosition.xz;
    float d=length(rel);
    vec2 world=p.xz;
    vec2 grid=mod(world+60.,120.)-60.;
    float x=min(abs(grid.x),abs(grid.y)),s=max(abs(grid.x),abs(grid.y));
    float wet=texture2D(tar,world*.045).g;
    float dirt=texture2D(tar,world*.181).g;
    float grit=texture2D(tar,world*.428).g;
    float ripple=(grit-.23)*.5+(dirt-.23)*.6+(wet-.23)*.34;
    vec2 st=gl_FragCoord.xy/viewport;
    vec2 q=vec2(st.x,1.-st.y)+ripple*vec2(.047,.18);
    float rad=.001+max(0.,.51-st.y)*.046;
    vec3 b=texture2D(ref,q).rgb*.45;
    b+=texture2D(ref,q+vec2(0.,rad)).rgb*.225;
    b+=texture2D(ref,q-vec2(0.,rad)).rgb*.225;
    b+=texture2D(ref,q+vec2(.005,rad*2.)).rgb*.05;
    b+=texture2D(ref,q-vec2(.005,rad*2.)).rgb*.05;
    float glint=clamp((1.40-1.7*wet)*(1.7-2.8*dirt),.17,1.19);
    float lane=mod(x+2.,4.)-2.;
    float tires=smoothstep(.2,.81,abs(abs(lane)-1.05));
    float lights=smoothstep(1.,11.,x)*(1.-smoothstep(0.,15.,abs(mod(s,30.)-15.)));
    float street=1.-smoothstep(12.65,12.86,x);
    float middle=stripe(x-.192,.062);
    float edge=max(stripe(x-11.92,.112),stripe(x-12.26,.043));
    float divider=stripe(lane,.096)*stripe(mod(s+5.,10.)-5.,1.62)*step(2.,x)*step(x,10.);
    float crossing=stripe(s-15.,1.3)*stripe(mod(x+.5,1.)-.5,.268)*step(x,11.6);
    float stopline=stripe(s-17.45,.19);
    float standard=smoothstep(17.35,17.6,s);
    float paint=clamp(.6+1.9*(dirt-.24),.28,1.)*(1.-smoothstep(90.,220.,d));
    float dotled=stripe(mod(s+2.5,5.)-2.5,.097)*max(stripe(x-12.26,.071),stripe(x,.068));
    vec3 col;
    #ifdef NIGHT
     col=vec3(.026,.024,.056)*(dirt*3.+grit*1.6)*(.58+tires*.42);
     col+=b*clamp(.30+st.y*.92,.32,.78)*glint;
     col+=vec3(.055,.053,.096)*lights+vec3(.10,.01,.034)*smoothstep(9.,13.,x);
     col+=paint*vec3(.74,.81,.96)*(max(edge,divider)*standard+crossing+stopline)*.55;
     col+=paint*vec3(.95,.43,.052)*middle*standard;
     col+=vec3(1.,.59,.12)*dotled*standard;
     vec2 local=world-driver.xy;
     float fwd=dot(local,driver.zw),lat=abs(dot(local,vec2(-driver.w,driver.z)));
     float cone=smoothstep(1.74,3.54,fwd)*(1.-smoothstep(4.,22.,fwd))*(1.-smoothstep(.35,1.3+.21*fwd,lat));
     col+=vec3(.14,.19,.28)*cone*glint;
    #else
     // Ceramic modular pavement and recessed energy guides.
     vec2 tile=abs(mod(world+vec2(4.,6.),vec2(8.,12.))-vec2(4.,6.));
     float seam=max(stripe(tile.x,.039),stripe(tile.y,.035));
     float insert=max(stripe(x-11.2,.41),stripe(x-.21,.28));
     col=mix(vec3(.31,.42,.51),vec3(.068,.112,.172),street);
     col*=.66+grit*.42+dirt*.83+.1*tires;
     col*=1.-.32*seam-.47*insert;
     col+=b*clamp(.035+st.y*.38,.035,.28)*glint;
     float shade=smoothstep(9.,12.,abs(mod(world.x+.52*world.y+30.,68.)-34.));
     col*=.79+.21*shade;
     col+=vec3(.09,.12,.14)*lights;
     col+=vec3(.85,.96,1.)*paint*(max(edge,divider)*standard+crossing*.36+stopline);
     col+=vec3(.035,.67,.91)*(middle+stripe(x-11.2,.095))*standard;
     col+=vec3(.89,.36,.026)*stripe(x-10.8,.29)*stripe(mod(s+x+1.,2.)-1.,.5)*standard;
    #endif
    // Tyre contact remains legible over bright specular reflections.
    vec2 actor=world-driver.xy;
    vec2 wheel=vec2(dot(actor,driver.zw)/2.68,dot(actor,vec2(-driver.w,driver.z))/1.23);
    col*=.12+.88*smoothstep(.72,1.22,length(wheel));
    col=mix(col,haze,1.-exp(-density*density*d*d));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 })
 const plane=new T.Mesh(new T.PlaneGeometry(3600,3600),mat)
 plane.rotation.x=-PI*.5;plane.position.y=-.012
 scene.add(plane)
 return {
  beforeRender(renderer,camera){
   renderer.getDrawingBufferSize(screen)
   const ratio=Math.min(.45,720/screen.x)
   target.setSize(max(1,Math.round(screen.x*ratio)),max(1,Math.round(screen.y*ratio)))
   camera.updateMatrixWorld()
   mirror.copy(camera)
   mirror.position.y=2*plane.position.y-camera.position.y
   if(mirror.view?.enabled){
    mirror.view.offsetY=mirror.view.fullHeight-mirror.view.height-mirror.view.offsetY
    mirror.updateProjectionMatrix()
   }
   mirror.up.copy(up.set(0,1,0).applyQuaternion(camera.quaternion))
   mirror.up.x*=-1;mirror.up.z*=-1
   camera.getWorldDirection(dir);dir.y*=-1
   mirror.lookAt(dir.add(mirror.position))
   const prev=renderer.getRenderTarget()
   plane.visible=false
   try{renderer.setRenderTarget(target);renderer.render(scene,mirror)}
   finally{renderer.setRenderTarget(prev);plane.visible=true}
  },
  driver:mat.uniforms.driver.value,dispose(){target.dispose()}
 }
}

// Glow is screen-facing but depth-tested. One transparent draw for the city.
function bulbs(T,scene){
 const p=[],uv=[],colors=[],ix=[],t=new T.Color()
 function light(x,y,z,w,h,color,amount=1){
  let n=p.length/3
  t.setHex(color).multiplyScalar(amount)
  for(let j=0;j<4;j++){
   p.push(x,y,z)
   uv.push((j===0||j===3)?-w:w,j<2?-h:h)
   colors.push(t.r,t.g,t.b)
  }
  ix.push(n,n+1,n+2,n,n+2,n+3)
 }
 function finish(){
  const g=new T.BufferGeometry()
  g.setIndex(ix);g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const m=new T.ShaderMaterial({
   blending:T.AdditiveBlending,transparent:true,depthWrite:false,vertexColors:true,
   vertexShader:`
    varying vec3 hue;varying vec2 rr;
    void main(){
     vec4 pos=modelViewMatrix*vec4(position,1.);
     rr=sign(uv);hue=color*(1.-smoothstep(86.,300.,-pos.z));
     pos.xy+=uv;
     gl_Position=projectionMatrix*pos;
    }`,
   fragmentShader:`
    varying vec3 hue;varying vec2 rr;
    void main(){
     float d=length(rr);
     float glow=pow(max(0.,1.-d),3.);
     gl_FragColor=vec4(hue,glow);
    }`
  })
  scene.add(new T.Mesh(g,m))
 }
 return {light,finish}
}

// Retain a fine branching silhouette without hundreds of leaf meshes per tree.
function sakura(T,scene){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=384
 const g=canvas.getContext('2d')
 let seed=7731
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 function branch(x,y,angle,len,depth){
  const x1=x+len*cos(angle),y1=y+len*sin(angle)
  g.strokeStyle='#46293b';g.lineWidth=depth*1.62+1
  g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+len*.54*cos(angle+.18),y+len*.54*sin(angle+.18),x1,y1);g.stroke()
  if(depth>0){
   for(let i=-1;i<=1;i++)branch(x1,y1,angle+i*.49+(rnd()-.5)*.63,len*(.58+rnd()*.26),depth-1)
  }else{
   const size=18+rnd()*26
   for(let i=0;i<55;i++){
    const a=rnd()*2*PI,rad=rnd()**.6
    const px=x1+rad*size*cos(a),py=y1+rad*size*sin(a)*.71
    const k=rnd()+.45*(1-py/160)-.17*sin(a)
    g.fillStyle=k>.92?'#ffdfe0':k>.72?'#ffb7bf':k>.35?'#ff829d':k>.12?'#e35584':'#a43669'
    g.beginPath();g.arc(px,py,1.15+rnd()*5.68,0,PI*2);g.fill()
   }
  }
 }
 g.save();g.translate(256,384);g.scale(.88,.8)
 for(let i=-1;i<=1;i++)branch(0,0,-PI*.5+i*.57,119,4)
 g.restore()
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const leaves=batch(T,scene,new T.MeshBasicMaterial({map,vertexColors:true,alphaTest:.38,side:T.DoubleSide}))
 return {
  plant(x,y,z,w,a){
   for(let k=0;k<3;k++){
    const dx=w*cos(a+k*PI/3),dz=w*sin(a+k*PI/3)
    leaves.quad([x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+w*1.52,z+dz],[x-dx,y+w*1.52,z-dz],k===0?white:0xffdfed,[0,0,2048,2048])
   }
  },
  finish:leaves.finish
 }
}

export function buildCity(ctx){
 const {T,scene,id,rand,block,road}=ctx,night=id===0
 const tarmac=asphalt(ctx)
 const neon=night?[0xff297a,0x33e9ff,0xff6430,0xa25aff,0xff4585,0x668dff,0xffb62b,0x36f3cb]:[0x45f9ff,0xefffff,0xff981e,0x5799ff,0x4ef6ff,0xffffff,0xffcc53,0x8ceefe]
 const dark=night?0x10142a:0x1b394f,steel=night?0x323352:0xa3bfd2,edge=night?0x684272:0xf2faff
 const atlas=metroAtlas(T,night,rand)
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:atlas,toneMapped:false})
 const {light,finish:finishLights}=bulbs(T,scene)
 const trees=night?null:sakura(T,scene)
 const zones=[],vehicles=[]
 const cell=()=>batch(T,scene,mat)
 for(let i=-600;i<=600;i+=120){road(i,-650,i,650,26);road(-650,i,650,i,26)}
 function windows(w,h){
  const a=min(30,max(1,Math.round(w/2.3))),b=min(31,max(1,Math.round(h/3.35)))
  return [32*(rand()*(32-a)|0)+1,32*(rand()*(32-b)|0)+1,32*a-2,32*b-2]
 }
 // A segmented hoop, in the XY plane for gates and in XZ for landing decks.
 function ring(m,x,y,z,r,width,c,horizontal=false,n=56,depth=.2,from=0,to=2*PI){
  const p=(a,l,d)=>horizontal?[x+cos(a)*l,y+d,z+sin(a)*l]:[x+cos(a)*l,y+sin(a)*l,z+d]
  for(let j=0;j<n;j++){
   const a=from+(to-from)*j/n,b=from+(to-from)*(j+1)/n
   const f=r-width*.5,h=r+width*.5,k=depth*.5
   m.quad(p(a,f,k),p(b,f,k),p(b,h,k),p(a,h,k),c)
   if(depth>.35){
    m.quad(p(a,f,-k),p(b,f,-k),p(b,h,-k),p(a,h,-k),c,flat,.73)
    m.quad(p(a,f,-k),p(a,f,k),p(b,f,k),p(b,f,-k),c,flat,.54)
    m.quad(p(a,h,-k),p(a,h,k),p(b,h,k),p(b,h,-k),c,flat,.84)
   }
  }
 }
 // Faceted tapered shells with two curved, split structural blades.
 function spire(m,x,z,r,h,style,c,sign=1){
  const seg=12,offset=rand()*.35
  const uv=windows(2*PI*r,h)
  const tangent=(th,f,y,shift=0)=>[x+cos(th)*r*f+shift,y,z+sin(th)*r*f]
  const deck=(y1,y2,f1,f2,paint,glass=false,s1=0,s2=0)=>{
   for(let i=0;i<seg;i++){
    const a=i*PI*2/seg+offset,b=(i+1)*PI*2/seg+offset
    const shade=.42+.52*max(0,.88*sin(a)-.48*cos(a))+.12*abs(cos(a))
    const part=glass?[uv[0]+i*uv[2]/seg,uv[1],uv[2]/seg,uv[3]]:flat
    m.quad(tangent(a,f1,y1,s1),tangent(b,f1,y1,s1),tangent(b,f2,y2,s2),tangent(a,f2,y2,s2),paint,part,shade)
   }
  }
  let lean=style===1?sign*r*.62:0,top=style===2?.56:.82
  deck(5.5,9,.86,.9,steel)
  deck(8.6,.96*h,.9,top,white,true,0,lean)
  deck(.96*h,h,top,top*.89,edge,false,lean,lean)
  deck(h,h+.1,top*.89,0,steel,false,lean,lean)
  for(let side of sides){
   const curve=(t,d)=>[x+lean*t+side*(r*(.95-.22*t+.19*sin(PI*t))+d),7+(h-7)*t,z+r*(.15+.32*sin(PI*t))]
   for(let i=0;i<6;i++){
    let a=i/6,b=(i+1)/6
    m.quad(curve(a,-3.2),curve(a,.65),curve(b,.65),curve(b,-3.2),edge,flat,side>0?1:.8)
    m.bar(curve(a,.65),curve(b,.65),.66,white)
    m.bar(curve(a,-3),curve(b,-3),.39,c)
   }
  }
  if(style===0)for(let j=0;j<5;j++){
   let y=(.24+j*.15)*h
   deck(y,y+1.05,1.04,.98,edge)
  }
  if(style===2)ring(m,x,h*.97,z,r*1.2,1.55,c,true,24,.9)
 }
 function nightTower(m,x,z,w,d,h,t,c){
  const tint=[0xf8ccff,0x96ceff,0xe1ebff,0xb68bc9,0xa3abef][t]
  m.box(x,h*.5+3,z,w,h-6,d,tint,.66,windows(w,h))
  m.box(x,h+.22,z,w+.1,.44,d+.1,steel)
  if(t===1||t===3){
   m.box(x,h+3.1,z,w*.82,6,d*.82,dark)
   m.box(x,h+6,z,w*.83,.52,d*.83,c,1)
   m.box(x,h+9.6,z,w*.41,7,d*.52,steel)
  }
  if(t===0||t===3){
   for(let sx of sides){
    m.bar([x+sx*w*.5,6,z+d*.5],[x+sx*w*.5,h,z+d*.5],.46,c)
    m.bar([x+sx*w*.5,6,z-d*.5],[x+sx*w*.5,h,z-d*.5],.38,c)
   }
  }
  if(t===4){
   for(let k=0;k<4;k++){
    const x1=x-w*.5+(k+.5)*w/4
    m.box(x1,h*.5+3,z,1.02,h-5,d+1.28,steel,.58)
   }
  }
  if(t===2)for(let h1=12;h1<h;h1+=12)m.box(x,h1,z,w+.55,.78,d+.55,dark)
  m.bar([x,h,z],[x,h+22,z],.49,steel)
  m.bar([x,h+22,z],[x,h+23,z],.68,0xff1643)
  m.box(x,h+.6,z,w+.2,.31,d+.2,c,.95)
 }

 // The orbital city's towers rise from glazed rotundas with floating eaves.
 // Three overlapping rectangles approximate each elliptical contact patch.
 function rotunda(m,detail,x,z,w,d,style,c){
  const a=w*.5,b=d*.5,n=20
  block(x,z,a,b*.50);block(x,z,a*.83,b*.83);block(x,z,a*.50,b)
  const pt=(t,y,dr=0,lift=0)=>[x+(a+dr)*cos(t),y+lift*sin(2*t+.7*style),z+(b+dr)*sin(t)]
  for(let i=0;i<n;i++){
   const t=i*PI*2/n,q=(i+1)*PI*2/n
   const shade=.54+.47*max(0,sin(t)*.72-cos(t)*.69)
   const layer=(y1,d1,s1,y2,d2,s2,color,uv,near=false,lum=1)=>{
    ;(near?detail:m).quad(pt(t,y1,d1,s1),pt(q,y1,d1,s1),pt(q,y2,d2,s2),pt(t,y2,d2,s2),color,uv,shade*lum)
   }
   const lift=style===2?1.44:.77
   layer(.04,0,0,5.6,-.74,lift,0xa3dbff,[1027+242*(i%4),3,240,250])
   layer(5.55,-.74,lift,5.55,2.15,lift,0x6083a3)
   layer(5.55,2.15,lift,6.72,1.74,lift,0xf7fbff)
   layer(6.72,1.74,lift,7.62,-3,0,0xb5c7df)
   layer(.1,0,0,.4,.02,0,0x265678,flat,true)
   layer(4.75,-.52,lift,5.45,-.48,lift,0x143e60,flat,true)
   layer(5.0,-.42,lift,5.15,-.42,lift,c,flat,true,1.46)
   layer(5.63,2.18,lift,5.76,2.16,lift,0xffffff,flat,true,1.4)
   if(i%4===0){
    const mid=t+.28
    detail.bar(pt(t,0,.1),pt(mid,5.65,1.55,lift),.78,edge)
    detail.bar(pt(t,0,.1),pt(t-.28,5.65,1.55,lift),.78,edge)
    detail.bar(pt(t,.16,.14),pt(mid,5.54,1.61,lift),.16,c)
   }
   if(i%4===1||i%4===2){
    const [u,v,w,h]=banners(style+1)
    layer(2.09,.05,.1,3.37,-.12,.27,white,[u+(i%4===1?1:.5)*w,v,-w*.5,h],true,1.22)
   }
  }
  if(style===3||style===1){
   ring(m,x,10.7,z,a+2.26,1.81,edge,true,24,.72)
   ring(m,x,10.55,z,a+3.2,.36,c,true,24,.42)
  }
 }
 // Shops occupy two street-facing sides of each podium. The corner facing
 // the lane is kept open for turns into the two alleys through each block.
 function frontage(m,detail,x,z,w,d,sx,sz,brand,hero){
  const c=neon[brand]
  m.box(x,3.88,z,w,7.76,d,dark)
  m.box(x,5.92,z,w+.84,.58,d+.84,steel)
  m.box(x,7.68,z,w+.36,.24,d+.36,c,1)
  for(let k of [0,1]){
   const f=(u,y,t)=>k?[x+u,y,z+sz*(d/2+t)]:[x+sx*(w/2+t),y,z+u]
   const len=k?w:d
   const front=(u,y,t,a,b,tex,color=white,far=false)=>{
    const r=a*.5*(k?sz:-sx)
    ;(far?m:detail).quad(f(u-r,y,t),f(u+r,y,t),f(u+r,y+b,t),f(u-r,y+b,t),color,tex)
   }
   const canopy=(y,t,h,depth,color)=>{
    const [px,,pz]=f(0,y,t)
    detail.box(px,y,pz,k?len:depth,h,k?depth:len,color,.84)
   }
   const num=brand%5+1
   front(0,.33,.025,len-.52,3.74,lobby,night?(brand%2===0?0xffbbcf:0x98cfff):white)
   canopy(4.25,.73,.22,1.86,dark);canopy(4.01,.85,.11,1.75,c)
   for(let j=-1;j<=1;j++)detail.bar(f(len*j*.475,.04,.13),f(len*j*.475,4.2,.13),.28,steel)
   front(0,4.38,.18,len*.71,1.39,banners(num))
   // Utility wings and illuminated service entrances on the alley side.
   const back=(u,y,t)=>f(-u,y,-(k?d:w)-t)
   const r=(k?sz:-sx)*len*.5
   detail.quad(back(-r,.34,.03),back(r,.34,.03),back(r,4.42,.03),back(-r,4.42,.03),0x8585c7,windows(len,6))
   detail.quad(back(-r*.84,4.72,.04),back(r*.07,4.72,.04),back(r*.07,5.95,.04),back(-r*.84,5.95,.04),white,banners(num))
   for(let j=-2;j<=2;j++)detail.bar(back(r*j*.43,.04,.14),back(r*j*.43,6.28,.14),.21,steel)
   detail.bar(back(-r,6.54,.11),back(r,6.54,.11),.11,c)
   detail.bar(back(-r,.43,.09),back(r,.43,.09),.05,c)
   for(let j=0;j<8;j++)detail.bar(back(r*.18,4.75+.17*j,.09),back(r*.86,4.75+.17*j,.09),.082,steel)
   if(night&&k===0){
    for(let j=0;j<3;j++){
     const q=f(-len*.29+j*len*.29,3.44,1.27)
     detail.bar(f(-len*.29+j*len*.29,3.76,1.27),q,.75,0xff8445)
     light(...q,2.8,2.34,0xff7033,.51)
    }
   }
  }
  const wide=hero?6.85:4.15+rand()*2.44,h=wide*3.69
  // Double-faced projecting blades remain readable in both travel directions.
  const bx=x+sx*(w*.5+wide*.5-.33),bz=z+sz*(d*.5-.84)
  m.box(bx,8.45+h*.5,bz,wide+.36,h+.42,.62,dark)
  for(let side of sides){
   const face=(u,y)=>[bx+side*u,y,bz+.34*side]
   m.quad(face(-wide*.5,8.45),face(wide*.5,8.45),face(wide*.5,8.45+h),face(-wide*.5,8.45+h),white,posters(brand))
   m.bar(face(-wide*.5,8.45),face(-wide*.5,8.45+h),.18,c)
   if(night)light(bx,8.45+h*.49,bz+.49*side,wide*1.66,h*.84,c,.36)
  }
  m.bar([bx,8.19,bz],[x+sx*w*.5,8.19,bz],.42,steel)
 }


 const signals=[cell(),cell()]
 function signal(m,x,z,sx,sz){
  const east=sx!==sz
  const p=(u,y,v=0)=>east?[x+sx*v,y,z+sz*u]:[x+sx*u,y,z+sz*v]
  m.bar(p(0,0),p(0,7.12),.21,steel)
  m.bar(p(0,6.96),p(6.42,6.96),.24,steel)
  m.bar(p(0,5.83),p(1.83,6.96),.16,steel)
  m.box(...p(5.68,6.36),east?.42:1.88,.78,east?1.88:.42,dark)
  m.box(...p(1.88,6.43),east?.24:3.63,.64,east?3.63:.24,night?0x136371:0x123e61)
  for(const s of sides){
   const u=1.79*s
   m.quad(p(1.88-u,6.12,s*.14),p(1.88+u,6.12,s*.14),p(1.88+u,6.75,s*.14),p(1.88-u,6.75,s*.14),white,banners(0))
   for(let i=0;i<3;i++){
    const center=5.1+.58*i
    const lens=(g,r,c,v)=>g.quad(p(center-r,6.33-r,s*v),p(center+r,6.33-r,s*v),p(center+r,6.33+r,s*v),p(center-r,6.33+r,s*v),c)
    lens(m,.185,0x453646,.23)
    if(i!==1)lens(signals[east?1-i/2:i/2],.198,i===0?0x18ffd4:0xff214b,.26)
   }
  }
 }
 function lamp(m,x,z,sx,sz){
  const p=(u,y)=>[x+sx*u,y,z+sz*u]
  const c=night?0xb0e9ff:0x65feff
  if(!night){
   m.bar(p(0,0),p(-.75,4.8),.42,0x47637c)
   m.bar(p(-.75,4.8),p(.44,7.53),.38,white)
   m.box(...p(-.75,4.8),.43,.44,.43,steel)
   m.bar(p(.44,7.53),p(2.46,8.35),.27,edge)
   m.bar(p(.58,7.49),p(2.64,8.23),.21,0x1cd8ff)
   m.bar(p(.21,.11),p(-.56,4.58),.12,c)
   m.box(x,.37,z,.61,.74,.61,steel)
   return
  }
  m.bar(p(0,.05),p(0,7.35),night?.13:.24,steel)
  m.box(x,.55,z,.44,1.10,.44,dark)
  m.bar(p(0,7.3),p(1.36,8.4),.2,steel)
  m.bar(p(1.36,8.4),p(3.21,8.4),.26,steel)
  m.bar(p(1.41,8.21),p(3.18,8.21),.13,white)
  light(...p(2.46,8.17),4.31,3.83,c,1.12)
  light(...p(2.46,8.12),4.5,.27,0xc4f3ff,1)
 }
 function blossom(m,x,z){
  const h=1.28+rand()*.86
  m.box(x,.27,z,3.3,.54,3.7,0xb3c2d2)
  m.box(x,.55,z,3.2,.082,3.6,0x387360)
  m.bar([x,.54,z],[x,h+.23,z],.36,0x493b42)
  trees.plant(x,h,z,3.84+rand()*1.43,rand()*PI)
 }
 // 120 m blocks with four irregular footprints, two crossing service lanes,
 // opened corners and alley courtyards. The extra outer belt hides the map edge.
 for(let i=-6;i<6;i++)for(let j=-6;j<6;j++){
  const x=i*120+60,z=j*120+60
  const m=cell(),detail=cell()
  const near=abs(x)<80&&abs(z)<80
  const plaza=(!near&&rand()<.4)||(x===300&&z===300)
  const skip=rand()*4|0
  for(const sx of sides)for(const sz of sides){
   const cx=x+sx*60,cz=z+sz*60
   const hero=cx===0&&abs(cz)<=120
   const vacant=plaza&&((sx+1)+(sz+1)*.5===skip)
   const w=(night?31:27)+rand()*6,d=(night?31:27)+rand()*6
   const bx=cx-sx*(17.65+w/2),bz=cz-sz*(17.65+d/2)
   const style=rand()*5|0,brand=hero?(sx===1?(sz===-1?0:2):(sz===-1?1:3)):rand()*8|0
   const h=(near?62:22)+rand()**1.6*(night?116:135)
   const c=neon[brand]
   if(vacant){
    if(night){
     m.box(bx,.32,bz,9,.64,9,steel)
     for(let n=0;n<3;n++)ring(m,bx,4+n*5,bz,4.24,n===2?.74:.34,c,true,20,.51)
     m.bar([bx,.5,bz],[bx,22,bz],1.24,steel)
    }else{
     ring(m,bx,2,bz,6,1.5,white,true,24,4)
     ring(m,bx,3.75,bz,5.76,1.87,0x37e6fb,true,24,.84)
     for(let n=0;n<10;n++)m.bar([bx,14,bz],[bx+cos(n*.628)*5,3,bz+sin(n*.628)*5],.27,0x8df5ff)
    }
    block(bx,bz,night?4.5:6.6,night?4.5:6.6)
   }else{
    if(night){
     block(bx,bz,w/2,d/2)
     nightTower(m,bx,bz,w-.18,d-.18,h,style,c)
     frontage(m,detail,bx,bz,w,d,sx,sz,brand,hero)
    }else{
     spire(m,bx,bz,min(w,d)*.49,h,style%3,c,sx)
     rotunda(m,detail,bx,bz,w,d,style,c)
    }
   }
   // Street furniture stays in the verge, leaving the 26 m traffic lane open.
   const lx=cx-sx*14.05,lz=cz-sz*14.05
   signal(detail,lx,lz,sx,sz)
   block(lx,lz,.17,.17)
   for(let n of [29,47]){
    if(n===47&&!near&&rand()<.43)continue
    const ax=cx-sx*n,az=cz-sz*n
    lamp(detail,lx,az,sx,0);lamp(detail,ax,lz,0,sz)
    block(lx,az,.13,.13);block(ax,lz,.13,.13)
   }
   const kerb=night?0x4e4d67:0xebf4f6
   detail.box(lx+sx*.97,.056,cz-sz*35,.34,.112,42,kerb)
   detail.box(cx-sx*35,.056,lz+sz*.97,42,.112,.34,kerb)
   if(!night){
    const tx=cx-sx*15.55,tz=cz-sz*38
    blossom(detail,tx,tz);block(tx,tz,1.61,1.81)
    if(near||rand()>.38){
     const px=cx-sx*38,pz=cz-sz*15.55
     blossom(detail,px,pz);block(px,pz,1.61,1.81)
    }
   }
  }
  const walls=m.finish(),trim=detail.finish()
  zones.push({x,z,walls,trim})
 }

 // High rail and angular viaducts, all with drivable clearance.
 const works=cell()
 function rail(z,h){
  works.box(0,h,z,1460,1.15,5.24,steel)
  works.box(0,h-.55,z,1460,.61,3.52,dark)
  for(let s of sides){
   works.box(0,h+.58,z+s*1.45,1460,.38,.35,dark)
   works.box(0,h,z+s*2.72,1460,.19,.15,night?0xff3d8c:0x42faff)
  }
  for(let x=-660;x<700;x+=120){
   for(let s of sides){
    works.bar([x+s*30,h-9,z],[x+s*17,h-.41,z],2.27,steel)
    works.bar([x+s*30,h-9,z],[x+s*43,h-.41,z],1.68,steel)
   }
  }
  const shuttle=cell()
  for(let i=-2;i<=2;i++){
   const x=i*15.42
   shuttle.box(x,2.46,0,15.21,3.14,3.63,night?0x79396f:0xe8faff)
   shuttle.box(x,2.61,0,14.91,1.33,3.67,white,.77,windows(16,3))
   shuttle.box(x,1.58,0,15.27,.24,3.74,night?0xff9962:0x25bcec)
  }
  const train=shuttle.finish()
  train.position.set(0,h,z)
  vehicles.push({train,offset:rand()*1400,speed:rand()>.5?36:-27})
 }
 for(let z of [-395,night?-92:-211,275,515])rail(z,night?17:25)
 const z=-120
 if(night){
  // A pair of suspended walkways frame the central interchange.
  for(let dz of [-24,24]){
   const h=dz>0?11.5:28
   works.box(0,h,z+dz,48,4.74,5.43,dark)
   works.box(0,h,z+dz,47,3.51,5.56,white,.78,windows(47,4))
   for(let i=-21;i<21;i+=3.5)works.bar([i,h-1.84,z+dz+2.86],[i+3.5,h+1.84,z+dz+2.86],.29,dark)
   for(let side of sides)works.box(0,h+side*2.28,z+dz,48,.2,5.94,side>0?0xff3b79:0x3deaff)
   works.quad([-8,h-1.61,z+dz+3],[8,h-1.61,z+dz+3],[8,h+1.61,z+dz+3],[-8,h+1.61,z+dz+3],white,banners(0))
  }
 }else{
  for(let dz of [-30,0,30]){
   ring(works,0,23,z+dz,20.8,2.82,0xf5feff,false,64,2.5,-.63,PI+.63)
   ring(works,0,23,z+dz,19.19,.45,0x28ecff,false,64,.48,-.63,PI+.63)
   ring(works,0,23,z+dz,22.30,.27,0x418cb8,false,64,.49,-.53,PI+.53)
   for(let s of sides){
    works.bar([s*17,11,z+dz],[s*19,16,z+dz],2.04,edge)
    works.bar([s*17,11,z+dz],[s*28,0,z+dz+24*(dz>0?1:-1)],2.29,edge)
   }
  }
 }
 const accent=night?0xff2c7b:0xff9928
 // Landmark towers, orbital platforms and a central floating reactor.
 for(let [px,pz,y,r] of [[-240,-240,71,34],[360,-360,90,47],[360,240,49,34],[-360,360,77,39],[0,-120,65,23]]){
  ring(works,px,y,pz,r,4.2,steel,true,56,4)
  ring(works,px,y+.68,pz,r+2.27,.34,accent,true,56,.52)
  ring(works,px,y-1.26,pz,r+2.21,.27,neon[1],true,56,.24)
  for(let i=0;i<12;i++){
   const a=i*PI/6
   works.bar([px+r*cos(a),y,pz+r*sin(a)],[px+r*.4*cos(a),y+14,pz+r*.4*sin(a)],1.1,edge)
  }
  ring(works,px,y+14,pz,r*.41,2.9,edge,true,40,2.4)
  if(px===-240||px===-360)for(let s of sides){
   works.bar([px+s*r*.22,y+14,pz],[px,y+132,pz],1.72,edge)
   for(let l=0;l<3;l++)ring(works,px,y+35+l*20,pz,10-l*2,1.14,neon[l],true,24,1)
  }
 }
 // Each destination has its own silhouette at street level, below the towers.
 const moving=cell()
 if(night){
  for(let j=0;j<12;j++){
   const a=j*PI/6
   for(let i=0;i<12;i++){
    const pt=t=>[360+32*cos(a)*cos(t*PI/24),10+25*sin(t*PI/24),-360+32*sin(a)*cos(t*PI/24)]
    works.bar(pt(i),pt(i+1),.51,j%2?0xfd56e6:0xab54ff)
   }
  }
  for(let i=0;i<5;i++)ring(works,360,12+5*i,-360,32*cos(Math.asin((2+5*i)/25)),.42,i%2?0x9054ff:0xe67eff,true,48,.52)
  // A suspended broadcast wheel over the west boulevard.
  for(let j=0;j<23;j++){
   const x=(j-11)*.67,h=2+cos(j*.74)*1.56+sin(j*.56)
   moving.box(x,0,0,.33,h,.35,j%2?0x3dfaff:0xff51a1)
  }
  ring(moving,0,0,0,8.42,.45,0xfb489a,false,48,.46)
  ring(moving,0,0,0,9.27,.27,0x30cfff,false,48,.41)
  for(let i=0;i<9;i++){
   const y=8.25+i*1.04
   works.bar([340,y,212],[380,y,212],.21,i%2?0x53f6fd:0xff3485)
   for(let s of sides)works.bar([360+s*17,y,212],[360+s*17,y,268],.16,i%2?0x5177fc:0xfb2684)
  }
 }else{
  // A tracking array and two revolving solar wings over satellite square.
  for(const s of sides){
   moving.box(9*s,0,0,16,.32,.45,edge)
   for(let i=0;i<4;i++){
    moving.box(s*(5+i*3.1),0,0,3.1,7,.42,steel)
    moving.box(s*(5+i*3.1),0,0,2.9,6.73,.46,0xa3cdff,1,windows(9,16))
   }
  }
  moving.box(0,0,0,6.8,5.4,5.2,edge)
  moving.box(0,0,0,4.6,3.7,5.7,0x0f4368)
  ring(moving,0,0,3.1,1.63,.45,0x24ecff,false,32,.46)
  for(let i=0;i<3;i++){
   const h=9+i*3.3
   ring(works,-240,h,-240,20-i,1.45,edge,true,40,1.2)
   ring(works,-240,h+.52,-240,20-i,.66,0x48f4ff,true,40,.52)
  }
  // Recessed plaza fountains never intersect the drivable crossing.
  for(let sx of sides)for(let sz of sides){
   const px=360+18*sx,pz=240+18*sz
   ring(works,px,.41,pz,2.48,.42,edge,true,18,.82)
   ring(works,px,.84,pz,1.25,2.48,0x43dfff,true,20,.08)
   for(let i=0;i<8;i++){
    const a=i*PI/4
    const pt=t=>[px+cos(a)*t*2.1,.83+19.6*t*(1-t),pz+sin(a)*t*2.1]
    for(let j=0;j<8;j++)works.bar(pt(j/8),pt((j+1)/8),.104,j%2?0x62f4ff:0xd4ffff)
   }
   block(px,pz,2.64,2.64)
  }
 }
 // Port gantries straddle both lanes and leave the crossing itself clear.
 for(let k of [-36,36]){
  const z=360+k
  works.box(-360,13,z,46,2.27,5,steel)
  works.box(-360,11.87,z,45,.28,5.05,accent)
  for(let s of sides){
   works.bar([-360+18*s,0,z],[-360+13*s,15,z],1.92,steel)
   works.bar([-360+17*s,0,z],[-360+12*s,15,z],.21,neon[1])
   block(-360+18*s,z,1.4,1.07)
   for(let j=0;j<5;j++)works.bar([-360+s*(15+j),14,z],[-360+s*(16+j),12,z],.47,accent)
  }
 }
 const landmark=moving.finish()
 landmark.position.set(night?-240:360,night?20:19,night?-240:-360)
 // Passenger skimmers travel above the boulevard along dedicated corridors.
 const air=[]
 if(!night){
  const body=cell()
  const profile=[[-5.1,.05,.5,.7],[-3.3,.14,.89,1.48],[.78,.12,.96,1.28],[2.48,.07,.77,1.11],[5.76,-.36,.25,.47],[6.29,-.38,.047,.066]]
  for(let k=0;k<profile.length-1;k++)for(let j=0;j<10;j++){
   const pt=(i,s)=>{
    const [x,y,r,w]=profile[i],a=s*PI/5
    return [x,y+cos(a)*r,sin(a)*w]
   }
   const color=j===4||j===5?0x224361:j===3||j===6?0x4078a3:j===1||j===8?0x0a2342:white
   body.quad(pt(k,j),pt(k+1,j),pt(k+1,j+1),pt(k,j+1),color)
  }
  for(let side of sides){
   const p=(x,y,z)=>[x,y,z*side]
   body.quad(p(-3.1,1.26,.52),p(.94,1.25,.46),p(2.81,.5,.95),p(-3.68,.65,1.15),0x07385b)
   body.quad(p(-3.4,.17,1.16),p(1.6,.29,1),p(-1.55,.54,4.7),p(-3.22,.41,4.67),edge)
   body.quad(p(-3.05,.41,4.64),p(-1.55,.52,4.69),p(-3.83,1.92,4.86),p(-4.29,1.95,4.86),0x2963a4)
   body.bar(p(-4.24,1.92,4.86),p(-3.01,.67,4.73),.19,0xff9242)
   body.box(...p(-1,-.08,2.98),4.3,.57,.83,0x103154)
   body.box(...p(-2,.37,2.98),2.37,.29,.91,edge)
   body.box(...p(-3.32,-.08,2.98),.39,.44,.72,0x20edff)
   body.bar(p(-3.36,-.08,2.98),p(-5.44,-.1,2.98),.18,0x49e2ff)
   for(let n=0;n<4;n++)body.bar(p(-2.94+n*.32,.11,3.44),p(-3.21+n*.32,-.31,3.44),.112,0xff9d3a)
   body.bar(p(-3.51,-.23,1.46),p(3.3,-.16,1.04),.17,0x29dbff)
  }
  body.box(-1.12,1.23,0,4.35,.16,.94,steel)
  body.box(-1.09,.81,0,4.28,.87,.88,0x0b3453)
  body.box(-5.12,0,0,.18,.58,1.29,0x27edff)
  const original=body.finish()
  for(let i=-5;i<=5;i++){
   if(i===-2||i===-1)continue
   const ship=i?original.clone():original
   if(i)scene.add(ship)
   ship.position.z=i*120+7
   const speed=i%2?-22:24
   ship.rotation.y=speed<0?PI:0
   air.push({ship,speed,offset:i?rand()*1350:716})
  }
 }
 works.finish();finishLights();trees?.finish()
 const phases=signals.map(m=>m.finish())
 return {
  beforeRender:tarmac.beforeRender,dispose:tarmac.dispose,
  update(dt,time,player){
   const {x,z,yaw}=player
   tarmac.driver.set(x,z,sin(yaw),-cos(yaw))
   phases[0].visible=time%18<9
   phases[1].visible=!phases[0].visible
   landmark.rotation.y=night?time*.43:.58*sin(time*.38)
   for(const {ship,speed,offset} of air){
    ship.position.x=((time*speed+offset)%1460+1460)%1460-730
    ship.position.y=11.72+.62*cos(time*1.96+offset)
    ship.visible=abs(ship.position.z-z)<320&&abs(ship.position.x-x)<360
   }
   for(const tile of zones){
    const d=(tile.x-x)**2+(tile.z-z)**2
    tile.walls.visible=d<650*650
    tile.trim.visible=d<237*237
   }
   for(const v of vehicles)v.train.position.x=((time*v.speed+v.offset)%1480+1480)%1480-740
  }
 }
}
