// Baja solo el inicio de la base de ejercicios de Lichess (CC0) y guarda los de gambitos y los finales de oposición.
import { writeFileSync } from 'node:fs'
import { zstdDecompressSync } from 'node:zlib'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { takesOpposition } from '../src/domain/drill.ts'

const MAX_SECONDS = 45
const PER_OPENING = 40
/** Finales de oposición por cada 200 puntos de dificultad. */
const PER_BAND = 40
const WANTED = /Gambit|Countergambit|Fried_Liver|Traxler|Budapest|Marshall_Attack/

const res = await fetch('https://database.lichess.org/lichess_db_puzzle.csv.zst')
if (!res.ok) throw new Error(`Lichess respondió ${res.status}`)

/** El archivo es pzstd: cada bloque lleva delante una cabecera de 12 bytes con su tamaño, que Node no sabe saltar. */
async function* blocks(body) {
  let parts = []
  let have = 0
  let need = 12
  for await (const chunk of body) {
    parts.push(chunk)
    have += chunk.length
    while (have >= need) {
      let data = Buffer.concat(parts)
      if (need === 12) {
        if (data.readUInt32LE(0) !== 0x184d2a50) throw new Error('Lichess cambió el formato del archivo')
        need += data.readUInt32LE(8)
      } else {
        yield zstdDecompressSync(data.subarray(12, need))
        data = data.subarray(need)
        need = 12
      }
      parts = [data]
      have = data.length
    }
  }
}

const byOpening = new Map()
const opposition = []
const bands = {}
let seen = 0
const started = Date.now()
for await (const line of createInterface({ input: Readable.from(blocks(res.body)) })) {
  seen++
  if (Date.now() - started > MAX_SECONDS * 1000) break
  const [id, fen, moves, rating, , popularity, plays, themes, , tags = ''] = line.split(',')
  if (+popularity < 85 || +plays < 300) continue
  // Sin zugzwang los reyes suelen quedar enfrentados de casualidad.
  if (themes.includes('pawnEndgame') && themes.includes('zugzwang') && takesOpposition(fen, moves)) {
    const band = Math.floor(rating / 200)
    bands[band] = (bands[band] ?? 0) + 1
    if (bands[band] <= PER_BAND) opposition.push([id, fen, moves, +rating, `${themes} opposition`, ''])
  }
  if (!WANTED.test(tags)) continue
  // La última etiqueta es la más específica.
  const opening = tags.trim().split(' ').filter((t) => WANTED.test(t)).at(-1)
  const list = byOpening.get(opening) ?? byOpening.set(opening, []).get(opening)
  if (list.length < PER_OPENING) list.push([id, fen, moves, +rating, themes, opening])
}

const puzzles = [...byOpening.values()].flat().sort((a, b) => a[3] - b[3])
if (puzzles.length < 100 || opposition.length < 100) throw new Error(`Solo ${puzzles.length} ejercicios y ${opposition.length} de oposición: no sobrescribo los datos`)
writeFileSync(new URL('../src/data/puzzles.json', import.meta.url), JSON.stringify(puzzles))
writeFileSync(new URL('../src/data/opposition.json', import.meta.url), JSON.stringify(opposition.sort((a, b) => a[3] - b[3])))
console.log(`${puzzles.length} ejercicios de ${byOpening.size} aperturas y ${opposition.length} de oposición (${seen} filas leídas)`)
process.exit(0)
