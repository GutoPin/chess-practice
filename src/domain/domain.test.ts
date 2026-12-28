import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import data from '../data/openings.json'
import opposition from '../data/opposition.json'
import puzzles from '../data/puzzles.json'
import traps from '../data/traps.json'
import wins from '../data/wins.json'
import { buildFinder, type GambitLine } from './finder'
import { formatScore, soundness, verdict } from './judge'
import { isDue, review } from './srs'
import { buildTree, continuations, findNode } from './tree'

describe('árbol de variantes', () => {
  const tree = buildTree([
    { moves: 'e4 e5 f4 exf4', book: 3 },
    { moves: 'e4 e5 f4 d5', book: 4 },
    { moves: 'e4 c5', book: 2 },
  ])
  it('une prefijos y ordena por número de variantes', () => {
    expect(continuations(findNode(tree, ['e4'])).map((n) => n.san)).toEqual(['e5', 'c5'])
    expect(findNode(tree, ['e4', 'e5', 'f4'])!.leaves).toBe(2)
  })
  it('separa la teoría de la continuación del motor', () => {
    expect(findNode(tree, ['e4', 'e5', 'f4', 'exf4'])!.book).toBe(false)
    expect(findNode(tree, ['e4', 'e5', 'f4', 'd5'])!.book).toBe(true)
  })
  it('devuelve undefined fuera del árbol', () => {
    expect(findNode(tree, ['d4', 'd5'])).toBeUndefined()
  })
})

describe('buscador de gambitos', () => {
  const find = buildFinder(data.groups.filter((g) => g.gambit) as { id: string; side: 'w' | 'b'; lines: GambitLine[] }[])
  const search = (moves: string, side: 'w' | 'b') => {
    const game = new Chess()
    for (const san of moves.split(' ').filter(Boolean)) game.move(san)
    return find(game.fen(), side)
  }
  const get = (moves: string, side: 'w' | 'b', id: string) => search(moves, side).matches.find((m) => m.id === id)

  it('dice qué gambito se puede jugar ya', () => {
    expect(get('e4 e5', 'w', 'kings-gambit')).toMatchObject({ remaining: 1, next: ['f4'] })
    expect(get('d4', 'b', 'englund-gambit')).toMatchObject({ remaining: 1, next: ['e5'] })
  })
  it('propone el camino habitual, no uno raro más corto', () => {
    expect(get('e4', 'w', 'kings-gambit')?.path).toEqual(['e5', 'f4'])
  })
  it('separa por color y por primera jugada', () => {
    expect(get('d4', 'w', 'englund-gambit')).toBeUndefined()
    expect(get('e4', 'b', 'englund-gambit')).toBeUndefined()
    expect(get('d4', 'b', 'indian-defense-budapest-gambit')).toMatchObject({ remaining: 3, path: ['Nf6', 'c4', 'e5'] })
  })
  it('reconoce transposiciones', () => {
    expect(get('c4 Nf6 d4', 'b', 'indian-defense-budapest-gambit')).toMatchObject({ remaining: 1, next: ['e5'], via: ['d4', 'Nf6', 'c4'] })
  })
  it('sigue dentro del gambito después de ofrecerlo', () => {
    const hit = get('e4 e5 f4 exf4', 'w', 'kings-gambit')!
    expect(hit.remaining).toBeLessThanOrEqual(0)
    expect(hit.next).toContain('Nf3')
  })
  it('no inventa nada fuera de la teoría', () => {
    expect(search('a3 h6 h3 a6', 'w')).toEqual({ matches: [], moves: [] })
  })
  it('cada gambito lo ofrece quien lo juega', () => {
    for (const g of data.groups) if (g.gambit) for (const line of g.lines) {
      expect(line.offered, line.name).toBeGreaterThan(0)
      expect(line.offered % 2 ? 'w' : 'b', line.name).toBe(g.side)
    }
  })
})

describe('juicio y repaso', () => {
  it('clasifica jugadas', () => {
    expect([0, 60, 150, 500].map(verdict)).toEqual(['buena', 'imprecisa', 'error', 'grave'])
    expect([10, -80, -300].map(soundness)).toEqual(['solido', 'jugable', 'arriesgado'])
    expect(formatScore(-85)).toBe('−0,8')
    expect(formatScore(-4)).toBe('0,0')
  })
  it('aleja el repaso al acertar y lo reinicia al fallar', () => {
    const once = review(undefined, true, 0)
    expect(isDue(once, 1000)).toBe(false)
    expect(review(review(once, true, 0), false, 5)).toMatchObject({ box: 0, due: 5, seen: 3, missed: 1 })
  })
})

describe('datos', () => {
  it('todas las líneas son legales y los gambitos acaban con jugada propia', () => {
    for (const g of data.groups) for (const line of g.lines) {
      const game = new Chess()
      for (const san of line.moves.split(' ')) expect(game.move(san).san).toBe(san)
      if (g.gambit && !game.isGameOver()) expect(game.turn(), line.name).not.toBe(g.side)
    }
  }, 60_000)
  it('las trampas son legales y las marcadas como mate lo son', () => {
    expect(new Set(traps.map((t) => t.name)).size).toBe(traps.length)
    for (const trap of traps) {
      expect(data.groups.some((g) => g.name === trap.group), trap.group).toBe(true)
      const game = new Chess()
      for (const san of trap.moves.split(' ')) expect(game.move(san).san, trap.name).toBe(san)
      expect(game.turn(), trap.name).not.toBe(trap.side)
      expect(trap.slip % 2 ? 'b' : 'w', trap.name).not.toBe(trap.side)
      expect(trap.slip, trap.name).toBeLessThan(trap.moves.split(' ').length - 1)
    }
  })
  it('los castigos salen de su gambito, son legales y acaban ganando', () => {
    const value: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
    for (const [id, list] of Object.entries(wins)) {
      const group = data.groups.find((g) => g.id === id)!
      for (const win of list) {
        const game = new Chess()
        const moves = win.moves.split(' ')
        for (const san of moves) expect(game.move(san).san, win.moves).toBe(san)
        expect(game.turn(), win.moves).not.toBe(group.side)
        expect(group.lines.some((l) => l.moves.startsWith(moves.slice(0, win.slip).join(' '))), win.moves).toBe(true)
        if (win.gain === 'mate') expect(game.isCheckmate(), win.moves).toBe(true)
        else expect(game.board().flat().reduce((n, p) => n + (p ? (p.color === group.side ? 1 : -1) * value[p.type] : 0), 0)).toBe(win.gain)
      }
    }
  }, 60_000)
  it('los ejercicios son legales', () => {
    for (const [id, fen, moves] of [...puzzles, ...opposition] as [string, string, string][]) {
      const game = new Chess(fen)
      for (const uci of moves.split(' ')) expect(game.move(uci), id).toBeTruthy()
      expect(moves.split(' ').length % 2, id).toBe(0)
    }
  }, 60_000)
})
