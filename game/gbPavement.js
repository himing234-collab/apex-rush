import * as T from 'three'
import {mirrorPass} from './gbLens.js'

export function pavement({point,host,scene,track}){
 const {LAP,edge,jumps,id}=track
 const r=host.renderer,mirror=mirrorPass(r,720),actors=Array.from({length:9},()=>new T.Vector4())
 const planes=new T.Group(),vp=new T.Vector2()
 const m=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{tar:{value:host.road.uniforms.tar.value},actors:{value:actors},ref:{value:mirror.map},wet:{value:0},screenSize:{value:vp},haze:{value:scene.fog.color}},
  vertexShader:`varying vec2 p;varying vec3 P;void main(){P=position;p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D tar,ref;uniform float wet;uniform vec3 haze;
  uniform vec2 screenSize;uniform vec4 actors[9];varying vec2 p;varying vec3 P;
  float strip(float a,float r){float e=max(.001,fwidth(a)*.61);return 1.-smoothstep(r-e,r+e,abs(a));}
  float sq(float a){return a*a;}
  void main(){
   float s=p.y;float x=p.x;float l=abs(x);float d=distance(cameraPosition,P);
   float width=12.;
   ${jumps.map(q=>`if(s>=${q+60}.&&s<${q+130}.)width=7.+5.*(s-${q+60}.)/70.;`).join("")}
   float edge=l-width;
   vec2 st=gl_FragCoord.xy/screenSize;
   float grain=texture2D(tar,p*.254).g-.18;
   float patchy=texture2D(tar,p*vec2(.67,.058)).r-.22;
   float grit=texture2D(tar,p*.87).g-.2;
   float g=grain+.57*grit+.37*patchy;
   float varnish=clamp(.97-1.65*g,.26,1.43);
   float lamp=exp(-sq(mod(s+12.,24.)-12.)*.024);
   float coil=smoothstep(850.,893.,s)*(1.-smoothstep(1309.,1357.,s));
   float canyon=smoothstep(1320.,1450.,s)*(1.-smoothstep(1900.,1980.,s));
   ${id?'coil=0.;canyon='+(id===4?'1.':'0.')+';':''}
   ${track.loops.map(q=>`coil=max(coil,smoothstep(${q-40}.,${q}.,s)*(1.-smoothstep(${q+400}.,${q+445}.,s)));`).join("")}
   float grime=abs(mod(x+1.8+.6*sin(s*.021),3.6)-1.8);
   vec3 c=mix(vec3(.029,.042,.066),vec3(.108,.07,.052),canyon)*(.8+2.17*g+.72*lamp);
   c*=1.-.49*strip(grime-.93,.188)*smoothstep(.02,.34,patchy+.16);
   float grid=abs(mod(x+2.9,5.8)-2.9);
   float b=mod(s+(x>0.?6.:0.),12.);
   float lanes=strip(grid-2.9,.063)*strip(mod(s,9.)-4.5,1.13);
   if((s<103.||s>${LAP-100}.)&&l<11.5)lanes=max(lanes,max(strip(b-1.,.068)*step(grid,1.63),strip(grid-1.59,.067)*strip(b-1.63,.683)));
   if(l<11.72)c=mix(c,vec3(.44,.51,.55),lanes*(.75+g));
   if(coil>.02){
    float seam=max(strip(mod(s,4.),.04),strip(grid,.047));
    c=mix(c,vec3(.008,.017,.034),seam*coil);
    c+=coil*(strip(l-10.51,.108)+strip(l-10.16,.04))*vec3(.008,.97,1.86);
    c+=coil*.17*exp(-sq(l-10.28)) *vec3(.04,.87,1.);
   }
   if(edge>-.13){
    vec3 kerb=mix(vec3(.77,.037,.015),vec3(.78,.88,.97),step(1.66,mod(s,3.32)));
    c=mix(c,kerb*(g+.84),step(.15,edge));
    c=mix(c,vec3(.81,.9,.98),strip(edge,.104));
   }
   float line=min(abs(s),abs(s-${LAP}.));
   if(line<1.24)c=mix(vec3(.008,.014,.02),vec3(.9,.94,.97),mod(floor(x/.62)+floor((s+.25)/.62),2.));
   float q=1.-abs(normalize(cameraPosition-P).y);
   c+=vec3(.043,.072,.109)*pow(q,4.)*(.52+g)*(1.-canyon);
   if(wet>.001){
    vec2 uv=vec2(st.x,1.-st.y),dv=vec2(grit*.006+g*.008,(g*1.95+grit)*.044)*(.56+smoothstep(0.,12.,d));
    vec3 img=texture2D(ref,uv+dv).rgb*.57+texture2D(ref,uv+dv*1.72).rgb*.24+texture2D(ref,uv-dv).rgb*.19;
    c+=wet*img*(.05+.16*pow(q,4.))*varnish;
   }
   c+=(x>0.?vec3(.02,.205,.44):vec3(.43,.076,.01))*exp(-abs(edge+1.1)*.55)*varnish*(.18+lamp*.31);
   for(int i=0;i<9;i++){
    vec4 b=actors[i];vec2 k=p-b.xy;if(b.y>=0.)k.y-=${LAP}.*round(k.y/${LAP}.);
    if(abs(k.y)>19.)continue;
    float lat=abs(k.x-k.y*b.z);
    float light=smoothstep(1.8,3.38,k.y)*(1.-smoothstep(4.,17.,k.y))*(1.-smoothstep(.09,.88+max(0.,k.y)*.164,abs(lat-.68)));
    float red=exp(-sq(k.y+2.69)*.58-sq(lat-.64)*1.27);
    float jet=exp(-sq(k.y+3.74)*.64-sq(lat-.67)*2.35);
    c+=varnish*(light*vec3(.087,.148,.234)+red*vec3(.38,.008,.006)+jet*vec3(.027,.22,.81)*b.w);
    c*=.067+.933*smoothstep(.71,1.26,length(vec2(k.y/2.67,lat/1.26)));
   }
   gl_FragColor=vec4(mix(c,haze,1.-exp(-sq(.0048*d))),1.);
  }`
 })
 function surface(a,b){
  const pos=[],uv=[],idx=[]
  for(let s=a;s<=b;s++){
   const w=edge(s)+1.5
   for(let x of [-w,w]){pos.push(...point(s,x).toArray());uv.push(x,s)}
   let i=(s-a)*2;if(i)idx.push(i-2,i-1,i,i,i-1,i+1)
  }
  let geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx)
  planes.add(new T.Mesh(geo,m))
 }
 let start=0;for(const lip of jumps){surface(start,lip);start=lip+60}surface(start,LAP);scene.add(planes)
 reflect.dispose=mirror.dispose
 return reflect
 function reflect(race,cam){
  r.getDrawingBufferSize(vp)
  const s=race.p.s
  let wet=Math.max(0,Math.min(1,(882-s)/55,(s+70)/36))+Math.max(0,Math.min(1,(s-1940)/60))
  if(id)wet=id===2?.93:id===1?.66:0
  if(!host.quality)wet=0
  m.uniforms.wet.value=wet
  for(const a of race.cars)actors[a.i].set(a.x,a.finish||a.fall||a.air>1?-1000:a.s,(a.dx/Math.max(17,a.v))+(a.slip||0),+(a.boost||a.burst>0))
  if(wet>.001)mirror.draw(scene,cam,planes)
 }
}
