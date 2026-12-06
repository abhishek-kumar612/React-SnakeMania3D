import * as T from 'three'
import type { FoodKind } from './fruit.ts'

export function createFruitModels() {
  const resources: (T.BufferGeometry | T.Material | T.Texture)[] = []
  const keep = <R extends T.BufferGeometry | T.Material | T.Texture>(resource: R) => {
    resources.push(resource)
    return resource
  }
  const finish = (color: number, roughness = 0.48) =>
    keep(new T.MeshStandardMaterial({ color, roughness }))
  const skin = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.37 }))
  const stem = keep(new T.CylinderGeometry(0.020, 0.032, 0.20, 8))
  const wood = finish(0x62381e, 0.8)
  const leafMaterial = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, side: T.DoubleSide }))

  function leaf(length: number, width: number, bend: number, dark: number, light: number) {
    const shape = keep(new T.BufferGeometry())
    const points: number[] = []
    const colors: number[] = []
    const triangles: number[] = []
    const green = new T.Color(dark)
    const vein = new T.Color(light)
    for (let step = 0; step <= 8; step++) {
      const t = step / 8
      const span = Math.pow(Math.sin(Math.PI * t), 0.85) * width + 0.001
      for (const side of [-1, 0, 1]) {
        points.push(span * side, t * length, bend * t * t + (1 - Math.abs(side)) * span * 0.32)
        colors.push(...(side === 0 ? vein : green).toArray())
      }
      if (step > 0) {
        const i = (step - 1) * 3
        triangles.push(i, i + 1, i + 3, i + 1, i + 4, i + 3, i + 1, i + 2, i + 4, i + 2, i + 5, i + 4)
      }
    }
    shape.setIndex(triangles)
    shape.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    shape.computeVertexNormals()
    return shape
  }

  function coloredSkin(
    shape: (x: number, y: number, z: number) => [number, number, number],
    tint: (x: number, y: number, z: number) => T.Color,
  ) {
    const geometry = keep(new T.SphereGeometry(1, 36, 24))
    const positions = geometry.getAttribute('position')
    const colors: number[] = []
    for (let index = 0; index < positions.count; index++) {
      const x = positions.getX(index)
      const y = positions.getY(index)
      const z = positions.getZ(index)
      positions.setXYZ(index, ...shape(x, y, z))
      colors.push(...tint(x, y, z).toArray())
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
    return new T.Mesh(geometry, skin)
  }

  function apple(golden = false) {
    const fruit = new T.Group()
    const red = new T.Color(golden ? 0xf5a82b : 0xa61c24)
    const blush = new T.Color(golden ? 0xffe1a0 : 0xf85a40)
    const color = new T.Color()
    fruit.add(coloredSkin((x, y, z) => {
      const angle = Math.atan2(z, x)
      const lobes = Math.cos(angle * 5) * (0.020 + Math.abs(y) * 0.045)
      const width = 0.43 * (1 + 0.17 * y + lobes)
      const height = y * 0.44 - 0.087 * Math.pow(Math.max(0, y), 10) + 0.045 * Math.pow(Math.max(0, -y), 8)
      return [x * width, height, z * width]
    }, (x, y, z) => {
      const stripe = Math.pow(Math.max(0, Math.cos(Math.atan2(z, x) * 11 + y * 3.7)), 3)
      const warmth = (0.46 + 0.32 * x + 0.22 * y) * (0.75 + 0.25 * stripe)
      return color.copy(red).lerp(blush, T.MathUtils.clamp(warmth, 0, 1))
    }))
    const twig = new T.Mesh(stem, golden ? finish(0xad7027, 0.55) : wood)
    twig.position.set(0.034, 0.437, 0.018)
    twig.rotation.z = -0.27
    fruit.add(twig)
    const blade = new T.Mesh(leaf(0.32, 0.087, 0.036, golden ? 0xb57c21 : 0x3d7d2d, golden ? 0xffcf57 : 0x83a742), leafMaterial)
    blade.position.set(0.052, 0.463, 0.017)
    blade.rotation.set(0.30, 0.28, -0.98)
    fruit.add(blade)
    return fruit
  }

  function watermelon() {
    const fruit = new T.Group()
    const slice = (radius: number) => {
      const shape = new T.Shape()
      shape.moveTo(0, 0.33)
      const start = Math.PI * 1.20
      shape.lineTo(Math.cos(start) * radius, 0.33 + Math.sin(start) * radius)
      shape.absarc(0, 0.33, radius, start, Math.PI * 1.80, false)
      shape.closePath()
      return shape
    }
    const shell = keep(new T.ExtrudeGeometry(slice(0.79), {
      depth: 0.29, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.018, bevelThickness: 0.019, curveSegments: 24,
    }))
    shell.translate(0, 0, -0.145)
    fruit.add(new T.Mesh(shell, finish(0x1d6636, 0.62)))
    const pith = keep(new T.ShapeGeometry(slice(0.753), 24))
    const flesh = keep(new T.ShapeGeometry(slice(0.717), 24))
    const white = finish(0xd7df9a, 0.7)
    const pink = finish(0xf44258, 0.60)
    const seed = keep(new T.SphereGeometry(1, 8, 6))
    const black = finish(0x30211d, 0.43)
    const seeds = [
      [-0.30, -0.204, -0.44], [-0.115, -0.283, -0.21], [0.09, -0.28, 0.14],
      [0.29, -0.205, 0.42], [-0.113, -0.067, -0.23], [0.097, -0.039, 0.25], [0, 0.107, -0.08],
    ]
    for (const side of [-1, 1]) {
      const face = new T.Group()
      face.rotation.y = side < 0 ? Math.PI : 0
      const lightRind = new T.Mesh(pith, white)
      lightRind.position.z = 0.167
      const redFlesh = new T.Mesh(flesh, pink)
      redFlesh.position.z = 0.172
      face.add(lightRind, redFlesh)
      for (const [x, y, tilt] of seeds) {
        const pip = new T.Mesh(seed, black)
        pip.position.set(x, y, 0.178)
        pip.scale.set(0.017, 0.037, 0.009)
        pip.rotation.z = tilt
        face.add(pip)
      }
      fruit.add(face)
    }
    return fruit
  }

  function mango() {
    const fruit = new T.Group()
    const yellow = new T.Color(0xffba34)
    const peach = new T.Color(0xef6238)
    const lime = new T.Color(0xac9b43)
    const color = new T.Color()
    fruit.add(coloredSkin((x, y, z) => [
      x * (0.387 + 0.075 * y) + 0.145 * y * y - 0.072 * y,
      y * 0.49 - x * 0.035, z * (0.304 + 0.038 * y),
    ], (x, y, z) => {
      const warm = T.MathUtils.clamp(0.11 + 0.59 * x + 0.38 * y + 0.19 * z, 0, 0.87)
      return color.copy(yellow).lerp(peach, warm).lerp(lime, Math.max(0, y - 0.50) * 0.58)
    }))
    const twig = new T.Mesh(stem, wood)
    twig.position.set(0.085, 0.48, 0)
    twig.scale.set(0.78, 0.38, 0.78)
    fruit.add(twig)
    fruit.rotation.z = -0.67
    return fruit
  }

  function pineappleSkin() {
    const canvas = document.createElement('canvas')
    canvas.width = 384
    canvas.height = 256
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#7a4a1d'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    for (let row = 0; row < 9; row++) {
      for (let col = -1; col < 13; col++) {
        const x = col * 32 + (row % 2) * 16
        const y = row * 32
        const shade = ctx.createLinearGradient(x - 11, y - 16, x + 11, y + 16)
        shade.addColorStop(0, '#e5a836')
        shade.addColorStop(0.53, (row + col * 7) % 4 ? '#bd7426' : '#ce8529')
        shade.addColorStop(1, '#784a24')
        ctx.beginPath()
        ctx.moveTo(x, y - 25)
        ctx.lineTo(x + 15, y - 7)
        ctx.lineTo(x + 10, y + 10)
        ctx.lineTo(x, y + 20)
        ctx.lineTo(x - 10, y + 10)
        ctx.lineTo(x - 15, y - 7)
        ctx.closePath()
        ctx.fillStyle = shade
        ctx.fill()
        ctx.beginPath()
        ctx.ellipse(x, y - 2, 2, 4.2, -0.14, 0, Math.PI * 2)
        ctx.fillStyle = '#89511d'
        ctx.fill()
      }
    }
    const map = keep(new T.CanvasTexture(canvas))
    map.colorSpace = T.SRGBColorSpace
    return map
  }

  function pineapple() {
    const fruit = new T.Group()
    const hull = keep(new T.SphereGeometry(1, 36, 24))
    const points = hull.getAttribute('position')
    for (let index = 0; index < points.count; index++) {
      const y = points.getY(index)
      const widen = 0.353 * (1 + Math.pow(Math.abs(y), 1.6) * 0.29)
      points.setXYZ(index, points.getX(index) * widen, y * 0.46 - 0.07, points.getZ(index) * widen)
    }
    hull.computeVertexNormals()
    const map = pineappleSkin()
    const rind = keep(new T.MeshStandardMaterial({ map, color: map ? 0xffffff : 0xbf8829, roughness: 0.73 }))
    fruit.add(new T.Mesh(hull, rind))
    const blades = [
      leaf(0.34, 0.080, 0.19, 0x3b743a, 0x729547),
      leaf(0.53, 0.064, 0.13, 0x478a43, 0x92ae54),
    ]
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI * 0.8 + (i < 5 ? 0 : 0.28)
      const blade = new T.Mesh(blades[i < 5 ? 0 : 1], leafMaterial)
      blade.position.set(Math.sin(angle) * 0.072, 0.33, Math.cos(angle) * 0.072)
      blade.rotation.y = angle
      blade.scale.y = 0.87 + (i % 3) * 0.10
      fruit.add(blade)
    }
    return fruit
  }

  const models: Record<FoodKind, T.Group> = {
    apple: apple(), watermelon: watermelon(), mango: mango(), pineapple: pineapple(), gold: apple(true),
  }
  return { models, dispose() { resources.forEach(resource => resource.dispose()) } }
}
