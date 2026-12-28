import { Chess, DEFAULT_POSITION } from 'chess.js'
import { expect, it } from 'vitest'
import { buildFen, put } from './setup'

const START = DEFAULT_POSITION.split(' ')[0]
const KINGS = '4k3/8/8/8/8/8/8/4K3'
const error = (board: string, turn: 'w' | 'b' = 'w') => (buildFen(board, turn) as { error?: string }).error

it('pone, quita y mueve el rey sin duplicarlo', () => {
  expect(put(KINGS, 'd4', 'Q')).toBe('4k3/8/8/8/3Q4/8/8/4K3')
  expect(put(put(KINGS, 'd4', 'Q'), 'd4')).toBe(KINGS)
  expect(put(KINGS, 'g1', 'K')).toBe('4k3/8/8/8/8/8/8/6K1')
  expect(put(KINGS, 'e1', 'q')).toBe('4k3/8/8/8/8/8/8/4q3')
})
it('da una posición jugable con su turno y sus enroques', () => {
  expect(buildFen(START, 'w')).toEqual({ fen: DEFAULT_POSITION })
  expect(buildFen('r3k3/8/8/8/8/8/8/4K2R', 'b')).toEqual({ fen: 'r3k3/8/8/8/8/8/8/4K2R b Kq - 0 1' })
  expect(buildFen('r2k4/8/8/8/8/8/8/R4K1R', 'w')).toEqual({ fen: 'r2k4/8/8/8/8/8/8/R4K1R w - - 0 1' })
  expect(() => new Chess((buildFen(KINGS, 'b') as { fen: string }).fen)).not.toThrow()
})
it('rechaza lo que tumbaría al motor y dice por qué', () => {
  expect(error('8/8/8/8/8/8/8/4K3')).toContain('rey negro')
  expect(error('4k3/8/8/8/8/8/8/K3K3')).toContain('rey blanco')
  expect(error('4k2P/8/8/8/8/8/8/4K3')).toContain('peones')
  expect(error('4k3/pppppppp/p7/8/8/8/8/4K3')).toContain('demasiados peones')
  expect(error('4k3/8/8/8/QQQQQQQQ/QQQQQQQQ/8/4K3')).toContain('demasiadas piezas')
  expect(error('4k3/8/8/8/8/PPPPPPP1/QQQ5/4K3')).toContain('demasiadas piezas')
  expect(error('4k3/8/8/8/8/PPPPPPP1/QQ6/4K3')).toBeUndefined()
  expect(error('4k3/8/8/8/8/8/4Q3/4K3', 'w')).toContain('negras están en jaque')
  expect(error('4k3/8/8/8/8/8/4Q3/4K3', 'b')).toBeUndefined()
  expect(error('8/8/8/3kK3/8/8/8/8')).toContain('jaque')
  for (const junk of ['', 'hola', 'kK', '4k3/8/8/4K3', '4k4/8/8/8/8/8/8/4K3']) expect(error(junk), junk).toBeTruthy()
})
