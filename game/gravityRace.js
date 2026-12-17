import {courses} from './gbCourses.js'
const {min,max,abs,sin,PI,sign,sqrt}=Math
export const clamp=(x,a,b)=>min(b,max(a,x))
const sat=x=>clamp(x,0,1)
const relax=(a,b,rate,dt)=>a+(b-a)*min(1,rate*dt)

// Medals are time trials in the same event. Race standings are determined only by the finish line.
export const targets=[[57,63,75],[44,49,58],[52,59,71],[53,60,71],[55,63,76]]
export const gates=[[205,-5.76],[540,4.38],[680,-2.8],[825,2.6],[1010,-2.9],[1160,2.9],[1370,-4.3],[1540,4.6],[1920,3.9],[2070,-3.8],[2560,3],[2900,-4],[3210,4],[3610,-3],[3920,4],[4300,-4]]
export const pads=[[138,4.2],[296,-4.2],[478,-4.6],[620,4.9],[770,-4.2],[878,2.4],[1086,3.9],[1240,-3.9],[1420,2.8],[1625,0],[1850,-4],[2017,4],[2150,-2.9],[2380,4],[2610,-4],[2800,4],[3030,3],[3275,-4],[3540,3],[3745,-4],[3980,-4],[4220,4],[4550,3],[4740,-3]]
export const tracks=courses(pads,gates)
export const events=['九车大奖赛','夜场争位','折叠都市','垂直环道','断桥飞跃'].map((name,i)=>[name,0,tracks[i].LAP])
export const angle=s=>clamp((s-900)/400,0,1)*PI*2
export const edge=s=>s>1750&&s<1820?7+5*(s-1750)/70:12
// top is the unassisted terminal speed in m/s, accel the low-speed acceleration in m/s².
export const specs=[
 ['街道全能',74,24,85,83,91],
 ['电驱弹射',76,27,88,75,71],
 ['强扭越野',69,30,75,90,68],
 ['拉力过弯',72,25,99,72,97],
 ['赛道爆发',75,22,81,99,78],
 ['后驱横滑',74,23,74,86,100],
 ['越野抓地',70,27,94,78,75],
 ['长尾极速',80,20,77,97,67],
 ['四驱稳控',71,26,96,80,82]
].map(([title,top,accel,grip,nitro,drift])=>({title,top,accel,grip,nitro,drift}))

