<script lang="ts">
  // Tablero vivo: enseña tus jugadas una tras otra, de la entrada al remate.
  import { Chess } from 'chess.js'
  import type { Card } from '../data/plays'
  import Board from './Board.svelte'
  import { reducedMotion } from './motion'

  const { cards }: { cards: Card[] } = $props()
  const STEP_MS = 850
  const HOLD_STEPS = 4

  let index = $state(0)
  let running = $state(!reducedMotion())
  // Sin movimiento se enseña el final de la jugada, no el tablero de salida.
  let ply = $state(reducedMotion() ? Infinity : 0)

  const card = $derived(cards[index % cards.length])
  // Mejor una línea en la que el rival falla: se ve qué se gana.
  const moves = $derived((card.lines.find((l) => l.slip !== undefined) ?? card.lines[0]).moves.split(' '))
  const position = $derived.by(() => {
    const game = new Chess()
    let last: [string, string] | undefined
    for (const san of moves.slice(0, ply)) {
      const m = game.move(san)
      last = [m.from, m.to]
    }
    return { fen: game.fen(), last, check: game.inCheck() }
  })

  $effect(() => {
    if (!running) return
    const timer = setInterval(() => {
      if (document.hidden) return
      if (++ply > moves.length + HOLD_STEPS) {
        ply = 0
        index = (index + 1) % cards.length
      }
    }, STEP_MS)
    return () => clearInterval(timer)
  })
</script>

<figure>
  <Board fen={position.fen} side={card.side} lastMove={position.last} check={position.check} label="Demostración: {card.title}" />
  <figcaption>
    <a href={card.url}>{card.title}</a>
    <span>{moves[Math.min(ply, moves.length) - 1] ?? ''}</span>
    <button onclick={() => { if (ply > moves.length) ply = 0; running = !running }}>{running ? 'Pausar' : 'Reproducir'}</button>
  </figcaption>
</figure>

<style>
  figure { margin: 0; }
  figcaption { display: flex; align-items: center; gap: 0.75rem; min-height: 2.75rem; }
  a { font-weight: 600; }
  span { flex: 1; font-weight: 500; font-variant-numeric: tabular-nums; }
  button { min-height: 2.75rem; padding: 0 0.25rem; border: 0; background: none; font-size: 0.95rem; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }
</style>
