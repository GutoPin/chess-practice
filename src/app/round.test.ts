import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import data from '../data/puzzles.json'
import { squareHint, freeCaptures, freePiece, mateInOne, risingTactics, type Puzzle } from '../domain/drill'
import { Round } from './round.svelte'

const puzzles = data as unknown as Puzzle[]
beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('solo da por gratis lo que no se puede recapturar', () => {
  expect(freeCaptures('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1')).toEqual(['d1d5'])
  expect(freeCaptures('4k3/8/4p3/3n4/8/8/8/3RK3 w - - 0 1')).toEqual([])
  // El peón de e6 está clavado y no puede recapturar.
  expect(freeCaptures('4k3/8/4p3/3n4/8/8/8/3RR1K1 w - - 0 1')).toContain('d1d5')
})

it.each([['mate', mateInOne], ['gratis', freePiece], ['táctica', risingTactics]])('%s: la solución siempre se acepta', (_, make) => {
  const round = new Round({ seconds: 60, source: make(puzzles), onfinish: () => {} })
  for (let solved = 0; solved < 25; solved++) {
    while (round.score === solved) {
      const line = round.task!.line
      const game = round as unknown as { step: number }
      round.move(line[game.step])
      vi.advanceTimersByTime(260)
    }
  }
  expect(round.lives).toBe(3)
  round.dispose()
})

it('tres fallos terminan la ronda y el reloj espera mientras ves la solución', () => {
  const end = vi.fn()
  const source = () => ({ id: String(Math.random()), fen: '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', line: ['d1d5'] })
  const round = new Round({ seconds: 60, source, onfinish: end })
  for (let i = 0; i < 3; i++) {
    const left = round.left
    round.move('Rd2')
    vi.advanceTimersByTime(1500)
    expect(left - round.left).toBeLessThanOrEqual(100)
  }
  expect(round.over).toBe(true)
  expect(end).toHaveBeenCalledExactlyOnceWith(0)
})

it('dice hacia dónde estaba la casilla, también visto con negras', () => {
  expect(squareHint('f6', 'g6', 'w')).toBe('Tocaste f6. g6 está 1 a la derecha.')
  expect(squareHint('f6', 'g4', 'b')).toBe('Tocaste f6. g4 está 1 a la izquierda y 2 hacia arriba.')
})

it('coordenadas: puntúa, no quita vidas y acaba con el tiempo', () => {
  const end = vi.fn()
  const round = new Round({ seconds: 60, onfinish: end })
  round.pickSquare(round.square)
  round.pickSquare(round.square === 'a1' ? 'a2' : 'a1')
  expect([round.score, round.lives]).toEqual([1, 3])
  vi.advanceTimersByTime(60_100)
  expect(end).toHaveBeenCalledWith(1)
})
