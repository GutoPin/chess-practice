<script lang="ts">
  import { onDestroy } from 'svelte'
  import { Scan } from '../app/scan.svelte'
  import { Session } from '../app/session.svelte'
  import { findGroup, noteOf, titleOf } from '../data/repertoire'
  import { soundness } from '../domain/judge'
  import type { Grade } from '../domain/grade'
  import { parseGames, type Kind, type Mistake, type Report } from '../domain/report'
  import { buildTree } from '../domain/tree'
  import { analyse } from '../infra/engine'
  import { gambitsPlayed } from '../data/finder'
  import { solved } from '../infra/solved.svelte'
  import { usage } from '../infra/usage.svelte'
  import { fetchChessCom, loadReports, saveReports, type Speed } from '../infra/games'
  import EvalGraph from './EvalGraph.svelte'
  import GradeBadge from './GradeBadge.svelte'
  import GradeCount from './GradeCount.svelte'
  import Table from './Table.svelte'

  /** Repartidos entre las dos mejores jugadas. */
  const SCAN_NODES = 60_000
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

  const scan = new Scan((fen) => analyse(fen, SCAN_NODES, 2), saveReports, loadReports())

  type Item = Mistake & { side: 'w' | 'b' }
  let training = $state.raw<{ items: Item[]; at: number; session: Session }>()
  let review = $state.raw<{ report: Report; session: Session }>()

  onDestroy(() => {
    scan.stop()
    training?.session.dispose()
    review?.session.dispose()
  })

  const reports = $derived(scan.reports)
  const mistakes = $derived(reports.flatMap((r) => r.mistakes.map((m): Item => ({ ...m, side: r.game.side }))))
  const done = (m: Mistake) => solved.has(m.fen)
  /** Sin resolver, y uno por posición: el mismo error en dos partidas se entrena una vez. */
  const pending = $derived(mistakes.filter((m, i) => !done(m) && mistakes.findIndex((o) => o.fen === m.fen) === i))
  const results = $derived((['win', 'draw', 'loss'] as const).map((k) => reports.filter((r) => r.game.result === k).length))
  const kinds = $derived((Object.keys(KINDS) as Kind[])
    .map((kind) => ({ kind, n: mistakes.filter((m) => m.kind === kind).length, left: pending.filter((m) => m.kind === kind) }))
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
        onfinish: () => solved.add(m.fen),
        intro: `En la partida jugaste ${m.played} y ${KINDS[m.kind].what}. Encuentra algo mejor.`,
      }),
    }
    scrollTo(0, 0)
  }

  /** Un punto de la gráfica: ese error, y detrás los que falten de la partida. */
  function trainFrom(r: Report, i: number) {
    const items = r.mistakes.filter((m, j) => j === i || (j > i && !done(m)))
    train(items.map((m) => ({ ...m, side: r.game.side })))
  }

  function open(report: Report) {
    const moves = report.graded!.map((g) => g.san).join(' ')
    review = { report, session: new Session({
      tree: buildTree([{ moves, book: report.graded!.length }]), side: report.game.side, mode: 'ver', review: report.graded,
      intro: 'Avanza con → o pulsa una jugada de la planilla para ver qué tal fue.',
    }) }
    scrollTo(0, 0)
  }

  function close() {
    training?.session.dispose()
    review?.session.dispose()
    training = review = undefined
  }

  const NOTABLE: Grade[] = ['brillante', 'gran', 'omision', 'error', 'grave']
  const gradesOf = (r: Report, mine: boolean) => (r.graded ?? []).filter((_, ply) => ((ply % 2 ? 'b' : 'w') === r.game.side) === mine).map((g) => g.grade)
  const notable = (r: Report) => NOTABLE.map((grade) => ({ grade, n: gradesOf(r, true).filter((g) => g === grade).length })).filter((g) => g.n)
  const rivalOf = (r: Report) => (r.game.side === 'w' ? r.game.black : r.game.white)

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
{:else if review}
  <div class="top">
    <div>
      <h1>{RESULT[review.report.game.result]} contra {rivalOf(review.report)}</h1>
      <p>Con {review.report.game.side === 'w' ? 'blancas' : 'negras'}, {review.report.game.date}</p>
    </div>
    <button class="btn" onclick={close}>Volver al informe</button>
  </div>
  <GradeCount rows={[{ name: 'Tú', grades: gradesOf(review.report, true) }, { name: 'Rival', grades: gradesOf(review.report, false) }]} />
  <Table session={review.session} title="Partida contra {rivalOf(review.report)}" />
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
        <h2>{mistakes.length ? `${plural(mistakes.length, 'error', 'errores')} para entrenar en ${plural(reports.length, 'partida', 'partidas')}` : 'Ningún error que entrenar'}</h2>
        <p>{plural(results[0], 'ganada', 'ganadas')}, {results[1]} en tablas y {plural(results[2], 'perdida', 'perdidas')}.
          {#if timed.length}{rushed ? `Con menos de ${LOW_TIME} segundos en el reloj: ${rushed} de ${timed.length}.` : `Ninguno fue por apuro de tiempo: tenías más de ${LOW_TIME} segundos.`}{/if}</p>
        {#if pending.length}<button class="btn main" onclick={() => train(pending)}>{pending.length === mistakes.length ? 'Entrenar mis errores' : `Entrenar los ${pending.length} que faltan`}</button>
        {:else if mistakes.length}<p class="all">Ya los resolviste todos. No volverán a salir; si quieres repetir uno, toca su punto en la gráfica.</p>{/if}
      </div>
      {#if kinds.length}
        <div>
          <h3>En qué fallas</h3>
          <ul class="kinds">
            {#each kinds as k (k.kind)}
              <li><button disabled={!k.left.length} onclick={() => train(k.left)}>
                <span>{KINDS[k.kind].label}{#if k.left.length < k.n}<small>{k.left.length ? `faltan ${k.left.length}` : 'hechos'}</small>{/if}</span><strong>{k.n}</strong>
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
      <p class="hint">Arriba vas ganando, abajo perdiendo. Toca un punto para entrenar ese error; los verdes ya los resolviste.{#if reports.some((r) => !r.graded)} Vuelve a pegar las partidas antiguas para ver sus símbolos.{/if}</p>
      <ul class="games">
        {#each reports as r (r.game.id)}
          <li>
            <div>
              <strong>{RESULT[r.game.result]}</strong> con {r.game.side === 'w' ? 'blancas' : 'negras'} contra {rivalOf(r)}
              <p>{r.game.date}{#if r.game.link}{' '}<a href={r.game.link} target="_blank" rel="noreferrer">Abrir partida</a>{/if}</p>
              <p>{r.mistakes.length ? r.mistakes.map((m) => `${Math.floor(m.ply / 2) + 1}${r.game.side === 'w' ? '.' : '…'} ${m.played}`).join(', ') : 'Sin errores que entrenar'}</p>
              {#if r.graded}
                <p class="grades">{#each notable(r) as { grade, n } (grade)}<span><GradeBadge {grade} />{n}</span>{/each}</p>
                <button class="btn" onclick={() => open(r)}>Revisar partida</button>
              {/if}
            </div>
            <EvalGraph report={r} {done} onpick={(i) => trainFrom(r, i)} />
          </li>
        {/each}
      </ul>
    </section>
  {/if}
{/if}

<style>
  h2 { font-size: 1.5rem; margin-bottom: 0.4rem; }
  h3 { font-size: 1.15rem; margin-bottom: 0.5rem; }
  .top { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 0.8rem 2rem; margin-bottom: 1.1rem; }
  .intro { margin: 0.4rem 0 1.2rem; font-size: 1.1rem; max-width: 60ch; }
  .sources, .fields { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .how { margin-top: 0.8rem; color: var(--soft); }
  .fields { align-items: end; margin-top: 0.9rem; }
  .fields label { display: grid; gap: 0.2rem; font-size: 0.95rem; min-width: 0; max-width: 100%; }
  input[type="file"] { width: 100%; }
  .fields .wide { flex: 1 1 100%; }
  textarea { width: 100%; resize: vertical; }
  .field { max-width: 100%; }
  .note { margin-top: 1rem; padding: 0.7rem 0.9rem; border-radius: var(--radius); background: var(--warn-bg); }
  .note.bad { background: var(--bad-bg); }
  .progress { display: grid; gap: 0.35rem; margin-top: 1.2rem; font-variant-numeric: tabular-nums; }
  progress { width: 100%; height: 0.7rem; appearance: none; border: 0; border-radius: 0.35rem; overflow: hidden; background: var(--rail); }
  progress::-webkit-progress-bar { background: var(--rail); }
  progress::-webkit-progress-value { background: var(--red); }
  progress::-moz-progress-bar { background: var(--red); }
  section { margin-top: 2rem; padding-top: 1.4rem; border-top: 1px solid var(--line); }
  .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr)); gap: 1.6rem 2.5rem; }
  .summary .btn { margin-top: 0.9rem; }
  ul { list-style: none; margin: 0; padding: 0; }
  .kinds { margin-bottom: 0.7rem; }
  .kinds button { display: grid; grid-template-columns: 1fr auto; gap: 0.25rem 1rem; width: 100%; padding: 0.45rem 0; border: 0; background: none; text-align: left; cursor: pointer; }
  .kinds button:disabled { cursor: default; }
  .kinds button:enabled:hover span:first-child { text-decoration: underline; }
  .kinds small { margin-left: 0.5rem; color: var(--soft); }
  .all { margin-top: 0.9rem; color: var(--good); font-weight: 500; }
  .top p { color: var(--soft); }
  .games .grades { display: flex; flex-wrap: wrap; gap: 0.8rem; margin: 0.45rem 0; color: var(--text); font-size: 1.05rem; font-weight: 600; }
  .grades span { display: flex; align-items: center; gap: 0.3rem; }
  .bar { grid-column: 1 / -1; height: 0.6rem; background: var(--red-light); border-radius: 0 4px 4px 0; }
  .chances li { display: flex; justify-content: space-between; gap: 1rem; padding: 0.45rem 0; border-bottom: 1px solid var(--line); }
  .chances span, .hint, .games p { color: var(--soft); }
  .games li { display: grid; grid-template-columns: minmax(0, 19rem) minmax(0, 1fr); gap: 0.6rem 1.5rem; align-items: center; padding: 1rem 0; border-bottom: 1px solid var(--line); }
  .games li > div:first-child { overflow-wrap: anywhere; }
  .games p { font-size: 0.95rem; }
  @media (max-width: 700px) { .games li { grid-template-columns: minmax(0, 1fr); } }
</style>
