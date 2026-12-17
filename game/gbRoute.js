// Distance along the centreline, in metres. Right is positive.
// Paired easements leave both the loop and the jump on a level tangent.
export const turns=[
 [94,222,.0096],[246,374,-.0096],
 [447,552,-.0105],[564,720,.0135],[734,839,-.009557142857],
 [1322,1435,.009],[1455,1568,-.009],
 [1826,1963,-.0087],[1980,2117,.0087]
]
export function bend(s){
 if(s>=2160&&s<4704)return back(s).k
 for(let [a,b,k] of turns)if(s>=a&&s<b)return k*Math.sin((s-a)/(b-a)*Math.PI)
 return 0
}
const curve=[{x:0,z:0,yaw:0}]
for(let s=0;s<2160;s++){
 const p=curve[s],k=bend(s+.5),h=p.yaw+.5*k

 curve.push({x:p.x+Math.sin(h),z:p.z-(s>=900&&s<1300?0:Math.cos(h)),yaw:p.yaw+k})
}
function original(s){
 if(s<0)return {x:0,z:-s,yaw:0}
 const j=Math.min(2159,Math.floor(s)),a=curve[j],b=curve[j+1],t=s-j
 const u=Math.min(1,Math.max(0,(s-900)/400))
 return {x:a.x+(b.x-a.x)*t+63*u*u*(3-2*u),z:a.z+(b.z-a.z)*t-400/(2*Math.PI)*Math.sin(u*2*Math.PI),yaw:a.yaw+(b.yaw-a.yaw)*t}
}

export const LAP=4800
// Join the two stadium tangents with two hairpins and an arc-length
// sampled double S. Solve both radii from the available distance.
const anchor=original(2160),span=96-anchor.z,mid=[{x:0,z:0,d:0}]
for(let i=1;i<=4096;i++){
 const z=span*i/4096,x=38*(1-Math.cos(4*Math.PI*i/4096)),p=mid[i-1]
 mid.push({x,z,d:p.d+Math.hypot(x-p.x,z-p.z)})
}
const length=mid.at(-1).d,r1=((4704-2160-length)/Math.PI-anchor.x/2)/2,r2=r1+anchor.x/2
const enter=2160+r1*Math.PI,leave=enter+length
turns.push([2160,enter,1/r1])
for(let i=0;i<5;i++)turns.push([enter+length*Math.max(0,i/4-.125),enter+length*Math.min(1,i/4+.125),i%2?.002:-.002])
turns.push([leave,4704,1/r2])
function back(s){
 if(s<enter){
  const yaw=(s-2160)/r1
  return {x:anchor.x+r1*(1-Math.cos(yaw)),z:anchor.z-r1*Math.sin(yaw),yaw,k:1/r1}
 }
 if(s>=leave){
  const yaw=(s-4704)/r2
  return {x:r2*(1-Math.cos(yaw)),z:96-r2*Math.sin(yaw),yaw,k:1/r2}
 }
 let l=0,h=4096
 while(h-l>1){let n=(l+h)>>1;if(mid[n].d<s-enter)l=n;else h=n}
 const a=mid[l],b=mid[h],z=a.z+(b.z-a.z)*(s-enter-a.d)/(b.d-a.d)
 const w=Math.PI*4/span,slope=38*w*Math.sin(w*z)
 return {x:2*r2+38*(1-Math.cos(w*z)),z:anchor.z+z,yaw:Math.PI-Math.atan(slope),k:-38*w*w*Math.cos(w*z)/(1+slope*slope)**1.5}
}
export function route(s){
 if(s>=LAP)s%=LAP
 if(s< -96)s+=LAP
 if(s>=4704)return original(s-LAP)
 return s<2160?original(s):back(s)
}
