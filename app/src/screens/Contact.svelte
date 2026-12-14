<script lang="ts">
  // Ways to reach the owner, on Profile.
  import { CONTACT, DONATE_URL, messageLink, problemLink } from '../lib/contact.ts';
  const version = ((import.meta.env.VITE_VERSION as string | undefined) ?? 'local').slice(0, 7);
</script>

<section aria-label="Help and contact">
  <h2>Help and contact</h2>
  <a class="line" href={problemLink(navigator.userAgent, version)}>Report a problem</a>
  <a class="line" href={messageLink()}>Send Asya a message</a>
  <p class="muted">These open your email app. You can also write to <span class="address">{CONTACT}</span>.</p>
  {#if DONATE_URL}<a class="line" href={DONATE_URL} target="_blank" rel="noopener">Support GetStrong</a>{/if}
  <p class="muted credit">Fist bump icon by <a href="https://github.com/webalys-hq/streamline-vectors" target="_blank" rel="noopener">Streamline</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, adapted.</p>
</section>

<style>
  section { display: grid; gap: 8px; margin-top: 24px; }
  h2, p { margin: 0; }
  .line { display: grid; place-items: center; min-height: 44px; border-radius: 12px; background: var(--field); color: var(--text); font-weight: 500; text-decoration: none; }
  .credit { font-size: 12px; }
  .credit a { color: inherit; }
  .address { color: var(--text); user-select: all; -webkit-user-select: all; }
</style>
