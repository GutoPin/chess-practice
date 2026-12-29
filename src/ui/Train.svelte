<script lang="ts">
  // Portada: qué jugadas entrenas y cuál conviene según lo que haga el rival.
  import { findCard, numbered, pack, situationOf, type Card } from '../data/plays'
  import { coreOf, type Side } from '../data/repertoire'
  import { picks } from '../infra/picks.svelte'
  import { usage } from '../infra/usage.svelte'
  import Demo from './Demo.svelte'
  import MiniBoard from './MiniBoard.svelte'
  import PickButton from './PickButton.svelte'

  const { due }: { due: number } = $props()

  // Lista fija mientras estás en la página: si quitas una por error, sigue ahí para volver a ponerla.
  const shown = [...new Set([...pack.map((p) => p.id), ...picks.ids])].map(findCard).filter((c) => !!c)
  const [team, others] = [shown.filter((c) => c.advice?.role), shown.filter((c) => !c.advice?.role)]
  const active = $derived(shown.filter((c) => picks.has(c.id)))
  let side = $state<Side>('w')
  let heading = $state<HTMLElement>()

  const situations = $derived.by(() => {
    const map = new Map<string, Card[]>()
    for (const c of others) if (c.side === side) map.set(situationOf(c), [...(map.get(situationOf(c)) ?? []), c])
    return [...map]
  })
  const missing = $derived(pack.filter((p) => !picks.has(p.id)))

  /** Que «1…Nf6» no se parta en dos renglones. */
  const whole = (text: string) => text.replaceAll('…', '…\u2060')

  function tries(id: string) {
    const t = usage.data.chances[id]
    return t && `Te salió ${t.seen} ${t.seen === 1 ? 'vez' : 'veces'} y la aprovechaste ${t.seen - t.missed}.`
  }
</script>

