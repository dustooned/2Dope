import { activeCamera, cameraPose, compLayer, wouldCycle, type Comp } from './comp';
import { staticProp } from './anim';

export type BackgroundFit = 'camera' | 'original';
/** One concrete placement at this frame, never a change to the source or camera. */
export function backgroundPlacement(source: Comp, target: Comp, comps: ReadonlyMap<string, Comp>, frame: number, fit: BackgroundFit, id: string) {
  if (!source.asset || target.asset || wouldCycle(target.id, source.id, comps)) throw new Error('Choose an artwork source outside the shot you are placing it in.');
  if (!['camera','original'].includes(fit) || !Number.isFinite(frame) || frame < 0) throw new Error('Invalid background placement.');
  const camera = activeCamera(target, frame, comps);
  const pose = camera ? cameraPose(target, camera, frame) : { position: [target.width / 2, target.height / 2] as [number,number], rotation: 0, zoom: 100 };
  const scale = fit === 'camera' ? Math.max(target.width / source.width, target.height / source.height) * 100 / (pose.zoom / 100) : 100;
  if (![...pose.position, pose.rotation, scale].every(Number.isFinite) || scale <= 0 || scale > 1e6) throw new Error('This camera or artwork size cannot be fitted safely.');
  const layer = compLayer(id, source.name, source, target);
  layer.transform.position = staticProp(pose.position);
  layer.transform.rotation = staticProp(pose.rotation);
  layer.transform.scale = staticProp([scale, scale]);
  layer.play = 'loop';
  return layer;
}
