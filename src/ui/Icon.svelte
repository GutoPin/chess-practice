<script lang="ts">
  // Trazos de Lucide (licencia ISC).
  const PATHS = {
    entrenar: ['M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z', 'M12 6a6 6 0 1 0 0 12 6 6 0 1 0 0-12z', 'M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4z'],
    jugar: ['M5 20a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z', 'M16.5 18c1-2 2.5-5 2.5-9a7 7 0 0 0-7-7H6.635a1 1 0 0 0-.768 1.64L7 5l-2.32 5.802a2 2 0 0 0 .95 2.526l2.87 1.456', 'm15 5 1.425-1.425', 'm17 8 1.53-1.53', 'M9.713 12.185 7 18'],
    aprender: ['M12 7v14', 'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z'],
    ejercicios: ['M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z'],
    progreso: ['M3 3v16a2 2 0 0 0 2 2h16', 'M18 17V9', 'M13 17V5', 'M8 17v-3'],
    mas: ['M5 12h14', 'M12 5v14'],
    lista: ['M20 6 9 17l-5-5'],
  }
  const { name }: { name: keyof typeof PATHS } = $props()
</script>

<svg viewBox="0 0 24 24" aria-hidden="true">{#each PATHS[name] as d (d)}<path {d} />{/each}</svg>

<style>
  svg { flex: none; width: 1.5em; height: 1.5em; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
