// Busca, para cada gambito, errores naturales del rival y cómo se castigan → src/data/wins.json.
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { runPool } from './engine-pool.mjs'

const file = (path) => new URL(`../src/data/${path}`, import.meta.url)
const ENGINES = 3
const SCREEN = 2_500
const PLAY = 15_000
const CONFIRM = 80_000
const MAX_POSITIONS = 8
const MAX_WINS = 3
const MAX_PLIES = 15
const MIN_LOSS = 150
const WINNING = 200
const MIN_LEAD = 2
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

const lead = (game, side) => game.board().flat().reduce((sum, p) => sum + (p ? (p.color === side ? 1 : -1) * VALUE[p.type] : 0), 0)
/** Lo que un aficionado juega sin pensar mucho: tomar, dar jaque, desarrollar, enrocar o mover un peón. */
const natural = (m) => m.captured || m.piece === 'p' || /[+]/.test(m.san) || m.isKingsideCastle() ||
  ('nb'.includes(m.piece) && m.from[1] === (m.color === 'w' ? '1' : '8'))

function rivalTurns(group) {
  const seen = new Map()
  for (const line of group.lines) {
    const moves = line.moves.split(' ')
    for (let n = line.offered; n < moves.length; n += 2) {
      const key = moves.slice(0, n).join(' ')
      seen.set(key, (seen.get(key) ?? 0) + 1)
    }
  }
  // Primero las posiciones por las que pasan más variantes: son las más habituales.
  return [...seen].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length).slice(0, MAX_POSITIONS).map(([moves]) => moves)
}

/** Juega lo mejor por ambos lados hasta que la ventaja es material y estable, o hay mate. */
async function punish(engine, game, side) {
  for (let i = 0; i < MAX_PLIES && !game.isGameOver(); i++) {
    const { best, score } = await engine.search(game.fen(), PLAY)
    if (game.turn() !== side && lead(game, side) >= MIN_LEAD && -score >= WINNING) {
      const after = new Chess(game.fen())
      after.move(best)
      if (!after.isGameOver()) after.move((await engine.search(after.fen(), PLAY)).best)
      const check = await engine.search(game.fen(), CONFIRM)
      if (lead(after, side) >= MIN_LEAD && -check.score >= WINNING) return lead(game, side)
    }
    game.move(best)
  }
  return game.isCheckmate() && game.turn() !== side ? 'mate' : undefined
}

async function winsOf(engine, group) {
  const wins = []
  let obvious = 0
  for (const start of rivalTurns(group)) {
    if (wins.length >= MAX_WINS) break
    const game = new Chess()
    for (const san of start.split(' ')) game.move(san)
    const base = (await engine.search(game.fen(), PLAY)).score
    const errors = []
    for (const m of game.moves({ verbose: true }).filter(natural)) {
      const after = new Chess(m.after)
      if (after.isGameOver()) continue
      const { score, best } = await engine.search(m.after, SCREEN)
      // Si basta con comerse la pieza recién movida, no hay nada que aprender.
      if (best.slice(2, 4) === m.to) continue
      if (base + score >= MIN_LOSS && score >= MIN_LOSS) errors.push({ san: m.san, taken: m.captured ? 1 : 0, score })
    }
    // Primero las capturas (las más tentadoras) y, entre ellas, los errores menos burdos.
    errors.sort((a, b) => b.taken - a.taken || a.score - b.score)
    let here = 0
    for (const { san } of errors.slice(0, 4)) {
      if (here >= 2 || wins.length >= MAX_WINS) break
      const line = new Chess()
      for (const s of start.split(' ')) line.move(s)
      line.move(san)
      const gain = await punish(engine, line, group.side)
      if (gain === undefined) continue
      const [slip, reply] = line.history({ verbose: true }).slice(start.split(' ').length)
      if (gain !== 'mate' && reply.to === slip.to) continue
      // Un solo castigo de una jugada por gambito: el resto debe enseñar una secuencia.
      if (gain !== 'mate' && line.history().length === start.split(' ').length + 2 && obvious++) continue
      wins.push({ slip: start.split(' ').length, gain, moves: line.history().join(' ') })
      here++
    }
  }
  return wins
}

const gambits = JSON.parse(readFileSync(file('openings.json'), 'utf8')).groups.filter((g) => g.gambit)
const only = process.argv[2]
const out = {}
const started = Date.now()
await runPool(gambits.filter((g) => !only || g.id === only), ENGINES, async (engine, g) => {
  const wins = await winsOf(engine, g)
  if (wins.length) out[g.id] = wins
})
if (only) console.log(out)
else writeFileSync(file('wins.json'), JSON.stringify(Object.fromEntries(gambits.filter((g) => out[g.id]).map((g) => [g.id, out[g.id]]))))
console.log(`${Object.keys(out).length} gambitos con castigo, ${Object.values(out).flat().length} líneas; ${((Date.now() - started) / 1000).toFixed(0)} s`)
