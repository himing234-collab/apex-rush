"""A small offline instrument rack for the APEX RUSH trailer.

Every source here is a synthesized oscillator, a membrane, a picked string
or a noise excitation. The random seed also fixes the two guitar performances.
"""
import numpy as np
from scipy import signal
from numpy import exp, sin, pi, tanh

SR = 48000
TW = 2 * pi
U = .375 / 4
rng = np.random.default_rng(160007)
rand = rng.uniform


def axis(seconds):
    return np.arange(round(SR * seconds)) / SR


def hz(n):
    return 440 * 2 ** ((n-69) / 12)


def noise(t):
    return rng.standard_normal(len(t))


def rms(s):
    return np.sqrt(np.mean(np.square(s)) + 1e-15)


def norm(s, sec=.09):
    return s / rms(s[:round(sec * SR)])


def db(v):
    return 10 ** (v / 20)


def lp(s, f, o=2):
    return signal.sosfilt(signal.butter(o, f, fs=SR, output='sos'), s, axis=0)


def hp(s, f, o=2):
    return signal.sosfilt(signal.butter(o, f, fs=SR, btype='high', output='sos'), s, axis=0)


def eq(s, f, decibels, q=1):
    a, w = 10**(decibels/40), TW*f/SR
    m, h = -2*np.cos(w), sin(w)/(2*q)
    return signal.lfilter([1+h*a, m, 1-h*a], [1+h/a, m, 1-h/a], s, axis=0)


def env(t, length, attack=.002, release=.02):
    return np.minimum(1, t/attack) * np.clip((length - t)/release, 0, 1)


def osc_phase(t, f, bend):
    return f * np.cumsum(2**(bend/12)) / SR


def saw(phase, f):
    # PolyBLEP correction at both sides of each discontinuity.
    x = phase % 1
    return 2*x - 1 + np.maximum(0, 1-x*(SR/f))**2 - np.maximum(0, 1-(1-x)*(SR/f))**2


def bass(n, length, muted=False):
    t = axis(length)
    p = TW*hz(n)*(t + .0014*(1-exp(-t*264)))
    b = sin(p+.28*sin(2*p)*exp(-t*36))
    core = .87*b + .48*sin(2*p) + .26*sin(3*p+.24) + .13*sin(5*p)
    mid = saw(p/TW*2.006+.1, 2*hz(n))
    bright = lp(mid, 1480 if muted else 3450)
    bite = (.47*bright + .13*sin(8*p+.69*sin(16*p))) * exp(-t*18)
    s = b*.57 + tanh(1.24*(core + bite + .11*bright))
    s *= env(t, length, .0023, .019) * (.68+.32*exp(-t*18))
    return norm(hp(s, 29))


def _string(t, n, palm, trem, drift, sweep):
    """Dispersive string partials sampled at pick and bridge pickup positions."""
    f = hz(n)
    bend = .14*exp(-t*63) + drift + sweep*exp(-t*22)
    bend += trem*sin(35*t) * np.clip((t-.085)*7, 0, 1)
    p = TW * osc_phase(t, f, bend)
    pick = rand(.087, .192)
    pos = rand(.114, .137)
    s = np.zeros_like(t)
    for h in range(1, min(33, int(10500/f))):
        amp = sin(pi*h*pick)*sin(pi*h*pos)/h**1.68
        partial = sin(p*h*(1 + (.000021 + .0000015*drift)*h*h) + .027*h)
        s += amp * partial * exp(-t*((15 if palm else 1.25) + h*.7))
    return s / (.32*pick)


def guitar(n, length, palm=False, solo=False, sweep=0):
    t = axis(length)
    s = _string(t, n, palm, .21 if solo else .031, rand(-.047,.047), sweep)
    if not solo:
        for dx, strength, time in [(7, .86, .0035), (12, .61, .0068)]:
            i = round(SR*(time+rand(-.0006,.0006)))
            s[i:] += strength*_string(t[:-i],n+dx,palm,.033,rand(-.048,.048),0)
    else:
        # A sympathetic open octave and a short, high pick harmonic under
        # the direct string. Push this pair into the same preamp.
        sympathetic = _string(t, n-12, False, .14, rand(-.029,.029), sweep)
        s += .205 * sympathetic * (1-exp(-t*200))
        s += .145 * sin(TW*hz(n)*3.98*t) * exp(-t*13)
    pick = hp(lp(noise(t), 5900), 1050) * exp(-t*131)
    s = hp(s + .75*pick, 137, 1)
    # Two preamp stages, then the broad midrange scoop and band limit of a 4x12.
    s = eq(s, 1650, 3.7, .93)
    s = tanh(s*1.42+.16)
    s = tanh(4.8*hp(s, 140, 1))
    s = eq(eq(s, 465, -4.8, .8), 2110, 3.3, .83)
    s = hp(lp(eq(s, 3770, 1.6), 5260, 4), 108, 2)
    s *= env(t, length, .00075, .021 if palm else min(length*.32, .078))
    return norm(s)


