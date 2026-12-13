import numpy as np
import scipy.signal as sp
from scipy.io import wavfile
from pathlib import Path
render = Path(__file__).resolve().parent / 'render'
render.mkdir(exist_ok=True)
sr=48000
N=int(sr*36)
tt=np.arange(N)/sr
rng=np.random.default_rng(7560)
pi=np.pi
def unit(x):return x/(np.sqrt(np.mean(x*x))+1e-12)
def noise(n):return rng.normal(0,1,n)
def filt(x,low,high,order=2):
 return sp.sosfilt(sp.butter(order,[low,high],fs=sr,btype='bandpass',output='sos'),x)
def smooth(t,a,b):
 x=np.clip((t-a)/(b-a),0,1);return x*x*(3-2*x)
def env(t,a,b,c,d):
 return smooth(t,a,b)*(1-smooth(t,c,d))
def osc(f):
 return np.sin(2*pi/sr*np.cumsum(f))
def curve(t,pts):return np.interp(t,*zip(*pts))
def pan(x,p):
 return np.stack((x*np.sqrt(.5-.5*p),x*np.sqrt(.5+.5*p)),axis=1)
def stereo(x,p,spread=.16):
 return pan(x,p)*(1-spread)+spread*pan(np.roll(x,16),-p)
def start(n,fn):
 t=np.arange(n)/sr
 return fn(t)
def rolled(x,n):
 a=np.zeros_like(x);a[n:]=x[:-n];return a
def power(x):return 10*np.log10(1e-12+np.mean(x**2))
def meter(x):return [round(power(x),2),round(np.max(np.abs(x)),2)]
def burst(s,length=1,f0=75,f1=32,fall=7,air=1):
 t=np.arange(round(s*sr))/sr
 y=osc(f1+(f0-f1)*np.exp(-t*32))
 n=unit(filt(noise(len(t)),41,1440))*np.exp(-t*fall*1.65)
 return smooth(t,0,.0016)*(y*np.exp(-t*fall)+n*air*.33)
layer=np.zeros((N,2))
motion=np.zeros_like(layer)
def fx(start,snd,v,p=0,track=motion):
 j=int(round(start*sr));m=min(N-j,len(snd))
 if m>0:track[j:j+m]+=stereo(snd[:m]*v,p,.24)
def swish(start,end,v,lo=200,hi=4500,p=0):
 n=int((end-start)*sr);t=np.arange(n)/n
 n1=unit(filt(noise(n),lo,hi));n2=unit(filt(noise(n),lo,hi/2))
 y=(n1*np.exp(-abs(t-.6)*9)+.45*n2*np.exp(-abs(t-.65)*6))*env(t,0,.3,.84,1)
 fx(start,y,v,p+(t-.5)*.58)
def engine(t,rpm,seed):
 # An uneven four-stroke firing train through an oscillating bank of harmonics.
 n=len(t);jitter=unit(filt(noise(n),6,49))
 f=rpm/120*(1+.0021*jitter)+.12*np.sin(31.4*t)
 a=2*pi/sr*np.cumsum(f)
 e=np.zeros_like(t)
 for k in range(1,28):
  weight=[.86,.135,.125][k%3]/(1+.04*k)**1.23
  if seed:weight=[.83,.17,.48,.135][k%4]/(1+.06*k)**1.2
  e+=weight*np.sin(k*a+np.sin(k*.29+seed)*1.3+.05*np.sin(t*17.5))
 e=np.tanh(e*1.28)
 exhaust=unit(filt(e,64,1430))
 breath=unit(filt(noise(n),450,1860))
 crackle=unit(filt(noise(n),68,340))
 intake=unit(filt(np.sin(a*3+.38*np.sin(a*4))+.51*e*e,315,2600))
 whine=.095*np.sin(13*a+np.cos(46*t)*.023)+.081*np.sin(18*a)
 return unit(.83*exhaust+.23*intake+.092*breath+.192*crackle*(.81+.39*e)+whine)
