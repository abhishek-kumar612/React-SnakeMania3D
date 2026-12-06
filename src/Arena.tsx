import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, RefObject } from 'react'
import type { Game, Direction } from './game/engine.ts'
import type { Settings } from './game/profile.ts'
import type { Burst } from './game/effects.ts'
import type { createRenderer } from './game/renderer.ts'
import { createFallback } from './game/fallback.ts'
import { createFarmFlower } from './game/farmScenery.ts'

type ArenaProps = {
  game: RefObject<Game>; bursts: RefObject<Burst[]>; settings: Settings; reduced: boolean;
  onSteer: (direction: Direction) => void; active: boolean; expanded: boolean;
}

export default function Arena({ game, bursts, settings, reduced, onSteer, active, expanded }: ArenaProps) {
  const surface = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const fallbackCanvas = useRef<HTMLCanvasElement>(null)
  const [flower] = useState(createFarmFlower)
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null)
  const visual = useRef({ settings, reduced })
  const framing = useRef({ expanded, resize: () => {} })
  useEffect(() => { visual.current = { settings, reduced } }, [settings, reduced])
  useEffect(() => {
    framing.current.expanded = expanded
    framing.current.resize()
  }, [expanded])
  useEffect(() => {
    const element = surface.current
    const primary = canvas.current
    const secondary = fallbackCanvas.current
    if (!primary || !secondary || !element) return
    let fallback = createFallback(secondary, flower)
    let webgl: ReturnType<typeof createRenderer> | undefined
    let frame = 0
    let disposed = false
    let contextLost = false
    let lastFrame = 0
    const size = () => {
      const { clientWidth, clientHeight } = element
      const { expanded } = framing.current
      fallback?.resize(clientWidth, clientHeight, expanded)
      webgl?.resize(clientWidth, clientHeight, expanded)
    }
    const currentFraming = framing.current
    currentFraming.resize = size
    const observer = new ResizeObserver(size)
    observer.observe(element)
    window.addEventListener('resize', size)
    size()
    const display = () => {
      const useWebgl = !!webgl && !contextLost
      primary.style.visibility = useWebgl ? 'visible' : 'hidden'
      secondary.style.visibility = useWebgl ? 'hidden' : 'visible'
      if (useWebgl) {
        fallback?.dispose()
        fallback = null
      } else {
        fallback ??= createFallback(secondary, flower)
      }
    }
    const lost = (event: Event) => {
      event.preventDefault()
      contextLost = true
      display()
      size()
    }
    const restored = () => { contextLost = false; display(); size() }
    primary.addEventListener('webglcontextlost', lost)
    primary.addEventListener('webglcontextrestored', restored)
    void import('./game/renderer.ts').then(({ createRenderer }) => {
      if (disposed) return
      webgl = createRenderer(primary, flower)
      display()
      size()
    }).catch(() => undefined)

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      const state = game.current
      const limit = state.phase === 'paused' ? 32 : 0
      if (now - lastFrame < limit) return
      lastFrame = now
      const effects = bursts.current
      const render = contextLost ? fallback : webgl ?? fallback
      const { settings, reduced } = visual.current
      render?.render(state, settings, reduced, now, effects)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      disposed = true
      currentFraming.resize = () => {}
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', size)
      primary.removeEventListener('webglcontextlost', lost)
      primary.removeEventListener('webglcontextrestored', restored)
      webgl?.dispose()
      fallback?.dispose()
      primary.style.visibility = 'hidden'
      secondary.style.visibility = 'visible'
    }
  }, [bursts, flower, game])

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (!active || event.pointerType === 'mouse') return
    swipe.current = { x: event.clientX, y: event.clientY, id: event.pointerId }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function moveSwipe(event: PointerEvent<HTMLDivElement>) {
    const start = swipe.current
    if (!start || event.pointerId !== start.id) return
    const x = event.clientX - start.x
    const y = event.clientY - start.y
    if (Math.max(Math.abs(x), Math.abs(y)) < 22) return
    onSteer(Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up')
    swipe.current = { x: event.clientX, y: event.clientY, id: event.pointerId }
  }

  return <div className={`arena-canvas${active ? ' touch-active' : ''}`} ref={surface}
    onPointerDown={startSwipe} onPointerMove={moveSwipe}
    onPointerUp={() => { swipe.current = null }} onPointerCancel={() => { swipe.current = null }}>
    <canvas ref={fallbackCanvas} aria-hidden="true" />
    <canvas ref={canvas} className="webgl-canvas" aria-hidden="true" />
  </div>
}
