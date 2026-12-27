<script lang="ts">
  import { onDestroy } from 'svelte'
  import { Scan } from '../app/scan.svelte'
  import { Session } from '../app/session.svelte'
  import { findGroup, noteOf, titleOf } from '../data/repertoire'
  import { soundness } from '../domain/judge'
  import { parseGames, type Kind, type Mistake } from '../domain/report'
  import { buildTree } from '../domain/tree'
  import { analyse } from '../infra/engine'
  import { gambitsPlayed } from '../data/finder'
  import { usage } from '../infra/usage.svelte'
  import { fetchChessCom, loadReports, saveReports, type Speed } from '../infra/games'
  import EvalGraph from './EvalGraph.svelte'
  import Table from './Table.svelte'

  const SCAN_NODES = 40_000
  const LOW_TIME = 30
  const MAX_PGN_GAMES = 20
  const KINDS: Record<Kind, { label: string; what: string; advice: string; href: string; link: string }> = {
    regalo: { label: 'Piezas regaladas', what: 'dejaste una pieza sin defensa', advice: 'Antes de soltar la pieza, mira si el rival puede capturar algo gratis.', href: '#/agilidad', link: 'Entrenar Pieza gratis' },
    gratis: { label: 'Capturas que no viste', what: 'había una pieza gratis', advice: 'Tras cada jugada del rival, busca primero qué dejó suelto.', href: '#/agilidad', link: 'Entrenar Pieza gratis' },
    mate: { label: 'Mates que permitiste', what: 'permitiste un mate', advice: 'Revisa los jaques del rival antes de atacar por tu cuenta.', href: '#/agilidad', link: 'Entrenar Mate en 1' },
    remate: { label: 'Mates que se te escaparon', what: 'tenías mate', advice: 'Con el rey rival abierto, mira todos los jaques.', href: '#/agilidad', link: 'Entrenar Mate en 1' },
    tactica: { label: 'Táctica y posición', what: 'perdiste ventaja', advice: 'Busca jaques, capturas y amenazas, en ese orden.', href: '#/ejercicios', link: 'Hacer ejercicios' },
  }

  let source = $state<'usuario' | 'pgn'>('pgn')
  let user = $state('')
  let pgn = $state('')
  let speed = $state<Speed>('')
  let count = $state(10)
  let loading = $state(false)
  let error = $state('')
  let notice = $state('')

  const scan = new Scan((fen) => analyse(fen, SCAN_NODES), saveReports, loadReports())

  type Item = Mistake & { side: 'w' | 'b' }
  let training = $state.raw<{ items: Item[]; at: number; session: Session }>()

  onDestroy(() => {
    scan.stop()
    training?.session.dispose()
  })

  const reports = $derived(scan.reports)
  const mistakes = $derived(reports.flatMap((r) => r.mistakes.map((m): Item => ({ ...m, side: r.game.side }))))
  const results = $derived((['win', 'draw', 'loss'] as const).map((k) => reports.filter((r) => r.game.result === k).length))
  const kinds = $derived((Object.keys(KINDS) as Kind[])
    .map((kind) => ({ kind, n: mistakes.filter((m) => m.kind === kind).length }))
    .filter((k) => k.n).sort((a, b) => b.n - a.n))
  const timed = $derived(mistakes.filter((m) => m.clock !== undefined))
  const rushed = $derived(timed.filter((m) => m.clock! < LOW_TIME).length)

  const chances = $derived.by(() => {
    const tally = new Map<string, { seen: number; played: number }>()
    for (const c of reports.flatMap((r) => r.chances)) {
      const t = tally.get(c.id) ?? { seen: 0, played: 0 }
      tally.set(c.id, { seen: t.seen + 1, played: t.played + (c.played ? 1 : 0) })
    }
    return [...tally].map(([id, t]) => ({ group: findGroup(id)!, ...t }))
      // Solo gambitos con explicación y que no pierdan por sí solos.
      .filter(({ group, seen, played }) => group && noteOf(group)?.idea && soundness(group.score!) !== 'arriesgado' && played < seen)
      .sort((a, b) => b.seen - b.played - (a.seen - a.played)).slice(0, 5)
  })

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    error = notice = ''
    loading = true
    try {
      const text = source === 'usuario' ? await fetchChessCom(user, speed, count) : pgn
      const parsed = parseGames(text, user)
      if (!parsed.user && parsed.skipped === 0 && text.trim()) throw new Error('No sé cuál de los dos jugadores eres. Escribe tu usuario.')
      if (!parsed.games.length) throw new Error(source === 'usuario' ? 'No hay partidas de ese ritmo en los últimos meses.' : 'No encontré partidas tuyas en ese texto. Revisa el usuario y que el PGN esté completo.')
      const games = parsed.games.slice(0, MAX_PGN_GAMES)
      const left = parsed.skipped + parsed.games.length - games.length
      if (left) notice = `${left} ${left === 1 ? 'partida quedó' : 'partidas quedaron'} fuera: cortas, de otra variante, ilegibles o más allá de ${MAX_PGN_GAMES}.`
      for (const g of parsed.games) usage.game(g.id, 'real', gambitsPlayed(g.moves, g.side), g.result)
      void scan.run(games)
    } catch (e) {
      error = (e as Error).message
    } finally {
      loading = false
    }
  }

  async function readFile(e: Event & { currentTarget: HTMLInputElement }) {
    pgn = (await e.currentTarget.files?.[0]?.text()) ?? pgn
  }

  function train(items: Item[], at = 0) {
    training?.session.dispose()
    const m = items[at]
    training = {
      items, at,
      session: new Session({
        tree: buildTree([{ moves: m.best, book: 1 }]), side: m.side, mode: 'practicar', fen: m.fen, judged: true,
        intro: `En la partida jugaste ${m.played} y ${KINDS[m.kind].what}. Encuentra algo mejor.`,
      }),
    }
    scrollTo(0, 0)
  }

  function close() {
    training?.session.dispose()
    training = undefined
  }

  const RESULT = { win: 'Ganada', loss: 'Perdida', draw: 'Tablas' }
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
</script>

