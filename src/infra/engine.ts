/** Stockfish en un Web Worker de un solo hilo, con búsquedas cortas y en cola. */
import { chooseMove, ENGINE_MIN_ELO, type Candidate } from '../domain/bot'

/** `line`: variante principal, en notación de coordenadas. */
export interface Analysis { best: string; score: number; line?: string[]; candidates?: Candidate[] }

const NODES = 120_000
const BOT_NODES = 40_000
/** Pocas: el bot flojo ve todas las jugadas, pero por encima. */
const WEAK_NODES = 6_000
const ALL_MOVES = 256

let worker: Worker | undefined
let queue: Promise<unknown> = Promise.resolve()

interface Limits { nodes: number; elo?: number; multipv?: number }

function search(fen: string, { nodes, elo, multipv = 1 }: Limits): Promise<Analysis & { candidates: Candidate[] }> {
  worker ??= new Worker(`${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`)
  const w = worker
  return new Promise((resolve, reject) => {
    let score = 0
    const candidates: Candidate[] = []
    let line: string[] = []
    w.onmessage = ({ data }: MessageEvent<string>) => {
      const m = data.match(/ score (cp|mate) (-?\d+)/)
      if (m) {
        const value = m[1] === 'cp' ? +m[2] : +m[2] > 0 ? 10000 : -10000
        const pv = data.match(/ pv (.+)/)?.[1].trim().split(' ')
        const rank = +(data.match(/ multipv (\d+)/)?.[1] ?? 1)
        if (pv) candidates[rank - 1] = { move: pv[0], score: value }
        // La puntuación y la variante son las de la mejor jugada, no las de la última línea.
        if (rank === 1) {
          score = value
          line = pv ?? line
        }
      }
      if (data.startsWith('bestmove')) {
        const best = data.split(' ')[1]
        resolve({ best, score, line: line[0] === best ? line : [best], candidates })
      }
    }
    w.onerror = () => {
      worker = undefined
      reject(new Error('No se pudo cargar el motor'))
    }
    w.postMessage(`setoption name MultiPV value ${multipv}`)
    w.postMessage(`setoption name UCI_LimitStrength value ${!!elo}`)
    if (elo) w.postMessage(`setoption name UCI_Elo value ${elo}`)
    w.postMessage(`position fen ${fen}`)
    w.postMessage(`go nodes ${nodes}`)
  })
}

function enqueue(fen: string, limits: Limits) {
  const job = queue.then(() => search(fen, limits))
  queue = job.catch(() => {})
  return job
}

/** Puntuación en centipeones desde el lado que mueve. */
export const analyse = (fen: string, nodes = NODES, multipv = 1): Promise<Analysis> => enqueue(fen, { nodes, multipv })

/** Jugada de un rival del Elo pedido. */
export async function botMove(fen: string, elo: number): Promise<string> {
  if (elo >= ENGINE_MIN_ELO) return (await enqueue(fen, { nodes: BOT_NODES, elo })).best
  const { candidates } = await enqueue(fen, { nodes: WEAK_NODES, multipv: ALL_MOVES })
  return chooseMove(candidates.filter(Boolean), elo)
}
