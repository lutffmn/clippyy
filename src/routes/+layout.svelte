<script lang="ts">
  import '../app.css';
  let { children } = $props();
</script>

<div class="wrap">
  <header class="masthead">
    <a class="brand" href="/"><span class="mark">c/</span>clippyy</a>
    <p class="tagline">temporary slips for code, logs, and notes</p>
    <span class="status">no accounts · timed deletion</span>
  </header>

  {@render children()}

  <footer class="footer">
    <span>clippyy / slips disappear on schedule</span>
    <span>markdown in · plain text out</span>
  </footer>
</div>
