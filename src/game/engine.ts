import { pickFruit } from './fruit.ts'
import type { Fruit } from './fruit.ts'

export const SIZE = 16
export const STEP = 1000 / 60
export const modes = ['Classic', 'Endless', 'Hardcore'] as const
export const difficulties = ['Easy', 'Normal', 'Hard'] as const
export type Mode = typeof modes[number]
export type Difficulty = typeof difficulties[number]
export type Point = { x: number; y: number }
export type Direction = 'up' | 'down' | 'left' | 'right'
export type Phase = 'menu' | 'countdown' | 'playing' | 'paused' | 'lost' | 'won'
export type Game = {
  mode: Mode
  difficulty: Difficulty
  phase: Phase
  snake: Point[]
  previous: Point[]
  obstacles: Point[]
  food: Point | null
  fruit: Fruit
  golden: { point: Point; expires: number } | null
  direction: Direction
  queue: Direction[]
  score: number
  normal: number
  bonus: number
  elapsed: number
  progress: number
  countdown: number
}
export type GameEvent = { type: 'food' | 'gold' | 'level' | 'collision' | 'victory' | 'start'; point?: Point }
export const directions: Record<Direction, Point> = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
}
const pacing = {
  Easy: [3.8, 0.37], Normal: [5.2, 0.52], Hard: [6.8, 0.68],
}
export const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y
export const level = (game: Game) => 1 + Math.floor(game.normal / 5)
export function speed(game: Game) {
  const [start, gain] = pacing[game.difficulty]
  const hardcore = game.mode === 'Hardcore'
  return Math.min(14, start + (hardcore ? 1.4 : 0) + (level(game) - 1) * (gain + (hardcore ? 0.2 : 0)))
}
function freeCell(blocked: Point[], random: () => number) {
  const occupied = new Set(blocked.map(({ x, y }) => y * SIZE + x))
  const free: Point[] = []
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (!occupied.has(y * SIZE + x)) free.push({ x, y })
    }
  }
  const selection = random() * free.length
  const index = Math.floor(selection)
  const point = free[index]
  // The fractional part can choose the skin without changing seeded board placement.
  return point ? { point, variety: selection - index } : null
}
export function createGame(mode: Mode, difficulty: Difficulty, phase: Phase = 'countdown', random = Math.random): Game {
  const preview = phase === 'menu'
  const snake = preview
    ? [[10, 7], [9, 7], [8, 7], [7, 7], [7, 8], [7, 9], [7, 10], [7, 11], [6, 11], [5, 11], [4, 11], [4, 10], [4, 9]].map(([x, y]) => ({ x, y }))
    : [6, 5, 4, 3].map(x => ({ x, y: 8 }))
  const obstacles = mode === 'Hardcore' && !preview
    ? [[4, 4], [5, 4], [11, 4], [11, 5], [5, 11], [5, 12], [11, 11], [12, 11]].map(([x, y]) => ({ x, y }))
    : []
  const spawn = preview ? null : freeCell([...snake, ...obstacles], random)
  return {
    mode, difficulty, phase, snake, previous: snake, obstacles, direction: 'right', queue: [],
    food: preview ? { x: 12, y: 6 } : spawn?.point ?? null,
    fruit: spawn ? pickFruit(spawn.variety) : 'apple',
    golden: null, score: 0, normal: 0, bonus: 0, elapsed: 0, progress: 0, countdown: 3000,
  }
}
export function steer(game: Game, next: Direction) {
  if ((game.phase !== 'playing' && game.phase !== 'countdown') || game.queue.length >= 2) return
  const current = directions[game.queue.at(-1) ?? game.direction]
  const input = directions[next]
  if (current.x * input.x + current.y * input.y === 0) game.queue.push(next)
}
export function move(game: Game, random = Math.random): GameEvent[] {
  game.direction = game.queue.shift() ?? game.direction
  const delta = directions[game.direction]
  const head = { x: game.snake[0].x + delta.x, y: game.snake[0].y + delta.y }
  if (game.mode === 'Endless') {
    head.x = (head.x + SIZE) % SIZE
    head.y = (head.y + SIZE) % SIZE
  }
  const food = !!game.food && same(head, game.food)
  const gold = !!game.golden && same(head, game.golden.point)
  const body = food ? game.snake : game.snake.slice(0, -1)
  if (head.x < 0 || head.y < 0 || head.x >= SIZE || head.y >= SIZE ||
    body.some(point => same(point, head)) || game.obstacles.some(point => same(point, head))) {
    game.phase = 'lost'
    return [{ type: 'collision', point: game.snake[0] }]
  }
  game.previous = game.snake
  game.snake = [head, ...body]
  if (gold) {
    game.bonus++
    game.score += 50
    game.golden = null
    return [{ type: 'gold', point: head }]
  }
  if (!food) return []
  game.score += 10
  game.normal++
  const events: GameEvent[] = [{ type: 'food', point: head }]
  if (game.normal % 5 === 0) events.push({ type: 'level' })
  const blocked = [...game.snake, ...game.obstacles]
  const spawn = freeCell(game.golden ? [...blocked, game.golden.point] : blocked, random)
  game.food = spawn?.point ?? null
  if (!game.food && game.golden) {
    game.food = game.golden.point
    game.golden = null
  }
  if (!game.food) {
    game.phase = 'won'
    events.push({ type: 'victory', point: head })
  } else {
    game.fruit = pickFruit(spawn?.variety ?? 0, game.fruit)
    if (game.normal % 4 === 0 && !game.golden) {
      const bonus = freeCell([...blocked, game.food], random)
      if (bonus) game.golden = { point: bonus.point, expires: game.elapsed + 7500 }
    }
  }
  return events
}
export function tick(game: Game, random = Math.random): GameEvent[] {
  if (game.phase === 'countdown') {
    game.countdown = Math.max(0, game.countdown - STEP)
    if (game.countdown < 0.001) {
      game.phase = 'playing'
      return [{ type: 'start' }]
    }
    return []
  }
  if (game.phase !== 'playing') return []
  game.elapsed += STEP
  if (game.golden && game.elapsed >= game.golden.expires) game.golden = null
  game.progress += STEP * speed(game) / 1000
  if (game.progress < 1) return []
  game.progress -= 1
  return move(game, random)
}
export function position(game: Game, index: number, reduced: boolean): Point {
  const current = game.snake[index]
  const previous = game.previous[index] ?? game.previous.at(-1) ?? current
  if (reduced || game.phase === 'lost' || game.phase === 'won' ||
    Math.abs(current.x - previous.x) > 1 || Math.abs(current.y - previous.y) > 1) return current
  const ratio = Math.max(0, Math.min(1, game.progress))
  return { x: previous.x + (current.x - previous.x) * ratio, y: previous.y + (current.y - previous.y) * ratio }
}

