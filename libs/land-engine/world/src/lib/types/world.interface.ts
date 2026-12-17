import * as THREE from 'three';
import { CarRig } from './car.interface';

export type BlockKind = 'tower' | 'downtown' | 'city' | 'park' | 'harbor' | 'market' | 'signal';

export interface MapBlock {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: BlockKind;
}

export interface Obstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Beacon {
  id: string;
  label: string;
  caption: string;
  x: number;
  z: number;
  discovered: boolean;
  pillar: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  ring: THREE.Mesh;
}

export interface TrafficCar {
  rig: CarRig;
  path: THREE.Vector2[];
  segment: number;
  distance: number;
  speed: number;
  heading: number;
  pace: number;
  crashed: number;
  recover: number;
  velocity: THREE.Vector2;
  spin: number;
}

export type ParticleKind = 'spark' | 'smoke';

export interface Particle {
  kind: ParticleKind;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

export interface AccentMaterial {
  material: THREE.MeshBasicMaterial | THREE.MeshToonMaterial | THREE.ShaderMaterial;
  intensity: number;
}

export interface WaterPalette {
  deep: THREE.Color;
  shallow: THREE.Color;
  glint: THREE.Color;
}

export interface PierArea {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface XrayUniforms {
  center: THREE.IUniform<THREE.Vector3>;
  direction: THREE.IUniform<THREE.Vector3>;
  strength: THREE.IUniform<number>;
}
