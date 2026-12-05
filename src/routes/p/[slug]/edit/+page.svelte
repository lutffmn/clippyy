<script lang="ts">
  import type { PageData } from './$types';

  type FormState = { message?: string; title?: string; content?: string } | null;

  let { data, form }: { data: PageData; form: FormState } = $props();
  const values = $derived(form && 'title' in form ? form : data);
</script>

<svelte:head>
  <title>Edit slip — clippyy</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="edit">
  <div class="edit-intro">
    <p class="eyebrow">unlock / {data.slug}</p>
    <h1>Editing a live slip.</h1>
    <p>Enter the private key from when the slip was created. No account, no recovery — the key is the only proof that this slip is yours to change.</p>
    <p class="expiry">Erase time stays fixed: <span>{data.expiresAt}</span></p>
  </div>

  <section class="panel">
    <form method="POST" action="?/save">
      {#if form?.message}
        <p class="error-text" role="alert">{form.message}</p>
      {/if}

      <div class="field">
        <label for="key">Private edit key</label>
        <input id="key" name="key" type="password" required autocomplete="off" spellcheck="false" placeholder="paste the key you saved" />
      </div>

      <div class="field">
        <label for="title">Title <span>optional</span></label>
        <input id="title" name="title" type="text" maxlength="200" value={values.title ?? ''} />
      </div>

      <div class="field">
        <label for="content">Content <span>Markdown</span></label>
        <textarea id="content" name="content" required>{values.content ?? ''}</textarea>
      </div>

      <div class="submit-row">
        <a href="/p/{data.slug}">back to slip</a>
        <button class="btn" type="submit">Save change <span aria-hidden="true">→</span></button>
      </div>
    </form>
  </section>
</main>

<style>
  .edit {
    display: grid;
    grid-template-columns: minmax(240px, 0.8fr) minmax(420px, 1.2fr);
    gap: clamp(32px, 6vw, 84px);
    padding: 56px 0 20px;
    align-items: start;
  }

  h1 {
    font-size: clamp(28px, 3.5vw, 44px);
    margin-bottom: 18px;
  }

  .edit-intro p {
    color: #44463f;
    max-width: 40ch;
    font-size: 14px;
  }

  .expiry {
    border-left: 3px solid var(--accent);
    padding-left: 14px;
    font-family: var(--mono);
    font-size: 11px !important;
  }

  .expiry span {
    color: var(--accent);
  }

  .panel {
    background: var(--paper-raised);
    border: 1px solid var(--ink);
    border-top: 3px solid var(--accent);
    padding: 26px;
  }

  .submit-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    border-top: 1px solid var(--line);
    padding-top: 18px;
    font-size: 13px;
  }

  @media (max-width: 900px) {
    .edit {
      grid-template-columns: 1fr;
      padding-top: 40px;
      gap: 32px;
    }
  }

  @media (max-width: 560px) {
    .panel {
      padding: 18px;
    }
  }
</style>