def ignition():
 fx(.13,burst(.63,f0=164,f1=41,fall=6,air=1.6),.26)
 fx(.205,burst(1.14,f0=92,f1=32,fall=4),.21)
 swish(.04,.39,.066,500,11000,-.11)
ignition()
rpm=curve(tt,[(0,1050),(.17,1290),(.26,3800),(.66,5750),(1.34,7440),(1.49,5260),(2.73,7690),(2.87,5880),(4.45,8040),(4.56,5800),(5.83,7760),(6.05,5600),(6.15,7260),(6.6,6510),(7.5,7450),(8.21,6840),(9,7120),(9.66,7890),(9.8,5520),(11.36,7630),(11.61,5380),(11.7,7210),(12.32,6040),(13.2,6520),(13.51,6910),(14.81,7130),(15.4,7940),(15.54,5300),(16.6,7090),(17.74,8140),(17.89,6200),(18.45,7280),(19.45,8070),(19.67,6020),(20.98,7990),(21.09,5810),(22.43,8150),(22.6,8420),(23.4,5930),(24.8,4280),(26.2,2940),(26.9,7400),(27.02,5230),(27.8,6720),(28.53,8060),(29.38,8030),(29.56,5560),(30,6120),(30.3,7350),(31.29,6560),(31.73,7480),(32.5,6360),(32.87,7100),(33.01,4320),(33.64,2120),(36,1240)])
power_env=curve(tt,[(0,.36),(.23,1.05),(.87,.83),(1.47,.97),(1.52,.67),(2.95,.86),(3.08,.94),(4.4,.78),(5.5,.82),(6.05,.47),(7.4,.52),(7.55,.84),(8.92,.63),(9.2,.86),(10.37,.76),(10.6,.6),(11.8,.85),(12.11,.52),(13.32,.5),(13.7,.85),(14.9,.76),(15.11,.55),(16.47,.76),(17.7,.7),(18.09,.86),(19.57,.65),(19.78,1.17),(20.78,.97),(21.12,.74),(22.48,1.05),(22.69,.58),(23.59,.26),(24.17,.14),(26,0),(27,1),(27.83,.86),(28.52,.04),(29.2,.34),(29.55,1.23),(29.78,.52),(29.98,.27),(30.16,.78),(31.4,.72),(31.61,.96),(32.95,.6),(33.04,.41),(33.68,.11),(34.5,0)])
for at in [1.43,2.78,4.46,6.02,9.68,11.58,15.42,17.8,19.55,21.02,30.12]:
 power_env*=1-.76*env(tt,at-.054,at-.012,at+.035,at+.123)
 fx(at,burst(.26,f0=272,f1=65,fall=25,air=2.6),.152)
 fx(at+.06,burst(.24,f0=188,f1=58,fall=32,air=1.6),.083,-.2)
 swish(at-.18,at+.268,.024,1150,5300)
player=engine(tt,rpm,0)
switch=curve(tt,[(0,-.04),(1.5,0),(3,.13),(5,0),(8,0),(13,0),(13.52,.21),(15,.17),(16,-.22),(18,-.11),(22,0),(28.68,.42),(29.4,.31),(29.65,-.42),(30,.02)])
layer+=stereo(player*power_env*.149,switch)
red=engine(tt,(rpm*.83+470*np.sin(tt*3.4)-280)*(.89+.2*smooth(tt,16,18)-.275*smooth(tt,19.9,20.4)),1)
opp=curve(tt,[(0,0),(4.5,.01),(5.46,.42),(6,.22),(8,.21),(10,.34),(10.52,.68),(11.74,.56),(12.7,.25),(14,.11),(14.96,.29),(15.6,.83),(16.21,.34),(17,.17),(18,.24),(18.66,.91),(19.49,.66),(20.56,.31),(21.06,0)])
layer+=stereo(red*opp*.117,.46+.22*np.sin(tt*1.73))
for j,s in enumerate([-1,1]):
 y=unit(filt(noise(N),61,271))*.57+unit(filt(noise(N),580,2600))*.135
 layer+=pan(.041*y*curve(tt,[(0,.3),(2,1),(5,1.5),(7,.72),(11,1),(14,.76),(19,1.26),(22.5,2.3),(23.22,1.42),(25,.3),(26,.11),(27,1.5),(28.5,.72),(32,.94),(33,0)]),s*.75)
