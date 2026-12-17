import * as T from 'three'

// HDR frame shared by the paddock and the race. Keep the bloom pyramid below 1/16 of the pixel count.
export function makeLens(r){
 const hdr=r.extensions.has('EXT_color_buffer_float')
 const type=hdr?T.HalfFloatType:T.UnsignedByteType
 const target=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{type,depthBuffer,generateMipmaps:false})
 const full=target(true),b1=target(),b2=target(),b3=target()
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),q=new T.Mesh(new T.PlaneGeometry(2,2))
 q.frustumCulled=false
 function shader(args,src){
  return new T.ShaderMaterial({
   depthWrite:false,depthTest:false,
   uniforms:Object.fromEntries(Object.entries(args).map(([k,value])=>[k,{value}])),
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:'varying vec2 v;'+src
  })
 }
 const bright=shader({tex:full.texture},`uniform sampler2D tex;
 void main(){
  vec2 k=.83/vec2(textureSize(tex,0));
  vec3 c=texture2D(tex,v-k).rgb+texture2D(tex,v+k).rgb+texture2D(tex,v+vec2(k.x,-k.y)).rgb+texture2D(tex,v-vec2(k.x,-k.y)).rgb;
  gl_FragColor=vec4(max(min(c*.25,vec3(2.4))-vec3(1.15),0.),1.);
 }`)
 const blur=shader({tex:b1.texture,dir:new T.Vector2()},`uniform sampler2D tex;uniform vec2 dir;
 void main(){
  vec3 c=texture2D(tex,v).rgb*.2;
  for(int i=1;i<=5;i++){
    float f=float(i);vec2 q=dir*(f*f*.62);
    c+=(texture2D(tex,v+q).rgb+texture2D(tex,v-q).rgb)*(.123-.014*f);
  }
  gl_FragColor=vec4(c,1.);
 }`)
 const finish=shader({tex:full.texture,bloom:b3.texture,lens:b2.texture,time:0,speed:0,jet:0,hurt:0,exposure:1,flare:0,aspect:1},`
 uniform sampler2D tex,bloom,lens;uniform float time,speed,jet,hurt,exposure,flare,aspect;
 float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){
  vec2 u=v-.5;float d=dot(u,u);
  float edge=smoothstep(.043,.41,d);
  float thrust=speed*speed;
  vec2 axis=(v-vec2(.5,.485));
  vec2 smear=axis*edge*(.003*thrust+.003*jet+.004*hurt);
  vec3 c=texture2D(tex,v).rgb;
  if(length(smear)>.0004){
   for(int k=1;k<5;k++)c+=texture2D(tex,v-smear*float(k)*.55).rgb;
   c*=.2;
  }
  vec3 glow=texture2D(bloom,v).rgb;
  c+=glow*.14;
  vec3 line=texture2D(lens,v+vec2(.026,0.)).rgb+texture2D(lens,v-vec2(.026,0.)).rgb;
  
  c*=exposure*(1.-.36*edge);
  c+=edge*vec3(.22,.025,.004)*hurt;
  if(jet>.04&&edge>.04){
   float k=atan(u.y,u.x*aspect)*201.,n=hash(vec2(floor(k),floor(time*29.)));
   c+=vec3(.048,.18,.31)*edge*jet*(.015+.55*smoothstep(.925,1.,n)*max(0.,1.-abs(fract(k)-.5)*2.));
  }
  c=max(c-.003,0.);
  c=clamp((c*(1.59*c+.285))/(c*(1.85*c+.974)+.272),0.,1.);
  c=pow(c,vec3(.484,.487,.49));
  float L=dot(c,vec3(.22,.68,.1));
  c=mix(vec3(L),c,1.065);
  c+=vec3(.006,.013,.028)*(1.-L);
  c+=.014*(hash(gl_FragCoord.xy+time)-.5);
  c=mix(c,vec3(.80,.99,1.),flare);
  gl_FragColor=vec4(c,1.);
 }`)
 function pass(m,t){q.material=m;r.setRenderTarget(t);r.render(q,cam)}
 let useSamples
 return function render(scene,camera,{speed=0,jet=0,hurt=0,flare=0,exposure=1,time=0,quality=1}={}){
  const w=r.domElement.width,h=r.domElement.height,low=quality===0
  const samples=low||!hdr?0:2
  if(samples!==useSamples){full.dispose();full.samples=useSamples=samples}
  full.setSize(w,h)
  for(const b of [b1,b2,b3])b.setSize(Math.max(1,w>>2),Math.max(1,h>>2))
  r.setRenderTarget(full);r.render(scene,camera)
  pass(bright,b1)
  blur.uniforms.tex.value=b1.texture;blur.uniforms.dir.value.set(.0036,0);pass(blur,b2)
  blur.uniforms.tex.value=b2.texture;blur.uniforms.dir.value.set(0,.0031);pass(blur,b3)
  const u=finish.uniforms
  for(let [k,x] of Object.entries({time,speed,jet,hurt,exposure,flare,aspect:w/h}))u[k].value=x
  pass(finish,null)
 }
}

// Perspective-matched reflection, including any asymmetric composition shift.
export function mirrorPass(r,w=640){
 const target=new T.WebGLRenderTarget(w,Math.round(w*.5625),{depthBuffer:true})
 const mirror=new T.PerspectiveCamera(),dir=new T.Vector3()
 return {dispose:()=>target.dispose(),map:target.texture,draw(scene,cam,plane){
  mirror.copy(cam);mirror.position.y*=-1
  mirror.up.set(0,1,0).applyQuaternion(cam.quaternion)
  mirror.up.x*=-1;mirror.up.z*=-1
  if(mirror.view?.enabled){
   mirror.view.offsetY=mirror.view.fullHeight-mirror.view.height-mirror.view.offsetY
   mirror.updateProjectionMatrix()
  }
  cam.getWorldDirection(dir);dir.y*=-1;mirror.lookAt(dir.add(mirror.position))
  const prev=r.getRenderTarget();plane.visible=false
  r.setRenderTarget(target);r.render(scene,mirror)
  plane.visible=true;r.setRenderTarget(prev)
 }}
}
