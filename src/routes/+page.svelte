<script lang="ts">
  import { RETENTION_OPTIONS, type Retention } from '$lib/retention';

  type FormState = {
    message?: string;
    title?: string;
    content?: string;
    retention?: Retention;
    antiCopy?: boolean;
    antiOcr?: boolean;
    isCode?: boolean;
    slug?: string;
    editKey?: string;
    url?: string;
  } | null;

  let { form }: { form: FormState } = $props();
  const values = $derived(form && 'title' in form ? form : null);
  const receipt = $derived(form && 'editKey' in form ? form : null);
</script>

<svelte:head>
  <title>New slip — clippyy</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="layout">
  <aside class="intro">
    <p class="eyebrow">01 / drop a slip</p>
    <h1>Paste it.<br />Set a clock.<br />Walk away.</h1>
    <p class="lede">A temporary place for a snippet, a log, or a note. No account, no sign-in, no permanent copy.</p>
    <ol class="steps">
      <li><span>01</span><p>Write the slip in Markdown.</p></li>
      <li><span>02</span><p>Pick how long it should live.</p></li>
      <li><span>03</span><p>Keep the private key to edit it later.</p></li>
    </ol>
    <p class="fine">Everything is deleted when the clock runs out.</p>
  </aside>

  <section class="panel" aria-label="Create a slip">
    {#if receipt}
      <div class="receipt">
        <p class="eyebrow">02 / slip stored</p>
        <h2>It's live until its clock runs out.</h2>
        <div class="value">
          <span class="label">Public link</span>
          <code id="slip-url">{receipt.url}</code>
          <button class="btn secondary" type="button" data-copy="slip-url">copy</button>
        </div>
        <div class="keebox">
          <span class="label">Your private edit key</span>
          <code id="edit-key">{receipt.editKey}</code>
          <div class="receipt-actions">
            <button class="btn secondary" type="button" data-copy="edit-key">copy key</button>
            <button class="btn secondary" type="button" data-download-receipt="1">download .txt</button>
          </div>
          <p>Shown once. Copy it, or download a .txt with both the link and key. It cannot be recovered, and there is no account to reset it.</p>
        </div>
        <a class="btn" href="/p/{receipt.slug}">Open the slip <span aria-hidden="true">→</span></a>
        <a class="again" href="/">Write another slip</a>
      </div>
    {:else}
      <form method="POST">
        <div class="panel-head">
          <span class="label">New slip</span>
          <span class="limit">1 MB limit</span>
        </div>

        {#if form?.message}
          <p class="error-text" role="alert">{form.message}</p>
        {/if}

        <div class="field">
          <label for="title">Title <span>optional · 200 characters</span></label>
          <input id="title" name="title" type="text" maxlength="200" value={values?.title ?? ''} placeholder="incident notes, 02:14" />
        </div>

        <div class="field">
          <label for="content">Content <span>Markdown</span></label>
          <textarea id="content" name="content" required placeholder={'# What happened\n\n- [x] checked the logs\n\n```js\nconsole.log("hello")\n```'}>{values?.content ?? ''}</textarea>
        </div>

        <fieldset class="ttl">
          <legend>Keep this slip for</legend>
          <div class="ttl-grid">
            {#each RETENTION_OPTIONS as option}
              <label class="ttl-option">
                <input
                  type="radio"
                  name="retention"
                  value={option.value}
                  checked={values ? values.retention === option.value : option.value === '24h'}
                />
                <span class="ttl-time">{option.label}</span>
                <span class="ttl-hint">{option.hint}</span>
              </label>
            {/each}
          </div>
        </fieldset>

        <fieldset class="guards">
          <legend>Format <span>optional</span></legend>
          <label>
            <input type="checkbox" name="isCode" checked={values?.isCode ?? false} />
            <span><strong>This is code</strong> — highlight syntax and show indentation guides instead of rendering Markdown.</span>
          </label>
        </fieldset>

        <fieldset class="guards">
          <legend>Reading guards <span>optional</span></legend>
          <label>
            <input type="checkbox" name="antiCopy" checked={values?.antiCopy ?? false} />
            <span><strong>Anti copy</strong> — block selection, right-click, and copy shortcuts.</span>
          </label>
          <label>
            <input type="checkbox" name="antiOcr" checked={values?.antiOcr ?? false} />
            <span><strong>Anti OCR</strong> — render as jittered, noisy image instead of selectable text.</span>
          </label>
          <p class="hint">Deterrents, not confidentiality. The author still has the raw source while the slip exists.</p>
        </fieldset>

        <div class="submit-row">
          <p>Deletion is automatic. Editing needs the key you'll see next.</p>
          <button class="btn" type="submit">Publish slip <span aria-hidden="true">→</span></button>
        </div>
      </form>
    {/if}
  </section>
</main>

<style>
  .layout {
    display: grid;
    grid-template-columns: minmax(240px, 0.8fr) minmax(420px, 1.2fr);
    gap: clamp(32px, 6vw, 84px);
    padding: 64px 0 20px;
    align-items: start;
  }

  .lede {
    font-size: 16px;
    max-width: 34ch;
    margin: 20px 0 34px;
    color: #44463f;
  }

  .steps {
    list-style: none;
    padding: 0;
    margin: 0;
    border-top: 1px solid var(--ink);
  }

  .steps li {
    display: flex;
    gap: 18px;
    padding: 13px 0;
    border-bottom: 1px solid var(--line);
  }

  .steps span {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--accent);
    padding-top: 4px;
  }

  .steps p {
    margin: 0;
    font-size: 14px;
  }

  .fine {
    margin-top: 22px;
    font-size: 13px;
    color: var(--muted);
  }

  .panel {
    background: var(--paper-raised);
    border: 1px solid var(--ink);
    border-top: 3px solid var(--accent);
    padding: 26px;
  }

  .panel-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    border-bottom: 1px solid var(--line);
    padding-bottom: 14px;
    margin-bottom: 22px;
  }

  .label {
    font-family: var(--mono);
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--muted);
  }

  .limit {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--muted);
  }

  .ttl {
    border: 0;
    padding: 0;
    margin: 4px 0 26px;
  }

  .ttl legend {
    font-family: var(--mono);
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--muted);
    margin-bottom: 10px;
  }

  .ttl-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0;
    border: 1px solid var(--line);
  }

  .ttl-option {
    display: grid;
    gap: 2px;
    padding: 12px 10px;
    border-right: 1px solid var(--line);
    cursor: pointer;
  }

  .ttl-option:last-child {
    border-right: 0;
  }

  .ttl-option:has(input:checked) {
    background: var(--accent-soft);
    box-shadow: inset 0 -3px 0 var(--accent);
  }

  .ttl-option input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
  }

  .ttl-option:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }

  .ttl-time {
    font-family: var(--mono);
    font-size: 13px;
    font-weight: 700;
  }

  .ttl-hint {
    font-size: 11px;
    color: var(--muted);
  }

  .guards {
    border: 0;
    border-top: 1px solid var(--line);
    padding: 16px 0 0;
    margin: 0 0 20px;
  }

  .guards legend {
    font-family: var(--mono);
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--muted);
    margin-bottom: 8px;
  }

  .guards label {
    display: flex;
    align-items: start;
    gap: 10px;
    padding: 6px 0;
    font-size: 13px;
    cursor: pointer;
  }

  .guards input {
    accent-color: var(--accent);
    margin-top: 3px;
  }

  .guards .hint {
    font-size: 11px;
    color: var(--muted);
    margin: 6px 0 0;
  }

  .submit-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    border-top: 1px solid var(--line);
    padding-top: 20px;
  }

  .submit-row p {
    margin: 0;
    max-width: 30ch;
    font-size: 12px;
    color: var(--muted);
  }

  .receipt h2 {
    font-size: 28px;
    margin: 0 0 28px;
  }

  .receipt > * {
    transition:
      opacity var(--dur-enter) var(--ease-out),
      transform var(--dur-enter) var(--ease-out);
  }

  .receipt > *:nth-child(2) {
    transition-delay: 40ms;
  }

  .receipt > *:nth-child(3) {
    transition-delay: 80ms;
  }

  .receipt > *:nth-child(4) {
    transition-delay: 120ms;
  }

  .receipt > *:nth-child(5) {
    transition-delay: 160ms;
  }

  .receipt > *:nth-child(6) {
    transition-delay: 200ms;
  }

  @starting-style {
    .receipt > * {
      opacity: 0;
      transform: translateY(10px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .receipt > * {
      transition: opacity 0.2s ease;
    }

    @starting-style {
      .receipt > * {
        opacity: 0;
        transform: none;
      }
    }
  }

  .value,
  .keebox {
    display: grid;
    gap: 8px;
    margin-bottom: 24px;
  }

  .value code,
  .keebox code {
    font-family: var(--mono);
    font-size: 13px;
    background: var(--paper);
    border: 1px solid var(--line);
    padding: 12px;
    overflow-wrap: anywhere;
  }

  .value .btn,
  .keebox .btn {
    justify-self: start;
  }

  .receipt-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .keebox {
    border-left: 3px solid var(--accent);
    background: var(--accent-soft);
    padding: 16px 18px 18px;
  }

  .keebox code {
    background: var(--paper-raised);
  }

  .keebox p {
    margin: 2px 0 0;
    font-size: 13px;
  }

  .again {
    display: inline-block;
    margin-left: 18px;
    font-size: 13px;
    color: var(--muted);
  }

  @media (max-width: 900px) {
    .layout {
      grid-template-columns: 1fr;
      padding-top: 40px;
      gap: 36px;
    }

    .lede {
      max-width: 56ch;
    }
  }

  @media (max-width: 560px) {
    .panel {
      padding: 18px;
    }

    .ttl-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .ttl-option:nth-child(2) {
      border-right: 0;
    }

    .ttl-option:nth-child(-n + 2) {
      border-bottom: 1px solid var(--line);
    }

    .submit-row {
      align-items: stretch;
      flex-direction: column;
    }
  }
</style>
