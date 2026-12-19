<script lang="ts">
  import type { Snippet } from 'svelte';
  import { defaultAvatarAssets } from '@mlt/talking-avatar';

  let { title, homeHref = '../', actions }: {
    title: string;
    homeHref?: string;
    actions?: Snippet;
  } = $props();

  const homeIconHref = new URL('../../grand-frequency-staff-ui/src/assets/home-icon.svg', import.meta.url).href;
</script>

<header class="hero">
  <a class="home-link home-link--corner" href={homeHref} aria-label="Back to home" title="Back to home">
    <img src={homeIconHref} alt="" class="home-link-icon" />
  </a>
  {@render actions?.()}
  <div class="hero-copy">
    <div class="hero-title-group">
      <h1>{title}</h1>
      <img class="hero-avatar" src={defaultAvatarAssets.smile_wave} alt="Grammy smiling and waving" />
    </div>
  </div>
</header>

<style>
  .hero {
    min-width: 0;
    min-height: 3.85rem;
    padding-block: 0.5rem;
    background: var(--amt-header-background, linear-gradient(145deg, rgba(255, 255, 255, 0.78), rgba(250, 243, 231, 0.85)));
  }

  .home-link--corner { inset-block-start: 0.75rem; }
  .hero-copy { padding-inline: 2.85rem; }
  .hero-title-group {
    display: grid;
    grid-template-columns: minmax(3rem, 1fr) minmax(0, max-content) minmax(3rem, 1fr);
    text-align: center;
  }
  h1 {
    grid-column: 2;
    font-size: clamp(1.4rem, 3.75vw, 2.2rem);
  }
  .hero-avatar {
    grid-column: 3;
    height: clamp(2.6rem, 5.5vw, 3.75rem);
  }
  @media (max-width: 30rem) {
    .hero-title-group {
      grid-template-columns: minmax(0, 1fr);
      justify-items: center;
      gap: 0.35rem;
    }
    h1, .hero-avatar { grid-column: 1; }
  }
</style>