def brass(n, length, sweep=0, fall=0):
    t = axis(length)
    bend = sweep*exp(-t*41) + .124*sin(36*t) * np.clip((t-.106)*6,0,1)
    bend += fall*np.clip((t-length+.11)/.11,0,1)**2
    f = hz(n)
    p = osc_phase(t, f, bend)
    # A warm core under two diverging stereo oscillators. Start phase and PWM
    # change on every attack so repeated stabs breathe.
    core = .6*saw(p+.05,f)+.21*sin(TW*p*2) + .24*sin(pi*p)
    core += .24*(saw(p*.5+.11, f*.5)-saw(p*.5+.495+.07*sin(17*t), f*.5))
    out = []
    for sign in [-1,1]:
        ch = core.copy()
        for detune, vol in [(4,.45),(-9,.34),(16,.28),(-22,.17)]:
            q = p*2**((sign*detune+rand(-.7,.7))/1200) + rand()
            ch += vol*saw(q,f)
        br = lp(ch, 8600)
        warm = lp(ch, min(5300,1870+f*2.7))
        pluck = .24+.76*exp(-t*14)
        val = warm*(1-pluck) + br*pluck
        val = tanh(val*1.46)
        out.append(val)
    shape = env(t,length,.0033,.022) * (.85+.15*exp(-t*21))
    return norm(np.column_stack(out)*shape[:,None])


def keys(n, length, piano=False):
    t = axis(length)
    output = []
    for sign in (-1,1):
        p = TW*hz(n)*(t+t*sign*.00142)
        if piano:
            signal = sin(p + sin(2.005*p) * (1.92*exp(-t*23)+.16))
            signal += .34*sin(2.002*p)*exp(-t*7) + .16*sin(3.006*p)*exp(-t*5)
            signal += .085*sin(6.02*p)*exp(-t*24)
            signal *= env(t,length,.0013,.13)*exp(-t*3.8)
        else:
            w = sin(p) + .43*sin(2*p) + .34*sin(3*p) + .16*sin(4*p)
            b = lp(saw(p/TW*(1+.003*sign)+.045*sin(11*t), hz(n)),2700)
            signal = (.62*w + .88*b) * env(t,length,.008,.04) * (.58+.42*exp(-t*14))
        output.append(signal)
    return norm(np.column_stack(output))


def strings(notes, length, rise=.2):
    t = axis(length)
    layer = []
    for sign in [-1,1]:
        s = np.zeros_like(t)
        for note in notes:
            f = hz(note)
            for v in range(3):
                f2 = f * 2**((sign*(4-6*v)+rand(-3.5,3.5))/1200)
                p = t*f2 + rand() + .046*sin(rand(24,36)*t + rand(0,6))
                s += saw(p,f2)
        layer.append(lp(hp(s,185), 3580))
    shape = env(t,length,rise,.17)
    center = sum(sin(TW*hz(note)*t) for note in notes)
    stereo = (np.column_stack(layer)+center[:,None]*.74)*shape[:,None]
    return stereo/rms(stereo)


def kick():
    t = axis(.418)
    phase = TW*(45*t + 2*(1-exp(-t*32)) + .83*(1-exp(-t*270)))
    head = sin(phase-.35) + .19*sin(2*phase)
    click = hp(lp(noise(t), 7800), 1500)*1.96*exp(-t*264)
    snap = .39*sin(5.63*phase)*exp(-t*179)
    val = tanh(1.75*(head+snap+click)*exp(-t*10.1))
    return norm(val*env(t,t[-1],.00044,.05),.11)


