import { expect, it } from 'vitest'
import { gambitsPlayed } from '../data/finder'
import { chooseMove, noiseFor } from './bot'
import { tally } from './usage'

it('cuenta el gambito solo a quien lo ofrece, una vez por partida', () => {
  const danish = 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2'.split(' ')
  expect(gambitsPlayed(danish, 'w')).toEqual(['danish-gambit'])
  expect(gambitsPlayed(danish, 'b')).toEqual([])
  expect(gambitsPlayed(['d4', 'e5'], 'b')).toEqual(['englund-gambit'])
  expect(gambitsPlayed('e4 e5 f4 exf4 Nf3 g5'.split(' '), 'w')).toEqual(['kings-gambit'])
  expect(gambitsPlayed(['e4', 'e5'], 'w')).toEqual([])
})

it('separa práctica y partida', () => {
  const card = { box: 1, due: 0, seen: 3, missed: 1 }
  const rows = tally(
    [{ id: 'a', lines: [{ moves: 'x' }] }, { id: 'b', lines: [{ moves: 'y' }] }, { id: 'c', lines: [] }],
    { x: card }, { a: { seen: 2, missed: 0 } },
    [{ key: '1', gambit: 'a', where: 'bot', at: 0, result: 'win' }, { key: '2', gambit: 'b', where: 'real', at: 0, result: 'loss' }, { key: '3', gambit: 'b', where: 'libre', at: 0 }],
  )
  expect(rows).toEqual([
    { id: 'a', practice: 5, clean: 4, total: 1, used: { bot: 1, libre: 0, real: 0 }, results: { win: 1, draw: 0, loss: 0 } },
    { id: 'b', practice: 0, clean: 0, total: 2, used: { bot: 0, libre: 1, real: 1 }, results: { win: 0, draw: 0, loss: 1 } },
  ])
})

it('el bot falla más cuanto menor es su Elo', () => {
  let seed = 1
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const hits = (elo: number) => Array.from({ length: 2000 }, () => chooseMove([{ move: 'buena', score: 200 }, { move: 'mala', score: 0 }], elo, random)).filter((m) => m === 'buena').length
  expect(noiseFor(300)).toBeGreaterThan(noiseFor(1200))
  expect(hits(1200)).toBeGreaterThan(hits(800))
  expect(hits(800)).toBeGreaterThan(hits(300))
})
