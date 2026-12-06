<script lang="ts">
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
  const base = $derived(`/p/${data.slug}`);
</script>

<svelte:head>
  <title>{data.title} — clippyy</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="slip">
  <div class="slip-meta">
    <p class="eyebrow">live slip / {data.retention}</p>
    <h1>{data.title}</h1>
    <div class="meta-grid">
      <div><span class="label">Slug</span><code>{data.slug}</code></div>
      <div><span class="label">Posted</span><span>{data.createdAt}</span></div>
      <div><span class="label">Erases</span><span class="expires">{data.expiresAt}</span></div>
    </div>
    {#if data.antiCopy || data.antiOcr}
      <div class="badges" aria-label="Reading guards">
        {#if data.antiCopy}<span>anti copy</span>{/if}
        {#if data.antiOcr}<span>anti OCR</span>{/if}
      </div>
    {/if}
  </div>

  <nav class="tabs" aria-label="Slip views">
    <a href={base} aria-current="page">rendered</a>
    {#if !data.antiCopy}<a href="{base}/raw">raw source</a>{/if}
    <a href="{base}/edit" class="edit-link">edit with key →</a>
  </nav>

  <p class="guard-note">
    Right-click is blocked on slip pages. The slip locks to black when this window loses focus, the tab is hidden, or printing starts. Reload to view it again. OS-level capture while the page stays visible cannot be prevented.
    {#if data.antiCopy}Selection and copy shortcuts are blocked. {/if}
    {#if data.antiOcr}This slip is rendered as a noisy image. {/if}
  </p>

  {#if data.edited}
    <p class="edited" role="status">Slip updated. Its erase time did not change.</p>
  {/if}

  <article
    class="prose"
    class:protected={data.antiCopy}
    class:ocr={data.antiOcr}
    data-protect-copy={data.antiCopy ? '1' : ''}
    data-anti-screenshot="1"
  >
    {#if data.antiOcr}
      <div class="ocr-image">{@html data.svg}</div>
    {:else}
      {@html data.html}
    {/if}
  </article>
</main>

<style>
  .slip {
    padding: 56px 0 20px;
  }

  .slip-meta {
    border-bottom: 1px solid var(--ink);
    padding-bottom: 22px;
  }

  h1 {
    font-size: clamp(28px, 3.5vw, 44px);
    margin: 0 0 24px;
  }

  .meta-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
  }

  .meta-grid div {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: #44463f;
  }

  .meta-grid code {
    font-family: var(--mono);
  }

  .label {
    font-family: var(--mono);
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--muted);
  }

  .expires {
    color: var(--accent);
  }

  .badges {
    display: flex;
    gap: 8px;
    margin-top: 14px;
  }

  .badges span {
    font-family: var(--mono);
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    border: 1px solid var(--accent);
    color: var(--accent);
    padding: 3px 8px;
  }

  .guard-note {
    margin: 18px 0 0;
    font-size: 13px;
    color: var(--accent);
  }

  .prose {
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }

  :global([data-hidden-for-capture='1']) {
    visibility: hidden;
  }

  @media print {
    .prose {
      visibility: hidden;
    }
  }

  .ocr-image svg {
    display: block;
    max-width: 700px;
    border: 1px solid var(--line);
  }

  .tabs {
    display: flex;
    gap: 0;
    border-bottom: 1px solid var(--line);
    font-family: var(--mono);
    font-size: 12px;
  }

  .tabs a {
    padding: 12px 16px;
    border-right: 1px solid var(--line);
    text-decoration: none;
    color: var(--muted);
  }

  .tabs a[aria-current="page"] {
    color: var(--ink);
    background: var(--paper-raised);
    box-shadow: inset 0 -2px 0 var(--accent);
  }

  .tabs .edit-link {
    margin-left: auto;
    border-left: 1px solid var(--line);
    color: var(--accent);
  }

  .edited {
    margin: 20px 0 0;
    font-size: 13px;
    color: var(--accent);
  }

  .prose {
    max-width: 72ch;
    padding: 32px 0 0;
    font-size: 16px;
  }

  .prose :global(pre) {
    background: #1b1d1a;
    color: #e9e5da;
    padding: 16px 18px;
    overflow-x: auto;
    font-family: var(--mono);
    font-size: 13px;
    line-height: 1.6;
  }

  .prose :global(code) {
    font-family: var(--mono);
    font-size: 0.9em;
  }

  .prose :global(:not(pre) > code) {
    background: var(--paper-raised);
    border: 1px solid var(--line);
    padding: 1px 5px;
  }

  .prose :global(blockquote) {
    border-left: 3px solid var(--accent);
    margin-left: 0;
    padding-left: 18px;
    color: #44463f;
  }

  .prose :global(table) {
    border-collapse: collapse;
    width: 100%;
  }

  .prose :global(th),
  .prose :global(td) {
    border: 1px solid var(--line);
    padding: 8px 10px;
    text-align: left;
  }

  .prose :global(img) {
    max-width: 100%;
  }

  @media (max-width: 700px) {
    .meta-grid {
      grid-template-columns: 1fr;
      gap: 12px;
    }

    .tabs .edit-link {
      margin-left: 0;
      border-left: 0;
    }
  }
</style>