def drum(n, snare=False):
    t = axis(.56)
    f = 193 if snare else n
    p = TW*(f*t + .71*(1-exp(-t*180)) + .81*(1-exp(-t*38)))
    body = sin(p)*exp(-t*(19 if snare else 10))
    for ratio,amp in [(1.61,.42),(2.14,.28),(2.64,.22),(3.37,.14)]:
        body += amp*sin(ratio*p+rand(-1,1))*exp(-t*(13+7*ratio))
    snap = hp(lp(noise(t), 9200), 410) * exp(-t*178)
    body = tanh(1.52*body + snap*1.13)
    if snare:
        bright = hp(lp(noise(t),10900), 1130) * exp(-t*16)
        light = hp(lp(noise(t),4300), 380) * exp(-t*18)
        body += tanh(1.04*bright+.61*light)
    return norm(body*env(t,t[-1],.00042,.05))


def clap():
    t = axis(.37)
    sig = []
    for sign in (-1,1):
        s = np.zeros_like(t)
        for k in range(4):
            u = t - .009*k - rand(0,.005)
            band = hp(lp(noise(t),rand(4700,6900)), 850)
            s += band * np.where(u>0,exp(-u*(220 if k < 3 else 19)),0)
        sig.append(s)
    return norm(np.column_stack(sig))


def metal(length, mode):
    """Unpitched metallic partials and two independent brush noise fields."""
    t = axis(length)
    crash = mode == 'crash'
    open_hat = mode == 'open'
    closed = mode == 'closed'
    f = 2980 if crash else 5580
    s = np.zeros_like(t)
    for k in range(19 if crash else 10):
        tone = rand(f,13200)
        fm = rand(.13,.41)*sin(TW*t*rand(500,4750))
        s += sin(TW*t*tone+fm)*rand(.05,.14)*exp(-t*rand(1.9,7.4))
    src = []
    for i in range(2 if crash else 1):
        texture = noise(t) + .52*s
        sh = hp(lp(texture,15200), f, 3)
        wash = hp(lp(noise(t), 6700), 1800)
        if crash:
            sh += .32*wash
            sh *= .75*exp(-t*2.2)+.5*exp(-t*24)
        else:
            sh += (.26 if open_hat else .095)*wash
            sh *= exp(-t*(49 if closed else 8.7))
        src.append(sh*env(t,t[-1],.00058,.024))
    return norm(np.column_stack(src) if crash else src[0], .041)


def weight(seconds, f, glide=0):
    t = axis(seconds)
    p = TW*(t*f + 1.1*(1-exp(-t*55)) + 1.6*(1-exp(-t*11)) + glide*t*t*.5)
    val = tanh(1.48*sin(p) + .61*sin(2*p) + .22*sin(3*p))
    return norm(val*exp(-2.6*t)*env(t,seconds,.0014,.24))


def swell(sec, note, pitched):
    t = axis(sec)
    frac = t/sec
    shape = frac**1.7*env(t,sec,.05,.036)
    stereo = []
    for sign in (-1,1):
        s = hp(lp(noise(t),8600), 1400)
        s = lp(s,2800) + s*frac**3
        if pitched:
            p = np.cumsum(hz(note)*2**((frac**2-1)*1.99+.004*sign))/SR
            s += .35*lp(saw(p,hz(note)), 2800) + .19*sin(TW*p*2) + .18*sin(TW*p*3)
        stereo.append(s*shape)
    val = np.column_stack(stereo)
    return val / rms(val[-int(SR*.125):])


def space(sig, seconds, predelay, damping=7000):
    """Decorrelated stereo early reflections and a frequency-dependent tail."""
    t = axis(seconds)
    output = []
    for ch in [0,1]:
        reflections = lp(noise(t), damping)
        tail = lp(reflections,2300)
        ir = hp(tail+.8*reflections*exp(-3*t/seconds), 240)
        ir *= (1-exp(-t*180))*exp(-6.54*t/seconds)
        for tm,level in [(.009,.56),(.015,-.43),(.026,.35),(.042,.26)]:
            ir[round((tm+rand(-.002,.002))*SR)] += level*np.sqrt((ir**2).sum())
        ir /= np.sqrt((ir**2).sum())
        wet = signal.oaconvolve(sig[:,ch]*.81+sig[:,1-ch]*.19,ir,mode='full')
        out = np.zeros_like(sig[:,ch])
        delay = int(predelay*SR)
        out[delay:] = wet[:len(out)-delay]
        output.append(out)
    return np.column_stack(output)
