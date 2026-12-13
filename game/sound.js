// In-browser music and drivetrain synthesis. All timing uses the audio clock.
const tau = Math.PI * 2
const clamp = n => Math.min(1, Math.max(0, +n || 0))
const pitch = n => 440 * 2 ** ((n - 69) / 12)
const ramp = (p, v, t, lag = .04) => p.setTargetAtTime(v, t, lag)

function gain(c, dest, value = 1) {
  const g = c.createGain()
  g.gain.value = value
  g.connect(dest)
  return g
}
function filter(c, dest, type, f, q = .707) {
  const g = c.createBiquadFilter()
  g.type = type
  g.frequency.value = f
  g.Q.value = q
  g.connect(dest)
  return g
}
function osc(c, dest, type, freq) {
  const o = c.createOscillator()
  if (typeof type === 'string') o.type = type
  else o.setPeriodicWave(type)
  o.frequency.value = freq
  o.connect(dest)
  return o
}
function sample(c, dest, buffer, ratio = 1, loop = false) {
  const s = c.createBufferSource()
  s.buffer = buffer
  s.loop = loop
  s.playbackRate.value = ratio
  s.connect(dest)
  return s
}

// Short, reusable instrument samples. The score is sequenced rather than rendered
// into a full-length buffer, so the memory footprint stays constant on mobile.
function instruments(c) {
  let seed = 1831
  const random = () => ((seed = Math.imul(seed, 16807) >>> 0) / 2147483648 - 1)
  function bake(length, fn, channels = 1, rate = 32000) {
    const b = c.createBuffer(channels, Math.ceil(length * rate), rate)
    for (let ch = 0; ch < channels; ch++) {
      const d = b.getChannelData(ch)
      for (let i = 0; i < d.length; i++) d[i] = fn(i / rate, ch, i)
    }
    return b
  }
  const { exp, min, tanh } = Math
  const table = Float32Array.from({ length: 32768 }, (_, i) => Math.sin(i * tau / 32768))
  const sin = p => table[(p * (32768 / tau) + .5) & 32767]
  const kick = bake(.54, t => {
    const p = tau * (45.8 * t + 1.46 * (1 - exp(-t * 33)) + .68 * (1 - exp(-t * 250)))
    return tanh(1.9 * (sin(p) + .19 * sin(2 * p)) * exp(-t * 12) +
      .18 * random() * exp(-t * 550)) * min(1, t * 1400)
  })
  let low = 0, high = 0, old = 0
  const clap = bake(.52, t => {
    const n = random()
    low += .18 * (n - low)
    high += .75 * (n - high)
    const snap = t < .039 ? exp(-(t % .013) * 270) : exp(-18 * (t - .039))
    return .32 * sin(tau * (180 * t + .49 * (1 - exp(-t * 81)))) * exp(-t * 32) +
      (high - low) * (1.23 * snap + .18 * exp(-t * 11))
  }, 2)
  const hat = bake(.32, t => {
    const n = random()
    const v = (n - old) * exp(-29 * t)
    old = n
    return v * .58
  })
  const bass = bake(1.2, t => {
    const p = tau * (55 * t + .034 * (1 - exp(-t * 144)))
    const thumb = exp(-19 * t)
    return tanh(1.15 * sin(p) + .47 * sin(p * 2) + (.18 + thumb * .25) * sin(p * 3) +
      thumb * (.20 * sin(p * 5) + .13 * sin(p * 8) + .11 * sin(p * 13))) *
      min(1, t * 126) * exp(-1.6 * t)
  }, 1, 16000)
  const pad = bake(4.3, (t, ch) => {
    const sign = ch ? -1 : 1
    const p = tau * 261.626 * t
    const q = p * (1 + sign * .0031) + .32 * sin(tau * t * .44 + ch * 3.4)
    const v = sin(p) + .68 * sin(q) + .38 * sin(2 * q) + .22 * sin(3 * p) +
      .16 * sin(4 * q) + .09 * sin(5 * p) + .07 * sin(6 * q)
    return .34 * v * (1 - exp(-t * 16)) * exp(-t * .46) * min(1, (4.3 - t) * 2)
  }, 2, 16000)
  const keys = bake(2.45, (t, ch) => {
    const p = tau * (523.25 + (ch ? .85 : -.85)) * t + .017 * sin(tau * t * 5)
    const body = sin(p + 1.1 * sin(2.002 * p) * exp(-t * 19)) +
      .22 * sin(2 * p) + .16 * sin(3 * p) * exp(-t * 9)
    return .69 * body * min(1, t * 202) * exp(-4.1 * t)
  }, 2, 16000)
  const air = bake(2.71, () => random())
  return { kick, clap, hat, bass, pad, keys, air }
}

