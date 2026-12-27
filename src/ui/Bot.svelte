<script lang="ts">
  // Partida completa contra un bot del Elo elegido.
  import { onDestroy, untrack } from 'svelte'
  import { Session } from '../app/session.svelte'
  import { gambitsPlayed } from '../data/finder'
  import { findGroup, titleOf, type Side } from '../data/repertoire'
  import { ELOS } from '../domain/bot'
  import { buildTree } from '../domain/tree'
  import type { Result } from '../domain/usage'
  import { usage } from '../infra/usage.svelte'
  import Table from './Table.svelte'

  const RESULTS: Record<Result, string> = { win: 'Ganaste', draw: 'Tablas', loss: 'Perdiste' }

  let elo = $state(usage.data.elo ?? 800)
  let color = $state<Side | ''>('')
  let game = $state.raw<{ key: string; elo: number; session: Session }>()
  let result = $state<Result>()

  const played = $derived(game ? gambitsPlayed(game.session.moves, game.session.side) : [])

  function start() {
    game?.session.dispose()
    result = undefined
    usage.setElo(elo)
    const session = new Session({ tree: buildTree([]), side: color || (Math.random() < 0.5 ? 'w' : 'b'), mode: 'motor' })
    session.elo = elo
    game = { key: `bot-${Date.now()}`, elo, session }
    session.playOn()
  }

  function end(r: Result) {
    if (!game || result) return
    result = r
    usage.bot(game.elo, r)
    usage.game(game.key, 'bot', played, r)
  }

  function resign() {
    game?.session.resign()
    end('loss')
  }

  $effect(() => {
    const [current, gambits, over] = [game, played, game?.session.result]
    if (current) untrack(() => {
      usage.game(current.key, 'bot', gambits)
      if (over) end(over)
    })
  })
  onDestroy(() => game?.session.dispose())
</script>

{#if game}
  <div class="top">
    <div>
      <h1>Bot de {game.elo}</h1>
      <p>{played.length ? `Has jugado: ${played.map((id) => titleOf(findGroup(id)!)).join(', ')}` : 'Aún no has jugado ningún gambito en esta partida.'}</p>
    </div>
    {#if !result}<button class="btn" onclick={resign}>Rendirme</button>{/if}
    <button class="btn" onclick={() => { game?.session.dispose(); game = undefined }}>Cambiar nivel</button>
  </div>
  <Table session={game.session} title="Partida contra el bot" bot>
    {#snippet done()}
      <strong class="result">{result && RESULTS[result]}</strong>
      <button class="btn main" onclick={start}>Otra partida</button>
    {/snippet}
  </Table>
{:else}
  <h1>Juega contra un bot</h1>
  <p class="intro">Elige su nivel y estrena tus gambitos. Cada partida cuenta en <a href="#/estadisticas">tus estadísticas</a>.</p>
  <form onsubmit={(e) => { e.preventDefault(); start() }}>
    <label>
      <span>Elo del bot <strong>{elo}</strong></span>
      <input type="range" min="0" max={ELOS.length - 1} value={ELOS.indexOf(elo)} aria-valuetext={String(elo)}
        oninput={(e) => (elo = ELOS[+e.currentTarget.value])} />
    </label>
    <div class="colors" role="group" aria-label="Tu color">
      {#each [['', 'Al azar'], ['w', 'Blancas'], ['b', 'Negras']] as [value, text] (value)}
        <button type="button" class="btn" aria-pressed={color === value} onclick={() => (color = value as Side | '')}>{text}</button>
      {/each}
    </div>
    <button class="btn main">Empezar partida</button>
    <p class="note">El Elo es aproximado: no equivale exacto al de Chess.com. Si le ganas casi siempre, súbelo 100 o 200.</p>
  </form>
{/if}

<style>
  h1 { font-size: clamp(1.7rem, 3vw, 2.4rem); }
  .top { display: flex; flex-wrap: wrap; align-items: end; gap: 0.6rem; margin-bottom: 1.1rem; }
  .top > div { flex: 1 1 18rem; }
  .top p, .note { color: var(--ink-soft); }
  .intro { margin: 0.4rem 0 1.6rem; font-size: 1.1rem; }
  form { display: grid; gap: 1.4rem; max-width: 34rem; }
  label { display: grid; gap: 0.4rem; font-weight: 600; }
  label span { display: flex; justify-content: space-between; align-items: baseline; }
  label strong { font-size: 3rem; line-height: 1; font-variant-numeric: tabular-nums; }
  input { width: 100%; min-height: 2.75rem; accent-color: var(--ink); cursor: pointer; }
  .colors { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
  .result { flex: 1 1 100%; font-size: 1.4rem; }
</style>
