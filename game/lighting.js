import * as T from 'three'
import {seeded} from './race.js'

export function canvas(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);return c
}
export function tex(c){
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
export function environment(img){
 const rng=seeded(8)
 const env=tex(canvas(2048,1024,(g,w,h)=>{
  g.fillStyle='#728bcb';g.fillRect(0,0,w,h)
  g.drawImage(img,0,115,w/2,480)
  g.drawImage(img,w/2,115,w/2,480)
  for(let x=0;x<w;){
   const y=300+rng()*215,b=16+50*rng()
   if(rng()>.3){
    g.fillStyle=['#121525','#232842','#292436'][Math.floor(rng()*3)];g.fillRect(x,y,b,600-y)
    for(let j=0;j<b;j+=6)for(let k=y+3;k<540;k+=9){
     if(rng()>.58){g.fillStyle=rng()>.3?'#fbb484':'#fff';g.fillRect(x+j,k,4,5)}
    }
    g.fillStyle=rng()>.4?'#ffbe82':'#d9edff';g.fillRect(x,y,3,560-y)
   }
   x+=b+7
  }
  g.fillStyle='#222133';g.fillRect(0,554,w,h)
  for(let i=0;i<18;i++){g.fillStyle=i%2?'#ffffff':'#ffa976';g.fillRect(rng()*w,254+rng()*180,42+rng()*240,3+rng()*13)}
 }))
 env.mapping=T.EquirectangularReflectionMapping;return env
}

export function makeSky(map){
 const material=new T.ShaderMaterial({
  depthWrite:false,depthTest:false,
  uniforms:{photo:{value:map},mode:{value:0}},
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=vec3(position.xy/projectionMatrix[0][0],-1.);
    ray.y=position.y/projectionMatrix[1][1];
    ray = ray * mat3(viewMatrix);
    gl_Position=vec4(position.xy,1.,1.);
   }`,
  fragmentShader:`
   varying vec3 ray;
   uniform sampler2D photo;
   uniform float mode;
   void main(){
    vec3 dir=normalize(ray);
    float a=atan(dir.x,-dir.z);
    a=mix(a,sign(a)*2.6666667,smoothstep(2.1,3.14159265,abs(a)));
    float u=0.40+a*.375;
    u=1.-abs(mod(u,2.)-1.);
    float v=0.156+asin(dir.y)*1.23;
    vec3 c=texture2D(photo,vec2(u,clamp(v,.002,.998))).rgb;
    c=mix(c,vec3(.12,.16,.35),smoothstep(.95,1.35,v));
    c=mix(c,vec3(.051,.046,.125),1.-smoothstep(-.02,.14,v));
    if(mode==1.){
      float l=dot(c,vec3(.34,.5,.16));
      c=mix(vec3(.023,.061,.18)*(.4+2.*l)+l*vec3(.29,.56,.96),
            vec3(.95,.53,.37),smoothstep(.21,.82,l)*.94);
      c+=vec3(.54,.61,.68)*smoothstep(.51,.94,l);
    }
    if(mode==2.)c=pow(c,vec3(1.35,1.31,.98))*vec3(.31,.215,.60)+vec3(.009,.012,.045);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
 mesh.frustumCulled=false;mesh.renderOrder=-10;return mesh
}

export function makeSea(){
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{tick:{value:0},cool:{value:0}},
  vertexShader:`
  varying vec3 pos;
  void main(){
   pos=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }`,
  fragmentShader:`
  varying vec3 pos;
  uniform float tick,cool;
  float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float noise(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  void main(){
   vec3 ray=pos-cameraPosition;
   float dist=length(ray);
   vec2 uv=pos.xz*vec2(.45,1.6);
   float n=.55*noise(uv+vec2(tick*.18,tick*.23))+.29*noise(uv*2.3-vec2(.32,.82)*tick)+.16*noise(uv*4.1);
   float light=pow(max(0.,dot(normalize(ray.xz),normalize(vec2(.14,-1.)))),37.);
   vec3 base=mix(vec3(.064,.052,.151),vec3(.013,.064,.143),cool);
   vec3 sheen=mix(vec3(.54,.152,.095),vec3(.134,.406,.63),cool);
   vec3 c=base+sheen*pow(n,2.)*.81+light*(vec3(.46,.24,.103)*n+smoothstep(.63,.78,n)*1.7);
   c+=vec3(.45,.56,.65)*smoothstep(.77,.84,n);
   c=mix(c,mix(vec3(.50,.233,.276),vec3(.226,.337,.55),cool),smoothstep(78.,390.,dist));
   gl_FragColor=vec4(c,1.-smoothstep(134.,414.,dist));
   #include <colorspace_fragment>
  }`
 })
 const sea=new T.Mesh(new T.PlaneGeometry(1100,1100),material)
 sea.rotation.x=-Math.PI/2
 return sea
}

export function roadMaterial(map,ref){
 map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.anisotropy=8
 return new T.ShaderMaterial({
 side:T.DoubleSide,
 uniforms:{tar:{value:map},mirror:{value:ref},drive:{value:new T.Vector3()},size:{value:new T.Vector2()},mode:{value:0},end:{value:3600},car:{value:new T.Vector2()}},
 vertexShader:`
 varying vec2 road;
 varying float dist;
 void main(){
   road=uv;
   vec4 mv=modelViewMatrix*vec4(position,1.);
   dist=-mv.z;
   gl_Position=projectionMatrix*mv;
 }`,
 fragmentShader:`
 uniform sampler2D tar,mirror;
 uniform vec2 size,car;
 uniform vec3 drive;
 uniform float mode,end;
 varying vec2 road;
 varying float dist;
 float line(float x,float w){
  float f=max(.001,fwidth(x)*.62); return 1.-smoothstep(w-f,w+f,abs(x));
 }
 void main(){
   vec2 st=gl_FragCoord.xy/size;
   vec2 t=road/5.2;
   float dirt=texture2D(tar,t).g;
   float wet=texture2D(tar,t*.25).g;
   float grain=texture2D(tar,t*2.).g;
   float x=abs(road.x),s=road.y;
   float lane=abs(mod(x+2.,4.)-2.);
   float wheels=smoothstep(.15,.65,abs(lane-1.14));
   float rip=(grain-.23)*.46+(dirt-.23)*.67+(wet-.23)*.36;
   vec2 q=vec2(st.x,1.-st.y)+vec2(.07,.25)*rip;
   float blur=clamp(.5-st.y,.0,.5)*.067+.001;
   vec3 b=texture2D(mirror,q).rgb*.4;
   b+=texture2D(mirror,q+vec2(.001,blur)).rgb*.2;
   b+=texture2D(mirror,q-vec2(.001,blur)).rgb*.2;
   b+=texture2D(mirror,q+vec2(.0,blur*2.)).rgb*.1;
   b+=texture2D(mirror,q-vec2(.0,blur*2.)).rgb*.1;
   float fres=clamp(.22+st.y*.64,.22,.72);
   float reflectance=clamp((1.37-1.8*wet)*(1.65-2.75*dirt)*(.78+wheels*.25),.15,1.21);
   vec3 color=vec3(.027,.028,.049)*(dirt*4.2+grain*1.6)*(.46+.43*wheels) + b*fres*reflectance;
   float divider=line(lane,.085)*(1.-smoothstep(6.,6.1,x));
   float dash=line(mod(s+6.,12.)-6.,1.94);
   float outer=line(x-8.,.113);
   float shoulder=line(x-8.35,.055);
   float l=max(divider*dash,outer);
   float ss=min(abs(s-29.),abs(s-end));
   float check=line(ss,.95)*mod(floor((x+.0)*2.)+floor(ss*2.),2.);
   l=max(l,check);
   float paint=clamp(.61+1.8*(dirt-.25),.3,.98);
   color+=vec3(1.,.83,.72)*paint*l*.67+vec3(1.,.49,.04)*shoulder*paint;
   float dots=line(mod(s+3.,6.)-3.,.065)*line(lane,.067);
   color+=dots*vec3(1.,.66,.32);
   float pool=(1.-smoothstep(0.,14.,abs(mod(s+19.,38.)-19.)))*smoothstep(2.,8.,x);
   color+=vec3(.09,.036,.012)*pool;
   color*=1.-.7*smoothstep(8.1,8.95,x);
   vec2 local=road-car;local.y*=-1.;
   local=mat2(cos(drive.x),-sin(drive.x),sin(drive.x),cos(drive.x))*local;
   float fire=exp(-pow(abs(abs(local.x)-.71)*3.5,2.)-abs(local.y-3.07)*1.09);
   color+=vec3(.015,.36,1.)*fire*reflectance*drive.y;
   if(mode==2.){
    float lamps=smoothstep(1.5,3.,-local.y)*(1.-smoothstep(3.,20.,-local.y));
    float width=1.39-local.y*.225;
    color+=vec3(.21,.23,.31)*lamps*(1.-smoothstep(0.,width,abs(local.x)));
   }
   float red=exp(-pow(abs(abs(local.x)-.65)*3.,2.)-abs(local.y-2.46)*1.12);
   color+=vec3(.35,.001,.003)*red*reflectance*drive.z;
   float d=length(vec2(local.x/1.18,local.y/2.5));
   color*=smoothstep(.6,1.25,d)*.85+.15;
   if(mode==1.)color*=vec3(.79,.98,1.18);
   if(mode==2.){
    color*=vec3(.82,.79,1.);
    float tunnel=smoothstep(2192.,2212.,s)*(1.-smoothstep(2828.,2848.,s));
    vec3 edge=road.x>0.?vec3(.015,.59,1.):vec3(1.,.018,.23);
    color+=edge*tunnel*(.07+.11*wet)*smoothstep(4.5,9.,x);
    color+=edge*tunnel*.27*line(x-8.55,.085);
   }
   color=mix(color,(mode==2.?vec3(.13,.13,.28):mode==1.?vec3(.226,.337,.55):vec3(.54,.24,.28)),smoothstep(90.,450.,dist)*.67);
   gl_FragColor=vec4(color,1.);
   #include <colorspace_fragment>
 }`})
}

