import * as THREE from 'three';

export interface CameraShot {
  target: THREE.Vector3;
  azimuth: number;
  zoom: number;
  hour: number;
}

export interface VirtualInput {
  throttle: number;
  brake: number;
  left: number;
  right: number;
  boost: number;
}

export interface DriveInput {
  throttle: number;
  brake: number;
  steer: number;
  boost: boolean;
  handbrake: boolean;
}

export interface TourTransition {
  from: CameraShot;
  toIndex: number;
  progress: number;
  duration: number;
}
