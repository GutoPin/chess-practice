import { Chess } from 'chess.js'
import { expect, it } from 'vitest'
import { chancesAt, openingReply } from './finder'
import { Trainer } from '../domain/training'
import { findCard, pack, situationOf, starters } from './plays'
import { groups, mates } from './repertoire'

const cards = pack.map((p) => findCard(p.id)!)

it('todo el grupo inicial existe, y ningún nombre de mate choca con un gambito', () => {
  expect(cards.map((c) => c?.id)).toEqual(pack.map((p) => p.id))
  expect(starters.length).toBeGreaterThan(5)
  expect(mates.filter((m) => groups.some((g) => g.id === m.name))).toEqual([])
  expect(new Set(cards.map(situationOf))).toEqual(new Set([
    'Si responde 1…e5', 'Si responde 1…c5 (Siciliana)', 'Si responde 1…e6 (Francesa)', 'Si responde 1…c6 (Caro-Kann)',
    'Si responde 1…d5 (Escandinava)', 'Si abre 1.e4', 'Si abre 1.d4',
  ]))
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
