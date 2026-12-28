import { Chess } from 'chess.js'
import { expect, it } from 'vitest'
import { Trainer, type Play } from './training'

const pastor: Play = { id: 'pastor', side: 'w', lines: [{ moves: 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', offered: 5, slip: 5 }] }
const morra: Play = { id: 'morra', side: 'w', lines: [{ moves: 'e4 c5 d4 cxd4 c3 dxc3', offered: 3 }] }
const fenOf = (moves: string) => {
  const game = new Chess()
  for (const san of moves.split(' ').filter(Boolean)) game.move(san)
  return game.fen()
}
/** `random` fijo: 0 cae en la trampa, 0.9 no. */
const make = (target: Play, random = 0) => {
  const log: [string, boolean][] = []
  return { log, trainer: new Trainer([pastor, morra], target, (id, taken) => log.push([id, taken]), () => random) }
}

it('el rival lleva la partida hacia la jugada elegida', () => {
  expect(make(pastor).trainer.reply(fenOf('e4'))).toBe('e5')
  expect(make(morra).trainer.reply(fenOf('e4'))).toBe('c5')
})

it('a veces cae y a veces no, y entonces decide el motor', () => {
  expect(make(pastor).trainer.reply(fenOf('e4 e5 Bc4 Nc6 Qh5'))).toBe('Nf6')
  expect(make(pastor, 0.9).trainer.reply(fenOf('e4 e5 Bc4 Nc6 Qh5'))).toBeUndefined()
})

it('dice cómo entrar y avisa cuando el rival falla', () => {
  const { trainer } = make(pastor)
  expect(trainer.tip(fenOf(''))).toEqual({ kind: 'entrar', id: 'pastor', san: 'e4', path: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5'], fresh: false })
  // Llegando por otro orden de jugadas también lo ve.
  expect(trainer.tip(fenOf('e4 e5 Qh5 Nc6 Bc4 Nf6'))).toMatchObject({ kind: 'ahora', id: 'pastor', san: 'Qxf7#', fresh: true })
  expect(trainer.tip(fenOf('d4 d5'))).toBeUndefined()
  expect(trainer.alive(fenOf('e4'))).toEqual(['pastor', 'morra'])
})

it('anota una vez cada ocasión: aprovechada, perdida o resuelta de otra forma igual de buena', () => {
  const ready = fenOf('e4 e5 Bc4 Nc6 Qh5 Nf6')
  const missed = make(pastor)
  expect(missed.trainer.played(ready, 'Nc3')).toBe('fuera')
  missed.trainer.judged('grave')
  missed.trainer.played(ready, 'Qxf7#', true)
  expect(missed.log).toEqual([['pastor', false]])

  const taken = make(pastor)
  expect(taken.trainer.played(fenOf('e4 e5'), 'Bc4')).toBe('entrar')
  expect(taken.trainer.played(ready, 'Qxf7#', true)).toBe('dentro')
  expect(taken.log).toEqual([['pastor', true]])

  const other = make(pastor)
  other.trainer.played(ready, 'Bxf7+')
  other.trainer.judged('buena')
  expect(other.log).toEqual([['pastor', true]])
})
