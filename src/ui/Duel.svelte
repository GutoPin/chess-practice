<script lang="ts">
  // «En partida» contra un bot: juegas de verdad y al lado sale lo que te puede entrar.
  import { DEFAULT_POSITION } from 'chess.js'
  import { onDestroy, untrack } from 'svelte'
  import { advise, type Advice } from '../app/advice'
  import { Session } from '../app/session.svelte'
  import { chancesAt, gambitsPlayed, openingReply, type Chance } from '../data/finder'
  import { findGroup, titleOf, type Side } from '../data/repertoire'
  import { ENGINE_MIN_ELO } from '../domain/bot'
  import { buildTree } from '../domain/tree'
  import { analyse } from '../infra/engine'
  import { picks } from '../infra/picks.svelte'
  import { usage } from '../infra/usage.svelte'
  import Table from './Table.svelte'

  interface Props {
    /** Posición de salida y jugadas ya hechas: el bot sigue desde ahí. */
    from: string
    moves: string[]
    side: Side
    elo: number
    minutes: number
    onleave: (moves: string[]) => void
  }
  // La página monta otra partida si cambia algo de esto.
  const { from, moves, side, elo, minutes, onleave }: Props = $props()
  const RESULTS = { win: 'Ganaste', draw: 'Tablas', loss: 'Perdiste' }
  const NOTES: Record<Chance['kind'], string> = {
    mate: 'Tu rival falló: remata', dentro: 'Ya estás dentro: sigue así', ahora: 'Puedes jugarlo ya', trampa: 'Mate, si tu rival falla', luego: 'Vas de camino',
  }

  const custom = untrack(() => from !== DEFAULT_POSITION)
  const before = untrack(() => new Set(custom ? [] : gambitsPlayed(moves, side)))

  function create() {
    const session = new Session({
      tree: buildTree([]), side, mode: 'motor', fen: custom ? from : undefined, moves, minutes,
      opening: (fen) => openingReply(fen, side, elo < ENGINE_MIN_ELO),
    })
    session.elo = elo
    session.playOn()
    return session
  }
  let session = $state.raw(create())
  let key = `bot-${Date.now()}`
  onDestroy(() => session.dispose())

  function again() {
    session.dispose()
    key = `bot-${Date.now()}`
    mine = ''
    session = create()
  }

  // Con la ayuda delante el resultado no mide tu nivel: se anota qué gambitos salieron, no quién ganó.
  const played = $derived(custom ? [] : gambitsPlayed(session.moves, side).filter((id) => !before.has(id)))
  $effect(() => {
    const ids = played
    untrack(() => usage.game(key, 'bot', ids))
  })

  /** Última posición en la que te tocó mover: la lista no parpadea mientras piensa el bot. */
  let mine = $state('')
  $effect(() => { if (session.movable) mine = session.fen })
  const ready = $derived(!!session.movable && session.fen === mine)
  const chances = $derived(mine ? chancesAt(mine, side, picks.ids) : [])
  const hot = $derived(chances[0]?.kind === 'mate' && !session.finished)

  let hint = $state.raw<{ fen: string; advice?: Advice | 'error' }>()
  async function ask() {
    const fen = session.fen
    hint = { fen }
    const wanted = chances.find((c) => c.kind === 'dentro' || c.kind === 'ahora')?.san
    const advice = await advise(session.moves, wanted, analyse, from).catch(() => 'error' as const)
    if (session.fen !== fen || !session.movable) return
    hint = { fen, advice }
    if (advice !== 'error') session.point(advice.san)
  }
  const shown = $derived(hint?.fen === session.fen && !session.finished ? hint : undefined)
</script>

