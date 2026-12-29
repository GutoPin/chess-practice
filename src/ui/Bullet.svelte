<script lang="ts">
  import { systems, type System } from '../data/repertoire'
  import { progress } from '../infra/progress.svelte'
  import MiniBoard from './MiniBoard.svelte'

  const own = (s: (typeof systems)[number]) => s.lines[0].moves.split(' ').filter((_, i) => i % 2 === (s.side === 'w' ? 0 : 1))
  const learned = (s: (typeof systems)[number]) => s.lines.filter((l) => progress.learned(l.moves)).length
  const CASES = [['w', 'Con blancas'], ['e4', 'Contra 1.e4'], ['d4', 'Contra lo demás']] as const
  let when = $state<System['when']>('w')
</script>

{#snippet rules(list: System['rules'])}
  <dl>
    {#each list as r (r.when)}
      <div><dt>{r.when}</dt><dd>{r.play} <span class="soft">{r.why}</span></dd></div>
    {/each}
  </dl>
{/snippet}

<h1>Aperturas para bullet</h1>
<p class="intro">Dos para cada caso: una segura y otra con más pelea. Cada una es un orden fijo que juegas casi sin pensar, más unas pocas señales que te sacan de él y qué hacer si el rival se lanza a atacarte. Quédate con una de cada; para empezar, Londres, Caro-Kann y Triángulo.</p>
<p class="strip">
  <a class="btn main" href="#/agilidad/apertura">Apertura relámpago, 1 minuto</a>
  <a class="btn" href="#/consejos">Ver consejos</a>
</p>

<div class="cases" role="group" aria-label="Cuándo la juegas">
  {#each CASES as [id, name] (id)}<button class="btn" aria-pressed={when === id} onclick={() => (when = id)}>{name}</button>{/each}
</div>

{#each systems.filter((s) => s.when === when) as s (s.id)}
  <section aria-labelledby={s.id}>
    <div class="head">
      <h2 id={s.id}>{s.name}</h2>
      <p class="soft">{s.role}</p>
    </div>
    <div class="side">
      <MiniBoard fen={s.fen} side={s.side} last={s.last} />
      <a class="btn main" href="#/g/{s.id}/practicar">Practicar</a>
      <a class="btn" href="#/agilidad/apertura/{s.id}">Relámpago, 1 minuto</a>
      <a class="btn" href="#/g/{s.id}">Ver las {s.lines.length} variantes</a>
      {#if learned(s)}<p class="soft">{learned(s)} de {s.lines.length} aprendidas</p>{/if}
    </div>
    <div class="text">
      <p>{s.idea}</p>
      <ol aria-label="Orden de las jugadas">
        {#each own(s) as san, i (i)}<li><span>{i + 1}</span>{san}</li>{/each}
      </ol>
      <h3>Cuándo salirte del orden</h3>
      {@render rules(s.rules)}
      <h3>Si se lanza a atacarte</h3>
      {@render rules(s.attacks)}
      <p><strong>Después:</strong> {s.plan}</p>
    </div>
  </section>
{/each}

<section class="clock" aria-labelledby="agresivos">
  <h2 id="agresivos">Contra rivales agresivos</h2>
  <ul>
    <li><strong>Su dama fuera pronto es un blanco.</strong> Saca una pieza que la ataque: ganas una jugada cada vez que la mueve.</li>
    <li><strong>Si puedes cambiar damas, hazlo.</strong> Sin damas casi no le queda ataque, y tú sigues con una posición sana.</li>
    <li><strong>Enroca antes de ir a comer peones.</strong> Quien ataca rápido busca a tu rey en el centro.</li>
    <li><strong>Si sube los peones con g4 o h4, golpea el centro.</strong> Esos peones ya no cubren a su rey.</li>
  </ul>
</section>

<section class="clock" aria-labelledby="reloj">
  <h2 id="reloj">Con el reloj encima</h2>
  <ul>
    <li><strong>Con la Caro-Kann y el Triángulo, haz premove de …c6 y luego de …d5.</strong> Valen contra cualquier principio: en el peor caso, el motor te ve medio peón por debajo.</li>
    <li><strong>Con la Escandinava y la India, espera a ver su primera jugada.</strong> La Escandinava es solo para 1.e4, y la India para todo lo demás.</li>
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
  .cases { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1.5rem; }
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
