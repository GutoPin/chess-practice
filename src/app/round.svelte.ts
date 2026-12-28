import { Chess } from 'chess.js'
import { randomSquare, type Task, type TaskSource } from '../domain/drill'
import type { MoveInput } from './session.svelte'

const TICK_MS = 100
const REVEAL_MS = 1500
const REPLY_MS = 250

interface Options {
  seconds: number
  /** Sin origen de retos, la ronda es de coordenadas. */
  source?: TaskSource
  /** Cuenta cada jugada, no solo el reto entero. */
  each?: boolean
  onfinish: (score: number) => void
}

/** Ronda contrarreloj. Con retos hay tres vidas; en coordenadas solo cuenta el tiempo. */
export class Round {
  score = $state(0)
  lives = $state(3)
  left = $state(0)
  over = $state(false)
  square = $state(randomSquare())
  task = $state.raw<Task>()
  /** Tu color en este reto: no cambia mientras responde el rival. */
  side = $state<'w' | 'b'>('w')
  fen = $state('')
  revision = $state(0)
  last = $state<[string, string] | undefined>()
  arrow = $state<[string, string] | undefined>()
  flash = $state<{ square: string; ok: boolean; n: number } | undefined>()
  /** Bloquea la entrada mientras se enseña la solución o responde el rival. */
  busy = $state(false)
  missed = $state<string[]>([])

  private used = new Set<string>()
  private step = 0
  private timer: ReturnType<typeof setInterval>
  private pending: ReturnType<typeof setTimeout> | undefined
  private previous = Date.now()

  constructor(private opts: Options) {
    this.left = opts.seconds * 1000
    if (opts.source) this.nextTask()
    this.timer = setInterval(() => this.tick(), TICK_MS)
  }

  get turn() { return this.fen.split(' ')[1] as 'w' | 'b' }

  dispose() {
    clearInterval(this.timer)
    clearTimeout(this.pending)
  }

  pickSquare(square: string) {
    if (this.over) return
    const ok = square === this.square
    this.mark(square, ok)
    if (!ok) return
    this.score++
    this.square = randomSquare(this.square)
  }

  move(input: MoveInput | string) {
    if (this.over || this.busy || !this.task) return
    const game = new Chess(this.fen)
    let move
    try {
      move = game.move(input)
    } catch {
      this.revision++
      return
    }
    const { line, accepted } = this.task
    const mate = game.isCheckmate()
    if (!mate && !(accepted ?? [line[this.step]]).includes(move.lan)) return this.fail(move.to)

    this.show(game.fen(), [move.from, move.to])
    this.mark(move.to, true)
    this.step += 2
    this.busy = true
    const solved = mate || this.step >= line.length
    if (solved || this.opts.each) this.score++
    this.pending = setTimeout(() => {
      this.busy = false
      if (solved) return this.nextTask()
      const reply = game.move(line[this.step - 1])
      this.show(game.fen(), [reply.from, reply.to])
    }, REPLY_MS)
  }

  private tick() {
    const now = Date.now()
    // El reloj se detiene mientras ves la solución.
    if (!this.arrow) this.left = Math.max(0, this.left - (now - this.previous))
    this.previous = now
    if (!this.left) this.finish()
  }

  private fail(square: string) {
    const solution = this.task!.line[this.step]
    this.missed.push(this.task!.id)
    this.lives--
    this.mark(square, false)
    this.revision++
    this.arrow = [solution.slice(0, 2), solution.slice(2, 4)]
    this.busy = true
    this.pending = setTimeout(() => {
      this.busy = false
      this.arrow = undefined
      if (this.lives) this.nextTask()
      else this.finish()
    }, REVEAL_MS)
  }

  private nextTask() {
    this.task = this.opts.source!(this.score, this.used)
    if (!this.task) return this.finish()
    this.used.add(this.task.id)
    this.step = 0
    this.show(this.task.fen, this.task.last)
    this.side = this.turn
  }

  private show(fen: string, last?: [string, string]) {
    this.fen = fen
    this.last = last
    this.revision++
  }

  private mark(square: string, ok: boolean) {
    this.flash = { square, ok, n: (this.flash?.n ?? 0) + 1 }
  }

  private finish() {
    if (this.over) return
    this.over = true
    this.dispose()
    this.opts.onfinish(this.score)
  }
}
