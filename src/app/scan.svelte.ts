import { Chess } from 'chess.js'
import { findGambits } from '../data/finder'
import { isBook } from '../data/repertoire'
import { gradeMove, lifted } from '../domain/grade'
import { clamp, judgeMove, type Game, type Report } from '../domain/report'
import type { Analysis } from '../infra/engine'

type Analyse = (fen: string) => Promise<Analysis>
const OPENING_PLIES = 14

function chancesIn(game: Game, fens: string[]): Report['chances'] {
  const seen = new Map<string, boolean>()
  for (let ply = 0; ply < Math.min(OPENING_PLIES, game.moves.length); ply++) {
    if ((ply % 2 ? 'b' : 'w') !== game.side) continue
    for (const m of findGambits(fens[ply], game.side).matches) {
      if (m.remaining === 1) seen.set(m.id, seen.get(m.id) || m.next.includes(game.moves[ply]))
    }
  }
  return [...seen].map(([id, played]) => ({ id, played }))
}

export async function scanGame(game: Game, analyse: Analyse, onposition: () => boolean): Promise<Report | undefined> {
  const board = new Chess()
  const fens = [board.fen(), ...game.moves.map((san) => (board.move(san), board.fen()))]
  const results: Analysis[] = []
  for (const fen of fens) {
    if (!onposition()) return
    const at = new Chess(fen)
    results.push(at.isGameOver() ? { best: '', score: at.isCheckmate() ? -10000 : 0 } : await analyse(fen))
  }

  const history = board.history({ verbose: true })
  const graded = history.map(({ san, lan }, ply) => {
    const { best, score, candidates } = results[ply]
    const grade = gradeMove({
      fen: fens[ply], played: lan, best, before: score, second: candidates?.[1]?.score, after: -results[ply + 1].score,
      last: history[ply - 1]?.to, slip: lifted(ply ? -results[ply - 1].score : undefined, score), book: isBook(game.moves.slice(0, ply + 1)),
    })
    return { san, grade, best: best === lan ? undefined : new Chess(fens[ply]).move(best).san }
  })

  const mistakes: Report['mistakes'] = []
  game.moves.forEach((played, ply) => {
    if ((ply % 2 ? 'b' : 'w') !== game.side) return
    const verdict = judgeMove({
      fen: fens[ply], after: fens[ply + 1], best: results[ply].best, before: results[ply].score,
      reply: results[ply + 1].best, replyScore: results[ply + 1].score,
    })
    if (!verdict) return
    const best = new Chess(fens[ply]).move(results[ply].best).san
    // Si jugaste justo lo que el motor propone, la diferencia es ruido de la búsqueda.
    if (best !== played) mistakes.push({ ply, fen: fens[ply], played, best, clock: game.clocks[ply], ...verdict })
  })
  const { moves: _moves, clocks: _clocks, ...info } = game
  return {
    game: info, mistakes, graded, chances: chancesIn(game, fens),
    evals: results.map((r, ply) => clamp((ply % 2 ? 'b' : 'w') === game.side ? r.score : -r.score)),
  }
}

/** Analiza partidas una a una y va dejando los informes a la vista. */
export class Scan {
  reports = $state.raw<Report[]>([])
  total = $state(0)
  done = $state(0)
  running = $state(false)
  error = $state('')
  private token = 0

  constructor(private analyse: Analyse, private save: (reports: Report[]) => void, saved: Report[] = []) {
    this.reports = saved
  }

  stop = () => {
    this.token++
    this.running = false
  }

  async run(games: Game[]) {
    const token = ++this.token
    // Las partidas ya analizadas se reutilizan, salvo las antiguas sin símbolos.
    const known = new Map(this.reports.filter((r) => r.graded).map((r) => [r.game.id, r]))
    this.reports = games.flatMap((g) => known.get(g.id) ?? [])
    const pending = games.filter((g) => !known.has(g.id))
    this.total = pending.reduce((n, g) => n + g.moves.length + 1, 0)
    this.done = 0
    this.error = ''
    this.running = true
    try {
      for (const game of pending) {
        const report = await scanGame(game, this.analyse, () => token === this.token && !!++this.done)
        if (!report || token !== this.token) return
        this.reports = [...this.reports, report]
        this.save(this.reports)
      }
    } catch {
      if (token === this.token) this.error = 'El motor se detuvo. Las partidas ya analizadas siguen aquí; vuelve a intentarlo.'
    } finally {
      if (token === this.token) this.running = false
    }
  }
}
