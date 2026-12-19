import { mountStarterTheory } from '@mlt/amateur-music-theory-ui/starter-theory';

export function mountAmateurMusicArrangingTheory(container: HTMLElement) {
  return mountStarterTheory(container, {
    id: 'amateur-music-arranging-theory-app',
    title: 'Amateur Music Arranging Theory',
    groupTitle: 'Arranging Foundations',
    theme: 'arranging',
    lessons: ['Octaves within the Pitch Frequency Space'],
  });
}
