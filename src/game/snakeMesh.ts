import * as T from 'three'
import { SIZE } from './engine.ts'
import { BODY_SAMPLES_PER_CELL } from './snakeShape.ts'
import type { SnakeSample } from './snakeShape.ts'

const sides = 14
const center = (SIZE - 1) / 2

export function createSnakeMesh() {
  // Wrapping can add a new endpoint on either side of an arena edge.
  const maximumRings = SIZE * SIZE * (BODY_SAMPLES_PER_CELL + 2)
  const positions = new T.BufferAttribute(new Float32Array(maximumRings * sides * 3), 3)
  const normals = new T.BufferAttribute(new Float32Array(positions.array.length), 3)
  const colors = new T.BufferAttribute(new Float32Array(positions.array.length), 3)
  const indices = new T.BufferAttribute(new Uint16Array(maximumRings * sides * 6), 1)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', positions.setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('normal', normals.setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('color', colors.setUsage(T.DynamicDrawUsage))
  geometry.setIndex(indices.setUsage(T.DynamicDrawUsage))
  geometry.setDrawRange(0, 0)
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.43, metalness: 0.08 })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false

  const green = new T.Color(0x8bd957)
  const olive = new T.Color(0x498a39)
  const underside = new T.Color(0xc3db83)
  const sidesOfRing = Array.from({ length: sides }, (_, i) => {
    const angle = i / sides * Math.PI * 2
    return { across: Math.sin(angle), up: Math.cos(angle) }
  })
  const color = new T.Color()

  function update(sections: SnakeSample[][]) {
    let ring = 0
    let index = 0
    for (const section of sections) {
      if (section.length < 2) continue
      for (let step = 0; step < section.length; step++) {
        const point = section[step]
        const before = section[Math.max(0, step - 1)]
        const after = section[Math.min(section.length - 1, step + 1)]
        const dx = after.x - before.x
        const dy = after.y - before.y
        const length = Math.hypot(dx, dy)
        const acrossX = length ? -dy / length : 0
        const acrossZ = length ? dx / length : 1

        for (let side = 0; side < sides; side++) {
          const { across, up } = sidesOfRing[side]
          const vertex = ring * sides + side
          const normalLength = Math.hypot(across, up / 0.58)
          positions.setXYZ(vertex, point.x - center + acrossX * across * point.radius,
            0.045 + (1 + up) * point.radius * 0.58, point.y - center + acrossZ * across * point.radius)
          normals.setXYZ(vertex, acrossX * across / normalLength, up / (0.58 * normalLength), acrossZ * across / normalLength)

          const marking = Math.max(0, Math.cos((point.depth - Math.abs(across) * 0.36) * Math.PI * 1.85))
          color.copy(green).lerp(olive, marking * marking * 0.7 + Math.abs(across) * 0.17)
          color.lerp(underside, Math.max(0, -up) * 0.83)
          colors.setXYZ(vertex, color.r, color.g, color.b)

          if (step === 0) continue
          const near = (ring - 1) * sides + side
          const nextNear = (ring - 1) * sides + (side + 1) % sides
          indices.array[index++] = near
          indices.array[index++] = nextNear
          indices.array[index++] = vertex
          indices.array[index++] = nextNear
          indices.array[index++] = ring * sides + (side + 1) % sides
          indices.array[index++] = vertex
        }
        ring++
      }
    }
    geometry.setDrawRange(0, index)
    for (const attribute of [positions, normals, colors, indices]) {
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, attribute === indices ? index : ring * sides * 3)
      attribute.needsUpdate = true
    }
  }

  return { mesh, update, dispose() { geometry.dispose(); material.dispose() } }
}
