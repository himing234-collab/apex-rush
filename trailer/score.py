"""APEX RUSH — «Zero Margin» • 24 bars at 160 BPM, E minor.

Run with python -B score.py. Requires numpy, scipy, and ffmpeg on PATH.
All musical time below is in sixteenth notes. The render contains music only.
"""
from pathlib import Path
import re, subprocess, wave
from scipy import ndimage
from score_voices import *

N = SR * 36
mix = {k: np.zeros((N, 2), dtype=np.float32) for k in
       'kick snare cym bass guitars keys pads brass solo piano swells boom'.split()}
duck = np.ones(N)


def hit(bus, step, sound, gain, pan=0, shift=0):
    off = round((step*U+shift)*SR)
    a, b = max(0,off), min(N,off+len(sound))
    if b <= a:
        return
    frame = sound[a-off:b-off]
    if frame.ndim == 1:
        frame = frame[:,None]
    mix[bus][a:b] += frame*gain*np.sqrt([1-pan,1+pan])


def bd(at, level=1):
    hit('kick',at,drumkit['kick'],.43*level)
    i = round(SR*at*U)
    t = axis(.27)
    duck[i:i+len(t)] *= 1 - .78*level*np.exp(-np.maximum(0,t-.022)*19)


def sd(at, level=1, flam=True):
    hit('snare',at,drum(0,True),.274*level,.025,.0042)
    if flam:
        hit('snare',at,clap(),.149*level,shift=-.006)


def fill(at, tom, level):
    hit('snare',at,drum([168,136,108,83][tom]),.225*level,[-.34,-.16,.17,.37][tom])


def top(at, op, level):
    mode = 'open' if op else 'closed'
    hit('cym',at,drumkit[mode][rng.integers(4)],level*rand(.89,1.04),
        -.27 if op else .32,rand(-.0016,.004))


def splash(at, level):
    hit('cym',at,metal(1.91,'crash'),.146*level,rand(-.25,.25))


def rise(end, steps, level, note=83, pitched=True):
    hit('swells',end-steps,swell(steps*U,note,pitched),level)


drumkit = {'kick':kick(), 'closed':[metal(.121,'closed') for i in range(4)],
           'open':[metal(.242,'open') for i in range(4)]}

# Sixteenth-note cuts. The same cells drive the bass, guitars and chord stabs.
# name: low bass, guitar, upper keyboard voicing
chords = {
    'e': (28,40,[52,55,59,64]),
    'e9':(28,40,[54,55,59,64]),
    'c': (36,36,[52,55,60,64]),
    'd': (38,38,[54,57,62,66]),
    'f': (30,38,[54,57,62,66]),
    'g': (31,43,[55,59,62,67]),
    'b': (35,47,[51,54,59,63]),
    'a': (33,45,[52,57,60,64]),
}
progression = [
    'e9','c','d','b',              # taillights, tunnel
    'e','c','d','b',               # first hook
    'c','d', ('e','f'),('g','b'), # water, pass
    'a','c','d','b',               # run-up and takeoff
    'e9','b',                      # weightless, then the cut
    'e','c','d','b',               # final hook
    'e9',                          # logo and ring-out
]


