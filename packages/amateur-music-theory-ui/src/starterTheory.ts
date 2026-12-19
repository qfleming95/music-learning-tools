import './styles.css';
import { mount, unmount, type ComponentProps } from 'svelte';
import StarterTheoryPlanner from './StarterTheoryPlanner.svelte';

export function mountStarterTheory(container: HTMLElement, props: ComponentProps<typeof StarterTheoryPlanner>) {
  const instance = mount(StarterTheoryPlanner, { target: container, props });
  return { destroy: () => unmount(instance) };
}

export function mountAmateurMusicRhythmTheory(container: HTMLElement) {
  return mountStarterTheory(container, {
    id: 'amateur-music-rhythm-theory-app',
    title: 'Amateur Music Theory: Rhythm',
    groupTitle: 'Rhythm Foundations',
    theme: 'rhythm',
  });
}

export function mountAmateurMusicTimbreTheory(container: HTMLElement) {
  return mountStarterTheory(container, {
    id: 'amateur-music-timbre-theory-app',
    title: 'Amateur Music Theory: Timbre',
    groupTitle: 'Timbre Foundations',
    theme: 'timbre',
  });
}
