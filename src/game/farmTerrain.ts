import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { SIZE } from './engine.ts'
import { farmCenter, farmFrame, farmGrass, farmNoise, frameWidth, grassColors } from './farmScenery.ts'
import type { FarmFlower } from './farmScenery.ts'
import { createFarmTexture } from './farmTexture.ts'

export function createFarmTerrain(flower: FarmFlower, anisotropy: number) {
  const group = new T.Group()
  const resources: (T.BufferGeometry | T.Material | T.Texture)[] = []
  const keep = <R extends T.BufferGeometry | T.Material | T.Texture>(resource: R) => {
    resources.push(resource)
    return resource
  }
  const standard = (color: T.ColorRepresentation, map: T.Texture | null = null) =>
    keep(new T.MeshStandardMaterial({ color, map, roughness: 0.88 }))
  const add = (shape: T.BufferGeometry, material: T.Material, x: number, y: number, z: number) => {
    const mesh = new T.Mesh(shape, material)
    mesh.position.set(x, y, z)
    group.add(mesh)
    return mesh
  }

  const soilMap = createFarmTexture('soil', anisotropy)
  const woodMap = createFarmTexture('wood', anisotropy)
  const grassMap = createFarmTexture('grass', anisotropy)
  for (const texture of [soilMap, woodMap, grassMap]) if (texture) keep(texture)
  const frameOuter = farmFrame + frameWidth / 2
  const frameInner = farmFrame - frameWidth / 2
  const soil = standard(soilMap ? 0xffffff : 0x705238, soilMap)
  const lowerSoil = standard(soilMap ? 0x78695b : 0x4d392a, soilMap)
  const wood = standard(woodMap ? 0xffffff : 0x99724d, woodMap)
  const turf = standard(grassMap ? 0xffffff : 0x576441, grassMap)
  add(keep(new RoundedBoxGeometry(frameOuter * 2, 0.84, frameOuter * 2, 2, 0.12)), lowerSoil, 0, -0.46, 0)

  const marker = new T.Object3D()
  const tileShape = keep(new T.BoxGeometry(0.97, 0.029, 0.97))
  const tiles = new T.InstancedMesh(tileShape, soil, SIZE * SIZE)
  const tint = new T.Color()
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x
      marker.position.set(x - farmCenter, -0.005, y - farmCenter)
      marker.rotation.y = ((x + y * 3) % 4) * Math.PI / 2
      marker.updateMatrix()
      tiles.setMatrixAt(i, marker.matrix)
      tiles.setColorAt(i, tint.setScalar(0.72 + farmNoise(i + 71) * 0.25))
    }
  }
  group.add(tiles)

  const along = keep(new RoundedBoxGeometry(frameOuter * 2, 0.31, frameWidth, 2, 0.042))
  const across = keep(new RoundedBoxGeometry(frameInner * 2, 0.31, frameWidth, 2, 0.042))
  const vergeWidth = frameInner - SIZE / 2
  const turfAlong = keep(new T.BoxGeometry(frameInner * 2, 0.04, vergeWidth))
  const turfAcross = keep(new T.BoxGeometry(SIZE, 0.04, vergeWidth))
  const fastener = keep(new T.CylinderGeometry(0.025, 0.025, 0.013, 9))
  const iron = standard(0x4b453b)
  for (const side of [-1, 1]) {
    add(along, wood, 0, -0.02, side * farmFrame)
    add(across, wood, side * farmFrame, -0.02, 0).rotation.y = Math.PI / 2
    const verge = side * (SIZE / 2 + vergeWidth / 2)
    add(turfAlong, turf, 0, -0.015, verge)
    add(turfAcross, turf, verge, -0.015, 0).rotation.y = Math.PI / 2
    for (const corner of [-1, 1]) {
      add(fastener, iron, corner * (farmFrame - 0.13), 0.139, side * farmFrame)
      add(fastener, iron, corner * (farmFrame + 0.05), 0.139, side * farmFrame)
    }
  }

  const blades: number[] = []
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4
    const dx = Math.cos(angle)
    const dz = Math.sin(angle)
    const reach = 0.18 + farmNoise(i + 510) * 0.38
    const root = i * 0.046
    const half = 0.075 + farmNoise(i + 830) * 0.035
    const height = 0.45 + farmNoise(i + 240) * 0.54
    const left = [dx * root - dz * half, 0, dz * root + dx * half]
    const right = [dx * root + dz * half, 0, dz * root - dx * half]
    const middleLeft = [dx * reach * 0.63 - dz * half * 0.62, height * 0.58, dz * reach * 0.63 + dx * half * 0.62]
    const middleRight = [dx * reach * 0.63 + dz * half * 0.62, height * 0.58, dz * reach * 0.63 - dx * half * 0.62]
    const tip = [dx * reach, height, dz * reach]
    blades.push(...left, ...middleLeft, ...right, ...right, ...middleLeft, ...middleRight, ...middleLeft, ...tip, ...middleRight)
  }
  const bladeShape = keep(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(blades, 3)))
  bladeShape.computeVertexNormals()
  const grassMaterial = keep(new T.MeshStandardMaterial({ roughness: 0.94, side: T.DoubleSide }))
  const plants = new T.InstancedMesh(bladeShape, grassMaterial, farmGrass.length)
  farmGrass.forEach((plant, i) => {
    const spread = 0.26 + plant.height * 0.43
    marker.position.set(plant.x - farmCenter, 0.012, plant.y - farmCenter)
    marker.rotation.set(0, farmNoise(i + 52) * Math.PI * 2, 0)
    marker.scale.set(spread, plant.height, spread)
    marker.updateMatrix()
    plants.setMatrixAt(i, marker.matrix)
    plants.setColorAt(i, tint.set(grassColors[i % grassColors.length]))
  })
  group.add(plants)

  const bloom = new T.Group()
  bloom.position.set(flower.x - farmCenter, 0.02, flower.y - farmCenter)
  const stemPath = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0), new T.Vector3(-0.029, flower.height * 0.53, 0.02), new T.Vector3(0.07, flower.height, -0.028),
  ])
  const stem = keep(new T.TubeGeometry(stemPath, 8, 0.021, 6))
  bloom.add(new T.Mesh(stem, standard(0x526444)))

  const oval = keep(new T.SphereGeometry(1, 12, 8))
  const leafColor = standard(0x75844b)
  for (const side of [-1, 1]) {
    const leaf = new T.Mesh(oval, leafColor)
    leaf.position.set(side * 0.105, flower.height * (side === 1 ? 0.52 : 0.37), 0)
    leaf.scale.set(0.16, 0.024, 0.055)
    leaf.rotation.z = side * 0.31
    bloom.add(leaf)
  }
  const corolla = new T.Group()
  corolla.position.copy(stemPath.getPoint(1))
  corolla.rotation.x = 0.20
  const petalColor = standard(flower.color)
  for (let i = 0; i < 9; i++) {
    const angle = i / 9 * Math.PI * 2
    const petal = new T.Mesh(oval, petalColor)
    petal.position.set(Math.cos(angle) * 0.15, 0, Math.sin(angle) * 0.15)
    petal.rotation.y = -angle
    petal.scale.set(0.137, 0.032, 0.066)
    corolla.add(petal)
  }
  const disc = new T.Mesh(oval, standard(0xc19a49))
  disc.scale.set(0.104, 0.052, 0.104)
  disc.position.y = 0.031
  corolla.add(disc)
  bloom.add(corolla)
  group.add(bloom)

  return { group, dispose() { plants.dispose(); tiles.dispose(); resources.forEach(resource => resource.dispose()) } }
}
