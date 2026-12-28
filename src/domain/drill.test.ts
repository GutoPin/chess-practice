import { expect, it } from 'vitest'
import opposition from '../data/opposition.json'
import puzzles from '../data/puzzles.json'
import { inTheme, motifsOf, takesOpposition, THEMES, type Puzzle } from './drill'

const all = [...puzzles, ...opposition] as unknown as Puzzle[]
const puzzle = (moves: string, themes: string): Puzzle => ['x', '', moves, 1000, themes, '']

it('reconoce cuándo el rey toma la oposición', () => {
  // Con el rey negro en e8, Ke6 deja los reyes frente a frente; Kc5 no.
  expect(takesOpposition('3k4/8/8/3K4/4P3/8/8/8 b - - 0 1', 'd8e8 d5e6')).toBe(true)
  expect(takesOpposition('3k4/8/8/3K4/4P3/8/8/8 b - - 0 1', 'd8e8 d5c5')).toBe(false)
  expect(takesOpposition('3k4/8/8/3K4/4P3/8/8/8 b - - 0 1', 'd8e8 e4e5')).toBe(false)
})
it('una secuencia combinada junta dos temas distintos y dura tres jugadas', () => {
  expect(inTheme(puzzle('a b c d e f', 'fork pin long'), 'combinada')).toBe(true)
  expect(inTheme(puzzle('a b c d', 'fork pin short'), 'combinada')).toBe(false)
  expect(inTheme(puzzle('a b c d e f', 'discoveredAttack discoveredCheck long'), 'combinada')).toBe(false)
  expect(motifsOf(puzzle('a b', 'fork pin'))).toEqual(['doble', 'clavada'])
})
it('cada tema tiene ejercicios en todas las dificultades', () => {
  for (const { id } of THEMES) for (const [min, max] of [[0, 1200], [1200, 1800], [1800, 4000]]) {
    expect(all.filter((p) => inTheme(p, id) && p[3] >= min && p[3] < max).length, `${id} ${min}`).toBeGreaterThanOrEqual(5)
  }
})
it('los finales de oposición la toman de verdad y no se repiten', () => {
  for (const p of opposition as unknown as Puzzle[]) expect(takesOpposition(p[1], p[2]), p[0]).toBe(true)
  expect(new Set(all.map((p) => p[0])).size).toBe(all.length)
})
