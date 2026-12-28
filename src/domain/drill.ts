import { Chess } from 'chess.js'

export type Puzzle = [id: string, fen: string, moves: string, rating: number, themes: string, opening: string]

/** Temas para practicar: `tags` son las etiquetas de Lichess; `opposition` la pone nuestro generador. */
export const THEMES = [
  { id: 'doble', name: 'Dobles (forks)', tags: ['fork'], idea: 'Una sola pieza ataca dos cosas a la vez y el rival solo puede salvar una.' },
  { id: 'clavada', name: 'Clavadas', tags: ['pin'], idea: 'Una pieza no puede moverse, o no debe, porque detrás hay otra más valiosa.' },
  { id: 'enfilada', name: 'Enfiladas', tags: ['skewer'], idea: 'Atacas una pieza valiosa que, al apartarse, deja a tiro la de detrás.' },
  { id: 'descubierta', name: 'Descubiertas', tags: ['discoveredAttack', 'discoveredCheck', 'doubleCheck'], idea: 'Mueves una pieza y abres el ataque de la que tenía detrás.' },
  { id: 'desviación', name: 'Desviar y atraer', tags: ['deflection', 'attraction'], idea: 'Obligas a una pieza a dejar su puesto o a ir a una mala casilla.' },
  { id: 'pieza atrapada', name: 'Atrapar una pieza', tags: ['trappedPiece'], idea: 'La pieza atacada no tiene ninguna casilla segura.' },
  { id: 'oposición', name: 'Oposición (finales)', tags: ['opposition'], idea: 'Reyes frente a frente con una casilla en medio: quien tiene que mover debe ceder el paso.' },
  { id: 'combinada', name: 'Secuencias combinadas', tags: [], idea: 'Tres jugadas o más que juntan varios temas, como un doble que aprovecha una clavada.' },
]

/** Temas que aparecen en un ejercicio. */
export const motifsOf = (p: Puzzle): string[] =>
  THEMES.filter((t) => t.tags.some((tag) => p[4].split(' ').includes(tag))).map((t) => t.id)

export const inTheme = (p: Puzzle, id: string): boolean =>
  id === 'combinada' ? p[2].split(' ').length >= 6 && motifsOf(p).length >= 2 : motifsOf(p).includes(id)

/** La solución incluye una jugada de rey, sin capturar ni ser forzada, que deja los reyes frente a frente. */
export function takesOpposition(fen: string, moves: string): boolean {
  const game = new Chess(fen)
  return moves.split(' ').some((uci, i) => {
    const choices = game.moves().length
    const move = game.move(uci)
    if (i % 2 === 0 || move.piece !== 'k' || move.captured || choices === 1) return false
    const [rival] = game.findPiece({ type: 'k', color: game.turn() })
    const files = Math.abs(move.to.charCodeAt(0) - rival.charCodeAt(0))
    const ranks = Math.abs(+move.to[1] - +rival[1])
    return files + ranks === 2 && files !== ranks
  })
}

/** Un reto: posición y jugadas válidas. `line` alterna tus jugadas con las del rival. */
export interface Task { id: string; name?: string; fen: string; last?: [string, string]; line: string[]; accepted?: string[] }
export type TaskSource = (score: number, used: Set<string>) => Task | undefined

const pick = <T>(items: T[]): T | undefined => items[Math.floor(Math.random() * items.length)]

/** Capturas legales de piezas (no peones) que el rival no puede recapturar. */
export function freeCaptures(fen: string): string[] {
  return new Chess(fen).moves({ verbose: true })
    .filter((m) => m.captured && m.captured !== 'p'
      && !new Chess(m.after).moves({ verbose: true }).some((reply) => reply.to === m.to))
    .map((m) => m.lan)
}

/** En los datos de Lichess la primera jugada es del rival y plantea el problema. */
function toTask([id, fen, moves]: Puzzle): Task {
  const [first, ...line] = moves.split(' ')
  const game = new Chess(fen)
  const move = game.move(first)
  return { id, fen: game.fen(), last: [move.from, move.to], line }
}

export function mateInOne(puzzles: Puzzle[]): TaskSource {
  const pool = puzzles.filter((p) => p[4].split(' ').includes('mateIn1') && p[3] < 1300)
  return (_, used) => {
    const puzzle = pick(pool.filter((p) => !used.has(p[0])))
    return puzzle && toTask(puzzle)
  }
}

export function freePiece(puzzles: Puzzle[]): TaskSource {
  return (_, used) => {
    // Cerca de la mitad de las posiciones sirve; 60 intentos sobran.
    for (let i = 0; i < 60; i++) {
      const puzzle = pick(puzzles)
      if (!puzzle || used.has(puzzle[0])) continue
      const task = toTask(puzzle)
      const accepted = freeCaptures(task.fen)
      if (accepted.length) return { ...task, line: [accepted[0]], accepted }
    }
  }
}

/** Táctica que empieza fácil y sube con cada acierto. */
export function risingTactics(puzzles: Puzzle[]): TaskSource {
  return (score, used) => {
    const target = 550 + score * 50
    const fresh = puzzles.filter((p) => !used.has(p[0]))
    const near = fresh.filter((p) => Math.abs(p[3] - target) <= 120)
    const puzzle = pick(near) ?? fresh.at(-1)
    return puzzle && toTask(puzzle)
  }
}

/** Aperturas de memoria desde la primera jugada. Cuando se acaban, vuelven a salir. */
export function openingRun(lines: { id: string; name: string; side: 'w' | 'b'; moves: string }[]): TaskSource {
  return (_, used) => {
    const { id, name, side, moves } = (pick(lines.filter((l) => !used.has(l.id))) ?? pick(lines))!
    const game = new Chess()
    for (const san of moves.split(' ')) game.move(san)
    const played = game.history({ verbose: true })
    const [first] = played
    return side === 'w'
      ? { id, name, fen: first.before, line: played.map((m) => m.lan) }
      : { id, name, fen: first.after, last: [first.from, first.to], line: played.slice(1).map((m) => m.lan) }
  }
}

/** Cómo llegar de la casilla tocada a la pedida, según el lado desde el que miras. */
export function squareHint(touched: string, wanted: string, side: 'w' | 'b'): string {
  const flip = side === 'w' ? 1 : -1
  const right = (wanted.charCodeAt(0) - touched.charCodeAt(0)) * flip
  const up = (+wanted[1] - +touched[1]) * flip
  const steps = [right && `${Math.abs(right)} a la ${right > 0 ? 'derecha' : 'izquierda'}`, up && `${Math.abs(up)} hacia ${up > 0 ? 'arriba' : 'abajo'}`]
  return `Tocaste ${touched}. ${wanted} está ${steps.filter(Boolean).join(' y ')}.`
}

export const randomSquare = (previous?: string): string => {
  const square = 'abcdefgh'[Math.floor(Math.random() * 8)] + (1 + Math.floor(Math.random() * 8))
  return square === previous ? randomSquare(previous) : square
}
