export const races=[
 {name:'灯塔海湾',eng:'BEACON BAY',len:3600,zone:'滨海大道',ease:'新秀',velocity:64,seed:462,feature:'海岬长弯 · 滨海冲刺',
  curve:[0,0,.28,.36,.02,-.53,-.54,-.13,.48,.48,.29,-.41,-.60,-.25,.52,.41,-.11,0,0],
  heights:[[0,0],[220,0],[615,10],[880,3],[1280,14],[1500,6],[1830,19],[2220,1],[2450,1],[2680,7],[2940,0],[3600,0]]},
 {name:'云端跨海桥',eng:'SKY BRIDGE',len:4400,zone:'天际大桥',ease:'进阶',velocity:70,seed:813,feature:'长距爬坡 · 俯冲直道',
  curve:[0,0,0,.28,.28,-.47,-.47,-.22,.26,.26,.26,.15,-.43,-.43,.29,.69,.2,-.59,-.18,.06,.06,.06,.06],
  heights:[[0,0],[70,0],[706,40],[1170,6],[1450,6],[2230,62],[2950,4],[3210,13],[3450,6],[3780,23],[4320,0],[4400,0]]},
 {name:'霓虹下城',eng:'NEON UNDERPASS',len:4800,zone:'中央商务区',ease:'高手',velocity:74,seed:8587,feature:'下穿隧道 · 连续 S 弯',
  curve:[0,0,.47,-.47,.14,.71,.32,-.52,.32,.65,-.11,-.51,-.41,.49,.30,-.62,-.58,.31,.78,-.09,-.54,.46,-.24,0,0],
  heights:[[0,0],[175,0],[426,11],[755,-4],[1140,-4],[1450,15],[1820,1],[2050,2],[2390,-23],[2600,-23],[2940,3],[3160,0],[3450,13],[3650,0],[4000,0],[4200,8],[4460,1],[4800,1]]}
]
// Interpolate rounded crests and valleys. Both the world and the physics sample this profile.
export function elevation(track,s){
 const h=track.heights
 for(let j=1;j<h.length;j++){
  if(s>h[j][0])continue
  const [a,lo]=h[j-1],[b,hi]=h[j]
  return lo+(hi-lo)*(.5-.5*Math.cos(Math.max(0,s-a)*Math.PI/(b-a)))
 }
 return h.at(-1)[1]
}
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export const blend=(a,b,f)=>a+(b-a)*f
export const lerp=(a,b,k,dt)=>blend(a,b,1-Math.exp(-k*dt))
export function seeded(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296}
export class Track{
 constructor(id) {
  this.id=id;Object.assign(this,races[id])
  const {curve:q,len}=this
  let x=0,z=0
  this.path=[]
  for(let i=-300;i<=len+700;i++){
   const j=clamp(i/200,0,q.length-1.00001),a=Math.floor(j),f=j-a
   const h=blend(q[a],q[a+1],f*f*(3-2*f))
   this.path.push({x,z,h,y:elevation(this,i)})
   x+=Math.sin(h);z-=Math.cos(h)
  }
 }
 at(s,o=0){
  let d=clamp(s+300,0,this.path.length-1.001),k=d|0,t=d-k
  const a=this.path[k],b=this.path[k+1],h=blend(a.h,b.h,t)
  return {y:blend(a.y,b.y,t),x:blend(a.x,b.x,t)+o*Math.cos(h),z:blend(a.z,b.z,t)+o*Math.sin(h),h}
 }
 tunnel(s){
  return this.id===2?clamp(Math.min(s-2192,2848-s)/27):0
 }
 grade(s,d=3){
  const i=clamp(s+300,d,this.path.length-2-d),k=i|0
  const p=this.path
  return blend(p[k+d].y-p[k-d].y,p[k+d+1].y-p[k-d+1].y,i-k)/(2*d)
 }
 bend(s,d=12){return (this.at(s+d).h-this.at(s-d).h)/(2*d)}
}
const lanes=[-6,-2,2,6]
const gears=[0,17,29,41,53,65,82,97]


