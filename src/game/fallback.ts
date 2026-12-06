import { directions, SIZE } from './engine.ts'
import type { Game, Point } from './engine.ts'
import type { Settings } from './profile.ts'
import { burstColor } from './effects.ts'
import type { Burst } from './effects.ts'
import { canvasPixelRatio } from './canvasResolution.ts'
import { snakeSections } from './snakeShape.ts'
import type { SnakeSample } from './snakeShape.ts'
import type { FoodKind } from './fruit.ts'
import { drawFruitSprite } from './fruitCanvas.ts'
import { farmCenter, farmFrame, farmGrass, farmNoise, frameWidth, grassColors } from './farmScenery.ts'
import type { FarmFlower } from './farmScenery.ts'

export function createFallback(canvas: HTMLCanvasElement, flower: FarmFlower) {
  const ctx = canvas.getContext('2d')
  const board = document.createElement('canvas')
  const surface = board.getContext('2d')
  if (!ctx || !surface) return null
  let width = 0
  let height = 0
  let scale = 1
  let pixelRatio = 0
  const sprites = new Map<FoodKind, HTMLCanvasElement>()
  const project = (point: Point, z = 1.5) => ({
    x: width / 2 + ((point.x - farmCenter) * 0.98 - (point.y - farmCenter) * 0.2) * scale,
    y: height / 2 + ((point.x - farmCenter) * 0.13 + (point.y - farmCenter) * 0.65 - z * 0.75) * scale,
  })
  const polygon = (vertices: Point[], fill?: string | CanvasGradient, stroke?: string, target = ctx) => {
    target.beginPath()
    vertices.forEach((p, index) => index ? target.lineTo(p.x, p.y) : target.moveTo(p.x, p.y))
    target.closePath()
    if (fill) { target.fillStyle = fill; target.fill() }
    if (stroke) { target.strokeStyle = stroke; target.stroke() }
  }
  const quad = (x: number, y: number, a: number, b: number, z = 0) =>
    [{ x, y }, { x: a, y }, { x: a, y: b }, { x, y: b }].map(point => project(point, z))
  const strokePath = (points: Point[], fill: string, width: number, target = ctx) => {
    target.beginPath()
    points.forEach((point, index) => index ? target.lineTo(point.x, point.y) : target.moveTo(point.x, point.y))
    target.strokeStyle = fill
    target.lineWidth = width
    target.stroke()
  }
  function ribbon(section: SnakeSample[], width: number, lift: number) {
    const first: Point[] = []
    const second: Point[] = []
    section.forEach((point, index) => {
      const before = section[Math.max(0, index - 1)]
      const after = section[Math.min(section.length - 1, index + 1)]
      const dx = after.x - before.x
      const dy = after.y - before.y
      const multiplier = point.radius * width / (Math.hypot(dx, dy) || 1)
      first.push(project({ x: point.x - dy * multiplier, y: point.y + dx * multiplier }, point.radius * lift))
      second.push(project({ x: point.x + dy * multiplier, y: point.y - dx * multiplier }, point.radius * lift))
    })
    return first.concat(second.reverse())
  }
  const drawSnake = (game: Game, reduced: boolean, now: number) => {
    const sections = snakeSections(game, reduced)
    for (const section of sections) {
      if (section.length < 2) continue
      polygon(ribbon(section, 1.20, 0.05), '#081912c0')
      polygon(ribbon(section, 0.98, 0.55), '#4b9c3e')
      polygon(ribbon(section, 0.72, 1.08), '#84d454')
      strokePath(section.map(point => project(point, point.radius * 1.2)), '#a0e269', Math.max(0.55, scale * 0.042))
    }
    const head = sections[0][0]
    const facing = directions[game.direction]
    const face = (ahead: number, across: number, lift: number) =>
      project({ x: head.x + facing.x * ahead - facing.y * across,
        y: head.y + facing.y * ahead + facing.x * across }, lift)
    const flick = reduced ? 1 : (1 + Math.sin(now * 0.009)) * 0.5
    if (game.phase === 'menu' || (!reduced && game.phase === 'playing' && flick > 0.95)) {
      ctx.lineCap = 'round'
      const tip = Math.max(0.32, flick * 0.41)
      for (const side of [-1, 1]) {
        strokePath([face(0.49, 0, 0.20), face(0.54 + tip * 0.59, 0, 0.19),
          face(0.54 + tip, 0.070 * side, 0.20)], '#ed6484', Math.max(1, scale * 0.037))
      }
    }
    const outline = [[-0.40, -0.26], [-0.16, -0.43], [0.14, -0.41], [0.52, -0.20],
      [0.59, 0], [0.52, 0.20], [0.14, 0.41], [-0.16, 0.43], [-0.40, 0.26]]
    polygon(outline.map(([x, y]) => face(x, y, 0.17)), '#429335')
    const top = face(-0.22, -0.28, 0.40)
    const bottom = face(0.51, 0.18, 0.28)
    const shade = ctx.createLinearGradient(top.x, top.y, bottom.x, bottom.y)
    shade.addColorStop(0, '#b3ea73')
    shade.addColorStop(1, '#77c849')
    ctx.lineWidth = scale * 0.065
    ctx.lineJoin = 'round'
    polygon(outline.map(([x, y]) => face(x, y * 0.94, 0.38 - Math.max(0, x) * 0.22)), shade, '#7dc74d')
    for (const side of [-1, 1]) {
      const eye = face(0.145, 0.27 * side, 0.43)
      ctx.fillStyle = '#345725'
      ctx.beginPath()
      ctx.ellipse(eye.x, eye.y, scale * 0.105, scale * 0.080, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffcf61'
      ctx.beginPath()
      ctx.ellipse(eye.x, eye.y, scale * 0.076, scale * 0.057, 0, 0, Math.PI * 2)
      ctx.fill()
      strokePath([{ x: eye.x, y: eye.y - scale * 0.035 }, { x: eye.x, y: eye.y + scale * 0.035 }],
        '#192015', Math.max(0.65, scale * 0.025))
    }
  }
  const drawBoard = () => {
    surface.clearRect(0, 0, width, height)
    const near = farmCenter - farmFrame - frameWidth / 2
    const far = farmCenter + farmFrame + frameWidth / 2
    const innerNear = near + frameWidth
    const innerFar = far - frameWidth
    const top = quad(near, near, far, far, 0.10)
    const rim = quad(near, near, far, far, -0.20)
    const base = quad(near, near, far, far, -0.90)
    polygon([rim[2], rim[3], base[3], base[2]], '#4a3426', undefined, surface)
    polygon([rim[1], rim[2], base[2], base[1]], '#392a22', undefined, surface)
    for (let i = 0; i < 260; i++) {
      const along = near + 0.16 + farmNoise(i * 4 + 5) * (far - near - 0.28)
      const level = -0.31 - farmNoise(i * 4 + 6) * 0.48
      const p = project(i % 2 ? { x: along, y: far } : { x: far, y: along }, level)
      surface.fillStyle = i % 3 ? '#70523a' : '#2f231b'
      surface.fillRect(p.x, p.y, Math.max(0.7, scale * 0.042), Math.max(0.5, scale * 0.023))
    }
    polygon([top[2], top[3], rim[3], rim[2]], '#735439', undefined, surface)
    polygon([top[1], top[2], rim[2], rim[1]], '#61452f', undefined, surface)
    polygon(quad(innerNear, innerNear, innerFar, innerFar), '#637043', undefined, surface)
    polygon(quad(-0.5, -0.5, SIZE - 0.5, SIZE - 0.5), '#503c2e', undefined, surface)

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const tile = quad(x - 0.479, y - 0.479, x + 0.479, y + 0.479, 0.014)
        const finish = surface.createLinearGradient(tile[0].x, tile[0].y, tile[2].x, tile[2].y)
        finish.addColorStop(0, (x * 3 + y) % 6 === 0 ? '#876b4f' : '#7d6148')
        finish.addColorStop(1, '#64503d')
        polygon(tile, finish, undefined, surface)
        for (let i = 0; i < 9; i++) {
          const seed = (y * SIZE + x) * 83 + i
          const fleck = project({ x: x - 0.40 + farmNoise(seed * 3) * 0.80, y: y - 0.39 + farmNoise(seed * 3 + 1) * 0.78 }, 0.017)
          surface.fillStyle = ['#aa88655e', '#46352442', '#4f573744'][i % 3]
          surface.fillRect(fleck.x, fleck.y, scale * (0.016 + farmNoise(seed * 3 + 2) * 0.044), Math.max(0.42, scale * 0.024))
        }
      }
    }

    const rails = [
      quad(near, near, far, innerNear, 0.10), quad(near, innerFar, far, far, 0.10),
      quad(near, innerNear, innerNear, innerFar, 0.10), quad(innerFar, innerNear, far, innerFar, 0.10),
    ]
    rails.forEach((rail, i) => {
      polygon(rail, i % 2 ? '#94704d' : '#a4825d', undefined, surface)
      const horizontal = i < 2
      for (let grain = 1; grain < 5; grain++) {
        const offset = frameWidth * grain / 5 + (i % 2 ? innerFar : near)
        const points = Array.from({ length: 17 }, (_, step) => {
          const along = near + 0.16 + step * (far - near - 0.32) / 16
          const bent = offset + Math.sin(step * 1.6 + grain * 2.1) * 0.016
          return project(horizontal ? { x: along, y: bent } : { x: bent, y: along }, 0.104)
        })
        strokePath(points, grain % 2 ? '#57402962' : '#d5b28c54', Math.max(0.64, scale * 0.018), surface)
      }
    })
    for (const x of [near + 0.17, far - 0.17]) for (const y of [near + 0.13, far - 0.13]) {
      const peg = project({ x, y }, 0.11)
      surface.fillStyle = '#514238'
      surface.beginPath()
      surface.ellipse(peg.x, peg.y, scale * 0.036, scale * 0.025, 0, 0, Math.PI * 2)
      surface.fill()
    }
    farmGrass.forEach((plant, index) => {
      for (let i = 0; i < 5; i++) {
        const seed = index * 25 + i * 3
        const reach = (farmNoise(seed) - 0.46) * 0.32
        const height = plant.height * (0.55 + farmNoise(seed + 1) * 0.46)
        const root = { x: plant.x + (i - 2) * 0.032, y: plant.y - (i - 2) * 0.018 }
        polygon([
          project(root, 0.016),
          project({ x: root.x + reach * 0.58 + 0.028, y: root.y + 0.045 }, height * 0.52),
          project({ x: root.x + reach, y: root.y + (farmNoise(seed + 2) - 0.5) * 0.17 }, height),
        ], grassColors[(index + i) % grassColors.length], undefined, surface)
      }
    })
    const bloom = project({ x: flower.x + 0.07, y: flower.y - 0.028 }, flower.height)
    const root = project(flower, 0.012)
    const stem = project({ x: flower.x - 0.065, y: flower.y + 0.02 }, flower.height * 0.49)
    surface.beginPath()
    surface.moveTo(root.x, root.y)
    surface.quadraticCurveTo(stem.x, stem.y, bloom.x, bloom.y)
    surface.lineWidth = Math.max(0.9, scale * 0.043)
    surface.strokeStyle = '#4d6737'
    surface.stroke()
    for (const side of [-1, 1]) {
      const leaf = project({ x: flower.x + side * 0.11, y: flower.y }, flower.height * (side === 1 ? 0.51 : 0.38))
      surface.beginPath()
      surface.ellipse(leaf.x, leaf.y, scale * 0.12, scale * 0.045, -side * 0.42, 0, Math.PI * 2)
      surface.fillStyle = '#74864c'
      surface.fill()
    }
    surface.fillStyle = flower.color
    for (let i = 0; i < 9; i++) {
      const angle = i / 9 * Math.PI * 2
      surface.beginPath()
      surface.ellipse(bloom.x + Math.cos(angle) * scale * 0.132, bloom.y + Math.sin(angle) * scale * 0.093,
        scale * 0.124, scale * 0.054, angle, 0, Math.PI * 2)
      surface.fill()
    }
    surface.beginPath()
    surface.ellipse(bloom.x, bloom.y, scale * 0.093, scale * 0.070, 0, 0, Math.PI * 2)
    surface.fillStyle = '#c89846'
    surface.fill()
  }

  return {
    resize(w: number, h: number, expanded: boolean) {
      const nextWidth = Math.max(w, 1)
      const nextHeight = Math.max(h, 1)
      const nextScale = expanded ? Math.min(nextWidth / 22.1, nextHeight / 16.8) : Math.min(nextWidth / 24.7, nextHeight / 19.2)
      const ratio = canvasPixelRatio(nextWidth, nextHeight, 1.5)
      if (width === nextWidth && height === nextHeight && pixelRatio === ratio && scale === nextScale) return
      width = nextWidth
      height = nextHeight
      scale = nextScale
      pixelRatio = ratio
      board.width = canvas.width = Math.round(width * ratio)
      board.height = canvas.height = Math.round(height * ratio)
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
      surface.setTransform(board.width / width, 0, 0, board.height / height, 0, 0)
      drawBoard()
    },
    render(game: Game, settings: Settings, reduced: boolean, now: number, bursts: Burst[]) {
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(board, 0, 0, width, height)
      drawSnake(game, reduced, now)
      ctx.lineWidth = 1
      const food = [
        { point: game.food, type: game.fruit },
        { point: game.golden?.point, type: 'gold' as const },
      ]
      const objects = [
        ...game.obstacles.map(point => ({ point, type: 'obstacle' as const })),
        ...food.flatMap(({ point, type }) => point ? [{ point, type }] : []),
      ].sort((a, b) => project(a.point, 0).y - project(b.point, 0).y)
      for (const { point, type } of objects) {
        const floor = project(point, 0)
        ctx.fillStyle = '#33241b68'
        ctx.beginPath()
        ctx.ellipse(floor.x, floor.y + scale * 0.10, scale * 0.52, scale * 0.25, 0, 0, Math.PI * 2)
        ctx.fill()
        if (type !== 'obstacle') {
          let sprite = sprites.get(type)
          if (!sprite) {
            sprite = drawFruitSprite(type)
            sprites.set(type, sprite)
          }
          const at = project(point, 0.63)
          const size = scale * 1.41
          ctx.drawImage(sprite, at.x - size / 2, at.y - size / 2, size, size)
          continue
        }
        const radius = 0.47
        const startX = point.x - radius
        const startY = point.y - radius
        const endX = point.x + radius
        const endY = point.y + radius
        const cap = quad(startX + 0.08, startY + 0.07, endX - 0.10, endY - 0.06, 0.52)
        const foot = quad(startX, startY, endX, endY, 0.065)
        polygon([cap[2], cap[3], foot[3], foot[2]], '#747064')
        polygon([cap[1], cap[2], foot[2], foot[1]], '#57564f')
        ctx.lineJoin = 'round'
        ctx.lineWidth = scale * 0.08
        polygon(cap, '#a49e8e', '#9a9587')
        ctx.lineWidth = 1
      }
      if (settings.particles && !reduced) {
        for (const burst of bursts) {
          const age = (now - burst.time) / 780
          if (age < 0 || age >= 1) continue
          ctx.fillStyle = burst.type === 'victory' ? burstColor.victory : '#ae875d'
          ctx.globalAlpha = 1 - age
          for (let index = 0; index < 14; index++) {
            const angle = index * 2.39996
            const point = project({ x: burst.point.x + Math.cos(angle) * age * 3, y: burst.point.y + Math.sin(angle) * age * 3 }, 0.8)
            ctx.fillRect(point.x, point.y, scale * 0.09, scale * 0.09)
          }
        }
        ctx.globalAlpha = 1
      }
    },
    dispose() {
      canvas.width = canvas.height = 1
      board.width = board.height = 1
      sprites.clear()
    },
  }
}
