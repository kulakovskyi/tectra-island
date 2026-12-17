import * as THREE from 'three';

export interface CarRig {
  root: THREE.Group;
  body: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheels: THREE.Object3D[];
  paint: THREE.MeshToonMaterial;
  brakeLights: THREE.MeshBasicMaterial;
  headLights: THREE.MeshBasicMaterial;
}

export interface SharedCarParts {
  body: THREE.BoxGeometry;
  cabin: THREE.BoxGeometry;
  glass: THREE.BoxGeometry;
  wheel: THREE.BoxGeometry;
  lamp: THREE.BoxGeometry;
  glassMaterial: THREE.MeshToonMaterial;
  tire: THREE.MeshToonMaterial;
}
