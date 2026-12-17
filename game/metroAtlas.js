// One atlas per city. Pixel rectangles are shared by the facade and street batches.
export function metroAtlas(T,night,random){
 const surface=document.createElement('canvas')
 surface.width=surface.height=2048
 const g=surface.getContext('2d')
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 const line=(x,y,u,v,c,w=1)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 const label=(s,x,y,size,max,c,font='Arial, "Microsoft YaHei", sans-serif')=>{
  g.font='900 '+size+'px '+font;g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y,max)
 }
 const disc=(x,y,r,c,w=0)=>{
  g.beginPath();g.arc(x,y,r,0,Math.PI*2)
  if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke()}else{g.fillStyle=c;g.fill()}
 }
 const poly=(coords,c)=>{g.beginPath();for(const [x,y] of coords)g.lineTo(x,y);g.closePath();g.fillStyle=c;g.fill()}
 function gradient(x,y,u,v,...colors){
  const a=g.createLinearGradient(x,y,u,v);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a
 }
 function local(x,y,w,h){g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip()}
 rect(0,0,2048,2048,'#fff')
 // Curtain walls. The mullions and individual office lights survive downsampling.
 const pane=night?['#162544','#172044','#1c2543','#181832','#211d43']:['#b2effc','#64c6e4','#8adcf5','#52adcb','#a0d9f2']
 rect(0,0,1024,1024,night?'#0b1024':'#174765')
 for(let y=0;y<1024;y+=32){
  const lit=random(),tone=random()
  for(let x=0;x<1024;x+=32){
   const on=night&&random()<.072+.27*lit
   const col=on?(tone>.53?['#ebb1a0','#fff1c6','#fd9e64','#925785']:['#66a6ff','#6ef2ff','#8369fb','#cff3ff'])[random()*4|0]:pane[random()*5|0]
   rect(x+1,y+1,30,27,col)
   rect(x+1,y+12,30,16,night?'#07082e61':'#102d4b39')
   rect(x+1,y+21,30,random()*6,'#0f15325e')
   rect(x+1,y+1,8+21*random(),1.8,on?'#fff':night?'#454672':'#f2fcff')
   if(random()>.44)rect(x+17,y+2,1.5,24,night?'#15152e':'#37749c')
  }
  rect(0,y+30,1024,1,night?'#37426a':'#e2f6ff')
 }
 if(!night){
  rect(0,0,1024,1024,gradient(0,0,0,1024,'#d8ffffb8','#39b2da17','#102b5166','#08223db8'))
  for(let x=-512;x<1024;x+=390)poly([[x,0],[x+190,0],[x+690,1024],[x+500,1024]],'#ffffff30')
 }
 // Inset lobby with lit soffit, shelves and the occasional closed shutter.
 local(1024,0,1024,256)
 rect(0,0,1024,256,gradient(0,0,0,256,...(night?['#ffe1a4','#28192e','#110d23']:['#ddfbff','#5d9fc9','#183e64'])))
 for(let x=0;x<1024;x+=128){
  rect(x+7,61,110,120,night?'#3c233c':'#a6d9f4')
  if(night)for(let j=0;j<3;j++)for(let i=0;i<7;i++){
   const h=7+random()*17
   rect(x+i*15+12,93+j*35-h,11,h,['#df6668','#f8b37a','#bb788f','#ffc076','#4d2e5c'][random()*5|0])
   rect(x+i*15+12,93+j*35,15,2,'#ffdab4')
  }
  rect(x+9,18,105,6,night?'#fffbdb':'#f1fcff')
  rect(x+5,196,118,43,night?'#65304c':'#1c5273')
  rect(x,0,7,256,'#0b172d')
  rect(x,37,128,4,'#081126')
  rect(x+64,39,3,217,'#090f27')
  poly([[x+10,0],[x+45,0],[x+92,256],[x+65,256]],'#fff2')
 }
 g.restore()
 const banners=night?[
  ['星   港    /    E A S T     D O C K S     ↑','#101336','#66ffed'],
  ['夜光工坊      ·      AFTER DARK','#d82652','#fffdd6'],
  ['N E O   /  7       地下商店街','#162984','#a2ffff'],
  ['P I T   S T O P    //    急 速 充 电','#ffac35','#260923'],
  ['午夜食堂      24 H   OPEN','#330c30','#ff8766'],
  ['E C H O      电 子 音 像','#2d1569','#ff99fb']
 ]:[
  ['O R B I T A L     /     T E R M I N A L     ↑','#116185','#ffffff'],
  ['航 天 中 心     /     ASCENT','#fbfcfe','#082859'],
  ['P U L S A R     0 7','#0d2d4e','#50fff4'],
  ['G A T E    1 2     /     登 舰 口','#ffb42d','#102446'],
  ['A U R O R A    +    天 穹 花 园','#2b87ac','#f4ffff'],
  ['S O L A R      /      轨 道 城','#f8fffe','#116386']
 ]
 banners.forEach(([s,bg,fg],i)=>{
  local(1024,256+i*128,1024,128)
  rect(0,0,1024,128,bg);rect(0,6,1024,2,fg);rect(0,120,1024,2,fg)
  for(let j=0;j<3;j++)for(let k of [14,931])poly([[k+j*22,36],[k+13+j*22,36],[k+26+j*22,64],[k+13+j*22,92],[k+j*22,92],[k+13+j*22,64]],fg)
  label(s,512,67,80,777,fg)
  g.restore()
 })
 const palettes=night?[
  ['夜行狐','V U L P E S','#ff155d','#2a052b','#ffe792'],['天眼社','O P T I C','#0af4ff','#061356','#ffeeb3'],
  ['不夜城','S O L I S','#fe582d','#5d1121','#ffde53'],['星云阁','L U N A','#8149ff','#0d0938','#fac5ff'],
  ['游乐町','A R C A D E','#ff2865','#230625','#8bfff9'],['霓虹湾','H A R B O R','#4b27fe','#001340','#ff8acf'],
  ['光速改','T U R B O','#ff8425','#28142f','#ffffc9'],['电波塔','R A D I O','#13d2d7','#141459','#dbff72']
 ]:[
  ['天航局','A S T R A','#007aa1','#082c60','#85fcff'],['星轨线','O R B I T','#fff6d9','#286282','#ffc048'],
  ['星港城','H A V E N','#ff8628','#813a00','#fff5db'],['云海港','E T H E R','#01befa','#002576','#eefffe']
 ]
 for(let i=0;i<8;i++){
  const [name,latin,c,ink,tint]=palettes[i%palettes.length]
  local(i*256,1024,256,1024)
  rect(0,0,256,1024,gradient(0,0,210,1024,ink,c,ink,ink))
  for(let x=0;x<256;x+=16)rect(x,0,1,1024,'#fff2')
  rect(10,10,236,42,c);label(latin,128,33,29,214,ink)
  if(night&&i%4===0){
   // A geometric fox with split, mirrored planes and an inset eye.
   disc(128,239,115,'#ff733c');disc(128,239,116,tint,3)
   g.save();g.translate(128,210)
   for(let side of [-1,1]){
    g.save();g.scale(side,1)
    poly([[0,-19],[32,-36],[112,-124],[98,8],[123,75],[77,64],[0,159]],ink)
    poly([[49,-29],[100,-98],[90,-6],[78,-17]],tint)
    poly([[59,-20],[95,-80],[83,-15]],c)
    poly([[0,-4],[25,-17],[59,-11],[98,51],[51,58],[0,146]],'#ffefcd')
    poly([[0,-5],[17,12],[0,41]],ink)
    poly([[29,3],[83,28],[44,21],[69,48],[17,19]],c)
    poly([[71,34],[53,60],[26,55],[12,33],[44,48]],ink)
    poly([[57,50],[48,57],[30,51],[24,44]],tint)
    poly([[9,92],[26,65],[69,66],[32,76]],c)
    poly([[0,105],[16,105],[0,119]],ink)
    g.restore()
   }
   g.restore()
  }else if(night&&i%4===1){
   for(let j=0;j<12;j++){g.strokeStyle=tint;g.lineWidth=1;g.beginPath();g.ellipse(128,226,109+j*5,40+j*10,.4,0,Math.PI*2);g.stroke()}
   disc(128,227,87,ink);disc(128,227,75,tint,5);disc(128,227,51,c,23)
   for(let j=0;j<14;j++){let a=j*Math.PI/7;line(128+52*Math.cos(a),227+52*Math.sin(a),128+70*Math.cos(a+.2),227+70*Math.sin(a+.2),ink,5)}
   disc(153,210,12,'white')
  }else if(i%4===2){
   disc(128,229,108,tint)
   for(let j=0;j<12;j++)rect(12,210+12*j,233,j+1,c)
   poly([[0,316],[61,273],[77,282],[125,240],[183,286],[200,276],[256,331],[256,374],[0,374]],ink)
   poly([[105,261],[125,240],[151,264],[126,255],[118,263]],'#ffffff')
  }else{
   disc(128,231,91,tint);disc(128,231,68,ink);disc(128,231,62,c,3)
   g.save();g.translate(128,231);g.rotate(-.45)
   for(let j=0;j<3;j++){g.strokeStyle=tint;g.lineWidth=4;g.beginPath();g.ellipse(0,0,178,12+j*12,0,0,Math.PI*2);g.stroke()}
   disc(136,2,10,'#fff');g.restore()
  }
  g.shadowColor=c;g.shadowBlur=19
  for(let j=0;j<3;j++)label(name[j],128,501+j*157,147,196,'#fffceb')
  g.shadowBlur=0;label('S E C T O R    0'+(i+1),128,940,21,230,tint)
  for(let j=0;j<3;j++)rect(14,961+12*j,228,8,c)
  if(night)for(let y=0;y<1024;y+=5)rect(0,y,256,1,'#07033130')
  g.restore()
 }
 // Flat faces sample a neutral texel here.
 rect(2030,1010,18,14,'white')
 const map=new T.CanvasTexture(surface)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
