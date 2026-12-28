import { Chess, type Move } from 'chess.js'
import { forks, mateThreat, VALUE } from './explain'
import type { Verdict } from './judge'

export type Grade = 'brillante' | 'gran' | 'mejor' | 'excelente' | 'buena' | 'teoria' | 'truco' | 'imprecisa' | 'error' | 'omision' | 'grave'

/** Las clases de Chess.com, de mejor a peor. `level`: el veredicto corto que le corresponde. */
export const GRADES: Record<Grade, { name: string; what: string; level: Verdict }> = {
  brillante: { name: 'Brillante', what: 'Entregas material a propósito y sales bien.', level: 'buena' },
  gran: { name: 'Gran jugada', what: 'Era la única que te mantenía en la partida o te la ganaba.', level: 'buena' },
  mejor: { name: 'Mejor jugada', what: 'La que elige el motor.', level: 'buena' },
  excelente: { name: 'Excelente', what: 'Casi tan buena como la mejor.', level: 'buena' },
  buena: { name: 'Buena', what: 'Correcta, aunque había algo un poco mejor.', level: 'buena' },
  teoria: { name: 'De libro', what: 'Es teoría de aperturas.', level: 'buena' },
  truco: { name: 'Con truco', what: 'No es la mejor, pero pone una trampa que el rival tiene que ver.', level: 'buena' },
  imprecisa: { name: 'Imprecisión', what: 'Pierdes un poco de ventaja.', level: 'imprecisa' },
  error: { name: 'Error', what: 'Empeora bastante tu posición.', level: 'error' },
  omision: { name: 'Oportunidad perdida', what: 'El rival falló o tenías mate, y lo dejaste pasar.', level: 'error' },
  grave: { name: 'Error grave', what: 'Regala una pieza, la ventaja o la partida.', level: 'grave' },
}

/** Curva pública de Lichess. La de Chess.com no se publica y cambia con el Elo: el resultado es parecido, no idéntico. */
const winChance = (cp: number) => 1 / (1 + Math.exp(-0.00368208 * cp))

/** Probabilidad perdida con la que empieza cada clase, según la ayuda de Chess.com. */
const CUTS = { buena: 0.02, imprecisa: 0.05, error: 0.1, grave: 0.2 }
/** Chess.com no da cifras para estas: se queda corto antes que regalar símbolos. */
const HOLDING = 0.45
const WINNING = 0.65
const CRUSHING = 0.9
const ONLY_MOVE = 0.15
/** Una pieza por un peón ya es entregar material. */
const SACRIFICE = 2

/** El rival acaba de fallar: tu posición, vista desde tu lado, mejoró de golpe con su jugada. */
export const lifted = (was: number | undefined, now: number) => was !== undefined && winChance(now) - winChance(was) >= CUTS.error

const captures = (fen: string) => new Chess(fen).moves({ verbose: true }).filter((m) => m.captured)

/** Material que gana quien mueve si se cambia todo en una casilla, empezando por la pieza más barata. */
function exchange(fen: string, square: string): number {
  const [first] = captures(fen).filter((m) => m.to === square).sort((a, b) => VALUE[a.piece] - VALUE[b.piece])
  return first ? Math.max(0, VALUE[first.captured!] - exchange(first.after, square)) : 0
}

/** Material que quedas debiendo: lo mejor que puede comerse el rival menos lo que acabas de comer. */
function owed(m: Move): number {
  const squares = new Set(captures(m.after).filter((c) => c.captured !== 'p').map((c) => c.to))
  return Math.max(0, ...[...squares].map((s) => exchange(m.after, s))) - (m.captured ? VALUE[m.captured] : 0)
}

/** Entregas material pudiendo no hacerlo. Con un doble encima, perder la pieza no es sacrificarla. */
function isSacrifice(m: Move): boolean {
  return owed(m) >= SACRIFICE && new Chess(m.before).moves({ verbose: true }).some((other) => owed(other) <= 0)
}

/** Lo que tendría que ver el rival: una entrega, un mate o un doble. */
function trickOf(m: Move): string | undefined {
  if (isSacrifice(m)) return 'entrega'
  const after = new Chess(m.after)
  return mateThreat(after, m.color) ? 'mate' : forks(after, m).length > 1 ? 'doble' : undefined
}

interface Judged {
  fen: string
  /** Jugada hecha y la del motor, en coordenadas. */
  played: string; best: string
  /** Puntuaciones desde quien mueve: con la mejor, con la segunda (si hay) y tras lo jugado. */
  before: number; second?: number; after: number
  /** Casilla a la que movió el rival. */
  last?: string
  /** El rival acababa de fallar. */
  slip?: boolean
  book?: boolean
}

/** Clasifica una jugada como en la revisión de Chess.com. */
export function gradeMove({ fen, played, best, before, second, after, last, slip, book }: Judged): Grade {
  const game = new Chess(fen)
  const m = game.move(played)
  if (game.isCheckmate()) return 'mejor'
  const top = m.lan === best
  // Son dos búsquedas distintas: repetir la mejor no pierde nada aunque los números bailen.
  const loss = top ? 0 : Math.max(0, winChance(before) - winChance(after))
  const holds = winChance(after) >= HOLDING
  // Antes que la teoría: entregar la dama en el mate de Légal es de libro, pero merece verse.
  if (loss <= CUTS.buena && holds && second !== undefined && winChance(second) < CRUSHING && isSacrifice(m)) return 'brillante'
  if (book && loss < CUTS.error) return 'teoria'
  // Un mate en una que se escapa duele aunque sigas ganando; si sigue habiendo mate, no. Si quedas perdiendo, es peor que eso.
  if (!top && holds && after < 10000 && new Chess(fen).moves().some((san) => san.endsWith('#'))) return 'omision'

  if (loss <= CUTS.buena) {
    // Recapturar, cambiar, comer lo regalado o salir de un jaque se ve solo.
    const obvious = m.captured && (m.to === last || owed(m) <= 0)
    const only = second !== undefined && winChance(before) - winChance(second) >= ONLY_MOVE
    if (top && holds && only && !obvious && !new Chess(fen).inCheck()) return 'gran'
    return top ? 'mejor' : 'excelente'
  }
  if (loss < CUTS.error) {
    const trick = holds && winChance(before) < CRUSHING ? trickOf(m) : undefined
    // shortcut: Chess.com mira además si la juega poca gente de tu nivel; sin esos datos no se puede.
    if (trick && !(m.captured && m.to === last) && trick !== trickOf(new Chess(fen).move(best))) return 'truco'
    return loss <= CUTS.imprecisa ? 'buena' : 'imprecisa'
  }
  if (slip && winChance(before) >= WINNING && holds) return 'omision'
  return loss <= CUTS.grave ? 'error' : 'grave'
}
