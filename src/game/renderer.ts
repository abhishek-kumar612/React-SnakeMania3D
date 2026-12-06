import * as T from 'three'
import { SIZE, position } from './engine.ts'
import type { Game, Point } from './engine.ts'
import type { Settings } from './profile.ts'
import { burstColor } from './effects.ts'
import type { Burst } from './effects.ts'
import { canvasPixelRatio } from './canvasResolution.ts'
import { snakeSections } from './snakeShape.ts'
import { createSnakeMesh } from './snakeMesh.ts'
import type { FoodKind } from './fruit.ts'
import { createFruitModels } from './fruitModels.ts'
import { farmCenter } from './farmScenery.ts'
import type { FarmFlower } from './farmScenery.ts'
import { createFarmTerrain } from './farmTerrain.ts'

export function createRenderer(canvas: HTMLCanvasElement, flower: FarmFlower) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.07
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera()
  const marker = new T.Object3D()
  const geometries: T.BufferGeometry[] = []
  const materials: T.Material[] = []
  let width = 0
  let height = 0
  let pixelRatio = 0
  const geometry = <G extends T.BufferGeometry>(value: G) => { geometries.push(value); return value }
  const material = <M extends T.Material>(value: M) => { materials.push(value); return value }
  const solid = (color: number, roughness = 0.42, metalness = 0.25) =>
    material(new T.MeshStandardMaterial({ color, roughness, metalness }))
  const basic = (color: number, opacity = 1) =>
    material(new T.MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1 }))
  const terrain = createFarmTerrain(flower, renderer.capabilities.getMaxAnisotropy())
  scene.add(terrain.group)
  scene.add(new T.HemisphereLight(0xf5f7ed, 0x6b5845, 1.65))
  const sun = new T.DirectionalLight(0xffe5b9, 2.35)
  sun.position.set(-8, 15, 6)
  scene.add(sun)
  const sky = new T.DirectionalLight(0xdce7f3, 0.62)
  sky.position.set(6, 9, -12)
  scene.add(sky)

  const body = createSnakeMesh()
  scene.add(body.mesh)
  const head = new T.Group()
  const skull = geometry(new T.SphereGeometry(1, 32, 20))
  const skullPoints = skull.getAttribute('position')
  for (let index = 0; index < skullPoints.count; index++) {
    const localX = skullPoints.getX(index)
    skullPoints.setXYZ(index, localX * 0.59, skullPoints.getY(index) * (0.253 - localX * 0.074) - localX * 0.048,
      skullPoints.getZ(index) * (0.463 - localX * 0.124))
  }
  skull.computeVertexNormals()
  head.add(new T.Mesh(skull, solid(0x8ad451, 0.38, 0.12)))

  const eyeShape = geometry(new T.SphereGeometry(1, 14, 10))
  const eyeRim = solid(0x314d24)
  const eyeSurface = basic(0xffcf61)
  const darkDetail = basic(0x11170f)
  function headDetail(parent: T.Group, surface: T.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    const detail = new T.Mesh(eyeShape, surface)
    detail.position.set(x, y, z)
    detail.scale.set(sx, sy, sz)
    parent.add(detail)
  }
  for (const side of [-1, 1]) {
    const eye = new T.Group()
    eye.position.set(0.078, 0.161, 0.278 * side)
    eye.rotation.x = side * 0.63
    headDetail(eye, eyeRim, 0, 0, 0, 0.109, 0.060, 0.102)
    headDetail(eye, eyeSurface, 0, 0.035, 0, 0.078, 0.043, 0.075)
    headDetail(eye, darkDetail, 0.008, 0.076, 0, 0.017, 0.009, 0.060)
    head.add(eye)
    headDetail(head, darkDetail, 0.489, 0.056, 0.097 * side, 0.022, 0.012, 0.016)
  }
  const tongue = new T.Group()
  tongue.position.set(0.529, -0.079, 0)
  const tongueSurface = solid(0xc5405a, 0.52, 0.04)
  const tongueBranch = (points: [number, number, number][], radius: number) => {
    const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
    tongue.add(new T.Mesh(geometry(new T.TubeGeometry(curve, 8, radius, 6, false)), tongueSurface))
  }
  tongueBranch([[0, 0, 0], [0.13, -0.015, 0], [0.26, 0.003, 0]], 0.022)
  for (const side of [-1, 1]) {
    tongueBranch([[0.216, -0.006, 0], [0.30, 0.012, 0.032 * side], [0.38, 0.026, 0.060 * side]], 0.012)
  }
  head.add(tongue)
  scene.add(head)

  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = shadowCanvas.height = 64
  const ctx = shadowCanvas.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.25, 'rgba(255,255,255,.65)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
  }
  const texture = new T.CanvasTexture(shadowCanvas)
  const shadowGeometry = geometry(new T.PlaneGeometry(1.56, 1.4).rotateX(-Math.PI / 2))
  const contactMaterial = material(new T.MeshBasicMaterial({
    color: 0x241810, map: texture, opacity: 0.68, transparent: true, depthWrite: false,
  }))
  const shadow = new T.InstancedMesh(shadowGeometry, contactMaterial, SIZE * SIZE)
  shadow.frustumCulled = false
  scene.add(shadow)

  const boulder = geometry(new T.DodecahedronGeometry(0.53, 0).scale(1, 0.73, 0.87))
  const obstacle = new T.InstancedMesh(boulder, solid(0x777569, 0.94, 0), 10)
  obstacle.frustumCulled = false
  scene.add(obstacle)
  const fruitModels = createFruitModels()
  function makeFood() {
    const model = new T.Group()
    const contact = new T.Mesh(shadowGeometry, contactMaterial)
    contact.scale.setScalar(0.78)
    scene.add(model, contact)
    return { model, contact, kind: null as FoodKind | null, point: '', spawnedAt: 0 }
  }
  const food = makeFood()
  const gold = makeFood()

  const spark = new T.InstancedMesh(geometry(new T.OctahedronGeometry(0.08)), basic(0xffffff), 120)
  spark.frustumCulled = false
  scene.add(spark)
  const sparkColor = new T.Color()
  const soilParticle = new T.Color(0xb89465)
  let heading = 0

  function resize(w: number, h: number, expanded: boolean) {
    const nextWidth = Math.max(1, w)
    const nextHeight = Math.max(1, h)
    const ratio = canvasPixelRatio(nextWidth, nextHeight, 1.5)
    if (width !== nextWidth || height !== nextHeight || pixelRatio !== ratio) {
      width = nextWidth
      height = nextHeight
      pixelRatio = ratio
      renderer.setDrawingBufferSize(width, height, pixelRatio)
    }
    const aspect = width / height
    const span = expanded ? Math.max(8.35, 10.62 / aspect) : Math.max(9.60, 12.55 / aspect)
    camera.left = -span * aspect
    camera.right = span * aspect
    camera.top = span
    camera.bottom = -span
    camera.near = 0.1
    camera.far = 100
    camera.updateProjectionMatrix()
  }

  const fruitHeight: Record<FoodKind, number> = { apple: 0.41, watermelon: 0.49, mango: 0.47, pineapple: 0.55, gold: 0.41 }
  function updateFood(spot: typeof food, point: Point | null, kind: FoodKind, now: number, reduced: boolean) {
    spot.model.visible = spot.contact.visible = !!point
    if (!point) { spot.point = ''; return }
    if (spot.kind !== kind) {
      spot.model.clear().add(fruitModels.models[kind])
      spot.kind = kind
    }
    const key = `${point.x}:${point.y}:${kind}`
    if (key !== spot.point) { spot.point = key; spot.spawnedAt = now }
    const growth = reduced ? 1 : Math.min(1, (now - spot.spawnedAt + 120) / 230)
    spot.model.position.set(point.x - farmCenter, fruitHeight[kind] * growth, point.y - farmCenter)
    spot.model.rotation.y = 0.14
    spot.model.scale.setScalar(growth)
    spot.contact.position.set(point.x - farmCenter + 0.09, 0.017, point.y - farmCenter + 0.07)
  }

  function render(game: Game, settings: Settings, reduced: boolean, now: number, bursts: Burst[]) {
    const preview = game.phase === 'menu'
    camera.position.set(5.4 + (preview && !reduced ? Math.sin(now * 0.00036) * 1.25 : 0), 24, 27)
    camera.lookAt(0, -0.22, 0)
    const front = position(game, 0, reduced)
    const aim = { right: 0, down: -Math.PI / 2, left: Math.PI, up: Math.PI / 2 }[game.direction]
    heading += Math.atan2(Math.sin(aim - heading), Math.cos(aim - heading)) * (reduced || preview ? 1 : 0.24)
    head.rotation.y = heading
    const tongueFlick = reduced ? 1 : (1 + Math.sin(now * 0.009)) * 0.5
    tongue.visible = preview || (!reduced && game.phase === 'playing' && tongueFlick > 0.95)
    tongue.scale.x = 0.75 + 0.25 * tongueFlick
    head.position.set(front.x - farmCenter, 0.28, front.y - farmCenter)
    body.update(snakeSections(game, reduced))
    shadow.count = game.snake.length
    marker.rotation.y = 0
    for (let index = 0; index < game.snake.length; index++) {
      const point = index === 0 ? front : position(game, index, reduced)
      marker.position.set(point.x - farmCenter, 0.034, point.y - farmCenter)
      marker.scale.setScalar(Math.min(1, 0.26 + (game.snake.length - index) * 0.24))
      marker.updateMatrix()
      shadow.setMatrixAt(index, marker.matrix)
    }
    shadow.instanceMatrix.needsUpdate = true
    obstacle.count = game.obstacles.length
    marker.scale.setScalar(1)
    game.obstacles.forEach((point, index) => {
      marker.position.set(point.x - farmCenter, 0.29, point.y - farmCenter)
      marker.rotation.y = (point.x + point.y * 2) * 0.29
      marker.updateMatrix()
      obstacle.setMatrixAt(index, marker.matrix)
    })
    obstacle.instanceMatrix.needsUpdate = true
    updateFood(food, game.food, game.fruit, now, reduced)
    updateFood(gold, game.golden?.point ?? null, 'gold', now, reduced)
    let count = 0
    if (settings.particles && !reduced) {
      for (const burst of bursts.slice(-5)) {
        const age = (now - burst.time) / 780
        if (age < 0 || age >= 1) continue
        sparkColor.set(burstColor[burst.type]).lerp(soilParticle, 0.62)
        const amount = 15
        for (let index = 0; index < amount; index++) {
          const angle = index * 2.39996
          const radius = age * (0.9 + index % 5 * 0.62)
          marker.position.set(burst.point.x - farmCenter + Math.cos(angle) * radius,
            0.55 + Math.sin(Math.PI * age) * (0.7 + index % 3 * 0.45),
            burst.point.y - farmCenter + Math.sin(angle) * radius)
          marker.scale.setScalar(1 - age)
          marker.updateMatrix()
          spark.setMatrixAt(count, marker.matrix)
          spark.setColorAt(count++, sparkColor)
        }
      }
    }
    spark.count = count
    spark.instanceMatrix.needsUpdate = true
    if (spark.instanceColor) spark.instanceColor.needsUpdate = true
    renderer.render(scene, camera)
  }
  return {
    resize, render,
    dispose() {
      shadow.dispose()
      obstacle.dispose()
      spark.dispose()
      geometries.forEach(value => value.dispose())
      materials.forEach(value => value.dispose())
      body.dispose()
      fruitModels.dispose()
      texture.dispose()
      terrain.dispose()
      renderer.dispose()
    },
  }
}

