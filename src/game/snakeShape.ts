import { position, SIZE } from './engine.ts'
import type { Game, Point } from './engine.ts'

type SpinePoint = Point & { depth: number }
export type SnakeSample = SpinePoint & { radius: number }

export const BODY_SAMPLES_PER_CELL = 5
const boundary = -0.5

function interpolate(a: SpinePoint, b: SpinePoint, t: number): SpinePoint {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, depth: a.depth + (b.depth - a.depth) * t }
}

export function snakeSections(game: Game, reduced: boolean): SnakeSample[][] {
  const sections: SpinePoint[][] = [[]]
  let section = sections[0]

  for (let index = 0; index < game.snake.length; index++) {
    const point = { ...position(game, index, reduced), depth: index }
    const before = section.at(-1)
    if (before && game.mode === 'Endless') {
      const shift = (distance: number) => Math.abs(distance) > SIZE / 2 ? -Math.sign(distance) * SIZE : 0
      const offsetX = shift(point.x - before.x)
      const offsetY = shift(point.y - before.y)
      if (offsetX || offsetY) {
        const outside = { ...point, x: point.x + offsetX, y: point.y + offsetY }
        const axis = offsetX ? 'x' : 'y'
        const edge = (offsetX || offsetY) > 0 ? boundary + SIZE : boundary
        const crossing = (edge - before[axis]) / (outside[axis] - before[axis])
        const end = interpolate(before, outside, Math.min(1, Math.max(0, crossing)))
        section.push(end)
        section = [{ ...end, x: end.x - offsetX, y: end.y - offsetY }]
        sections.push(section)
      }
    }
    section.push(point)
  }

  const tail = game.snake.length - 1
  const taperLength = Math.min(4.1, Math.max(1.55, tail * 0.65))
  const sample = (point: SpinePoint) => {
    const remaining = Math.max(0, tail - point.depth)
    const taper = Math.pow(Math.min(1, remaining / taperLength), 0.66)
    const neck = 0.83 + 0.17 * Math.min(1, point.depth)
    return { ...point, radius: 0.012 + 0.365 * taper * neck }
  }

  return sections.map(points => {
    if (points.length < 2) return points.map(sample)
    const rounded = [sample(points[0])]
    for (let index = 1; index < points.length - 1; index++) {
      const point = points[index]
      const start = interpolate(points[index - 1], point, 0.5)
      const end = interpolate(point, points[index + 1], 0.5)
      for (let step = 0; step < BODY_SAMPLES_PER_CELL; step++) {
        const t = step / BODY_SAMPLES_PER_CELL
        rounded.push(sample(interpolate(interpolate(start, point, t), interpolate(point, end, t), t)))
      }
    }
    rounded.push(sample(points[points.length - 1]))
    return rounded
  })
}
