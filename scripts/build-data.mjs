// Convierte las aperturas de Lichess (data-src/*.tsv, CC0) en src/data/openings.json.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { runPool } from './engine-pool.mjs'

const root = new URL('../', import.meta.url)
const read = (path) => readFileSync(new URL(path, root), 'utf8')
const CACHE = new URL('data-src/engine-cache.json', root)
const ENGINES = 3
const MOVE_NODES = 30_000
const EVAL_NODES = 120_000
const MIN_PLIES = 14

const GAMBIT = /gambit|^Fried Liver Attack|^Traxler Counterattack|^Marshall Attack/i
const RENAMED = { 'Vienna Game: Vienna Gambit': 'Vienna Gambit' }

const slug = (s) => s.normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').toLowerCase()

const rows = [...'abcde'].flatMap((f) => read(`data-src/${f}.tsv`).trim().split('\n').slice(1)).map((line) => {
  const [eco, name, pgn] = line.split('\t')
  return { eco, name, moves: pgn.replace(/\d+\.+\s*/g, '').trim() }
})

function groupOf(name) {
  const parts = name.split(/[:,] /)
  const at = parts.findIndex((p) => GAMBIT.test(p))
  if (at < 0) return { name: parts[0], gambit: false }
  const part = parts[at].replace(/ (Accepted|Declined|Refused)\b.*/, '')
  // El Albin merece ficha propia aunque cuelgue del Gambito de Dama.
  const special = parts.find((p) => /^Albin Countergambit/.test(p))
  if (special) return { name: "Queen's Gambit Declined: Albin Countergambit", gambit: true }
  const full = at ? `${parts[0]}: ${part}` : part
  return { name: RENAMED[full] ?? full, gambit: true }
}

const groups = new Map()
for (const row of rows) {
  const { name, gambit } = groupOf(row.name)
  if (!groups.has(name)) groups.set(name, { id: slug(name), name, gambit, rows: [] })
  groups.get(name).rows.push(row)
}
if (new Set([...groups.values()].map((g) => g.id)).size !== groups.size) throw new Error('Identificadores repetidos')

const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {}
async function search(engine, fen, nodes) {
  const key = `${nodes} ${fen}`
  return (cache[key] ??= await engine.search(fen, nodes))
}

const play = (moves) => {
  const game = new Chess()
  for (const san of moves.split(' ')) game.move(san)
  return game
}

function describe(group) {
  const sorted = group.rows.toSorted((a, b) => a.moves.split(' ').length - b.moves.split(' ').length)
  // Se ignora el nombre del grupo: "Queen's Gambit Declined: Albin…" no es un Albin declinado.
  const neutral = sorted.find((r) => !/Accepted|Declined|Refused/.test(r.name.replace(group.name, '')))
  const base = neutral ?? sorted[0]
  const mover = base.moves.split(' ').length % 2 ? 'w' : 'b'
  // Si la línea más corta ya es "aceptado/declinado", la última jugada es del rival.
  const side = neutral || !group.gambit ? mover : mover === 'w' ? 'b' : 'w'
  const leaves = sorted.filter((r) => !group.rows.some((o) => o.moves.startsWith(r.moves + ' ')))
  const game = play(base.moves)
  const last = game.history({ verbose: true }).at(-1)
  // Media jugada en la que el gambito queda ofrecido (si la fila es "aceptado", una antes).
  const offeredAt = (moves) => {
    const first = sorted.find((r) => `${moves} `.startsWith(`${r.moves} `)).moves.split(' ').length
    return (first % 2 ? 'w' : 'b') === side ? first : first - 1
  }
  return {
    id: group.id, name: group.name, gambit: group.gambit, side, eco: base.eco, root: base.moves,
    fen: game.fen(), last: [last.from, last.to], score: null,
    lines: leaves.map((r) => ({ name: r.name, eco: r.eco, moves: r.moves, book: r.moves.split(' ').length, offered: offeredAt(r.moves) })),
  }
}

const out = [...groups.values()].map(describe)

async function extend(engine, line, side) {
  const game = play(line.moves)
  const target = Math.max(MIN_PLIES, line.book + 2)
  // Terminar siempre con una jugada del lado que se practica.
  const done = () => game.history().length >= target && game.turn() !== side
  while (!done() && !game.isGameOver()) game.move((await search(engine, game.fen(), MOVE_NODES)).best)
  line.moves = game.history().join(' ')
}

const jobs = out.filter((g) => g.gambit).flatMap((g) => [
  async (engine) => {
    const { score } = await search(engine, g.fen, EVAL_NODES)
    g.score = g.fen.split(' ')[1] === g.side ? score : -score
  },
  ...g.lines.map((line) => (engine) => extend(engine, line, g.side)),
])
const started = Date.now()
const saveCache = () => writeFileSync(CACHE, JSON.stringify(cache))
const timer = setInterval(saveCache, 10_000)
try {
  await runPool(jobs, ENGINES, (engine, job) => job(engine))
} finally {
  clearInterval(timer)
  saveCache()
}

for (const trap of JSON.parse(read('src/data/traps.json'))) {
  play(trap.moves)
  if (!groups.has(trap.group)) throw new Error(`Trampa sin grupo: ${trap.group}`)
}
for (const name of Object.keys(JSON.parse(read('src/data/notes.json')))) {
  if (!groups.has(name)) throw new Error(`Nota sin grupo: ${name}`)
}

const names = Object.fromEntries(rows.map((r) => [r.moves, r.name]))
writeFileSync(new URL('src/data/openings.json', root), JSON.stringify({ groups: out, names }))
const gambits = out.filter((g) => g.gambit)
console.log(`${gambits.length} gambitos con ${gambits.flatMap((g) => g.lines).length} variantes; ` +
  `${out.length - gambits.length} aperturas más; ${((Date.now() - started) / 1000).toFixed(0)} s`)
