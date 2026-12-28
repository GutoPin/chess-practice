<script lang="ts">
  // Portada viva: reproduce las trampas del repertorio, una tras otra.
  import { Chess } from 'chess.js'
  import { allTraps, findGroup, groups, mateUrl, worthPlaying } from '../data/repertoire'
  import Board from './Board.svelte'
  import { reducedMotion } from './motion'

  const shown = allTraps.filter((t) => worthPlaying(groups.find((g) => g.name === t.group)!))
  const STEP_MS = 850
  const HOLD_STEPS = 4

  let index = $state(0)
  let ply = $state(0)
  let running = $state(!reducedMotion())

  const trap = $derived(shown[index])
  const moves = $derived(trap.moves.split(' '))
  const group = $derived(findGroup(groups.find((g) => g.name === trap.group)!.id)!)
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
        index = (index + 1) % shown.length
      }
    }, STEP_MS)
    return () => clearInterval(timer)
  })
</script>

<section>
  <div class="copy">
    <h1>Entrega el peón. Aprende qué viene después.</h1>
    <p>Mira cada gambito, juégalo de memoria y rota sus variantes. Si fallas, el motor te explica cuánto cuesta.</p>
    <div class="now">
      <span><strong>{trap.name}</strong><span class="move">{moves[Math.min(ply, moves.length) - 1] ?? '…'}</span></span>
      <span class="actions">
        <a class="btn main" href={trap.moves.endsWith('#') ? mateUrl(trap.name) : `#/g/${group.id}/trampas`}>Practicar trampa</a>
        <button class="btn" onclick={() => (running = !running)}>{running ? 'Pausar' : 'Reproducir'}</button>
      </span>
    </div>
  </div>
  <div class="board"><Board fen={position.fen} side={trap.side} lastMove={position.last} check={position.check} label="Demostración: {trap.name}" /></div>
</section>

<style>
  section { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 25rem); gap: 2rem clamp(1.5rem, 5vw, 5rem); align-items: center; padding: 0.75rem 0 2rem; }
  h1 { font-size: clamp(2.3rem, 5.2vw, 4.4rem); font-weight: 700; letter-spacing: -0.045em; line-height: 1; }
  .copy > p { max-width: 46ch; margin: 1.1rem 0 1.8rem; font-size: 1.15rem; }
  .now { display: grid; gap: 0.8rem; padding-top: 0.9rem; border-top: 2px solid var(--ink); }
  .now > span:first-child { display: flex; justify-content: space-between; align-items: baseline; font-size: 1.1rem; min-height: 2.6rem; }
  .move { font-family: var(--hand); font-size: 1.7rem; line-height: 1.4; }
  .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  @media (max-width: 760px) { section { grid-template-columns: minmax(0, 1fr); } .board { max-width: 25rem; } }
</style>
