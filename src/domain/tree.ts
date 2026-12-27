export interface Line { name: string; moves: string; book: number }

/** Nodo del árbol de variantes: cada hijo es una jugada conocida. */
export interface TreeNode {
  san: string
  book: boolean
  leaves: number
  children: Map<string, TreeNode>
}

const node = (san: string): TreeNode => ({ san, book: false, leaves: 0, children: new Map() })

export function buildTree(lines: Pick<Line, 'moves' | 'book'>[]): TreeNode {
  const root = node('')
  for (const line of lines) {
    let at = root
    at.leaves++
    line.moves.split(' ').forEach((san, ply) => {
      let next = at.children.get(san)
      if (!next) at.children.set(san, (next = node(san)))
      next.leaves++
      next.book ||= ply < line.book
      at = next
    })
  }
  return root
}

export function findNode(root: TreeNode, moves: string[]): TreeNode | undefined {
  let at: TreeNode | undefined = root
  for (const san of moves) at = at?.children.get(san)
  return at
}

/** Continuaciones ordenadas: primero la que contiene más variantes. */
export const continuations = (at: TreeNode | undefined): TreeNode[] =>
  at ? [...at.children.values()].sort((a, b) => b.leaves - a.leaves) : []
