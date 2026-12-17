import * as THREE from 'three';
import { CarRig, SharedCarParts } from '../types/car.interface';

let shared: SharedCarParts | null = null;

function parts(gradient: THREE.Texture): SharedCarParts {
  if (shared) return shared;
  shared = {
    body: new THREE.BoxGeometry(2.3, 0.55, 1.15),
    cabin: new THREE.BoxGeometry(1.2, 0.5, 1.0),
    glass: new THREE.BoxGeometry(1.26, 0.3, 1.04),
    wheel: new THREE.BoxGeometry(0.5, 0.5, 0.22),
    lamp: new THREE.BoxGeometry(0.08, 0.14, 0.26),
    glassMaterial: new THREE.MeshToonMaterial({ color: 0x1c2740, gradientMap: gradient }),
    tire: new THREE.MeshToonMaterial({ color: 0x15131c, gradientMap: gradient }),
  };
  return shared;
}

export function createCar(color: THREE.ColorRepresentation, gradient: THREE.Texture, shadows = true): CarRig {
  const p = parts(gradient);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const paint = new THREE.MeshToonMaterial({ color, gradientMap: gradient });
  const shell = new THREE.Mesh(p.body, paint);
  shell.position.y = 0.55;
  shell.castShadow = shadows;
  body.add(shell);
  const cabin = new THREE.Mesh(p.cabin, paint);
  cabin.position.set(-0.15, 1.05, 0);
  cabin.castShadow = shadows;
  body.add(cabin);
  const glass = new THREE.Mesh(p.glass, p.glassMaterial);
  glass.position.set(-0.15, 1.08, 0);
  body.add(glass);

  const headLights = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const brakeLights = new THREE.MeshBasicMaterial({ color: 0xff2a4a });
  for (const side of [-0.36, 0.36]) {
    const head = new THREE.Mesh(p.lamp, headLights);
    head.position.set(1.16, 0.6, side);
    body.add(head);
    const tail = new THREE.Mesh(p.lamp, brakeLights);
    tail.position.set(-1.16, 0.62, side);
    body.add(tail);
  }

  const wheels: THREE.Object3D[] = [];
  const frontWheels: THREE.Object3D[] = [];
  for (const [x, z] of [
    [0.72, 0.52],
    [0.72, -0.52],
    [-0.72, 0.52],
    [-0.72, -0.52],
  ] as const) {
    const steer = new THREE.Group();
    steer.position.set(x, 0.27, z);
    const spin = new THREE.Mesh(p.wheel, p.tire);
    steer.add(spin);
    root.add(steer);
    wheels.push(spin);
    if (x > 0) frontWheels.push(steer);
  }
  return { root, body, wheels, frontWheels, paint, brakeLights, headLights };
}
