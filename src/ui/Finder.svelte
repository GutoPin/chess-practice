<script lang="ts">
  import { Chess, DEFAULT_POSITION } from 'chess.js'
  import type { MoveInput } from '../app/session.svelte'
  import { advise, type Advice } from '../app/advice'
  import { findGambits, findMates, gambitsPlayed } from '../data/finder'
  import { findGroup, groups, mateUrl, nameAt, noteOf, shortName, titleOf, type Group, type Side } from '../data/repertoire'
  import type { Match } from '../domain/finder'
  import { outlook } from '../domain/judge'
  import { buildFen } from '../domain/setup'
  import { analyse } from '../infra/engine'
  import { usage } from '../infra/usage.svelte'
  import Board from './Board.svelte'
  import Duel from './Duel.svelte'
  import Editor from './Editor.svelte'
  import Rival from './Rival.svelte'
  import { route } from './router.svelte'

  const PAGE = 10
  const FEW_MATES = 3

  /** Posición puesta a mano que viene en la URL, si es válida. */
  function startFromUrl(): string {
    const [board, turn] = (route.parts[3] ?? '').split(' ')
    const built = buildFen(board, turn === 'b' ? 'b' : 'w')
    return 'fen' in built ? built.fen : DEFAULT_POSITION
  }
  /** Recupera la partida de la URL hasta la primera jugada que no sea legal. */
  function fromUrl(): string[] {
    const game = new Chess(start)
    try {
      for (const san of (route.parts[2] ?? '').split('_').filter(Boolean)) game.move(san)
    } catch { /* Enlace editado a mano: se conserva la parte válida. */ }
    return game.history()
  }

  let side = $state<Side>(route.parts[1] === 'b' ? 'b' : 'w')
  let start = $state(startFromUrl())
  let moves = $state(fromUrl())
  let editing = $state(false)
  /** `ajustes`: eligiendo bot y reloj. `juego`: jugando contra él. */
  let bot = $state<'ajustes' | 'juego'>()
  let elo = $state(usage.data.elo ?? 800)
  let minutes = $state(usage.data.minutes ?? 0)
  let typed = $state('')
  let error = $state('')
  let revision = $state(0)
  let limit = $state(PAGE)
  let allMates = $state(false)

  const custom = $derived(start !== DEFAULT_POSITION)
  /** Jugadas desde la posición inicial: en una puesta a mano no hay apertura que nombrar ni gambito que contar. */
  const played = $derived(custom ? [] : moves)
  /** 1 si la primera jugada es de las negras. */
  const late = $derived(start.split(' ')[1] === 'b' ? 1 : 0)
  const position = $derived.by(() => {
    const game = new Chess(start)
    for (const san of moves) game.move(san)
    const last = game.history({ verbose: true }).at(-1)
    const dests = new Map<string, string[]>()
    for (const m of game.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) ?? []), m.to])
    return {
      fen: game.fen(), turn: game.turn(), check: game.inCheck(), dests,
      last: last && ([last.from, last.to] as [string, string]),
    }
  })
  const myTurn = $derived(position.turn === side)
  const search = $derived(findGambits(position.fen, side))
  const mates = $derived(findMates(position.fen, side))

  type Row = Match & { group: Group }
  const rows = $derived(search.matches.map((m): Row => ({ ...m, group: findGroup(m.id)! })))
  const byScore = (a: Row, b: Row) => b.group.score! - a.group.score!
  const inside = $derived(rows.filter((r) => r.remaining <= 0).sort(byScore))
  const now = $derived(rows.filter((r) => r.remaining === 1).sort(byScore))
  // Los más conocidos primero: es el orden del repertorio.
  const later = $derived(rows.filter((r) => r.remaining > 1).sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group)))

  function variantOf(r: Row): string | undefined {
    const name = nameAt(r.via)
    if (!name || name === r.group.name) return
    return shortName({ name }, r.group).replace('Accepted', 'Aceptado').replace(/Declined|Refused/, 'Rechazado')
  }
  /** Nombre de la posición, aunque se haya llegado por otro orden. */
  const opening = $derived(nameAt((inside[0] ?? rows[0])?.via ?? played) ?? nameAt(played))

  /** La última jugada ya no figura en la teoría. */
  const left = $derived(!rows.length && opening === nameAt(played.slice(0, -1)))

  /** Último gambito que estuvo en el tablero, aunque el rival ya se haya salido. */
  const origin = $derived.by(() => {
    if (rows.length) return
    const game = new Chess(start)
    const fens = moves.map((san) => (game.move(san), game.fen()))
    for (const fen of fens.reverse()) {
      const hit = findGambits(fen, side).matches.find((m) => m.remaining <= 0)
      if (hit) return findGroup(hit.id)
    }
  })

  let advice = $state<Advice | 'pensando' | 'error'>()
  $effect(() => {
    const over = !position.dests.size
    // Jugando contra el bot, el motor es para él.
    if (!myTurn || over || bot === 'juego') return void (advice = undefined)
    const wanted = (inside.find((r) => r.next.length) ?? now[0])?.next[0]
    let stale = false
    advice = 'pensando'
    advise(moves, wanted, analyse, start).then((a) => { if (!stale) advice = a }, () => { if (!stale) advice = 'error' })
    return () => { stale = true }
  })
  const tip = $derived(typeof advice === 'object' ? advice : undefined)

  const prompt = $derived(
    !moves.length && !custom ? (side === 'w' ? 'Tu primera jugada' : 'Primera jugada del blanco')
      : myTurn ? 'Tu jugada' : 'Respuesta del rival')

  // Lo que ya venía en la URL se contó cuando se jugó.
  // svelte-ignore state_referenced_locally
  let counted = new Set(gambitsPlayed(played, side))
  let key = `libre-${Date.now()}`
  function newGame(from = DEFAULT_POSITION) {
    start = from
    editing = false
    counted = new Set()
    key = `libre-${Date.now()}`
    update([])
  }

  function update(next: string[]) {
    moves = next
    const fresh = gambitsPlayed(played, side).filter((id) => !counted.has(id))
    for (const id of fresh) counted.add(id)
    if (fresh.length) usage.game(key, 'libre', fresh)
    error = ''
    limit = PAGE
    allMates = false
    // La partida vive en la URL: al volver de una ficha sigue aquí.
    history.replaceState(null, '', `#/partida/${side}/${encodeURIComponent(next.join('_'))}${custom ? `/${encodeURIComponent(start.split(' ', 2).join(' '))}` : ''}`)
  }

  function play(input: MoveInput | string) {
    try {
      update([...moves, new Chess(position.fen).move(input).san])
    } catch {
      error = `${typeof input === 'string' ? input : 'Esa jugada'} no es legal aquí. Revisa si falta una jugada anterior.`
      revision++
    }
  }

  function startBot(e: SubmitEvent) {
    e.preventDefault()
    usage.prefer({ elo, minutes })
    bot = 'juego'
  }

  /** La partida se queda en el tablero para repasarla jugada a jugada. */
  function leaveBot(played: string[]) {
    bot = undefined
    if (!custom) counted = new Set(gambitsPlayed(played, side))
    update(played)
  }

  function choose(next: Side) {
    side = next
    update(moves)
  }

  function submit(e: SubmitEvent) {
    e.preventDefault()
    if (typed.trim()) play(typed.trim())
    typed = ''
  }

  /** "Tú Nf6, rival c4, tú e5" */
  const steps = (path: string[]) =>
    path.map((san, i) => `${(i % 2 === 0) === myTurn ? 'tú' : 'rival'} ${san}`).join(', ')
