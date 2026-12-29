import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { canMate, clockText, thinkTime } from '../domain/clock'
import { buildTree } from '../domain/tree'
import { Session } from './session.svelte'

/** El motor de mentira tarda `wait` ms y juega lo que toque en `replies`. */
const engine = vi.hoisted(() => ({ wait: 0, replies: [] as string[] }))
vi.mock('../infra/engine', () => {
  const later = <T,>(value: () => T) => new Promise<T>((done) => setTimeout(() => done(value()), engine.wait))
  return {
    analyse: () => later(() => ({ best: 'a2a3', score: 300, candidates: [] })),
    botMove: () => later(() => engine.replies.shift()!),
  }
})

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  engine.wait = 0
  engine.replies = ['e7e5', 'b8c6', 'g8f6', 'f8c5']
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const play = (opts: Partial<ConstructorParameters<typeof Session>[0]> = {}) => {
  const session = new Session({ tree: buildTree([]), side: 'w', mode: 'motor', minutes: 1, ...opts })
  session.playOn()
  return session
}

it('enseña el tiempo y sabe quién podría dar mate', () => {
  expect([180_000, 61_000, 9_940, 0].map(clockText)).toEqual(['3:00', '1:01', '0:09.9', '0:00.0'])
  const mates = (board: string) => canMate(`${board} w - - 0 1`, 'w')
  expect(['4k3/8/8/8/8/8/8/4K3', '4kq2/8/8/8/8/8/8/3NK3', '4k3/8/8/8/8/8/8/3BK3'].map(mates)).toEqual([false, false, false])
  expect(['4k3/8/8/8/8/8/P7/4K3', '4k3/8/8/8/8/8/8/2NNK3', '4k3/8/8/8/8/8/8/R3K3'].map(mates)).toEqual([true, true, true])
})

it('el bot va más deprisa cuanto menos tiempo le queda', () => {
  expect([600_000, 60_000, 6_000].map((left) => thinkTime(left, false, () => 0.5))).toEqual([4000, 1000, 100])
  expect(thinkTime(600_000, true, () => 0.5)).toBe(1200)
})

it('nadie gasta tiempo hasta que los dos han movido, y luego solo quien tiene el turno', async () => {
  const session = play()
  await vi.advanceTimersByTimeAsync(5000)
  session.move('e4')
  await vi.advanceTimersByTimeAsync(1000)
  expect(session.moves).toEqual(['e4', 'e5'])
  expect(session.clock!.left).toEqual({ w: 60_000, b: 60_000 })

  await vi.advanceTimersByTimeAsync(4000)
  session.move('Nf3')
  await vi.advanceTimersByTimeAsync(950)
  expect([session.moves.length, session.clock!.left.w]).toEqual([3, 56_000])
  await vi.advanceTimersByTimeAsync(50)
  expect([session.moves.length, session.clock!.left.b]).toEqual([4, 59_000])
  session.dispose()
})

it('si se te acaba el tiempo pierdes, y se dice cómo ibas', async () => {
  const session = play()
  session.move('e4')
  await vi.advanceTimersByTimeAsync(1000 + 60_000)
  expect([session.result, session.finished, session.movable]).toEqual(['loss', true, undefined])
  expect(session.feedback.text).toBe('Se te acabó el tiempo. En el tablero: vas ganando.')
  session.move('Nf3')
  await vi.advanceTimersByTimeAsync(5000)
  expect(session.moves).toEqual(['e4', 'e5'])
})

it('si se le acaba al bot ganas, y no mueve después', async () => {
  const session = play()
  session.move('e4')
  await vi.advanceTimersByTimeAsync(1000)
  engine.wait = 90_000
  session.move('Nf3')
  await vi.advanceTimersByTimeAsync(200_000)
  expect([session.result, session.moves.length]).toEqual(['win', 3])
})

it('son tablas si al otro solo le queda el rey', async () => {
  engine.replies = ['e8d8']
  const session = play({ fen: '4k3/8/8/8/8/8/P7/4K3 w - - 0 1' })
  session.move('a4')
  await vi.advanceTimersByTimeAsync(1000 + 60_000)
  expect(session.result).toBe('draw')
})

it('rendirse o salir para el reloj, y se puede empezar con la partida a medias', async () => {
  const session = play({ moves: ['e4', 'c5'] })
  engine.replies = ['d7d6']
  session.move('Nf3')
  await vi.advanceTimersByTimeAsync(3000)
  expect(session.moves).toEqual(['e4', 'c5', 'Nf3', 'd6'])
  const { w } = session.clock!.left
  session.point('d4')
  session.resign()
  expect(session.arrow).toBeUndefined()
  await vi.advanceTimersByTimeAsync(90_000)
  expect([session.result, session.clock!.left.w, session.feedback.text.startsWith('Te rendiste.')]).toEqual(['loss', w, true])

  const left = play()
  left.move('e4')
  await vi.advanceTimersByTimeAsync(1000)
  left.dispose()
  await vi.advanceTimersByTimeAsync(90_000)
  expect(left.result).toBeUndefined()
})
