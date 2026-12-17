import * as gp from './gbRoute.js'
const {sin,cos,PI,floor}=Math
const designs=[
 null,
 // Distance, entry and exit stations with signed heading changes in degrees.
 [3600,[[210,420,62],[465,660,-56],[810,1110,94],[1230,1440,55],[1520,1680,25]],
 [135,330,520,730,945,1175,1350,1550,1720],[278,622,864,1280,1600]],
 [4200,[[180,390,-58],[430,675,86],[720,870,43],[925,1150,-69],[1200,1530,112],[1630,1860,66]],
 [118,300,524,700,865,1070,1235,1440,1650,1850,2030],[226,462,670,830,1000,1320,1520,1740,1950]],
 [4400,[[830,1090,74],[1180,1380,-46],[1460,1830,122],[1900,2080,30]],
 [120,290,470,635,805,1030,1230,1400,1620,1810,2020],[195,555,930,1340,1560,1910]],
 [4600,[[805,1030,-51],[1100,1500,143],[1570,1790,61],[1840,2000,-34],[2030,2240,61]],
 [115,300,495,785,965,1175,1385,1595,1820,2010,2210],[190,896,1280,1500,1755,2130]]
]
function special(course,loops,jumps){
 const nearest=arr=>s=>arr.length===2&&s>course.LAP/2?arr[1]:arr[0]??-10000
 const loop=nearest(loops),jump=nearest(jumps)
 const angle=s=>Math.max(0,Math.min(1,(s-loop(s))/400))*2*PI
 const edge=s=>{const d=s-jump(s)-60;return d>=0&&d<70?7+5*d/70:12}
 return {...course,loops,jumps,loop,jump,angle,edge}
}
function venue(id){
 const [LAP,plan,arrows,blocks]=designs[id],half=LAP/2
 const repeat=rows=>[...rows,...rows.map(([q,...r])=>[q+half,...r])]
 const turns=[0,half].flatMap(offset=>plan.map(([a,b,d])=>[a+offset,b+offset,d*PI/180]))
 const pads=repeat(arrows.map((q,i)=>[q,id===4&&q===495?0:(i%2?-4:4)]))
 const gates=repeat(blocks.map((q,i)=>[q,(i%2?1:-1)*(id===2?3.45:4.8)]))
 for(const pair of [pads,gates])for(let i=pair.length/2;i<pair.length;i++)pair[i][1]*=-1
 // Each half rotates exactly 180 degrees. Integrate the two tangent frames
 // together so the line closes without stretching the final corner.
 const path=[],k=new Float64Array(LAP)
 for(const [a,b,theta] of turns)for(let i=a;i<b;i++)k[i]=theta*sin((i+.5-a)*PI/(b-a))*sin(PI/(2*(b-a)))
 let x=0,z=0,yaw=0
 for(let i=0;i<=LAP;i++){
  path.push({x,z,yaw})
  const t=i%half-360
  if(id===3&&t>=0&&t<400){
   const dir=i<half?1:-1,u=t/400,v=(t+1)/400
   x+=dir*63*(v*v*(3-2*v)-u*u*(3-2*u))
   z-=dir*400/(2*PI)*(sin(v*2*PI)-sin(u*2*PI))
  }else if(i<LAP){
   x+=sin(yaw+k[i]/2);z-=cos(yaw+k[i]/2);yaw+=k[i]
  }
 }
 const wrap=s=>(s%LAP+LAP)%LAP
 function route(s){
  const t=wrap(s),j=floor(t),f=t-j,a=path[j],b=path[j+1]
  return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,yaw:a.yaw+(b.yaw-a.yaw)*f}
 }
 return special({id,LAP,turns,route,bend:s=>k[floor(wrap(s))],pads,gates},
  id===3?[360,half+360]:[],id===4?[560,half+560]:[])
}
export function courses(pads,gates){
 return [special({...gp,id:0,pads,gates},[900],[1690]),...[1,2,3,4].map(venue)]
}

