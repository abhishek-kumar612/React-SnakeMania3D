import type { FoodKind } from './fruit.ts'

export function drawFruitSprite(kind: FoodKind) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.translate(96, 101)
  ctx.scale(79, 79)

  const fill = (shape: string, color: string | CanvasGradient) => {
    ctx.fillStyle = color
    ctx.fill(new Path2D(shape))
  }
  const shade = (colors: string[], x = -0.29, y = -0.32, radius = 1.12) => {
    const gradient = ctx.createRadialGradient(x, y, 0.02, x, y, radius)
    colors.forEach((color, index) => gradient.addColorStop(index / (colors.length - 1), color))
    return gradient
  }

  if (kind === 'apple' || kind === 'gold') {
    const gold = kind === 'gold'
    fill('M -.01 -.46 C -.01 -.63 .04 -.78 .13 -.88 L .22 -.82 C .10 -.71 .08 -.59 .08 -.43 Z',
      gold ? '#bb7626' : '#744324')
    fill('M .075 -.66 Q .24 -1.03 .57 -.84 Q .42 -.57 .075 -.66 Z', gold ? '#ffd562' : '#6a993d')
    fill('M .068 -.66 Q .29 -.82 .52 -.83 Q .34 -.74 .068 -.66 Z', gold ? '#fff0a0' : '#a0b95d')
    fill('M 0 -.45 C -.24 -.58 -.57 -.59 -.72 -.31 C -.90 .06 -.51 .72 -.23 .73 Q -.09 .75 0 .69 Q .13 .75 .25 .72 C .58 .64 .83 .11 .72 -.25 C .65 -.57 .25 -.61 0 -.45 Z',
      gold ? shade(['#fff0a7', '#f6b32b', '#a9621b']) : shade(['#ffb48b', '#e34233', '#881522']))
    fill('M -.59 -.18 Q -.57 -.39 -.32 -.39 Q -.40 -.31 -.49 -.14 Q -.55 -.09 -.59 -.18 Z', gold ? '#fff6b790' : '#ffcfaf85')
  }

  if (kind === 'watermelon') {
    fill('M -.015 -.65 L .87 .31 Q .53 .78 .04 .78 Q -.53 .79 -.87 .34 Z', shade(['#80b74e', '#357f42', '#153d27']))
    fill('M -.015 -.65 L .79 .31 Q .46 .69 .04 .69 Q -.46 .70 -.79 .33 Z', '#d6e79c')
    fill('M -.015 -.65 L .70 .30 Q .43 .61 .04 .62 Q -.41 .64 -.72 .32 Z', shade(['#ff9a9b', '#f05a62', '#c52e45'], -0.30, -0.18))
    for (const [x, y, angle] of [[-.34, .27, -.45], [-.14, .43, -.20], [.09, .44, .13], [.33, .34, .46], [.13, .14, .20], [-.13, .12, -.21], [0.02, -.13, .13]]) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      fill('M 0 -.074 Q .074 .035 .021 .070 Q -.059 .076 -.036 .005 Z', '#3d2827')
      ctx.restore()
    }
  }

  if (kind === 'mango') {
    fill('M .25 -.61 L .36 -.78 L .45 -.72 L .34 -.57 Z', '#776030')
    fill('M .43 -.62 C .84 -.56 .91 -.11 .68 .22 C .48 .58 .10 .76 -.35 .72 C -.77 .71 -.87 .42 -.73 .10 C -.60 -.12 -.45 -.27 -.35 -.46 C -.18 -.72 .13 -.76 .43 -.62 Z',
      shade(['#fff4a4', '#ffbd3f', '#ed612b'], -.39, .03, 1.24))
    fill('M -.62 .20 Q -.57 .01 -.29 -.14 Q -.36 -.02 -.51 .23 Q -.58 .29 -.62 .20 Z', '#fff0a67d')
  }

  if (kind === 'pineapple') {
    const rind = 'M -.43 -.35 Q -.71 -.07 -.61 .40 Q -.54 .78 .03 .78 Q .54 .78 .61 .40 Q .73 -.10 .42 -.35 Q 0 -.53 -.43 -.35 Z'
    fill('M -.31 -.30 Q -.53 -.54 -.60 -.84 Q -.30 -.75 -.08 -.44 Q -.19 -.86 -.04 -1.13 Q .12 -.97 .08 -.62 Q .27 -.97 .54 -1.04 Q .53 -.77 .30 -.49 Q .53 -.70 .67 -.67 Q .55 -.41 .26 -.29 Z',
      shade(['#9bbb58', '#4d9445', '#23613a'], -.12, -.76, .74))
    fill(rind, shade(['#f5d062', '#d69b36', '#9a5a24'], -.23, -.36))
    ctx.save()
    ctx.clip(new Path2D(rind))
    for (let row = 0; row < 6; row++) {
      for (let col = -3; col <= 3; col++) {
        const x = col * .24 + (row % 2) * .12
        const y = row * .22 - .38
        ctx.beginPath()
        ctx.moveTo(x, y - .14)
        ctx.lineTo(x + .12, y)
        ctx.lineTo(x, y + .15)
        ctx.lineTo(x - .12, y)
        ctx.closePath()
        ctx.lineWidth = 0.017
        ctx.strokeStyle = '#8d512b91'
        ctx.stroke()
        ctx.beginPath()
        ctx.ellipse(x, y, .022, .034, -.12, 0, Math.PI * 2)
        ctx.fillStyle = '#82491a8e'
        ctx.fill()
      }
    }
    ctx.restore()
  }

  return canvas
}
