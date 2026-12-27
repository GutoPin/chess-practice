// Grupo pequeño de Stockfish de un hilo, con prioridad baja para no frenar la máquina.
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { setPriority, constants } from 'node:os'
import { fileURLToPath } from 'node:url'

const BIN = fileURLToPath(new URL('../public/engine/stockfish-19-lite-single.js', import.meta.url))

function startEngine() {
  const proc = spawn(process.execPath, [BIN], { stdio: ['pipe', 'pipe', 'inherit'] })
  setPriority(proc.pid, constants.priority.PRIORITY_LOW)
  let pending = null
  let score = 0
  proc.on('exit', (code) => pending?.reject(new Error(`El motor terminó con código ${code}`)))
  createInterface({ input: proc.stdout }).on('line', (line) => {
    const m = line.match(/ score (cp|mate) (-?\d+)/)
    if (m) score = m[1] === 'cp' ? +m[2] : Math.sign(+m[2] || -1) * 10000
    if (line.startsWith('bestmove')) pending?.resolve({ best: line.split(' ')[1], score })
  })
  return {
    search: (fen, nodes) => new Promise((resolve, reject) => {
      pending = { resolve, reject }
      proc.stdin.write(`ucinewgame\nposition fen ${fen}\ngo nodes ${nodes}\n`)
    }),
    quit: () => { pending = null; proc.kill() },
  }
}

/** Ejecuta `job(engine, item)` sobre todos los elementos, repartidos entre `size` motores. */
export async function runPool(items, size, job) {
  const queue = [...items]
  await Promise.all(Array.from({ length: size }, async () => {
    const engine = startEngine()
    while (queue.length) await job(engine, queue.shift())
    engine.quit()
  }))
}
