import * as T from 'three'
const vertexShader='varying vec2 st;void main(){gl_Position=vec4(position.xy,0.,1.);st=uv;}'
export function target(w,h,depthBuffer=false,samples=0){return new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer,samples})}
export function post(renderer,W,H,src,overlay){
 const accum=target(W,H),glow=target(W/4,H/4),bloom=target(W/4,H/4)
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),sq=new T.Mesh(new T.PlaneGeometry(2,2))
 sq.frustumCulled=false
 const create=(uniforms,shader,other={})=>new T.ShaderMaterial({uniforms:Object.fromEntries(Object.entries(uniforms).map(([k,v])=>[k,{value:v}])),depthWrite:false,depthTest:false,vertexShader,fragmentShader:'varying vec2 st;'+shader,...other})
 const add=create({image:src.texture,weight:1},'uniform sampler2D image; uniform float weight; void main(){gl_FragColor=vec4(min(texture2D(image,st).rgb,vec3(6.5))*weight,1.);}',{blending:T.AdditiveBlending,transparent:true})
 const horiz=create({image:accum.texture},`uniform sampler2D image;
 void main(){
 vec3 c=vec3(0.);
 for(int i=-12;i<=12;i++){
  float t=float(i)/12.;
  vec3 sampleCol=texture2D(image,st+vec2(t*.026,0.)).rgb;
  c+=max(sampleCol-.48,0.)*exp(-t*t*4.2)*.096;
 }
 gl_FragColor=vec4(c,1.);}`)
 const vert=create({image:glow.texture},`uniform sampler2D image;
 void main(){
 vec3 c=vec3(0.);
 for(int i=-12;i<=12;i++){
  float t=float(i)/12.;
  c+=texture2D(image,st+vec2(0.,t*.041)).rgb*exp(-t*t*4.2)*.096;
 }
 gl_FragColor=vec4(c,1.);}`)
 const comp=create({scene:accum.texture,depth:src.depthTexture,focus:1,dof:0,glow:bloom.texture,streak:glow.texture,ui:overlay,tick:0,level:1,flash:0,fast:0},`
 uniform sampler2D scene,glow,streak,ui;
 uniform float tick,level,flash,fast,dof,focus;uniform sampler2D depth;
 float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){
  vec2 delta=st-.5;
  float norm=length(delta);
  vec2 off=delta*(.00064+norm*norm*.0027);
  vec3 c=vec3(texture2D(scene,st+off).r,texture2D(scene,st).g,texture2D(scene,st-off).b);
  if(dof>0.){
   float z=texture2D(depth,st).r;
   float dist=.042*620./(620.-z*619.958);
   float coc=smoothstep(.29,1.,abs(dist-focus)/dist);
   if(coc>.02){
    vec2 u=vec2(.00238,.00425)*coc;
    vec3 total=c;
    for(int k=1;k<=13;k++){
     float angle=2.4*float(k);vec2 p=st+u*sqrt(float(k)/13.)*vec2(cos(angle),sin(angle));
     total+=texture2D(scene,p).rgb;
    }
    c=mix(c,total/14.,smoothstep(.02,.22,coc));
   }
  }
  vec3 halo=texture2D(glow,st).rgb;
  c+=halo*.64+texture2D(streak,st).rgb*.164;
  c*=vec3(1.05,1.01,1.064);
  float v=smoothstep(.29,.79,norm);
  c*=(1.-v*.48);
  c=max(vec3(0.),c-.007);
  c=c*(1.95*c+.38)/(c*(1.9*c+1.1)+.29);
  c=pow(c,vec3(.472))*.989+vec3(.004,.006,.019);
  if(fast>0.){
   vec2 axis=vec2(delta.x*1.76,delta.y);
   float len=length(axis),a=atan(axis.y,axis.x);
   float u=floor(a*314.);
   float n=hash(vec2(u,floor(tick*16.)));
   float lines=max(0.,.95-2.*abs(fract(a*314.)-.5))*smoothstep(.918,1.,n)*smoothstep(.36,.88,len)*fast;
   c+=vec3(.54,.78,1.)*lines*.68;
  }
  float grain=hash(gl_FragCoord.xy+fract(tick)*311.);
  c+=.027*(grain-.5);
  c=mix(c,vec3(.98,.95,.92),flash)*level;
  vec4 a=texture2D(ui,st);
  c=mix(c,a.rgb,a.a);
  gl_FragColor=vec4(c,1.);
 }`)
 const pass=(m,t)=>{sq.material=m;renderer.setRenderTarget(t);renderer.render(sq,cam)}
 return {
  add(j,n){renderer.autoClear=!j;add.uniforms.weight.value=1/n;pass(add,accum);renderer.autoClear=true},
  finish(t,level,flash,fast,focus,dof){
   pass(horiz,glow);pass(vert,bloom)
   let u=comp.uniforms;u.tick.value=t;u.level.value=level;u.flash.value=flash;u.fast.value=fast;u.focus.value=focus;u.dof.value=dof
   pass(comp,null)
  }
 }
}
