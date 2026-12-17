export function circuit({T,scene,put,texture:tex,point:lane,flare,track}){
 const floor=Math.floor, R=i=>{let r=Math.sin(i*454.387+62.353)*68243;return r-floor(r)}
 const flat=(color,q=1,opts={})=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(q),side:T.DoubleSide,...opts})
 const crowd=tex(2048,512,(g,w,h)=>{
  g.fillStyle='#081326';g.fillRect(0,0,w,h)
  for(let j=0;j<22;j++){
   let y=(j+1)*22
   g.fillStyle='#1a3349';g.fillRect(0,y+7,w,3)
   for(let i=0;i<222;i++){
    let k=i+222*j,x=i*9.22
    if(i%44<3){g.fillStyle='#445261';g.fillRect(x,y-11,10,18);continue}
    if(R(k)<.074)continue
    g.fillStyle=['#9eb9b8','#ec6413','#44aeef','#738793','#29436a','#071525','#1e2b3c','#c2ab7a'][floor(8*R(k+9))]
    g.globalAlpha=.32+.57*R(k+.48);g.fillRect(x,y-8,8,15)
    g.fillStyle=R(k+13)>.5?'#988887':'#050a12';g.fillRect(x+1.5,y-13,6,6)
    g.globalAlpha=1
    if(R(k+.38)>.97){g.fillStyle='#e4f6ff';g.fillRect(x-2,y-11,4,3)}
   }
  }
 })
 const board=tex(2048,128,(g,w,h)=>{
  g.fillStyle='#021225';g.fillRect(0,0,w,h)
  for(let i=0;i<2;i++){
   let x=i*1024
   g.save();g.translate(x,0);g.fillStyle=i?'#038bea':'#eb4708';g.fillRect(0,0,1024,9)
   g.transform(1,0,-.24,1,35,0);g.fillStyle='#ecf6ff';g.font='italic 900 89px Inter';g.fillText('APEX',34,100)
   g.fillStyle='#ffbe14';g.fillText('RUSH',274,100)
   g.fillStyle=i?'#00cbff':'#ff5300'
   for(let j=0;j<6;j++){let a=594+j*69;g.beginPath();g.moveTo(a,24);g.lineTo(a+39,24);g.lineTo(a+71,66);g.lineTo(a+39,108);g.lineTo(a,108);g.lineTo(a+31,66);g.fill()}
   g.restore()
  }
 })
 function billboard(side,sx,z,y,height,x1,x2,mat,unit){
  let n=Math.ceil((z-sx)/2.2),pos=[],uv=[],ix=[]
  for(let j=0;j<=n;j++){
   const s=sx+(z-sx)*j/n
   pos.push(...lane(s,x1*side,y).toArray(),...lane(s,x2*side,y+height).toArray())
   let u=(sx-s)*side/unit
   uv.push(u,0,u,1)
   if(j){let k=j*2;ix.push(k-2,k-1,k,k,k-1,k+1)}
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);scene.add(new T.Mesh(geo,mat))
 }
 const fence=tex(512,256,(g,w,h)=>{
  g.strokeStyle='#9cabb5ac';g.lineWidth=1.5
  for(let x=-h;x<w+h;x+=18)for(let side of [-1,1]){
   g.beginPath();g.moveTo(x,0);g.lineTo(x+side*h,h);g.stroke()
  }
 })
 const wall=flat(0xffffff,.98,{map:board}),stands=flat(0xffffff,.74,{map:crowd}),wire=flat(0x94a7b1,.56,{transparent:true,opacity:.57,depthWrite:false,map:fence})
 const white=0xd2ecff,navy=0x15263f,teal=0x25b5ff,hot=0xff5100
 for(let [lo,hi] of (track.id===1?[[-224,448],[816,1256],[1584,2224],[2592,3008]]:[[-96,418],[1952,2160]]))for(let a of [-1,1]){
  const co=a>0?teal:hot
  billboard(a,lo,hi,.12,1.28,14.35,14.35,wall,21)
  billboard(a,lo,hi,1.5,3.11,14.42,14.92,wire,6)
  for(let [start,end] of [[lo,hi]]){
   billboard(a,start,end,3.25,11.14,20.38,37.65,stands,79)
   billboard(a,start,end,1.81,1.49,20.36,20.36,wall,24)
   billboard(a,start,end,14.35,4.09,37.66,37.69,flat(0x0e2138),1)
   billboard(a,start,end,18.4,3.85,37.69,18.46,flat(0x26384c),1)
   billboard(a,start,end,22.12,1.06,18.48,18.48,wall,17)
  }
  for(let j=lo/8;j<hi/8;j++){
   const s=8*j,len=8*(1-17.61*a*track.bend(s))+.14
   put(s,14.88*a,.75,.77,1.5,len,0x364d65)
   put(s,14.34*a,1.48,.12,.093,len,white,1.5)
   put(s,14.56*a,3,.116,3.19,.157,0x4e6074)
   put(s,14.73*a,4.61,.14,.053,len,0x92a6b6)
   put(s,14.23*a,.104,.098,.18,len,j%4?co:white,2.8)
   put(s,14.73*a,3.4,.17,.063,len,0x557088)
   for(let i=0;i<4;i++)put(s+i*len*.25-3,14.73*a,4.76,.13,.27,.47,i>=2?0xffb321:0xff4010,2.33)

   put(s,28.16*a,20.14,20.45,.28,.65,0x67809a,.66,-a*.197)
   put(s,28.16*a,18.95,20.45,.12,.26,0x374458,.72,-a*.197)
   put(s,32.37*a,15.73,.63,10.44,.49,0x243755,.94,.4*a)
   put(s,19*a,21.47,.24,.34,len-.09,0x242c41)
   put(s,19*a,21.69,.155,.124,len-.17,white,4.27)
   put(s,25*a,20.17,.24,.14,len-.45,co,2.78)
   for(let k=0;k<5;k++){
    const b=21.33+k*3.24
    put(s,b*a,20.93-k*.65,1.44,.2,.28,0x374e6b,.79,(k%2?.71:-.71)*a)
   }
   put(s,34.66*a,14.63,.24,.06,len,co,2.46)
   if(j%3===0){
    put(s,18*a,8.61,.29,13.25,.26,0x354964)
    put(s,17.69*a,14.25,.99,2.53,7.54,0x06121c)
    for(let i=-3;i<=3;i++)for(let k=-1;k<=1;k++){
     put(s+i,17.1*a,14.25+k*.74,.16,.49,.83,white,9.5)
    }
    flare(s,16.82*a,14.22,18,9,0x8ccbff,.49)
    flare(s,16.45*a,14.21,27,.48,0xb2eaff,.63)
   }
   if(j%2===0)put(s,14.34*a,3.14,.22,2.59,.097,co,2.35)
  }
  for(let j=0;j<610;j++){
   const s=lo+R(j+3)*(hi-lo),x=20.6+R(j)*16.46,y=3.75+(x-20.6)*.636,r=R(j+.716)
   put(s,x*a,y,.18+r*.27,.094+r*.16,.12+r*.3,r>.87?0xffb044:white,1.71+r*5.12)
  }
  for(let j=0;j<33;j++){
   const s=lo+R(j+6.73)*(hi-lo),x=a*(72+R(j+.61)*20),w=8+R(j+18)*25,h=28+R(j+21.74)**3*96
   put(s,x,h/2,w,h,w,0x0c182b)
   put(s,x,h+.41,w,.49,w,co,.58);put(s,x,h+3,.6,1,.7,0xff2600,3)
   for(let i=0;i<8;i++)put(s,x-a*w*.51,h*(.35+i*.074),.12,.41,w*.86,i%3?0x35719f:0xb1d9e6,.41)
  }
 }
}
