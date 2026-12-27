import { Chess } from 'chess.js'

export type Puzzle = [id: string, fen: string, moves: string, rating: number, themes: string, opening: string]

/** Un reto: posición y jugadas válidas. `line` alterna tus jugadas con las del rival. */
export interface Task { id: string; fen: string; last?: [string, string]; line: string[]; accepted?: string[] }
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
