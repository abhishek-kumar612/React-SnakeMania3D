import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Maximize, Minimize, Pause, Play, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import Arena from './Arena.tsx'
import { createGame, difficulties, modes, STEP, steer, tick } from './game/engine.ts'
import type { Difficulty, Direction, Game, Mode, Phase } from './game/engine.ts'
import { load, record, save } from './game/profile.ts'
import type { Profile } from './game/profile.ts'
import type { Burst } from './game/effects.ts'
import { ArcadeAudio } from './game/audio.ts'
const arrows = { up: ArrowUp, left: ArrowLeft, down: ArrowDown, right: ArrowRight }
const keyDirections: Record<string, Direction | undefined> = {
  arrowup: 'up', w: 'up', arrowleft: 'left', a: 'left', arrowdown: 'down', s: 'down', arrowright: 'right', d: 'right',
}
type View = { phase: Phase; score: number; countdown: number }
function snapshot(game: Game): View {
  return { phase: game.phase, score: game.score, countdown: Math.ceil(game.countdown / 1000) }
}
function BrandMark() {
  return <img className="brand-mark" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" aria-hidden="true" />
}
function IconButton({ title, onClick, children }: {
  title: string; onClick: () => void; children: React.ReactNode;
}) {
  return <button type="button" className="icon-button" title={title} aria-label={title} onClick={onClick}>{children}</button>
}

