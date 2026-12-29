<script lang="ts">
  // Mesa de juego: tablero, planilla, comentario y controles de una sesión.
  import type { Snippet } from 'svelte'
  import { ELOS } from '../domain/bot'
  import { clockText, isLow } from '../domain/clock'
  import type { Side } from '../data/repertoire'
  import type { Session } from '../app/session.svelte'
  import Board from './Board.svelte'
  import { moveNumber, type Mark } from './marks'
  import Scoresheet from './Scoresheet.svelte'

  interface Props {
    session: Session
    title: string
    marks?: Mark[]
    /** Nombre del rival si es una partida entera contra el bot. */
    rival?: string
    /** Consejos encima de la planilla. */
    coach?: Snippet
    done?: Snippet
  }
  const { session, title, marks = [], rival, coach, done }: Props = $props()
  const ply = $derived(session.entries.length)

  let typed = $state('')

  function submit(e: SubmitEvent) {
    e.preventDefault()
    if (typed.trim()) session.move(typed.trim())
    typed = ''
  }

  function onkeydown(e: KeyboardEvent) {
    if (session.mode !== 'ver' || (e.target as HTMLElement).closest('input, select')) return
    if (e.key === 'ArrowRight') session.next()
    else if (e.key === 'ArrowLeft') session.goTo(session.entries.length - 1)
    else return
    e.preventDefault()
  }
</script>

<svelte:window {onkeydown} />