// 124 BPM, F# minor. Drums, bass variations, two interlocking upper voices.
const stepTime = 60 / 124 / 4
const chords = [
  [30, 57, 61, 64, 68], [30, 57, 61, 64, 73],
  [26, 54, 57, 61, 64], [26, 57, 61, 64, 69],
  [33, 56, 59, 61, 64], [33, 56, 61, 64, 69],
  [28, 56, 59, 64, 66], [28, 54, 59, 64, 68],
]
const theme = [
  [73, 0, 0, 76, 0, 0, 80, 0, 0, 0, 78, 0, 76, 0, 73, 0],
  [0, 0, 69, 0, 0, 0, 73, 0, 0, 0, 0, 0, 0, 68, 69, 0],
  [73, 0, 0, 76, 0, 0, 81, 0, 0, 0, 80, 0, 76, 0, 73, 0],
  [0, 0, 71, 0, 0, 0, 68, 0, 0, 0, 0, 0, 0, 71, 73, 0],
]
class Score {
  constructor(c, out, kit) {
    this.c = c
    this.out = out
    this.kit = kit
    // Repeats on the dotted eighth, band-limited as they recede.
    this.lead = gain(c, out)
    const delay = c.createDelay()
    delay.delayTime.value = stepTime * 3
    this.lead.connect(delay)
    const echo = filter(c, gain(c, out, .32), 'lowpass', 2700)
    delay.connect(echo)
    echo.connect(gain(c, delay, .34))
    this.next = c.currentTime + .032
    this.index = 0
    this.tick()
    this.timer = setInterval(() => this.tick(), 95)
  }
  play(name, t, level, rate = 1, length) {
    const c = this.c, k = this.kit[name]
    const volume = gain(c, name === 'keys' ? this.lead : this.out, level)
    const voice = sample(c, volume, k, rate)
    voice.start(t)
    if (length) {
      volume.gain.setValueAtTime(level, t + length)
      const end = t + length + (name === 'pad' ? .25 : .048)
      volume.gain.linearRampToValueAtTime(0, end)
      voice.stop(end)
    }
  }
  tick() {
    const now = this.c.currentTime
    if (this.next < now) {
      const skip = Math.ceil((now - this.next) / stepTime)
      this.next += skip * stepTime
      this.index += skip
    }
    while (this.next < now + .55) {
      this.beat(this.index++, this.next)
      this.next += stepTime
    }
  }
  beat(i, time) {
    const bar = (i >> 4) % 32, k = i % 16, chord = chords[bar % 8]
    const t = time + (k % 2 ? .009 : 0)
    const air = bar === 15 || (bar >= 24 && bar < 28) || (bar === 31 && k >= 12)
    const full = (bar >= 8 && bar < 24) || bar >= 28
    if (!k) {
      for (let j = 1; j <= 4; j++) {
        this.play('pad', t + j * .009, air ? .126 : .092, pitch(chord[j]) / 261.626, 15 * stepTime)
      }
    }
    if (!air) {
      if (!(k % 4)) this.play('kick', t, .59)
      if (k % 8 === 4) this.play('clap', t + .007, .38)
      if (k % 4 === 2) this.play('hat', t, .18, .8 + .08 * (k % 8 === 2))
      if (full && k % 2 && k !== 5) this.play('hat', t, k % 4 === 1 ? .062 : .092, 1.19 + .13 * (k % 3), .014)
      if (bar % 4 === 3 && k === 15) this.play('clap', t, .15, 1.08)
      const b = full && (bar % 2) ? [1, 3, 6, 9, 11, 14] : [2, 5, 7, 10, 13]
      if (b.includes(k)) {
        const oct = k === 7 || k === 11
        const note = chord[0] + (oct ? 12 : (bar % 4 === 3 && k >= 13 ? 7 : 0))
        this.play('bass', t, oct ? .21 : .37, pitch(note) / 55, (oct ? .63 : 1.66) * stepTime)
      }
    }
    if (k % 4 === 2 || (full && k % 8 === 0)) {
      const degree = [1, 2, 4, 3, 1, 4, 3, 2][((k >> 1) + bar * 2) & 7]
      const note = chord[degree] + (bar >= 16 && bar < 24 ? 12 : 0)
      this.play('keys', t, full ? .086 : .118, pitch(note) / 523.25)
    }
    if (bar > 1 && (bar < 16 || bar >= 24)) {
      const note = theme[bar % 4][k]
      if (note && (full || bar % 2 === 0 || k < 8)) {
        this.play('keys', t + .012, k ? .167 : .198, pitch(note) / 523.25)
      }
    }
  }
}

