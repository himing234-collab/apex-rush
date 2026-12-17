// Each expedition has a continuous terrain mesh. Its triangle interpolation also drives
// the suspension, so the wheels follow the same surface on and off the surveyed roads.
const {sin,cos,PI,abs,min,max,floor,pow,sqrt,hypot}=Math
const TAU=PI*2, clamp=x=>max(0,min(1,x)), ease=x=>clamp(x)**2*(3-2*clamp(x))
const regions=[
  // Ground, trail, road paint, peak height, travel relief, four remote waypoints.
  [0xda8846,0x975738,0xffebbb,115,1.25,[[-498,-258],[280,-472],[524,267],[-338,492]],
    ['日轮之门','砂海金字塔','月牙绿洲','双生方尖碑','金帆驿站']],
  [0x81c5e3,0x5999c4,0xffb430,265,.36,[[-448,-405],[428,-375],[470,457],[-427,408]],
    ['蓝冰拱廊','鲸脊冰川','极夜观测站','星钻群岛','裂谷信标']],
  [0x322735,0x45404d,0xff982f,194,1.35,[[-340,-465],[504,-269],[306,515],[-508,210]],
    ['玄武岩廊','火山前哨','熔岩王座','炽热裂谷','锻火列阵']],
  [0xb9653d,0x494550,0xffbf33,137,1.3,[[-515,-290],[392,-466],[506,279],[-380,375]],
    ['风蚀天桥','落日双峰','赤砂风场','纪念碑谷','巨人之门']],
  [0x446433,0x98613c,0xffd35c,220,1.55,[[-430,-462],[448,-327],[346,464],[-512,245]],
    ['翡翠瀑布','藤蔓神殿','林冠水帘','失落金坛','巨木回廊']],
  [0xe1d9ec,0xb4b4cf,0xfff7df,94,.015,[[-495,-320],[260,-500],[515,322],[-272,514]],
    ['浮月之环','时光沙漏','云端灯塔','天之圆舞','静水之树']],
  [0xdde9f9,0x5d6371,0xffbb41,439,2.42,[[-508,-194],[208,-500],[503,173],[-230,509]],
    ['经幡山口','雪线营地','云顶索道','圣山石塔','巅峰观景台']]
]

// A repeatable packed stone texture. R and G are coarse and fine sediment.
// B stores the distance between the two nearest crystal cells, for ice and salt seams.
function sediment(T,rand){
 const n=256, pixels=new Uint8Array(n*n*4),table=Float32Array.from({length:4096},()=>rand())
 const hash=(u,v)=>table[(u&63)+64*(v&63)]
 function noise(x,z,k){
   const u=floor(x*k),v=floor(z*k),s=ease(x*k-u),t=ease(z*k-v)
   const a=(u+1)%k,b=(v+1)%k
   return (hash(u,v)*(1-s)+hash(a,v)*s)*(1-t)+(hash(u,b)*(1-s)+hash(a,b)*s)*t
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=i/n,z=j/n, off=(i+j*n)*4
   let c=noise(x,z,4)*.47+noise(x,z,8)*.29+noise(x,z,16)*.15+noise(x,z,32)*.09
   let g=noise(x,z,64)*.58+rand()*.42
   const u=x*5+(c-.5)*.32+(g-.5)*.035,v=z*5+(noise(x,z,8)-.5)*.35
   let a=99,b=99
   for(let r=floor(u)-1;r<=floor(u)+1;r++)for(let s=floor(v)-1;s<=floor(v)+1;s++){
     const p=hash((r+5)%5,(s+5)%5),q=hash((r+5)%5+12,(s+5)%5)
     const d=(r+.14+.72*p-u)**2+(s+.14+.72*q-v)**2
     if(d<a){b=a;a=d}else if(d<b)b=d
   }
   pixels[off]=c*255; pixels[off+1]=g*255; pixels[off+2]=clamp((sqrt(b)-sqrt(a))*3)*255; pixels[off+3]=255
 }
 const tex=new T.DataTexture(pixels,n,n,T.RGBAFormat)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true
 return tex
}

