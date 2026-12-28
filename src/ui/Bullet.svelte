<script lang="ts">
  import { systems } from '../data/repertoire'
  import { progress } from '../infra/progress.svelte'
  import MiniBoard from './MiniBoard.svelte'

  const own = (s: (typeof systems)[number]) => s.lines[0].moves.split(' ').filter((_, i) => i % 2 === (s.side === 'w' ? 0 : 1))
  const learned = (s: (typeof systems)[number]) => s.lines.filter((l) => progress.learned(l.moves)).length
  const WHEN: Record<string, string> = {
    'bullet-londres': 'Con blancas, siempre', 'bullet-caro': 'Con negras, contra 1.e4', 'bullet-triangulo': 'Con negras, contra lo demás',
  }
</script>

<h1>Aperturas para bullet</h1>
<p class="intro">Una con blancas y dos con negras: con eso cubres cualquier principio. Cada una es un orden fijo que juegas casi sin pensar, más unas pocas señales que te sacan de él. Así llegas a la jugada ocho con una posición sana y con reloj.</p>
<p class="strip">
  <a class="btn main" href="#/agilidad/apertura">Apertura relámpago, 1 minuto</a>
  <a class="btn" href="#/consejos">Ver consejos</a>
</p>

{#each systems as s (s.id)}
  <section aria-labelledby={s.id}>
    <div class="head">
      <h2 id={s.id}>{s.name}</h2>
      <p class="soft">{WHEN[s.id]}</p>
    </div>
    <div class="side">
      <MiniBoard fen={s.fen} side={s.side} last={s.last} />
      <a class="btn main" href="#/g/{s.id}/practicar">Practicar</a>
      <a class="btn" href="#/g/{s.id}">Ver las {s.lines.length} variantes</a>
      {#if learned(s)}<p class="soft">{learned(s)} de {s.lines.length} aprendidas</p>{/if}
    </div>
    <div class="text">
      <p>{s.idea}</p>
      <ol aria-label="Orden de las jugadas">
        {#each own(s) as san, i (i)}<li><span>{i + 1}</span>{san}</li>{/each}
      </ol>
      <h3>Cuándo salirte del orden</h3>
      <dl>
        {#each s.rules as r (r.when)}
          <div><dt>{r.when}</dt><dd>{r.play} <span class="soft">{r.why}</span></dd></div>
        {/each}
      </dl>
      <p><strong>Después:</strong> {s.plan}</p>
    </div>
  </section>
{/each}

<section class="clock" aria-labelledby="reloj">
  <h2 id="reloj">Con el reloj encima</h2>
  <ul>
    <li><strong>Con negras, haz premove de …c6 y luego de …d5.</strong> Valen contra cualquier principio: en el peor caso, el motor te ve medio peón por debajo.</li>
    <li><strong>Con blancas, premove solo de d4.</strong> Si dejas puesto Bf4 y responde 1…e5 o 1…g5, pierdes el alfil.</li>
    <li><strong>El premove de recaptura es gratis.</strong> Si el rival no come, la jugada no es legal y no se hace.</li>
    <li><strong>Lo primero, lo regalado.</strong> Antes de seguir el orden, mira si te dejó una pieza sin defensa o si ataca una tuya.</li>
    <li><strong>Con pocos segundos, mueve a casillas defendidas.</strong> Aunque no veas la amenaza, no pierdes la pieza gratis.</li>
    <li><strong>Si vas ganando, cambia piezas,</strong> pero guarda un peón o una torre. Si al rival se le acaba el tiempo y solo te queda el rey, son tablas.</li>
  </ul>
</section>

<style>
  .intro { max-width: 65ch; margin: 0.4rem 0 1.1rem; font-size: 1.1rem; }
  section { display: grid; grid-template: auto 1fr / 17rem minmax(0, 1fr); gap: 0.8rem 2rem; align-items: start; margin-top: 1.25rem; padding: 1.25rem; border-radius: var(--radius); background: var(--panel); }
  .side, .text { display: grid; gap: 0.8rem; }
  .side { grid-area: 1 / 1 / 3; gap: 0.6rem; }
  .text > p { max-width: 65ch; }
  h2 { font-size: 1.5rem; }
  h3 { margin-top: 0.3rem; font-size: 1.1rem; }
  .soft { color: var(--soft); }
  ol { display: flex; flex-wrap: wrap; gap: 0.4rem; list-style: none; margin: 0; padding: 0; }
  ol li { display: flex; align-items: baseline; gap: 0.4rem; padding: 0.35rem 0.7rem; border-radius: 0.4rem; background: var(--raised); font-size: 1.1rem; font-weight: 700; }
  ol span { color: var(--soft); font-size: 0.85rem; font-weight: 500; }
  dl { margin: 0; }
  dl div { display: grid; grid-template-columns: 15rem minmax(0, 1fr); gap: 0.2rem 1.25rem; padding: 0.6rem 0; border-top: 1px solid var(--line); }
  dt { font-weight: 600; }
  dd { margin: 0; }
  .clock { grid-template: none; }
  .clock ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(24rem, 100%), 1fr)); gap: 0.8rem 2.5rem; margin: 0; padding-left: 1.2rem; }
  @media (max-width: 860px) {
    section { grid-template: none; padding: 1rem; }
    .side { grid-area: auto; max-width: 22rem; }
    dl div { grid-template-columns: minmax(0, 1fr); }
  }
</style>
