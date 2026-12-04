import type { PlaylistItem } from '../data/coupleConfig'

/** 一条音符：[起始拍, MIDI 音高, 时值（拍）, 力度 0~1] */
type NoteEvent = [number, number, number, number]
type Melody = { bpm: number; beats: number; events: NoteEvent[] }

/** 用「和弦分解 + 高音旋律」写成的两支原创八音盒小曲 */
const MELODIES: Record<'winter' | 'lullaby', Melody> = {
  winter: {
    bpm: 84,
    beats: 24,
    events: [
      // C
      [0, 60, 1, 0.5], [1, 64, 1, 0.4], [2, 67, 1, 0.4], [0, 76, 1.5, 0.9], [1.5, 79, 0.5, 0.8], [2, 76, 1, 0.8],
      // Am
      [3, 57, 1, 0.5], [4, 60, 1, 0.4], [5, 64, 1, 0.4], [3, 81, 2, 0.9], [5, 79, 1, 0.8],
      // F
      [6, 53, 1, 0.5], [7, 57, 1, 0.4], [8, 60, 1, 0.4], [6, 77, 1, 0.9], [7, 81, 1, 0.8], [8, 84, 1, 0.85],
      // G
      [9, 55, 1, 0.5], [10, 59, 1, 0.4], [11, 62, 1, 0.4], [9, 83, 2, 0.9], [11, 79, 1, 0.8],
      // C
      [12, 60, 1, 0.5], [13, 64, 1, 0.4], [14, 67, 1, 0.4], [12, 76, 1, 0.9], [13, 79, 1, 0.85], [14, 84, 1, 0.9],
      // Am
      [15, 57, 1, 0.5], [16, 60, 1, 0.4], [17, 64, 1, 0.4], [15, 81, 1.5, 0.9], [16.5, 79, 0.5, 0.8], [17, 76, 1, 0.8],
      // F
      [18, 53, 1, 0.5], [19, 57, 1, 0.4], [20, 60, 1, 0.4], [18, 77, 1, 0.9], [19, 76, 1, 0.8], [20, 74, 1, 0.8],
      // G → C
      [21, 55, 1, 0.5], [22, 59, 1, 0.4], [23, 62, 1, 0.4], [21, 74, 1, 0.85], [22, 71, 1, 0.8], [23, 72, 1, 0.85],
    ],
  },
  lullaby: {
    bpm: 66,
    beats: 32,
    events: [
      // F
      [0, 53, 1, 0.5], [1, 60, 1, 0.35], [2, 65, 1, 0.35], [3, 69, 1, 0.35], [0, 81, 2, 0.9], [2, 84, 2, 0.85],
      // Dm
      [4, 50, 1, 0.5], [5, 57, 1, 0.35], [6, 62, 1, 0.35], [7, 65, 1, 0.35], [4, 81, 2, 0.85], [6, 77, 2, 0.8],
      // Bb
      [8, 46, 1, 0.5], [9, 53, 1, 0.35], [10, 58, 1, 0.35], [11, 62, 1, 0.35], [8, 74, 1, 0.85], [9, 77, 1, 0.8], [10, 82, 2, 0.85],
      // C
      [12, 48, 1, 0.5], [13, 55, 1, 0.35], [14, 60, 1, 0.35], [15, 64, 1, 0.35], [12, 79, 3, 0.9], [15, 76, 1, 0.75],
      // F
      [16, 53, 1, 0.5], [17, 60, 1, 0.35], [18, 65, 1, 0.35], [19, 69, 1, 0.35], [16, 81, 2, 0.9], [18, 84, 1, 0.85], [19, 86, 1, 0.8],
      // Dm
      [20, 50, 1, 0.5], [21, 57, 1, 0.35], [22, 62, 1, 0.35], [23, 65, 1, 0.35], [20, 84, 2, 0.85], [22, 81, 2, 0.8],
      // Bb
      [24, 46, 1, 0.5], [25, 53, 1, 0.35], [26, 58, 1, 0.35], [27, 62, 1, 0.35], [24, 82, 1, 0.85], [25, 81, 1, 0.8], [26, 79, 1, 0.8], [27, 77, 1, 0.75],
      // C
      [28, 48, 1, 0.5], [29, 55, 1, 0.35], [30, 60, 1, 0.35], [31, 64, 1, 0.35], [28, 76, 2, 0.85], [30, 72, 2, 0.8],
    ],
  },
}

