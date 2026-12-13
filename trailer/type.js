import {tach} from './tach'
import * as T from 'three'
import {ss,fade,PI,clamp,sin,cos} from './route'
import {seeded} from '../game/race'
export async function graphics(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const g=c.getContext('2d'),texture=new T.CanvasTexture(c)
 texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
 const logo=new Image();logo.src='/logo.svg'
 const inter=new FontFace('RaceInter','url(/inter.woff2)',{weight:'100 900'})
 const mono=new FontFace('RaceMono','url(/mono.woff2)')
 await Promise.all([logo.decode(),inter.load(),mono.load()])
 document.fonts.add(inter);document.fonts.add(mono)
 const k=w/1920
 const y='#ffcc1e'
 function text(t,x,z,font,col,align='left'){
  g.font=font;g.textBaseline='middle';g.fillStyle=col;g.textAlign=align;g.fillText(t,x,z)
 }
 const brush=(xx,yy,scale,color)=>{
  g.save();g.translate(xx,yy);g.rotate(-.108);g.transform(1,-.014,-.185,1,0,0);g.scale(scale,scale)
  g.strokeStyle=color;g.lineWidth=7
  g.font='900 184px "Yu Gothic", "MS Gothic"'
  g.textBaseline='middle';g.textAlign='center';g.fillStyle=color
  for(const [s,y] of [['限界',-94],['突破',91]]){g.strokeText(s,0,y);g.fillText(s,0,y)}
  g.restore()
 }
 let blank=false
 return {texture,draw(t,i){
  const dial=t>=2.45&&t<3||t>=11.4&&t<11.85
  let show=dial||t>=32.94||t>=6.02&&t<7.10||t>=11.92&&t<13.10||t>=18.02&&t<18.95
  if(blank&&!show)return
  g.resetTransform();g.clearRect(0,0,w,h);g.scale(k,k);blank=!show
  if(dial){g.save();tach(g,t);g.restore();texture.needsUpdate=true;return}
  if(t<32.94&&show){
   const a=i===4?6:i===8?12:i===12?18:-100,local=t-a
   const end=i===12?.94:1.085,fac=fade(.025,.142,end-.142,end,local)
   const k=i===4?0:i===8?1:2
   if(fac>0){
    g.save()
    g.translate(109-54*(1-fac)+local*12,810-7*local)
    g.globalAlpha=fac;g.shadowColor='#070d27';g.shadowBlur=9
    g.fillStyle=y;g.fillRect(0,10,52,4)
    text('0'+(k+1)+'   /   '+['SOL PASS','INSIDE LINE','FULL THROTTLE'][k],72,9,'700 21px RaceMono',y)
    g.transform(1,-.034,-.16,1,0,0)
    g.font='900 84px "Yu Gothic", "MS Gothic"';g.lineWidth=2.2;g.strokeStyle='#fbf9ff'
    const jp=['峠の攻防','インを突け','踏み切れ'][k]
    g.strokeText(jp,1,86);text(jp,1,86,g.font,'#fbf9ff')
    g.restore()
   }
  }
  if(t>=32.94){
   const r=t-33,vis=ss(-.025,.125,r)*(1-ss(2.55,2.93,r)),edge=ss(-.04,.16,r)
   g.save()
   g.globalAlpha=vis
   const v=g.createRadialGradient(970,500,19,960,540,1108)
   v.addColorStop(0,'#1814294e');v.addColorStop(1,'#040611fb')
   g.fillStyle=v;g.fillRect(0,0,1920,1080)
   let rand=seeded(1863)
   for(let j=0;j<226;j++){
    const p=rand(),x=(rand()*1990+r*132*(.52+p))%2010-30,z=rand()*1170-21-r*p*27
    const l=rand()**4*77+2
    g.globalAlpha=vis*(.05+.42*p*p)
    g.strokeStyle=rand()>.34?'#f49626':'#f9d868'
    g.lineWidth=1.2+p*1.7
    g.beginPath();g.moveTo(x,z);g.lineTo(x+l,z-l*.17);g.stroke()
   }
   g.translate(960,526);g.rotate(-.037)
   const sc=1+1.14*(1-edge)**2+.027*r
   g.scale(sc,sc)
   g.globalAlpha=vis
   g.save()
   g.shadowColor='#03030d';g.shadowBlur=45;g.shadowOffsetY=12
   g.drawImage(logo,-663-550*(1-edge),-203,785,406)
   g.restore()
   g.save();g.transform(1,0,-.32,1,0,0)
   let a1=ss(.055,.32,r)
   g.fillStyle=y
   g.beginPath();g.moveTo(147,-203);g.lineTo(168,-203);g.lineTo(154,213);g.lineTo(145,156);g.fill()
   g.restore()
   g.globalAlpha=vis*a1
   brush(449+590*(1-a1),29,1.03,'#cf550e')
   brush(447+590*(1-a1),23,1.03,'#ffd341')
   let progress=ss(.2,.43,r)
   g.globalAlpha=vis*progress
   const brand='S O L   B A Y    /    S T R E E T   S E R I E S'
   text(brand,-2,-297,'850 23px RaceInter','#f4f5ff','center')
   g.fillStyle=y;g.fillRect(-405,-300,63,4);g.fillRect(338,-300,63,4)
   text('コンセプトトレーラー',4,307+22*(1-progress),'900 35px "Yu Gothic", "MS Gothic"','#f8f8ff','center')
   g.restore()
   const f=ss(.04,.68,r)
   if(f<1){
    g.save()
    g.globalAlpha=vis*(1-f)*.69;g.fillStyle='#fff'
    g.translate(f*3400-640,410);g.transform(1,0,-.39,1,0,0)
    for(let j=0;j<4;j++)g.fillRect(j*31,-730,j===1?20:4,1680)
    g.restore()
   }
  }
  texture.needsUpdate=true
 }}
}