function survey(T,id,rand,road,points){
 const loop=points.slice(1),routes=[],p=(x,z)=>[x,z]
 for(let i=0;i<4;i++){
   const a=loop[i],b=loop[(i+1)%4],dir=i===0?-1:i===1?1:i===2?1:-1
   const m=395+rand()*178
   const via=i%2?p(dir*m,rand()*180-90):p(rand()*180-90,dir*m)
   const mid=[(a[0]+via[0])*.5,(a[1]+via[1])*.5]
   mid[i%2===0?1:0]+=rand()*190-87
   routes.push([a,mid,via,b])
 }
 const n=p(0,-132),s=p(0,126)
 routes.push([s,p(0,45),p(0,-82),n])
 for(let i=0;i<4;i++){
   let dx=i===0||i===3?-1:1,dz=i<2?-1:1
   let fork=dz<0?n:s, bend=rand()*175-75
   routes.push([fork,[dx*(108+rand()*47),dz*(176+rand()*66)], [dx*(223+rand()*55),dz*(226+bend)],loop[i]])
 }
 // Additional shortcuts create useful crossroads; the main approach stays straight.
 routes.push([loop[0],[-295,-89-rand()*100],[-220,20],[-290,195],loop[3]])
 routes.push([loop[1],[242,-178],[305+rand()*107,25],[216,200],loop[2]])
 routes.push([[-220,20],[-117,108],s,[138,155],[216,200]])
 const c=document.createElement('canvas');c.width=c.height=2048
 const g=c.getContext('2d');g.scale(2048/1400,2048/1400);g.translate(700,700)
 g.fillStyle='#0000ff';g.fillRect(-700,-700,1400,1400)
 g.lineCap='round';g.lineJoin='round'
 const pieces=[],markers=[],width=id===6?12:id===2?16:14
 const paths=routes.map((list,k)=>{
   const curve=new T.CatmullRomCurve3(list.map(([x,z])=>new T.Vector3(x,0,z)))
   const n=Math.ceil(curve.getLength()/14),items=curve.getSpacedPoints(n)
   for(let i=1;i<items.length;i++){
     const a=items[i-1],b=items[i]
     const dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz)
     pieces.push([a.x,a.z,dx,dz,1/(d*d)])
     road(a.x,a.z,b.x,b.z,width)
     if(i%3===1&&i>1&&i<n-1)markers.push([a.x,a.z,dz/d,-dx/d,width/2+.9])
   }
   return items.map((a,i)=>{
     const b=items[max(i-1,0)],c=items[min(i+1,n)],d=hypot(c.x-b.x,c.z-b.z)
     return [a.x,a.z,(c.z-b.z)/d,(b.x-c.x)/d]
   })
 })
 function stroke(offset,w,color,dash=[]){
   g.setLineDash(dash);g.lineWidth=w;g.strokeStyle=color
   g.beginPath()
   for(const path of paths){
     for(let i=0;i<path.length;i++){
       const [x,z,nx,nz]=path[i]
       if(i===0)g.moveTo(x+nx*offset,z+nz*offset)
       else g.lineTo(x+nx*offset,z+nz*offset)
     }
   }
   g.stroke()
 }
 const paved=id===5||id===8||id===4
 stroke(0,width+3,'#5300ff');stroke(0,width+1,'#9c00ff');stroke(0,width,'#fa00ff')
 for(const side of [-1,1]){
   for(const m of [width*.25-1.07,width*.25+1.07])stroke(side*m,1.05,paved?'#df00cb':'#f000b7')
   if(paved||id===3)stroke(side*(width*.5-.49),.39,'#ffffff')
   else stroke(side*(width*.5-.38),.37,'#cebbff',[7,9])
 }
 if(paved)stroke(0,.46,'#ffdeff',[5,7])
 // Alpha holds pairs of short rubber marks. Offset each pair along the local road
 // normals so the scars arc through bends instead of repeating in world space.
 function tyreWear(){
   if(id===7)return
   g.save()
   g.globalCompositeOperation='destination-out'
   g.setLineDash([]);g.lineCap='round';g.lineWidth=.47
   const scar=(path,side,start,length,depth,bias)=>{
      const [a,b]=path[start], [x,z]=path[start+length]
      const fade=g.createLinearGradient(a,b,x,z)
      for(const [at,k] of [[0,0],[.23,.56],[.53,.96],[.83,.68],[1,0]])
        fade.addColorStop(at,'rgba(0,0,0,'+k*depth+')')
      g.strokeStyle=fade
      for(const track of [-.91,.91]){
         g.beginPath()
         for(let j=0;j<=length;j++){
            const [x,z,nx,nz]=path[start+j],u=j/length
            const offset=side*(width*.21+bias*sin(1.56*PI*u))+track
            const px=x+nx*offset,pz=z+nz*offset
            if(j===0)g.moveTo(px,pz)
            else {
              const [ax,az,vx,vz]=path[start+j-1]
              const back=side*(width*.21+bias*sin(1.56*PI*(j-1)/length))+track
              g.bezierCurveTo(ax+vx*back+4*vz,az+vz*back-4*vx,px-4*nz,pz+4*nx,px,pz)
            }
         }
         g.stroke()
      }
   }
   for(let k=0;k<paths.length;k++){
      const path=paths[k]
      for(let j=1;j+5<path.length;j+=6){
         const turn=path[j][2]*path[j+4][3]-path[j][3]*path[j+4][2]
         if(abs(turn)>.057)scar(path,Math.sign(turn),j,4,.74,.92+min(abs(turn)*1.54,1.91))
      }
   }
   scar(paths[4],1,3,6,.7,-1.82)
   scar(paths[4],-1,5,5,.63,.87)
   g.restore()
 }
 const clear=(x,z,r)=>{
   for(const [a,b,dx,dz,k] of pieces){
     const vx=x-a,vz=z-b
     if(abs(vx)>r+28||abs(vz)>r+28)continue
     const t=clamp((vx*dx+vz*dz)*k)
     if((vx-dx*t)**2+(vz-dz*t)**2 < (r+width/2+2.8)**2)return false
   }
   return true
 }
 g.globalCompositeOperation='multiply'
 function shade(x,z,w,h,k=.7,angle=0){
   g.save();g.translate(x,z);g.rotate(angle);g.scale(w,h)
   const grad=g.createRadialGradient(0,0,0,0,0,1)
   grad.addColorStop(0,`rgba(255,255,0,${k})`);grad.addColorStop(.52,`rgba(255,255,0,${k*.67})`);grad.addColorStop(1,'rgba(255,255,0,0)')
   g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore()
 }
 const map=new T.CanvasTexture(c)
 map.flipY=false;map.anisotropy=4
 return {clear,markers,shade,map,tyreWear}
}

