import * as THREE from 'three';

// Body, trim, glass and emitters are batched separately. The entire fleet
// shares three sets of geometry and one material per paint color.
const cars = new Map(), paints = new Map();
const trim = new THREE.MeshStandardMaterial({
  vertexColors: true, metalness: .27, roughness: .45, envMapIntensity: .45
});
const glass = new THREE.MeshStandardMaterial({
  vertexColors: true, metalness: .65, roughness: .16, envMapIntensity: .59
});
const lights = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false});
const white = 0xffffff, carbon = 0x15161e, alloy = 0x9fa0a8, grating = 0x090a10;
const rubber = 0x15151a, tint = 0x182033, red = 0xff0f2e, lamp = 0xd5f6ff;

function batch() {
  const vertices = [], colors = [], indices = [], shade = new THREE.Color();
  // Sweep profile rings into a surface, retaining welded vertices on curved edges.
  function sweep(rows, color, side = 1) {
    const n = rows[0].length, base = vertices.length / 3;
    shade.set(color);
    for (const row of rows) {
      for (const v of row) {
        vertices.push(...v);
        colors.push(shade.r, shade.g, shade.b);
      }
    }
    for (let j = 1; j < rows.length; j++) {
      for (let k = 1; k < n; k++) {
        const i = base + (j-1)*n + k-1;
        if (side > 0) indices.push(i,i+n,i+1, i+1,i+n,i+n+1);
        else indices.push(i,i+1,i+n, i+1,i+n+1,i+n);
      }
    }
  }
  function box(x,y,z,w,h,d,c) {
    const a = x-w/2, b = x+w/2, e = y-h/2, f = y+h/2, g = z-d/2, k = z+d/2;
    for (const [m, n, s] of [[a,b,1],[b,a,-1]]) {
      const zz = s === 1 ? k : g, yy = s === 1 ? f : e;
      sweep([[[m,f,zz],[n,f,zz]],[[m,e,zz],[n,e,zz]]],c);
      sweep([[[m,yy,g],[n,yy,g]],[[m,yy,k],[n,yy,k]]],c);
      sweep([[[n,f,g],[n,e,g]],[[n,f,k],[n,e,k]]],c,s);
    }
  }
  function finish() {
    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
  return {sweep,box,finish};
}

function sculpt(kind) {
  const coupe = kind === 0, hatch = kind === 1;
  const pick = (a,b,c) => coupe ? a : hatch ? b : c;
  const l = pick(2.28,2.08,2.35), w = pick(1.03,.91,.985);
  const wheelZ = pick(1.37,1.32,1.44), r = pick(.337,.321,.369);
  const sill = pick(.144,.185,.252);
  const body = batch(), parts = batch(), window = batch(), leds = batch();

  // z, half breadth, waist, roof height, half roof width, crown material,
  // side material. Short rings at each pillar give the windows clean borders.
  const profile = pick([
    [-l,.887,.558,.57,.68,0,0],[-2.22,.94,.61,.603,.7,0,0],
    [-1.85,1.004,.742,.67,.72,0,0],[-1.36,1.02,.803,.721,.74,0,0],
    [-1.09,.992,.806,.764,.76,0,0],[-.99,.98,.805,.808,.756,1,0],
    [-.815,.971,.798,.888,.719,1,1],[-.20,.961,.813,1.172,.641,0,1],
    [-.045,.962,.819,1.193,.644,0,1],[.37,.972,.855,1.193,.64,0,1],
    [.56,.987,.871,1.161,.65,1,0],[.82,1.011,.884,1.094,.689,1,0],
    [1.416,w,.912,.939,.772,0,0],[1.73,1.024,.908,.908,.745,0,0],
    [2.18,.986,.88,.882,.735,0,0],[l,.913,.839,.846,.716,0,0]
  ],[
    [-l,.745,.696,.704,.6,0,0],[-1.99,.838,.751,.75,.653,0,0],[-1.85,.89,.788,.788,.66,0,0],
    [-1.56,w,.848,.863,.73,0,0],[-1.025,w,.895,.919,.773,1,0],
    [-.916,.9,.899,.989,.762,1,1],[-.334,.899,.918,1.417,.664,0,1],
    [-.172,.897,.923,1.467,.66,0,1],[.237,.897,.936,1.479,.672,0,2],
    [.329,.894,.947,1.48,.673,0,1],[1.102,w,.978,1.46,.68,0,1],
    [1.36,w,.99,1.45,.69,0,0],[1.608,.894,.991,1.419,.697,1,0],
    [1.993,.867,.988,1.005,.734,0,0],[2.04,.848,.973,.982,.723,0,0],[l,.794,.96,.96,.699,0,0]
  ],[
    [-l,.838,.852,.879,.71,0,0],[-2.236,.964,.919,.974,.79,0,0],
    [-1.435,w,.97,1.006,.82,0,0],[-.989,.976,1.013,1.034,.836,1,0],
    [-.876,.973,1.017,1.121,.821,1,1],[-.438,.964,1.03,1.587,.76,0,1],
    [-.326,.964,1.034,1.625,.752,0,1],[.237,.964,1.047,1.655,.75,0,2],
    [.359,.965,1.048,1.656,.751,0,1],[1.207,w,1.065,1.65,.767,0,2],
    [1.295,w,1.066,1.646,.768,0,1],[1.82,.977,1.075,1.62,.764,0,0],
    [2.002,.961,1.08,1.596,.767,1,0],[2.282,.941,1.071,1.124,.803,0,0],
    [l,.859,1.05,1.051,.778,0,0]
  ]);
  const stations = profile.map(p=>p[0]);
  const arch = r+.034;
  for (const z of [-wheelZ,wheelZ]) {
    stations.push(z-arch-.034,z+arch+.034);
    for (let j=0; j<=12;j++) stations.push(z+arch*Math.cos(Math.PI*j/12));
  }
  const sample = z=>{
    let u = 0;
    while (u < profile.length-2 && z >= profile[u+1][0]) u++;
    const p = profile[u], n = profile[u+1], t = (z-p[0])/(n[0]-p[0]);
    const [b,y,h,a] = [1,2,3,4].map(i=>p[i]+t*(n[i]-p[i]));
    const k = Math.abs(Math.abs(z)-wheelZ);
    const base = k < arch+.00001 ? r+Math.sqrt(Math.max(0,arch*arch-k*k)) : sill;
    const glassY = Math.max(y-.014,h-.021);
    const end = Math.max(0,Math.abs(z)-wheelZ-arch-.05)/(l-wheelZ-arch-.05);
    const taper = .048*end;
    const inset = pick(.057,.036,.041)*Math.max(0,1-Math.abs(z)/wheelZ);
    return {z,b,y,h,a,base,glassY,taper,inset,cap:p[5],side:p[6]};
  };
  const rings = [...new Set(stations)].sort((a,b)=>a-b).map(sample);
  function flank(v) {
    const b = v.b, y = v.y-.062, d = y-v.base;
    return [[b,y],[b-.012-v.taper*.25,y-.16*d],[b-.038-v.inset-v.taper*.5,y-.72*d],
      [b-.017-v.taper,y-.88*d],[b-.021-v.taper,v.base]];
  }
  const skin = (z,amount,s,offset=.006)=>{
    const v=sample(z), line=flank(v), y=line[0][1]*(1-amount)+v.base*amount;
    let j=0;
    while(j<3 && line[j+1][1]>y) j++;
    const [x0,y0]=line[j], [x1,y1]=line[j+1];
    return [s*(x0+(y-y0)/(y1-y0)*(x1-x0)+offset),y,z];
  };
  const crown = v=>[[-v.a,v.glassY,v.z],[0,v.h+.012,v.z],[v.a,v.glassY,v.z]];
  for (let i=0;i<rings.length-1;i++) {
    const v = rings[i], q = rings[i+1];
    (v.cap?window:body).sweep([crown(v),crown(q)],v.cap?tint:white);
  }
  for (const s of [-1,1]) {
    const shoulder = v => [s*(v.b-.088),v.y-.004,v.z];
    const cabin = v => [[s*v.a,v.glassY,v.z],shoulder(v)];
    for (let i=0;i<rings.length-1;i++) {
      const v = rings[i], q = rings[i+1];
      (v.side?window:body).sweep([cabin(v),cabin(q)],v.side===2?grating:v.side?tint:white,s);
    }
    body.sweep(rings.map(v=>[
      shoulder(v),[s*(v.b-.039),v.y,v.z],[s*(v.b-.009),v.y-.026,v.z],
      ...flank(v).map(([x,y])=>[s*x,y,v.z])
    ]),white,s);
    parts.sweep(rings.map(v=>[
      [s*(v.b-.021-v.taper),v.base,v.z],[s*(v.b-.186),v.base-.008,v.z]
    ]),carbon,s);
    parts.box(s*(w-.056),sill+.013,0,.117,.077,wheelZ*2-.86,carbon);
    const mirrorY = pick(.89,.992,1.124);
    parts.box(s*(w-.039),mirrorY-.025,-.728,.449,.044,.098,carbon);
    body.box(s*(w+.097),mirrorY,-.729,.192,.086,.15,white);
    window.box(s*(w+.097),mirrorY,-.648,.164,.061,.018,tint);

    // Recessed sill, door shut lines, side intake and tapered window surround.
    for (const [a,b] of (coupe?[[-.92,.587]]:[[-.89,.254],[.254,.912]])) {
      for (const [z,bend] of (a>0 ? [[b,-.083]] : [[a,.071],[b,-.083]])) {
        parts.sweep([0,.16,.72,.88].map(f=>[
          skin(z+bend*f,f,s),skin(z+bend*f+.008,f,s)
        ]),0x252530,-s);
      }
      const end = b-.133;
      parts.sweep([[skin(end-.155,.088,s),skin(end-.155,.139,s)],
        [skin(end,.088,s),skin(end,.139,s)]],coupe?carbon:alloy,s);
    }
    if(coupe){
      parts.sweep([[skin(.095,.679,s),skin(.095,.752,s)],
        [skin(.548,.349,s),skin(.548,.766,s)],
        [skin(.82,.202,s),skin(.82,.496,s)]],grating,s);
      parts.sweep([[skin(.25,.697,s,.015),skin(.25,.721,s,.015)],
        [skin(.517,.531,s,.015),skin(.517,.575,s,.015)],
        [skin(.801,.386,s,.015),skin(.801,.422,s,.015)]],0x42404b,s);
    }
    const glassRings = rings.filter(v=>v.z>=pick(-.815,-.916,-.876)&&v.z<=pick(.56,1.36,1.82));
    parts.sweep(glassRings.map(v=>[
      [s*(v.a+.006),v.glassY+.003,v.z],
      [s*(v.a+.006+(v.b-.088-v.a)*.062),v.glassY-(v.glassY-v.y)*.062,v.z]
    ]),carbon,s);
    parts.sweep(glassRings.map(v=>[
      [s*(v.b-.083),v.y+.008,v.z],
      [s*(v.b-.078),v.y+.001,v.z]
    ]),coupe?carbon:alloy,s);
    const corners=rings.filter(v=>v.z>=pick(-.99,-1.025,-.989)&&v.z<=pick(-.045,-.172,-.326));
    body.sweep(corners.map(v=>[
      [s*(v.a-.039),v.glassY+.006,v.z],
      [s*(v.a+.009),v.glassY+.007,v.z],
      [s*(v.a+.019),v.glassY-.011,v.z]
    ]),white,s);

    // Tire shoulders, dark barrels, rotor, turned rims, swept spokes.
    for (const z of [-wheelZ,wheelZ]) {
      const xw = w-.023;
      const arc = (x,rad,t) => [s*(xw+x),r+rad*r*Math.sin(t),z+rad*r*Math.cos(t)];
      const revolve = (section,color) => {
        parts.sweep(section.map(([x,rad])=> Array.from({length:21},(_,j)=>arc(x,rad,j*Math.PI/10))),color,s);
      };
      const rim = pick(.765,.661,.676);
      revolve([[-.236,.94],[-.2,1],[-.022,1],[0,.944],[0,rim]],rubber);
      revolve([[.002,rim],[-.039,rim-.044],[-.039,.016]],0x292932);
      revolve([[.003,rim+.013],[.002,rim-.055]],alloy);
      for (let i=0;i<6;i++) {
        const t=i*Math.PI/3;
        parts.sweep([[arc(.008,.09,t),arc(.008,.09,t+.9)],
          [arc(.006,rim-.04,t+.45),arc(.006,rim-.04,t+.655)]],alloy,-s);
      }
    }
  }
  parts.box(0,sill+.05,0,1.63,.126,l*2-.27,grating);

  // Front and rear fascias.
  for (const s of [-1,1]) {
    const last = s===1 ? rings.at(-1) : rings[0];
    const x = last.b, j = last.y;
    const points = [...flank(last).reverse().map(([a,b])=>[-a,b]),
      [-x+.009,j-.026],[-x+.039,j],[-x+.088,j-.004],[-last.a,last.glassY],
      [0,last.h+.012],[last.a,last.glassY],[x-.088,j-.004],[x-.039,j],
      [x-.009,j-.026],...flank(last)];
    body.sweep([points.map(([a,b])=>[a,b,s*l]),points.map(()=>[0,sill,s*l])],white,s);
    parts.box(0,sill+.014,s*(l-.022),x*1.919,.08,.133,carbon);
  }
  function panel(target,s,z,x0,x1,lo,hi,rise,bevel,c) {
    target.sweep([[[s*x0,hi,z],[s*x1,hi+rise,z]],
      [[s*(x0+bevel),lo,z],[s*(x1-bevel),lo+rise,z]]],c,s*Math.sign(z));
  }
  const frontY = pick(.463,.637,.791);
  for (const s of [-1,1]) {
    const headEdge=w-.193;
    panel(parts,s,-l-.004,.252,headEdge,frontY-.068,frontY+.031,.029,.048,carbon);
    panel(leds,s,-l-.011,.282,headEdge-.029,frontY-.019,frontY+.004,.024,.016,lamp);
    panel(leds,s,-l-.011,.419,headEdge-.042,frontY-.042,frontY-.031,.024,.005,lamp);
    const cut=pick(.476,.441,.498);
    parts.sweep([[[0,frontY-.111,-l-.013],[s*(cut-.09),frontY-.111,-l-.013]],
      [[0,sill+.043,-l-.013],[s*cut,sill+.043,-l-.013]]],grating,-s);
    panel(parts,s,-l-.004,cut+.03,w-.254,sill+.064,frontY-.089,-.01,.019,grating);
    for(let i=0;i<3;i++){
      const y=sill+.097+i*(frontY-sill-.204)/3;
      panel(parts,s,-l-.012,cut+.052,w-.275,y,y+.009,0,.006,0x535462);
    }
    if (coupe) {
      panel(parts,s,l+.008,0,.881,.411,.789,.017,0,grating);
      panel(parts,s,l+.009,0,.744,.185,.393,-.008,0,carbon);
      panel(leds,s,l+.018,0,.823,.724,.751,.009,0,red);
      panel(leds,s,l+.018,.424,.806,.666,.701,.018,.031,red);
      panel(leds,s,l+.019,.76,.825,.646,.735,.002,-.013,red);
      panel(leds,s,l+.02,.52,.804,.735,.751,.007,0,0xffc4b2);
      for(const x of [.521,.647]){
        const oval=(radius,depth)=>Array.from({length:13},(_,i)=>[
          x*s+radius*Math.cos(i*Math.PI/6),.506+radius*Math.sin(i*Math.PI/6),l+depth
        ]);
        parts.sweep([oval(.061,.006),oval(.061,.074),oval(.045,.074)],alloy,-1);
        parts.sweep([oval(.045,.073),oval(.0,.067)],grating,-1);
      }
      parts.box(.606*s,1.019,1.882,.046,.291,.133,carbon);
      parts.box(.991*s,1.157,1.942,.026,.16,.358,carbon);
      parts.box(.615*s,.926,1.503,.045,.031,.694,carbon);
    } else if(hatch) {
      panel(parts,s,l+.006,.462,.761,.591,.915,.009,.063,0x540f24);
      panel(leds,s,l+.011,.475,.741,.788,.873,.021,.04,red);
      panel(leds,s,l+.011,.582,.716,.676,.781,.004,.036,red);
      panel(leds,s,l+.012,.549,.689,.825,.855,.024,0,0xffb8a8);
    } else {
      panel(parts,s,l+.006,.269,.838,.72,1.005,.009,.021,carbon);
      panel(leds,s,l+.011,.295,.817,.923,.957,.015,.023,red);
      panel(leds,s,l+.011,.374,.796,.861,.899,.012,.016,red);
      panel(leds,s,l+.013,.536,.782,.883,.894,.009,.004,0xffc0bb);
      parts.box(s*.673,1.667,.838,.053,.078,1.828,carbon);
      parts.box(s*.644,.356,l+.062,.231,.087,.054,alloy);
      parts.box(s*.644,.356,l+.096,.198,.056,.014,carbon);
    }
    if(!coupe) {
      parts.box(.6*s,sill+.106,l+.063,.222,.038,.011,0xba0c25);
    }
  }
  if (coupe) {
    parts.box(0,1.158,1.931,2,.05,.26,carbon);
    parts.box(0,1.185,2.049,1.968,.043,.037,0x373740);
    for(let i=-3;i<=3;i++) parts.box(.114*i,.209,l+.05,.024,.167,.143,grating);
  } else {
    const rz = hatch ? 1.636 : 2, ry = hatch ? 1.444 : 1.614;
    parts.box(0,ry,rz,1.52,.064,.295,carbon);
    leds.box(0,ry,rz+.152,.316,.017,.026,red);
    parts.box(0,sill+.067,l,1.6,.134,.112,carbon);
    parts.box(0,sill+.025,l+.062,1.329,.038,.021,0x474753);
  }
  const py = pick(.488,.57,.655);
  parts.box(0,py,l+.019,.456,.154,.047,grating);
  parts.box(0,py,l+.046,.411,.12,.01,0xd2d0c1);
  panel(parts,1,l+.052,-.202,-.172,py-.059,py+.059,0,0,0x214e9e);
  for(let i=0;i<7;i++) {
    const x=-.143+.045*i+(i>2?.023:0);
    panel(parts,1,l+.054,x,x+.025,py-.035,py+.038,0,0,0x333340);
    panel(parts,1,l+.055,x+.007,x+.018,py-.025,py+.024,0,0,0xb8b4ad);
  }
  parts.box(0,py+.167,l+.028,.122,.044,.048,alloy);
  return [body,parts,window,leds].map(b=>b.finish());
}

export function makeTraffic(hex,kind=0) {
  const root = new THREE.Group();
  if (!paints.has(hex)) paints.set(hex,new THREE.MeshStandardMaterial({
    color: hex, metalness:.37, roughness:.235, envMapIntensity:.87
  }));
  if (!cars.has(kind)) cars.set(kind,sculpt(kind));
  const materials = [paints.get(hex),trim,glass,lights];
  cars.get(kind).forEach((g,i)=>root.add(new THREE.Mesh(g,materials[i])));
  return root;
}
