import { Chess } from 'chess.js'
import { expect, it } from 'vitest'
import { chancesAt, openingReply } from './finder'
import { Trainer } from '../domain/training'
import { findCard, pack, situationOf, starters } from './plays'
import { core, findGroup, groups, mainLines, mates } from './repertoire'

const cards = pack.map((p) => findCard(p.id)!)

it('todo el grupo inicial existe, y ningún nombre de mate choca con un gambito', () => {
  expect(cards.map((c) => c?.id)).toEqual(pack.map((p) => p.id))
  expect(starters).toEqual([
    'queens-gambit', 'bullet-caro', 'vienna-gambit', 'Mate del pastor', 'Mate de Légal',
    'Mate ahogado de la Siciliana', 'Mate ahogado de la Caro-Kann', 'indian-defense-budapest-gambit',
  ])
  expect(mates.filter((m) => groups.some((g) => g.id === m.name))).toEqual([])
  expect(new Set(cards.map(situationOf))).toEqual(new Set([
    'Si responde 1…e5', 'Si responde 1…c5 (Siciliana)', 'Si responde 1…e6 (Francesa)', 'Si responde 1…c6 (Caro-Kann)',
    'Si responde 1…d5 (Escandinava)', 'Si abre 1.e4', 'Si abre 1.d4', 'Si abres 1.d4',
  ]))
})

it('cada apertura principal tiene una sola respuesta por posición y sus castigos ganan lo que dicen', () => {
  const value: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
  for (const { id, traps } of core) {
    const { side, lines, entry } = findCard(id)!
    const answers = new Map<string, string>()
    for (const { moves, offered, slip } of lines) {
      const game = new Chess()
      for (const san of moves.split(' ')) {
        const at = game.fen().split(' ').slice(0, 4).join(' ')
        if (game.turn() === side) {
          expect(answers.get(at) ?? san, `${moves}: ${at}`).toBe(san)
          answers.set(at, san)
        }
        expect(game.move(san).san, moves).toBe(san)
      }
      expect(game.turn(), `${moves} acaba con tu jugada`).not.toBe(side)
      expect(moves.split(' ')[offered - 1], moves).toBe(entry.at(-1))
      if (slip !== undefined) expect([slip % 2 ? 'b' : 'w', slip < moves.split(' ').length - 1], moves).toEqual([side === 'w' ? 'b' : 'w', true])
      const trap = traps.find((t) => t.moves === moves)
      if (trap) expect(game.board().flat().reduce((n, p) => n + (p ? (p.color === side ? 1 : -1) * value[p.type] : 0), 0), trap.name).toBe(trap.gain)
    }
    expect(mainLines(findGroup(id)!).length, id).toBeGreaterThan(10)
  }
})

it('siguiendo los consejos se llega a cada jugada y, si el rival falla, se aprovecha', () => {
  for (const target of cards) {
    const log: [string, boolean][] = []
    const trainer = new Trainer(cards, target, (id, taken) => log.push([id, taken]), () => 0)
    const game = new Chess()
    let entered = false
    for (let i = 0; i < 40; i++) {
      const mine = game.turn() === target.side
      const tip = mine ? trainer.tip(game.fen()) : undefined
      const san = mine ? tip?.san : trainer.reply(game.fen())
      if (!san) break
      if (tip?.kind === 'entrar' && tip.path.length === 1 && tip.id === target.id || tip?.kind === 'ahora') entered = true
      const fen = game.fen()
      game.move(san)
      if (mine) trainer.played(fen, san, game.isCheckmate())
    }
    expect(entered, target.id).toBe(true)
    if (target.lines.some((l) => l.slip !== undefined)) expect(log, target.id).toContainEqual([target.id, true])
  }
})

it('en partida sale lo urgente primero y tus jugadas por delante', () => {
  const at = (moves: string, side: 'w' | 'b', mine?: string[]) => {
    const game = new Chess()
    for (const san of moves.split(' ').filter(Boolean)) game.move(san)
    const chances = chancesAt(game.fen(), side, mine)
    for (const c of chances) expect(() => new Chess(game.fen()).move(c.san)).not.toThrow()
    return chances
  }
  expect(at('', 'w')).toHaveLength(4)
  expect(at('e4 e5 Bc4 Nc6 Qh5 Nf6', 'w')[0]).toMatchObject({ kind: 'mate', san: 'Qxf7#', steps: 1 })
  expect(at('e4 e5', 'w', ['kings-gambit'])[0]).toMatchObject({ id: 'kings-gambit', kind: 'ahora', san: 'f4' })
  expect(at('e4 e5', 'w', ['danish-gambit']).findIndex((c) => c.id === 'danish-gambit')).toBeGreaterThanOrEqual(0)
  expect(at('', 'w', ['queens-gambit'])[0]).toMatchObject({ id: 'queens-gambit', san: 'd4' })
  // El grupo principal dice lo mismo en partida que en el entrenador.
  expect(at('e4 e5 Nc3 Nc6', 'w', ['vienna-gambit']).find((c) => c.id === 'vienna-gambit')?.san).toBe('Bc4')
  expect(at('e4', 'b', ['bullet-caro']).find((c) => c.id === 'bullet-caro')).toMatchObject({ kind: 'luego', san: 'c6' })
  expect(at('e4 c6 d4 d5 e5', 'b', ['bullet-caro']).find((c) => c.id === 'bullet-caro')).toMatchObject({ kind: 'dentro', san: 'Bf5' })
  expect(at('e4', 'b').some((c) => c.id === 'bullet-caro')).toBe(false)
  expect(at('a3 a6 h3 h6 a4 a5 h4 h5 Ra3 Ra6 Rhh3 Rhh6', 'w')).toEqual([])
})

it('el rival de «En partida» abre con teoría, deja salir gambitos y solo el flojo cae en mates', () => {
  const after = (moves: string) => {
    const game = new Chess()
    for (const san of moves.split(' ').filter(Boolean)) game.move(san)
    return game.fen()
  }
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const count = (fen: string, side: 'w' | 'b', weak: boolean) => {
    const seen: Record<string, number> = {}
    for (let i = 0; i < 300; i++) {
      const san = openingReply(fen, side, weak, random) ?? 'motor'
      seen[san] = (seen[san] ?? 0) + 1
    }
    return seen
  }
  const reply = count(after('e4'), 'w', true)
  expect(reply.e5).toBeGreaterThan(reply.c5)
  expect(reply.c5).toBeGreaterThan(20)
  const trap = after('e4 e5 Bc4 Nc6 Qh5')
  expect(count(trap, 'w', true).Nf6).toBeGreaterThan(100)
  expect(count(trap, 'w', true).motor).toBeGreaterThan(100)
  expect(count(trap, 'w', false)).toEqual({ motor: 300 })
})
