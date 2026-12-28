import { Chess } from 'chess.js'
import { expect, it } from 'vitest'
import { explainMove } from '../domain/explain'
import { advise } from './advice'

const after = (moves: string) => {
  const game = new Chess()
  for (const san of moves.split(' ')) game.move(san)
  return game.fen()
}

it('explica a quién ataca o qué se come cada jugada', () => {
  expect(explainMove(after('d4 d5 c4 dxc4 e3 b5 a4 c6 axb5 cxb5'), 'Qf3')).toContain('la torre de a8')
  expect(explainMove(after('e4 e5 Bc4 Nc6 Qh5 Nf6'), 'Qxf7#')).toBe('Es jaque mate.')
  expect(explainMove(after('e4 e5 Nf3 h6'), 'Nxe5')).toContain('Te comes el peón de e5 gratis.')
  expect(explainMove(after('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5'), 'Nxf7')).toMatch(/sacrificio.*la dama de d8 y la torre de h8/)
  expect(explainMove(after('e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 b6'), 'Qd5')).toBe('Amenazas mate con Qxf7#. Atacas la torre de a8.')
  expect(explainMove(after('e4 e5'), 'Nc3')).toContain('Desarrollas')
})

it('prefiere el gambito si es sano y al motor si el rival falla o el gambito cuesta demasiado', async () => {
  const start = after('e4 e5')
  const gambit = new Chess(start).move('f4').after
  const engine = (scores: Record<string, number>) => async (fen: string) => ({ best: 'g1f3', score: scores[fen] ?? 0, line: fen.split(' ')[1] === 'w' ? ['g1f3', 'b8c6'] : ['b8c6'] })
  expect(await advise(['e4', 'e5'], 'f4', engine({ [gambit]: 50 }))).toMatchObject({ san: 'f4', gambit: true, score: -50, slip: false })
  expect(await advise(['e4', 'e5'], 'f4', engine({ [gambit]: 300 }))).toMatchObject({ san: 'Nf3', gambit: false, line: ['Nc6'] })
  expect(await advise(['e4', 'e5'], 'f4', engine({ [start]: 250 }))).toMatchObject({ san: 'Nf3', slip: true })
})

it('da las otras buenas jugadas desde una posición puesta a mano, sin las que pierden', async () => {
  const start = '4k3/8/8/8/8/8/4P3/R3K3 w - - 0 1'
  const engine = async (fen: string) => ({
    best: 'a1a8', score: 500, line: ['a1a8'],
    candidates: fen === start ? [{ move: 'a1a8', score: 500 }, { move: 'e2e4', score: 450 }, { move: 'a1a2', score: 100 }] : [],
  })
  const advice = await advise([], undefined, engine, start)
  expect(advice.san).toBe('Ra8+')
  expect(advice.others.map((o) => o.san)).toEqual(['e4'])
})
