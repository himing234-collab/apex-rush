import {clamp} from './gravityRace.js'

const W=370,H=245,ink='#031026',ahead='#77eff6',gold='#ffcf19'
const {sin,cos,PI,hypot,atan2,min,max}=Math
// Oblique atlas: the horizontal axis follows the track's forward axis, with
// a small amount of lateral perspective. Lift the helix out of the map plane.
function chart(start,end,{route,angle}){
 const points=[]
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
 for(let s=start;s<=end;s++){
  const q=route(s),a=angle(s),h=400/(2*PI)*(1-cos(a))
  // Widen the loop only at cup scale so the return crossing stays visible.
  const x=-q.z+.16*q.x+.12*h+(end-start>1000?46*sin(a):0)
  const y=-1.22*q.x-.135*x-2.12*h
  points.push({x,y})
  left=min(left,x);right=max(right,x);top=min(top,y);bottom=max(bottom,y)
 }
 const sx=(W-75)/(right-left),sy=(H-81)/(bottom-top)
 for(const p of points){
  p.x=29+(p.x-left)*sx
  p.y=48+(p.y-top)*sy
 }
 function at(s){
  const i=clamp(s-start,0,end-start),lo=Math.floor(i),f=i-lo
  const a=points[lo],b=points[min(lo+1,end-start)]
  const p=points[max(0,lo-5)],q=points[min(lo+5,end-start)]
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,angle:atan2(q.y-p.y,q.x-p.x)}
 }
 function segment(from,to){
  const path=new Path2D(),a=at(from),b=at(to)
  path.moveTo(a.x,a.y)
  for(let s=Math.ceil(from);s<to;s+=4){
   const p=points[s-start]
   path.lineTo(p.x,p.y)
  }
  path.lineTo(b.x,b.y)
  return path
 }
 return {start,end,at,segment,outline:segment(start,end)}
}

export function mapHUD(canvas){
 if(!canvas.hasAttribute('width'))canvas.width=W
 if(!canvas.hasAttribute('height'))canvas.height=H
 const g=canvas.getContext('2d')
 const base=document.createElement('canvas'),bg=base.getContext('2d')
 let map
 const arrow=new Path2D('M14 0 L-9 9 L-5 0 L-9 -9 Z')
 function line(ctx,path,width,color){
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(path)
 }
 function drawBase(){
  base.width=canvas.width;base.height=canvas.height
  bg.setTransform(base.width/W,0,0,base.height/H,0,0)
  bg.lineJoin=bg.lineCap='round'
  const {outline,end}=map
  bg.shadowColor='#02091bce';bg.shadowBlur=12;bg.shadowOffsetY=4
  line(bg,outline,17,'#041626bd')
  bg.shadowBlur=bg.shadowOffsetY=0
  line(bg,outline,13,'#d2feff87')
  line(bg,outline,10,'#10223f')
  line(bg,outline,4.4,ahead)
  for(const lip of map.jumps){
   const gap=map.segment(lip,lip+60)
   line(bg,gap,7,'#192e45')
   bg.setLineDash([1,6]);line(bg,gap,3.5,ahead);bg.setLineDash([])
  }
  const goal=map.at(end)
  bg.translate(goal.x,goal.y)
  const staff=new Path2D('M0 -4 L0 -34')
  line(bg,staff,6,ink);line(bg,staff,2.4,'white')
  bg.fillStyle=ink;bg.fillRect(-1,-36,28,22)
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)if((i+j)%2===0){
   bg.fillStyle='white';bg.fillRect(1+i*6,-34+j*6,6,6)
  }
 }
 function dot(x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*PI);g.fill()
 }
 return race=>{
  if(!race)return
  const {start,end,p,cars}=race
  if(!map||map.start!==start||map.end!==end||base.width!==canvas.width||base.height!==canvas.height){
   map=chart(start,end,race.track);map.jumps=race.track.jumps;drawBase()
  }
  g.setTransform(1,0,0,1,0,0)
  g.clearRect(0,0,canvas.width,canvas.height)
  g.drawImage(base,0,0)
  g.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
  g.lineJoin=g.lineCap='round'
  line(g,map.segment(start,clamp(p.s,start,end)),5.6,gold)
  const hero=map.at(p.s)
  // Use the road normal to preserve lane order at low map resolutions.
  // A short local separation pass keeps the crowded opening grid readable.
  const goal=map.at(end)
  const dots=cars.filter(c=>c!==p&&(!c.finish||race.t-c.finish<.54)).map(c=>{
   const pos=map.at(c.s)
   const shift=c.x*1.06
   const gap=p.s-c.s
   return {x:pos.x-sin(pos.angle)*shift,y:pos.y+cos(pos.angle)*shift,
    near:!c.finish&&gap>=-1&&gap<10&&Math.abs(p.x-c.x)<4.5&&!c.ghost&&!c.fall,car:c}
  })
  for(let k=0;k<7;k++)for(let i=0;i<dots.length;i++){
   const a=dots[i]
   if(a.x>goal.x-5&&a.y<goal.y-11&&a.y>goal.y-40)a.x=goal.x-5
   for(let j=i+1;j<=dots.length;j++){
    const b=dots[j]||hero
    const dx=a.x-b.x,dy=a.y-b.y
    const r=b===hero?18:10
    if(dx*dx+dy*dy>=r*r)continue
    const d=hypot(dx,dy)
    const f=d>.001?dx/d:cos(2.4*i),h=d>.001?dy/d:sin(2.4*i)
    const diff=(r-d)*(b===hero?1:.5)
    a.x+=f*diff;a.y+=h*diff
    if(b!==hero){b.x-=f*diff;b.y-=h*diff}
   }
  }
  for(const d of dots){
   g.globalAlpha=d.car.finish?clamp(1-(race.t-d.car.finish)/.54,0,1):d.car.ghost?.58:1
   dot(d.x,d.y,6.2,ink)
   if(d.near)dot(d.x,d.y,5.4,'#ff6729')
   dot(d.x,d.y,d.near?2.9:3.95,'white')
  }
  g.globalAlpha=1
  g.save();g.translate(hero.x,hero.y);g.rotate(hero.angle)
  line(g,arrow,8,ink);line(g,arrow,3.7,'#fff')
  g.fillStyle=gold;g.fill(arrow)
  g.restore()
 }
}