{#snippet player(name: string, color: Side, turn: boolean)}
  <p class={['player', { turn }]}>
    <span class="cg-wrap"><piece class="{color === 'w' ? 'white' : 'black'} king"></piece></span>{name}
    {#if turn}<small>{name === 'Tú' ? 'Te toca' : 'Pensando…'}</small>{/if}
    {#if session.clock}
      <span class={['clock', { on: session.clock.running === color, low: isLow(session.clock.left[color]) }]} role="timer" aria-label="Reloj: {name}">{clockText(session.clock.left[color])}</span>
    {/if}
  </p>
{/snippet}

<div class="table">
  <div class={['board', { named: rival }]}>
    {#if rival}{@render player(rival, session.side === 'w' ? 'b' : 'w', session.thinking)}{/if}
    <Board fen={session.fen} side={session.side} lastMove={session.lastMove} revision={session.revision}
      movable={session.movable} premove={!!session.clock && !session.finished} dests={session.dests} check={session.inCheck} arrow={session.arrow}
      flash={session.flash} badge={session.badge} label="Tablero: {title}" onmove={(m) => session.move(m)} />
    {#if rival}{@render player('Tú', session.side, !!session.movable)}{/if}
  </div>

  <div class="side">
    {@render coach?.()}
    <Scoresheet {session} {marks} />
    {#if marks.length}
      <ol class="marks" aria-label="Momentos clave">
        {#each marks as m (m.kind)}
          <li><button class={[m.kind, { reached: ply >= m.ply }]} disabled={session.mode !== 'ver'}
            aria-current={ply === m.ply ? 'step' : undefined} onclick={() => session.goTo(m.ply)}>
            <!-- Al practicar no se escribe la jugada: sería la respuesta. -->
            <span>{m.title}</span><small>{moveNumber(m.ply)} {session.mode === 'ver' ? session.path[m.ply - 1] : ply >= m.ply ? session.moves[m.ply - 1] : ''}</small>
          </button></li>
        {/each}
      </ol>
    {/if}
    <p class="feedback {session.feedback.tone}" role="status">{session.feedback.text}</p>
    <div class="controls">
      {#if session.mode === 'ver'}
        <button class="btn" onclick={() => session.goTo(0)} aria-label="Ir al inicio">Inicio</button>
        <button class="btn" onclick={() => session.goTo(session.entries.length - 1)}>Atrás</button>
        <button class="btn main" onclick={session.next}>Siguiente</button>
        <button class="btn" aria-pressed={session.playing} onclick={() => session.togglePlay()}>{session.playing ? 'Pausar' : 'Reproducir'}</button>
      {:else}
        {#if session.finished && done}{@render done()}{/if}
        {#if session.mode === 'practicar'}
          {#if !session.finished}<button class="btn" onclick={() => session.hint()} disabled={!session.movable}>Pista</button>{/if}
          <button class="btn" onclick={session.restart}>Repetir</button>
        {:else}
          {#if !session.clock}<button class="btn" onclick={() => session.undo()} disabled={session.thinking || (!!rival && session.finished)}>Deshacer</button>{/if}
          {#if !rival}
            <button class="btn" onclick={session.restart}>Volver a la línea</button>
            <label class="level">Elo del rival
              <select class="field" bind:value={session.elo}>{#each ELOS as elo (elo)}<option value={elo}>{elo}</option>{/each}</select>
            </label>
          {/if}
        {/if}
      {/if}
    </div>
    <form onsubmit={submit}>
      <label for="san">Escribe la jugada</label>
      <input id="san" class="field" bind:value={typed} placeholder="Nf3" autocomplete="off" autocapitalize="off" spellcheck="false" />
      <button class="btn" disabled={!session.movable}>Jugar</button>
    </form>
  </div>
</div>

<style>
  .table { display: grid; grid-template-columns: minmax(0, 1fr) 23rem; gap: 1.25rem; align-items: start; }
  .board { width: 100%; max-width: max(20rem, calc(100dvh - 13rem)); justify-self: center; }
  .board.named { max-width: max(20rem, calc(100dvh - 17.5rem)); }
  .player { display: flex; align-items: center; gap: 0.6rem; padding: 0.35rem 0; color: var(--soft); font-weight: 600; }
  .player.turn { color: var(--text); }
  .player .cg-wrap { width: 2rem; height: 2rem; border-radius: 0.35rem; background: var(--sq-dark); }
  .player piece { width: 100%; height: 100%; }
  .player small { margin-left: auto; padding: 0.15rem 0.6rem; border-radius: 0.35rem; background: var(--text); color: var(--rail); font-size: 0.85rem; }
  .clock { margin-left: auto; min-width: 5.2rem; padding: 0.1rem 0.6rem; border-radius: 0.35rem; background: var(--panel); font-size: 1.45rem; font-variant-numeric: tabular-nums; text-align: center; }
  .player small + .clock { margin-left: 0; }
  .clock.on { background: var(--text); color: var(--rail); }
  .clock.low { background: var(--bad-bg); color: var(--text); }
  .clock.on.low { background: var(--red); color: #fff; }
  .side { display: flex; flex-direction: column; border-radius: var(--radius); overflow: hidden; background: var(--panel); }
  .side :global(.sheet) { height: 17rem; }
  .side:has(> :global(.coach)) :global(.sheet) { height: 12rem; }
  .marks { display: flex; margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--line); }
  .marks li { flex: 1; min-width: 0; }
  .marks li + li { border-left: 1px solid var(--line); }
  .marks button { display: grid; align-content: start; width: 100%; height: 100%; min-height: 3rem; padding: 0.4rem 0.6rem; border: 0; border-bottom: 4px solid var(--line); background: none; color: inherit; font-size: 0.88rem; font-weight: 600; line-height: 1.25; text-align: left; }
  .marks button:enabled { cursor: pointer; }
  .marks button:enabled:hover { background: var(--raised); }
  .marks button:focus-visible { outline-offset: -3px; }
  .marks button[aria-current] { background: var(--gold); color: var(--on-gold); }
  .marks small { font-weight: 500; }
  .marks .reached { border-bottom-color: var(--text); }
  .marks .falla.reached { border-bottom-color: var(--bad); }
  .marks .gana.reached { border-bottom-color: var(--good); }
  .feedback { min-height: 5rem; padding: 0.8rem 1rem; font-weight: 500; background: var(--raised); transition: background 160ms; }
  .feedback.bien { background: var(--good-bg); }
  .feedback.duda { background: var(--warn-bg); }
  .feedback.mal { background: var(--bad-bg); }
  .controls { display: flex; flex-wrap: wrap; gap: 0.5rem; padding: 0.8rem 1rem 0; }
  .controls > :global(.btn) { flex: 1 1 auto; }
  .level { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; width: 100%; }
  form { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 0.5rem; padding: 0.8rem 1rem 1rem; }
  form label { grid-column: 1 / -1; font-size: 0.9rem; color: var(--soft); }
  form input { min-width: 0; }
  @media (max-width: 860px) {
    .table { grid-template-columns: minmax(0, 1fr); gap: 0.6rem; }
    .side > :global(*) { order: 1; }
    .side > :global(.coach) { order: -2; }
    .feedback { order: -1; min-height: 4.4rem; }
    .controls { order: -1; padding-bottom: 0.8rem; }
    .side :global(.sheet) { height: 13rem; }
  }
</style>
