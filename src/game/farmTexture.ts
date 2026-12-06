import * as T from 'three'
import { farmNoise } from './farmScenery.ts'

export function createFarmTexture(kind: 'soil' | 'grass' | 'wood', anisotropy: number) {
  const canvas = document.createElement('canvas')
  canvas.width = kind === 'wood' ? 512 : 256
  canvas.height = kind === 'wood' ? 128 : 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const { width, height } = canvas
  const shade = ctx.createLinearGradient(0, 0, width, height)
  if (kind !== 'wood') {
    const grass = kind === 'grass'
    shade.addColorStop(0, grass ? '#6f7748' : '#806247')
    shade.addColorStop(0.48, grass ? '#56623d' : '#705238')
    shade.addColorStop(1, grass ? '#3b482f' : '#57412e')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, width, height)
    for (let i = 0; i < 3900; i++) {
      const x = farmNoise(i * 7 + 1) * width
      const y = farmNoise(i * 7 + 2) * height
      const radius = 0.25 + farmNoise(i * 7 + 3) * 2.2
      ctx.fillStyle = (grass
        ? ['#323d2353', '#a4a56a5c', '#8190536c', '#40472e4d', '#aaa76745']
        : ['#33261d53', '#9a80605c', '#ac8e6c4c', '#4430214d', '#72654345'])[i % 5]
      ctx.beginPath()
      ctx.ellipse(x, y, radius * 1.3, radius * 0.65, farmNoise(i * 7 + 4) * Math.PI, 0, Math.PI * 2)
      ctx.fill()
    }
    for (let i = 0; i < 17; i++) {
      const x = farmNoise(i * 11 + 15) * width
      const y = farmNoise(i * 11 + 16) * height
      ctx.fillStyle = grass ? '#b2b98362' : '#c5a98962'
      ctx.fillRect(x, y, 2 + farmNoise(i * 11 + 17) * 4, 1.4)
    }
  } else {
    shade.addColorStop(0, '#906b49')
    shade.addColorStop(0.5, '#765238')
    shade.addColorStop(1, '#a37c52')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, width, height)
    for (let y = 0; y < height; y++) {
      const phase = farmNoise(y * 19 + 21) * 9
      ctx.strokeStyle = y % 4 === 0 ? '#4b32264d' : '#dab68b27'
      ctx.lineWidth = y % 7 === 0 ? 1.7 : 0.65
      ctx.beginPath()
      for (let x = 0; x <= width; x += 8) {
        const bend = Math.sin(x * 0.021 + phase) * 1.9 + Math.sin(x * 0.044 + y * 0.10) * 0.9
        if (x === 0) ctx.moveTo(x, y + bend)
        else ctx.lineTo(x, y + bend)
      }
      ctx.stroke()
    }
    for (const [x, y] of [[117, 44], [372, 83]]) {
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = '#3d2c223e'
        ctx.beginPath()
        ctx.ellipse(x, y, 4 + i * 6, 2 + i * 1.9, 0.10, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = Math.max(1, Math.min(anisotropy, 8))
  return texture
}
