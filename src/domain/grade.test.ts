import { Chess } from 'chess.js'
import { expect, it } from 'vitest'
import { gradeMove, lifted } from './grade'

/** Posición tras unas jugadas, y la siguiente en coordenadas. */
function at(moves: string, san: string) {
  const game = new Chess()
  for (const m of moves.split(' ')) game.move(m)
  const last = game.history({ verbose: true }).at(-1)!.to
  return { fen: game.fen(), last, played: game.move(san).lan }
}
const quiet = at('e4 e5 Nf3 Nc6', 'Bc4')
const grade = (over: object) => gradeMove({ ...quiet, best: 'f1b5', before: 30, second: 25, after: 30, ...over })

it('usa los cortes de Chess.com según cuánta probabilidad de ganar se pierde', () => {
  // 0,02 / 0,05 / 0,10 / 0,20 desde una posición igualada.
  expect([10, -15, -60, -150, -300].map((after) => grade({ after }))).toEqual(['excelente', 'buena', 'imprecisa', 'error', 'grave'])
  // Ir +9 y quedarse en +7 no es un error, aunque sean dos peones.
  expect(grade({ before: 900, second: 890, after: 700 })).toBe('buena')
})

it('la jugada del motor es la mejor aunque las dos búsquedas no coincidan', () => {
  expect(grade({ best: quiet.played, after: -80 })).toBe('mejor')
})

it('la teoría es de libro, salvo que el motor la vea mala', () => {
  expect(grade({ book: true, after: -40 })).toBe('teoria')
  expect(grade({ book: true, after: -250 })).toBe('grave')
})

it('brillante: entregar material a propósito y seguir bien', () => {
  const legal = at('e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6', 'Nxe5')
  const scores = { best: legal.played, before: 250, second: 120, after: 250 }
  expect(gradeMove({ ...legal, ...scores })).toBe('brillante')
  expect(gradeMove({ ...legal, ...scores, book: true })).toBe('brillante')
  // Si ya ibas ganando de sobra o quedas mal, no lo es.
  expect(gradeMove({ ...legal, ...scores, second: 900 })).toBe('mejor')
  expect(gradeMove({ ...legal, ...scores, before: -200, after: -200 })).not.toBe('brillante')
})

it('perder una pieza sin remedio no es un sacrificio', () => {
  // Doble de peón a caballo y alfil: haga lo que haga, cae una de las dos.
  const fork = { fen: '4k3/8/8/8/2p5/1N1B4/PP6/4K3 w - - 0 1', played: 'd3c4', best: 'd3c4' }
  expect(gradeMove({ ...fork, before: 200, second: 100, after: 200 })).not.toBe('brillante')
  const lost = { fen: '4k3/8/8/2p5/3p4/2N1B3/8/4K3 w - - 0 1', played: 'e1d2', best: 'e1d2' }
  expect(gradeMove({ ...lost, before: 0, second: -10, after: 0 })).toBe('mejor')
})

it('ni un cambio ni comerse una dama regalada son brillantes o grandes', () => {
  const trade = at('e4 e5 Nf3 Nc6 Bb5 a6', 'Bxc6')
  expect(gradeMove({ ...trade, best: trade.played, before: 30, second: -200, after: 30 })).toBe('mejor')
  const hung = at('e4 e5 Nf3 Qg5', 'Nxg5')
  expect(gradeMove({ ...hung, best: hung.played, before: 900, second: 40, after: 900, slip: true })).toBe('mejor')
})

it('gran jugada: la única que aguanta', () => {
  expect(grade({ best: quiet.played, before: 20, second: -250, after: 20 })).toBe('gran')
  expect(grade({ best: quiet.played, before: -700, second: -900, after: -700 })).toBe('mejor')
})

it('oportunidad perdida: el rival falló y no lo castigas', () => {
  const hung = at('e4 e5 Nf3 Qg5', 'd3')
  const scores = { best: 'f3g5', before: 900, second: 40, after: 0 }
  expect(gradeMove({ ...hung, ...scores, slip: true })).toBe('omision')
  expect(gradeMove({ ...hung, ...scores, slip: false })).toBe('grave')
  // Si además quedas perdiendo, es un error grave.
  expect(gradeMove({ ...hung, ...scores, after: -500, slip: true })).toBe('grave')
  // Tener mate en una y no verlo también cuenta, aunque sigas ganando.
  const mate = at('e4 e5 Bc4 Nc6 Qh5 Nf6', 'Qxe5+')
  expect(gradeMove({ ...mate, best: 'h5f7', before: 10000, second: 300, after: 800 })).toBe('omision')
  expect(gradeMove({ ...mate, best: 'h5f7', before: 10000, second: 300, after: -800 })).toBe('grave')
  expect(gradeMove({ ...mate, best: 'h5f7', before: 10000, second: 10000, after: 10000 })).toBe('excelente')
  expect(gradeMove({ ...at('e4 e5 Bc4 Nc6 Qh5 Nf6', 'Qxf7#'), best: 'h5f7', before: 10000, second: 300, after: 10000 })).toBe('mejor')
})

it('con truco: no es lo mejor, pero amenaza algo', () => {
  const pastor = at('e4 e5 Bc4 Nc6', 'Qh5')
  expect(gradeMove({ ...pastor, best: 'g1f3', before: 40, second: 30, after: -20 })).toBe('truco')
  // En una posición perdida ya no engaña a nadie.
  expect(gradeMove({ ...pastor, best: 'g1f3', before: -650, second: -700, after: -800 })).not.toBe('truco')
  // Si la mejor amenaza lo mismo, no tiene gracia.
  expect(gradeMove({ ...pastor, best: 'd1f3', before: 40, second: 30, after: -20 })).not.toBe('truco')
})

it('sabe cuándo el rival acaba de fallar', () => {
  expect(lifted(0, 300)).toBe(true)
  expect(lifted(0, 40)).toBe(false)
  expect(lifted(undefined, 300)).toBe(false)
})
