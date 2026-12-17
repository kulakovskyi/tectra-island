import * as THREE from 'three';
import { CameraShot } from '../types/shot.interface';

export const CAMERA_SHOTS: CameraShot[] = [
  { target: new THREE.Vector3(0, 6, 4), azimuth: 45, zoom: 150, hour: 16.4 },
  { target: new THREE.Vector3(8, 10, -4), azimuth: 18, zoom: 56, hour: 17.0 },
  { target: new THREE.Vector3(26, 14, -26), azimuth: 112, zoom: 50, hour: 17.6 },
  { target: new THREE.Vector3(2, 3, 76), azimuth: -28, zoom: 64, hour: 18.3 },
  { target: new THREE.Vector3(-26, 3, 13), azimuth: -72, zoom: 30, hour: 19.8 },
  { target: new THREE.Vector3(0, 8, 0), azimuth: 225, zoom: 128, hour: 21.2 },
];

export const CHAPTER_COUNT = CAMERA_SHOTS.length;
