import { Chess } from 'chess.js'
import { expect, it } from 'vitest'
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
