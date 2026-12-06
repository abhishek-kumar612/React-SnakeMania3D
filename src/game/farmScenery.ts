import { SIZE } from './engine.ts'
import type { Point } from './engine.ts'

export type FarmFlower = Point & { height: number; color: string }
export const farmCenter = (SIZE - 1) / 2
export const farmFrame = 8.68
export const frameWidth = 0.32
export const grassColors = ['#607341', '#687b43', '#7c884d', '#526237', '#8a9256']

export function farmNoise(value: number) {
  const n = Math.sin(value * 127.1 + 19.7) * 43_758.5453
  return n - Math.floor(n)
}

export function createFarmFlower(random = Math.random): FarmFlower {
  const side = Math.floor(random() * 4)
  const along = 1 + random() * (SIZE - 3)
  const edge = farmCenter + (side % 2 ? 8.32 : -8.32)
  const color = ['#fff2d2', '#f6d1c6', '#efe7c9'][Math.floor(random() * 3)]
  return side < 2
    ? { x: edge, y: along, height: 0.69, color }
    : { x: along, y: edge, height: 0.69, color }
}

export const farmGrass = [
  ...Array.from({ length: 204 }, (_, i) => {
    const flank = i % 4
    const along = -0.75 + farmNoise(i * 3 + 4) * (SIZE + 0.45)
    const edge = farmCenter + (flank % 2 ? 1 : -1) * (8.04 + farmNoise(i * 6 + 3) * 0.42)
    const height = 0.17 + farmNoise(i * 9 + 2) * 0.29
    return { x: flank < 2 ? edge : along, y: flank < 2 ? along : edge, height }
  }),
  ...Array.from({ length: 103 }, (_, i) => {
    const x = Math.floor(farmNoise(i * 5 + 703) * SIZE) + 0.40
    const y = Math.floor(farmNoise(i * 7 + 704) * SIZE) + 0.40
    return { x, y, height: 0.075 + farmNoise(i * 4 + 709) * 0.12 }
  }),
]
