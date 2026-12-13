import * as T from 'three'

const unit=x=>Math.max(0,Math.min(1,x))

// A single local-space atlas covers both doors and the two bumpers.  The
// channels hold metal brightness, coverage and first visible damage level.
// Premultiplying R and B by coverage keeps their values stable in mipmaps.
function abrasionAtlas(){
  const c=document.createElement('canvas')
  c.width=2048;c.height=1024
  const g=c.getContext('2d',{alpha:false})
  g.fillStyle='black';g.fillRect(0,0,c.width,c.height)
  let seed=704921
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  const ink=(value,opacity,level)=>{
    const k=unit(opacity)*255
    g.fillStyle=`rgb(${Math.round(value*k)},${Math.round(k)},${Math.round(unit(level)*k)})`
  }
  function streak(mid,y,length,radius,slope){
    const n=Math.max(4,Math.ceil(length/5))
    const wobble=rand()*.065-.032
    g.beginPath()
    for(const sign of [1,-1]){
      for(let i=0;i<=n;i++){
        const u=sign*(i/n-.5),dx=u*length
        const r=radius*(1-u*u*3.86)*(.32+rand()*1.02)
        g.lineTo(mid+dx,y+dx*(slope+u*wobble)+sign*r)
      }
    }
    g.closePath();g.fill()
  }
  // Distinct bursts of grazing transfer, torn paint and exposed bright edges.
  function gouge(x,y,length,width,slope,onset){
    const px=x*c.width/4.8,py=y*c.height/3,L=length*c.width/4.8,W=width*c.height/3
    for(let i=0;i<40;i++){
      const dx=(rand()-.5)*L*.78,dy=(rand()-.5)*W
      const deep=onset+Math.abs(dy)*.78/W+rand()*.13
      ink(.09+rand()*.18,.12+rand()*.34,deep)
      streak(px+dx,py+dy+dx*slope,L*(.13+rand()*.62),W*(.01+rand()*.06),slope)
    }
    for(let i=0;i<130;i++){
      const dx=(rand()-.5)*L,dy=(rand()-.5)*W
      ink(rand()**3,.5+rand()*.5,onset+rand()*.28)
      streak(px+dx,py+dy+dx*slope,1.5+rand()**3*13,.36+rand()*1.05,slope)
    }
    for(let i=0;i<14;i++){
      const dx=(rand()-.5)*L*.51,dy=(rand()-.5)*W*.71
      const level=onset+Math.abs(dy/W)*.5+rand()*.14
      const l=L*(.12+rand()*.61),h=.5+rand()**2*W*.13
      const yy=py+dy+dx*slope,x0=px+dx
      ink(rand()*.12,.8+.2*rand(),level)
      streak(x0,yy,l,h,slope)
      ink(.65+rand()*.35,.65+.35*rand(),level+.03)
      streak(x0-.085*l,yy+h*.76,l*(.22+.72*rand()),.42+h*.15,slope)
    }
    ink(.035,.99,onset)
    streak(px,py,L*.97,W*.105,slope)
    ink(.91,.94,onset+.02)
    streak(px+.02*L,py+W*.07,L*.89,W*.026,slope)
  }
  // Each region is laid out in metres. Stronger impacts extend the initial
  // scrape into the next panel instead of replacing it with a new pattern.
  for(const right of [0,1]){
    const m=right?1:-1
    gouge(1.82,right+.34,.87,.12,.08*m,.56)
    gouge(3.97,right+.82,.66,.091,-.013*m,.52)
    gouge(.53,right+.5,.59,.19,-.14*m,.28)
    gouge(2.79,right+.56,.85,.126,-.018*m,.27)
    gouge(4.26,right+.51,.39,.157,.04*m,.02)
    gouge(2.27,right+.48,1.34,.165,.033*m,.01)
    // Wrap the marks around the rear corners so they read in chase view.
    gouge(3.6+.52*m,2.48-right*.06,.42,.137,right?-.15:-.19,.43)
    gouge(3.6+.77*m,2.49+right*.04,.54,.14,-.08*m,.025)
    gouge(3.6+.84*m,2.348,.31,.059,.045*m,.27)
    gouge(1.2+.726*m,2.369,.536,.128,-.032*m,.03)
    gouge(1.2+.918*m,2.293,.212,.14,-.32*m,.42)
  }
  gouge(1.08,2.39,1.04,.082,.018,.24)
  const t=new T.CanvasTexture(c)
  t.flipY=false;t.anisotropy=4
  return t
}