{#if training}
  <div class="top">
    <div>
      <h1>Entrena tus errores</h1>
      <p>Error {training.at + 1} de {training.items.length}</p>
    </div>
    <button class="btn" onclick={close}>Volver al informe</button>
  </div>
  {#key training.session}
    <Table session={training.session} title="Tu error">
      {#snippet done()}
        {#if training!.at + 1 < training!.items.length}
          <button class="btn main" onclick={() => train(training!.items, training!.at + 1)}>Siguiente error</button>
        {:else}
          <button class="btn main" onclick={close}>Terminar</button>
        {/if}
        <button class="btn" onclick={() => training!.session.playOn()}>Seguir contra el motor</button>
      {/snippet}
    </Table>
  {/key}
{:else}
  <h1>Mis partidas</h1>
  <p class="intro">Trae tus partidas. El motor busca dónde se te escaparon y convierte cada error en un ejercicio.</p>

  <form onsubmit={submit}>
    <div class="sources" role="group" aria-label="De dónde vienen las partidas">
      <button class="btn" type="button" aria-pressed={source === 'pgn'} onclick={() => (source = 'pgn')}>Pegar PGN (Lichess o Chess.com)</button>
      <button class="btn" type="button" aria-pressed={source === 'usuario'} onclick={() => (source = 'usuario')}>Probar con mi usuario de Chess.com</button>
    </div>
    <p class="how">{source === 'pgn'
      ? 'En Chess.com: abre la partida, Compartir, PGN. En Lichess: tu perfil, pestaña de partidas, Exportar. Puedes pegar varias seguidas.'
      : 'Chess.com bloquea a veces esta vía. Si falla, pega el PGN.'}</p>
    <div class="fields">
      <label>{source === 'usuario' ? 'Tu usuario' : 'Tu usuario en esas partidas (opcional)'}
        <input class="field" bind:value={user} required={source === 'usuario'} autocomplete="off" autocapitalize="off" spellcheck="false" />
      </label>
      {#if source === 'usuario'}
        <label>Ritmo
          <select class="field" bind:value={speed}><option value="">Todos</option><option value="rapid">Rápidas (10 min)</option><option value="blitz">Blitz (3 min)</option><option value="bullet">Bullet (1 min)</option></select>
        </label>
        <label>Partidas
          <select class="field" bind:value={count}><option value={5}>5</option><option value={10}>10</option><option value={20}>20</option></select>
        </label>
      {:else}
        <label>Archivo .pgn<input class="field" type="file" accept=".pgn,text/plain" onchange={readFile} /></label>
        <label class="wide">Texto PGN
          <textarea class="field" rows="6" bind:value={pgn} required placeholder={'[Event "Live Chess"]\n…'} spellcheck="false"></textarea>
        </label>
      {/if}
      {#if scan.running}
        <button class="btn" type="button" onclick={scan.stop}>Detener</button>
      {:else}
        <button class="btn main" disabled={loading}>{loading ? 'Buscando partidas…' : 'Analizar'}</button>
      {/if}
    </div>
  </form>

  {#if error || scan.error}<p class="note bad" role="alert">{error || scan.error}</p>{/if}
  {#if notice}<p class="note">{notice}</p>{/if}
  {#if scan.running}
    <label class="progress">Analizando posición {scan.done} de {scan.total}
      <progress max={scan.total} value={scan.done}></progress>
    </label>
  {/if}

  {#if reports.length}
    <section class="summary">
      <div>
        <h2>{mistakes.length ? `${plural(mistakes.length, 'error grave', 'errores graves')} en ${plural(reports.length, 'partida', 'partidas')}` : 'Ningún error grave'}</h2>
        <p>{plural(results[0], 'ganada', 'ganadas')}, {results[1]} en tablas y {plural(results[2], 'perdida', 'perdidas')}.
          {#if timed.length}{rushed ? `Con menos de ${LOW_TIME} segundos en el reloj: ${rushed} de ${timed.length}.` : `Ninguno fue por apuro de tiempo: tenías más de ${LOW_TIME} segundos.`}{/if}</p>
        {#if mistakes.length}<button class="btn main" onclick={() => train(mistakes)}>Entrenar mis errores</button>{/if}
      </div>
      {#if kinds.length}
        <div>
          <h3>En qué fallas</h3>
          <ul class="kinds">
            {#each kinds as k (k.kind)}
              <li><button onclick={() => train(mistakes.filter((m) => m.kind === k.kind))}>
                <span>{KINDS[k.kind].label}</span><strong>{k.n}</strong>
                <span class="bar" style="width:{(k.n / kinds[0].n) * 100}%"></span>
              </button></li>
            {/each}
          </ul>
          <p>{KINDS[kinds[0].kind].advice} <a href={KINDS[kinds[0].kind].href}>{KINDS[kinds[0].kind].link}</a></p>
        </div>
      {/if}
      {#if chances.length}
        <div>
          <h3>Gambitos que tuviste a mano</h3>
          <ul class="chances">
            {#each chances as c (c.group.id)}
              <li><a href="#/g/{c.group.id}">{titleOf(c.group)}</a><span>{plural(c.seen - c.played, 'vez sin jugarlo', 'veces sin jugarlo')}</span></li>
            {/each}
          </ul>
        </div>
      {/if}
    </section>

    <section>
      <h2>Partida a partida</h2>
      <p class="hint">Arriba vas ganando, abajo perdiendo. Toca un punto rojo para entrenar ese error.</p>
      <ul class="games">
        {#each reports as r (r.game.id)}
          <li>
            <div>
              <strong>{RESULT[r.game.result]}</strong> con {r.game.side === 'w' ? 'blancas' : 'negras'} contra {r.game.side === 'w' ? r.game.black : r.game.white}
              <p>{r.game.date}{#if r.game.link}{' '}<a href={r.game.link} target="_blank" rel="noreferrer">Abrir partida</a>{/if}</p>
              <p>{r.mistakes.length ? r.mistakes.map((m) => `${Math.floor(m.ply / 2) + 1}${r.game.side === 'w' ? '.' : '…'} ${m.played}`).join(', ') : 'Sin errores graves'}</p>
            </div>
            <EvalGraph report={r} onpick={(i) => train(r.mistakes.map((m) => ({ ...m, side: r.game.side })), i)} />
          </li>
        {/each}
      </ul>
    </section>
  {/if}
{/if}

<style>
  h1 { font-size: clamp(1.7rem, 3vw, 2.4rem); }
  h2 { font-size: 1.5rem; margin-bottom: 0.4rem; }
  h3 { font-size: 1.15rem; margin-bottom: 0.5rem; }
  .top { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 0.8rem 2rem; margin-bottom: 1.1rem; }
  .intro { margin: 0.4rem 0 1.2rem; font-size: 1.1rem; max-width: 60ch; }
  .sources, .fields { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .how { margin-top: 0.8rem; color: var(--ink-soft); }
  .fields { align-items: end; margin-top: 0.9rem; }
  .fields label { display: grid; gap: 0.2rem; font-size: 0.95rem; min-width: 0; max-width: 100%; }
  input[type="file"] { width: 100%; }
  .fields .wide { flex: 1 1 100%; }
  textarea { width: 100%; resize: vertical; }
  .field { max-width: 100%; }
  .note { margin-top: 1rem; padding: 0.7rem 0.9rem; border-radius: 0.6rem; background: var(--yellow); }
  .note.bad { background: var(--pink); }
  .progress { display: grid; gap: 0.35rem; margin-top: 1.2rem; font-variant-numeric: tabular-nums; }
  progress { width: 100%; height: 0.7rem; appearance: none; border: 0; border-radius: 0.35rem; overflow: hidden; background: var(--paper); }
  progress::-webkit-progress-bar { background: var(--paper); }
  progress::-webkit-progress-value { background: var(--ink); }
  progress::-moz-progress-bar { background: var(--ink); }
  section { margin-top: 2rem; padding-top: 1.4rem; border-top: 2px solid var(--ink); }
  .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr)); gap: 1.6rem 2.5rem; }
  .summary .btn { margin-top: 0.9rem; }
  ul { list-style: none; margin: 0; padding: 0; }
  .kinds { margin-bottom: 0.7rem; }
  .kinds button { display: grid; grid-template-columns: 1fr auto; gap: 0.25rem 1rem; width: 100%; padding: 0.45rem 0; border: 0; background: none; text-align: left; cursor: pointer; }
  .kinds button:hover span:first-child { text-decoration: underline; }
  .bar { grid-column: 1 / -1; height: 0.6rem; background: var(--ink); border-radius: 0 4px 4px 0; }
  .chances li { display: flex; justify-content: space-between; gap: 1rem; padding: 0.45rem 0; border-bottom: 1px solid var(--rule); }
  .chances span, .hint, .games p { color: var(--ink-soft); }
  .games li { display: grid; grid-template-columns: minmax(0, 19rem) minmax(0, 1fr); gap: 0.6rem 1.5rem; align-items: center; padding: 1rem 0; border-bottom: 1px solid var(--rule); }
  .games li > div:first-child { overflow-wrap: anywhere; }
  .games p { font-size: 0.95rem; }
  @media (max-width: 700px) { .games li { grid-template-columns: minmax(0, 1fr); } }
</style>
