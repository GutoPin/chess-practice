// Baja solo el inicio de la base de ejercicios de Lichess (CC0) y guarda los de gambitos.
import { writeFileSync } from 'node:fs'
import { createZstdDecompress } from 'node:zlib'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'

const MAX_SECONDS = 45
const PER_OPENING = 40
const WANTED = /Gambit|Countergambit|Fried_Liver|Traxler|Budapest|Marshall_Attack/

const abort = new AbortController()
const res = await fetch('https://database.lichess.org/lichess_db_puzzle.csv.zst', { signal: abort.signal })
if (!res.ok) throw new Error(`Lichess respondió ${res.status}`)
const source = Readable.fromWeb(res.body)
const unzip = createZstdDecompress()
let stopping = false
for (const s of [source, unzip]) s.on('error', (e) => { if (!stopping) throw e })

const byOpening = new Map()
let seen = 0
const started = Date.now()
for await (const line of createInterface({ input: source.pipe(unzip) })) {
  seen++
  if (Date.now() - started > MAX_SECONDS * 1000) break
  const [id, fen, moves, rating, , popularity, plays, themes, , tags = ''] = line.split(',')
  if (!WANTED.test(tags) || +popularity < 85 || +plays < 300) continue
  // La última etiqueta es la más específica.
  const opening = tags.trim().split(' ').filter((t) => WANTED.test(t)).at(-1)
  const list = byOpening.get(opening) ?? byOpening.set(opening, []).get(opening)
  if (list.length < PER_OPENING) list.push([id, fen, moves, +rating, themes, opening])
}
stopping = true
abort.abort()

const puzzles = [...byOpening.values()].flat().sort((a, b) => a[3] - b[3])
if (puzzles.length < 100) throw new Error(`Solo ${puzzles.length} ejercicios: no sobrescribo los datos`)
writeFileSync(new URL('../src/data/puzzles.json', import.meta.url), JSON.stringify(puzzles))
console.log(`${puzzles.length} ejercicios de ${byOpening.size} aperturas (${seen} filas leídas)`)
process.exit(0)