// Precompute compact dent falloffs. Each press is measured from the original
// panel, avoiding drift on repeated hits or repair. The wheel arches, plate,
// lamp surrounds and door seams are outside the deformation footprints.
function panelDents(g){
  const p=g.attributes.position,n=g.attributes.normal
  const positions=p.array.slice(),normals=n.array.slice(),presses=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.abs(x)
    const pit=(u,v)=>unit(1-u*u-v*v)**2
    const side=x<0?0:1
    if(a>.82&&Math.abs(z)<.82&&y<.745){
      const d=.067*pit((z+.15)/.58,(y-.463)/.203)+.027*pit((z-.265)/.259,(y-.52)/.13)
      if(d>0)presses.push([i*3,-Math.sign(x)*d,side,-1])
    }
    if(z>2.07&&y>.32&&y<.61){
      const d=.032*pit((a-.697)/.347,(y-.514)/.089)+.018*pit((a-.476)/.165,(y-.427)/.109)
      if(d>0)presses.push([i*3+2,-d,3,side])
    }
    if(z< -2&&y>.283&&y<.442){
      const d=.047*pit((a-.705)/.273,(y-.38)/.06)
      if(d>0)presses.push([i*3+2,d,2,side])
    }
    if(z< -1.61&&y>.62&&a<.65){
      const d=.062*pit((x+.144)/.433,(z+1.956)/.26)+.034*pit((x-.31)/.27,(z+2.028)/.166)
      if(d>0)presses.push([i*3+1,-d,2,-1])
    }
  }
  return levels=>{
    p.array.set(positions)
    if(levels.some(v=>v>0)){
      for(const [index,d,a,b] of presses){
        const force=Math.max(levels[a],b<0?0:levels[b]*.83)
        p.array[index]+=d*force
      }
      g.computeVertexNormals()
    }else{n.array.set(normals);n.needsUpdate=true}
    p.needsUpdate=true
  }
}

export function fitWear(chassis,paint){
  const dents=panelDents(chassis.children.find(o=>o.material===paint).geometry)
  const levels=[0,0,0,0],atlas=abrasionAtlas()
  // The original paint pass handles abraded clearcoat and bare metal. No
  // separate decal meshes, extra draw calls or per-frame texture uploads.
  paint.onBeforeCompile=shader=>{
    shader.uniforms.panelWear={value:levels}
    shader.uniforms.scratchMap={value:atlas}
    shader.vertexShader='varying vec3 panelPoint;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n panelPoint = position;')
    shader.fragmentShader='varying vec3 panelPoint; uniform vec4 panelWear; uniform sampler2D scratchMap;\n'+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        float stripped=0.0;
        if(dot(panelWear,vec4(1.0))>0.0){
          vec3 p=panelPoint;
          float lateral=p.x<0.0 ? panelWear.x : panelWear.y;
          float axial=p.z<0.0 ? panelWear.z : panelWear.w;
          vec2 uv;
          float dose;
          if(abs(p.z)>2.055){
            float wrap=1.0-smoothstep(2.055,2.173,abs(p.z));
            uv=vec2(p.x*(1.0+.135*wrap)+(p.z<0.0?1.2:3.6),p.y+2.0);
            dose=max(axial,lateral*smoothstep(.36,.72,abs(p.x)));
          }else{
            uv=vec2(p.z+2.4,p.y+(p.x<0.0?0.0:1.0));
            dose=max(lateral,axial*smoothstep(1.67,2.1,abs(p.z)));
            dose*=smoothstep(.76,.94,abs(p.x));
          }
          vec3 sampleWear=texture2D(scratchMap,uv/vec2(4.8,3.0)).rgb;
          float exposure=sampleWear.b/max(.001,sampleWear.g);
          float metal=sampleWear.r/max(.001,sampleWear.g);
          stripped=sampleWear.g*smoothstep(max(0.0,exposure-.11),exposure+.075,dose);
          stripped*=1.0-smoothstep(.87,.94,p.y);
          stripped*=smoothstep(0.0,.046,abs(abs(p.z)-2.055));
          vec3 substrate=vec3(.012,.016,.023)+vec3(.65,.69,.75)*metal*metal;
          diffuseColor.rgb=mix(diffuseColor.rgb,substrate,stripped);
          roughnessFactor=mix(roughnessFactor,.68-.33*metal,stripped);
          metalnessFactor=mix(metalnessFactor,.23+.49*metal,stripped);
        }`)
      .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
        material.clearcoat*=1.0-stripped;`)
  }
  return wear=>{
    const l=unit(wear?.left||0),r=unit(wear?.right||0),f=unit(wear?.front||0),b=unit(wear?.rear||0)
    if(levels[0]===l&&levels[1]===r&&levels[2]===f&&levels[3]===b)return
    levels[0]=l;levels[1]=r;levels[2]=f;levels[3]=b
    dents(levels)
  }
}
