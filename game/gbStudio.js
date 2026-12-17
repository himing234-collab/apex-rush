import * as T from 'three'
import {makeRoamCar} from './roamCars.js'
import {mirrorPass} from './gbLens.js'
import {destinations} from './roamData.js'

export function garage(host,render){
 const r=host.renderer,scene=new T.Scene(),cam=new T.PerspectiveCamera(35,1,.07,110)
 const V=(...p)=>new T.Vector3(...p),C=(x,q=1)=>new T.Color(x).multiplyScalar(q)
 const {min,max,cos,sin,PI}=Math
 scene.background=C(0x0a141e)
 scene.fog=new T.FogExp2(0x12243e,.039)
 scene.environment=host.scene.environment
 scene.environmentIntensity=1.16
 const add=m=>(scene.add(m),m)
 function key(x,y,z,c,intensity){
  const d=add(new T.DirectionalLight(c,intensity));d.position.set(x,y,z)
  return d
 }
 key(-4,6,5,0xc7e3ff,2.7);key(2,3,-3,0xffecd5,2.1)
 const rim=key(3,1,-4,0x529bff,2.3)
 add(new T.HemisphereLight(0xcee7ff,0x5a699a,1.35))
 const beam=add(new T.PointLight(0xffe1bc,18,12,2))
 const tint=add(new T.PointLight(0x2690ff,16,11,2))
 tint.position.set(-4,1.25,-2)
 const back=add(new T.Group())
 const geo=new T.BoxGeometry(),mat=new T.MeshBasicMaterial()
 let buf=[]
 function box(x,y,z,w,h,d,co,q=1,a=0){
  const m=new T.Object3D();m.position.set(x,y,z);m.rotation.z=a;m.scale.set(w,h,d);m.updateMatrix()
  buf.push([m.matrix,C(co,q)])
 }
 const wall=0x11202e,metal=0x293e55,ink=0x060b13,cyan=0x13cde7,white=0xdaf6ff
 for(let j=0;j<24;j++){
  const x=j*1.5-17.25
  box(x,4,-10,1.484,8,.75,wall,.45+(j%3)*.065)
  box(x,6.85,-9.51,1.43,.089,.12,metal)
  box(x,7.28,-9.44,1.1,.059,.15,white,j%6===0?2:.37)
 }
 for(let j=0;j<12;j++){
  box(0,7.52,-11+j*2,33,.58,1.94,ink)
  box(0,7.2,-11+j*2,25,.1,.097,metal)
  for(let d of [-1,1])box(d*5,7.04,-11+j*2,6.31,.15,.72,white,j%2===0?4:.14)
 }
 for(let d of [-1,1]){
  for(let i=0;i<9;i++){
   let z=-8+i*2.9
   box(d*9.17,3.8,z,.26,8,.34,metal)
   box(d*8.87,3.8,z,.084,8,.112,white,i%3===2?4.1:.36)
   box(d*9.85,3.57,z,1,7.18,2.84,ink)
   for(let k=0;k<8;k++)box(d*9.27,1.94+k*.29,z,.12,.083,2.65,wall,1.19)
  }
  for(let i=0;i<3;i++){
   const z=-7+i*3.1
   box(8*d,3.54,z,1.18,7.7,.71,ink,.77,.34*d)
   box(7.48*d,3.54,z,.083,7.63,.2,cyan,3.44,.34*d)
   box(7.61*d,3.54,z,.063,7.63,.2,white,4.65,.34*d)
  }
  box(d*6,2.01,-9,2.82,4,.52,ink)
  for(let i=0;i<22;i++)box(d*6,.31+i*.166,-8.69,2.65,.034,.27,metal)
  for(let i=0;i<9;i++)box(d*6,.37+i*.09,-8.32,2.52,.04,.32,cyan,1.6)
  box(d*6.1,5.87,-8.81,2.87,.021,.22,white,4)
  box(d*4.58,2.45,-8.8,.13,4.4,.12,white,3.5)
  for(let i=0;i<2;i++)box(d*(3.4+i*.14),.008,0,.035,.01,23,i?white:cyan,i?.69:2.9)
 }
 box(0,5.04,-8.86,14.8,.139,.26,white,4.1)
 box(0,5.25,-8.9,15.2,.047,.23,cyan,2)
 box(0,.27,-8.88,14.8,.192,.35,cyan,3.45)
 box(0,.06,-8.5,21,.08,.45,ink)
 const bits=new T.InstancedMesh(geo,mat,buf.length)
 buf.forEach(([m,c],i)=>{bits.setMatrixAt(i,m);bits.setColorAt(i,c)});back.add(bits);buf=null
 const wallboard=document.createElement('canvas')
 wallboard.width=2048;wallboard.height=1024
 const ctx=wallboard.getContext('2d'),display=new T.CanvasTexture(wallboard)
 display.colorSpace=T.SRGBColorSpace
 const screen=new T.Mesh(new T.PlaneGeometry(8.86,4.42),new T.MeshBasicMaterial({map:display}))
 screen.position.set(0,2.62,-9.02);back.add(screen)
 const mirror=mirrorPass(r,912)
 const floor=new T.Mesh(new T.PlaneGeometry(50,50),new T.ShaderMaterial({
  uniforms:{ref:{value:mirror.map},tar:{value:host.road.uniforms.tar.value},vp:{value:new T.Vector2()},paint:{value:C(0x8355ff)},time:{value:0}},
  vertexShader:`varying vec3 p;void main(){vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
  fragmentShader:`uniform sampler2D ref,tar;uniform vec2 vp;uniform vec3 paint;varying vec3 p;uniform float time;
  float stripe(float s,float r){float w=max(fwidth(s),.001);return 1.-smoothstep(r-w,r+w,abs(s));}
  void main(){
   vec2 q=p.xz;vec2 st=gl_FragCoord.xy/vp;
   float r=length(q);
   float noise=texture2D(tar,q*.41).g-.2;
   float rough=texture2D(tar,q*vec2(1.7,.26)).g-.18;
   vec2 uv=vec2(st.x,1.-st.y)+vec2(.005*noise,.018*(rough+noise));
   vec3 f=texture2D(ref,uv).rgb*.29;
   for(int i=1;i<=3;i++){vec2 o=vec2(.00094,.0027)*float(i);f+=(texture2D(ref,uv+o).rgb+texture2D(ref,uv-o).rgb)*.08333;}
   vec2 t=abs(mod(q+1.5,3.)-1.5);
   vec3 c=vec3(.036,.055,.091)*(.81+noise*.48)*(.84+.64*exp(-r*.41));
   c+=f*(.21+.28*smoothstep(1.6,8.,r))*(1.-rough*.53);
   c*=1.-max(stripe(t.x,.009),stripe(t.y,.009))*.56;
   c+=paint*.094*exp(-pow(abs(r-2.1),2.)*1.5);
   float a=atan(q.y,q.x);
   c+=vec3(.135,.29,.39)*(stripe(r-3.24,.011)+stripe(r-3.36,.006));
   c+=vec3(.48,.83,1.)*stripe(r-3.29,.02)*step(.67,sin(a*6.+time*.28));
   c+=vec3(.24,.38,.44)*stripe(r-3.42,.054)*step(.79,sin(a*150.));
   c*=.078+.922*smoothstep(1.32,2.67,r);
   gl_FragColor=vec4(c,1.);
  }`}))
 floor.rotation.x=-PI/2;scene.add(floor)
 const probe=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,type:r.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType})
 const camera=new T.CubeCamera(.22,72,probe)
 camera.position.set(0,1,0)
 floor.visible=false;camera.update(r,scene);floor.visible=true
 scene.environment=probe.texture;scene.environmentIntensity=1.3
 let auto=0,model,code=-1,clock=0,offset=0,zoom=0,lift=0,trans=0
 const vehicles=[]
 const sprites=[]
 const thumb=new T.WebGLRenderTarget(300,142,{samples:2})
 const mini=new T.PerspectiveCamera(24,300/142,.1,64)
 mini.position.set(0,1.41,7.17);mini.lookAt(0,.69,0)
 const get=i=>vehicles[i]??=makeRoamCar(i)
 function thumbnail(i){
  if(sprites[i])return sprites[i]
  const obj=get(i).root
  const old=model?.root
  if(old)scene.remove(old)
  scene.add(obj);obj.rotation.y=1.98
  floor.visible=back.visible=false
  const bg=scene.background;scene.background=null
  const rgba=new Uint8Array(300*142*4)
  const alpha=r.getClearAlpha();thumb.texture.colorSpace=T.SRGBColorSpace;r.setClearAlpha(0)
  r.setRenderTarget(thumb);r.render(scene,mini)
  r.readRenderTargetPixels(thumb,0,0,300,142,rgba);r.setRenderTarget(null);r.setClearAlpha(alpha)
  floor.visible=back.visible=true;scene.background=bg
  scene.remove(obj);if(old)scene.add(old)
  const b=document.createElement('canvas');b.width=300;b.height=142
  const g=b.getContext('2d'),img=g.createImageData(300,142)
  for(let j=0;j<142;j++)img.data.set(rgba.subarray((141-j)*1200,(142-j)*1200),j*1200)
  g.putImageData(img,0,0)
  return sprites[i]=b.toDataURL()
 }
 function choose(i){
  if(code===i)return
  if(model)scene.remove(model.root)
  code=i;model=get(i);scene.add(model.root);trans=1;offset=0;lift=0
  const tintColor=['#8564ff','#2ecfff','#ffad26','#35eadf','#ff5321','#ff4b28','#bdff2d','#8aabff','#ff7138'][i]
  tint.color.set(tintColor);rim.color.set(tintColor)
  floor.material.uniforms.paint.value.set(tintColor)
  ctx.fillStyle='#051727';ctx.fillRect(0,0,2048,1024)
  ctx.save();ctx.translate(174,0);ctx.transform(1,0,-.185,1,0,0)
  for(let j=0;j<42;j++){
   ctx.fillStyle=j%2?'#10344b':'#14324c';ctx.fillRect(j*57-153,0,22,1024)
  }
  ctx.font='1000 1060px Inter, sans-serif';ctx.textAlign='center'
  ctx.lineWidth=14;ctx.strokeStyle=tintColor;ctx.globalAlpha=.8
  ctx.strokeText(destinations[i].model.split(' ')[1],939,897,1980)
  ctx.restore();display.needsUpdate=true
 }
 function draw(i,dt,active){
  choose(i)
  clock+=dt;trans*=Math.exp(-7*dt)
  const w=innerWidth,h=innerHeight,aspect=w/h,portrait=w<.98*h
  const hero=portrait?.49:.662
  const px=portrait?.902:.574
  cam.aspect=aspect
  cam.position.set(0,1.53+.22*cos(clock*.47)+lift,8.05+zoom+trans*.8)
  cam.lookAt(0,[2,6,8].includes(i)?.86:.665,0)
  cam.fov=2*Math.atan(max(3.16,5.32/(px*aspect))*.5/(8.05))*180/PI
  cam.setViewOffset(w,h,(.5-hero)*w,(.5-(portrait?.38:.457))*h,w,h)
  if(!active)auto+=(Math.sin(clock*.37)*.24-auto)*(1-Math.exp(-dt*4))
  model.root.rotation.y=2.169+auto+offset+.5*trans
  model.update(dt,{time:clock,steer:.29+.075*sin(clock),brake:true})
  beam.position.set(4.4*sin(clock*.61),4,3.2)
  r.getDrawingBufferSize(floor.material.uniforms.vp.value)
  floor.material.uniforms.time.value=clock
  mirror.draw(scene,cam,floor)
  render(scene,cam,{time:clock,exposure:.84,quality:host.quality})
 }
 return {draw,thumbnail,orbit:(dx,dy)=>{offset+=dx;lift=min(3.35,max(-.97,lift+dy))},reset:()=>{offset=0;lift=0;zoom=0},zoom:z=>zoom=min(1.41,max(-1.58,zoom+z))}
}
