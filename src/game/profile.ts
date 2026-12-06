import { difficulties, level, modes } from './engine.ts'
import type { Difficulty, Game, Mode } from './engine.ts'

export const STORAGE_KEY = 'snakemania-3d.v1'
export const defaults = {
  sound: true, music: false, soundVolume: 65, musicVolume: 28,
  quality: 'High' as 'Low' | 'Medium' | 'High',
  particles: true, bloom: true, shake: true, reduced: false, touch: true,
}
export type Settings = typeof defaults
export type Run = {
  id: string; mode: Mode; difficulty: Difficulty; score: number; length: number;
  food: number; gold: number; elapsed: number; level: number; date: string;
}
export const achievements = [
  { id: 'bite', name: 'First Bite', detail: 'Collect your first food orb.' },
  { id: 'hungry', name: 'Getting Hungry', detail: 'Collect 10 food orbs in one run.' },
  { id: 'master', name: 'Snake Master', detail: 'Score 500 points in one run.' },
  { id: 'legend', name: 'Neon Legend', detail: 'Score 1,000 points in one run.' },
  { id: 'long', name: 'Long Live the Snake', detail: 'Reach a length of 50.' },
  { id: 'speed', name: 'Speed Demon', detail: 'Reach level 10.' },
  { id: 'survive', name: 'Survivor', detail: 'Survive for five minutes.' },
  { id: 'hardcore', name: 'Hardcore Hero', detail: 'Score 300 points in Hardcore mode.' },
  { id: 'gold', name: 'Golden Hunter', detail: 'Collect 10 golden orbs across runs.' },
  { id: 'games', name: 'Dedicated Player', detail: 'Complete 50 games.' },
] as const
export type Achievement = typeof achievements[number]['id']
export type Profile = {
  version: 1; mode: Mode; difficulty: Difficulty; settings: Settings; history: Run[];
  boards: Record<string, Run[]>; unlocked: Achievement[];
  totals: { games: number; score: number; best: number; food: number; gold: number; length: number; elapsed: number };
}
export function fresh(): Profile {
  return {
    version: 1, mode: 'Classic', difficulty: 'Normal', settings: { ...defaults },
    history: [], boards: {}, unlocked: [],
    totals: { games: 0, score: 0, best: 0, food: 0, gold: 0, length: 0, elapsed: 0 },
  }
}
export const boardKey = (mode: Mode, difficulty: Difficulty) => `${mode}/${difficulty}`
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0
const isMode = (value: unknown): value is Mode => modes.some(mode => mode === value)
const isDifficulty = (value: unknown): value is Difficulty => difficulties.some(difficulty => difficulty === value)
const sortRuns = (a: Run, b: Run) => b.score - a.score || b.length - a.length || b.elapsed - a.elapsed
function runs(value: unknown): Run[] {
  if (!Array.isArray(value)) return []
  return value.flatMap(entry => {
    const item = object(entry)
    const { id, mode, difficulty, date } = item
    if (typeof id !== 'string' || !isMode(mode) || !isDifficulty(difficulty) ||
      typeof date !== 'string' || !Number.isFinite(Date.parse(date))) return []
    return [{
      id, mode, difficulty, date, score: number(item.score), elapsed: number(item.elapsed),
      length: number(item.length), food: number(item.food), level: number(item.level), gold: number(item.gold),
    }]
  })
}
export function decode(raw: string | null): Profile {
  const profile = fresh()
  try {
    const data = object(JSON.parse(raw ?? 'null'))
    if (data.version !== 1) return profile
    if (isMode(data.mode)) profile.mode = data.mode
    if (isDifficulty(data.difficulty)) profile.difficulty = data.difficulty
    const settings = object(data.settings)
    for (const key of ['sound', 'music', 'particles', 'bloom', 'shake', 'reduced', 'touch'] as const) {
      const value = settings[key]
      if (typeof value === 'boolean') profile.settings[key] = value
    }
    for (const key of ['soundVolume', 'musicVolume'] as const) {
      const value = settings[key]
      if (typeof value === 'number' && Number.isFinite(value)) profile.settings[key] = Math.min(100, Math.max(0, value))
    }
    if (settings.quality === 'Low' || settings.quality === 'Medium' || settings.quality === 'High') profile.settings.quality = settings.quality
    const totals = object(data.totals)
    for (const key of Object.keys(profile.totals) as (keyof Profile['totals'])[]) profile.totals[key] = number(totals[key])
    profile.history = runs(data.history).slice(0, 20)
    const boards = object(data.boards)
    for (const mode of modes) {
      for (const difficulty of difficulties) {
        const key = boardKey(mode, difficulty)
        const board = runs(boards[key]).filter(run => run.mode === mode && run.difficulty === difficulty)
        if (board.length) profile.boards[key] = board.sort(sortRuns).slice(0, 10)
      }
    }
    const unlocked = data.unlocked
    if (Array.isArray(unlocked)) profile.unlocked = achievements.filter(a => unlocked.includes(a.id)).map(a => a.id)
  } catch {
    return fresh()
  }
  return profile
}
export function load() {
  try { return decode(localStorage.getItem(STORAGE_KEY)) } catch { return fresh() }
}
export function save(profile: Profile) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(profile)) } catch { /* Storage can be disabled. */ }
}
export function eligible(profile: Profile, game: Game, completed = false): Achievement[] {
  const food = game.normal + game.bonus
  const tests = [
    profile.totals.food + food >= 1, food >= 10, game.score >= 500, game.score >= 1000,
    game.snake.length >= 50, level(game) >= 10, game.elapsed >= 300000,
    game.mode === 'Hardcore' && game.score >= 300, profile.totals.gold + game.bonus >= 10,
    profile.totals.games + Number(completed) >= 50,
  ]
  return achievements.filter((a, index) => tests[index] && !profile.unlocked.includes(a.id)).map(a => a.id)
}
export function record(profile: Profile, game: Game, date = new Date(), id = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)): Profile {
  const run: Run = {
    id, mode: game.mode, difficulty: game.difficulty, score: game.score,
    length: game.snake.length, food: game.normal + game.bonus, gold: game.bonus,
    elapsed: Math.floor(game.elapsed), level: level(game), date: date.toISOString(),
  }
  const key = boardKey(game.mode, game.difficulty)
  const totals = profile.totals
  return {
    ...profile, unlocked: [...profile.unlocked, ...eligible(profile, game, true)],
    history: [run, ...profile.history].slice(0, 20),
    boards: { ...profile.boards, [key]: [run, ...(profile.boards[key] ?? [])].sort(sortRuns).slice(0, 10) },
    totals: {
      games: totals.games + 1, score: totals.score + run.score, best: Math.max(totals.best, run.score),
      food: totals.food + run.food, gold: totals.gold + run.gold, elapsed: totals.elapsed + run.elapsed,
      length: Math.max(totals.length, run.length),
    },
  }
}

