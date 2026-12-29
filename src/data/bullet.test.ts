import { Chess } from 'chess.js'
import { expect, it } from 'vitest'
import { THEMES } from '../domain/drill'
import { knightChecks } from '../domain/knight'
import { systems } from './repertoire'
import tips from './tips.json'

it('en cada apertura para bullet, una posición tiene una sola respuesta', () => {
  // Las seguras van juntas: Caro-Kann y Triángulo comparten principio.
  const safe = new Map<string, string>()
  for (const { side, lines, role } of systems) {
    const answers = role.startsWith('Segura') ? safe : new Map<string, string>()
    for (const { name, moves } of lines) {
      const game = new Chess()
      for (const san of moves.split(' ')) {
        const at = game.fen().split(' ').slice(0, 4).join(' ')
        if (game.turn() === side) {
          expect(answers.get(at) ?? san, `${name}: ${at}`).toBe(san)
          answers.set(at, san)
        }
        expect(game.move(san).san, name).toBe(san)
      }
      expect(game.turn(), `${name} acaba con tu jugada`).not.toBe(side)
    }
  }
})

it('hay una segura y otra con más pelea para cada caso', () => {
  for (const when of ['w', 'e4', 'd4']) expect(systems.filter((s) => s.when === when).map((s) => s.role.startsWith('Segura')), when).toEqual([true, false])
  // La Escandinava es para 1.e4 y la India para lo demás, como dice el consejo del reloj.
  for (const s of systems) if (s.side === 'b') for (const { moves } of s.lines) {
    if (s.id !== 'bullet-triangulo') expect(moves.startsWith('e4'), moves).toBe(s.when === 'e4')
  }
})

it('con la Caro-Kann y el Triángulo siempre se empieza por c6 y d5, como dice el consejo del premove', () => {
  for (const s of systems) if (s.side === 'b' && s.role.startsWith('Segura')) for (const { moves } of s.lines) {
    const [, first, , second] = moves.split(' ')
    expect([first, second]).toEqual(['c6', 'd5'])
  }
})

it('lo que se dice del caballo es cierto con el rey en cualquier casilla', () => {
  expect([knightChecks('a1').get('c3'), knightChecks('a1').get('b3'), knightChecks('a1').size]).toEqual([3, 0, 63])
  const dark = (sq: string) => (sq.charCodeAt(0) + +sq[1]) % 2
  for (const x of 'abcdefgh') for (let y = 1; y <= 8; y++) {
    const king = x + y
    for (const [sq, n] of knightChecks(king)) {
      const [dx, dy] = [Math.abs(sq.charCodeAt(0) - king.charCodeAt(0)), Math.abs(+sq[1] - y)].sort()
      const corner = /[ah][18]/.test(king + ' ' + sq)
      if (dx === 2 && dy === 2) expect(n, `${king} ${sq}`).toBe(3)
      if (dx === 0 && dy === 1) expect(n, `${king} ${sq}`).toBe(2)
      if (dx === 1 && dy === 1) expect(n, `${king} ${sq}`).toBe(corner ? 3 : 1)
      if (dark(sq) !== dark(king)) expect(n % 2, `${king} ${sq}`).toBe(0)
    }
  }
})

it('los tableros de los consejos muestran lo que cuentan', () => {
  const all = tips.flatMap((g) => g.tips)
  const board = (title: string) => new Chess(all.find((t) => t.title.includes(title))!.fen)
  for (const t of all) {
    expect(new Chess(t.fen).fen(), t.title).toBe(t.fen)
    if (t.theme) expect(THEMES.map((x) => x.id), t.title).toContain(t.theme)
  }
  expect(board('aire').isCheckmate()).toBe(true)
  expect(board('ahogues').isStalemate()).toBe(true)
  const trapped = board('encierra')
  for (const m of trapped.moves({ square: 'a5', verbose: true })) expect(trapped.isAttacked(m.to, 'w'), m.to).toBe(true)
  const fork = board('sin defensa')
  expect([fork.inCheck(), fork.isAttacked('a8', 'w'), fork.isAttacked('a8', 'b')]).toEqual([true, true, false])
})
