const TAU=Math.PI*2, rad=TAU/360
const run=[[1.49,5260],[2.73,7690],[2.87,5880],[4.45,8040]]
const blip=[[11.36,7630],[11.61,5380],[11.70,7210],[12.32,6040]]
function rpm(t) {
 const a=t<6?run:blip
 let i=1
 while(i<a.length-1&&a[i][0]<t)i++
 const [x,y]=a[i-1],[z,w]=a[i]
 return (y+(t-x)/(z-x)*(w-y))/1000
}
let grit
function texture(g){
 if(!grit){
  let c=document.createElement('canvas');c.width=c.height=512
  const a=c.getContext('2d'),v=a.createImageData(512,512)
  let seed=97
  for(let i=0;i<v.data.length;i+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   v.data[i]=v.data[i+1]=v.data[i+2]=(seed>>>31)*255
   v.data[i+3]=seed>>>28
  }
  a.putImageData(v,0,0);grit=c
 }
 return g.createPattern(grit,'repeat')
}
export function tach(g,t){
 const late=t>7,u=late?(t-11.4)/.45:(t-2.45)/.55
 const angle=n=>rad*(-219+n*28)
 const power=rpm(t),rot=angle(power)
 const shift=Math.exp(-Math.abs(t-(late?11.58:2.78))*28)
 const az=(late?-10+4*u:-16-3*u)*rad
 const s=(late?1.21-.055*u:1.018+.104*u)+.014*shift
 const x=(late?565+54*u:808-79*u)+Math.sin(52*t)*(1.5+6*shift)
 const y=(late?912-33*u:875+27*u)+Math.cos(88*t)*(2.3+9*shift)
 const paint=(grad,colors)=>{colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));return grad}
 const lin=(a,b,c,d,...cols)=>paint(g.createLinearGradient(a,b,c,d),cols)
 const circle=(r,...cols)=>paint(g.createRadialGradient(0,0,0,0,0,r),cols)
 const disk=(r,col)=>{g.fillStyle=col;g.beginPath();g.arc(0,0,r,0,TAU);g.fill()}
 const ring=(r,w,col,a=0,b=TAU)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.arc(0,0,r,a,b);g.stroke()}
 const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 function flare(x,y,sx,sy,col){
  g.save();g.translate(x,y);g.scale(sx,sy);disk(1,circle(1,col,col.slice(0,7)+'00'));g.restore()
 }
 function poly(c,...xy){
  g.fillStyle=c;g.beginPath();g.moveTo(xy[0],xy[1])
  for(let j=2;j<xy.length;j+=2)g.lineTo(xy[j],xy[j+1])
  g.closePath();g.fill()
 }
 const metal=()=>paint(g.createConicGradient(.45,0,0),['#2f3440','#010309','#222734','#929daa','#13131b','#161419','#606f82','#141522','#a7d5ff','#28344c','#110f18','#694744','#2f3440'])
 g.save()
 box(0,0,1920,1080,'#020308')
 g.save();g.translate(x,y);g.rotate(az);g.scale(s,.913*s)
 // Adjacent instrument, just outside the focal plane.
 g.save();g.translate(1500,230);g.scale(.74,.74)
 g.filter='blur(6px)'
 disk(915,'#080c17');ring(855,22,metal());ring(808,5,'#678ba7')
 for(let i=0;i<70;i++){
  g.save();g.rotate((-220+3*i)*rad)
  box(728,0,i%5?37:78,8,'#cee8ff')
  if(i%10===0){
   g.translate(632,0);g.rotate((220-3*i)*rad);g.font='bold 100px Arial';g.fillStyle='#c1d2e3';g.fillText(String(i*2),-54,32)
  }g.restore()
 }
 g.rotate(-121*rad);box(0,-10,746,20,'#ff4530');g.restore()
 disk(922,'#05050b')
 ring(890,52,metal());ring(913,3,'#425367');ring(873,5,'#050612')
 ring(863,8,metal());ring(852,10,'#0c1622')
 // Recessed gunmetal dial with engraved concentric ridges and cold edge light.
 disk(838,circle(838,'#161628','#111424','#101627','#090d19','#030716'))
 for(let i=186;i<827;i+=3.35)ring(i,1,i>510?'#8caed016':'#00000052')
 ring(812,26,'#050610');ring(808,6,metal())
 ring(800,1,'#c5e5ff80')
 ring(793,1.6,'#91bcda65',angle(0),angle(7.42))
 ring(744,95,'#7d102c48',angle(7.42),angle(9.08))
 ring(800,7,'#ff1521',angle(7.43),angle(9.08))
 ring(699,3,'#d6101d',angle(7.42),angle(9.1))
 flare(762,98,285,440,'#ff243442')
 ring(691,1.7,'#8ca3c861',angle(0),angle(7.42))
 for(let j=0;j<=90;j++){
  const hi=j>=75,major=!(j%10),mid=!(j%5)
  g.save();g.rotate(angle(j/10))
  const size=major?101:mid?82:hi?72:42,width=major?21:mid?13:hi?17:6
  const col=hi?'#ff342d':j>71?'#ff944b':'#e0f3ff'
  g.shadowColor=hi?'#ff1023':'#70bdff';g.shadowBlur=major||hi?20:9
  box(790-size,-width/2,size,width,col)
  g.shadowBlur=0
  if(major||hi)box(790-size,-width*.45,size,2.8,hi?'#ffc08f':'#ffffff')
  if(!hi&&!major)box(684,-1.5,7,3,'#b8d3fb70')
  if(major){
   g.translate(603,0);g.rotate(-angle(j/10));g.transform(.91,0,-.102,1,0,0)
   g.font='700 128px Bahnschrift, Arial';g.textAlign='center';g.textBaseline='middle'
   g.shadowBlur=25;g.shadowColor=hi?'#ff081e99':'#75aeff7a'
   g.fillStyle=hi?'#ff3739':'#e7efff'
   g.fillText(String(j/10),0,7)
  }g.restore()
 }
 g.textBaseline='middle';g.textAlign='center'
 g.fillStyle='#adc2d8';g.font='italic 600 39px Bahnschrift, Arial'
 g.fillText('× 1000 r/min',0,-362)
 for(let i=-2;i<=2;i++){
  g.save();g.translate(i*52,-432)
  const on=power>6.6+.212*(i+2)
  disk(20,'#04070c');ring(19,2,metal())
  if(on){g.shadowColor=i<0?'#ff892c':'#ff1008';g.shadowBlur=32}
  disk(14,on?(i<0?'#ffad46':'#ff2714'):'#271828')
  disk(8,on?'#fff4ae':'#332033');g.restore()
 }
 // Soft penumbra below the suspended needle and a short physical shutter trail.
 g.save();g.translate(10,23);g.rotate(rot);g.shadowBlur=14;g.shadowColor='#000000'
 poly('#000000d9',0,-24,766,-6,766,7,0,23);g.restore()
 for(let i=10;i>0;i--){
  g.save();g.rotate(angle(rpm(t-i*.00125)))
  poly('#ff281514',10,-16,775,-4,775,5,10,16);g.restore()
 }
 g.save();g.rotate(rot)
 flare(432,0,483,88,'#ff100b61')
 g.shadowColor='#ff1e09';g.shadowBlur=28
 poly('#ff210b',-159,-28,768,-6,778,0,768,7,-159,26);g.shadowBlur=0
 poly('#b90512',24,13,774,1,768,8,20,24)
 poly(lin(0,0,775,0,'#ff1611','#ff5b19','#ffef99'),22,-13,772,-4,774,1,22,10)
 poly('#fffad6',44,-13,773,-4,760,-1,40,-5)
 g.restore()
 // Knurled anodised spindle.
 g.save();g.translate(0,-9);g.shadowColor='#000';g.shadowBlur=40;g.shadowOffsetY=20
 disk(155,'#070912');g.shadowBlur=0;g.shadowOffsetY=0
 ring(143,17,metal());ring(132,3,'#8191a1')
 disk(129,circle(130,'#171b22','#0b0d15','#22232f'))
 for(let i=11;i<127;i+=3)ring(i,1.2,'#020309a0')
 ring(118,2,metal());ring(113,1,'#384152')
 g.rotate(rot);flare(126,0,39,60,'#ff402291');g.restore()
 g.restore()
 g.save();g.globalCompositeOperation='screen'
 flare(915,132,1274,390,'#65b3ff20')
 flare(1745,664,540,435,'#c93a391f')
 g.translate(late?1860-u*1700:-240+2160*u,130);g.rotate(.42)
 box(-540,-1350,950,2600,lin(-540,0,410,0,'#89beff00','#86bfff08','#8bbaf923','#fffff42c','#dbf3ff00'))
 flare(64,145,40,1032,'#fff4cd25')
 flare(159,263,16,1072,'#d0f4ff2b')
 g.restore()
 g.save();g.translate(935,565);g.scale(1.55,1)
 disk(1300,paint(g.createRadialGradient(0,0,260,0,0,1000),['#03050b00','#03040b24','#020308e9']))
 g.restore()
 g.globalAlpha=.6;box(0,0,1920,1080,texture(g));g.restore()
}
