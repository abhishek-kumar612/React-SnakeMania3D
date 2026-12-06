import type { Settings } from './profile.ts'

const patterns = {
  click: [380], start: [330, 440, 660], food: [600, 880], gold: [440, 660, 880, 1320],
  level: [392, 523, 659, 784], pause: [440, 290], resume: [290, 440],
  collision: [140, 65], end: [230, 175, 116], victory: [523, 659, 784, 1046],
}
export class ArcadeAudio {
  private context?: AudioContext
  private timer?: number
  private music?: GainNode
  private effects?: GainNode
  private note = 0
  private settings?: Settings

  unlock(settings: Settings) {
    if (!this.context) {
      try {
        const context = new AudioContext()
        this.context = context
        this.music = context.createGain()
        this.effects = context.createGain()
        this.music.connect(context.destination)
        this.effects.connect(context.destination)
      } catch {
        return
      }
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined)
    this.update(settings)
  }
  update(settings: Settings) {
    this.settings = settings
    if (!this.context || !this.music || !this.effects) return
    this.effects.gain.setTargetAtTime(settings.sound ? settings.soundVolume / 100 : 0, this.context.currentTime, 0.02)
    this.music.gain.setTargetAtTime(settings.music && !document.hidden ? settings.musicVolume / 100 : 0, this.context.currentTime, 0.04)
    if (settings.music && !document.hidden && !this.timer) {
      const melody = [110, 165, 220, 261.63, 130.81, 196, 246.94, 164.81]
      this.timer = window.setInterval(() => {
        if (this.music) this.tone(this.music, melody[this.note++ % melody.length], 0, 0.9, 'sine', 0.18)
      }, 480)
    } else if ((!settings.music || document.hidden) && this.timer) {
      clearInterval(this.timer)
      this.timer = undefined
    }
  }
  play(name: keyof typeof patterns, delay = 0) {
    if (!this.effects || !this.settings?.sound) return
    const bus = this.effects
    patterns[name].forEach((frequency, index) => {
      this.tone(bus, frequency, delay + index * 0.075, 0.17, name === 'collision' ? 'triangle' : 'sine', 0.24)
    })
  }
  private tone(bus: GainNode, frequency: number, delay: number, duration: number, type: OscillatorType, volume: number) {
    const context = this.context
    if (!context || context.state !== 'running') return
    const time = context.currentTime + delay
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = type
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.001, time)
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration)
    oscillator.connect(gain).connect(bus)
    oscillator.start(time)
    oscillator.stop(time + duration)
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
  }
  dispose() {
    clearInterval(this.timer)
    this.timer = undefined
    void this.context?.close().catch(() => undefined)
    this.context = undefined
  }
}