</script>

{#snippet item(r: Row, text: string, variant?: string)}
  <li>
    <div>
      <a href="#/g/{r.group.id}">{titleOf(r.group)}</a>
      {#if variant}<p class="variant">{variant}</p>{/if}
      <p>{text}</p>
    </div>
    <span class="score">{outlook(r.group.score!)}</span>
    {#if myTurn && r.next[0]}
      <button class="btn main" onclick={() => play(r.next[0])} aria-label="Jugar {r.next[0]}, {titleOf(r.group)}">{r.next[0]}</button>
    {/if}
  </li>
{/snippet}

{#if bot === 'juego'}
  <Duel from={start} {moves} {side} {elo} {minutes} onleave={leaveBot} />
{:else}
<div class="top">
  <div>
    <h1>En partida</h1>
    <p>Juega contra un bot, o mueve tú los dos lados, y mira qué gambitos y mates rápidos te entran. En partidas en línea contra personas, usar ayuda es trampa.</p>
  </div>
  <div class="sides">
    {#if !editing}
      <button class="btn main" aria-expanded={bot === 'ajustes'} disabled={!position.dests.size} onclick={() => (bot = bot ? undefined : 'ajustes')}>Jugar contra un bot</button>
      <button class="btn" onclick={() => { editing = true; bot = undefined }}>Poner una partida empezada</button>
    {/if}
    <div class="sides" role="group" aria-label="Tu color">
      <button class="btn" aria-pressed={side === 'w'} onclick={() => choose('w')}>Con blancas</button>
      <button class="btn" aria-pressed={side === 'b'} onclick={() => choose('b')}>Con negras</button>
    </div>
  </div>
</div>

{#if bot}
  <form class="bot" onsubmit={startBot}>
    <Rival bind:elo bind:minutes />
    <div class="go">
      <button class="btn main big">Empezar con {side === 'w' ? 'blancas' : 'negras'}</button>
      <p>{moves.length || custom ? 'Sigue desde lo que hay en el tablero.' : 'Desde el principio.'}</p>
    </div>
  </form>
{/if}

{#if editing}
  <Editor fen={position.fen} {side} ondone={(fen) => { side = fen.split(' ')[1] as Side; newGame(fen) }} oncancel={() => (editing = false)} />
{:else}
<div class="layout">
  <div class="game">
    <Board fen={position.fen} {side} lastMove={position.last} {revision} movable={position.turn} dests={position.dests}
      check={position.check} arrow={tip && [tip.from, tip.to]} label="Tablero de la partida" onmove={play} />
    <p class="moves">
      {#each moves as san, i (i)}{#if (i + late) % 2 === 0 || !i}<b>{Math.floor((i + late) / 2) + 1}{(i + late) % 2 ? '…' : '.'}</b>{/if}<span>{san}</span>{:else}Sin jugadas todavía{/each}
    </p>
    <p class="opening" role="status">{opening ? `${left ? 'Vienes de' : 'Estás en'}: ${opening}` : custom ? 'Partida puesta a mano.' : 'Aquí saldrá el nombre de la variante.'}</p>
    <form onsubmit={submit}>
      <input class="field" bind:value={typed} placeholder="Escribe: Nf3" aria-label="Escribe la jugada" autocomplete="off" autocapitalize="off" spellcheck="false" />
      <button class="btn">Añadir</button>
      <button class="btn" type="button" disabled={!moves.length} onclick={() => update(moves.slice(0, -1))}>Deshacer</button>
      <button class="btn" type="button" disabled={!moves.length && !custom} onclick={() => newGame()}>Nueva partida</button>
    </form>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </div>

  <div class="results">
    <section class={['advice', { slip: tip?.slip }]} aria-live="polite">
      {#if tip}
        <h2>{tip.slip ? `Tu rival falló con ${moves.at(-1)}. ` : ''}Juega <span class="san">{tip.san}</span></h2>
        <p>{tip.why} {outlook(tip.score)}.</p>
        {#if origin}<p>El rival se salió del {titleOf(origin)}, pero puedes seguir con esta jugada. {noteOf(origin)?.plan ? `El plan general: ${noteOf(origin)!.plan}` : ''}</p>
        {:else if tip.gambit}<p>Es la jugada del gambito.</p>{/if}
        {#if tip.line.length}<p>Puede seguir: {tip.line.map((san, i) => `${i % 2 ? 'tú' : 'rival'} ${san}`).join(', ')}.</p>{/if}
        <button class="btn main" onclick={() => play(tip.san)}>Jugar {tip.san}</button>
        {#if tip.others.length}
          <h3>Otras opciones</h3>
          <ul>
            {#each tip.others as o (o.san)}
              <li><div><p>{o.why} {outlook(o.score)}.</p></div><button class="btn" onclick={() => play(o.san)} aria-label="Jugar {o.san}">{o.san}</button></li>
            {/each}
          </ul>
        {:else}<p>Es la única buena aquí: las demás son claramente peores.</p>{/if}
      {:else if advice === 'pensando'}<h2>Buscando tu mejor jugada…</h2>
      {:else if advice === 'error'}<h2>El motor no cargó</h2><p>Recarga la página para volver a intentarlo.</p>
      {:else if !position.dests.size}<h2>La partida terminó</h2>
      {:else}<h2>Le toca a tu rival</h2><p>Mete su jugada, aunque no esté en la lista, y te digo cómo responder.</p>{/if}
    </section>
    {#if search.moves.length}
      <section>
        <h2>{prompt}</h2>
        <div class="chips">
          {#each search.moves as m (m.san)}
            <button class="btn" onclick={() => play(m.san)} aria-label="{m.san}, {m.count} gambitos"><span class="san">{m.san}</span><small>{m.count}</small></button>
          {/each}
        </div>
      </section>
    {/if}

    <div aria-live="polite">
      {#if mates.length}
        <section>
          <h2>Mates rápidos a la vista</h2>
          <ul>
            {#each allMates ? mates : mates.slice(0, FEW_MATES) as m (m.id)}
              <li>
                <div>
                  <a href={mateUrl(m.id)}>{m.id}</a>
                  <p>{m.ready ? 'El rival ya falló.' : 'Solo sale si el rival falla.'} Camino: {steps(m.path)}.</p>
                </div>
                {#if myTurn}<button class="btn main" onclick={() => play(m.next[0])} aria-label="Jugar {m.next[0]}, {m.id}">{m.next[0]}</button>{/if}
              </li>
            {/each}
          </ul>
          {#if mates.length > FEW_MATES && !allMates}<button class="btn more" onclick={() => (allMates = true)}>Mostrar más ({mates.length - FEW_MATES})</button>{/if}
        </section>
      {/if}
      {#if inside.length}
        <section>
          <h2>Ya estás dentro</h2>
          <ul>
            {#each inside as r (r.id)}
              {@render item(r, !r.next.length ? 'Aquí acaba la línea.' : `${myTurn ? 'Sigue con' : 'El rival suele jugar'} ${r.next.slice(0, 3).join(', ')}.`, variantOf(r))}
            {/each}
          </ul>
        </section>
      {/if}
      {#if now.length}
        <section>
          <h2>Puedes jugarlo ahora</h2>
          <ul>{#each now as r (r.id)}{@render item(r, `Juega ${r.next[0]}.`)}{/each}</ul>
        </section>
      {/if}
      {#if later.length}
        <section>
          <h2>Puede llegar ({later.length})</h2>
          <ul>{#each later.slice(0, limit) as r (r.id)}{@render item(r, `Camino: ${steps(r.path)}.`)}{/each}</ul>
          {#if later.length > limit}<button class="btn more" onclick={() => (limit += PAGE * 2)}>Mostrar más ({later.length - limit})</button>{/if}
        </section>
      {/if}
      {#if !rows.length}
        <section>
          <h2>No hay gambito conocido desde aquí</h2>
          <p>Sigue la jugada recomendada de arriba.</p>
        </section>
      {/if}
    </div>
  </div>
</div>
{/if}
{/if}

<style>
  .bot { display: grid; grid-template-columns: 1.2fr 1fr auto; align-items: start; gap: 1rem 2rem; margin-bottom: 1.3rem; padding: 1.1rem 1.35rem; border-radius: var(--radius); background: var(--panel); }
  .go p { margin-top: 0.4rem; color: var(--soft); font-size: 0.95rem; }
  .go .btn { width: 100%; }
  .top { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 0.8rem 2rem; margin-bottom: 1.1rem; }
  .top p { color: var(--soft); margin-top: 0.2rem; }
  .sides, .chips { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  .layout { display: grid; grid-template-columns: minmax(0, 32rem) minmax(0, 1fr); gap: 1.5rem clamp(1.5rem, 3vw, 3rem); align-items: start; }
  .game { position: sticky; top: 1rem; display: grid; gap: 0.7rem; width: 100%; max-width: max(20rem, calc(100dvh - 17rem)); }
  .moves { display: flex; flex-wrap: wrap; gap: 0 0.5rem; min-height: 2.6rem; padding: 0.4rem 0.8rem; background: var(--panel); border-radius: var(--radius); font-weight: 500; }
  .moves b { margin-right: 0.15rem; font-weight: 400; color: var(--soft); }
  .opening { min-height: 3rem; font-weight: 600; }
  li p.variant { color: var(--text); font-weight: 500; }
  form { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  form input { flex: 1 1 8rem; min-width: 0; }
  .error { padding: 0.6rem 0.8rem; background: var(--bad-bg); border-radius: 0.6rem; }
  section { margin-bottom: 1.6rem; }
  .advice { display: grid; gap: 0.4rem; justify-items: start; min-height: 11.5rem; align-content: start; padding: 1rem 1.1rem; background: var(--panel); border-radius: 0.6rem; }
  .advice.slip { background: var(--good-bg); }
  .advice h2 { margin: 0; font-size: 1.35rem; }
  .advice .san { font-size: 1.6rem; }
  .advice > .btn { margin-top: 0.3rem; }
  .advice h3 { margin-top: 0.7rem; font-size: 1.05rem; }
  .advice ul { width: 100%; }
  h2 { font-size: 1.2rem; margin-bottom: 0.6rem; }
  .chips .btn { gap: 0.45rem; }
  .san { font-weight: 700; }
  small { font-size: 0.85rem; color: var(--soft); }
  ul { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
  li { display: flex; align-items: center; gap: 0.9rem; min-height: 3.9rem; padding: 0.45rem 0; border-bottom: 1px solid var(--line); }
  li > div { flex: 1; min-width: 0; }
  li a { font-weight: 600; }
  li p { font-size: 0.95rem; color: var(--soft); }
  li .btn { min-width: 4.5rem; }
  .score { font-weight: 600; font-variant-numeric: tabular-nums; }
  .more { margin-top: 1rem; }
  @media (max-width: 860px) {
    .layout { grid-template-columns: minmax(0, 1fr); }
    .game { position: static; }
    .bot { grid-template-columns: minmax(0, 1fr); }
  }
</style>
