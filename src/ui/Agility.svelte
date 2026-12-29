<script lang="ts">
  import { Chess } from 'chess.js'
  import { onDestroy } from 'svelte'
  import { Round } from '../app/round.svelte'
  import { systems, type Side } from '../data/repertoire'
  import { freePiece, mateInOne, openingRun, risingTactics, squareHint, type Puzzle, type TaskSource } from '../domain/drill'
  import { records } from '../infra/records.svelte'
  import Board from './Board.svelte'
  import { route } from './router.svelte'

  // El identificador es también la dirección donde se repasa esa línea.
  /** Al venir de una apertura se practica solo esa. */
  let only = route.parts[2]
  const openings = () => systems.filter((s) => !only || s.id === only).flatMap((s) => s.lines.map((l, i) => ({ id: `g/${s.id}/practicar/${i}`, name: s.name, side: s.side, moves: l.moves })))

  interface Drill { id: string; name: string; seconds: number; task: string; why: string; source?: (p: Puzzle[]) => TaskSource; each?: boolean }
  const DRILLS: Drill[] = [
    { id: 'coordenadas', name: 'Coordenadas', seconds: 60, task: 'Toca la casilla que se pide.', why: 'Ubicarte sin pensar te ahorra segundos en cada jugada.' },
    { id: 'gratis', name: 'Pieza gratis', seconds: 90, task: 'Captura una pieza que el rival no pueda recapturar.', why: 'Las piezas regaladas deciden la mayoría de partidas rápidas.', source: freePiece },
    { id: 'mate', name: 'Mate en 1', seconds: 90, task: 'Da jaque mate en una jugada.', why: 'Rematar al instante evita perder por tiempo una partida ganada.', source: mateInOne },
    { id: 'tactica', name: 'Táctica en subida', seconds: 180, task: 'Encuentra la mejor jugada. Cada acierto sube el nivel.', why: 'Reconocer dobles, clavadas y descubiertas a la primera.', source: risingTactics },
    { id: 'apertura', name: 'Apertura relámpago', seconds: 60, task: 'Juega tu apertura para bullet sin pararte. Cuenta cada jugada.', why: 'Si las ocho primeras salen solas, te queda reloj para pensar después.', source: () => openingRun(openings()), each: true },
  ]

  let puzzles = $state.raw<Puzzle[]>()
  let failed = $state(false)
  let drill = $state.raw<Drill>()
  let round = $state.raw<Round>()
  let side = $state<Side>('w')
  let record = $state(false)
  let typed = $state('')
  let labels = $state(true)

  import('../data/puzzles.json').then(
    (m) => (puzzles = m.default as unknown as Puzzle[]),
    () => (failed = true),
  )
  onDestroy(() => round?.dispose())

  const following = $derived(drill && DRILLS[DRILLS.indexOf(drill) + 1])
  const dests = $derived.by(() => {
    const map = new Map<string, string[]>()
    if (round?.fen) for (const m of new Chess(round.fen).moves({ verbose: true })) map.set(m.from, [...(map.get(m.from) ?? []), m.to])
    return map
  })
  const squares = $derived(Array.from({ length: 64 }, (_, i) => {
    const at = side === 'w' ? i : 63 - i
    return 'abcdefgh'[at % 8] + (8 - Math.floor(at / 8))
  }))

  function start(next: Drill) {
    round?.dispose()
    drill = next
    record = false
    // El color de las coordenadas cambia al azar para dominar los dos lados.
    side = Math.random() < 0.5 ? 'w' : 'b'
    round = new Round({
      seconds: next.seconds,
      source: next.source?.(puzzles!),
      each: next.each,
      onfinish: (score) => (record = records.save(next.id, score)),
    })
  }

  // Se llega así desde «Para bullet»; las demás pruebas esperan a que carguen los ejercicios.
  if (route.parts[1] === 'apertura') start(DRILLS.at(-1)!)

  function quit() {
    only = ''
    round?.dispose()
    round = undefined
  }

  function submit(e: SubmitEvent) {
    e.preventDefault()
    if (typed.trim()) round?.move(typed.trim())
    typed = ''
  }

  const clock = (ms: number) => {
    const s = Math.ceil(ms / 1000)
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  }
</script>

