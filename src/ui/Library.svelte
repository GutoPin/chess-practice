<script lang="ts">
  import { groups, noteOf, titleOf, worthPlaying, type Group } from '../data/repertoire'
  import { soundness, type Soundness } from '../domain/judge'
  import { progress } from '../infra/progress.svelte'
  import Demo from './Demo.svelte'
  import MiniBoard from './MiniBoard.svelte'

  const PAGE = 24
  const LABELS: Record<Soundness, string> = { solido: 'Sólido', jugable: 'Jugable', arriesgado: 'Sales perdiendo' }

  let query = $state('')
  let side = $state<'' | 'w' | 'b'>('')
  let risk = $state<'' | Soundness>('')
  let kind = $state<'gambitos' | 'aperturas'>('gambitos')
  let limit = $state(PAGE)

  const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const index = groups.map((g) => ({
    g, text: plain(`${g.name} ${noteOf(g)?.es ?? ''} ${g.eco} ${g.lines.map((l) => l.name).join(' ')}`),
  }))

  const found = $derived.by(() => {
    const words = plain(query).split(/\s+/)
    return index.filter(({ g, text }) =>
      g.gambit === (kind === 'gambitos')
      && (!side || g.side === side)
      && (kind === 'aperturas' || (risk ? soundness(g.score!) === risk : worthPlaying(g)))
      && words.every((w) => text.includes(w))).map(({ g }) => g)
  })

  const total = groups.filter((g) => g.gambit && worthPlaying(g))
  const variants = total.reduce((n, g) => n + g.lines.length, 0)
  const learned = (g: Group) => g.lines.filter((l) => progress.learned(l.moves)).length

  $effect(() => {
    void [query, side, risk, kind]
    limit = PAGE
  })
</script>

<Demo />

<section aria-labelledby="lista">
  <div class="head">
    <h2 id="lista">{total.length} gambitos, {variants} variantes</h2>
    <div class="filters">
      <input class="field" type="search" bind:value={query} placeholder="Evans, Budapest, C51…" aria-label="Buscar por nombre o código ECO" />
      <select class="field" bind:value={side} aria-label="Color">
        <option value="">Ambos colores</option><option value="w">Con blancas</option><option value="b">Con negras</option>
      </select>
      <select class="field" bind:value={risk} disabled={kind === 'aperturas'} aria-label="Solidez según el motor">
        <option value="">Los que valen la pena</option><option value="solido">Sólidos</option><option value="jugable">Jugables</option><option value="arriesgado">Los que salen perdiendo</option>
      </select>
      <select class="field" bind:value={kind} aria-label="Tipo">
        <option value="gambitos">Gambitos</option><option value="aperturas">Otras aperturas</option>
      </select>
    </div>
  </div>

  <ul>
    {#each found.slice(0, limit) as g (g.id)}
      <li>
        <a href="#/g/{g.id}">
          <MiniBoard fen={g.fen} side={g.side} last={g.last} />
          <h3>{titleOf(g)}</h3>
          <p>
            {g.side === 'w' ? 'Blancas' : 'Negras'}, {g.lines.length} {g.lines.length === 1 ? 'variante' : 'variantes'}
            {#if g.score !== null}<span class="risk {soundness(g.score)}" >{LABELS[soundness(g.score)]}</span>{/if}
          </p>
          {#if learned(g)}<p class="learned">{learned(g)} de {g.lines.length} aprendidas</p>{/if}
        </a>
      </li>
    {:else}
      <li class="empty">Nada coincide. Quita algún filtro o prueba con el nombre en inglés.</li>
    {/each}
  </ul>
  {#if found.length > limit}
    <button class="btn more" onclick={() => (limit += PAGE * 2)}>Mostrar más ({found.length - limit})</button>
  {/if}
</section>

<style>
  .head { display: grid; gap: 0.9rem; padding: 1.5rem 0 1.2rem; border-top: 2px solid var(--ink); }
  h2 { font-size: 1.6rem; }
  .filters { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  .filters input { flex: 1 1 14rem; min-width: 0; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(10.5rem, 44%), 1fr)); gap: 1.8rem 1.25rem; }
  li { content-visibility: auto; contain-intrinsic-size: auto 17rem; }
  li a { display: block; text-decoration: none; border-radius: 0.35rem; }
  li a :global(.mini) { transition: transform 180ms var(--ease); }
  @media (hover: hover) { li a:hover :global(.mini) { transform: scale(1.03); } li a:hover h3 { text-decoration: underline; } }
  h3 { margin: 0.6rem 0 0.2rem; font-size: 1.05rem; letter-spacing: -0.01em; }
  li p { font-size: 0.9rem; color: var(--ink-soft); }
  .risk { display: inline-block; margin-left: 0.2rem; font-weight: 600; }
  .solido { color: #0f6440; }
  .jugable { color: #6b4e00; }
  .arriesgado { color: #a01b36; }
  li p.learned { color: var(--ink); font-weight: 600; }
  .empty { grid-column: 1 / -1; }
  .more { display: flex; margin: 2rem auto 0; }
</style>
