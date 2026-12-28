<script lang="ts">
  // Partida contra un bot del Elo elegido: libre, o llevando el juego hacia tus jugadas.
  import { DEFAULT_POSITION } from 'chess.js'
  import { onDestroy, untrack } from 'svelte'
  import { Session } from '../app/session.svelte'
  import { gambitsPlayed } from '../data/finder'
  import { findCard, numbered, type Card } from '../data/plays'
  import { findGroup, titleOf, type Side } from '../data/repertoire'
  import { ELOS } from '../domain/bot'
  import { Trainer } from '../domain/training'
  import { buildTree } from '../domain/tree'
  import type { Result } from '../domain/usage'
  import { picks } from '../infra/picks.svelte'
  import { usage, type Help } from '../infra/usage.svelte'
  import Board from './Board.svelte'
  import { route } from './router.svelte'
  import Table from './Table.svelte'

  const OPENING_PLIES = 24
  const RESULTS: Record<Result, string> = { win: 'Ganaste', draw: 'Tablas', loss: 'Perdiste' }

  // La página se vuelve a montar al cambiar de jugada en la URL, así que la lista es fija.
  const asked = findCard(route.parts[1] ?? '')
  const cards = [...new Set([...picks.ids, asked?.id ?? ''])].map(findCard).filter((c) => !!c)

  let free = $state(!cards.length)
  let choice = $state(asked?.id ?? '')
  let help = $state<Help>(usage.data.help ?? 'guia')
  let elo = $state(usage.data.elo ?? 800)
  let color = $state<Side | ''>('')
  let game = $state.raw<{ key: string; elo: number; help: Help; session: Session; trainer?: Trainer; target?: Card }>()
  let result = $state<Result>()

  const chosen = $derived(free ? undefined : cards.find((c) => c.id === choice))
  const pool = $derived(cards.filter((c) => !color || c.side === color))
  const played = $derived(game ? gambitsPlayed(game.session.moves, game.session.side) : [])

  const any = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)]

  function start() {
    game?.session.dispose()
    result = undefined
    mine = ''
    usage.prefer(elo, help)
    const others = pool.filter((c) => c !== game?.target)
    const target = free ? undefined : chosen ?? any(others.length ? others : pool)
    const trainer = target && new Trainer(cards, target, usage.chance)
    const session = new Session({ tree: buildTree([]), side: target?.side ?? (color || any<Side>(['w', 'b'])), mode: 'motor', trainer })
    session.elo = elo
    game = { key: `bot-${Date.now()}`, elo, help, session, trainer, target }
    session.playOn()
  }

  function leave() {
    game?.session.dispose()
    game = undefined
  }

  function end(r: Result) {
    if (!game || result) return
    result = r
    // Con guion el rival falla a propósito: esa victoria no mide tu nivel contra ese Elo.
    if (!game.trainer) usage.bot(game.elo, r)
    usage.game(game.key, 'bot', played, game.trainer ? undefined : r)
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

  /** Última posición en la que te tocó mover: el consejo no parpadea mientras piensa el rival. */
  let mine = $state('')
  $effect(() => { if (game?.session.movable) mine = game.session.fen })
  const tip = $derived(mine ? game?.trainer?.tip(mine) : undefined)
  const card = $derived(tip && cards.find((c) => c.id === tip.id))
  /** Última jugada que estuvo viva, para decir qué hacer cuando el rival no cae. */
  let last = $state.raw<Card>()
  $effect(() => { if (card) last = card })

  const chances = $derived.by(() => {
    void game?.session.feedback
    return [...(game?.trainer?.chances ?? [])].map(([id, taken]) => ({ title: cards.find((c) => c.id === id)!.title, taken }))
  })

  /** 0: nada. 1: qué está saliendo. 2: también la jugada. Pedir ayuda vale solo para esa posición. */
  let clicks = $state({ fen: '', n: 0 })
  /** Pasada la apertura, o ya resuelta la ocasión, no queda sorpresa que guardar. */
  const over = $derived(!tip && (chances.length > 0 || (game?.session.moves.length ?? 0) > OPENING_PLIES))
  const given = $derived(game?.help === 'sorpresa' && !over ? 0 : tip?.kind === 'ahora' ? 1 : 2)
  const level = $derived(Math.min(2, given + (clicks.fen === mine ? clicks.n : 0)))

  $effect(() => {
    const san = level === 2 && tip?.san
    if (san && game?.session.movable && mine === game.session.fen) untrack(() => game!.session.point(san))
  })

  const coach = $derived.by(() => {
    if (game?.session.finished && game.target) return { title: `Esta partida iba de: ${game.target.title}`, text: `Se entra así: ${numbered(game.target.entry)}` }
    if (!mine) return { title: 'Empieza el bot', text: 'Fíjate en su primera jugada: te dice cuál de las tuyas encaja.' }
    if (tip?.kind === 'ahora' && mine !== game?.session.fen) return { title: 'Le toca al bot', text: 'Mira qué contesta antes de seguir.' }
    if (!level) return { title: '¿Reconoces algo?', text: 'El bot va hacia una de tus jugadas. Si la ves, aprovéchala. Si dudas, pide una pista.' }
    if ((!tip || !card) && chances.some((c) => c.taken)) return { title: '¡Aprovechada!', text: 'Ya sacaste lo que buscabas. Ahora cambia piezas, enroca y no regales nada.' }
    if (!tip || !card) return {
      title: 'Aquí ya no hay guion',
      text: last?.advice ? `${last.title}: ${last.advice.else}` : 'Juega normal: saca piezas, enroca y mira qué deja suelto el rival.',
    }
    if (tip.kind === 'ahora') return {
      hot: true, title: tip.fresh ? '¡Tu rival falló!' : 'Vas bien, remata',
      text: level === 1 ? `Sale «${card.title}». Busca la jugada en el tablero.` : `«${card.title}». ${card.advice?.win ?? ''}`,
    }
    if (tip.kind === 'dentro') return { title: `Estás dentro: ${card.title}`, text: card.plan ?? card.advice?.win ?? 'Sigue sacando piezas.' }
    return { title: `${card === game?.target ? 'Objetivo' : 'Puede salir'}: ${card.title}`, text: card.advice?.when ?? card.idea ?? 'Sigue el camino hasta entrar.' }
  })
</script>

{#if game}
  <div class="top">
    <div>
      <h1>{game.trainer ? 'Entrena tus jugadas' : `Bot de ${game.elo}`}</h1>
      <p>{played.length ? `Has jugado: ${played.map((id) => titleOf(findGroup(id)!)).join(', ')}` : 'Aún no has jugado ningún gambito en esta partida.'}</p>
    </div>
    {#if !result}<button class="btn" onclick={resign}>Rendirme</button>{/if}
    <button class="btn" onclick={leave}>Cambiar ajustes</button>
  </div>
  <Table session={game.session} title="Partida contra el bot" rival="Bot de {game.elo}" coach={game.trainer && advice}>
    {#snippet done()}
      <strong class="result">{result && RESULTS[result]}</strong>
      <button class="btn main" onclick={start}>Otra partida</button>
    {/snippet}
  </Table>
{:else}
  <div class="setup">
    <div class="preview">
      <Board fen={chosen?.fen ?? DEFAULT_POSITION} side={chosen?.side ?? (color || 'w')} lastMove={chosen?.last as [string, string]} label="Tablero" />
    </div>
    <form onsubmit={(e) => { e.preventDefault(); start() }}>
      <h1>Juega contra el bot</h1>
      <div class="pair" role="group" aria-label="Tipo de partida">
        <button type="button" class="btn" aria-pressed={!free} disabled={!cards.length} onclick={() => (free = false)}>Con mis jugadas</button>
        <button type="button" class="btn" aria-pressed={free} onclick={() => (free = true)}>Partida libre</button>
      </div>

      {#if free}
        <p>{cards.length ? 'El bot juega a su aire, como un rival cualquiera.' : 'No tienes jugadas marcadas.'} {#if !cards.length}<a href="#/">Elige algunas</a> y el bot jugará para que te salgan.{/if}</p>
      {:else}
        <label>Qué quieres que salga
          <select class="field" bind:value={choice}>
            <option value="">Al azar entre mis {cards.length} jugadas</option>
            {#each cards as c (c.id)}<option value={c.id}>{c.title} ({c.side === 'w' ? 'blancas' : 'negras'})</option>{/each}
          </select>
        </label>
        {#if chosen}<p class="entry">Se entra así: <strong>{numbered(chosen.entry)}</strong></p>{/if}
        <div>
          <div class="pair" role="group" aria-label="Ayuda">
            <button type="button" class="btn" aria-pressed={help === 'guia'} onclick={() => (help = 'guia')}>Guíame</button>
            <button type="button" class="btn" aria-pressed={help === 'sorpresa'} onclick={() => (help = 'sorpresa')}>Sorpresa</button>
          </div>
          <p>{help === 'guia' ? 'Te digo a qué vas, cómo entrar y cuándo falló el rival.' : 'No te digo nada: tienes que reconocerlo tú. Puedes pedir pistas.'}</p>
        </div>
      {/if}

      {#if !chosen}
        <div class="colors" role="group" aria-label="Tu color">
          {#each [['', 'Al azar'], ['w', 'Blancas'], ['b', 'Negras']] as [value, text] (value)}
            <button type="button" class="btn" aria-pressed={color === value} onclick={() => (color = value as Side | '')}>{text}</button>
          {/each}
        </div>
      {/if}
      <label><span>Elo del bot <strong>{elo}</strong></span>
        <input type="range" min="0" max={ELOS.length - 1} value={ELOS.indexOf(elo)} aria-valuetext={String(elo)}
          oninput={(e) => (elo = ELOS[+e.currentTarget.value])} />
      </label>
      <button class="btn main big" disabled={!free && !chosen && !pool.length}>Empezar partida</button>
      <p class="note">{!free && !chosen && !pool.length ? 'No tienes ninguna jugada marcada con ese color.' : 'El Elo es aproximado, no equivale exacto al de Chess.com.'}</p>
    </form>
  </div>
{/if}

{#snippet advice()}
  <div class={['coach', { hot: coach.hot }]} aria-live="polite">
    <h2>{coach.title}</h2>
    <p>{coach.text}</p>
    {#if level === 2 && tip && mine === game?.session.fen}
      <p class="move">Juega <strong>{tip.san}</strong>{#if tip.path.length > 2}<span>y luego {tip.path.filter((_, i) => i && i % 2 === 0).join(', ')}</span>{/if}</p>
    {:else if level < 2 && mine && !game?.session.finished && game?.session.movable && (tip || !level)}
      <button class="btn" onclick={() => (clicks = { fen: mine, n: clicks.fen === mine ? clicks.n + 1 : 1 })}>{level ? 'Ver la jugada' : 'Pista'}</button>
    {/if}
    {#each chances as c (c.title)}
      <p class={['chance', { taken: c.taken }]}>{c.title}: {c.taken ? 'aprovechada' : 'no la viste a la primera'}</p>
    {/each}
  </div>
{/snippet}

<style>
  .top { display: flex; flex-wrap: wrap; align-items: end; gap: 0.6rem; margin-bottom: 1rem; }
  .top > div { flex: 1 1 18rem; }
  .top p, .note, form p { color: var(--soft); }
  .setup { display: grid; grid-template-columns: minmax(0, 1fr) 25rem; gap: 1.5rem; align-items: start; }
  .preview { width: 100%; max-width: max(20rem, calc(100dvh - 9rem)); justify-self: center; }
  form { display: grid; gap: 1.1rem; padding: 1.35rem; border-radius: var(--radius); background: var(--panel); }
  form h1 { font-size: 1.6rem; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
  .pair + p { margin-top: 0.5rem; font-size: 0.95rem; }
  label { display: grid; gap: 0.35rem; font-weight: 600; }
  label span { display: flex; justify-content: space-between; align-items: baseline; }
  label strong { font-size: 2rem; line-height: 1; font-variant-numeric: tabular-nums; }
  select { min-width: 0; width: 100%; font-weight: 400; }
  .entry strong { color: var(--text); }
  input { width: 100%; min-height: 2rem; cursor: pointer; }
  .colors { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
  .note { font-size: 0.9rem; }
  .result { flex: 1 1 100%; font-size: 1.4rem; }

  .coach { display: grid; justify-items: start; align-content: start; gap: 0.45rem; min-height: 11rem; padding: 0.95rem 1rem 1rem; background: var(--selected); transition: background 180ms; }
  .coach.hot { background: var(--gold); color: var(--on-gold); }
  .coach.hot .btn { background: var(--on-gold); color: #fff; }
  .coach h2 { font-size: 1.15rem; }
  .coach p { font-size: 0.98rem; line-height: 1.45; }
  .move { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.1rem 0.5rem; }
  .move strong { font-size: 1.4rem; line-height: 1.2; }
  .chance { font-weight: 600; }
  @media (max-width: 1080px) { .setup { grid-template-columns: minmax(0, 1fr) 21rem; } }
  @media (max-width: 860px) {
    .setup { grid-template-columns: minmax(0, 1fr); }
    .preview { order: 1; max-width: 25rem; }
    .coach { min-height: 9.5rem; }
  }
</style>
