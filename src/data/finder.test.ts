import { Chess } from 'chess.js'
import { expect, it } from 'vitest'
import { findMates } from './finder'
import type { Side } from './repertoire'

const search = (moves: string, side: Side) => {
  const game = new Chess()
  for (const san of moves.split(' ').filter(Boolean)) game.move(san)
  return findMates(game.fen(), side)
}
const get = (moves: string, side: Side, name: string) => search(moves, side).find((m) => m.id === name)

it('ve venir el mate, avisa cuando el rival falla y lo da', () => {
  expect(get('e4 e5 Bc4 Nc6', 'w', 'Mate del pastor')).toMatchObject({ ready: false, path: ['Qh5', 'Nf6', 'Qxf7#'] })
  expect(get('e4 e5 Bc4 Nc6 Qh5 Nf6', 'w', 'Mate del pastor')).toMatchObject({ ready: true, remaining: 1, next: ['Qxf7#'] })
})
it('reconoce el mate por otro orden de jugadas', () => {
  expect(get('e4 e5 Qh5 Nc6 Bc4 Nf6', 'w', 'Mate del pastor')).toMatchObject({ ready: true, next: ['Qxf7#'] })
})
it('solo propone mates de tu color y los más cercanos primero', () => {
  expect(get('f3 e5 g4', 'w', 'Mate del loco')).toBeUndefined()
  const left = search('e4 e5', 'w').map((m) => m.remaining)
  expect(left).toEqual(left.toSorted((a, b) => a - b))
})
it('no propone nada con el mate ya dado o si el rival se defiende', () => {
  expect(search('f3 e5 g4 Qh4#', 'b')).toEqual([])
  expect(search('e4 e5 Bc4 Nc6 Qh5 g6', 'w')).toEqual([])
})
it('esconde el mate de un gambito perdedor hasta que el rival ya ha fallado', () => {
  expect(get('d4 e5', 'b', 'Mate del Englund')).toBeUndefined()
  expect(get('d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3', 'b', 'Mate del Englund')).toMatchObject({ ready: true })
})
