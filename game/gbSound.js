// Vehicle exhaust and tyre rush in the driver's frame. All eight channels use
// the existing effects bus, so mute, pause and the user volume remain authoritative.
export function gridSound(audio){
 let voices=[]
 function close(){
  for(const v of voices){v.crank.stop();v.rush.stop();v.pan.disconnect()}
  voices=[]
 }
 function engine(c,id){
  const vol=c.createGain(),pan=c.createStereoPanner(),body=c.createBiquadFilter()
  vol.gain.value=0;body.type='lowpass';body.frequency.value=740;body.Q.value=.43
  body.connect(vol);vol.connect(pan);pan.connect(audio.drive)
  const n=[4,8,6,4,8,8,5,6,6][id]
  const re=new Float32Array(42),im=new Float32Array(42)
  for(let i=1;i<42;i++){
   const mag=(i%n===0?.9:i%2?.09:.24)*Math.exp(-i*.079)
   re[i]=mag*Math.cos(.387*i*i+id);im[i]=mag*Math.sin(.387*i*i+id)
  }
  const crank=c.createOscillator()
  crank.setPeriodicWave(c.createPeriodicWave(re,im));crank.connect(body)
  const noise=c.createBuffer(1,Math.round(c.sampleRate*.7),c.sampleRate),samples=noise.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  const rush=c.createBufferSource(),hp=c.createBiquadFilter(),wind=c.createGain()
  hp.type='bandpass';hp.frequency.value=1300;hp.Q.value=.56
  rush.buffer=noise;rush.loop=true;rush.connect(hp);hp.connect(wind);wind.connect(vol)
  rush.start();crank.start()
  return {vol,crank,rush,wind,body,pan}
 }
 function frame(r){
  const c=audio.c
  if(!c||!audio.drive||!c.createStereoPanner)return
  const time=c.currentTime
  if(!voices.length)voices=r.cars.filter(a=>a!==r.p).map(a=>engine(c,a.id))
  let i=0
  for(const a of r.cars){
   if(a===r.p)continue
   const v=voices[i++],x=a.x-r.p.x,z=(a.s-r.p.s+r.end*1.5)%r.end-r.end*.5,d=Math.hypot(x,z)
   const approach=(r.p.v-a.v)*z/Math.max(4,d)
   const level=a.finish||a.fall||d>58?0:(.069+(a.boost?.024:0))/(1+.021*d*d)
   v.vol.gain.setTargetAtTime(level,time,.052)
   if(!level)continue
   v.pan.pan.setTargetAtTime(Math.tanh(x*.32)/(1+d*.019),time,.065)
   v.body.frequency.setTargetAtTime((480+1310*a.rpm)/(1+.027*d),time,.07)
   v.crank.frequency.setTargetAtTime((7+53*a.rpm)*(1+a.id*.009)*(1+approach/327),time,.027)
   v.wind.gain.setTargetAtTime((a.v/90)**2*(.45+1.4*a.drift),time,.048)
   v.rush.playbackRate.setTargetAtTime(.4+a.v*.008,time,.09)
  }
 }
 return {frame,close}
}
