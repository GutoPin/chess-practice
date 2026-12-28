import { Chess, validateFen, type PieceSymbol, type Square } from 'chess.js'

type Side = 'w' | 'b'
const SIDES = [['w', 'blanco', 'blancas'], ['b', 'negro', 'negras']] as const
const PAWNS = 8
/** Piezas de salida; las que sobren solo pueden venir de coronar un peón. */
const INITIAL = { q: 1, r: 2, b: 2, n: 2 }

const load = (board: string, turn: Side = 'w') => {
  const game = new Chess()
  game.load(`${board} ${turn} - - 0 1`, { skipValidation: true })
  return game
}

/** Pone una pieza (letra de FEN) o vacía la casilla. Un rey nuevo sustituye al que hubiera. */
export function put(board: string, square: string, letter?: string): string {
  const game = load(board)
  game.remove(square as Square)
  if (letter) {
    const piece = { type: letter.toLowerCase() as PieceSymbol, color: letter < 'a' ? 'w' as const : 'b' as const }
    if (piece.type === 'k') for (const at of game.findPiece(piece)) game.remove(at)
    game.put(piece, square as Square)
  }
  return game.fen().split(' ')[0]
}

/** Posición jugable a partir de lo colocado, o qué falta. El motor se cae con posiciones ilegales: nada le llega sin pasar por aquí. */
export function buildFen(board: string, turn: Side): { fen: string } | { error: string } {
  const count = (letter: string) => board.split(letter).length - 1
  for (const [side, king, name] of SIDES) {
    const own = (letter: string) => (side === 'w' ? letter.toUpperCase() : letter)
    if (count(own('k')) !== 1) return { error: `Pon un rey ${king}, y solo uno.` }
    if (count(own('p')) > PAWNS) return { error: `Hay demasiados peones para las ${name}.` }
    const promoted = Object.entries(INITIAL).reduce((n, [letter, initial]) => n + Math.max(0, count(own(letter)) - initial), 0)
    if (count(own('p')) + promoted > PAWNS) return { error: `Hay demasiadas piezas para las ${name}: con esos peones no pudo coronar tantas.` }
  }
  const rows = board.split('/')
  if (/p/i.test(`${rows[0]}${rows.at(-1)}`)) return { error: 'Los peones no pueden estar en la primera ni en la última fila.' }
  if (!validateFen(`${board} ${turn} - - 0 1`).ok) return { error: 'Esa posición no es válida.' }

  const rival = turn === 'w' ? 'b' : 'w'
  if (load(board, rival).inCheck()) {
    const [mine, theirs] = turn === 'w' ? ['blancas', 'negras'] : ['negras', 'blancas']
    return { error: `Las ${theirs} están en jaque, así que no pueden mover las ${mine}. Cambia el turno o una pieza.` }
  }
  // shortcut: se supone que pueden enrocar si rey y torre siguen en su casilla, y sin captura al paso; preguntarlo si alguien lo echa en falta.
  const game = load(board, turn)
  const at = (square: string, letter: string) => {
    const piece = game.get(square as Square)
    return piece && (piece.color === 'w' ? piece.type.toUpperCase() : piece.type) === letter
  }
  const castling = [['K', 'e1', 'h1'], ['Q', 'e1', 'a1'], ['k', 'e8', 'h8'], ['q', 'e8', 'a8']]
    .filter(([right, king, rook]) => (right < 'a' ? at(king, 'K') && at(rook, 'R') : at(king, 'k') && at(rook, 'r')))
    .map(([right]) => right).join('')
  return { fen: `${board} ${turn} ${castling || '-'} - 0 1` }
}
