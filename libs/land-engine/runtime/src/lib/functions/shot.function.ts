import { CameraShot } from '../types/shot.interface';

export function cloneShot(shot: CameraShot): CameraShot {
  return { target: shot.target.clone(), azimuth: shot.azimuth, zoom: shot.zoom, hour: shot.hour };
}
