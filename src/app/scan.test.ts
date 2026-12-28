import { Chess } from 'chess.js'
import { expect, it, vi } from 'vitest'
import { judgeMove, parseGames } from '../domain/report'
import { Scan } from './scan.svelte'

const pgn = (white: string, black: string, result: string, moves: string, extra = '') =>
  `[Event "Live Chess"]\n[White "${white}"]\n[Black "${black}"]\n[Result "${result}"]\n[UTCDate "2026.12.01"]\n${extra}\n${moves} ${result}`
const LONG = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Bc5 5. O-O d6'
const clocked = (san: string) => san.split(' ').map((m) => (/^\d/.test(m) ? m : `${m} {[%clk 0:02:59.5]}`)).join(' ')

it('lee varias partidas, deduce tu usuario y conserva el reloj', () => {
  const text = [pgn('Ana', 'Leo', '1-0', clocked(LONG)), pgn('Eva', 'Ana', '1-0', LONG)].join('\r\n\r\n')
  const { user, games, skipped } = parseGames(text)
  expect([user, skipped]).toEqual(['ana', 0])
  expect(games.map((g) => [g.side, g.result, g.clocks.length])).toEqual([['w', 'win', 10], ['b', 'loss', 0]])
  expect(games[0].clocks[0]).toBe(179.5)
})

it('omite variantes, cortas y rotas; no adivina con una sola partida', () => {
  const text = [
    pgn('Ana', 'Leo', '1-0', LONG, '[Variant "Chess960"]\n'), pgn('Ana', 'Leo', '1-0', '1. e4 e5'),
    pgn('Ana', 'Leo', '1-0', '1. e4 Ke5'), pgn('Ana', 'Leo', '0-1', LONG),
  ].join('\n\n')
  expect(parseGames(text, 'ANA')).toMatchObject({ skipped: 3, games: [{ side: 'w', result: 'loss' }] })
  expect(parseGames(pgn('Ana', 'Leo', '0-1', LONG)).user).toBeUndefined()
  expect(parseGames('hola').games).toEqual([])
})

it('no acepta enlaces de otros sitios', () => {
  const [game] = parseGames(pgn('Ana', 'Leo', '1-0', LONG, '[Link "javascript:alert(1)"]\n'), 'ana').games
  expect(game.link).toBeUndefined()
})

it('clasifica los errores', () => {
  const fen = '4k3/8/8/3r4/8/8/8/3QK3 w - - 0 1'
  const after = (san: string) => { const g = new Chess(fen); g.move(san); return g.fen() }
  const base = { fen, best: 'd1d5', before: 900 }
  expect(judgeMove({ ...base, after: after('Qd4'), reply: 'd5d4', replyScore: 500 })?.kind).toBe('regalo')
  expect(judgeMove({ ...base, after: after('Qe2+'), reply: 'e8d8', replyScore: 0 })?.kind).toBe('gratis')
  expect(judgeMove({ ...base, after: after('Qe2+'), reply: 'e8d8', replyScore: 10000 })?.kind).toBe('mate')
  expect(judgeMove({ ...base, before: 10000, after: after('Qe2+'), reply: 'e8d8', replyScore: 0 })?.kind).toBe('remate')
  expect(judgeMove({ ...base, before: 100, after: after('Qe2+'), reply: 'e8d8', replyScore: 0 })).toBeUndefined()
  expect(judgeMove({ ...base, before: -800, after: after('Qe2+'), reply: 'e8d8', replyScore: 10000 })).toBeUndefined()
})

it('analiza, guarda, detecta gambitos y no repite partidas conocidas', async () => {
  const analyse = vi.fn(async (fen: string) => ({ best: new Chess(fen).moves({ verbose: true })[0].lan, score: 0 }))
  const save = vi.fn()
  const { games } = parseGames(pgn('Ana', 'Leo', '1-0', LONG), 'ana')
  const scan = new Scan(analyse, save)
  await scan.run(games)
  expect(scan.reports[0].evals).toHaveLength(11)
  expect(scan.reports[0].chances).toContainEqual({ id: 'kings-gambit', played: false })
  expect([scan.running, scan.done, scan.total, save.mock.calls.length]).toEqual([false, 11, 11, 1])
  expect(scan.reports[0].graded).toHaveLength(10)
  expect(scan.reports[0].graded![0]).toMatchObject({ san: 'e4', grade: 'teoria' })
  await scan.run(games)
  expect(analyse).toHaveBeenCalledTimes(11)
  // Un informe guardado antes de que hubiera símbolos se vuelve a analizar.
  const old = new Scan(analyse, save, [{ ...scan.reports[0], graded: undefined }])
  await old.run(games)
  expect(old.reports[0].graded).toHaveLength(10)
})