{#snippet row(c: Card)}
  <li class={{ off: !picks.has(c.id) }}>
    <a class="mini-link" href={c.url} tabindex="-1" aria-hidden="true"><MiniBoard fen={c.fen} last={c.last} side={c.side} /></a>
    <div class="what">
      <h4><a href={c.url}>{c.title}</a><span class={c.kind.toLowerCase()}>{c.kind}</span></h4>
      <p class="entry">{#if c.advice?.role}<strong>{c.advice.role}</strong>{' '}{/if}{numbered(c.entry)}</p>
      <dl>
        <div><dt>Cuándo</dt><dd>{whole(c.advice?.when ?? c.idea ?? 'Cuando el rival siga estas jugadas.')}</dd></div>
        {#if c.advice}
          <div><dt>Qué ganas</dt><dd>{whole(c.advice.win)}</dd></div>
          <div><dt>{coreOf(c.id) ? 'Cómo sigue' : 'Si no cae'}</dt><dd>{whole(c.advice.else)}</dd></div>
        {:else if c.plan}
          <div><dt>El plan</dt><dd>{c.plan}</dd></div>
        {/if}
      </dl>
      {#if tries(c.id)}<p class="tries">{tries(c.id)}</p>{/if}
    </div>
    <div class="actions">
      <PickButton id={c.id} title={c.title} />
      <a class="btn" href={c.url} aria-label="Aprender {c.title}">Aprender</a>
      <a class="btn" href="#/bot/{encodeURIComponent(c.id)}" aria-label="{c.title} contra el bot">Contra el bot</a>
    </div>
  </li>
{/snippet}

<section class="hero">
  <div>
    <h1>{active.length ? `Juega y aprovecha tus ${active.length} jugadas` : 'Elige qué quieres entrenar'}</h1>
    <p>{active.length
      ? 'El bot lleva cada partida hacia una de ellas, al azar. Unas veces falla y otras no: te toca reconocerlo y aprovecharlo.'
      : 'Añade abajo los gambitos y mates que quieras aprender. El bot jugará para que te salgan.'}</p>
    <div class="go">
      {#if active.length}<a class="btn big light" href="#/bot">Jugar contra el bot</a>{/if}
      <button class="btn dim" onclick={() => heading?.scrollIntoView()}>Ver tu grupo</button>
      {#if due}<a class="btn dim" href="#/repaso">Repasar {due} {due === 1 ? 'línea' : 'líneas'}</a>{/if}
    </div>
  </div>
  <Demo cards={active.length ? active : shown} />
</section>

<section class="team" aria-labelledby="grupo">
  <h2 id="grupo" bind:this={heading}>Tu grupo para llegar a 1000</h2>
  <p>Las aperturas te dicen qué jugar con cada color. Los mates solo salen si el rival se despista; si no cae, sigues con una partida normal. Aprende primero la Dama y la Caro-Kann.</p>
  {#each [['Tus aperturas', team.filter((c) => c.kind !== 'Mate')], ['Tus mates rápidos', team.filter((c) => c.kind === 'Mate')]] as const as [name, cards] (name)}
    <h3>{name}</h3>
    <ul>
      {#each cards as c (c.id)}
        {@render row(c)}
      {/each}
    </ul>
  {/each}
</section>

<section aria-labelledby="cual">
  <div class="head">
    <div>
      <h2 id="cual">Otras jugadas, según tu rival</h2>
      <p>Gambitos y mates rápidos para sumar cuando domines tu grupo, todos revisados con el motor. Contra el bot solo salen las marcadas.</p>
    </div>
    <div class="sides" role="group" aria-label="Tu color">
      <button class="btn" aria-pressed={side === 'w'} onclick={() => (side = 'w')}>Con blancas</button>
      <button class="btn" aria-pressed={side === 'b'} onclick={() => (side = 'b')}>Con negras</button>
    </div>
  </div>

  {#each situations as [name, cards] (name)}
    <h3>{name}</h3>
    <ul>
      {#each cards as c (c.id)}
        {@render row(c)}
      {/each}
    </ul>
  {/each}

  <div class="more">
    <p>¿Quieres más? Pulsa + en cualquiera de los <a href="#/gambitos">gambitos</a> o de los <a href="#/mates">mates rápidos</a> y aparecerá aquí.</p>
    {#if missing.length}<button class="btn" onclick={() => picks.add(pack.map((p) => p.id))}>Marcar todas ({missing.length} más)</button>{/if}
  </div>
</section>

<style>
  .hero {
    display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 23rem); gap: 1.5rem clamp(1.5rem, 5vw, 5rem); align-items: center;
    padding: clamp(1.25rem, 3vw, 2.5rem); margin-bottom: 2.25rem; border-radius: 1rem; color: #fff;
    background: linear-gradient(90deg, #a82c1f 30%, rgb(168 44 31 / 0.55)), repeating-conic-gradient(#7d1e13 0 25%, #a82c1f 0 50%) 0 0 / 9rem 9rem;
  }
  h1 { font-size: clamp(2rem, 4.6vw, 3.4rem); font-weight: 800; line-height: 1.05; letter-spacing: -0.025em; }
  .hero p { max-width: 44ch; margin: 1rem 0 1.6rem; font-size: 1.12rem; }
  .go { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
  .light, .light.btn:hover { background: #fff3e6; color: #7a1c11; }
  .dim, .dim.btn:hover { background: #6d180e; color: #fff; }

  .head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1rem 2rem; }
  .team { margin-bottom: 2.75rem; }
  .team h2 { scroll-margin-top: 1rem; }
  .team h3 { margin-top: 1.3rem; }
  .head p, .more p, .team > p { max-width: 65ch; color: var(--soft); }
  h2 { margin-bottom: 0.35rem; font-size: 1.6rem; }
  .sides { display: flex; gap: 0.5rem; }
  h3 { margin: 1.9rem 0 0.7rem; font-size: 1.2rem; }
  ul { list-style: none; margin: 0; padding: 0; border-radius: var(--radius); background: var(--panel); }
  li { display: grid; grid-template-columns: 8.5rem minmax(0, 1fr) auto; gap: 1rem 1.4rem; align-items: center; padding: 1rem; }
  li + li { border-top: 1px solid var(--line); }
  .mini-link { transition: filter 160ms; }
  .off .mini-link { filter: saturate(0.25) brightness(0.8); }
  h4 { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 0.7rem; margin: 0; font-size: 1.15rem; line-height: 1.2; }
  h4 a { text-decoration: none; }
  h4 a:hover { text-decoration: underline; }
  h4 span { padding: 0.12rem 0.5rem; border-radius: 0.35rem; font-size: 0.8rem; font-weight: 600; }
  .mate { background: var(--gold); color: var(--on-gold); }
  .gambito, .apertura { background: var(--selected); color: #ffd9d2; }
  .entry { margin: 0.25rem 0 0.7rem; color: var(--soft); font-weight: 500; font-variant-numeric: tabular-nums; }
  .entry strong { font-weight: 600; color: var(--text); }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr)); gap: 0.6rem 1.4rem; margin: 0; }
  dt { font-size: 0.9rem; font-weight: 600; color: var(--red-light); }
  dd { margin: 0; font-size: 0.95rem; line-height: 1.45; }
  .tries { margin-top: 0.6rem; font-size: 0.95rem; font-weight: 600; color: var(--good); }
  .actions { display: grid; gap: 0.5rem; width: 14rem; }
  .actions .btn { font-size: 0.95rem; }
  .more { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; margin-top: 1.75rem; }
  @media (max-width: 1080px) {
    li { grid-template-columns: 7rem minmax(0, 1fr); align-items: start; }
    .actions { grid-column: 1 / -1; grid-template-columns: repeat(3, 1fr); width: auto; }
  }
  @media (max-width: 760px) {
    .hero { grid-template-columns: minmax(0, 1fr); margin-inline: -0.25rem; }
    li { grid-template-columns: 5.5rem minmax(0, 1fr); gap: 0.8rem 1rem; }
    .what { display: contents; }
    h4, .entry { grid-column: 2; }
    .mini-link { grid-row: span 2; }
    .entry { align-self: start; margin-bottom: 0; }
    dl, .tries { grid-column: 1 / -1; margin: 0; }
    dt, dd { display: inline; }
    dt::after { content: ': '; }
    .actions { grid-template-columns: 1fr 1fr; }
    .actions > :global(:first-child) { grid-column: 1 / -1; }
  }
</style>
