<script lang="ts">
  import type { Side } from '../data/repertoire'

  const { fen, side, last }: { fen: string; side: Side; last: string[] } = $props()

  const ROLES: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }

  const at = (x: number, y: number) =>
    `transform:translate(${(side === 'w' ? x : 7 - x) * 100}%,${(side === 'w' ? y : 7 - y) * 100}%)`

  const pieces = $derived(fen.split(' ')[0].split('/').flatMap((row, y) => {
    let x = 0
    return [...row].flatMap((c) => {
      if (+c) { x += +c; return [] }
      const role = ROLES[c.toLowerCase()]
      return [{ cls: `${c === c.toLowerCase() ? 'black' : 'white'} ${role}`, style: at(x++, y) }]
    })
  }))
</script>

<div class="mini cg-wrap" aria-hidden="true">
  {#each last as sq (sq)}
    <span style={at(sq.charCodeAt(0) - 97, 8 - +sq[1])}></span>
  {/each}
  {#each pieces as p (p.style)}
    <piece class={p.cls} style={p.style}></piece>
  {/each}
</div>

<style>
  .mini { position: relative; width: 100%; height: auto; aspect-ratio: 1; border-radius: 0.35rem; overflow: hidden; }
  span { position: absolute; inset: 0 auto auto 0; width: 12.5%; height: 12.5%; background: rgb(255 216 77 / 0.75); }
  piece { inset: 0 auto auto 0; pointer-events: none; }
</style>
