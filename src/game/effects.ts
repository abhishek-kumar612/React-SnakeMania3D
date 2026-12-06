import type { Point } from './engine.ts'

export type Burst = { point: Point; type: 'food' | 'gold' | 'collision' | 'victory'; time: number }
export const burstColor = { food: '#ff727d', gold: '#ffd36c', collision: '#ff5368', victory: '#7affb2' }
