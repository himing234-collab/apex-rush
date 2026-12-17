import * as T from 'three'
// [zenith, low sky, horizon, mist density, sun, elevation, azimuth, cloud, ambient, key power]
const air=[
 [0x080625,0x421862,0x503468,.00355,0xd9bcfc,.33,-.23,0xaa64ef,1.48,1.93],
 [0x1045aa,0x4ca5ec,0xb3e0f9,.00236,0xfff1d8,.46,.48,0xfffaff,1.93,2.47],
 [0x22396d,0xe09979,0xffcb8a,.00165,0xffcd80,.14,-.29,0xffc497,1.56,2.64],
 [0x030625,0x19316a,0x567cb3,.00164,0xc6ecff,.28,.43,0x75bbf5,1.37,1.85],
 [0x150f28,0x88272f,0xf17950,.00198,0xffb468,.19,-.42,0x391c31,1.5,2.15],
 [0x093d92,0x4ea3e8,0xf6d3b1,.00156,0xffdfad,.58,.46,0xfff6ef,1.59,2.84],
 [0x1173ac,0x97dcdf,0xceddbb,.00224,0xffecae,.42,-.38,0xfffee2,1.66,2.4],
 [0x38277e,0xfd82b3,0xffc4ad,.00145,0xffc79b,.118,.28,0xffd8bc,1.64,2.2],
 [0x061d58,0x378cd7,0xc3e6fa,.00162,0xfff8eb,.38,-.36,0xedf9ff,1.83,2.7]
]
export function makeAtmosphere(renderer,scene,id,photo){
 const [top,mid,low,density,sun,alt,az,cloud,ambient,power]=air[id]
 const C=v=>new T.Color(v),dir=new T.Vector3(az,alt,-1).normalize()
 const uniforms={top:C(top),mid:C(mid),low:C(low),sun:C(sun),cloud:C(cloud),dir,world:id,photo}
 for(const key in uniforms)uniforms[key]={value:uniforms[key]}
 const shader=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms,
 vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec3 v;
 uniform vec3 top,mid,low,sun,cloud,dir;
 uniform float world;uniform sampler2D photo;
 float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){
  vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
 }
 float fbm(vec2 p){
  float sum=0.,amp=.52;
  for(int i=0;i<6;i++){sum+=amp*noise(p);p=mat2(1.65,1.23,-1.23,1.65)*p+vec2(5.3,7.8);amp*=.5;}
  return sum;
 }
 void main(){
  vec3 r=normalize(v);float h=max(r.y,0.),d=max(0.,dot(r,dir)),az=atan(r.x,-r.z);
  vec3 col=mix(low,mid,1.-exp(-h*6.8));
  col=mix(col,top,smoothstep(.04,.93,pow(h,.7)));
  float night=float(world==0.||world==3.);
  float flare=pow(d,11.)*.24+pow(d,75.)*.25+pow(d,380.)*.56+pow(d,1800.)*1.17;
  col+=sun*flare*mix(1.,.21,night);
  if(world==3.||world==7.||world==0.){
    vec2 sky=vec2(az,asin(r.y))*390.;
    float star=hash(floor(sky));
    col+=smoothstep(.994,1.,star)*max(0.,1.-3.3*length(fract(sky)-.5))*smoothstep(.12,.53,h)*1.72;
  }
  if(world==1.||world==7.){
   vec3 place=normalize(vec3(-.33,.32,-1.));
   vec2 plane=vec2(dot(r,normalize(cross(place,vec3(0,1,0)))),dot(r,normalize(cross(normalize(cross(place,vec3(0,1,0))),place))));
   plane=mat2(.94,-.342,.342,.94)*plane;
   float radius=world==1.?.19:.108;
   plane/=radius;
   float circle=length(plane);
   float ring=length(plane*vec2(1.,5.3));
   if(dot(r,place)>0.){
    float edge=1.-smoothstep(.993,1.008,circle);
    float bands=noise(vec2(plane.y*26.,2.));
    float shade=clamp(dot(vec3(plane,sqrt(max(0.,1.-circle*circle))),vec3(.82,.42,.25)),0.,1.);
    col+=vec3(.56,.73,.81)*(pow(shade,.7)*(.68+.32*bands)+.23*pow(min(1.,circle),7.))*edge;
    if(circle>1.||plane.y<0.)col+=vec3(.64,.74,.82)*(.25+.7*noise(vec2(ring*72.,2.)))*smoothstep(1.25,1.36,ring)*(1.-smoothstep(2.1,2.17,ring))*(.4+.6*step(.06,abs(ring-1.58)));
   }
  }
  if(world==3.){
   for(int j=0;j<3;j++){
    float f=float(j),x=az+f*1.62;
    float height=.26+.06*f+.08*sin(5.*x)+.045*sin(9.*x)+.022*sin(x*13.);
    float u=h-height,ray=.35+.4*noise(vec2(x*135.,1.))+.35*noise(vec2(x*612.,3.));
    float glow=exp(-max(u,0.)*9.)*smoothstep(-.035,.025,u)*ray*(.43+.57*sin(x*3.));
    col+=mix(vec3(.02,.97,.67),vec3(.43,.12,.97),smoothstep(.03,.23,u))*glow;
   }
  }
  col+=sun*(1.-smoothstep(.019,.022,length(r-dir)))*(night>.5?.9:3.3);
  vec2 p=vec2(r.x*1.15,r.z)/(h+.055)*1.87+world*85.;
  float a=fbm(p*.76),b=fbm(p*1.9);
  float n=a*.78+b*.22;
  float w=smoothstep(world==4.?.33:.46,.74,n)*smoothstep(.025,.22,h);
  vec3 vapor=mix(cloud*.57,cloud*1.22,smoothstep(.43,.7,a+.11*(1.-b)));
  col=mix(col,vapor,w*(night>.5?.16:.83));
  if(world==2.||world==7.||world==4.){
    float xx=1.-abs(mod(.34+az*.59,2.)-1.);
    vec3 clouds=texture2D(photo,vec2(xx,.24+min(h*.99,.753))).rgb;
    float amt=smoothstep(.02,.21,h)*(1.-smoothstep(.6,.87,h));
    col=mix(col,clouds*(world==4.?vec3(.85,.29,.15):vec3(1.,.76,.89)),amt*(world==4.?.48:.46));
  }
  if(r.y<0.)col=mix(low,low*.12,smoothstep(.0,.31,-r.y));
  gl_FragColor=vec4(col,1.);
 }`})
 // Bake once. Both the clear coat and the salt flats sample the same sky.
 const cube=new T.WebGLCubeRenderTarget(512,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const dome=new T.Scene(),shell=new T.Mesh(new T.BoxGeometry(5,5,5),shader)
 dome.add(shell)
 const eye=new T.CubeCamera(.1,10,cube)
 eye.update(renderer,dome)
 shell.geometry.dispose();shader.dispose()
 scene.background=scene.environment=cube.texture
 scene.environmentIntensity=id===0?2.2:1.05
 scene.fog=new T.FogExp2(low,density)
 const hemi=new T.HemisphereLight(id===0?0xc4c9ff:id===3?0xacd1ff:0xe9f2ff,id===0?0x741b69:id===6?0x6a815d:0x997f93,ambient)
 const key=new T.DirectionalLight(id===0?0x73e8ff:sun,power)
 key.position.copy(dir)
 const fill=new T.DirectionalLight(id===0?0xff5cbf:id===3?0x6ffff0:0xb1cfff,id===0?2.23:1.01)
 fill.position.set(1,.62,.57)
 scene.add(hemi,key,fill)
 return cube
}

export function weather(scene,id,rand){
 const rain=id===0||id===6,snow=id===3||id===8,sparks=id===4,sand=id===2
 if(!rain&&!snow&&!sparks&&!sand)return
 const n=rain?1250:800
 const points=new Float32Array(n*(rain?6:3))
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(points,3))
 const color=sparks?0xff9635:sand?0xffcc89:rain?0x9dd2ff:0xffffff
 const opts={color,transparent:true,depthWrite:false,opacity:rain?.18:sand?.47:.8}
 const mesh=rain?new T.LineSegments(geometry,new T.LineBasicMaterial(opts)):new T.Points(geometry,new T.PointsMaterial({...opts,size:snow?.066:.058}))
 mesh.frustumCulled=false;scene.add(mesh)
 const seeds=Float32Array.from({length:n*3},()=>rand()*72)
 return (time,p)=>{
  const mod=(a,n)=>a-n*Math.floor(a/n)
  for(let i=0;i<n;i++){
   let j=i*(rain?6:3)
   let x=mod(seeds[i*3]+(sand?11:rain?3:1.6)*time-p.x,72)-36
   let y=mod(seeds[i*3+1]+(rain?-23:snow?-2:sand?-.34:2.1)*time-p.y,sand?6:26)-2
   let z=mod(seeds[i*3+2]-p.z,72)-36
   points[j]=x;points[j+1]=y;points[j+2]=z
   if(rain){points[j+3]=x-.11;points[j+4]=y+.82;points[j+5]=z}
  }
  mesh.position.set(p.x,p.y,p.z)
  geometry.attributes.position.needsUpdate=true
 }
}