export default function App() {
  const [profile, setProfile] = useState(load)
  const profileRef = useRef(profile)
  const [initial] = useState(() => createGame(profile.mode, profile.difficulty, 'menu'))
  const game = useRef(initial)
  const [view, setView] = useState(() => snapshot(initial))
  const [systemReduced, setSystemReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [fullscreen, setFullscreen] = useState(false)
  const fullscreenIntent = useRef(false)
  const [outcomeReady, setOutcomeReady] = useState(false)
  const [flash, setFlash] = useState(false)
  const [audio] = useState(() => new ArcadeAudio())
  const bursts = useRef<Burst[]>([])
  const stage = useRef<HTMLElement>(null)
  const goButton = useRef<HTMLButtonElement>(null)
  const overlayButton = useRef<HTMLButtonElement>(null)
  const pausedFrom = useRef<'countdown' | 'playing'>('playing')
  const finished = useRef(false)
  const outcomeTimer = useRef<number | undefined>(undefined)
  const currentView = useRef(view)
  const reduced = profile.settings.reduced || systemReduced

  const publish = useCallback(() => {
    const next = snapshot(game.current)
    const previous = currentView.current
    if (next.phase !== previous.phase || next.score !== previous.score || next.countdown !== previous.countdown) {
      currentView.current = next
      setView(next)
    }
  }, [])

  const update = useCallback((next: Profile) => {
    profileRef.current = next
    setProfile(next)
    save(next)
  }, [])
  const click = useCallback(() => {
    audio.unlock(profileRef.current.settings)
    audio.play('click')
  }, [audio])
  const finish = useCallback((showResult: boolean) => {
    const state = game.current
    if (finished.current || state.elapsed <= 0) return
    finished.current = true
    const before = profileRef.current
    update(record(before, state))
    if (!showResult) return
    setFlash(state.phase === 'lost' && before.settings.shake && !before.settings.reduced && !systemReduced)
    if (state.phase === 'lost') { audio.play('collision'); audio.play('end', 0.19) }
    else audio.play('victory')
    outcomeTimer.current = window.setTimeout(() => {
      setFlash(false)
      setOutcomeReady(true)
    }, before.settings.reduced || systemReduced ? 0 : 370)
  }, [audio, systemReduced, update])

  useEffect(() => {
    let frame = 0
    let residual = 0
    let last = performance.now()
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      const active = game.current.phase === 'playing' || game.current.phase === 'countdown'
      residual = active ? residual + Math.min(100, now - last) : 0
      last = now
      while (residual >= STEP) {
        residual -= STEP
        const state = game.current
        const events = tick(state)
        for (const event of events) {
          if (event.point && (event.type === 'food' || event.type === 'gold' || event.type === 'collision' || event.type === 'victory')) {
            bursts.current = [...bursts.current.filter(burst => now - burst.time < 1100), { point: event.point, time: now, type: event.type }]
          }
          if (event.type === 'food' || event.type === 'gold' || event.type === 'start') audio.play(event.type)
          if (event.type === 'level') audio.play('level', 0.16)
        }
        if (state.phase === 'won' || state.phase === 'lost') {
          finish(true)
          residual = 0
        }
      }
      if (active) publish()
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [audio, finish, publish])
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setSystemReduced(media.matches)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  useEffect(() => () => {
    clearTimeout(outcomeTimer.current)
    audio.dispose()
  }, [audio])

  const enterFullscreen = useCallback(() => {
    if (fullscreenIntent.current) return
    fullscreenIntent.current = true
    setFullscreen(true)
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      void document.documentElement.requestFullscreen().then(() => {
        if (!fullscreenIntent.current && document.fullscreenElement) {
          return document.exitFullscreen()
        }
      }).catch(() => undefined)
    }
  }, [])
  const leaveFullscreen = useCallback(() => {
    fullscreenIntent.current = false
    setFullscreen(false)
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
  }, [])

  const start = useCallback(() => {
    click()
    finish(false)
    clearTimeout(outcomeTimer.current)
    const { mode, difficulty } = profileRef.current
    game.current = createGame(mode, difficulty)
    finished.current = false
    bursts.current = []
    setOutcomeReady(false)
    setFlash(false)
    publish()
    enterFullscreen()
    stage.current?.focus({ preventScroll: true })
  }, [click, enterFullscreen, finish, publish])
  const menu = useCallback(() => {
    click()
    finish(false)
    clearTimeout(outcomeTimer.current)
    const { mode, difficulty } = profileRef.current
    game.current = createGame(mode, difficulty, 'menu')
    bursts.current = []
    setOutcomeReady(false)
    setFlash(false)
    publish()
    leaveFullscreen()
    requestAnimationFrame(() => goButton.current?.focus({ preventScroll: true }))
  }, [click, finish, leaveFullscreen, publish])
  const pause = useCallback((automatic = false) => {
    const state = game.current
    if (state.phase !== 'playing' && state.phase !== 'countdown') return
    pausedFrom.current = state.phase
    state.phase = 'paused'
    if (!automatic) audio.play('pause')
    publish()
  }, [audio, publish])
  const resume = useCallback(() => {
    if (game.current.phase !== 'paused') return
    audio.unlock(profileRef.current.settings)
    audio.play('resume')
    game.current.phase = pausedFrom.current
    stage.current?.focus({ preventScroll: true })
    publish()
  }, [audio, publish])

  const toggleSound = useCallback(() => {
    const current = profileRef.current
    const settings = { ...current.settings, sound: !current.settings.sound }
    audio.unlock(settings)
    update({ ...current, settings })
    audio.play('click')
  }, [audio, update])
  const toggleFullscreen = useCallback(() => {
    click()
    if (fullscreenIntent.current) {
      leaveFullscreen()
      pause(true)
    } else {
      enterFullscreen()
    }
  }, [click, enterFullscreen, leaveFullscreen, pause])
  const direct = useCallback((direction: Direction) => steer(game.current, direction), [])
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) pause(true)
      audio.update(profileRef.current.settings)
    }
    const handleBlur = () => pause(true)
    const syncFullscreen = () => {
      if (!document.fullscreenElement && fullscreenIntent.current) {
        leaveFullscreen()
        pause(true)
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('blur', handleBlur)
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('blur', handleBlur)
      document.removeEventListener('fullscreenchange', syncFullscreen)
    }
  }, [audio, leaveFullscreen, pause])
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.altKey || event.metaKey || event.ctrlKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input,select,textarea,[contenteditable="true"]')) return
      const key = event.key.toLowerCase()
      const phase = game.current.phase
      const active = phase === 'playing' || phase === 'countdown'
      const dir = keyDirections[key]
      if (dir && active) {
        event.preventDefault()
        if (!event.repeat) direct(dir)
      } else if (event.repeat) {
        return
      } else if (key === 'escape' && fullscreen) {
        event.preventDefault()
        leaveFullscreen()
        pause(true)
      } else if ((key === ' ' || key === 'escape') && (active || phase === 'paused')) {
        if (key === ' ' && target?.closest('button,a')) return
        event.preventDefault()
        if (phase === 'paused') resume()
        else pause()
      } else if (key === 'r' && (active || phase === 'paused' || phase === 'lost' || phase === 'won')) {
        start()
      } else if (key === 'f' && phase !== 'menu') {
        toggleFullscreen()
      } else if (key === 'm') {
        toggleSound()
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [direct, fullscreen, leaveFullscreen, pause, resume, start, toggleFullscreen, toggleSound])
  useEffect(() => {
    if (view.phase === 'paused' || outcomeReady) {
      overlayButton.current?.focus({ preventScroll: true })
    }
  }, [outcomeReady, view.phase])

  function select(mode: Mode, difficulty: Difficulty) {
    click()
    game.current.mode = mode
    game.current.difficulty = difficulty
    update({ ...profileRef.current, mode, difficulty })
    publish()
  }
  const onMenu = view.phase === 'menu'
  const expanded = fullscreen && !onMenu
  const active = view.phase === 'countdown' || view.phase === 'playing'
  const result = view.phase === 'won' || view.phase === 'lost'
  return <div className={`app${reduced ? ' reduced' : ''}${expanded ? ' fullscreen' : ''}`}>
    <main className={onMenu ? 'menu-layout' : 'play-layout'}>
      {onMenu && <div className="setup">
        <h1><BrandMark /> <span>SnakeMania <em>3D</em></span></h1>
        <fieldset>
          <legend>Mode</legend>
          <div className="options">{modes.map(mode => <label key={mode}>
            <input type="radio" name="game-mode" checked={profile.mode === mode}
              onChange={() => select(mode, profile.difficulty)} />
            {mode}
          </label>)}</div>
        </fieldset>
        <fieldset>
          <legend>Difficulty</legend>
          <div className="options">{difficulties.map(difficulty => <label key={difficulty}>
            <input type="radio" name="difficulty" checked={profile.difficulty === difficulty}
              onChange={() => select(profile.mode, difficulty)} />
            {difficulty}
          </label>)}</div>
        </fieldset>
        <button type="button" ref={goButton} className="primary" onClick={start}><Play /> Play Game</button>
      </div>}

      <section ref={stage} tabIndex={-1} className={`arena${flash ? ' impact' : ''}`} aria-label="Farm game arena">
        <Arena game={game} bursts={bursts} settings={profile.settings} reduced={reduced}
          onSteer={direct} active={active} expanded={expanded} />
        {!onMenu && <div className="stage-top">
          <IconButton title="Leave run" onClick={menu}><ArrowLeft /></IconButton>
          {(!result || !outcomeReady) && <div className="run-score" role="status" aria-label="Score">
            <span>Score</span><strong>{view.score}</strong>
          </div>}
          <div className="stage-tools">
            {active && <IconButton title="Pause Game" onClick={() => pause()}><Pause /></IconButton>}
            <IconButton title={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'} onClick={toggleFullscreen}>
              {fullscreen ? <Minimize /> : <Maximize />}
            </IconButton>
          </div>
        </div>}
        {view.phase === 'countdown' && <div className="countdown" role="status" aria-label="Countdown">
          <strong key={view.countdown}>{view.countdown}</strong>
        </div>}
        {view.phase === 'paused' && <div className="stage-overlay">
          <div className="overlay-card">
            <h2>Game paused</h2>
            <button ref={overlayButton} className="primary" type="button" onClick={resume}><Play /> Resume Game</button>
            <button className="secondary" type="button" onClick={start}><RotateCcw /> Restart Game</button>
          </div>
        </div>}
        {result && outcomeReady && <div className="stage-overlay">
          <div className="overlay-card">
            <h2>{view.phase === 'won' ? 'Arena complete' : 'Game over'}</h2>
            <div className="final-score" role="status" aria-label="Score"><span>Score</span><strong>{view.score}</strong></div>
            <button ref={overlayButton} className="primary" type="button" onClick={start}><Play /> Play Again</button>
            <button className="secondary" type="button" onClick={menu}>Return to Main Menu</button>
          </div>
        </div>}
      </section>

      {active && <div className="touch-panel" role="group" aria-label="Directional controls">
        {(['up', 'left', 'down', 'right'] as const).map(direction => {
          const Icon = arrows[direction]
          return <button type="button" className={`touch-key touch-${direction}`} key={direction} aria-label={`Move ${direction}`}
            onPointerDown={event => { event.preventDefault(); direct(direction) }}
            onClick={event => { if (event.detail === 0) direct(direction) }}><Icon /></button>
        })}
      </div>}
    </main>
  </div>
}
