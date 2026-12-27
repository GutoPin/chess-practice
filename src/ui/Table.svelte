<script lang="ts">
  // Mesa de juego: tablero, planilla, comentario y controles de una sesión.
  import type { Snippet } from 'svelte'
  import { ELOS } from '../domain/bot'
  import type { Session } from '../app/session.svelte'
  import Board from './Board.svelte'
  import { moveNumber, type Mark } from './marks'
  import Scoresheet from './Scoresheet.svelte'

  const { session, title, marks = [], bot = false, done }: { session: Session; title: string; marks?: Mark[]; bot?: boolean; done?: Snippet } = $props()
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

<div class="table">
  <div class="board">
    <Board fen={session.fen} side={session.side} lastMove={session.lastMove} revision={session.revision}
      movable={session.movable} dests={session.dests} check={session.inCheck} arrow={session.arrow}
      flash={session.flash} label="Tablero: {title}" onmove={(m) => session.move(m)} />
  </div>

  <div class="side">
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
          <button class="btn" onclick={() => session.undo()} disabled={session.thinking || (bot && session.finished)}>Deshacer</button>
          {#if !bot}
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
  .marks { display: flex; margin: 0; padding: 0; list-style: none; border-top: 2px solid var(--ink); background: var(--paper); }
  .marks li { flex: 1; min-width: 0; }
  .marks li + li { border-left: 1px solid var(--rule); }
  .marks button { display: grid; width: 100%; height: 100%; min-height: 3rem; padding: 0.4rem 0.5rem; border: 0; border-bottom: 4px solid var(--rule); background: none; color: inherit; font-size: 0.88rem; font-weight: 600; line-height: 1.25; text-align: left; }
  .marks button:enabled { cursor: pointer; }
  .marks button:enabled:hover { background: var(--desk); }
  .marks button:focus-visible { outline-offset: -3px; }
  .marks button[aria-current] { background: var(--yellow); }
  .marks small { font-weight: 500; }
  .marks .reached { border-bottom-color: var(--ink); }
  .marks .falla.reached { border-bottom-color: var(--bad); }
  .marks .gana.reached { border-bottom-color: var(--good); }
  .table { display: grid; grid-template-columns: minmax(0, 1fr) 21rem; gap: 1.25rem; align-items: start; }
  .board { width: 100%; max-width: max(20rem, calc(100dvh - 13rem)); justify-self: center; }
  .side { display: flex; flex-direction: column; border-radius: 0.6rem; overflow: hidden; background: var(--paper); }
  .side :global(.sheet) { height: 20rem; }
  .feedback { min-height: 5.2rem; padding: 0.8rem 0.9rem; font-weight: 500; background: var(--desk); border-block: 2px solid var(--ink); transition: background 160ms; }
  .feedback.info { background: #eef1fb; }
  .feedback.bien { background: #bfe9d3; }
  .feedback.duda { background: var(--yellow); }
  .feedback.mal { background: var(--pink); }
  .controls { display: flex; flex-wrap: wrap; gap: 0.5rem; padding: 0.8rem 0.9rem 0; }
  .controls > :global(.btn) { flex: 1 1 auto; }
  .level { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; width: 100%; }
  form { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 0.5rem; padding: 0.8rem 0.9rem 0.9rem; }
  form label { grid-column: 1 / -1; font-size: 0.9rem; color: var(--ink-soft); }
  form input { min-width: 0; }
  @media (max-width: 860px) {
    .table { grid-template-columns: minmax(0, 1fr); }
    .board { justify-self: center; }
    .side { display: flex; }
    .feedback { order: -1; min-height: 4.4rem; border-top: 0; }
    .controls { order: -1; padding-bottom: 0.8rem; }
    .side :global(.sheet) { height: 13rem; }
  }
</style>