def chord(bar, step=0):
    name = progression[bar]
    if isinstance(name,tuple):
        name = name[step//8]
    return chords[name]


def power(step, note, length, level, mute=False, bend=0):
    # Played twice, with independent strum, pick position and tuning.
    for side in [-1,1]:
        src = guitar(note,length*U,mute,False,bend)
        hit('guitars',step,src,level*rand(.91,1.02),.87*side,
            (.002 if side<0 else .009) + rand(-.002,.002))


def organ(step, notes, duration, level):
    for i,n in enumerate(notes):
        hit('keys',step,keys(n+12,duration*U),level*(.79 if i==3 else 1),
            [.22,-.45,.43,-.24][i],rand(-.001,.003))


def piano(step, note, duration, level=.142):
    hit('piano',step,keys(note,duration*U,True),level,rand(-.32,.32))


def pad(step, notes, duration, level, attack=.21):
    hit('pads',step,strings(notes,duration*U,attack),level)


def solo(step, note, duration, gain=.122, bend=-1, pan=.12):
    hit('solo',step,guitar(note,duration*U,False,True,bend),gain,pan)


def lead(step, note, duration, gain=.178, bend=-.28, fall=0):
    hit('brass',step,brass(note,duration*U,bend,fall),gain)


def block(bar):
    return 16*bar


# First two bars. The first notes hint at the interval of the main riff.
hit('boom',0,weight(2.4,hz(28)),.224)
hit('boom',16,weight(1.35,hz(36)),.123)
pad(0,[52,59,64,66,67],17,.051,.42)
pad(16,[48,55,59,64,67],17,.056,.33)
for st,n,vel in [(1,71,.103),(6,76,.13),(9,78,.086),(13,67,.06),
                  (16,67,.118),(19,71,.092),(22,76,.121),(26,79,.103),(29,78,.067)]:
    piano(st,n,12,vel)
for i in range(8,32):
    if i%4 in (0,2) or i>22:
        n = (28 if i<16 else 36) + (12 if i%2 else 0)
        hit('bass',i,bass(n,.092,True),.038+.073*((i-8)/24))
for st in [8,16,22]:
    bd(st,.28 if st!=16 else .58)
for st,idx in [(24,0),(27,1),(28,2),(30,3)]:
    fill(st, idx, .55+.12*idx)
rise(32,25,.103,83,False)

# The wheels come up to speed. A two-bar crescendo stops a fraction early.
for bar in [2,3]:
    start = block(bar)
    name, g, notes = chord(bar)
    pad(start,notes,15.7,.066)
    for i in range(16 if bar==2 else 14):
        if i%4==0:
            bd(start+i,.83)
        if i%2==0:
            top(start+i, i%4==2,.051)
        hit('bass',start+i,bass(name+(12 if i%4 in [1,3] else 0),.097),.15 if i%2==0 else .088)
    for i in range(0,14,2):
        power(start+i,g,1.54,.058+.0025*i,True)
    organ(start+2,notes,2.3,.038)
    organ(start+10,notes,2.4,.036)
for st, n, length in [(32,59,3),(35,62,2.5),(38,66,4),(44,69,3),
                      (48,71,5),(54,69,1.85),(56,71,1.8),(58,75,2.7)]:
    solo(st,n,length,.137,-.65)
splash(32,.72)
for i in [36,44,46,48,50,52,54,55,56,57,58,59,60]:
    sd(i,.73 if i<48 else .35+.044*(i-48),i%4==0)
for i in [59.5,60.5,61]:
    fill(i, int((i-59.5)*2),.84)
rise(62,29,.127,83)

# Main groove. Pumped octaves, syncopated power chords and off-beat keys.
def groove(bar, scale=1):
    start = block(bar)
    last = 14 if bar in [7,11,21] else 16
    for k in range(last):
        pos = start+k
        root,g,voicing = chord(bar,k)
        if k%4==0:
            bd(pos,scale*(1.115 if k==0 else .98))
        if k%8==4 and not (bar in [7,11,21] and k==12):
            sd(pos,scale)
        if k%4==2:
            top(pos,True,.091*scale)
            organ(pos,voicing,1.67,.042*scale)
        else:
            top(pos,False,[.052,.032,0,.039][k%4]*scale)
        octave = k%8 in [1,3,5] or (k==15 and bar%2==0)
        velocity = [.088,.16,.247,.16,.097,.148,.245,.184][k%8]
        bass_note = root + (12 if octave else 0)
        if k==15 and bar in [5,13,19]:
            bass_note += 1
        hit('bass',pos,bass(bass_note,.098),velocity*scale)
    if bar in [4,5,6,7,10,11,12,13,14,18,19,20,21]:
        if bar in [10,11]:
            pattern = [(0,3.6),(4,1.65),(6,1.72),(8,3.58),(12,1.7),(14,1.67)]
        elif bar in [12,13,14]:
            pattern = [(0,1.7),(2,1.62),(4,1.65),(6,1.67),(8,2.6),(11,1.55),(13,2.75)]
        elif bar%2==0:
            pattern = [(0,4.4),(5,1.5),(7,1.46),(8.5,2.22),(11,1.65),(13,2.86)]
        else:
            pattern = [(0,2.8),(3,1.64),(5,1.6),(7,5.65),(13,1.55),(15,.89)]
        for k,ln in pattern:
            if k<last:
                power(start+k,chord(bar,int(k))[1],min(ln,last-k),
                      (.073 if ln<2 else .093)*scale, ln<2)
    for k in ([0,8] if bar in [10,11] else [0]):
        voicing = chord(bar,k)[2]
        pad(start+k,[voicing[0],voicing[1],voicing[-1],voicing[2]+12],
            8.5 if bar in [10,11] else last+.7,.045*scale,.094)


for bar in [4,5,6,7,10,11,12,13,14,18,19,20,21]:
    groove(bar,{12:.84,13:.91,14:.94,18:1.04,19:1.04,20:1.04,21:1.04}.get(bar,1))

for bar in [4,6,10,12,14,18,20]:
    splash(block(bar),1 if bar in [4,18] else .66)
for bar in [7,11,21]:
    point = block(bar)+12
    sd(point,.94)
    if bar!=21:
        for dx, i in [(1,0),(2,2),(3,3)]:
            fill(point+dx,i,.92)
    else:
        fill(point+.75,1,.75)
        fill(point+1.5,3,.94)

# Hook: a syncopated rising fourth, a repeated short answer, and a long
# high note that resolves on the dominant. The reprise adds guitar harmony.
theme = [
    [(0,76,2.86),(3,71,1.34),(5,76,.95),(6,79,3.63),(10,78,1.83),(12,76,1.72),(14,71,1.79)],
    [(0,72,3.62),(4,76,1.2),(6,79,2.64),(9,83,3.99),(13,81,1.75),(15,79,.98)],
    [(0,78,3.62),(4,69,1.37),(6,74,1.7),(8,78,1.7),(10,81,2.63),(13,79,.94),(14,78,1.87)],
    [(0,75,2.84),(3,71,1.55),(5,75,.98),(6,78,3.67),(10,75,1.23),(12,71,1.9)]
]
for first in [4,18]:
    for idx,phrase in enumerate(theme):
        start = block(first+idx)
        for off,n,ln in phrase:
            if first==18 and idx==3 and off>=6:
                continue
            long = ln>2.58
            lead(start+off,n,ln,.18 if long else .161,-2 if off==0 else (-1.1 if long else -.17),
                 -.94 if off==9 else 0)
        for offset,n,duration in [[(0,64,2.75),(6,67,3.5)],[(0,60,3.4),(9,67,3.71)],
                                  [(0,66,3.45),(10,69,2.53)],[(0,63,2.7)]][idx]:
            solo(start+offset,n,duration,.089 if first==4 else .116,-1.11,-.18)
        if first==18:
            for off,n,d in [[(6,76,3.49),(10,74,1.69),(12,71,1.66)],[(6,76,2.55),(9,79,3.81)],
                            [(6,66,1.66),(8,74,1.64),(10,78,2.53)],[]][idx]:
                solo(start+off,n,d,.089,-.42,.34)
            for off,n,duration in phrase:
                if idx != 3 and duration>2.58:
                    hit('keys',start+off,brass(n-12,duration*U,-.55),.074,-.17)
lead(342,78,2.62,.176,-.7)
lead(345,81,1.44,.162)
lead(347,83,2.48,.181,-1.61,-.6)
rise(128,8,.07,83,False)

# Water cutaways. Half-time drums and a guitar answer to the brass refrain.
for bar in [8,9]:
    at = block(bar)
    root,g,voicing = chord(bar)
    pad(at,voicing,16,.063)
    for k in [0,3,6,10,13]:
        if k in [0,6,10]:
            bd(at+k,.96)
        power(at+k,g,2.62 if k!=0 else 2.82,.082,k in [3,10])
        hit('bass',at+k,bass(root,.23),.187)
    sd(at+8,1.05)
    for k in range(0,16,2):
        top(at+k,k in [2,10],.058 if k%4==2 else .044)
    if bar==8:
        splash(at,1)
    else:
        sd(at+12,.77)
        fill(at+14,1,.81)
        fill(at+15,3,.96)
for off,n,d,slide in [(0,72,5.78,-1.87),(6,71,1.92,-.4),(8,67,2.38,0),(11,64,2.2,-.17),(14,67,1.86,-.4),
                      (16,69,4.9,-2),(21,74,2.61,-.35),(24,78,3.47,-1.52),(28,76,1.76,0),(30,74,1.83,0)]:
    solo(128+off,n,d,.168,slide,.02)
for offset,n in [(0,76),(3,79),(6,83),(10,79),(16,78),(19,81),(22,86)]:
    piano(128+offset,n,6,.09)
rise(160,11,.086,86,False)

# Overtake and the run to the edge.
for off,n,d in [(0,76,2.89),(3,71,1.56),(5,76,.97),(6,79,1.8),(8,81,3.78),
                (12,78,1.72),(14,74,1.7),(16,79,2.74),(19,81,1.4),(21,83,2.7),
                (24,87,1.7),(26,83,1.69),(28,78,1.84)]:
    lead(160+off,n,d,.174,-1.44 if d>2 else -.26)
for off,n,d in [(8,74,3.61),(16,71,2.6),(21,79,2.47),(24,78,1.7)]:
    solo(160+off,n,d,.111,-1.19)
for bar,notes in [(12,[64,69,72,76]),(13,[67,72,76,79]),(14,[69,74,78,81])]:
    at = block(bar)
    for i in range(8):
        piano(at+i*2,notes[(0,1,2,3,2,1,2,3)[i]],3.59,.086+i*.0036)
    solo(at,notes[1],5.6,.112,-2.1)
    solo(at+6,notes[2],1.76,.112,-.29)
    solo(at+8,notes[3],6.6,.121,-1.8)
for k in range(16,48):
    if k<24 and k%4!=2 or k<32 and k%2==1:
        continue
    sd(192+k,.16+(k-16)*.013,False)
    if k>41:
        sd(192+k+.5,.38,False)
rise(240,43,.145,83)

# Takeoff. The last ringing note hangs over an airy ninth.
bd(240,1.13)
sd(240,.98)
splash(240,1.19)
hit('boom',240,weight(1.77,hz(35)),.24)
power(240,47,14,.112,False,-.6)
pad(240,[51,54,59,63,69],17,.071,.061)
lead(240,83,10,.176,-3.2,-1.4)
solo(240,75,13,.13,-1.55)
for i,n in enumerate([71,75,78,81,83,87]):
    piano(244+i*2,n,8,.11)
hit('boom',256,weight(1.87,hz(28),-2.8),.15)
pad(256,[52,55,59,64,66,71],17,.061,.35)
pad(272,[51,54,59,63,69],8,.053,.17)
for off,n,vel in [(0,76,.132),(4,83,.089),(7,78,.079),(11,79,.082),
                  (14,71,.092),(16,75,.105),(19,83,.09)]:
    piano(256+off,n,12,vel)
rise(280,15,.092,83,False)

# The landing and logo each get a separate low octave. At 33 s, resolve the
# dominant to a wide E minor chord and let the last piano bell fade in the hall.
hit('boom',288,weight(1.31,hz(28)),.236)
rise(350,12,.084,83,False)
bd(352,1.24)
sd(352,1.1)
splash(352,1.19)
fill(352.08,3,.75)
hit('boom',352,weight(2.49,hz(28)),.351)
power(352,40,21,.122,False,-.47)
solo(352,64,17,.122,-.76)
lead(352,76,8.1,.155,-1.61)
pad(352,[52,55,59,64,66,71,76],22,.084,.059)
organ(352,[52,55,59,64],7,.056)
for j,n in enumerate([76,83,88]):
    piano(352+j*.11,n,13,.121)


def delay(s):
    colored = hp(lp(s,4400),435)
    dest = np.zeros_like(s)
    for i, (level, pan) in enumerate([(.25, [.66,1.16]),(.122,[1.18,.62]),(.06,[.72,1.11])]):
        d = round((i+1)*3*U*SR)
        dest[d:] += colored[:-d,::-1]*level*pan
    return dest


def master():
    sc = duck[:,None]
    k = mix['kick']
    sn = mix['snare']
    air = lp(hp(mix['cym'],1060),13900)
    room = space(sn+.38*air+.077*k,.86,.012,6100)
    drums = k*.92 + sn + .91*air + .25*room
    lo = eq(hp(mix['bass'],28,2),150,1.7,.79) * (.24+.76*sc)
    sub = hp(mix['boom'],29,3)
    amps = 1.21*mix['guitars']*(.74+.26*sc)
    amps = eq(amps,2700,-1.5,.93) + .083*space(amps,.47,.008)
    riff = eq(hp(mix['brass'],231), 2560, -1.96,.77)
    solo_bus = hp(mix['solo'],202)
    keys_bus = hp(mix['keys'],226)*(.7+.3*sc)
    front = riff + solo_bus*1.06
    front += .52*delay(front)
    front += .187*space(front+.33*keys_bus,1.53,.024)
    front *= (.84+.16*sc)
    back = mix['pads']*(.51+.49*sc)
    back += mix['piano']+delay(mix['piano'])
    back += mix['swells']
    back += .28*space(back+mix['piano']*.53,2.41,.037,7100)
    buses = dict(drums=drums,bass=lo,sub=sub,guitar=amps,lead=front,pads=back,keys=keys_bus)
    for name, channel in buses.items():
        print('%s rms in drop %+.2f dB'%(name,20*np.log10(rms(channel[6*SR:12*SR]))))
    total = sum(buses.values())
    total = eq(eq(total,345,-1.55,.78),2950,-.71,1.05)
    total = hp(total,27,3)
    # Leave two short breaths before the drops. Hard mutes are applied again
    # after dithering so even the quietest tail samples stay digitally silent.
    for end, duration, level in [(6,.131,.22),(33,.132,.15)]:
        t = axis(duration)
        f = (1-level)*np.exp(-t*49)+level
        total[round(end*SR)-len(t):round(end*SR)] *= f[:,None]
    for stop, resume, length in [(26.25,27,.076),(35.8,36,1.52)]:
        a = round(stop*SR)
        t = axis(length)
        total[a-len(t):a] *= np.cos(pi*.5*t/length)[:,None]**2
        total[a:round(resume*SR)] = 0
    # Linked bus compression and a gentle, look-ahead peak limiter.
    power_2 = np.mean(total**2,axis=1)
    envelope = np.sqrt(np.maximum(1e-10,ndimage.uniform_filter1d(power_2, round(.104*SR))))
    total *= np.minimum(1,(.33/envelope)**.37)[:,None]
    total = 1.79*tanh(total/1.79)
    peak = np.max(abs(total),axis=1)
    future = ndimage.maximum_filter1d(peak,round(.041*SR),origin=round(.011*SR))
    limit = 1/np.maximum(1, future/1.04)
    limit = ndimage.uniform_filter1d(limit,round(.01*SR))
    total *= limit[:,None]
    return total


def lufs(s):
    report = subprocess.run(['ffmpeg','-hide_banner','-nostats','-f','f32le','-ar',str(SR),
        '-ac','2','-i','pipe:0','-af','ebur128=peak=true:framelog=verbose',
        '-f','null','-'],input=s.astype('<f4').tobytes(),capture_output=True,check=True)
    raw = report.stderr.decode('utf-8','ignore')
    print(raw.split('Summary:')[-1].strip())
    return float(re.findall(r'I:\s+([-0-9.]+) LUFS',raw)[-1])


def export(s):
    scale = db(-14-lufs(s))
    s *= scale
    print('Final reading')
    lufs(s)
    assert s.shape == (1728000,2) and np.abs(s).max()<.91
    pcm = np.rint(s*8388607+rng.random(s.shape)-rng.random(s.shape)).astype('<i4')
    pcm[round(26.25*SR):27*SR]=0
    pcm[round(35.8*SR):]=0
    target = Path(__file__).resolve().parent / 'render' / 'trailer_music.wav'
    target.parent.mkdir(exist_ok=True)
    with wave.open(str(target),'wb') as output:
        output.setnchannels(2)
        output.setsampwidth(3)
        output.setframerate(SR)
        output.writeframes(pcm.view('u1').reshape(-1,4)[:,:3].tobytes())
    print('Rendered:',target)


if __name__=='__main__':
    export(master())
