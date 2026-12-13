import * as T from 'three'
export const V=(...a)=>new T.Vector3(...a)
export const {sin,cos,exp,min,max,abs,PI}=Math,clamp=(n,a=0,b=1)=>min(b,max(a,n)),mix=(a,b,k)=>a+(b-a)*k
export const ss=(a,b,t)=>{const k=clamp((t-a)/(b-a));return k*k*(3-2*k)}
export const fade=(a,b,c,d,t)=>ss(a,b,t)*(1-ss(c,d,t))
export const cuts=[0,1.5,3,4.5,6,7.5,9,10.5,12,13.5,15,16.5,18,19.5,21,22.5,24,27,28.5,30,31.5,33,36]
export const landing=116.1
export function roadY(id,s){
 if(id===1)return -s*.047
 if(id!==2)return 0
 if(s<0)return s<=-42?-3.267:(s+42)*(s+42)/540-3.266667
 if(s<landing)return 8.4*s/54-4.905*(s/54)**2
 const d=min(40,s-landing)
 return -4.6133625-.235*(d-d*d/80)
}
export function route(id){
 const angle=s=>id===1?2.24*ss(-1,101,s)-2.67*ss(155,310,s)+.32*ss(331,426,s):id===3?1.95*ss(-8,118,s):0
 const pts=[]
 let x=0,z=340
 for(let j=-3400;j<=5580;j++){
  const s=j*.1,h=angle(s)
  pts.push([x,z])
  x+=.1*sin(h);z-=.1*cos(h)
 }
 const at=(s,u=0,v=0)=>{
  const idx=clamp(s*10+3400,0,pts.length-1.01),a=idx|0,k=idx-a
  const h=angle(s)
  return V(mix(pts[a][0],pts[a+1][0],k)+u*cos(h),roadY(id,s)+v,mix(pts[a][1],pts[a+1][1],k)+u*sin(h))
 }
 const pitch=s=>Math.atan((roadY(id,s+.45)-roadY(id,s-.45))/.9)
 return {id,angle,at,pitch}
}
function gapTime(t){
 const p=clamp(t-22.5,0,4.5),a=.85,v=(2.15-a)/(4.5-a)
 if(p<a)return p-.5*(1-v)*p*p/a
 if(p>4.5-a){const u=4.5-p;return 2.15-u+.5*(1-v)*u*u/a}
 return v*p+.5*(1-v)*a
}
export function block(i){return i<4?0:i<12?1:i<18?2:3}
export function pose(t,id,red=false){
 let s=0,d=0,yaw=0,brake=false,boost=false,drift=0,ditch=0,bounce=0,air=0,rpm=0,roll=0
 if(id===0){
  s=(t-5.62)*44
  d=-.83+1.62*ss(2.6,5.8,t)
  if(red){s+=13-5*ss(1,6,t);d=2.18}
  boost=!red&&t>4.56
  brake=t<1.46
  rpm=s
 }else if(id===1){
  const a=t-6
  s=28*a+(red?8+2*ss(7.8,10.3,t)-21*ss(13.15,17.8,t):0)
  const j=6+s/28
  const skid=fade(5.94,6.92,8.38,9.54,j)
  const turn=fade(11.47,12.26,12.49,13.46,j)
  const out=fade(15.2,16,16.82,17.7,j)
  drift=max(skid,turn*.88,out*.92)
  d=red?1.34-2.45*ss(8.2,10.4,j)+2.46*ss(10.6,12.4,j):
    -1.85+3.42*ss(6.2,7.75,j)-3.07*ss(8,10.05,j)+3.1*ss(10.22,11.36,j)-5.69*ss(11.48,13.71,j)+3.48*ss(14.98,16.67,j)
  if(!red)ditch=fade(13.44,13.65,14.92,15.21,t)
  yaw=(red?.35:.565)*skid-(red?.25:.42)*turn-(red?.19:.36)*out
  if(red)yaw-=.132*fade(13.43,14.01,14.76,15.58,j)
  roll=ditch*.052
  brake=j<8.52||j>11.45&&j<13.55
  boost=!red&&(t>9.52&&t<10.42||t>15.1)
  rpm=s+10*ss(6.28,9.52,j)+5*ss(12,13.6,j)+5*ss(15,16.55,j)
 }else if(id===2){
  let a=t-22.5
  s=a<0?54*a+1.84*a*a:t<27?54*gapTime(t):landing+54*(t-27)
  d=-.59+.67*ss(18,22,t)
  if(red){s+=-11+13.1*ss(18,19.64,t)-34*ss(19.81,22.47,t);d=2.48}
  boost=!red&&((t>=19.82&&t<22.69)||t>27.23)
  air=fade(22.5,22.85,26.84,27,t)
  roll=air*.067*sin((t-22.5)*1.07)
  yaw=.12*air*sin((t-22.5)*.82)
  bounce=t>27?-exp(-(t-27)*7.3)*sin(25*(t-27)):0
  rpm=s
 }else{
  s=t<30?29*(t-30):t<31.5?29*(t-30):43.5+29*(t-31.5)-8.3*(t-31.5)**2
  drift=fade(29.99,30.74,32.38,33.83,t)
  d=-1.88+3.1*ss(30.03,32.5,t)
  brake=true;yaw=.64*drift;roll=0;rpm=s+10*ss(30,33,t)
 }
 return {s,d,yaw,brake,boost,drift,ditch,bounce,air,rpm,roll}
}
export function vehicleAt(R,t,red=false){
 const a=pose(t,R.id,red),p=a.s
 a.p=R.at(p,a.d,.002-a.ditch*.049);a.h=R.angle(p)
 a.tilt=R.pitch(p)
 if(a.air)a.tilt+=.03*a.air
 a.q=new T.Quaternion().setFromEuler(new T.Euler(a.tilt,-a.h,0,'YXZ')).multiply(new T.Quaternion().setFromEuler(new T.Euler(0,-a.yaw,a.roll,'YXZ')))
 a.point=(x,y,z)=>V(x,y,z).applyQuaternion(a.q).add(a.p)
 return a
}
export function setupCam(cam,R,t,i,a,b,F=t){
 let u=clamp((t-cuts[i])/(cuts[i+1]-cuts[i])),j=ss(0,1,u)
 const p=a.point,m=b.point,r=(s,x,h)=>R.at(a.s+s,a.d+x,h),mid=(q=.5)=>p(0,.63,0).lerp(m(0,.62,0),q)
 let eye,target,fov,roll=0,k=.006
 switch(i){
 case 0:eye=p(-1.22+u*.92,.79+.09*j,3.08+j*.69);target=p(-.66+.19*u,.74,2.2);fov=31;k=.0003;break
 case 1:eye=p(-2.85+.96*u,.26+u*.44,-5.21);target=p(.01,.64,-.51);fov=36+5*u;roll=-.067+.08*u;break
 case 2:eye=p(2.37-.08*u,.27+.13*u,-2.74+1.86*u);target=p(.93,.376,-1.31+.33*u);fov=40;roll=.12-.14*j;break
 case 3:eye=r(-5.41-3.47*u,1.18-1.45*u,.91+1.23*u);target=r(6,.42,1.15);fov=53+8*j;roll=.045*(1-u);break
 case 4:eye=r(-13+7*u,-3+4*u,28-8*u);target=mid(.43);fov=44;roll=.135-.07*u;k=0;break
 case 5:eye=r(6.35-.48*u,-4.85+.6*u,1.36-.91*u);target=p(-.06,.62,-.44);fov=34;roll=-.095+.151*u;break
 case 6:eye=r(-7.14,.92+1.09*u,1.48+.65*u);target=r(2.62,.36,.71);fov=42+6*j;roll=-.082+.12*j;break
 case 7:eye=m(-1.1-1.8*u,1.05,3.22+.69*u);target=p(0,.58,0);fov=34;roll=-.049;break
 case 8:eye=r(-8.5+2*u,1.72,17-5*u);target=mid(.33);fov=52;roll=-.11;break
 case 9:eye=p(-2.13+.18*u,.662-.283*j,-2.55+1.12*u);target=p(-.91,.156,-1.19-.21*u);fov=48;roll=-.102+.046*u;break
 case 10:eye=mid(.5).add(V(0,10.9-1.85*u,0)).add(r(-8.5,3.4-2.8*u,0).sub(r(0,0,0)));target=mid(.49);fov=44;roll=.098-.165*j;break
 case 11:eye=r(6.87+.72*u,2.22-1.93*u,.54+.51*u);target=p(.4,.68,-.24);fov=35+6*u;roll=.069;break
 case 12:eye=r(-6.9-1.86*u,-2.37+2.69*u,1.53-.59*u);target=r(1.36,1.48,.84);fov=42;roll=.084-.14*u;break
 case 13:eye=p(-1.67-.26*u,.34+.18*u,3.95+1.15*u);target=p(-.29,.48,1.96);fov=38+6*u;roll=.046-.129*u;break
 case 14:eye=r(-6.93-1.32*u,.3-.75*u,.86+1.32*j);target=r(4.7,0,1.11);fov=52+9*u;roll=.043*(1-u);break
 case 15:eye=p(4.61+7.65*j,2.71+2.14*j,9.02+2.19*u);target=p(.12,.04,-2.71);fov=39+3*u;roll=.028+.105*j;break
 case 16:eye=p(13.6-5.86*j+2.6*ss(.83,1,u),2.15-2.3*j+7.4*ss(.825,1,u),5.23-12.48*j+5.65*ss(.86,1,u));target=p(0,.52,-.36);fov=29+2.1*j;roll=.08-.146*j;k=.0005;break
 case 17:eye=p(-2.43+1.8*u,.44+u*1.17,6.06+.73*u);target=p(0,.69,.32);fov=39+9*u;roll=.067*(1-j);k+=.111*exp(-u*11);break
 case 18:eye=R.at(-13,-4.96,.32);target=r(0,0,.67);fov=38+23*exp(-(((u-.744)*8)**2));roll=-.07+.124*j;break
 case 19:eye=r(-6.64,2.74-2.43*u,1.17+1.35*j);target=r(1.88,0,.68);fov=45;roll=-.105+.17*j;break
 default:eye=p(-5.08+1.6*j,.54+.45*u,-5.49-.91*u);target=p(0,.63,-.38);fov=30-3*j;roll=.053-.048*j;k=.001
 }
 // Use the same camera for all temporal samples of a single exposure.
 if(F>=7.10&&F<7.75){
  eye=R.at(48,-1.46,.21);target=R.at(34,1.79,.71).lerp(R.at(43.5,1.43,.55),.55*ss(7.29,7.7,t));fov=42+19*ss(7.39,7.75,t);roll=-.107;k=.001
 }
 if(F>=10.50&&F<11.4){
  const v=ss(10.5,11.4,t)
  eye=m(-1.24-.19*v,.77+.1*v,1.12+1.38*v);target=p(-.69,.57,-1);roll=-.076+.12*v;fov=37-6*v
 }
 if(F>=11.85&&F<12){eye=r(-8.5,1.72,17);target=mid(.33);fov=52;roll=-.11;k=.002}
 if(F>=13.10&&F<13.45){
  eye=p(-.93,1.18,-1.35);target=r(6,-1.92,.06);fov=61;roll=-.128+.087*ss(13.1,13.45,t)
 }
 if(F>=13.45&&F<14.1){
  let v=clamp((t-13.45)/.65)
  eye=p(-2.04+.15*v,.63-.31*v,-2.57+1.22*v);target=p(-.91,.176,-1.24-.21*v);fov=46;roll=-.105+.05*v
 }
 if(F>=14.1&&F<14.75){
  let v=ss(14.1,14.75,t)
  eye=m(-1.14,.89+.11*v,.34-1.14*v);target=m(-1.02,.68,2.21).lerp(p(.52,.48,-.21),.35);fov=55+14*v;roll=-.081+.049*v
 }
 if(F>=14.75&&F<16.65){
  let v=ss(14.75,16.65,t)
  eye=mid(.5).add(V(0,11-1.63*v,0)).add(r(-8.7,3.91-3.6*v,0).sub(r(0,0,0)));target=mid(.5);fov=45;roll=.124-.199*v;k=.002
 }
 if(F>=18&&F<18.95){
  let v=ss(18,18.95,t)
  eye=m(-4.1+2.4*v,1.14+.49*v,5.94+v);target=mid(.71-.23*v);fov=38+5*v;roll=.045-.101*v
 }
 if(F>=18.95&&F<19.5){
  eye=R.at(-152,1.05,.136);target=R.at(-177,1.11,1.08);roll=.019;fov=62;k=.001+.018*fade(19.18,19.27,19.35,19.54,t)
 }
 if(F>=21.82&&F<22.5){
  eye=R.at(2.71,3.08,.24);target=R.at(-13.51,.19,1.05);fov=33+37*ss(22.26,22.59,t);roll=-.094;k=.0021
 }
 if(F>=22.5&&F<23.65){
  let v=ss(22.5,23.65,t)
  eye=V(12+46*v,2.21+13*v,3-9*v);target=p(0,.22,-1.5-12*v);fov=35+11*v;roll=-.024;k=.00031
 }
 if(F>=23.65&&F<24.55){
  let v=ss(23.65,24.55,t)
  eye=p(8+5*v,2.14+2.65*v,9.05+1.18*v);target=p(.12,.04,-2.71);fov=39+3*v;roll=.028+.105*v;k=.0003
 }
 if(F>=24.55&&F<26.25){
  let v=ss(24.55,26.25,t)
  eye=p(10.63-5*v,1.18-1.74*v,5.01-11.48*v);target=p(0,.52,-.36);fov=27+5*v;roll=.08-.146*v;k=.00029
 }
 if(F>=26.25&&F<27){
  let v=ss(26.25,27,t)
  eye=R.at(123.4,1.84,.29);target=p(0,.51,-.34);fov=14+18*v;roll=.056-.084*v;k=.0003
 }
 const shake=k*(1+sin(t*33)*.24)
 eye.add(V(sin(52*t)*shake,sin(70.1*t)*shake,0))
 cam.position.copy(eye);cam.up.set(0,1,0)
 cam.fov=fov;cam.updateProjectionMatrix();cam.lookAt(target);cam.rotateZ(roll+shake*.35*sin(t*59.4));cam.updateMatrixWorld()
 return eye.distanceTo(target)
}
