// Trackside details are grouped into the same 100 m instance batches as the rails.
export function venue({track,put,rand,point,T,scene,texture},gantry){
 const {id,LAP,loop,jump}=track
 const accent=[0,0xffb229,0x28e3cf,0x69dcff,0xffbd44][id]
 const slate=0x263952,white=0xd7ebff,orange=0xff612b
 const title=['','NIGHT   /   SPRINT','NEON   /   FOLD','ORBIT   /   360','CANYON   /   AIR'][id]
 const map=texture(1024,128,(g,w,h)=>{
  g.fillStyle='#091328';g.fillRect(0,0,w,h)
  g.fillStyle='#'+accent.toString(16).padStart(6,'0')
  for(let i=0;i<6;i++){g.fillRect(i*23,0,12,h);g.fillRect(w-12-i*23,0,12,h)}
  g.font='italic 900 76px Arial';g.textAlign='center';g.fillText(title,512,92)
 })
 const banner=new T.MeshBasicMaterial({map})
 for(const q of [0,LAP/2]){
  gantry(q)
  for(const s of [q+113,q+LAP/2-150]){
   const m=new T.Mesh(new T.PlaneGeometry(27,3.38),banner)
   m.position.copy(point(s,0,9));m.rotation.y=-track.route(s).yaw;scene.add(m)
   for(const d of [-1,1])put(s,14*d,4.9,.5,10,.8,slate)
  }
 }
 for(let s=0;s<LAP;s+=6){
  const a=s-loop(s),b=s-jump(s)
  if(b>=0&&b<=60)continue
  const orbit=id===3&&a>-30&&a<430
  const stadium=id===1&&[[-224,448],[816,1256],[1584,2224],[2592,3008],[3376,3600]].some(([l,h])=>s>=l&&s<h)
  const canyon=id===4,half=track.edge(s)
  put(s,0,-1.12,2*(half+1),1.56,7.4,canyon?0x452b26:slate)
  for(const d of [-1,1]){
   if(orbit){
    put(s,14.5*d,-.5,2.6,1.6,6.5,slate)
    put(s,14.5*d,.4,.44,.25,6.6,accent)
    if(s%24===0){
     put(s,15*d,5.8,1,12,2,slate)
     put(s,14.4*d,6,.3,10,.76,accent)
     put(s,7.6*d,12.2,16.2,.92,2,slate)
     put(s,8.5*d,11.6,12,.25,1,a>120&&a<275?orange:accent)
    }
    continue
   }
   if(canyon){
    if(s%24===0){
     const r=rand(),h=16+72*r,x=d*(51+rand()*41)
     for(let i=0;i<8;i++){
      const w=38-i*2+rand()*4
      const color=[0x813d31,0xb05334,0xd8854e,0x9b4835][i%4]
      const y=h*(i/8-.35)
      for(let k=0;k<3;k++)put(s,x,y,w,h*.15,w*.52,color,.72+rand()*.3,0,k*Math.PI/3+r*.4)
      put(s,x,y+.045*h,w+.5,h*.019,w*.68,0x67312a,.85,0,r*.5)
      put(s,x-d*w*.45,y,4+rand()*4,h*.15,6+rand()*8,color,.78,0,-r*.36)
     }
     put(s,(half-1)*d,-21,3.1,42,3.1,0x683C33)
    }
    put(s,(half+1.5)*d,-1.7,.8,3,7,0x8e4030)
    if(b>-220&&b<210){
     put(s,(half+1.9)*d,1.5,.45,3.5,.75,orange)
     put(s,(half+1.9)*d,3.4,.58,.42,6.6,white,1,0,b>60&&b<130?-d*.071:0)
     if(s%36===0&&(b<0||b>130)){
      put(s,15*d,8,1.9,24,2.2,0x9d4126)
      put(s,15*d,20.2,2.4,.8,2.8,accent)
      for(const f of [-1,1])put(s+f*7.7,d*15,10,.54,.57,20.7,white,1,0,0,-f*.69)
     }
    }
    continue
   }
   if(s%30===0){
    const x=d*((id===3?108:56)+rand()*42),h=24+rand()*92
    put(s,x,h*.5-12,21,h,24,id===3?0x233858:0x112341)
    put(s,x,h-12,22,.62,25,accent,.6)
    for(let i=0;i<14;i++){
     const y=h*(.15+i*.059)-12
     put(s,x-d*10.6,y,.24,.69,20,rand()>.78?accent:0x7092b3,.54)
     for(let j=0;j<6;j++)if(rand()>.4)put(s,x+3*j-7.5,y,2,.94,24.3,j%3?0x4c79a5:0xffd19d,.56)
    }
   }
   if(stadium)continue
   if(s%24===0){
    put(s,15.4*d,5.3,.38,11,.51,slate)
    put(s,13.3*d,10.8,4.9,.47,.83,white)
    put(s,15.1*d,6,.19,9,.22,accent)
   }
   if(id===3){
    put(s,15*d,-1,3,2,7.3,slate)
    if(s%48===0)for(let j=0;j<4;j++){
     put(s,d*(18+j*1.9),2+j*3,2.5,4.4,3.2,slate)
     put(s,d*(18+j*1.9),4.3+j*3,2.5,.25,3.2,accent)
    }
   }else if(id===1){
    put(s,17*d,2,.6,4,7.6,slate)
    put(s,16.62*d,2.3,.16,1.9,6.2,s%36<18?accent:0x0b1525)
    if(s%48===0){
     put(s,20*d,11,1.25,22,1.25,slate)
     for(let i=0;i<6;i++)put(s,17*d,18+i*.52,8,.33,.7,white,.85)
    }
   }
  }
 }
}
