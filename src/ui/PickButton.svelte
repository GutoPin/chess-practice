<script lang="ts">
  // Mete o saca un gambito o un mate de los que salen contra el bot.
  import { picks } from '../infra/picks.svelte'
  import Icon from './Icon.svelte'

  const { id, title, compact = false }: { id: string; title: string; compact?: boolean } = $props()
  const on = $derived(picks.has(id))
</script>

<button class={['btn', { compact }]} aria-pressed={on} aria-label="{title}: en mis jugadas" title={on ? 'Quitar de mis jugadas' : 'Añadir a mis jugadas'} onclick={() => picks.toggle(id)}>
  <Icon name={on ? 'lista' : 'mas'} />{#if !compact}{on ? 'En mis jugadas' : 'Añadir a mis jugadas'}{/if}
</button>

<style>
  .btn { font-size: 0.95rem; white-space: nowrap; }
  .compact { width: 2.75rem; padding: 0 0 0.15rem; }
</style>
