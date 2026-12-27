import { Chess } from 'chess.js'
import type { Match } from './finder'
import type { Card } from './srs'

type Side = 'w' | 'b'
/** `libre`: metida a mano en "En partida"; `real`: importada en "Mis partidas". */
export type Where = 'bot' | 'libre' | 'real'
export type Result = 'win' | 'draw' | 'loss'
export interface Use { key: string; gambit: string; where: Where; at: number; result?: Result }
export interface Row {
  id: string; practice: number; clean: number
  used: Record<Where, number>; total: number
  results: Record<Result, number>
}

/** Gambitos que ofreciste en una partida, en orden. Si dos coinciden en la posición cuenta el más conocido. */
export function gambitsIn(moves: string[], side: Side, find: (fen: string, side: Side) => { matches: Match[] }, rank: (id: string) => number): string[] {
  const game = new Chess()
  const seen = new Set<string>()
  const found: string[] = []
  for (const san of moves) {
    game.move(san)
    const fresh = find(game.fen(), side).matches.filter((m) => m.remaining <= 0 && !seen.has(m.id)).map((m) => m.id)
    for (const id of fresh) seen.add(id)
    // Solo cuenta al ofrecerlo tú; si aparece tras la jugada del rival es otro nombre de lo mismo.
    if (fresh.length && game.turn() !== side) found.push(fresh.reduce((a, b) => (rank(b) < rank(a) ? b : a)))
  }
  return found
}

/** Cruza lo practicado con lo jugado, de más a menos repetido. */
export function tally(gambits: { id: string; lines: { moves: string }[] }[], cards: Record<string, Card>, traps: Record<string, { seen: number; missed: number }>, uses: Use[]): Row[] {
  return gambits.flatMap(({ id, lines }) => {
    const done = [...lines.map((l) => cards[l.moves]), traps[id]].filter(Boolean)
    const mine = uses.filter((u) => u.gambit === id)
    const practice = done.reduce((n, c) => n + c.seen, 0)
    if (!practice && !mine.length) return []
    const count = (test: (u: Use) => boolean) => mine.filter(test).length
    return [{
      id, practice, clean: practice - done.reduce((n, c) => n + c.missed, 0), total: mine.length,
      used: { bot: count((u) => u.where === 'bot'), libre: count((u) => u.where === 'libre'), real: count((u) => u.where === 'real') },
      results: { win: count((u) => u.result === 'win'), draw: count((u) => u.result === 'draw'), loss: count((u) => u.result === 'loss') },
    }]
  }).sort((a, b) => b.practice + b.total - a.practice - a.total)
}