for d,p in [(.057,.23),(.109,.21),(.224,.13),(.317,.074)]:
 layer+=p*rolled(layer[:,::-1]*env(tt,0,.25,5.3,5.85)[:,None],round(d*sr))
# Different slip angles give the tyres two independent resonances.
for a,b,vol,q in [(5.93,9.33,.087,.04),(11.44,13.51,.057,-.17),(15.4,17.65,.053,.16),(29.98,33.05,.092,-.08)]:
 t=np.arange(round((b-a)*sr))/sr
 for j in [-1,1]:
  wob=unit(filt(noise(len(t)),3,11))
  f=(812+j*71+61*np.sin(t*7)+wob*32+12*np.sin(127*t))*(1+.24*smooth(t,0,.32)-.19*smooth(t,b-a-.44,b-a))
  y=unit(filt(noise(len(t)),670,2130))*.31+.64*osc(f)+.32*osc(1.653*f)+.22*osc(2.04*f)
  y+=unit(filt(noise(len(t)),220,790))*.56
  y*=env(t,0,.29,b-a-.43,b-a)*(.7+.2*np.sin(t*25)+.128*wob)
  fx(a,y,vol,j*.31+q)
for a,b in [(4.57,5.97),(9.52,10.43),(15.11,17.8),(19.82,22.63),(27.24,28.45)]:
 t=np.arange(round((b-a)*sr))/sr
 y=unit(filt(noise(len(t)),106,522))*.72+unit(filt(noise(len(t)),1090,3480))*.32
 y+=.16*osc(460+1520*smooth(t,0,.71))
 fx(a,y*env(t,0,.046,b-a-.33,b-a)*(.34+.87*np.exp(-t*1.59)),.092)
 fx(a,burst(.9,f0=124,f1=43,fall=6,air=.9),.29)
 swish(a-.36,a+.17,.058,317,5200,-.33)
# Drain grate, water and the two separate tyre strikes.
for a in [13.47,13.569,14.97,15.072]:
 fx(a,burst(.29,f0=339,f1=102,fall=22,air=1.95),.27,-.39)
t=np.arange(int(1.66*sr))/sr
hiss=unit(filt(noise(len(t)),2100,7830))
fx(13.42,hiss*env(t,0,.126,1.43,1.64)*(.7+.21*np.sin(t*57)),.075,-.41)
for j in range(14):
 fx(13.58+j*.107,burst(.128,f0=590+j%3*42,f1=123,fall=45,air=1.45),.105,-.35)
for j in range(110):
 t=np.arange(1620)/sr
 fx(rng.uniform(13.51,15.03),osc(2400+1200*np.exp(-t*352)+rng.random()*2000)*np.exp(-t*193),.018,rng.uniform(-.6,.19))
for at,v in [(1.5,.044),(3,.052),(4.5,.071),(5.99,.098),(7.51,.067),(9.01,.043),(10.5,.077),(12,.076),(13.5,.04),(15.15,.076),(16.5,.066),(18.3,.076),(20.25,.042),(21.96,.046),(22.48,.126),(23.94,.061),(27.65,.056),(29.53,.17),(31.5,.068),(33,.11)]:
 swish(at-.36,at+.24,v,121,2100)
for at in [6,12,18,22.5,27,33]:
 fx(at,burst(1.33,f0=103,f1=39,fall=5,air=.68),.29)
