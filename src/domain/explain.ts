import { Chess, type Move, type PieceSymbol } from 'chess.js'

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const NAME: Record<PieceSymbol, string> = { p: 'el peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama', k: 'el rey' }

const join = (items: string[]) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`

/** Mate que darías si el rival pasara el turno. */
export function mateThreat(after: Chess, me: 'w' | 'b'): string | undefined {
  if (after.inCheck()) return
  const [board, , castling] = after.fen().split(' ')
  return new Chess(`${board} ${me} ${castling} - 0 1`).moves().find((san) => san.endsWith('#'))
}

/** Blancos que duelen de la pieza movida: valen más que ella o nadie los defiende. */
const targetsOf = (after: Chess, m: Move) => after.board().flat().filter((p) => !!p && p.color !== m.color && p.type !== 'k'
  && after.attackers(p.square, m.color).includes(m.to)
  && (VALUE[p.type] > VALUE[m.piece] || !after.isAttacked(p.square, after.turn())))

/** Blancos de un doble: piezas, y el rey si está en jaque. */
export const forks = (after: Chess, m: Move) => [...targetsOf(after, m).filter((p) => p!.type !== 'p').map((p) => p!.square), ...(after.inCheck() ? ['rey'] : [])]

/** Para qué sirve una jugada, en palabras: qué se lleva, a quién ataca o qué prepara. */
export function explainMove(fen: string, input: string): string {
  const m = new Chess(fen).move(input)
  const after = new Chess(m.after)
  if (after.isCheckmate()) return 'Es jaque mate.'
  const text: string[] = []
  if (m.captured) {
    const prize = NAME[m.captured]
    const recaptured = after.moves({ verbose: true }).some((reply) => reply.to === m.to)
    text.push(!recaptured ? `Te comes ${prize} de ${m.to} gratis.`
      : VALUE[m.captured] < VALUE[m.piece] ? `Entregas ${NAME[m.piece]} por ${prize} de ${m.to}: es un sacrificio.`
      : VALUE[m.captured] === VALUE[m.piece] ? `Cambias ${NAME[m.piece]} por ${prize} de ${m.to}.`
      : `Ganas ${prize} de ${m.to} a cambio de ${NAME[m.piece]}.`)
  }
  if (after.inCheck()) text.push('Das jaque.')
  const mate = mateThreat(after, m.color)
  if (mate) text.push(`Amenazas mate con ${mate}.`)
  const targets = targetsOf(after, m)
  if (targets.length) text.push(`Atacas ${join(targets.map((p) => `${NAME[p!.type]} de ${p!.square}`))}.`)
  if (text.length) return text.join(' ')
  if (m.isKingsideCastle() || m.isQueensideCastle()) return 'Pones el rey a salvo y activas la torre.'
  if ('nb'.includes(m.piece) && m.from[1] === (m.color === 'w' ? '1' : '8')) return 'Desarrollas una pieza. Aún no hay nada que atacar.'
  if (m.piece === 'p' && 'cdef'.includes(m.to[0])) return 'Peleas por el centro.'
  return 'Mejora tu posición. Aún no hay nada que atacar.'
}
