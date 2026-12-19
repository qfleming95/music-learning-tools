import { mount, unmount } from 'svelte';
import App from './App.svelte';

export interface GrandFrequencyStaffInstance {
  destroy: () => void;
}

export function mountGrandFrequencyStaff(container: HTMLElement): GrandFrequencyStaffInstance {
  const instance = mount(App, { target: container });
  return {
    destroy: () => unmount(instance),
  };
}

export default mountGrandFrequencyStaff;

export async function mountGfs2(container: HTMLElement): Promise<GrandFrequencyStaffInstance> {
  const { default: Gfs2 } = await import('./gfs-2/Gfs2.svelte');
  const instance = mount(Gfs2, { target: container });
  return { destroy: () => unmount(instance) };
}