fx(22.515,burst(1.27,f0=205,f1=29,fall=4.8),.221,.15)
swish(22.14,23.96,.106,63,490)
for at in [24.01,24.18,25.21,25.38]:fx(at,burst(.29,f0=75,f1=42,fall=17,air=.12),.094)
for j in [0,.051,.093]:
 fx(27+j,burst(1.08,f0=183,f1=45,fall=8,air=1.29),.37-j*1.87,-.34+j*7)
 swish(26.976+j,27.29+j,.069,710,5700)
for j in range(41):
 t=np.arange(2650)/sr
 fx(rng.uniform(27.05,27.39),np.exp(-t*112)*osc(3100+1600*np.exp(-t*90)+rng.random()*2600),.022,rng.uniform(-.85,.85))
fx(33,burst(2.57,f0=137,f1=37,fall=2.94,air=.7),.36)
fx(33.19,burst(1.87,f0=88,f1=24,fall=3.6,air=.4),.19)
swish(32.37,33.25,.12,127,6100)
sr0,m=wavfile.read(render / 'trailer_music.wav');assert sr0==sr
music=m.astype(float)/2147483648
gate=(1-env(tt,26.13,26.25,26.999,27.005))*(1-smooth(tt,35.46,35.8))*smooth(tt,0,.079)
# A distant onset and stereo Doppler sweep through the roadside shot.
tt2=np.arange(int(1.5*sr))/sr
dop=1.08-.39*smooth(tt2,.91,1.19)
passby=engine(tt2,7310*dop,1)
fly=env(tt2,0,.81,1.13,1.48)*(.14+.86*np.exp(-abs(tt2-1.038)*6.1))
fx(28.5,passby*fly,.175,.73-1.52*smooth(tt2,.85,1.2))
# Two front-to-back passes. Match the actual time at which each axle sweeps the lens.
for center,length,bal,level,seed in [(7.421,.69,-.24,.068,1),(7.714,.77,-.5,.097,0),(19.268,.89,-.84,.129,1),(19.304,.93,.81,.144,0),(22.55,.77,.52,.086,0)]:
 half=length/2
 z=np.arange(round(length*sr))/sr-half
 pct=smooth(z,-.076,.083)
 v=engine(z,(7140+650*(1-seed))*(1.16-.48*pct),seed)
 v+=.18*unit(filt(noise(len(z)),120,1990))
 e=env(z,-half,-.12,.16,half)*(.057+.943*np.exp(-abs(z)*13.1))
 fx(center-half,v*e,level,bal*(.54+.45*np.exp(-abs(z)*11)))
 swish(center-.237,center+.171,.051,154,3910,bal*.69)
for a in [2.78,11.58]:
 fx(a-.024,burst(.094,f0=614,f1=255,fall=48,air=3),.186,.19)
 fx(a+.027,burst(.104,f0=388,f1=111,fall=67,air=3),.146,-.15)
main=(layer+motion*1.21)*gate[:,None]
main=np.tanh(main*1.46)/1.46
for a in [6,12,15,18,19.82,22.5,27,29.56,33]:
 music*=1-.157*env(tt,a-.105,a,a+.084,a+.44)[:,None]
print('SFX/Music',meter(main),meter(music))
# Keep the effects legible in the busiest phrases.
duck=(.12*env(tt,5.74,6.01,9.36,9.74)+.246*env(tt,13.17,13.43,14.99,15.37)+.11*env(tt,19.17,19.8,22.4,22.88)+.16*env(tt,26.86,27,27.25,27.74)+.15*env(tt,29.25,29.41,29.79,30.18))
mix=music*(.91-duck[:,None])+main*.918
mix=np.tanh(mix*1.34)*.937
mix[round(26.25*sr):27*sr]=0
mix[round(35.8*sr):]=0
print('mixed',meter(mix))
wavfile.write(render / 'mixed.wav',sr,mix.astype('float32'))
wavfile.write(render / 'effects.wav',sr,main.astype('float32'))