export const disciplines=[
 {name:'街头竞速',label:'STREET RACE',desc:'四车同场，抢先冲线。跟车吸尾流，攒足氮气再出击。'},
 {name:'幽灵计时',label:'TIME TRIAL',desc:'封闭赛道单人冲刺。首次挑战标杆车，刷新纪录后追逐自己的最佳幽灵。'},
 {name:'限时穿流',label:'TRAFFIC RUSH',desc:'倒计时内穿越密集车流。干净擦肩加 2 秒，通过检查点续时。'}
]
export const setups=[
 {name:'均衡',max:74,threshold:20,loss:.49,force:1,control:1,grip:1,slide:1,hint:'出弯加速快，适合连续超车'},
 {name:'抓地',max:72.5,threshold:30,loss:.2,force:1.035,control:1.09,grip:.72,slide:.94,hint:'减轻高速推头，适合连续弯道'},
 {name:'极速',max:78,threshold:18.8,loss:1.46,force:.955,control:.96,grip:1.13,slide:1.07,hint:'提高直线极速，入弯需要提前收油'}
]
export const rushClock=[[25,16],[29,19],[31,21]]
const paintPool=[0x395370,0xb1bbc3,0x22334b,0x997866,0x948798,0xed6030,0x1a4b46,0x633142]
export class Race{
 constructor(track,event=()=>{},mode=0,setup=0){
  this.track=track; this.event=event;this.mode=mode;this.setup=setup;this.spec=setups[setup]
  this.wear={left:0,right:0,front:0,rear:0};this.damage=0;this.part='';this.loss=0
  Object.assign(this,{s:0,x:2,v:0,vx:0,turn:0,time:0,gas:0,nitro:false,boost:80,drift:0,hit:0,shake:0,place:mode?1:4,gear:1,rpm:.14,top:0,score:0,near:0,combo:0,chain:0,side:0,done:false,stage:1,
   hits:0,driftPts:0,driftDistance:0,driftPending:0,draft:0,draftTime:0,perfect:false,blocked:false,wall:0,yaw:0,splits:[],timedOut:false,remaining:rushClock[track.id][0],boosts:0})
  const rng=seeded(track.seed+17)
  this.rivals=mode===0?[0,1,2].map(j=>({s:[21,13,6][j],x:[-2,6,-6][j],v:0,vx:0,col:[0xff4433,0x3285ff,0xd7dfee][j],kind:0,ai:true,index:j,lock:0,lane:[1,3,0][j],target:track.velocity-j*2.55,finish:false,decision:1+j})):[]
  this.traffic=[]
  if(mode!==1)for(let s=mode===2?86:145;s<track.len*.86;s+=mode===2?63+rng()*57:100+rng()*120-track.id*20){
   let lane=rng()*4|0
   const count=rng()<(mode===2?.52:.25)?2:1
   for(let m=0;m<count;m++){
    const speed=(mode===2?18:21)+rng()*12
    this.traffic.push({s:s+m*16,x:lanes[lane],v:speed,cruise:speed,vx:0,col:paintPool[rng()*paintPool.length|0],kind:1+(rng()>.5),lock:0,ai:false})
    lane=(lane+2)%4
   }
  }
  this.cars=[...this.rivals,...this.traffic]
  this.queues=lanes.map(x=>this.traffic.filter(c=>c.x===x))
 }
 start(perfect){
  this.perfect=!!perfect
  if(perfect){this.v=6.3;this.boost=94;this.event('bonus','完美起步  +14 N₂O')}
 }
 reward(label,pts,nitro,extra=0){
  this.combo=this.chain>0?Math.min(this.combo+1,5):1
  this.chain=3;this.score+=pts*this.combo;this.boost=clamp(this.boost+nitro,0,100)
  if(this.mode===2)this.remaining+=extra
  this.event('bonus',label+(this.mode===2&&extra?'  +'+extra+' s':'  +'+pts+(this.combo>1?'   ×'+this.combo:'')))
 }
 advanceCars(dt){
  const {track}=this
  for(const queue of this.queues)for(let i=queue.length-1;i>=0;i--){
   const c=queue[i],front=queue[i+1]
   let target=c.cruise
   if(front)target=Math.min(target,Math.max(0,front.v+(front.s-c.s-12)*.62))
   c.v+=clamp(target-c.v,-14*dt,3*dt)
   if(front&&front.s-c.s<6.65)c.v=Math.min(c.v,front.v)
  }
  for(const c of this.rivals){
   c.decision-=dt
   if(c.decision<=0){
    let best=Infinity,preferred=c.lane
    for(let k=0;k<4;k++){
     const l=lanes[k]
     let cost=Math.abs(l-c.x)*.44+Math.abs(l-530*track.bend(c.s+50))*.36+(k===c.lane?0:1.2)
     for(const b of this.cars){
      if(b===c)continue
      const gap=b.s-c.s
      if(gap< -14||gap>84)continue
      if(gap>=-6&&Math.abs(l-b.x)<3.3)cost+=20-gap*.155
      if(Math.abs(gap)<12&&b.x>=Math.min(l,c.x)-1.93&&b.x<=Math.max(l,c.x)+1.93)cost+=45
      if(b.ai&&b.index<c.index&&b.lane===k&&Math.abs(gap)<20)cost+=20
     }
     if(Math.abs(this.s-c.s)<14&&this.x>=Math.min(l,c.x)-2.1&&this.x<=Math.max(l,c.x)+2.1)cost+=38
     if(cost<best){best=cost;preferred=k}
    }
    c.lane=preferred;c.decision=.24+c.index*.047
   }
   c.vx=lerp(c.vx,clamp((lanes[c.lane]-c.x)*2.8,-6.8,6.8),5,dt)
   const nextX=c.x+c.vx*dt
   if(this.cars.some(b=>b!==c&&Math.abs(b.s-c.s)<4.9&&Math.abs(nextX-b.x)<2.06&&Math.abs(nextX-b.x)<Math.abs(c.x-b.x)))c.vx=0
   else c.x=nextX
   const pace=c.target-track.grade(c.s)*12+clamp((this.s-c.s)*.04,-2.5,5.5)-Math.abs(track.bend(c.s+25))*(605+c.index*92)+Math.sin(this.time*.95+c.index*3)*2.4
   c.v+=clamp((pace-c.v)*1.08,-13,11.3-.55*c.index)*dt
   for(const b of this.cars)if(b!==c&&b.s>c.s&&Math.abs(c.x-b.x)<2.02){
    if(b.s-c.s<10)c.v=Math.min(c.v,b.v+Math.max(0,b.s-c.s-5)*2.8)
   }
   c.v=Math.max(c.v,0)
  }
  for(const c of this.cars){
   c.lock=Math.max(0,c.lock-dt)
   c.prev=c.s;c.s+=c.v*dt
   if(c.s>=track.len&&!c.finish)c.finish=this.time-dt+(track.len-c.prev)/Math.max(.001,c.v)
  }
 }
 contact(c,lastS,dt){
  const z=c.s-this.s,dx=this.x-c.x,lateral=Math.abs(dx),distance=Math.abs(z)
  if(distance>5.8){c.touch=false;if(z>12){c.dirty=false;c.closest=Infinity}}
  if(z>22&&c.ai)c.passed=false
  if(distance<4.47&&lateral<1.98){
   c.dirty=true
   const rear=z>0,closing=rear?this.v-c.v:c.v-this.v
   const front=distance>3.25&&lateral<1.7
   const crowded=Math.abs(c.x+Math.sign(dx||1)*2.02)>7.65
   if(!c.touch&&!c.lock){
    if(closing>2||Math.abs(this.vx-c.vx)>1.4){
     const sign=Math.sign(dx||1)
     if(front&&rear)this.v=Math.max(0,Math.min(this.v,Math.max(c.v*.83,this.v*.53)))
     else if(!rear&&closing>1){c.v=Math.min(c.v,this.v*.92);this.v+=Math.min(2,closing*.09)}
     else this.v*=.89
     if(this.hit<.26){
      const part=front?(rear?'front':'rear'):sign>0?'left':'right'
      const severity=front?Math.max(0,closing)/48:Math.abs(this.vx-c.vx)/16+Math.max(0,closing)/150
      this.impact(-sign,part,severity)
     }
     this.vx=(crowded?-Math.sign(c.x):sign)*4.5
    }
    c.lock=.75
   }
   c.touch=true
   if(front||crowded){
    if(rear){
     this.s=Math.max(lastS,c.s-4.47)
     this.v=Math.min(this.v,c.v+.08)
    }else{c.s=this.s-4.47;c.v=Math.min(c.v,this.v)}
   }else this.x=clamp(c.x+Math.sign(dx||1)*1.99,-7.65,7.65)
  }
  if(distance<2.8)c.closest=Math.min(c.closest??Infinity,lateral)
  // Pay once at the actual crossing, including the clearance during the pass.
  if(c.prev-lastS>=-4.55&&c.s-this.s< -4.55&&!c.passed){
   c.passed=true
   if(!c.dirty&&!c.lock&&this.hit===0&&this.v-c.v>1.5&&this.v>26){
    if(c.closest>=1.98&&c.closest<(this.mode===2?3.55:3.18)){
     this.reward('极限擦肩',200,18,2);this.near++;this.event('pass')
    }else if(c.ai&&this.time>1){
     this.reward('超越对手',100,9);this.event('pass')
    }
   }
  }
 }
 tick(dt,input){
  if(this.done)return
  const {track,spec}=this,{accel,brake,steer,hand,boost}=input
  const lastS=this.s
  this.time+=dt
  if(this.mode===2)this.remaining-=dt
  this.chain=Math.max(0,this.chain-dt)
  this.hit=Math.max(0,this.hit-dt)
  this.shake*=Math.exp(-7*dt)
  this.turn=lerp(this.turn,steer,steer?8.2:12,dt)
  this.gas=lerp(this.gas,+accel,10,dt)
  this.braking=brake||hand
  const wake=this.v>25&&!this.braking&&!this.hit&&this.cars.some(c=>c.s-this.s>6&&c.s-this.s<29&&Math.abs(c.x-this.x)<1.38)
  this.draft=clamp(this.draft+dt*(wake?1.85:-2.8))
  if(wake)this.draftTime+=dt
  if(!boost)this.blocked=false
  const active=!!(boost&&!this.blocked&&!this.braking&&this.v>6&&this.boost>(this.nitro?.01:10))
  if(active&&!this.nitro){this.event('boost');this.boosts++}
  if(boost&&this.boost<=(this.nitro?.01:10))this.blocked=true
  this.nitro=active
  this.boost=clamp(this.boost+dt*(active?-27:this.v>14?1.46+this.draft*11:0),0,100)
  const curve=track.bend(this.s,13)
  const slip=hand&&Math.abs(this.turn)>.17&&this.v>14
  this.drift=lerp(this.drift,slip?1:0,slip?5.9:4,dt)
  if(slip&&!this.hit&&Math.abs(this.x)<7.46){
   const dist=this.v*dt
   this.driftDistance+=dist
   this.driftPending+=dist*(Math.sign(this.turn)===Math.sign(curve)&&Math.abs(curve)>.0011?4.4:1.1)
  }else if(!hand&&this.drift<.15&&this.driftPending>0){
   const pts=Math.round(this.driftPending)
   if(!this.hit&&pts>=13)this.reward('漂移出弯',pts,clamp(pts*.19,3,23))
   this.driftPending=0
  }
  const loss=this.loss,maximum=spec.max*(1-.05*loss)
  const power=active?25:accel?(13.8-8.55*Math.pow(this.v/maximum,1.45))*spec.force+this.draft*1.75:0
  let decel=brake?24:hand?(slip?12:19):1.7+this.v*this.v*.00053+(accel?0:1.4)
  // Tyre scrub begins when the lateral load exceeds this setup's grip.
  const load=Math.abs(curve)*this.v*this.v
  decel+=Math.max(0,load-spec.threshold)*spec.loss*(1-.62*this.drift)
  if(!active&&this.v>maximum)decel+=8
  // Limited performance loss. Never strand a damaged car on an uphill section.
  decel+=9.81*track.grade(this.s)
  this.v=clamp(this.v+(power*(1-.085*loss)-decel)*dt,0,active||this.v>maximum?93*(1-.05*loss):maximum)
  const handling=Math.min(1,this.v/14)*(7.3+.063*this.v+this.drift*2.5)*spec.control
  const shove=-curve*this.v*this.v*(.18-.062*this.drift)*spec.grip
  this.vx=lerp(this.vx,this.turn*handling+shove,8.6-this.drift*4,dt)
  this.x+=this.vx*dt
  this.s+=this.v*dt*(1-.055*this.drift)*(1+curve*this.x)*(1-Math.abs(this.turn)*.021)
  if(Math.abs(this.x)>7.65){
   const sign=Math.sign(this.x),hard=Math.abs(this.vx)
   this.x=7.64*sign;this.vx=-sign*(this.v>6?3.6:.5)
   if(this.wall!==sign&&this.v>7&&this.hit<.38){this.impact(sign,sign>0?'right':'left',hard/19+this.v/240);this.v*=clamp(.77-hard*.018,.54,.73)}
   this.wall=sign
  }
  if(Math.abs(this.x)<7.28||this.turn*this.wall<-.24)this.wall=0
  if(this.wall){this.v=Math.max(0,this.v-Math.min(18,this.v*.37)*dt);this.driftPending=0}
  this.advanceCars(dt)
  for(const c of this.cars)this.contact(c,lastS,dt)
  this.top=Math.max(this.v,this.top)
  const idx=gears.findIndex(v=>this.v<v)
  if(idx!==this.gear&&this.v>15)this.event('shift')
  this.gear=idx
  this.rpm=(idx===1?.13:.54)+(idx===1?.86:.46)*(this.v-gears[idx-1])/(gears[idx]-gears[idx-1])
  this.yaw=lerp(this.yaw,clamp(this.vx/(this.v+12),-.22,.22)+this.turn*this.drift*.34*spec.slide,11,dt)
  this.place=1+this.rivals.filter(c=>c.finish||c.s>this.s).length
  const gate=track.len*this.stage/3
  const crossed=this.s>=gate
  const over=crossed?dt*clamp((this.s-gate)/Math.max(this.s-lastS,.0001)):0
  if(this.mode===2&&this.remaining+over<=0){
   this.remaining=0;this.timedOut=this.done=true;this.nitro=false;this.event('failed');return
  }
  if(crossed){
   this.splits.push(this.time-over)
   if(this.stage<3){this.stage++;this.reward('检查点 '+(this.stage-1)+'/2',300,22,rushClock[track.id][1]);this.event('checkpoint')}
   else{
    this.time-=over
    if(this.mode===2)this.remaining+=over
    this.place=1+this.rivals.filter(c=>c.finish&&c.finish<this.time).length
    this.done=true;this.s=track.len;this.nitro=false;this.event('finish')
   }
  }
 }
 impact(side,part=side>0?'right':'left',severity=.35){
  const intensity=clamp(severity)
  this.part=part
  this.wear[part]=clamp(this.wear[part]+.19+.42*intensity)
  // Scrapes cost little. Accumulated damage is independent from the visual saturation of one panel.
  this.damage=Math.min(100,this.damage+Math.round(2+intensity*intensity*16))
  this.loss=clamp((this.damage-12)/88)
  this.hit=.59;this.shake=.43+.57*intensity;this.hits++;this.chain=0;this.side=side;this.driftPending=0;this.draft=0
  this.event('impact',{part,intensity})
 }
}
