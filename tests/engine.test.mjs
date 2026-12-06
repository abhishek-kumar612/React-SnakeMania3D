import assert from 'node:assert/strict'
import test from 'node:test'
import { createGame, level, move, position, same, SIZE, speed, STEP, steer, tick } from '../src/game/engine.ts'
import { boardKey, decode, eligible, fresh, record } from '../src/game/profile.ts'
import { snakeSections } from '../src/game/snakeShape.ts'
import { fruits } from '../src/game/fruit.ts'
import { createFarmFlower, farmCenter, farmFrame, frameWidth } from '../src/game/farmScenery.ts'

const classic = () => createGame('Classic', 'Normal', 'playing', () => 0)
const deterministic = () => 0
const time = new Date('2026-12-06T00:00:00Z')

test('the decorative flower can appear on every side and always stays outside the grid', () => {
  const seen = new Set()
  for (const side of [0.03, 0.28, 0.53, 0.78]) {
    const values = [side, 0.6, 0.38]
    const flower = createFarmFlower(() => values.shift())
    const x = Math.abs(flower.x - farmCenter)
    const y = Math.abs(flower.y - farmCenter)
    assert(Math.max(x, y) > SIZE / 2)
    assert(Math.max(x, y) < farmFrame - frameWidth / 2)
    seen.add(`${flower.x},${flower.y}`)
  }
  assert.equal(seen.size, 4)
})

test('the visual snake rounds corners and tapers into a single tail', () => {
  const game = createGame('Classic', 'Normal', 'menu')
  const [body] = snakeSections(game, true)
  assert(body.length > game.snake.length)
  assert.deepEqual({ x: body[0].x, y: body[0].y }, game.snake[0])
  assert(body.some(point => point.x > 7 && point.x < 7.5 && point.y > 7 && point.y < 7.5))
  assert(body.at(-1).radius < body.at(-2).radius)
  assert(body.at(-1).radius < 0.02)
})

test('the visual snake ends at each arena boundary when it wraps', () => {
  const game = createGame('Endless', 'Normal', 'playing', deterministic)
  game.snake = [0, SIZE - 1, SIZE - 2, SIZE - 3].map(x => ({ x, y: 8 }))
  game.previous = game.snake
  const sections = snakeSections(game, false)
  assert.equal(sections.length, 2)
  assert.equal(sections[0].at(-1).x, -0.5)
  assert.equal(sections[1][0].x, SIZE - 0.5)
  assert.equal(sections[0].at(-1).radius, sections[1][0].radius)
})

test('rapid turns queue one per cell and immediate reversals are ignored', () => {
  const game = classic()
  steer(game, 'left')
  steer(game, 'up')
  steer(game, 'down')
  steer(game, 'left')
  steer(game, 'down')
  assert.deepEqual(game.queue, ['up', 'left'])
  move(game, deterministic)
  assert.deepEqual(game.snake[0], { x: 6, y: 7 })
  move(game, deterministic)
  assert.deepEqual(game.snake[0], { x: 5, y: 7 })
})

test('normal food scores ten, grows the snake, and respawns outside occupied cells', () => {
  const game = classic()
  game.food = { x: 7, y: 8 }
  game.normal = 4
  const previousSpeed = speed(game)
  assert.deepEqual(move(game, deterministic).map(event => event.type), ['food', 'level'])
  assert.equal(game.score, 10)
  assert.equal(game.snake.length, 5)
  assert.equal(level(game), 2)
  assert(speed(game) > previousSpeed)
  assert(game.food && !game.snake.some(point => same(point, game.food)))
  assert.deepEqual(position(game, 0, true), { x: 7, y: 8 })
  game.progress = 0.5
  assert.deepEqual(position(game, 0, false), { x: 6.5, y: 8 })
})

test('fruit variety is randomized separately from placement and avoids immediate repeats', () => {
  const games = fruits.map((_, index) =>
    createGame('Classic', 'Normal', 'playing', () => (131 + (index + 0.5) / fruits.length) / 252))
  assert.deepEqual(games.map(game => game.fruit), fruits)
  for (const game of games) {
    assert.deepEqual(game.food, { x: 7, y: 8 })
    const previous = game.fruit
    move(game, deterministic)
    assert(fruits.includes(game.fruit))
    assert.notEqual(game.fruit, previous)
    assert.equal(game.score, 10)
  }
})

test('the golden apple spawns on a free cell, scores fifty, and expires only during play', () => {
  const game = classic()
  game.food = { x: 7, y: 8 }
  game.normal = 3
  move(game, deterministic)
  assert(game.golden && game.food)
  assert(!same(game.golden.point, game.food))
  assert(!game.snake.some(point => same(point, game.golden.point)))
  game.golden.point = { x: 8, y: 8 }
  move(game, deterministic)
  assert.equal(game.score, 60)
  assert.equal(game.bonus, 1)
  assert.equal(game.snake.length, 5)
  game.golden = { point: { x: 4, y: 3 }, expires: game.elapsed + STEP }
  game.phase = 'paused'
  for (let i = 0; i < 300; i++) tick(game, deterministic)
  assert.equal(game.elapsed, 0)
  assert(game.golden)
  game.phase = 'playing'
  tick(game, deterministic)
  assert.equal(game.golden, null)
})