<div class="top">
  <div>
    <h1>Bot de {elo}{minutes ? `, ${minutes} min` : ''}</h1>
    <p>Juega en el tablero o toca una jugada de la lista.</p>
  </div>
  {#if !session.result}<button class="btn" onclick={() => session.resign()}>Rendirme</button>{/if}
  <button class="btn" onclick={() => onleave(session.moves)}>{session.result ? 'Repasarla' : 'Quitar el bot'}</button>
</div>

<Table {session} title="Partida contra el bot" rival="Bot de {elo}" {coach}>
  {#snippet done()}
    <strong class="result">{session.result && RESULTS[session.result]}</strong>
    <button class="btn main" onclick={again}>Otra partida</button>
  {/snippet}
</Table>

{#snippet coach()}
  <section class={['coach', { hot }]} aria-label="Lo que te puede salir">
    <div class="head">
      <h2 aria-live="polite">{session.finished ? 'Lo que jugaste' : hot ? '¡Tienes un mate a mano!' : 'Lo que te puede salir'}</h2>
      {#if !session.finished}<button class="btn" disabled={!ready || !!shown} onclick={ask}>¿Qué juego?</button>{/if}
    </div>
    {#if shown}
      <p class="hint" aria-live="polite">
        {#if !shown.advice}Pensando…{:else if shown.advice === 'error'}El motor no cargó. Recarga la página.{:else}Juega <strong>{shown.advice.san}</strong>. {shown.advice.why}{/if}
      </p>
    {/if}
    {#if session.finished}
      <p>{played.length ? `${played.map((id) => titleOf(findGroup(id)!)).join(', ')}.` : 'En esta partida no ofreciste ningún gambito.'} Pulsa «Repasarla» para verla jugada a jugada con el motor.</p>
    {:else if chances.length}
      <ul>
        {#each chances as c (c.kind + c.id)}
          <li>
            <button class={['btn', { main: c.kind === 'mate' }]} disabled={!ready} onclick={() => session.move(c.san)} aria-label="Jugar {c.san}, {c.title}">{c.san}</button>
            <div><strong>{c.title}</strong><span>{NOTES[c.kind]}{c.kind === 'luego' && c.steps > 1 ? `, en ${c.steps} jugadas` : ''}</span></div>
          </li>
        {/each}
      </ul>
    {:else}
      <p>{mine ? 'Desde aquí ya no entra ningún gambito ni mate de apertura. Saca piezas, enroca y mira qué deja suelto el bot.' : 'Empieza el bot: fíjate en su primera jugada.'}</p>
    {/if}
  </section>
{/snippet}

<style>
  .top { display: flex; flex-wrap: wrap; align-items: end; gap: 0.6rem; margin-bottom: 1rem; }
  .top > div { flex: 1 1 18rem; }
  .top p { color: var(--soft); }
  .result { flex: 1 1 100%; font-size: 1.4rem; }
  .coach { display: flex; flex-direction: column; gap: 0.6rem; min-height: 17rem; padding: 0.95rem 1rem 1rem; background: var(--selected); transition: background 180ms; }
  .coach.hot { background: var(--gold); color: var(--on-gold); }
  h2 { font-size: 1.15rem; }
  ul { display: grid; gap: 0.4rem; margin: 0; padding: 0; list-style: none; }
  li { display: flex; align-items: center; gap: 0.7rem; }
  li .btn { flex: none; width: 4.6rem; min-height: 2.6rem; padding-inline: 0.2rem; }
  li div { display: grid; min-width: 0; line-height: 1.25; }
  li strong { font-weight: 600; }
  li span { font-size: 0.88rem; }
  .hot .btn:not(.main) { background: var(--on-gold); color: #fff; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 0.6rem; min-height: 2.75rem; }
  .head .btn { flex: none; }
  .hint { padding: 0.5rem 0.7rem; border-radius: 0.35rem; background: rgb(0 0 0 / 0.25); }
  .hot .hint { background: rgb(255 255 255 / 0.35); }
  .hint strong { font-size: 1.15rem; }
  /* En el móvil manda el tablero: título y botones, en una fila. */
  @media (max-width: 560px) {
    .top { flex-wrap: nowrap; align-items: center; }
    .top > div { flex: 1; }
    .top h1 { font-size: 1.15rem; }
    .top p { display: none; }
    .top .btn { padding-inline: 0.7rem; }
  }
</style>