export const goals=(event,laps)=>targets[event].map(t=>t*laps-2*(laps-1))
const progress=a=>a.completed*a.length+a.s
const gapTo=(a,b)=>{const d=b.s-a.s;return d-Math.round(d/a.length)*a.length}
const lanes=[-10.2,-7.65,-5.1,-2.55,0,2.55,5.1,7.65,10.2]
const speedSteps=[0,14,25,37,49,62,76,101]
const profile=[.86,.913,.945,.973,1,.867,.947,.895,.928]
function racer(id,i,start){
 return {
  id,i,completed:0,x:(i-4)*2.8,s:start+[0,5,10,13,0,12,7,3,0][i],
  v:0,dx:0,steer:0,slip:0,brake:false,gear:1,rpm:.18,air:0,vy:0,fall:0,spin:0,roll:0,landing:0,
  boost:false,gas:78,locked:false,burst:0,launch:0,draft:0,drift:0,slide:0,hit:0,ghost:0,finish:0,
  lane:lanes[i],decision:0,blocked:false,prev:0,closest:Infinity,dirty:false,passed:false
 }
}
const rolling=a=>!a.finish&&!a.fall&&!a.ghost
const inside=(x,a,b,w)=>x>min(a,b)-w&&x<max(a,b)+w
// A front-runner and a car buried in the pack solve the same problem.
// Score corridors at the time this driver could actually reach them.
function chooseLane(a,{cars,bashes,t,track}){
 const {bend,gates,pads}=track
 const s=a.s,v=a.v,skill=profile[a.i],preferred=lanes[a.i]
 const lip=track.jump(s),takeoff=s>lip-220&&s<lip+125
 const gate=gates.find(([q])=>q>s-4&&q-s<52+v*.83&&t+(q-s-2.5)/max(1,v)>=(bashes.get(q)??-Infinity)+.9)
 const pad=pads.find(([q])=>q>s&&q-s<39+v*.82)
 const apex=clamp(bend(s+v*.65)*370,-5.2,5.2)
 let best=Infinity
 for(const lane of lanes){
  if(takeoff&&abs(lane)>(s>lip-130?5.1:7.65))continue
  const shift=abs(lane-a.x)
  const look=clamp(.25+shift/11,.38,1.2)
  const goal=takeoff?preferred*.31:apex+.35*preferred
  let cost=abs(goal-lane)*.73+shift*.54+abs(a.lane-lane)*.35
  if(gate&&abs(lane-gate[1])<3.55)cost+=22
  if(pad&&abs(lane-pad[1])<2.33)cost-=5.8*skill
  for(const b of cars){
   if(a===b||!rolling(b))continue
   const gap=gapTo(a,b)
   if(gap< -23||gap>55)continue
   const projected=gap+(b.v-v)*look
   const bx=b.x+clamp(b.dx*look,-2,2)
   if(abs(gap)<6.3&&inside(b.x,a.x,lane,2.35))cost+=40
   if(abs(projected)<9&&abs(bx-lane)<2.55)cost+=24-abs(projected)
   else if(projected>9&&projected<28&&abs(bx-lane)<1.68)cost+=v>b.v+4?4:-2.65
   if(b.i!==4&&b.i<a.i&&b.lane===lane&&abs(projected)<13)cost+=7
  }
  if(cost<best){best=cost;a.laneGoal=lane}
 }
 a.lane=a.laneGoal
 a.decision=.125+.032*(a.i%4)+(.98-skill)*.56
}
export class GravityRace{
 constructor(event=0,id=0,laps=2){
  this.laps=laps;this.track=tracks[event]
  this.event=event
  const [,start,end]=events[event];this.start=start;this.end=end
  this.t=0;this.count=2.5;this.note='';this.until=0;this.failures=0;this.hits=0;this.rolls=0
  this.passes=0;this.nears=0;this.pads=0;this.driftMeters=0;this.score=0;this.combo=0;this.maxCombo=0;this.comboTime=0
  this.bashes=new Map();this.splits=[];this.markers=Array.from({length:this.laps},(_,i)=>end+i*end)
  const ids=[2,3,7,5,0,1,4,6,8];ids[ids.indexOf(id)]=0;ids[4]=id
  this.cars=ids.map((id,i)=>({...racer(id,i,start),length:end}))
  this.p=this.cars[4];this.place=9;this.lastThrottle=false;this.ready=false;this.maxSpeed=0
 }
 get medal(){
  if(!this.p.finish)return 0
  return goals(this.event,this.laps).reduce((n,time)=>n+Number(this.t<=time),0)
 }
 notify(str,duration=1.15){this.note=str;this.until=this.t+duration}
 reward(str,pts,gas){
  this.combo=min(9,this.combo+1);this.comboTime=4
  this.maxCombo=max(this.maxCombo,this.combo)
  const gain=Math.round(pts*(1+(this.combo-1)*.25))
  this.score+=gain
  this.p.gas=min(100,this.p.gas+gas)
  this.notify(str+'   +'+gain)
 }
 impact(a,why){
  a.drift=a.slide=a.burst=a.draft=0
  if(a===this.p){
   this.combo=this.comboTime=0
   if(!a.hit)this.hits++
   this.notify(why,.87)
  }
  a.hit=.49
 }
 reset(a){
  a.s=a.fellFrom||this.track.loop(a.s)-128;a.fellFrom=0;a.v=25;a.x=0;a.dx=a.air=a.vy=a.fall=0;a.gas=94;a.roll=a.spin=0;a.ghost=2
  a.draft=a.steer=a.slip=a.drift=a.slide=a.hit=a.burst=a.landing=a.decision=0
  a.lane=0;a.boost=a.locked=false
  if(a===this.p){this.failures++;this.combo=this.comboTime=0;this.notify('已复位   /   加速再试')}
 }
 fly(a,dt,hand){
  const {edge}=this.track,lip=this.track.jump(a.s)
  const remaining=(a.vy+sqrt(a.vy*a.vy+58*a.air))/29
  if(!a.spin&&remaining>1.04&&hand)a.spin=a.dx<0?-1:1
  if(a.spin)a.roll=min(1,a.roll+dt)
  a.vy-=29*dt;a.air+=a.vy*dt
  if(a.air>0)return
  a.air=0
  if(a.s<lip+60||abs(a.x)>edge(a.s)){
   a.fellFrom=lip-215;a.fall=.001
   if(a===this.p)this.notify(a.s<lip+60?'速度不足  /  起跳前加速至 225 km/h':'偏离桥面  /  起跳前回到中线')
  }else{
   a.landing=1
   if(a.roll===1){
    a.burst=.51
    if(a===this.p){this.rolls++;this.reward('360° 桶滚落地',420,35)}
    else a.gas=min(100,a.gas+35)
   }else if(a===this.p)this.reward('飞跃 '+Math.round(a.s-lip)+' m',160,10)
  }
  a.roll=a.spin=0
 }
 advance(a,dt,k){
  const me=a===this.p,s=a.s,i=a.i,spec=specs[a.id]
  const {angle,bend,edge,pads,gates}=this.track,lip=this.track.jump(s),loop=this.track.loop(s)
  a.prev=s
  a.ghost=max(0,a.ghost-dt);a.hit=max(0,a.hit-dt);a.landing=max(0,a.landing-4*dt)
  a.launch=max(0,a.launch-dt);a.burst=max(0,a.burst-dt)
  if(a.fall){a.fall+=dt;a.air-=dt*32*a.fall;if(a.fall>.69)this.reset(a);return}
  const curve=bend(s),load=curve*a.v*a.v,grip=spec.grip/100
  const handling=min(1,a.v/15)*(7.3+.055*a.v)*(.68+.41*grip)
  let steer=clamp(k.steer||0,-1,1),gas=!!k.accel,brake=!!k.brake,nos=!!k.boost,hand=!!k.hand
  let wake=false,blocked=false
  for(const b of this.cars){
   if(a===b||!rolling(b))continue
   const gap=gapTo(a,b),dist=abs(a.x-b.x)
   if(gap>5&&gap<28&&dist<1.95)wake=true
   if(gap>0&&gap<8+max(0,a.v-b.v)*.34&&dist<2.27&&a.v>b.v+1.4)blocked=true
  }
  const push=clamp(load*(.192-.097*grip),-13,13)
  if(!me){
   a.decision-=dt
   if(a.decision<=0)chooseLane(a,this)
   const toLane=(a.lane-a.x)*2.34-a.dx*.28
   steer=clamp((toLane+push*profile[i])/max(handling,2),-1,1)
   const takeoff=s>lip-126&&s<lip
   const opening=(this.t<(i===5?.52:i===3?1.04:i===6?1.38:1.16)&&this.t>(i%4)*.1)
   const attack=(s>loop-18&&s<loop+110)||(s>=this.end-150)||(sin(this.t*1.63+i*5)>.87&&(s<1450||s>2370))
   gas=!blocked||takeoff
   brake=blocked&&!takeoff
   nos=!blocked&&(opening||takeoff||attack&&abs(load)<42)
   hand=a.air>0&&(i%3===0||i===5)
  }
  a.brake=brake||hand&&a.air<=0
  a.steer=relax(a.steer,steer,(!steer||a.steer*steer<0?17:10)*(.77+.28*grip),dt)
  const grounded=a.air<=0
  const sliding=grounded&&hand&&!brake&&abs(a.steer)>.18&&a.v>20&&!a.hit
  a.drift=relax(a.drift,sliding?1:0,sliding?7.2:5,dt)
  if(sliding){
   const dist=a.v*dt
   if(me)this.driftMeters+=dist
   a.slide+=dist*(curve*a.steer>.001?1.25:.73)
  }else if(!hand&&a.slide){
   if(!a.hit&&a.slide>16&&a.v>19&&abs(a.x)<edge(s)-.4){
    a.burst=clamp(a.slide/69,.34,.88)
    if(me)this.reward('漂移出弯',Math.round(min(a.slide,110)*4),min(23,Math.round(a.slide*.36)))
   }
   a.slide=0
  }
  a.draft=clamp(a.draft+dt*(wake&&a.v>15&&grounded&&!a.brake&&!a.hit?2.04:-2.72),0,1)
  if(!nos||a.gas>13)a.locked=false
  a.boost=nos&&gas&&grounded&&a.gas>0&&!a.locked&&!a.brake&&a.v>6
  a.gas=clamp(a.gas+dt*(a.boost?-29:grounded&&a.v>12?1.85+a.draft*10:0),0,100)
  if(a.gas===0)a.locked=true
  if(grounded){
   const top=spec.top*(me?1:.844+.138*profile[i])
   const ratio=a.v/top,drive=spec.accel*(me?1:.64+.34*profile[i])
   const power=gas&&!brake?drive*(1-ratio*ratio): -4.8-.00067*a.v*a.v
   const boost=a.boost?14+spec.nitro*.147:0
   const kick=gas&&!brake?(a.launch?13:a.burst?18:0):0
   const scrub=max(0,abs(load)-11-grip*20)*(.40-.265*a.drift)+a.drift*(11-.044*spec.drift)
   const accel=power+boost+kick+a.draft*4.65-(brake?44:0)-scrub-12*sin(angle(s))
   a.v=clamp(a.v+dt*accel,0,99)
   // Front axle loads up under braking. The driver can brake late, then cut inside.
   const transfer=brake?sat(a.v/45):0
   const lateral=a.steer*handling*(1+a.drift*spec.drift*.0038+.18*transfer)-push*(1-.47*a.drift-.38*transfer)
   a.dx=relax(a.dx,lateral,8.5+1.5*grip-4.9*a.drift,dt)
   a.slip=relax(a.slip,a.steer*(a.drift*(.23+spec.drift*.0023)+.042*sat(a.v/17)),10,dt)
  }else{
   // Leave the jump on an actual ballistic arc. Small mid-air corrections are possible.
   a.dx=relax(a.dx,a.steer*4.1,1.68,dt)
   a.slip=relax(a.slip,0,4,dt)
  }
  a.x+=a.dx*dt
  a.s+=a.v*dt*(1-.034*a.drift-.017*abs(a.steer)+clamp(curve*a.x,-.075,.075))
  if(grounded&&s<lip&&a.s>=lip){a.vy=.18*a.v;a.air=4.73}
  if(a.air>0)this.fly(a,dt,hand)
  if(s>loop+51&&s<loop+349&&a.v<25){a.fall=.001;if(me)this.notify('磁力脱离   /   保持 90+ km/h')}
  if(a.fall){a.boost=false;return}
  if(!a.air&&abs(a.x)>edge(a.s)){
   const side=sign(a.x)
   a.x=side*(edge(a.s)-.1)
   if(!a.hit&&a.v>10){
    a.v*=clamp(.82-abs(a.dx)*.013,.59,.79)
    this.impact(a,'擦碰护栏')
   }
   a.dx=-side*max(1.5,.42*abs(a.dx))
  }
  for(const [q,x] of pads)if(s<q&&a.s>=q&&abs(a.x-x)<2.58){
   a.v=min(99,a.v+10)
   a.burst=.39
   if(me){this.pads++;this.reward('加速带',120,26)}
   else a.gas=min(100,a.gas+26)
  }
  for(const [q,x] of gates)if(s<q-2.5&&a.s>=q-2.5&&abs(a.x-x)<3.16){
   // Broken barriers remain clear long enough for a close follower to slip through.
   if(this.t-(this.bashes.get(q)??-Infinity)<.90)continue
   this.bashes.set(q,this.t)
   a.v*=.61
   a.dx=(a.x>x?1:-1)*10
   this.impact(a,'撞击减速   /   避开橙色路障')
  }
  a.gear=1
  while(a.gear<7&&a.v>=speedSteps[a.gear])a.gear++
  const low=speedSteps[a.gear-1],fraction=(a.v-low)/(speedSteps[a.gear]-low)
  a.rpm=(a.gear===1?.18:.56)+(a.gear===1?.82:.44)*fraction
 }
 contact(a,b){
  const d=abs(gapTo(a,b)),dx=b.x-a.x,x=abs(dx)
  if(d>5.2||abs(a.air-b.air)>1.3)return
  const other=a===this.p?b:b===this.p?a:null
  if(other)other.closest=min(other.closest,x)
  if(d>=4.67||x>=2.29)return
  if(other)other.dirty=true
  const speed=abs(a.v-b.v)
  if(x>1.46||d<3.55){
   const normal=sign(dx)||1
   const overlap=2.30-x
   a.x-=normal*overlap*.5;b.x+=normal*overlap*.5
   const closing=normal*(a.dx-b.dx)
   if(closing>0){
    const impulse=.6*closing
    a.dx-=normal*impulse;b.dx+=normal*impulse
    if(closing>4.6)for(const c of [a,b]){
     if(!c.hit&&sign(c.steer)===(c===a?normal:-normal)){
      c.v*=.95;this.impact(c,'车身碰擦')
     }
    }
   }
  }else{
   const [back,front]=gapTo(a,b)>0?[a,b]:[b,a]
   if(back.v>front.v+4&&!back.hit){
    this.impact(back,'追尾减速')
    back.v=max(0,front.v-min(3,speed*.18))
    front.v=min(99,front.v+min(1.65,speed*.1))
   }else back.v=min(back.v,front.v)
   back.s=max(back.prev,back.s+gapTo(back,front)-4.675)
  }
 }
 tick(dt,k={}){
  if(this.p.finish)return
  if(this.count>0){
   if(k.accel&&!this.lastThrottle)this.ready=this.count<=.4
   this.lastThrottle=!!k.accel
   this.count=max(0,this.count-dt)
   if(!this.count&&this.ready&&k.accel&&!k.brake){this.p.launch=.88;this.reward('完美起步',150,10)}
   return
  }
  this.t+=dt;this.comboTime=max(0,this.comboTime-dt)
  if(!this.comboTime)this.combo=0
  const p=this.p,{edge,LAP}=this.track
  for(const a of this.cars)if(!a.finish)this.advance(a,dt,k)
  for(let i=0;i<this.cars.length;i++){
   const a=this.cars[i]
   if(!rolling(a))continue
   for(let j=i+1;j<this.cars.length;j++)if(rolling(this.cars[j]))this.contact(a,this.cars[j])
  }
  for(const a of this.cars){
   if(a.finish||a.fall)continue
   if(!a.air)a.x=clamp(a.x,-edge(a.s),edge(a.s))
   if(a.s>=this.end&&a.completed+1<this.laps){
    a.completed++;a.s-=LAP;a.prev-=LAP
   }else if(a.s>=this.end){
    a.finish=this.t-clamp((a.s-this.end)/max(.001,a.s-a.prev),0,1)*dt
    a.s=this.end
   }
   if(a===p||p.fall||a.finish||a.ghost||p.ghost)continue
   const gap=progress(a)-progress(p),prevGap=gap+(a.prev-a.s)-(p.prev-p.s)
   if(gap>7&&prevGap<=7){a.closest=Infinity;a.dirty=false}
   if(gap< -4.7&&!a.passed&&prevGap>=-4.7){
    a.passed=true
    if(!a.dirty&&p.v>16&&!p.hit){
     this.passes++
     const close=a.closest<3.64
     if(close)this.nears++
     this.reward(close?'极限擦肩':'干净超车',close?245:95,close?8:1.5)
    }
   }
  }
  this.place=1+this.cars.filter(b=>b!==p&&(b.finish?(!p.finish||b.finish<p.finish):progress(b)>progress(p))).length
  this.maxSpeed=max(this.maxSpeed,p.v)
  const line=this.markers[this.splits.length]
  if(progress(p)>=line)this.splits.push({s:line,time:p.finish||this.t-dt*sat((progress(p)-line)/max(.001,p.s-p.prev)),place:this.place})
  if(p.finish)this.t=p.finish
 }
}