function terrain({T,scene,id,rand,roadTex},map){
 const [stone,asphalt,paint,ridge,relief]=regions[id-2]
 const steps=90, apron=42, N=(steps+apron)*2+1, gap=8
 const coords=Array.from({length:N},(_,j)=>{
   const i=j-steps-apron
   return i*gap+Math.sign(i)*max(0,abs(i)-steps)**2*.65
 })
 const geom=new T.BufferGeometry(),verts=new Float32Array(N*N*3),uv=new Float32Array(N*N*2),idx=[]
 function surface(x,z){
   let v=sin((x+z*.31)*.016+id)+.73*cos((z-x*.15)*.025)+.48*sin((z*.038+x*.029)+.6)+.21*cos((x*.065-z*.036)*.88)
   let basin=1-.87*(1-ease((abs(x)-3)/93))*(1-ease((abs(z)-90)/115))
   const island=(max(abs(x),abs(z))-633)
   const scale=relief*(id===2?4.65:3.1)
   let h=(v-1)*scale*basin
   if(id===2)h+=basin*3.8*(sin(z*.034-x*.041+sin(x*.013)*2)+.45*sin(z*.062-x*.076))
   if(island>0){
     let f=.45+.19*sin(x*.017+z*.022)+.21*cos(z*.035-x*.013)+.13*sin(x*.054+z*.061)+.11*cos(x*.092-z*.064)+rand()*.11
     if(id===8||id===3)f+=.18*pow(.5+.5*sin(x*.013+z*.015),6)
     if(id===8)f*=.62
     h+=ridge*ease(island/240)*max(.07,f)
   }
   return id===7&&island<=0?0:h
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const k=i+j*N,x=coords[i],z=coords[j]
   verts[k*3]=x;verts[k*3+1]=surface(x,z);verts[k*3+2]=z
   uv[k*2]=x/1400+.5;uv[k*2+1]=z/1400+.5
   if(i&&j)idx.push(k-N-1,k-1,k-N,k-1,k,k-N)
 }
 geom.setAttribute('position',new T.BufferAttribute(verts,3))
 geom.setAttribute('uv',new T.BufferAttribute(uv,2));geom.setIndex(idx);geom.computeVertexNormals()
 const height=(x,z)=>{
   let a=max(-steps,min(steps-.001,x/gap)),b=max(-steps,min(steps-.001,z/gap))
   const i=floor(a),j=floor(b),k=(steps+apron+i+(steps+apron+j)*N)*3+1
   a-=i;b-=j
   return a+b<1 ? (1-a-b)*verts[k]+a*verts[k+3]+b*verts[k+N*3] :
     (a+b-1)*verts[k+3+N*3]+(1-a)*verts[k+N*3]+(1-b)*verts[k+3]
 }
 const grain=sediment(T,rand),mirror=id===7,ice=id===3
 const pool=mirror?new T.WebGLRenderTarget(512,288):null
 const screen=new T.Vector2()
 const m=mirror||ice?
   new T.MeshStandardMaterial({map,metalness:mirror?.84:.24,roughness:mirror?.093:.285,envMapIntensity:mirror?1.12:.83}):
   new T.MeshLambertMaterial({map})
 const custom=[
   `float curl=sin(world.x*1.67+world.y*.62+7.*slow.r+4.*coarse.r);
    float ripple=sin(world.x*24.+world.y*9.1+curl*1.8+coarse.r*21.);
    native*=1.+(ripple*.071+curl*.026)*(1.-smoothstep(4.,24.,travel));
    native=mix(native,native*vec3(1.4,1.3,1.18),smoothstep(.5,.88,slow.r)*.75);`,
   `float seam=(1.-smoothstep(.01,.12,coarse.b));
    native*=.76+sed.r*.46;
    native+=vec3(.1,.29,.33)*seam;
    native=mix(native,vec3(.65,.85,1.),smoothstep(.56,.78,slow.r)*.75);`,
   `float seam=1.-smoothstep(.02,.095,slow.b+.043*coarse.g);
    float vein=seam+max(0.,.11-coarse.b)*1.4;
    float magma=vein*smoothstep(.26,.65,slow.r)*(1.-smoothstep(.014,.18,tarmac.r));
    totalEmissiveRadiance+=vec3(2.8,.165,.004)*magma;
    native*=.51+1.1*coarse.g;`,
   `native*=.68+.72*sed.g;
    native*=vec3(1.,.82+.3*coarse.r,.71+.59*coarse.r);`,
   `native*=.48+1.05*coarse.g;
    native=mix(native,vec3(.117,.05,.023)*sed.g,smoothstep(.55,.82,slow.r));
    native+=vec3(.038,.086,.01)*smoothstep(.65,.82,sed.g);`,
   `float seam=(1.-smoothstep(.001,.045,coarse.b));
    native=vec3(.82,.83,.96)+vec3(.14)*seam;
    totalEmissiveRadiance+=vec3(.15,.11,.12)*seam;`,
   `native*=.82+.35*sed.r;
    native=mix(native,vec3(.122,.136,.162),smoothstep(.52,.65,slow.r+.15*coarse.r));`
 ][id-2]
 m.customProgramCacheKey=()=>`wild-${id}`
 m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{sediment:{value:grain},asphaltTex:{value:roadTex||grain},
     stone:{value:new T.Color(stone)},trail:{value:new T.Color(asphalt)},paint:{value:new T.Color(paint)}})
   s.vertexShader='varying vec3 terrainPosition; varying vec3 terrainNormal;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   terrainPosition=position; terrainNormal=normal;`)
   s.fragmentShader=`uniform sampler2D sediment,asphaltTex;
     uniform vec3 stone,trail,paint;
     varying vec3 terrainPosition,terrainNormal;
     `+s.fragmentShader.replace('#include <map_fragment>',`
     vec2 world=terrainPosition.xz;
     float travel=distance(cameraPosition,terrainPosition);
     vec3 slow=texture2D(sediment,world/126.).rgb;
     vec3 coarse=texture2D(sediment,world*.045).rgb;
     vec3 sed=texture2D(sediment,world*.25).rgb;
     float grit=texture2D(asphaltTex,world*.172).g;
     vec4 surveyMap=texture2D(map,vMapUv,-.95);
     vec3 tarmac=surveyMap.rgb;
     float closeUp=1.-smoothstep(8.,38.,travel);
     float sand=texture2D(sediment,world*.51,-.78).g;
     float gravel=texture2D(asphaltTex,world*.071,-.57).r;
     float rough=clamp((grit-.22)*.47+(sed.g-.5)*.41+(coarse.r-.5)*.48,-.34,.46);
     float fleck=clamp(.67*(sand-.5)+(gravel-.23)*.89+(grit-.23)*1.2,-.34,.4);
     vec3 native=stone*(1.+rough+(.5-slow.g)*.44+fleck*closeUp*.73);
     ${custom}
     float steep=1.-terrainNormal.y;
     float mountains=smoothstep(12.,85.,terrainPosition.y);
     float snow=smoothstep(.07,.75,1.0-steep*1.37+(sed.r-.5)*.44);
     float layers=.74+.18*sin(terrainPosition.y*1.4)+.1*sin(world.x*.69+world.y*.52);
     vec3 cliffs=${id===8||id===3?'mix(vec3(.077,.104,.159)*layers,vec3(.8,.88,1.),snow)':id===7?'vec3(.27,.14,.19)*layers':id===4?'vec3(.035,.019,.031)*layers':'native*layers'};
     native=mix(native,cliffs,mountains);
     float pavement=smoothstep(.14,.92,tarmac.r+rough*.18);
     float crazing=(1.-smoothstep(.015,.081,coarse.b+.07*sed.g))*smoothstep(.50,.74,coarse.r);
     vec3 roadSurface=trail*max(.21,.99+rough*1.46+.27*(sed.r-.5)+fleck*closeUp*.99-crazing*.57);
     roadSurface+=vec3(.048,.047,.058)*smoothstep(.66,.85,sand)*closeUp;
     vec3 tint=mix(native,roadSurface,pavement*${mirror?'.39':'1.'});
     vec3 lineColor=mix(paint,vec3(.89,.94,.98),smoothstep(.76,.93,tarmac.g));
     float paintMask=mix(smoothstep(.166,.24,tarmac.g),tarmac.g*1.5,smoothstep(18.,85.,travel));
     float erosion=smoothstep(.24,.39,fleck*.57+(coarse.g-.49)*.58);
     tint=mix(tint,lineColor,clamp(paintMask*(.76+rough+.44*fleck-erosion*.61),0.,1.));
     float skid=(1.-surveyMap.a);
     float rubber=smoothstep(.039,.31,skid+(.27*rough+.17*fleck)*skid);
     tint*=1.-rubber*clamp(.5+rough,.23,.76);
     diffuseColor.rgb=tint*max(.13,tarmac.b);
   `)
   if(mirror||ice)s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor+=mountains*.83+${mirror?'pavement*.091+sed.g*.029':'pavement*.16+coarse.g*.21'};`)
   if(mirror){
     s.uniforms.pool={value:pool.texture};s.uniforms.screen={value:screen}
     s.fragmentShader='uniform sampler2D pool; uniform vec2 screen;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       vec2 ref=gl_FragCoord.xy/screen;
       ref.y=1.-ref.y;
       vec3 reflected=texture2D(pool,ref+(sed.rg-.5)*vec2(.001,.007)).rgb;
       float sheen=(1.-mountains)*(.82-.21*pavement-.21*tarmac.g);
       outgoingLight=mix(outgoingLight,reflected*vec3(.88,.8,.93)+vec3(.068,.046,.044),sheen);
       #include <opaque_fragment>
     `)
   }
   if(mirror)s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
       metalnessFactor*=1.-max(tarmac.g,mountains);`)
 }
 const mesh=new T.Mesh(geom,m)
 mesh.receiveShadow=true;scene.add(mesh)
 const flipped=new T.PerspectiveCamera(),dir=new T.Vector3()
 const beforeRender=!mirror?undefined:(renderer,camera)=>{
   renderer.getDrawingBufferSize(screen)
   const ratio=min(.72,790/screen.x)
   pool.setSize(max(2,Math.round(screen.x*ratio)),max(2,Math.round(screen.y*ratio)))
   flipped.copy(camera)
   flipped.position.y*=-1
   flipped.up.set(0,1,0).applyQuaternion(camera.quaternion)
   flipped.up.x*=-1;flipped.up.z*=-1
   camera.getWorldDirection(dir);dir.y*=-1
   flipped.lookAt(dir.add(flipped.position))
   flipped.projectionMatrix.elements[9]*=-1
   flipped.projectionMatrixInverse.copy(flipped.projectionMatrix).invert()
   const prev=renderer.getRenderTarget()
   mesh.visible=false
   try{renderer.setRenderTarget(pool);renderer.render(scene,flipped)}
   finally{renderer.setRenderTarget(prev);mesh.visible=true}
 }
 return {height,grain,beforeRender,dispose(){grain.dispose();pool?.dispose()}}
}


// Batch by geometry and finish. Large prop families share GPU buffers and shaders.
function studio(T,scene,id,grain){
 const batches=new Map(),defs={
   box:()=>new T.BoxGeometry(),
   rock:()=>new T.DodecahedronGeometry(1,0),
   shard:()=>new T.OctahedronGeometry(1),
   post:()=>new T.CylinderGeometry(.83,1,1,7),
   slim:()=>new T.CylinderGeometry(1,1,1,5),
   column:()=>new T.CylinderGeometry(.79,1,1,12),
   peak:()=>new T.ConeGeometry(1,1,9),
   tetra:()=>new T.ConeGeometry(1,1,4).rotateY(PI/4),
   disc:()=>new T.CylinderGeometry(1,1,1,24),
   pod:()=>new T.SphereGeometry(1,12,9),
   ring:()=>new T.TorusGeometry(1,.033,7,64),
   hoop:()=>new T.TorusGeometry(1,.012,6,80),
   leaf:()=>{
     const g=new T.BufferGeometry(),v=[],idx=[]
     for(let i=0;i<=6;i++){
       const t=i/6,b=(1-t*.45)*pow(sin(PI*t),.61),f=t*(1-t)*2.1-.25*t
       v.push(t,f-b*.15,-b,t,f,0,t,f-b*.13,b)
       if(i)for(let a=0;a<2;a++){let k=i*3+a;idx.push(k-3,k,k-2,k-2,k,k+1)}
     }
     g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals()
     return g
   }
 }
 const materials={
   matte:()=>new T.MeshLambertMaterial({flatShading:true}),
   leaf:()=>new T.MeshLambertMaterial({side:T.DoubleSide,flatShading:true}),
   glass:()=>new T.MeshStandardMaterial({metalness:.61,roughness:.19,flatShading:true}),
   lit:()=>new T.MeshBasicMaterial({toneMapped:false}),
   rock:()=>{
     const mat=new T.MeshLambertMaterial({flatShading:true})
     mat.onBeforeCompile=s=>{
       s.vertexShader='varying vec3 vStone;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          vStone=(instanceMatrix*vec4(position,1.)).xyz;`)
       s.uniforms.silt={value:grain}
       s.fragmentShader='varying vec3 vStone;\nuniform sampler2D silt;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          vec3 p=vStone; vec2 st=vec2(p.x+p.z*.58,p.y+p.z*.29);
          vec3 gr=texture2D(silt,st*.06).rgb;
          vec3 fg=texture2D(silt,st*.34).rgb;
          float bands=(p.y+.21*gr.r+.07*fg.g+.2*sin(.18*p.x+.12*p.z));
          float strip=.075*cos(bands*3.5)+.056*sin(bands*12.8)+.107*cos(bands*.81);
          float joint=(1.-smoothstep(.01,.095,gr.b+.09*fg.g))*smoothstep(.31,.77,gr.r);
          float sharpness=1.-smoothstep(70.,260.,distance(cameraPosition,p));
          diffuseColor.rgb*=max(.28,.95+(gr.r-.5)*.52+(fg.g-.5)*.56*sharpness+strip*(.44+.73*sharpness)-joint*.34);
          ${id===5?`diffuseColor.g*=.89+.18*step(.83,fract(bands*.155));
             diffuseColor.r*=1.12+.13*step(.6,fract(bands*.17));`:''}
          ${id===3?`totalEmissiveRadiance+=vec3(.008,.095,.16)*smoothstep(.14,.77,gr.r);`:''}`)
     }
     mat.customProgramCacheKey=()=>`crags${id}`
     return mat
   }
 }
 const tmp=new T.Object3D(),q=new T.Quaternion(),v=new T.Vector3(),up=new T.Vector3(0,1,0)
 function put(shape,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,finish='matte'){
   const key=shape+':'+finish
   let batch=batches.get(key)
   if(!batch){batch={shape,finish,items:[]};batches.set(key,batch)}
   tmp.position.set(x,y,z);tmp.scale.set(w,h,d)
   if(typeof rx==='object')tmp.quaternion.copy(rx)
   else tmp.rotation.set(rx,ry,rz,'YXZ')
   tmp.updateMatrix()
   batch.items.push([tmp.matrix.clone(),c])
 }
 function line(a,b,r,c,finish='matte',shape='slim'){
    v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    let h=v.length();if(h<1e-3)return
    q.setFromUnitVectors(up,v.normalize())
    put(shape,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,h,r,q,0,0,finish)
 }
 function flush(){
   const shared={},geos={},color=new T.Color()
   for(const {shape,finish,items} of batches.values()){
     const material=shared[finish]??=materials[finish]()
     const g=geos[shape]??=defs[shape]()
     const mesh=new T.InstancedMesh(g,material,items.length)
     for(let i=0;i<items.length;i++){
       const [matrix,c]=items[i]
       mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(c))
     }
     mesh.computeBoundingSphere()
     scene.add(mesh)
   }
   batches.clear()
 }
 return {put,line,flush}
}

export function buildWild(ctx){
 const {T,scene,id,road,block,rand}=ctx
 const pick=a=>a[Math.floor(rand()*a.length)],pm=()=>rand()-.5
 const [, , , , ,corners,names]=regions[id-2]
 const points=[[0,-25],...corners].map(([x,z],i)=>[x,z,names[i]])
 const {clear,markers,shade,map,tyreWear}=survey(T,id,rand,road,points)
 const ground=terrain(ctx,map)
 const {height,grain}=ground
 const {put,line,flush}=studio(T,scene,id,grain)
 const updates=[]
 const dark=0x252635,chrome=0x8999a9,gold=0xffad2c,snow=0xf3faff
 const marker=[0xff9c32,0x93ffe9,0xff5327,0xffba44,0xe4fa81,0xffebc5,0xff633c][id-2]
 const hues=[
  [0xad5233,0xd47d3b,0xf5a251,0xa55132],
  [0x52c0eb,0x5396c7,0x9ed3f7,0x4983ae],
  [0x352634,0x251f2b,0x231f29,0x584251],
  [0x883e2c,0xb96134,0xc6784d,0xad5331],
  [0x243e2c,0x4f6336,0x454736,0x2d4634],
  [0xdaaeda,0xffddf4,0x8b87b0,0xe9d4eb],
  [0x858895,0xadbecd,0x686977,0xaebfcf]
 ][id-2]
 const palette=[0x184036,0x176344,0x508a39,0x62a542,0x267c40,0x375d28]
 function obstacle(x,z,w,d=w){
   block(x,z,w,d);shade(x,z,w*1.68+1,d*1.54+1,.92)
 }
 function flagPost(x,z,h,c=marker){
   const y=height(x,z)
   put('slim',dark,x,y+h*.46,z,.079,h*1.1,.079)
   put('slim',c,x,y+h*.89,z,.104,h*.27,.104,0,0,0,'lit')
   put('slim',snow,x,y+h*.61,z,.09,h*.12,.09)
   shade(x,z,.61,.62,.63)
 }
 for(const [x,z,nx,nz,w] of markers){
   for(const sign of [-1,1]){
     const px=x+sign*nx*w,pz=z+sign*nz*w
     flagPost(px,pz,id===3||id===8?2.52:1.15)
   }
 }
 function findSite(cx,cz,r,span=55){
   // Place landmark props beside the road without blocking a junction or a warp gate.
   for(let i=0;i<42;i++){
     let t=i/42*TAU*4,step=r+14+i*span/42
     const x=cx+cos(t)*step,z=cz+sin(t)*step
     if(clear(x,z,r*1.27)&&max(abs(x),abs(z))<625)return [x,z]
   }
   return null
 }
 function landmark(i,r,fn){
   const [cx,cz]=points[i],spot=findSite(cx,cz,r)
   if(spot)fn(...spot)
 }
 function rock(x,z,w,h,d,c=pick(hues)){
   const y=height(x,z)
   put('rock',c,x,y+h*.18,z,w,h,d,pm()*.36,rand()*PI,pm()*.22,'rock')
   if(w>.85)obstacle(x,z,w*.83,d*.85)
   else shade(x,z,w*1.84,d*1.87,.68)
 }
 function palm(x,z,h,large=false){
   const y=height(x,z),s=h/14,tx=x+pm()*h*.28,tz=z+pm()*h*.26
   const tip=[tx,y+h,tz],bend=[x+(tx-x)*.24,y+h*.51,z+(tz-z)*.24]
   line([x,y-1,z],bend,.43*s,0x574130,'matte','post')
   line(bend,tip,.32*s,0x795342,'matte','post')
   obstacle(x,z,.48*s)
   const num=large?16:9
   for(let j=0;j<num;j++){
     const length=(4.33+rand()*2.75)*s
     const a=j*2.41
     put('leaf',pick(palette),tx,y+h,tz,length,(.31+rand()*.39)*length,(.55+rand()*.46)*s,
       pm()*.65,a,.4-j/num*.92,'leaf')
   }
   shade(tx,tz,6.2*s,5.3*s,.62)
 }
 function arch(x,z,r,kind){
   const y=height(x,z),lift=r*.23,isIce=kind==='ice',n=isIce?15:19
   for(let i=0;i<=n;i++){
     const t=PI*i/n,a=cos(t),b=sin(t),w=(.13+.14*abs(a)**2)*r
     const px=x+r*a,py=y+lift+b*r*.78
     put('rock',pick(hues),px,py,z+pm()*.085*r,w*1.16,w*1.22,w*.94,pm()*.41,pm()*.63,t,'rock')
     if(isIce){
       put('rock',0xd5f7ff,px,py+w*.67,z,w,.51*w,w*.83,.02,pm()*.27,t*.4,'rock')
       if(b>.41)put('peak',0x8ae2fc,px,py-w*1.11,z+pm()*w,.32*w,(.8+rand())*w,.42*w,PI,0,pm()*.2,'glass')
     }
   }
   for(let s of [-1,1]){
     const px=x+s*r
     obstacle(px,z,r*.285,r*.32)
     put('post',pick(hues),px,y,z,r*.34,r*.8,r*.35,0,0,0,'rock')
     shade(px,z,8,11,.66)
   }
   shade(x,z,r*1.08,r*.25,.43)
 }
 function scatter(n,radius,fn){
    for(let i=0;i<n;i++){
      const x=pm()*1310,z=pm()*1310
      if(clear(x,z,radius))fn(x,z)
    }
 }

 // Small scree is passable. Large outcrops stay outside the road shoulders.
 if(id!==7){
   scatter(id===6?150:290,4,(x,z)=>{
     const r=.85+rand()*3.1
     rock(x,z,r,r*(.44+rand()*.84),r*(.66+rand()*.48))
   })
   for(let i=0;i<490;i++){
     const [a,b,nx,nz,w]=pick(markers),s=rand()>.5?1:-1,d=s*(w+rand()*14)
     const x=a+nx*d+nz*pm()*20,z=b+nz*d+nx*pm()*20,r=.14+rand()*.44
     if(clear(x,z,.5))rock(x,z,r,r*.48,r*.86)
   }
 }
 if(id===2){
   function pyramid(x,z,r){
     const y=height(x,z)-r*.18
     put('tetra',0xe69a55,x,y+r*.48,z,r*1.43,r*1.3,r*1.43,0,0,0,'rock')
     put('tetra',0xffbf3d,x,y+r*1.068,z,r*.139,r*.13,r*.139,0,0,0,'glass')
     obstacle(x,z,.8*r)
     shade(x+r*.24,z+r*.68,r*.97,r*1.64,.77,-.25)
   }
   function spire(x,z,h){
     const y=height(x,z),r=h*.078
     put('box',0xb55a23,x,y+h*.42,z,r*1.55,h*.92,r*1.55,0,0,0,'rock')
     put('tetra',0xfbd35e,x,y+h*.946,z,r*1.1,h*.14,r*1.1,0,0,0,'glass')
     put('box',0x532a22,x,y+h*.434,z+.786*r,.44*r,h*.72,.09)
     for(let j=0;j<6;j++){
       put('box',0xf1b550,x,y+h*(.14+j*.117),z+.86*r,.18*r,.42*r,.15,0,0,.61,'lit')
     }
     for(let f of [.1,.14,.82,.86])put('box',gold,x,y+h*f,z,r*1.61,.12*r,r*1.61,0,0,0,'glass')
     put('box',0xe9a056,x,y+.25*r,z,r*2.31,r*1.16,r*2.31,0,0,0,'rock')
     obstacle(x,z,r*1.11)
   }
   for(let side of [-1,1]){
     spire(side*14,-25,23)
     for(let k=0;k<4;k++)spire(side*18,-58-k*18,13-k*.9)
     for(let k=0;k<5;k++)palm(side*(14+rand()*10),24+pm()*24,8+rand()*7)
   }
   pyramid(101,-91,54);pyramid(187,-119,41);pyramid(-134,-89,42)
   landmark(1,38,(x,z)=>pyramid(x,z,35))
   landmark(2,15,(x,z)=>{
     for(let i=0;i<23;i++)palm(x+pm()*26,z+pm()*26,7+rand()*12)
     const y=height(x,z)
     put('pod',0x35c4c5,x,y+.13,z,10,1.13,11,0,0,0,'glass')
   })
   landmark(3,7,(x,z)=>{spire(x-4,z,30);spire(x+4,z,27)})
   landmark(4,12,(x,z)=>{
     for(let j=-1;j<=1;j++){
       const px=x+j*7,y=height(px,z)
       put('tetra',j?0xe7cd96:0xe98427,px,y+1.6,z,5,4.4,5)
       obstacle(px,z,3)
     }
   })
   scatter(47,8,(x,z)=>{if(rand()<.74)palm(x,z,9+rand()*6);else spire(x,z,6+rand()*14)})
 }
 if(id===3){
   arch(0,-25,18,'ice')
   function glacier(x,z,s){
     for(let i=0;i<6;i++){
       const a=i*2.4,px=x+cos(a)*s*.55,pz=z+sin(a)*s*.55,y=height(px,pz)
       const h=(.91+rand()*1.98)*s,w=s*(.29+rand()*.28)
       put('post',pick(hues),px,y+h*.34,pz,w,h*1.07,w,.09*pm(),i,.14*pm(),'rock')
       put('peak',0xbdf6ff,px,y+h*.95,pz,w*.91,h*.45,w*.91,0,i,.13*pm(),'rock')
       put('shard',0x80f4fd,px,y+h*.43,pz,w*.72,h,w*.68,.11,i,.23,'glass')
       obstacle(px,pz,w)
     }
   }
   for(const [x,z,s] of [[-57,-67,28],[104,-87,34],[26,5,11],[-26,12,9]])glacier(x,z,s)
   scatter(45,24,(x,z)=>glacier(x,z,5+rand()*14))
   landmark(1,18,(x,z)=>glacier(x,z,18))
   landmark(2,15,(x,z)=>{
     const y=height(x,z)
     put('disc',0x37354a,x,y+4,z,10,13,10)
     put('disc',0xcdefff,x,y+9,z,10.1,1,10.1,0,0,0,'lit')
     put('pod',0xeafaff,x,y+10,z,10,10,10,0,0,0,'glass')
     put('ring',0x81ffe9,x,y+12,z,10.3,10.3,10,PI*.5,0,0,'lit');obstacle(x,z,10)
   })
   landmark(3,15,(x,z)=>glacier(x,z,14))
   landmark(4,12,(x,z)=>{
     const y=height(x,z)
     put('post',0xb1ccdd,x,y+10,z,2,23,2)
     for(let h of [14,17,20])put('disc',0x7bffe8,x,y+h,z,2.1,.84,2.1,0,0,0,'lit')
     put('disc',dark,x,y+22,z,4,2,4)
     put('pod',0x9ffffd,x,y+24,z,2.64,2.64,2.64,0,0,0,'lit')
     obstacle(x,z,2)
   })
 }

 if(id===4){
   // A single stratovolcano rises outside the drive boundary. Its radial lava
   // channels and the crater's glowing lip share one triangulated mesh.
   const rings=37,n=112,v=[],colors=[],idx=[],rim=[]
   const vx=-58,vz=-835
   for(let i=0;i<=n;i++)rim.push(172+rand()*12)
   rim[n]=rim[0]
   for(let j=0;j<=rings;j++){
     const t=j/rings,r=53+pow(t,1.43)*311
     for(let i=0;i<=n;i++){
       const a=i*TAU/n+.025*sin(19*t)+.013*cos(27*t)
       const h=rim[i]-t*294+sin(14*a)*9*t+rand()*5
       const radius=r+(sin(a*7)*9+cos(a*24)*6+rand()*4)*t
       const hot=j===0||((i%9===0||i%9===1)&&j<19+10*sin(i*2.5)&&j<32)
       const c=new T.Color(hot?pick([0xff771a,0xff2706,0xffcf54]):pick([0x37212e,0x210f1e,0x181526]))
       v.push(vx+radius*cos(a),h,vz+radius*sin(a))
       colors.push(c.r,c.g,c.b)
       if(j&&i){const k=j*(n+1)+i;idx.push(k-n-2,k-1,k,k,k-n-1,k-n-2)}
     }
   }
   const geom=new T.BufferGeometry()
   geom.setAttribute('position',new T.Float32BufferAttribute(v,3))
   geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.setIndex(idx)
   scene.add(new T.Mesh(geom,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})))
   for(let i=0;i<72;i++){
     const t=rand(),r=4+t*36
     put('rock',pick([0x331a27,0x442431,0x251728]),vx-130*t+pm()*r*2,165+176*t,vz+pm()*32,r*1.7,r,r,0,0,0,'lit')
   }
   for(let i=0;i<180;i++){
     const a=rand()*TAU,d=rand()*98
     put('shard',pick([0xffbe24,0xff6434,0xff7231]),vx+d*cos(a),177+rand()*55,vz+d*sin(a),.7,2.2,.7,.21,a,.44,'lit')
   }
   function basalt(x,z,s){
     const y=height(x,z)
     const r=s*.24
     put('slim',pick(hues),x,y+s*.29,z,r,s*1.21,r,0,0,0,'rock')
     obstacle(x,z,r)
     for(let j of [.37,.415,.84])put('slim',j===.415?0xffaf29:0xff4812,x,y+s*j,z,r*1.012,.016*s,r*1.012,0,0,0,'lit')
     put('slim',0xff3709,x,y+s*.897,z,r*.96,.04,r*.96,0,0,0,'lit')
   }
   for(let i=0;i<21;i++)for(let side of [-1,1]){
     basalt(side*(14+rand()*9),29-i*6,4+rand()*10+(i>7&&i<14?5:0))
   }
   scatter(157,6,(x,z)=>basalt(x,z,5+rand()*16))
   for(let i=1;i<=4;i++)landmark(i,20,(x,z)=>{
     for(let j=-2;j<=2;j++)basalt(x+j*7,z+abs(j)*4,7+3*i+(3-abs(j))*4)
   })
 }
 if(id===5){
   function mesa(x,z,w,h){
     const y=height(x,z)
     obstacle(x,z,w*.87,w*.9)
     const offset=pm()*.24
     for(const [scale,level,tall] of [[1.11,.01,.64],[.92,.36,.14],[.77,.61,.47],[.69,.84,.078],[.76,.91,.09],[.68,.96,.03]]){
       put('post',pick(hues),x,y+h*level,z,w*scale,h*tall,w*scale*.91,0,offset,0,'rock')
     }
     for(let i=0;i<10;i++){
       const a=i*2.4,px=x+w*.72*cos(a),pz=z+w*.72*sin(a),s=.16+rand()*.68
       put('post',pick(hues),px,y+h*(s*.5-.05),pz,w*.24,h*(s+.14),w*.22,pm()*.11,i,pm()*.07,'rock')
     }
     shade(x,z+h*.28,w*1.5,w+h*.58,.79,.4)
   }
   function cactus(x,z,h){
     const y=height(x,z),c=pick([0x196247,0x476330,0x776c33]),r=h*.076
     line([x,y-.3,z],[x,y+h,z],r,c)
     for(let s of [-1,1]){
       const k=h*(.3+.17*rand())
       line([x,y+k,z],[x+s*3*r,y+k+.72*r,z],r*.69,c)
       line([x+s*3*r,y+k+.5*r,z],[x+s*3*r,y+k+h*.37,z],r*.64,c)
     }
     shade(x,z,.77,.9,.76)
   }
   arch(0,-25,19,'red')
   mesa(-66,-89,31,69);mesa(115,-88,39,101);mesa(-144,-26,46,78)
   for(let i=0;i<13;i++)cactus((i%2?1:-1)*(11+rand()*10),27+pm()*58,1.6+rand()*2.9)
   scatter(440,1.6,(x,z)=>cactus(x,z,1+rand()*3.6))
   scatter(92,37,(x,z)=>mesa(x,z,13+rand()*16,21+rand()*75))
   landmark(1,21,(x,z)=>{mesa(x-10,z,8,47);mesa(x+10,z,8,57)})
   landmark(2,12,(x,z)=>{
     const y=height(x,z)
     put('post',0xcdcaba,x,y+19,z,1.32,42,1.32)
     for(let j=0;j<3;j++){
       const a=TAU*j/3
       put('box',0xf9dfc2,x+sin(a)*10,y+40+cos(a)*10,z+1.55,1.35,20,.6,0,0,-a)
     }
     obstacle(x,z,1.3)
   })
   landmark(3,24,(x,z)=>mesa(x,z,20,89))
   landmark(4,17,(x,z)=>arch(x,z,11,'red'))
 }

 if(id===6){
   function tree(x,z,h){
     const y=height(x,z),s=h*.053,leaf=pick(palette)
     put('post',0x473829,x,y+h*.39,z,s,h*.93,s)
     for(let i=0;i<3;i++){
       const a=TAU*i/3,tx=x+cos(a)*h*.177,tz=z+sin(a)*h*.177,ty=y+h*(.71+.24*rand())
       line([x,y+h*.48,z],[tx,ty,tz],s*.42,0x423522)
       put('rock',leaf,tx,ty,tz,s*4,s*2.43,s*4,.18*pm(),a,.3*pm())
     }
     obstacle(x,z,s)
     shade(x,z,h*.35,h*.35,.82)
     shade(x+h*.47,z+h*.88,h*.36,h*.68,.68,-.4)
   }
   function cascade(x,z,w,h){
     const y=height(x,z)
     for(let j=0;j<18;j++){
       const d=pm()*w*2.1,depth=(rand()-.8)*w*.4,t=(.97+rand()*.42)*h
       put('post',pick(hues),x+d,y+t*.34,z+depth,w*.27,t*1.03,w*.29,0,j,.023,'rock')
       put('rock',pick(palette),x+d,y+t*.86,z+depth,w*.32,w*.18,w*.37,.14,j,.1)
     }
     obstacle(x,z,w*1.13,w*.47)
     const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},flow:{value:grain}},
       vertexShader:`varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
       fragmentShader:`varying vec2 v;uniform float clock;uniform sampler2D flow;
       void main(){
         vec3 t=texture2D(flow,vec2(v.x*3.,v.y*.49+clock*.38)).rgb;
         float f=texture2D(flow,vec2(v.x*13.,v.y*.85+clock*.8)).r;
         vec3 c=mix(vec3(.05,.43,.46),vec3(.91,.98,.93),clamp(.42*t.g+.88*f+.51*(1.-smoothstep(.0,.16,v.y)),.0,1.));
         float edge=smoothstep(.0,.17,min(v.x,1.-v.x));
         gl_FragColor=vec4(c,edge*(.63+.36*t.r)*smoothstep(.0,.1,1.-v.y));
         #include <colorspace_fragment>
       }`})
     const stream=new T.Mesh(new T.PlaneGeometry(w*1.46,h),mat)
     stream.position.set(x,y+h*.48,z+w*.43)
     scene.add(stream);updates.push((_,time)=>{mat.uniforms.clock.value=time})
     for(let i=0;i<27;i++){
       const r=1+rand()*3
       put('rock',pick([0xaeefd4,0x89d5dc,0xe0faff]),x+pm()*w*1.16,y+rand(),z+w*.42+rand()*1.2,r*1.4,r*.76,r)
     }
   }
   cascade(-48,-41,23,45)
   for(let i=0;i<94;i++){
     const x=(i%2?1:-1)*(8.6+rand()*13),z=49-i*1.31,y=height(x,z)
     for(let j=0;j<8;j++){
       const t=rand()*2.95+.6
       put('leaf',pick(palette),x,y-.16,z,t,t*.76,t*.21,pm()*.6,j*2.4,.15+rand()*.72,'leaf')
     }
     shade(x,z,2.3,2.7,.73)
   }
   for(let i=0;i<19;i++)for(let s of [-1,1]){
      const x=s*(11+rand()*15),z=33-i*6
      if(i%3)palm(x,z,10+rand()*12,true)
      else tree(x,z,21+rand()*12)
   }
   scatter(375,3,(x,z)=>tree(x,z,16+rand()*23))
   scatter(214,2,(x,z)=>palm(x,z,12+rand()*13))
   for(const [a,b,nx,nz,w] of markers){
     for(let j=0;j<4;j++){
       const d=(j%2?1:-1)*(w+rand()*9),q=pm()*37
       const x=a+nx*d+nz*q,z=b+nz*d-nx*q,y=height(x,z)
       if(!clear(x,z,.3))continue
       for(let k=0;k<6;k++){
         put('leaf',pick(palette),x,y,z,1.3+rand(),.7+rand(),.41,.06,k*2.4,.3+rand()*.66,'leaf')
       }
     }
   }
   for(const i of [1,3])landmark(i,15,(x,z)=>{
     let y=height(x,z)
     for(let j=0;j<8;j++){
       put('box',j===7?gold:pick(hues),x,y+2*j,z,23-j*2,3.1,23-j*2,0,0,0,'rock')
     }
     put('box',dark,x,y+17,z,7,5,7,0,0,0,'rock')
     put('tetra',gold,x,y+22,z,7,6,7,0,0,0,'glass')
     obstacle(x,z,11.5)
   })
   landmark(2,19,(x,z)=>cascade(x,z,14,49))
   landmark(4,10,(x,z)=>tree(x,z,64))
 }

 if(id===7){
   function eclipse(x,z,r){
     const y=r*1.79
     put('ring',0xe9c195,x,y,z,r,r,r,0,0,0,'glass')
     put('hoop',0xfff7d1,x,y,z+.4,r*.952,r*.952,r*.952,0,0,0,'lit')
     put('hoop',0xffcad3,x,y,z,r*1.16,r*1.16,r,.31,-.28,.1,'glass')
     for(let i=0;i<39;i++){
       const a=TAU*i/39
       put('box',i%3?0xefc9aa:0xfff5d3,x+sin(a)*r*.91,y+cos(a)*r*.91,z,.13,i%3?.44:1.22,.17,0,0,-a,'lit')
     }
     shade(x,z,r*1.3,r*.21,.3)
   }
   function balloon(x,z,h,s){
     const color=pick([0xef566e,0xfdb146,0x804892,0x6f52b7,0x358aa7])
     for(let i=0;i<16;i++){
       const a=TAU*i/16
       put('pod',i%2?color:0xffe8cd,x+s*.64*cos(a),h,z+s*.64*sin(a),s*.32,s,s*.32)
     }
     put('post',color,x,h-s*.79,z,s*.8,s*.8,s*.8,PI)
     put('box',0x8d5338,x,h-s*1.58,z,s*.43,s*.31,s*.43)
     for(let k=0;k<4;k++){
       const a=TAU*k/4+PI*.25
       line([x+s*.24*cos(a),h-s*1.45,z+s*.24*sin(a)],[x+s*.64*cos(a),h-s*.96,z+s*.64*sin(a)],s*.016,dark)
     }
   }
   function mirrorSpire(x,z,h){
     put('shard',0xefd2fb,x,h*.5,z,h*.14,h*.6,h*.12,0,0,0,'glass')
     put('ring',0xffe9b2,x,h*.72,z,h*.21,h*.21,h*.21,1.17,0,.26,'lit')
     obstacle(x,z,h*.07)
   }
   eclipse(0,-42,10.2)
   for(let i=0;i<14;i++){
      const t=i*2.4,r=107+rand()*344
      balloon(cos(t)*r,sin(t)*r,24+rand()*54,6+rand()*8)
   }
   for(const [x,z,h,s] of [[-83,-113,23,13],[83,-91,30,11],[133,-175,56,13]])balloon(x,z,h,s)
   for(let s of [-1,1])for(let i=0;i<5;i++)mirrorSpire(s*(18+i*3),28-i*23,6+rand()*12)
   scatter(34,6,(x,z)=>mirrorSpire(x,z,14+rand()*29))
   landmark(1,8,(x,z)=>{
     for(let j=0;j<2;j++)put('peak',0xf2abc0,x,7+14*j,z,7,14,7,j*PI,0,0,'glass')
     obstacle(x,z,6)
   })
   landmark(2,7,(x,z)=>mirrorSpire(x,z,53))
   landmark(3,14,(x,z)=>eclipse(x,z,16))
   landmark(4,6,(x,z)=>{
     function branch(a,theta,len,t){
       const b=[a[0]+sin(theta)*len,a[1]+cos(theta)*len,a[2]+pm()*len]
       line(a,b,len*.07,0xfffbf2,'glass')
       if(t>0)for(let s of [-1,1])branch(b,theta+s*(.22+rand()*.51),len*.76,t-1)
       else put('shard',0xffbab7,...b,.56,.84,.75,0,0,0,'lit')
     }
     branch([x,-1,z],0,9,6);obstacle(x,z,1)
   })
 }
 if(id===8){
   const ribbons=[0xff7823,0x147cdf,0xeeecc9,0xb62d29,0x2b9745,0xffca25]
   function pennants(x,z,r,h){
     const y=height(x,z)
     for(let sign of [-1,1]){
       const px=x+r*sign,py=height(px,z)
       
       line([px,py-1,z],[px,y+h+1.2,z],.16,0x7b4f36)
       put('peak',gold,px,y+h+1.34,z,.29,.72,.29)
       obstacle(px,z,.26)
     }
     let prev=[x-r,y+h,z]
     const n=floor(r*1.7)
     for(let i=0;i<n;i++){
       const t=(i+1)/n
       const b=[x+r*(2*t-1),y+h-r*.17*sin(t*PI),z]
       line(prev,b,.04,dark)
       put('box',ribbons[i%6],(prev[0]+b[0])/2,(prev[1]+b[1])/2-.65,z+.28,.98,1.46,.054,-.36,pm()*.3,pm()*.1)
       prev=b
     }
   }
   function stupa(x,z,s){
     const y=height(x,z)
     for(let i=0;i<4;i++)put('box',i===2?0x862c26:snow,x,y+i*.79*s,z,(6-i)*s,1.08*s,(6-i)*s)
     put('pod',snow,x,y+3.48*s,z,2*s,2*s,2*s)
     put('box',0xa0311f,x,y+5.18*s,z,2.4*s,1.09*s,2.4*s)
     put('peak',gold,x,y+7.7*s,z,1.66*s,4.13*s,1.66*s,0,0,0,'glass')
     for(let i=0;i<6;i++)put('disc',gold,x,y+(5.7+i*.56)*s,z,s*(1.71-.22*i),.17*s,s*(1.71-.22*i))
     obstacle(x,z,s*3)
   }
   function summit(x,z,r,h){
     const y=height(x,z)
     put('rock',0x526175,x,y+h*.04,z,r,h*.55,r,.1,0,.1,'rock')
     put('peak',0x757d8d,x,y+h*.46,z,r,1.26*h,r,0,0,.048,'rock')
     put('peak',snow,x-.025*h,y+h*.82,z,r*.5,h*.59,r*.5,0,0,.048,'rock')
     for(let i=0;i<11;i++){
        const a=i*2.4,s=rand()*.46+.31
        const px=x+cos(a)*r*.57,pz=z+sin(a)*r*.57
        put('shard',0x8a9ba9,px,y,pz,.45*r,h*s,.44*r,.14*cos(a),a,-.17*sin(a),'rock')
        put('shard',snow,px,y+h*s*.31,pz,.4*r,h*s*.6,.38*r,.21*cos(a),a,-.21*sin(a),'rock')
     }
     if(max(abs(x),abs(z))<697)obstacle(x,z,r*.87)
   }
   pennants(0,-16,13,11);pennants(0,-54,16,13)
   for(let sign of [-1,1]){
      stupa(sign*18,11,1.36)
      for(let i=0;i<5;i++)stupa(sign*22,-25-i*12,.71)
   }
   for(let k=0;k<28;k++){
     const a=k*TAU/28,d=822/max(abs(cos(a)),abs(sin(a)))
     summit(d*cos(a),d*sin(a),132+rand()*80,165+rand()*118)
   }
   summit(-106,-60,41,90);summit(98,-84,42,104)
   scatter(37,31,(x,z)=>summit(x,z,12+rand()*13,26+rand()*51))
   landmark(1,16,(x,z)=>{
     for(let i=0;i<9;i++){
       const a=i*2.4,px=x+11*cos(a),pz=z+11*sin(a)
       put('pod',pick([0xe6592a,0xffc944]),px,height(px,pz),pz,3,2.5,3)
       obstacle(px,pz,2.4)
     }
   })
   landmark(2,9,(x,z)=>{
     const y=height(x,z)
     put('post',chrome,x,y+13,z,1,29,1)
     line([x-120,y+41,z],[x+120,y+13,z],.095,dark)
     for(let i=-2;i<3;i++){
       let px=x+i*36,py=y+23-i*4.2
       if(i===0)continue
       put('box',0xcd2b22,px,py,z,4,3.6,3)
       put('box',dark,px,py+.6,z,4.1,1.67,3.1)
       line([px,py+1.5,z],[px,py+4,z],.11,dark)
     }
     obstacle(x,z,1)
   })
   landmark(3,11,(x,z)=>stupa(x,z,3))
   landmark(4,13,(x,z)=>pennants(x,z,11,10))
 }

 tyreWear()
 flush()
 return {height,points,beforeRender:ground.beforeRender,dispose:ground.dispose,update(dt,time,player){for(const fn of updates)fn(dt,time,player)}}
}
