<script lang="ts">
  import { page } from '$app/state';

  const expired = $derived(page.status === 410);
  const blocked = $derived(page.status === 403);
</script>

<svelte:head>
  <title>{expired ? 'Slip expired' : blocked ? 'View unavailable' : 'Page not found'} — clippyy</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="empty" class:expired={expired}>
  <p class="eyebrow">{expired ? 'clock reached zero' : blocked ? 'guard enabled' : 'no such slip'}</p>
  <h1>{expired ? 'This slip is gone.' : blocked ? 'Raw source is off.' : 'Nothing at this address.'}</h1>
  <p class="lede">
    {#if expired}
      Its erase time passed, so the content was deleted. There is no copy left to restore and no key that can bring it back.
    {:else if blocked}
      The author enabled anti copy for this slip. The rendered page is still available at its public link.
    {:else}
      The address may be mistyped, or the slip already expired.
    {/if}
  </p>
  <a class="btn" href="/">Write a new slip <span aria-hidden="true">→</span></a>
</main>

<style>
  .empty {
    padding: 80px 0 40px;
    max-width: 54ch;
  }

  h1 {
    font-size: clamp(32px, 5vw, 56px);
    margin-bottom: 18px;
  }

  .expired h1 {
    text-decoration: line-through;
    text-decoration-color: var(--accent);
    text-decoration-thickness: 2px;
  }

  .lede {
    color: #44463f;
    margin-bottom: 28px;
  }
</style>