const STEP_BEATS = 0.5
const LOOKAHEAD = 0.3

class MusicEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private timer: number | null = null
  private audio: HTMLAudioElement | null = null
  private melody: Melody | null = null
  private nextTime = 0
  private beatPos = 0
  private pointer = 0

  private ensureContext() {
    if (this.ctx) return
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)

    // 简单的延迟回声，模拟八音盒的余韵
    const delay = ctx.createDelay(1)
    delay.delayTime.value = 0.3
    const feedback = ctx.createGain()
    feedback.gain.value = 0.34
    const damp = ctx.createBiquadFilter()
    damp.type = 'lowpass'
    damp.frequency.value = 2400
    const wet = ctx.createGain()
    wet.gain.value = 0.32
    master.connect(delay)
    delay.connect(damp)
    damp.connect(feedback)
    feedback.connect(delay)
    damp.connect(wet)
    wet.connect(ctx.destination)

    this.ctx = ctx
    this.master = master
  }

  private scheduleNote(time: number, midi: number, beats: number, velocity: number) {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    const freq = 440 * 2 ** ((midi - 69) / 12)
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = freq
    const shimmer = ctx.createOscillator()
    shimmer.type = 'triangle'
    shimmer.frequency.value = freq * 2
    const shimmerGain = ctx.createGain()
    shimmerGain.gain.value = 0.16
    const gain = ctx.createGain()
    const tail = Math.max(1.3, beats * 1.7)
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.linearRampToValueAtTime(velocity * 0.22, time + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0006, time + tail)
    osc.connect(gain)
    shimmer.connect(shimmerGain)
    shimmerGain.connect(gain)
    gain.connect(master)
    osc.start(time)
    shimmer.start(time)
    osc.stop(time + tail + 0.05)
    shimmer.stop(time + tail + 0.05)
  }

  private tick = () => {
    const ctx = this.ctx
    const melody = this.melody
    if (!ctx || !melody || !this.master) return
    const secPerBeat = 60 / melody.bpm
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      const windowEnd = this.beatPos + STEP_BEATS
      while (this.pointer < melody.events.length && melody.events[this.pointer][0] < windowEnd) {
        const [startBeat, midi, beats, velocity] = melody.events[this.pointer]
        const offset = (startBeat - this.beatPos) * secPerBeat
        this.scheduleNote(this.nextTime + Math.max(0, offset), midi, beats, velocity)
        this.pointer++
      }
      this.nextTime += STEP_BEATS * secPerBeat
      this.beatPos = windowEnd
      if (this.beatPos >= melody.beats) {
        this.beatPos -= melody.beats
        this.pointer = 0
      }
    }
  }

  /** 播放歌单中的一首；自定义音频文件加载失败时自动回退到内置八音盒 */
  play(item: PlaylistItem) {
    this.stop()
    if (item.type === 'file') {
      const audio = new Audio(item.src)
      audio.loop = true
      audio.volume = 0.6
      audio.addEventListener('error', () => {
        if (this.audio === audio) {
          this.stop()
          this.playMusicBox('winter')
        }
      })
      this.audio = audio
      void audio.play().catch(() => {
        this.audio = null
        this.playMusicBox('winter')
      })
      return
    }
    this.playMusicBox(item.melody)
  }

  private playMusicBox(name: 'winter' | 'lullaby') {
    this.ensureContext()
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    void ctx.resume()
    this.melody = MELODIES[name]
    this.beatPos = 0
    this.pointer = 0
    this.nextTime = ctx.currentTime + 0.12
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setValueAtTime(0.0001, ctx.currentTime)
    master.gain.linearRampToValueAtTime(0.85, ctx.currentTime + 1.2)
    this.timer = window.setInterval(this.tick, 90)
    this.tick()
  }

  stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer)
      this.timer = null
    }
    this.melody = null
    if (this.audio) {
      this.audio.pause()
      this.audio.src = ''
      this.audio = null
    }
    const ctx = this.ctx
    const master = this.master
    if (ctx && master) {
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime)
      master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.35)
    }
  }
}

export const musicEngine = new MusicEngine()