{#if !round || !drill}
  <h1>Agilidad</h1>
  <p class="intro">Cinco pruebas contrarreloj. Hazlas seguidas antes de jugar: son 8 minutos.</p>
  {#if failed}<p class="error" role="alert">No se pudieron cargar las posiciones. Recarga la página.</p>{/if}
  <ol>
    {#each DRILLS as d (d.id)}
      <li>
        <div>
          <h2>{d.name}</h2>
          <p>{d.task}</p>
          <p class="why">{d.why}</p>
        </div>
        <p class="best">{#if records.best[d.id]}Récord <strong>{records.best[d.id]}</strong>{:else}Sin récord{/if}</p>
        <button class="btn main" disabled={!!d.source && !puzzles} onclick={() => start(d)}>Empezar <span class="visually-hidden">{d.name},</span>{clock(d.seconds * 1000)}</button>
      </li>
    {/each}
  </ol>
{:else}
  <div class="round">
    <div class="board">
      {#if drill.source}
        <Board fen={round.fen} side={round.side} lastMove={round.last} revision={round.revision}
          movable={round.busy || round.over ? undefined : round.turn} {dests} arrow={round.arrow} flash={round.flash}
          label="Tablero: {drill.name}" onmove={(m) => round!.move(m)} />
      {:else}
        <div class="grid mini" role="group" aria-label="Tablero vacío visto con {side === 'w' ? 'blancas' : 'negras'}">
          {#each squares as sq, i (sq)}
            <button aria-label={sq} disabled={round.over} onclick={() => round!.pickSquare(sq)}>
              {#if labels && i % 8 === 0}<span class="rank" aria-hidden="true">{sq[1]}</span>{/if}
              {#if labels && i >= 56}<span class="file" aria-hidden="true">{sq[0]}</span>{/if}
              {#if round.flash?.square === sq && !round.flash.ok}<span class="wrong" aria-hidden="true">{sq}</span>{/if}
              {#if round.flash?.square === sq}{#key round.flash.n}<span class={['dot', { bad: !round.flash.ok }]}></span>{/key}{/if}
            </button>
          {/each}
        </div>
      {/if}
    </div>

    <div class="panel">
      <h1>{drill.name}</h1>
      {#if round.over}
        <div role="status">
          <p class="big">{round.score}</p>
          <p>{record ? '¡Récord nuevo!' : `Tu récord es ${records.best[drill.id] ?? 0}.`}</p>
        </div>
        {#if round.missed.length}
          <p>Repasa con calma lo que fallaste:
            {#each round.missed as id, i (i)}<a href={id.startsWith('g/') ? `#/${id}` : `https://lichess.org/training/${id}`} target={id.startsWith('g/') ? undefined : '_blank'} rel="noreferrer">fallo {i + 1}</a>{' '}{/each}
          </p>
        {/if}
        <div class="actions">
          {#if following}<button class="btn main" disabled={!puzzles} onclick={() => start(following)}>Seguir con {following.name}</button>{/if}
          <button class="btn" onclick={() => start(drill!)}>Otra vez</button>
          <button class="btn" onclick={quit}>Ver todas</button>
        </div>
      {:else}
        <div class={['bar', { low: round.left < 10_000 }]}><span style="transform:scaleX({round.left / (drill.seconds * 1000)})"></span></div>
        <dl>
          <div><dt>Tiempo</dt><dd>{clock(round.left)}</dd></div>
          <div><dt>Aciertos</dt><dd>{round.score}</dd></div>
          {#if drill.source}<div><dt>Vidas</dt><dd>{round.lives}</dd></div>{/if}
        </dl>
        {#if drill.source}
          <p class="ask" role="status">{round.arrow ? 'Era esta. Sigue la flecha.' : `${round.task?.name ? `${round.task.name}.` : drill.task} Mueves con ${round.side === 'w' ? 'blancas' : 'negras'}.`}</p>
          <form onsubmit={submit}>
            <input class="field" bind:value={typed} placeholder="Escribe: Qh7" aria-label="Escribe la jugada" autocomplete="off" autocapitalize="off" spellcheck="false" />
            <button class="btn">Jugar</button>
          </form>
        {:else}
          <p>Ves el tablero con {side === 'w' ? 'blancas' : 'negras'}. Toca:</p>
          <p class="big target" role="status">{round.square}</p>
          <p class="hint" role="status">{round.flash && !round.flash.ok ? squareHint(round.flash.square, round.square, side) : 'La letra es la columna; el número, la fila.'}</p>
          <button class="btn" aria-pressed={!labels} onclick={() => (labels = !labels)}>Sin letras ni números</button>
        {/if}
        <button class="btn" onclick={quit}>Salir</button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .intro { margin: 0.4rem 0 1.4rem; font-size: 1.1rem; }
  .error { padding: 0.6rem 0.8rem; margin-bottom: 1rem; background: var(--bad-bg); border-radius: var(--radius); }
  ol { list-style: none; margin: 0; padding: 0; border-radius: var(--radius); background: var(--panel); }
  li { display: grid; grid-template-columns: minmax(0, 1fr) 7rem auto; align-items: center; gap: 0.6rem 1.5rem; padding: 1.1rem 1.25rem; }
  li + li { border-top: 1px solid var(--line); }
  h2 { font-size: 1.35rem; margin-bottom: 0.2rem; }
  .why { color: var(--soft); }
  li .btn { gap: 0.4rem; font-variant-numeric: tabular-nums; }
  .round { display: grid; grid-template-columns: minmax(0, 1fr) 21rem; gap: 1.5rem 2rem; align-items: start; }
  .board { width: 100%; max-width: max(20rem, calc(100dvh - 7rem)); justify-self: center; }
  /* minmax(0) impide que el contenido estire una fila y la separe del dibujo. */
  .grid { display: grid; grid-template: repeat(8, minmax(0, 1fr)) / repeat(8, minmax(0, 1fr)); aspect-ratio: 1; }
  .grid button { position: relative; display: grid; place-items: center; padding: 0; border: 0; background: none; cursor: pointer; }
  .grid button:focus-visible { outline-offset: -4px; }
  .grid button > * { grid-area: 1 / 1; }
  .rank, .file { position: absolute; font-size: clamp(0.8rem, 1.6vw, 1.15rem); font-weight: 700; line-height: 1; color: #3b1a12; }
  .rank { top: 0.25rem; left: 0.3rem; }
  .file { right: 0.3rem; bottom: 0.25rem; }
  .wrong { z-index: 1; padding: 0.1rem 0.45rem; border-radius: 0.3rem; background: var(--rail); color: #fff; font-weight: 700; }
  .hint { min-height: 3rem; font-weight: 500; }
  .dot { width: 70%; aspect-ratio: 1; border-radius: 50%; background: #2f8f3a; animation: pop 420ms var(--ease) both; }
  .dot.bad { background: #7d1e13; }
  @keyframes pop { from { transform: scale(0.3); opacity: 1; } to { transform: scale(1.2); opacity: 0; } }
  .panel { display: grid; gap: 1rem; padding: 1.1rem; background: var(--panel); border-radius: var(--radius); }
  .bar { height: 0.7rem; background: var(--rail); border-radius: 0.35rem; overflow: hidden; }
  .bar span { display: block; height: 100%; background: var(--red); transform-origin: left; }
  .bar.low span { background: var(--gold); }
  dl { display: flex; gap: 1.5rem; margin: 0; }
  dt { font-size: 0.9rem; color: var(--soft); }
  dd { margin: 0; font-size: 1.7rem; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
  .ask { min-height: 4.5rem; font-weight: 500; }
  .big { font-size: 4.5rem; font-weight: 700; line-height: 1; }
  .actions, form { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  form input { flex: 1; min-width: 0; }
  @media (max-width: 860px) {
    .round { grid-template-columns: minmax(0, 1fr); }
    .panel { order: -1; gap: 0.6rem; }
    .ask { min-height: 3rem; }
    li { grid-template-columns: minmax(0, 1fr) auto; }
    li > div { grid-column: 1 / -1; }
  }
</style>
