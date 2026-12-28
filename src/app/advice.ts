import { Chess, DEFAULT_POSITION } from 'chess.js'
import { explainMove } from '../domain/explain'
import { verdict } from '../domain/judge'
import type { Analysis } from '../infra/engine'

type Analyse = (fen: string, nodes?: number, multipv?: number) => Promise<Analysis>
export interface Advice {
  san: string; from: string; to: string; why: string
  /** Puntuación para ti. */
  score: number
  /** Continuación probable tras la jugada. */
  line: string[]
  /** El rival acaba de cometer un error claro. */
  slip: boolean
  gambit: boolean
  /** Otras jugadas casi tan buenas, de mejor a peor. */
  others: { san: string; why: string; score: number }[]
}

/** Un gambito cuesta algo de evaluación; por encima de esto ya es un error. */
const GAMBIT_COST = 120
const CHOICES = 3
/** Repartidos entre las tres jugadas. */
const CHOICES_NODES = 300_000

/** Qué jugar ahora: la jugada del gambito si es sana y, si no, la del motor. `start`: posición de la que parten las jugadas. */
export async function advise(moves: string[], gambitMove: string | undefined, analyse: Analyse, start = DEFAULT_POSITION): Promise<Advice> {
  const game = new Chess(start)
  let before = game.fen()
  for (const san of moves) {
    before = game.fen()
    game.move(san)
  }
  const fen = game.fen()
  const now = await analyse(fen, CHOICES_NODES, CHOICES)
  const kind = moves.length ? verdict((await analyse(before)).score + now.score) : 'buena'
  const slip = kind === 'error' || kind === 'grave'

  const best = new Chess(fen).move(now.best)
  let pick = best
  let { score, line = [] } = now
  if (gambitMove && gambitMove !== best.san && !slip) {
    const move = new Chess(fen).move(gambitMove)
    const reply = await analyse(move.after)
    if (now.score + reply.score <= GAMBIT_COST) {
      pick = move
      score = -reply.score
      line = [move.lan, ...(reply.line ?? [])]
    }
  }
  const others = (now.candidates ?? [])
    .filter((c) => ['buena', 'imprecisa'].includes(verdict(now.score - c.score)))
    .map((c) => ({ san: new Chess(fen).move(c.move).san, score: c.score }))
    .filter((c) => c.san !== pick.san)
    .map((c) => ({ ...c, why: explainMove(fen, c.san) }))
  const next = new Chess(fen)
  return {
    san: pick.san, from: pick.from, to: pick.to, why: explainMove(fen, pick.san), score, slip, gambit: pick.san === gambitMove, others,
    line: line.slice(0, 5).map((uci) => next.move(uci).san).slice(1),
  }
}
