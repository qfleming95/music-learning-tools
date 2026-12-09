<script lang="ts">
  import { onMount } from 'svelte';
  import LessonCanvas from './LessonCanvas.svelte';
  import LessonPortal from './LessonPortal.svelte';

  import { parseLessonRoute, type LessonRoute } from './lessonRoute';

  let route: LessonRoute = { type: 'portal' };

  onMount(() => {
    const syncRoute = () => {
      route = parseLessonRoute(window.location.hash);
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      });
    };

    syncRoute();
    window.addEventListener('hashchange', syncRoute);

    return () => {
      window.removeEventListener('hashchange', syncRoute);
    };
  });
</script>

{#if route.type === 'lesson'}
  <LessonCanvas lessonCode={route.lessonCode} entrySectionId={route.sectionId} />
{:else}
  <LessonPortal />
{/if}