export class AudioRig {
  constructor() {
    this.fx = .82
    this.music = .55
    this.paused = false
    this.running = false
    this.boost = false
    this.throttle = 0
    this.lastPop = -1
    this.cutUntil = 0
  }
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    if (!this.c) {
      try { this.c = new AC({ latencyHint: 'interactive' }) } catch { return }
      const c = this.c, master = c.createDynamicsCompressor()
      master.threshold.value = -12
      master.knee.value = 10
      master.ratio.value = 5
      master.attack.value = .003
      master.release.value = .15
      master.connect(gain(c, c.destination, .76))
      const bus = filter(c, master, 'highpass', 30)
      this.effects = gain(c, bus, this.fx)
      this.radio = gain(c, bus, 0)
      this.drive = gain(c, this.effects, 0)
      // Filtered, asymmetric early reflections on the engine and tyres only.
      this.walls = gain(c, this.effects, 0)
      for (const side of [-1, 1]) {
        const delay = c.createDelay(.25), pan = c.createStereoPanner()
        delay.delayTime.value = side < 0 ? .061 : .089
        pan.pan.value = side * .68
        pan.connect(this.walls)
        this.drive.connect(delay)
        const damp = filter(c, pan, 'lowpass', 2360)
        delay.connect(damp)
        damp.connect(gain(c, delay, .41))
      }
      this.kit = instruments(c)
      this.motor()
      this.score = new Score(c, this.radio, this.kit)
      this.mix()
    }
    if (this.c.state !== 'running') return this.c.resume().catch(() => {})
  }
  setVolume(fx, music) {
    this.fx = clamp(fx)
    this.music = clamp(music)
    this.mix()
  }
  pause(flag) {
    this.paused = !!flag
    this.mix()
  }
  menu() {
    this.running = this.boost = this.paused = false
    this.throttle = 0
    this.mix()
  }
  mix() {
    if (!this.c) return
    const t = this.c.currentTime
    ramp(this.effects.gain, this.fx, t)
    if (!this.running || this.paused) ramp(this.walls.gain, 0, t, .045)
    ramp(this.drive.gain, this.running && !this.paused ? 1 : 0, t, .055)
    ramp(this.radio.gain, this.music * (this.paused ? .29 : this.running ? .64 : .94), t, .095)
  }
  motor() {
    const c = this.c
    // One full waveform spans two crank revolutions. Six firing pulses dominate,
    // with uneven bank pressure, intake harmonics and small stochastic pitch drift.
    const a = new Float32Array(49), b = new Float32Array(49)
    for (let i = 1; i < a.length; i++) {
      const weight = [1, .10, .18, .37, .15, .08][i % 6] * Math.exp(-i / 14)
      a[i] = weight * Math.cos(i * i * .034)
      b[i] = weight * Math.sin(i * i * .034)
    }
    const exhaust = gain(c, this.drive, 0)
    const body = filter(c, exhaust, 'lowpass', 460)
    const sat = c.createWaveShaper()
    sat.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i - 256) / 109))
    sat.connect(body)
    const crank = osc(c, sat, c.createPeriodicWave(a, b), 8)
    crank.start()
    const wobble = osc(c, gain(c, crank.detune, 6), 'sine', 4.7)
    wobble.start()
    const noise = sample(c, filter(c, gain(c, crank.detune, 180), 'lowpass', 30), this.kit.air, 1, true)
    noise.start()
    const layer = (frequency, q, ratio) => {
      const volume = gain(c, this.drive, 0)
      const band = filter(c, volume, 'bandpass', frequency, q)
      const voice = sample(c, band, this.kit.air, ratio, true)
      voice.start()
      return { level: volume.gain, freq: band.frequency, rate: voice.playbackRate }
    }
    this.m = {
      exhaust: exhaust.gain, tone: body.frequency, rpm: crank.frequency,
      intake: layer(510, 1.16, .88), road: layer(128, .69, .62),
      wind: layer(680, .61, .74), turbo: layer(2030, 5, 1.27),
      boost: layer(820, .82, 1.06), rubber: layer(1040, 19, 1.1),
      scrub: layer(520, 2.2, .94),
    }
    const flutter = osc(c, gain(c, this.m.rubber.freq, 45), 'sine', 13)
    flutter.start()
  }
  update(dt, speed, rpm, throttle, drift, nitro, tunnel=0) {
    if (!this.c || this.paused) return
    if (!this.running) {
      this.running = true
      this.mix()
    }
    const c = this.c, t = c.currentTime, m = this.m
    // The tachometer reads .13 at idle. Map that value to a 900 RPM crank.
    const v = clamp(Math.abs(speed) / 91), r = clamp((rpm - .13) / .87)
    const gas = clamp(throttle), skid = clamp(drift)
    ramp(this.walls.gain, .265 * tunnel, t, .095)
    if (this.boost !== !!nitro) {
      this.boost = !!nitro
      if (nitro) {
        this.noise(this.drive, t, .72, 380, 2600, .8, .67, .115)
        this.note(this.drive, t, .46, 110, 43, .21, 'sine')
      } else this.noise(this.drive, t, .48, 3900, 640, 1.1, .32, .04)
    }
    if (this.throttle >= .45 && gas < .45 && r > .42 && t - this.lastPop > .42) {
      this.lastPop = t
      this.noise(this.drive, t, .29, 3200, 900, 3, .24)
      this.pop(t + .055)
      if (r > .75) this.pop(t + .144)
    }
    this.throttle = gas
    ramp(m.rpm, 7.5 + 62 * r, t, .041)
    ramp(m.tone, 340 + 990 * r + gas * (590 + 660 * r), t)
    if (t >= this.cutUntil) ramp(m.exhaust, .134 + .078 * r + .172 * gas + .041 * +this.boost, t)
    ramp(m.intake.level, .065 + gas * (.37 + .16 * r), t)
    ramp(m.intake.freq, 310 + r * 705, t)
    ramp(m.road.level, .95 * Math.sqrt(v), t)
    ramp(m.road.freq, 95 + 182 * v, t)
    ramp(m.wind.level, .57 * v * v * (1 - tunnel * .58), t)
    ramp(m.wind.freq, 350 + 760 * v, t)
    ramp(m.turbo.level, (.23 + .12 * +this.boost) * gas * r * r, t, .13)
    ramp(m.turbo.freq, 1150 + 2350 * r, t, .13)
    ramp(m.boost.level, this.boost ? .57 : 0, t, .12)
    ramp(m.boost.freq, 520 + 520 * v, t)
    ramp(m.rubber.level, skid * 1.41, t)
    ramp(m.rubber.freq, 780 + 310 * v + 290 * skid, t)
    ramp(m.scrub.level, skid * .74, t)
  }
  // Exponential releases give pitch sweeps and short transients click-free tails.
  envelope(out, t, dur, volume, attack) {
    const g = gain(this.c, out, 0)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(volume, t + attack)
    g.gain.exponentialRampToValueAtTime(.0001, t + dur)
    return g
  }
  note(out, t, dur, start, end, vol, type = 'triangle', attack = .005) {
    const voice = osc(this.c, this.envelope(out, t, dur, vol, attack), type, start)
    voice.frequency.setValueAtTime(start, t)
    voice.frequency.exponentialRampToValueAtTime(end, t + dur * .83)
    voice.start(t)
    voice.stop(t + dur)
  }
  noise(out, t, dur, start, end, q, vol, attack = .007) {
    const band = filter(this.c, this.envelope(out, t, dur, vol, attack), 'bandpass', start, q)
    band.frequency.setValueAtTime(start, t)
    band.frequency.exponentialRampToValueAtTime(end, t + dur * .75)
    const src = sample(this.c, band, this.kit.air)
    src.start(t, Math.random() * 1.45, dur)
  }
  pop(t) {
    this.note(this.drive, t, .135, 141, 40, .29)
    this.noise(this.drive, t, .158, 1040, 215, .65, .47)
  }
  event(name, contact) {
    if (!this.c) return
    const c = this.c, t = c.currentTime, out = this.effects, car = this.drive
    switch (name) {
      case 'click':
        this.note(out, t, .084, 1250, 890, .13)
        this.noise(out, t, .045, 5600, 2400, .8, .14)
        break
      case 'count':
        this.note(out, t, .34, 740, 740, .35)
        this.note(out, t, .16, 1480, 1480, .13, 'sine')
        break
      case 'go':
        this.note(out, t, .68, 1480, 1480, .32)
        this.note(out, t, .74, 1110, 1110, .2, 'sine')
        this.noise(out, t, .73, 480, 4900, 1, .45, .081)
        break
      case 'impact': {
        const {part, intensity=1} = contact || {}
        const side = part==='left' ? -1 : part==='right' ? 1 : 0
        const pan = c.createStereoPanner()
        pan.pan.value = side * .72
        pan.connect(car)
        const scale = .32+.68*intensity
        this.note(pan, t, .49, 137, 27, (side?.53:.83)*scale)
        this.noise(pan, t, .55, 1440, 120, .42, 1.35*scale)
        this.noise(pan, t + .018, .38, 5800, 1040, 1.7, .79*scale)
        if(side){
          this.noise(pan, t+.026, .59, 2800, 690, 6.2, .61*scale)
          this.noise(pan, t+.039, .41, 5140, 1820, 11, .44*scale)
        }else this.noise(pan, t + .121, .28, 790, 180, 1, .6*scale)
        break
      }
      case 'shift':
        this.cutUntil = t + .052
        ramp(this.m.exhaust, .04, t, .004)
        this.noise(car, t, .215, 392, 182, .6, .68)
        this.noise(car, t + .018, .24, 2400, 1210, 2.4, .25)
        if (this.throttle > .72) this.pop(t + .031)
        break
      case 'pass': {
        const p = c.createStereoPanner()
        p.connect(car)
        p.pan.value = Math.random() > .5 ? .75 : -.75
        this.noise(p, t, .68, 1720, 264, .69, .72, .112)
        this.note(p, t, .55, 297, 101, .165, 'triangle', .106)
        break
      }
      case 'failed': 
        this.note(out,t,.64,260,90,.25,'triangle')
        this.note(out,t+.27,.52,196,80,.2,'sine')
        break
      case 'checkpoint':
      case 'finish': {
        const final = name === 'finish'
        const phrase = final ? [66, 69, 73, 76, 78, 81, 85] : [81, 85]
        phrase.forEach((n, i) => {
          const f = pitch(n), when = t + i * (final ? .099 : .085)
          this.note(out, when, final ? 1.54 : .58, f, f, .195)
          this.note(out, when + .025, .88, f * 1.004, f * 1.004, .09, 'sine')
        })
        if (final) this.noise(out, t, 1.14, 1370, 5000, .75, .42, .261)
        break
      }
    }
  }
  dispose() {
    if (!this.c) return
    clearInterval(this.score.timer)
    this.c.close().catch(() => {})
    this.c = this.m = this.kit = this.score = null
  }
}
