import { mountBankingFeed } from './banking-feed';
import { mountChangePropagation } from './change-propagation';
import { mountCollectiveComputation } from './collective-computation';
import { mountDesireLifecycle } from './desire-lifecycle';
import { mountHeroAssembly } from './hero-assembly';
import { mountIntentRealityEvidence } from './intent-reality-evidence';
import { mountSystemOfSemantics } from './system-of-semantics';
import type { SceneHandle } from './types';

export type SceneName =
  | 'hero-assembly'
  | 'banking-feed'
  | 'intent-reality-evidence'
  | 'system-of-semantics'
  | 'desire-lifecycle'
  | 'collective-computation'
  | 'change-propagation';

const REGISTRY: Record<SceneName, (el: HTMLElement) => SceneHandle> = {
  'hero-assembly': mountHeroAssembly,
  'banking-feed': mountBankingFeed,
  'intent-reality-evidence': mountIntentRealityEvidence,
  'system-of-semantics': mountSystemOfSemantics,
  'desire-lifecycle': mountDesireLifecycle,
  'collective-computation': mountCollectiveComputation,
  'change-propagation': mountChangePropagation,
};

export function mountAllKemScenes(): SceneHandle[] {
  const handles: SceneHandle[] = [];
  const containers = document.querySelectorAll<HTMLElement>('[data-kem-scene]');
  for (const el of containers) {
    if (el.dataset.kemMounted === 'true') continue;
    const name = el.dataset.kemScene as SceneName | undefined;
    if (!name || !(name in REGISTRY)) continue;
    el.dataset.kemMounted = 'true';
    handles.push(REGISTRY[name](el));
  }
  return handles;
}