test('walls, obstacles, and self-collisions are fatal and wrapping uses the opposite cell', () => {
  const wall = classic()
  wall.snake[0] = { x: SIZE - 1, y: 8 }
  assert.equal(move(wall)[0].type, 'collision')
  const wrap = createGame('Endless', 'Normal', 'playing', deterministic)
  wrap.snake[0] = { x: SIZE - 1, y: 8 }
  move(wrap)
  assert.deepEqual(wrap.snake[0], { x: 0, y: 8 })
  assert.deepEqual(position(wrap, 0, false), wrap.snake[0])
  const obstacle = createGame('Hardcore', 'Normal', 'playing', deterministic)
  assert(obstacle.obstacles.every(block => !obstacle.snake.some(point => same(point, block)) && !same(block, obstacle.food)))
  assert(speed(obstacle) > speed(classic()))
  obstacle.snake[0] = { x: 3, y: 4 }
  assert.equal(move(obstacle)[0].type, 'collision')
  const body = classic()
  body.snake = [{ x: 2, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 3 }, { x: 3, y: 2 }, { x: 4, y: 2 }]
  assert.equal(move(body)[0].type, 'collision')
  const tail = classic()
  tail.snake = body.snake.slice(0, 4)
  assert.deepEqual(move(tail), [])
})

test('fixed ticks cover countdown, pause, resumed motion, and a new run', () => {
  const game = createGame('Classic', 'Normal', 'countdown', deterministic)
  for (let index = 0; index < 180; index++) tick(game, deterministic)
  assert.equal(game.phase, 'playing')
  assert.equal(game.elapsed, 0)
  const head = game.snake[0]
  game.phase = 'paused'
  for (let index = 0; index < 60; index++) tick(game, deterministic)
  assert.equal(game.elapsed, 0)
  assert.deepEqual(game.snake[0], head)
  game.phase = 'playing'
  for (let index = 0; index < 12; index++) tick(game, deterministic)
  assert.equal(game.snake[0].x, head.x + 1)
  assert.equal(createGame(game.mode, game.difficulty).elapsed, 0)
})

test('filling all playable squares wins even with excluded obstacle cells', () => {
  const game = createGame('Hardcore', 'Normal', 'playing', deterministic)
  const goal = { x: SIZE - 1, y: SIZE - 1 }
  const head = { x: SIZE - 2, y: SIZE - 1 }
  const cells = Array.from({ length: SIZE * SIZE }, (_, i) => ({ x: i % SIZE, y: Math.floor(i / SIZE) }))
  game.snake = [head, ...cells.filter(point => !same(point, goal) && !same(point, head) && !game.obstacles.some(block => same(point, block)))]
  game.food = goal
  assert.equal(move(game, deterministic).at(-1).type, 'victory')
  assert.equal(game.phase, 'won')
  assert.equal(game.snake.length, SIZE * SIZE - game.obstacles.length)
  assert.equal(game.food, null)
})

test('storage round-trips, repairs corruption, and keeps sorted top tens per mode and difficulty', () => {
  assert.deepEqual(decode('{broken'), fresh())
  assert.deepEqual(decode('{"version":2}'), fresh())
  const recovered = decode('{"version":1,"mode":"Invalid","settings":{"quality":"Broken","musicVolume":-32},"history":[null],"totals":{"games":-2}}')
  assert.equal(recovered.mode, 'Classic')
  assert.equal(recovered.settings.quality, 'High')
  assert.equal(recovered.settings.musicVolume, 0)
  assert.equal(recovered.totals.games, 0)
  const game = classic()
  const key = boardKey(game.mode, game.difficulty)
  let profile = fresh()
  for (let index = 0; index < 12; index++) {
    game.score = index * 10
    profile = record(profile, game, time, String(index))
  }
  assert.equal(profile.totals.games, 12)
  assert.equal(profile.totals.best, 110)
  assert.deepEqual(profile.boards[key].map(run => run.score), [110, 100, 90, 80, 70, 60, 50, 40, 30, 20])
  profile = record(profile, createGame('Endless', 'Hard'), time, 'endless')
  assert.equal(profile.boards[boardKey('Endless', 'Hard')].length, 1)
  assert.deepEqual(decode(JSON.stringify(profile)), profile)
})

test('achievements unlock at precise conditions and persist across games', () => {
  const game = createGame('Hardcore', 'Normal', 'playing', deterministic)
  game.normal = 48
  game.bonus = 3
  game.score = 1030
  game.elapsed = 300000
  game.snake = Array.from({ length: 50 }, (_, index) => ({ x: index % SIZE, y: Math.floor(index / SIZE) }))
  const profile = fresh()
  profile.totals.games = 49
  profile.totals.gold = 7
  assert.equal(eligible(profile, game).length, 9)
  const complete = record(profile, game, time, 'unlocks')
  assert.equal(complete.unlocked.length, 10)
  assert.deepEqual(eligible(complete, game), [])
})
