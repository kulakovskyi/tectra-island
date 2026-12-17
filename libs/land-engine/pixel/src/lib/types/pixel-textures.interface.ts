import * as THREE from 'three';

export interface FacadeTextures {
  map: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
}

export interface ScreenTexture {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  draw(accent: string): void;
  width: number;
  height: number;
}
