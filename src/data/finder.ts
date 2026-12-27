import { buildFinder } from '../domain/finder'
import { gambitsIn } from '../domain/usage'
import { groups, worthPlaying, type Side } from './repertoire'

let finder: ReturnType<typeof buildFinder> | undefined
const losing = new Set(groups.filter((g) => !worthPlaying(g)).map((g) => g.id))
const rank = new Map(groups.map((g, i) => [g.id, i]))
/** Más allá ya no empieza ningún gambito del repertorio. */
const MAX_PLIES = 30

/** El índice se construye en el primer uso. */
const findAll: ReturnType<typeof buildFinder> = (...args) => (finder ??= buildFinder(groups.filter((g) => g.gambit)))(...args)

/** Busca gambitos por posición, sin los que salen perdiendo. */
export const findGambits = (fen: string, side: Side) => findAll(fen, side, (id) => !losing.has(id))

/** Gambitos que ofreciste en una partida, incluidos los que salen perdiendo. */
export const gambitsPlayed = (moves: string[], side: Side) => gambitsIn(moves.slice(0, MAX_PLIES), side, findAll, (id) => rank.get(id)!)
