import * as T from 'three';
import {fitWear} from '../game/wear.js';

// Sol Bay A01. Dimensions are in metres, the centreline runs along -Z.
export function makeCar(red=false){
  const root=new T.Group(), chassis=new T.Group();
  root.add(chassis);
  const PI=Math.PI, TAU=PI*2, {sin,cos,abs,max,min,pow}=Math, sides=[-1,1];
  const clamp=x=>max(0,min(1,x)), mix=(a,b,t)=>a+(b-a)*t, smooth=t=>clamp(t)**2*(3-2*clamp(t));
  const material=(roughness,metalness,options={})=>new T.MeshStandardMaterial({roughness,metalness,vertexColors:true,side:T.DoubleSide,...options});
  const paint=new T.MeshPhysicalMaterial({color:0xffb500,metalness:.39,roughness:.18,clearcoat:.96,clearcoatRoughness:.105,vertexColors:true,side:T.DoubleSide});
  const glass=material(.118,.61,{envMapIntensity:.88});
  const black=material(.41,.32), steel=material(.205,.82), rubber=material(.74,.045);
  const lamp=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  const brake=lamp.clone();
  const nearBlack=0x0c0d13, graphite=0x282735, tint=0x071020, chrome=0xc5c4ca, white=0xffffff;
  let batches=new Map();
  const tmpColor=new T.Color();
  // Pack painted panels and trim by finish so details do not add draw calls.
  function put(m,g,c=white,wrap=null){
    let b=batches.get(m);
    if(!b){b={positions:[],normals:[],colors:[],uvs:[],indices:[]};batches.set(m,b)}
    const p=g.attributes.position;
    if(wrap){
      for(let i=0;i<p.count;i++) p.setZ(i,wrap(p.getX(i),p.getZ(i)));
    }
    if(!g.attributes.normal)g.computeVertexNormals();
    const n=g.attributes.normal, u=g.attributes.uv, base=b.positions.length/3;
    tmpColor.set(c);
    for(let i=0;i<p.count;i++){
      b.positions.push(p.getX(i),p.getY(i),p.getZ(i));
      b.normals.push(n.getX(i),n.getY(i),n.getZ(i));
      b.colors.push(tmpColor.r,tmpColor.g,tmpColor.b);
      if(m.map)b.uvs.push(u?.getX(i)||0,u?.getY(i)||0);
    }
    if(g.index)for(const j of g.index.array)b.indices.push(j+base);
    else for(let j=0;j<p.count;j++)b.indices.push(j+base);
    g.dispose();
  }
  function pack(parent){
    for(const [m,b] of batches){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3));
      g.setAttribute('color',new T.Float32BufferAttribute(b.colors,3));
      if(m.map)g.setAttribute('uv',new T.Float32BufferAttribute(b.uvs,2));
      g.setIndex(b.indices);
      const mesh=new T.Mesh(g,m);
      mesh.castShadow=!m.isMeshBasicMaterial;
      parent.add(mesh);
    }
    batches.clear();
  }
  function grid(m,c,nu,nv,point){
    const pos=[],idx=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      pos.push(...point(i/nu,j/nv));
      if(j&&i){let k=pos.length/3-1;idx.push(k-nu-2,k-nu-1,k,k,k-1,k-nu-2)}
    }
    let g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);put(m,g,c);
  }
  function box(m,c,x,y,z,w,h,l,rx=0,ry=0,rz=0,wrap=null){
    put(m,new T.BoxGeometry(w,h,l).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),c,wrap)
  }
  function oval(m,c,x,y,z,w,h,l){
    put(m,new T.SphereGeometry(1,16,8).scale(w,h,l).translate(x,y,z),c);
  }
  function drum(m,c,x,y,z,r,d,axis='z',wrap=null,seg=(r>.03?28:8)){
    let g=new T.CylinderGeometry(r,r,d,seg);
    if(axis==='z')g.rotateX(PI/2);
    if(axis==='x')g.rotateZ(PI/2);
    put(m,g.translate(x,y,z),c,wrap)
  }
  function ring(m,c,x,y,z,r,w,axis='z',wrap=null){
    let g=new T.TorusGeometry(r,w,5,r>.16?40:32);
    if(axis==='x')g.rotateY(PI/2);
    put(m,g.translate(x,y,z),c,wrap);
  }
  function line(m,c,pts,r=.004,samples=0){
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    put(m,new T.TubeGeometry(curve,samples||max(4,pts.length),r,4,false),c);
  }
  function fin(m,c,x,d,outline){
    let shape=new T.Shape(outline.map(([y,z])=>new T.Vector2(-z,y)));
    let g=new T.ExtrudeGeometry(shape,{depth:d,bevelThickness:.002,bevelSize:.002,bevelSegments:1});
    put(m,g.rotateY(PI/2).translate(x-d/2,0,0),c);
  }
  function curve(points){
    const slope=i=>(points[i+1][1]-points[i][1])/(points[i+1][0]-points[i][0]);
    const tangent=i=>i===0?slope(0):i===points.length-1?slope(i-1):slope(i-1)*slope(i)<=0?0:2/(1/slope(i-1)+1/slope(i));
    return x=>{
      let i=0;
      while(i<points.length-2 && x>points[i+1][0])i++;
      const [a,b]=points[i],[c,d]=points[i+1],t=clamp((x-a)/(c-a));
      return mix(b,d,smooth(t))+(tangent(i)*(1-t)-tangent(i+1)*t)*t*(1-t)*(c-a);
    };
  }
  const nose=-2.255, tail=2.235;
  const W=curve([[nose,.926],[-2.02,.983],[-1.398,1.037],[-.48,.95],[.22,.95],[1.378,1.06],[1.99,1.019],[tail,.97]]);
  const H=curve([[nose,.646],[-2.01,.72],[-1.41,.791],[-.93,.84],[0,.868],[.5,.878],[1.37,.928],[2.09,.97],[tail,.955]]);
  const axles=[-1.395,1.36];
  const archDist=z=>min(abs(z-axles[0]),abs(z-axles[1]));
  const cut=z=>{const d=archDist(z);return d<.401?.356+Math.sqrt(.401**2-d*d):mix(.356,.145,smooth((d-.401)/.047))};
  const swell=z=>smooth(1-archDist(z)/.78);
  const rear=(x,z)=>z-.118*x**4;
  const front=(x,z)=>z+.202*x**4;
  const bend=(x,z)=>z+(.202*smooth((-z-1.78)/.475)-.118*smooth((z-1.81)/.425))*x**4;
  const edge=z=>max(H(z)-.097,cut(z)+.038);
  function deck(a,z){
    let t=abs(a),x=a*W(z);
    const y=H(z)-.017*t*t+(.024+.079*swell(z))*smooth((t-.602)/.29);
    return [x,mix(y,edge(z),1-Math.sqrt(max(0,1-clamp((t-.82)/.18)**2))),bend(x,z)];
  }
  function flank(s,v,z){
    let h=mix(edge(z),cut(z),v);
    let pinch=(1-swell(z))*(.051*smooth((v-.08)/.68))*(1-smooth((v-.84)/.16))*smooth((1.86-abs(z))/.66);
    let x=s*(W(z)-pinch+.014*sin(PI*v)*smooth((2.231-abs(z))/.19));
    return [x,h,bend(x,z)]
  }
  grid(paint,white,52,72,(u,v)=>deck(2*u-1,mix(nose,tail,v)));
  for(const s of sides){
    grid(paint,white,9,186,(u,v)=>flank(s,u,mix(nose,tail,v)));
    for(const zc of axles){
      const lip=(u,v)=>{
        const t=PI*(u-.5), z=zc+sin(t)*(.405+.038*v);
        return [s*(W(z)+.013+.021*sin(PI*v)),.35+cos(t)*(.405+.053*v),z];
      };
      grid(paint,white,52,4,lip);
      grid(black,nearBlack,52,1,(u,v)=>{let [x,y,z]=lip(u,0);return [x-s*.42*v,y,z]});
      box(black,nearBlack,s*.642,.41,zc,.037,.627,.95);
      for(let i=0;i<9;i++){
        let [x,y,z]=lip(i/8,.71);
        drum(steel,0x47434b,x,y,z,.006,.012,'x',null,8);
      }
      grid(paint,white,52,1,(u,v)=>{let [x,y,z]=lip(u,1);return [x-s*.031*v,y,z]});
      for(const sign of sides)grid(paint,white,4,5,(u,v)=>{
        let [x,y,z]=lip(sign===1?1:0,u);
        return [x-s*.023*v,mix(y,.143,v),z+sign*.048*v];
      });
    }
    // Rocker sill and door seam.
    box(black,nearBlack,s*.938,.125,0,.146,.051,1.965);
    box(paint,white,s*.954,.168,.011,.097,.048,1.835);
    line(black,nearBlack,[-.779,-.53,.2,.57,.602].map(z=>[s*(W(z)+.003),edge(z),z]),.003);
    for(const z of [-.799,.602])line(black,nearBlack,[0,.2,.4,.6,.8,.98].map(v=>flank(s,v,z-v*.051)),.003);
    oval(black,nearBlack,s*(W(.421)+.001),.695,.421,.014,.028,.083);
    oval(paint,white,s*(W(.421)+.011),.699,.419,.019,.015,.081);
    for(let j=0;j<3;j++)box(black,nearBlack,s*(W(-.81+j*.049)+.007),.489,-.81+j*.049,.011,.188,.022,.33,s*.15);
  }
  box(black,nearBlack,0,.155,0,1.668,.128,4.218);
  // Roof and arched, inset glazing.
  const roofH=curve([[-1.07,.831],[-.853,1.002],[-.428,1.246],[-.263,1.293],[.08,1.315],[.418,1.303],[.668,1.254],[1.366,.975],[1.542,.916]]);
  const roofW=curve([[-1.07,.848],[-.754,.755],[-.25,.659],[.164,.651],[.576,.677],[1.394,.799],[1.542,.828]]);
  function roof(a,z){
    const t=abs(a),x=roofW(z)*a;
    return [x,roofH(z)-.039*t*t-.027*t**9,z-.063*a*a*cos((z+.94)*PI/2.46)];
  }
  for(const [m,c,z0,z1] of [[glass,tint,-1.07,-.387],[paint,white,-.387,.552],[glass,tint,.552,1.542]]){
    grid(m,c,32,15,(u,v)=>roof(2*u-1,mix(z0,z1,v)));
  }
  for(const z of [-.387,.552])line(black,nearBlack,Array.from({length:21},(_,i)=>roof(i/10-1,z)),.006);
  for(const s of sides){
    const sideGlass=(u,z)=>{
      const [x,y,d]=roof(s,z);
      return [mix(x,s*(.861+.013*z),u)+s*.009*sin(u*PI),mix(y,H(z)-.023,u),d+u*.025];
    };
    for(const [m,c,z0,z1] of [[paint,white,-1.07,-.873],[glass,tint,-.873,.336],[black,nearBlack,.336,.403],[glass,tint,.403,.742],[paint,white,.742,1.542]]){
      grid(m,c,4,18,(u,v)=>sideGlass(u,mix(z0,z1,v)));
    }
    const arr=Array.from({length:51},(_,i)=>mix(-1.063,1.494,i/50));
    line(paint,white,arr.map(z=>roof(s,z)),.028);
    line(black,nearBlack,arr.map(z=>roof(s*.943,z)),.006);
    for(const z of [-.873,.742])line(black,nearBlack,[0,.25,.5,.75,1].map(v=>sideGlass(v,z)),.011);
    line(black,nearBlack,arr.slice(4,36).map(z=>sideGlass(.926,z)),.008);
    line(black,nearBlack,[[s*.823,.87,-.712],[s*.945,.916,-.721],[s*1.027,.936,-.718]],.025);
    oval(paint,white,s*1.029,.947,-.736,.128,.073,.096);
    oval(black,nearBlack,s*1.039,.947,-.684,.122,.066,.066);
    oval(steel,0x405169,s*1.04,.947,-.665,.112,.055,.052);
    line(black,nearBlack,Array.from({length:14},(_,i)=>deck(s*.626,mix(nose,-.976,i/13))),.004);
    for(let j=0;j<5;j++){
      let z=-1.63+j*.075;
      box(black,nearBlack,s*.392,H(z)+.006,z,.284,.017,.056,-.13);
    }
  }
  for(let j=0;j<8;j++){
    let z=.691+j*.082;
    line(black,0x1d1823,Array.from({length:10},(_,i)=>roof((i/9-.5)*1.812,z)),.00145);
  }
  // Wrapped nose and tail surfaces. Each ring uses its own depth profile.
  function end(m,c,wrap,w0,w1,y0,y1,z0,z1){
    grid(m,c,56,1,(u,v)=>{
      const x=(u*2-1)*mix(w0,w1,v);
      return [x,mix(y0,y1,v),wrap(x,mix(z0,z1,v))];
    });
  }
  for(const [z,wrap,dh] of [[tail,rear,.838],[nose,front,.526]]){
    grid(paint,white,52,1,(u,v)=>{
      let [x,y,d]=deck(u*2-1,z);
      return [x,mix(y,dh,v),d+(z>0?.008:-.009)*v*(1-(2*u-1)**8)]
    });
    end(paint,white,wrap,W(z),W(z),.26,dh,z,z);
    end(black,nearBlack,wrap,W(z),W(z),.097,.286,z,z);
  }
  grid(glass,0x17111b,44,14,(u,v)=>{
    const x=(2*u-1)*(.942-.076*(2*v-1)**6);
    return [x,.621+.27*v+.006*x*x,rear(x,2.251-.004*v)];
  });
  grid(paint,white,64,12,(u,v)=>{
    const x=(2*u-1)*(.978+.016*sin(v*PI));
    return [x,.302+.31*v,rear(x,2.246+.052*sin(v*PI)**.54)];
  });
  end(paint,white,rear,.978,.972,.602,.632,2.265,2.248);
  end(black,nearBlack,rear,.968,.968,.612,.62,2.265,2.265);
  end(black,nearBlack,rear,.964,.983,.118,.298,2.278,2.269);
  end(black,graphite,rear,.958,.964,.091,.118,2.284,2.278);
  end(black,nearBlack,rear,.982,.97,.29,.312,2.273,2.273);
  end(black,nearBlack,rear,.851,.822,.891,.897,2.252,2.252);
  for(const s of sides){
    grid(paint,white,9,12,(u,v)=>{
      let x=s*(.966+.031*sin(v*PI)-.012*u);
      return [x,.303+.316*v,rear(x,mix(2.173,2.246+.052*sin(v*PI)**.54,u))];
    });
  }
  // Four concentric ruby LED lamps, smoked housings, radial ticks.
  const auraMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{brightness:{value:.54}},
    vertexShader:'varying vec2 t;void main(){t=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 t;uniform float brightness;void main(){float d=length(t); float a=pow(max(0.,1.-d),2.)+.47*exp(-pow(abs(d-.31)*9.,2.));gl_FragColor=vec4(1.,.024,.004,a*brightness);}'
  });
  for(const s of sides){
    for(const [offset,r] of [[.752,.119],[.488,.106]]){
      const x=s*offset, y=.767;
      drum(black,nearBlack,x,y,2.251,r+.011,.018,'z',rear);
      ring(steel,0x837480,x,y,2.262,r+.002,.005,'z',rear);
      drum(glass,0x700421,x,y,2.263,r,.015,'z',rear);
      ring(brake,0xff0022,x,y,2.275,r*.827,.014,'z',rear);
      ring(brake,0xff2436,x,y,2.286,r*.884,.003,'z',rear);
      ring(brake,0xbe001e,x,y,2.276,r*.577,.003,'z',rear);
      drum(glass,0x240e18,x,y,2.276,r*.535,.012,'z',rear);
      ring(steel,0x76313e,x,y,2.283,r*.442,.004,'z',rear);
      for(let i=0;i<32;i++){
        let a=i*TAU/32;
        box(lamp,0xffaaa1,x+cos(a)*r*.82,y+sin(a)*r*.82,2.291,.012,.007,.005,0,0,a,rear);
      }
      const halo=new T.Mesh(new T.PlaneGeometry(r*5.38,r*5.38),auraMat);
      halo.position.set(x,y,rear(x,2.299));halo.rotation.y=s*.46*offset**3;
      halo.renderOrder=2;chassis.add(halo);
    }
    // Twin blade emblem and inset corner reflectors.
    box(steel,chrome,s*.023,.772,2.257,.014,.074,.016,0,0,s*.61);
    box(steel,chrome,s*.041,.746,2.258,.056,.008,.014);
    grid(black,nearBlack,16,6,(u,v)=>{
      let x=s*(.781+(.113-.021*(2*v-1)**6)*(2*u-1));
      return [x,.369+.062*v,rear(x,2.302)];
    });
    grid(lamp,0xc8012a,16,1,(u,v)=>{
      let x=s*(.682+.198*u);
      return [x,.406+.012*v,rear(x,2.305)];
    });
    for(let i=0;i<5;i++) box(steel,0x494857,s*(.698+i*.041),.388,2.307,.008,.018,.009,0,0,-.32*s,rear);
    line(black,nearBlack,Array.from({length:13},(_,i)=>{
      const z=mix(1.296,tail,i/12),x=s*mix(.715,.838,i/12);
      return deck(x/W(z),z);
    }),.0022);
    // Dark diffuser, rolled titanium exhaust lips.
    const x=s*.713;
    drum(black,nearBlack,x,.226,2.228,.121,.088,'z',rear);
    drum(steel,0x787887,x,.226,2.254,.095,.154);
    drum(black,0x030104,x,.226,2.332,.084,.005);
    ring(steel,0xbac9ee,x,.226,2.331,.09,.008);
    ring(steel,0x4b71a1,x,.226,2.324,.095,.004);
    for(const a of [.198,.364,.514,.923]){
      fin(black,graphite,s*a,.018,[[.073,1.746],[.058,2.328],[.211,2.297],[.263,1.746]]);
    }
    box(black,nearBlack,s*.934,.119,1.997,.138,.052,.413,0,s*-.074);
    box(black,nearBlack,s*.938,.193,1.977,.122,.124,.321,0,s*-.064);
    box(paint,white,s*.938,.281,1.977,.122,.084,.321,0,s*-.064);
  }
  box(black,nearBlack,0,.925,2.247,.388,.026,.019);
  box(brake,0xff2440,0,.925,2.258,.36,.012,.007);
  box(black,nearBlack,0,.221,2.283,.36,.073,.021);
  for(let i=-6;i<=6;i++)box(lamp,0xa30621,.022*i,.225,2.297,.015,.021,.01);
  // Embossed dark Sol Bay vanity plate.
  box(black,nearBlack,0,.457,2.297,.569,.227,.049);
  box(steel,0x9396a7,0,.456,2.325,.535,.2,.012);
  let plate=document.createElement('canvas');plate.width=768;plate.height=280;
  const p=plate.getContext('2d');
  p.fillStyle='#10141f';p.fillRect(0,0,768,280);p.textAlign='center';p.textBaseline='middle';
  p.fillStyle='#ffbf36';p.font='italic 900 43px Arial';p.fillText('S O L   B A Y',384,42);
  p.fillStyle='#f0ede4';p.font='900 158px Arial';p.fillText(red?'RUSH 07':'APEX 01',384,160,650);
  p.fillStyle='#a1aeba';p.font='bold 22px Arial';p.fillText('A P E X    /    R U S H',384,256);
  const tag=new T.CanvasTexture(plate);tag.colorSpace=T.SRGBColorSpace;tag.anisotropy=4;
  put(new T.MeshBasicMaterial({map:tag}),new T.PlaneGeometry(.512,.184).translate(0,.456,2.333));
  for(const s of sides)for(const j of sides) drum(steel,chrome,s*.238,.456+j*.077,2.335,.006,.006,'z',null,8);
  // Cambered GT wing with raised endplates, carbon struts and yellow accents.
  const foil=(u,v)=>[u*1.069,1.206+.035*u*u+.036*v+.011*sin(v*PI),1.882+.292*v+.066*u*u];
  grid(black,graphite,32,8,(u,v)=>foil(2*u-1,v));
  grid(black,nearBlack,32,8,(u,v)=>{let [x,y,z]=foil(2*u-1,v);return [x,y-.021-.02*sin(v*PI),z]});
  for(const v of [0,1])grid(black,nearBlack,32,1,(u,t)=>{let [x,y,z]=foil(2*u-1,v);return [x,y-.021*t,z]});
  for(const s of sides){
    const x=.57*s;
    box(black,nearBlack,x,.97,2.016,.112,.039,.292);
    fin(black,graphite,x,.037,[[.968,2.076],[1.203,1.909],[1.203,1.955],[.97,2.122]]);
    fin(black,graphite,x,.037,[[.969,1.893],[1.202,2.063],[1.202,2.107],[.97,1.943]]);
    for(const v of [0,1]) drum(steel,chrome,x,1.011+v*.15,2.087,.008,.008);
    fin(black,nearBlack,s*1.064,.026,[[1.122,2.056],[1.246,1.873],[1.312,1.965],[1.355,2.315],[1.115,2.276]]);
    for(let j=0;j<2;j++)drum(steel,0x6b737a,s*1.08,1.215+.04*j,2.027+.174*j,.009,.009,'x',null,8);
    box(black,graphite,s*1.064,1.237,2.302,.028,.226,.011,.153);
  }
  // Projector lamps and low split grille.
  grid(paint,white,40,12,(u,v)=>{
    const x=(u*2-1)*(.914+.048*sin(v*PI));
    return [x,.122+.493*v,front(x,-2.265-.07*sin(PI*v)**.48)];
  });
  for(const s of sides){
    grid(paint,white,10,16,(u,v)=>{
      let x=s*(.914+.048*sin(v*PI)-.005*u);
      return [x,.122+.493*v,front(x,mix(-2.144,-2.265-.07*sin(PI*v)**.48,u))];
    });
  }
  grid(glass,0x151a24,56,10,(u,v)=>{
    let x=(u*2-1)*(.895-.026*(2*v-1)**6);
    return [x,.436+.155*v,front(x,-2.341+.028*v)];
  });
  grid(black,nearBlack,40,8,(u,v)=>{
    const x=(2*u-1)*(.571-.052*v-.017*(2*v-1)**4);
    return [x,.119+.233*v,front(x,-2.344)];
  });
  end(black,graphite,front,.988,.99,.087,.129,-2.388,-2.388);
  grid(black,nearBlack,44,1,(u,v)=>{
    const x=(u*2-1)*.99;
    return [x,.128,front(x,mix(-2.388,-2.095,v))];
  });
  for(const s of sides){
    for(const x of [.484,.664,.821]){
      drum(steel,chrome,s*x,.513,-2.326,.064,.022,'z',front);
      drum(glass,0x112f44,s*x,.513,-2.338,.057,.018,'z',front);
      ring(lamp,0xe1f6ff,s*x,.513,-2.347,.046,.006,'z',front);
    }
    grid(lamp,0xe8fbff,18,1,(u,v)=>{
      let x=s*mix(.418,.876,u);
      return [x,.579+.01*v,front(x,-2.322)];
    });
    box(lamp,0xff8722,.889*s,.509,-2.34,.022,.089,.011,0,0,0,front);
    grid(black,nearBlack,12,6,(u,v)=>{
      const x=s*(.743+.023*v+(2*u-1)*(.127-.017*(2*v-1)**4));
      return [x,.134+.178*v,front(x,-2.348)];
    });
    for(let i=0;i<3;i++)box(black,graphite,s*.762,.168+.051*i,-2.361,.235,.012,.015,0,0,0,front);
    box(black,nearBlack,s*.925,.107,-2.027,.124,.041,.32);
  }
  for(let i=0;i<5;i++)box(steel,0x575d66,0,.155+i*.041,-2.362,.983,.014,.009);
  pack(chassis);
  const setWear=fitWear(chassis,paint);
  // One shared rolling assembly, mirrored using local frames.
  const proto=new T.Group();
  drum(rubber,0x15151b,-.037,0,0,.349,.205,'x',null,52);
  grid(rubber,0x15151b,48,3,(u,v)=>[.065+.067*v,.348*cos(TAU*u),.348*sin(TAU*u)]);
  grid(rubber,0x15151b,48,3,(u,v)=>[.152,(.274+v*.052)*cos(TAU*u),(.274+v*.052)*sin(TAU*u)]);
  for(const s of sides)ring(rubber,0x191a21,s*.126,0,0,.326,.03,'x');
  ring(rubber,0x282831,.154,0,0,.321,.003,'x');
  drum(black,nearBlack,0,0,0,.286,.158,'x');
  grid(black,nearBlack,48,2,(u,v)=>[.08+.073*v,.28*cos(TAU*u),.28*sin(TAU*u)]);
  ring(steel,0x736d73,.153,0,0,.285,.011,'x');
  ring(steel,0x494144,.149,0,0,.268,.007,'x');
  drum(steel,0x575661,.104,0,0,.228,.021,'x');
  drum(black,nearBlack,.118,0,0,.116,.017,'x');
  for(let i=0;i<40;i++){
    let a=i*TAU/40,r=.18+.025*(i%2);
    drum(black,nearBlack,.117,r*cos(a),r*sin(a),.007,.007,'x',null,6);
  }
  for(let j=0;j<5;j++){
    let a=j*TAU/5;
    for(const d of sides){
      const b=a+d*.118;
      box(steel,0x4c4547,.158,.166*cos(b),.166*sin(b),.029,.235,.027,a+d*.214);
    }
    drum(steel,chrome,.177,.044*cos(a),.044*sin(a),.008,.01,'x',null,8);
  }
  drum(steel,0x433939,.149,0,0,.067,.053,'x');
  drum(black,nearBlack,.176,0,0,.031,.01,'x');
  pack(proto);
  const wheels=[];
  for(const s of sides)for(const z of axles){
    const steering=new T.Group(), wheel=proto.clone();
    steering.position.set(s*(z<0?.886:.911),.356,z);
    steering.rotation.z=s*.023;
    wheel.scale.x=s;
    steering.add(wheel);
    root.add(steering);
    wheels.push({steering,wheel,front:z<0});
    box(black,0xeb2616,s*.127,0,.176,.024,.198,.087);
    pack(steering);
  }
  const jets=[];
  const jet=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,opacity:.8,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,toneMapped:false});
  jet.forceSinglePass=true;
  for(const [radius,length,c] of [[.079,.98,0x252eff],[.066,.68,0x0cbaff],[.052,.42,0x8feaff],[.041,.265,white]]){
    grid(jet,c,16,9,(u,v)=>{
      let r=radius*(1-v)**.71*(1+.11*sin(v*TAU*2.44));
      return [r*cos(u*TAU),r*sin(u*TAU),v*length];
    });
  }
  let plume=new T.Group();pack(plume);
  for(const s of sides){
    const flame=plume.clone();
    flame.position.set(s*.713,.226,2.334);chassis.add(flame);jets.push(flame);
  }
  function update(dt,speed,steer,braking,nitro,time){
    const damping=1-Math.exp(-dt*10), turn=steer*min(1,speed/17);
    chassis.rotation.z=mix(chassis.rotation.z,.029*turn,damping);
    chassis.rotation.x=mix(chassis.rotation.x,braking&&speed>1?-.012:nitro?.008:0,damping);
    chassis.position.y=.002*clamp(speed/22)*sin(time*44);
    for(const w of wheels){
      w.wheel.rotation.x=(w.wheel.rotation.x-speed*dt/.356)%TAU;
      if(w.front) w.steering.rotation.y=mix(w.steering.rotation.y,-steer*.29,damping);
    }
    brake.color.setScalar(braking?2.5:.94);
    auraMat.uniforms.brightness.value=braking?1.07:.525;
    for(let i=0;i<2;i++){
      jets[i].visible=!!nitro;
      jets[i].scale.z=.91+.19*sin(124*time+i)+.11*sin(63*time);
      jets[i].rotation.x=.031*sin(51*time+i*3);
    }
  }
  update(0,0,0,false,false,0);
  return {root,update,setWear,chassis,paint,wheels,lamp,brake,auraMat,setColor(hex){paint.color.set(hex)}};
}
