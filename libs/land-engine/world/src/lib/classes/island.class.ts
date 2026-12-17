import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng, FX_LAYER, pick, range, Rng } from '@land-engine/core';
import {
  createBanner,
  createFacade,
  createGlowSprite,
  createPixelSign,
  createScreenTexture,
  createWoodTexture,
  FACADE_HEIGHT,
  FACADE_WIDTH,
  islandRadius,
  toonGradient,
} from '@land-engine/pixel';
import { createCar } from '../functions/car.function';
import {
  BEAM_FRAGMENT_SHADER,
  BEAM_VERTEX_SHADER,
  LIGHT_FRAGMENT_SHADER,
  WATER_FRAGMENT_SHADER,
  WATER_VERTEX_SHADER,
  XRAY_FRAGMENT_MAIN,
  XRAY_FRAGMENT_PARS,
  XRAY_VERTEX_MAIN,
  XRAY_VERTEX_PARS,
} from '../data/world-shader.data';
import {
  BLOCK,
  BUILDING_COLORS,
  CAR_COLORS,
  CAR_SCALE,
  CELL,
  CITY_HALF,
  CONTAINER_COLORS,
  G,
  HAZARD_COLOR,
  NEON_COLORS,
  PARTICLE_LIMIT,
  SIGN_WORDS,
  SMOKE_COLORS,
  SPARK_COLORS,
} from '../data/world.data';
import {
  AccentMaterial,
  Beacon,
  BlockKind,
  MapBlock,
  Obstacle,
  PierArea,
  Particle,
  ParticleKind,
  TrafficCar,
  WaterPalette,
  XrayUniforms,
} from '../types/world.interface';

export class Island {
  readonly group = new THREE.Group();
  readonly mapBlocks: MapBlock[] = [];
  readonly obstacles: Obstacle[] = [];
  readonly beacons: Beacon[] = [];
  readonly traffic: TrafficCar[] = [];
  readonly outline: THREE.Vector2[] = [];
  readonly pier: PierArea = { minX: -2.5, maxX: 2.5, minZ: 0, maxZ: 0 };
  readonly gradient = toonGradient();

  waterMaterial!: THREE.ShaderMaterial;
  facadeMaterial!: THREE.MeshToonMaterial;
  groundMaterial!: THREE.MeshToonMaterial;

  private readonly rng: Rng = createRng(1987);
  private readonly facadeParts: THREE.BufferGeometry[] = [];
  private readonly plainParts: THREE.BufferGeometry[] = [];
  private readonly trees: { x: number; z: number; s: number; kind: 'pine' | 'round' | 'palm' }[] = [];
  private readonly lamps: THREE.Vector3[] = [];
  private readonly warnings: THREE.Vector3[] = [];
  private readonly accentMaterials: AccentMaterial[] = [];
  private readonly neon: { material: THREE.MeshBasicMaterial; base: THREE.Color; accent: boolean; intensity: number; flicker: number }[] =
    [];
  private readonly screens: { draw(accent: string): void }[] = [];
  private readonly glowTexture = createGlowSprite();
  private accent = '#22d3ee';
  private lampGlow!: THREE.InstancedMesh;
  private lampGlowMaterial!: THREE.MeshBasicMaterial;
  private warningMaterial!: THREE.MeshBasicMaterial;
  private bulbMaterial!: THREE.MeshBasicMaterial;
  private chartBars!: THREE.InstancedMesh;
  private chartRing!: THREE.Mesh;
  private towerTop!: THREE.MeshBasicMaterial;
  private beamPivot!: THREE.Object3D;
  private beamMaterial!: THREE.ShaderMaterial;
  private lighthouseLamp!: THREE.MeshBasicMaterial;
  private monorail!: { curve: THREE.CurvePath<THREE.Vector3>; cars: THREE.Object3D[]; offset: number };
  private blimp!: THREE.Group;
  private boats: { mesh: THREE.Group; radius: number; angle: number; speed: number }[] = [];
  private ship!: THREE.Group;
  private fireflies!: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private visibleTraffic = 22;
  private particleMesh!: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private smokeClock = 0;
  private readonly xray: XrayUniforms = {
    center: { value: new THREE.Vector3() },
    direction: { value: new THREE.Vector3(0, 1, 0) },
    strength: { value: 0 },
  };
  private readonly dummy = new THREE.Object3D();

  steps(): [string, () => void][] {
    return [
      ['Raising the island', () => this.buildTerrain()],
      ['Filling the sea', () => this.buildWater()],
      ['Placing city blocks', () => this.buildBlocks()],
      ['Stacking the Tectra Tower', () => this.buildTower()],
      ['Booting the signal tower', () => this.buildSignalTower()],
      ['Hanging neon in the market', () => this.buildMarket()],
      ['Docking the ship', () => this.buildHarbor()],
      ['Lighting the lighthouse', () => this.buildLighthouse()],
      ['Merging pixels', () => this.mergeCity()],
      ['Planting trees', () => this.buildNature()],
      ['Switching on street lights', () => this.buildLamps()],
      ['Laying the monorail', () => this.buildMonorail()],
      ['Inflating the blimp', () => this.buildSky()],
      ['Starting traffic', () => this.buildTraffic()],
      ['Placing waypoints', () => this.buildBeacons()],
      ['Cutting x-ray windows', () => this.applyXray()],
    ];
  }

  private toon(color: THREE.ColorRepresentation, extra: THREE.MeshToonMaterialParameters = {}): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({ color, gradientMap: this.gradient, ...extra });
  }

  private faceted(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.computeVertexNormals();
    return flat;
  }

  private accentBasic(intensity: number, extra: THREE.MeshBasicMaterialParameters = {}): THREE.MeshBasicMaterial {
    const material = new THREE.MeshBasicMaterial(extra);
    material.color.set(this.accent).multiplyScalar(intensity);
    this.accentMaterials.push({ material, intensity });
    return material;
  }

  private paint(geometry: THREE.BufferGeometry, color: THREE.Color, roofStart = -1, roofEnd = -1): void {
    const count = geometry.attributes['position'].count;
    const colors = new Float32Array(count * 3);
    const roof = color.clone().multiplyScalar(0.72);
    for (let i = 0; i < count; i++) {
      const c = i >= roofStart && i < roofEnd ? roof : color;
      colors.set([c.r, c.g, c.b], i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  private box(x: number, z: number, w: number, d: number, h: number, y0: number, color: THREE.ColorRepresentation, windows = true): void {
    const geometry = new THREE.BoxGeometry(w, h, d);
    geometry.translate(x, y0 + h / 2, z);
    const uv = geometry.attributes['uv'] as THREE.BufferAttribute;
    const offU = Math.floor(this.rng() * 4) / 4;
    const offV = Math.floor(this.rng() * 8) / 8;
    for (let face = 0; face < 6; face++) {
      for (let v = 0; v < 4; v++) {
        const index = face * 4 + v;
        if (!windows || face === 2 || face === 3) uv.setXY(index, 0.01, 0.01);
        else uv.setXY(index, uv.getX(index) * ((face < 2 ? d : w) / FACADE_WIDTH) + offU, uv.getY(index) * (h / FACADE_HEIGHT) + offV);
      }
    }
    this.paint(geometry, new THREE.Color(color), 8, 16);
    this.facadeParts.push(geometry.toNonIndexed());
  }

  private plain(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation): void {
    const uv = geometry.attributes['uv'] as THREE.BufferAttribute | undefined;
    if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.01, 0.01);
    this.paint(geometry, new THREE.Color(color));
    this.plainParts.push(geometry.index ? geometry.toNonIndexed() : geometry);
  }

  private building(x: number, z: number, w: number, d: number, h: number, color = pick(this.rng, BUILDING_COLORS)): void {
    if (h > 14 && this.rng() < 0.6) {
      const lower = Math.round(h * range(this.rng, 0.55, 0.7));
      this.box(x, z, w, d, lower, G, color);
      this.box(x, z, w * 0.7, d * 0.7, h - lower, G + lower, color);
    } else {
      this.box(x, z, w, d, h, G, color);
    }
    const roll = this.rng();
    if (roll < 0.35) {
      const tank = new THREE.CylinderGeometry(0.6, 0.6, 1.2, 6).translate(x + w * 0.2, G + h + 0.9, z - d * 0.2);
      this.plain(tank, '#8a5a44');
      this.plain(new THREE.ConeGeometry(0.7, 0.6, 6).translate(x + w * 0.2, G + h + 1.8, z - d * 0.2), '#5b3a2e');
    } else if (roll < 0.7) {
      this.plain(new THREE.BoxGeometry(1.2, 0.6, 0.9).translate(x - w * 0.2, G + h + 0.3, z + d * 0.15), '#9aa0b4');
    } else {
      this.plain(new THREE.BoxGeometry(w * 0.6, 0.15, d * 0.6).translate(x, G + h + 0.08, z), '#5fae5a');
    }
    if (h > 16) {
      this.plain(new THREE.BoxGeometry(0.2, 4, 0.2).translate(x, G + h + 2, z), '#3b3f55');
      this.warnings.push(new THREE.Vector3(x, G + h + 4.2, z));
    }
  }

  private buildTerrain(): void {
    const points: THREE.Vector2[] = [];
    const segments = 96;
    for (let i = 0; i < segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      const r = islandRadius(theta);
      points.push(new THREE.Vector2(Math.cos(theta) * r, Math.sin(theta) * r));
    }
    this.outline.push(...points);
    const layer = (scale: number, bottom: number, top: number, materials: THREE.Material | THREE.Material[], offset = 0) => {
      const shape = new THREE.Shape(
        points.map((p) => new THREE.Vector2(p.x * scale - Math.sign(p.x) * offset, -(p.y * scale - Math.sign(p.y) * offset))),
      );
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: top - bottom, bevelEnabled: false, curveSegments: 1 });
      geometry.rotateX(-Math.PI / 2);
      geometry.translate(0, bottom, 0);
      const mesh = new THREE.Mesh(geometry, materials);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    };
    layer(1.0, -14, -0.5, this.toon('#5b4a6b'));
    layer(0.985, -0.5, 0.45, [this.toon('#f3d39b'), this.toon('#d9a86c')]);
    this.groundMaterial = this.toon('#78c26a');
    layer(0.9, 0.45, G, [this.groundMaterial, this.toon('#8a6a4a')]);

    const plaza = new THREE.Mesh(new THREE.BoxGeometry(CITY_HALF * 2, 0.06, CITY_HALF * 2), this.toon('#3d3a52'));
    plaza.position.y = G + 0.03;
    plaza.receiveShadow = true;
    this.group.add(plaza);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(CITY_HALF * 2 + 1.2, 0.04, CITY_HALF * 2 + 1.2), this.toon('#c9c3d6'));
    curb.position.y = G + 0.01;
    this.group.add(curb);

    const marks: [number, number, number, number][] = [];
    for (let k = -3; k <= 4; k++) {
      const c = k * CELL - CELL / 2;
      for (let t = -CITY_HALF + 2; t < CITY_HALF - 1; t += 2.6) {
        marks.push([t, c, 1.2, 0.18], [c, t, 0.18, 1.2]);
      }
    }
    const mark = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.02, 1), this.toon('#f4f1de'), marks.length);
    marks.forEach(([x, z, w, d], index) => {
      this.dummy.position.set(x, G + 0.07, z);
      this.dummy.scale.set(w, 1, d);
      this.dummy.updateMatrix();
      mark.setMatrixAt(index, this.dummy.matrix);
    });
    this.dummy.scale.setScalar(1);
    this.group.add(mark);

    for (let i = 0; i < 26; i++) {
      const theta = this.rng() * Math.PI * 2;
      const r = islandRadius(theta) * range(this.rng, 0.93, 1.0);
      const rock = new THREE.Mesh(this.faceted(new THREE.DodecahedronGeometry(range(this.rng, 0.6, 1.6), 0)), this.toon('#8d86a3'));
      rock.position.set(Math.cos(theta) * r, 0.2, Math.sin(theta) * r);
      rock.rotation.set(this.rng() * 3, this.rng() * 3, 0);
      rock.castShadow = true;
      this.group.add(rock);
    }
  }

  private buildWater(): void {
    this.waterMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          time: { value: 0 },
          night: { value: 0 },
          deep: { value: new THREE.Color('#2c4f8c') },
          shallow: { value: new THREE.Color('#3fc1c9') },
          foam: { value: new THREE.Color('#f6f7ff') },
          glint: { value: new THREE.Color('#ffd6a5') },
        },
      ]),
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      fog: true,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), this.waterMaterial);
    water.position.y = 0;
    this.group.add(water);
  }

  private buildBlocks(): void {
    for (let j = -3; j <= 3; j++) {
      for (let i = -3; i <= 3; i++) {
        const cx = i * CELL;
        const cz = j * CELL;
        let kind: BlockKind;
        if (i === 0 && j === 0) kind = 'tower';
        else if (i === 2 && j === -2) kind = 'signal';
        else if (i === -2 && j === 1) kind = 'market';
        else if (j === 3 && Math.abs(i) <= 1) kind = 'harbor';
        else if ((i === -2 && j === -2) || (i === 2 && j === 2) || (i === -3 && j === 3)) kind = 'park';
        else if (Math.max(Math.abs(i), Math.abs(j)) <= 1) kind = 'downtown';
        else kind = 'city';
        this.mapBlocks.push({ x: cx, z: cz, w: BLOCK, d: BLOCK, kind });
        const sidewalk = new THREE.BoxGeometry(BLOCK + 1, 0.25, BLOCK + 1).translate(cx, G + 0.125, cz);
        this.plain(sidewalk, kind === 'park' ? '#78c26a' : '#cfc8dc');
        if (kind === 'park') {
          for (let t = 0; t < 9; t++)
            this.trees.push({
              x: cx + range(this.rng, -4, 4),
              z: cz + range(this.rng, -4, 4),
              s: range(this.rng, 0.8, 1.2),
              kind: this.rng() < 0.5 ? 'round' : 'pine',
            });
          this.plain(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 8).translate(cx, G + 0.35, cz), '#7fd6e8');
          this.obstacles.push({ minX: cx - 5, maxX: cx + 5, minZ: cz - 5, maxZ: cz + 5 });
          continue;
        }
        if (kind !== 'city' && kind !== 'downtown') continue;
        this.obstacles.push({ minX: cx - 5, maxX: cx + 5, minZ: cz - 5, maxZ: cz + 5 });
        if (i === 1 && j === -1) {
          this.building(cx, cz, 8, 8, 22, '#a3bde3');
          this.screen(['UI KIT', '91 PARTS'], new THREE.Vector3(cx, G + 12, cz + 4.06), 0, 0.22);
          continue;
        }
        const tall = kind === 'downtown';
        const layout = tall ? (this.rng() < 0.6 ? 1 : 2) : pick(this.rng, [1, 2, 4, 4]);
        const lots: [number, number, number, number][] =
          layout === 1
            ? [[cx, cz, 8, 8]]
            : layout === 2
              ? [
                  [cx - 2.1, cz, 3.8, 8],
                  [cx + 2.1, cz, 3.8, 8],
                ]
              : [
                  [cx - 2.1, cz - 2.1, 3.8, 3.8],
                  [cx + 2.1, cz - 2.1, 3.8, 3.8],
                  [cx - 2.1, cz + 2.1, 3.8, 3.8],
                  [cx + 2.1, cz + 2.1, 3.8, 3.8],
                ];
        for (const [x, z, w, d] of lots) {
          const h = Math.round(tall ? range(this.rng, 12, 24) : range(this.rng, 4, 11) * (layout === 4 ? 0.8 : 1));
          this.building(x, z, w * range(this.rng, 0.85, 1), d * range(this.rng, 0.85, 1), Math.max(3, h));
        }
      }
    }
  }

  private screen(lines: string[], position: THREE.Vector3, rotationY: number, texel = 0.2): void {
    const screen = createScreenTexture(lines, this.accent);
    const width = screen.width * texel;
    const height = screen.height * texel;
    this.screens.push(screen);
    const holder = new THREE.Group();
    holder.position.copy(position);
    holder.rotation.y = rotationY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, height + 0.4, 0.2), this.toon('#1b1830'));
    frame.position.z = -0.12;
    holder.add(frame);
    const material = new THREE.MeshBasicMaterial({ map: screen.texture });
    material.color.setScalar(1.25);
    holder.add(new THREE.Mesh(new THREE.PlaneGeometry(width, height), material));
    const bar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.12, 0.25), this.accentBasic(1.6));
    bar.position.y = -height / 2 - 0.3;
    holder.add(bar);
    this.group.add(holder);
  }

  private buildTower(): void {
    this.obstacles.push({ minX: -5.5, maxX: 5.5, minZ: -5.5, maxZ: 5.5 });
    const tiers: [number, number][] = [
      [10, 5],
      [8, 18],
      [6.4, 12],
      [4.8, 8],
      [3.2, 5],
    ];
    let y = G;
    const ring = this.accentBasic(1.8);
    tiers.forEach(([size, height], index) => {
      this.box(0, 0, size, size, height, y, index === 0 ? '#5a6488' : '#8fa6d6');
      y += height;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(size + 0.3, 0.3, size + 0.3), ring);
      trim.position.y = y;
      this.group.add(trim);
    });
    this.plain(new THREE.BoxGeometry(0.4, 10, 0.4).translate(0, y + 5, 0), '#c9c3d6');
    this.towerTop = new THREE.MeshBasicMaterial({ color: 0xff3355 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), this.towerTop);
    top.position.y = y + 10.4;
    this.group.add(top);
    this.warnings.push(new THREE.Vector3(0, y + 10.4, 0));

    const signMaterial = new THREE.MeshBasicMaterial({ map: createPixelSign('TECTRA', '#ffffff', true) });
    this.registerNeon(signMaterial, true, 1.7);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.33, 7.4), signMaterial);
    sign.position.set(0, G + 5 + 10, 4.06);
    this.group.add(sign);
    const sign2 = sign.clone();
    sign2.position.set(4.06, G + 5 + 10, 0);
    sign2.rotation.y = Math.PI / 2;
    this.group.add(sign2);
  }

  private buildSignalTower(): void {
    const cx = 2 * CELL;
    const cz = -2 * CELL;
    this.obstacles.push({ minX: cx - 5, maxX: cx + 5, minZ: cz - 5, maxZ: cz + 5 });
    this.box(cx, cz, 8, 8, 4, G, '#6b6f9a');
    this.box(cx, cz, 6, 6, 24, G, '#c4b5f0');
    this.screen(['CHARTS', 'SVG ONLY'], new THREE.Vector3(cx + 3.06, G + 16, cz), Math.PI / 2, 0.15);
    this.screen(['LIVE', 'DATA'], new THREE.Vector3(cx, G + 16, cz + 3.06), 0, 0.25);
    const bars = 4;
    this.chartBars = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.1, 1, 1.1).translate(0, 0.5, 0),
      new THREE.MeshBasicMaterial(),
      bars * bars,
    );
    this.chartBars.position.set(cx, G + 24, cz);
    this.paintChart();
    this.group.add(this.chartBars);
    this.chartRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.15, 4, 24), this.accentBasic(1.8));
    this.chartRing.rotation.x = Math.PI / 2;
    this.chartRing.position.set(cx, G + 31, cz);
    this.group.add(this.chartRing);
  }

  private paintChart(): void {
    const base = new THREE.Color(this.accent);
    const other = new THREE.Color('#ff4fd8');
    const color = new THREE.Color();
    for (let i = 0; i < 16; i++)
      this.chartBars.setColorAt(
        i,
        color
          .copy(base)
          .lerp(other, (i % 4) / 3)
          .multiplyScalar(1.4),
      );
    if (this.chartBars.instanceColor) this.chartBars.instanceColor.needsUpdate = true;
  }

  private registerNeon(material: THREE.MeshBasicMaterial, accent: boolean, intensity = 1.5): void {
    if (accent) {
      material.color.set(this.accent).multiplyScalar(intensity);
      this.accentMaterials.push({ material, intensity });
    } else material.color.setScalar(intensity);
    this.neon.push({ material, base: material.color.clone(), accent, intensity, flicker: this.rng() < 0.18 ? range(this.rng, 4, 11) : 0 });
  }

  private buildMarket(): void {
    const cx = -2 * CELL;
    const cz = CELL;
    this.obstacles.push(
      { minX: cx - 5, maxX: cx + 5, minZ: cz - 5, maxZ: cz - 1.6 },
      { minX: cx - 5, maxX: cx + 5, minZ: cz + 1.6, maxZ: cz + 5 },
    );
    for (const side of [-1, 1]) {
      let x = cx - 4.5;
      while (x < cx + 4.3) {
        const w = Math.min(range(this.rng, 1.8, 2.8), cx + 4.5 - x);
        if (w < 1) break;
        const h = Math.round(range(this.rng, 2, 5));
        this.box(x + w / 2, cz + side * 3.25, w - 0.1, 2.9, h, G, pick(this.rng, BUILDING_COLORS));
        const color = pick(this.rng, NEON_COLORS);
        const accent = this.rng() < 0.4;
        const material = new THREE.MeshBasicMaterial({
          map: createPixelSign(pick(this.rng, SIGN_WORDS), accent ? '#ffffff' : color, true),
          side: THREE.DoubleSide,
        });
        const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.7), material);
        blade.position.set(x + 0.4, G + Math.min(h, 3) + 0.2, cz + side * 1.75);
        blade.rotation.y = -Math.PI / 2;
        this.group.add(blade);
        this.registerNeon(material, accent);
        const awning = new THREE.BoxGeometry(w - 0.2, 0.1, 0.8).translate(x + w / 2, G + 1.6, cz + side * 1.4);
        this.plain(awning, pick(this.rng, ['#ff5d73', '#ffd166', '#06d6a0', '#4cc9f0']));
        x += w;
      }
    }
    const bulbs: THREE.Vector3[] = [];
    for (let x = cx - 4; x <= cx + 4; x += 1.6) {
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        bulbs.push(new THREE.Vector3(x + t * 0.6, G + 3.2 - Math.sin(Math.PI * t) * 0.6, cz - 1.7 + t * 3.4));
      }
    }
    this.bulbMaterial = new THREE.MeshBasicMaterial();
    const bulbMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), this.bulbMaterial, bulbs.length);
    const color = new THREE.Color();
    bulbs.forEach((point, index) => {
      this.dummy.position.copy(point);
      this.dummy.updateMatrix();
      bulbMesh.setMatrixAt(index, this.dummy.matrix);
      bulbMesh.setColorAt(index, color.set(index % 3 === 0 ? '#ff7ad9' : index % 2 ? '#ffe08a' : '#7fe9ff'));
    });
    this.group.add(bulbMesh);

    const gate = this.accentBasic(1.6);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.4, 0.3), gate);
      post.position.set(cx - 4.9, G + 2.2, cz + side * 1.6);
      this.group.add(post);
    }
    const banner = new THREE.MeshBasicMaterial({ map: createPixelSign('MARKET', '#ffffff'), side: THREE.DoubleSide });
    this.registerNeon(banner, true, 1.7);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.17), banner);
    sign.position.set(cx - 4.9, G + 4.5, cz);
    sign.rotation.y = -Math.PI / 2;
    this.group.add(sign);
    this.plain(new THREE.BoxGeometry(0.8, 2.2, 4).translate(cx + 4.4, G + 5.6, cz), '#2c2844');
    this.screen(['THEMES', 'ANY HUE'], new THREE.Vector3(cx + 3.95, G + 5.6, cz), -Math.PI / 2, 0.12);
  }

  private buildHarbor(): void {
    const edge = islandRadius(Math.PI / 2);
    const start = edge * 0.9 - 4;
    this.pier.minZ = start;
    this.pier.maxZ = edge + 26;
    const wood = this.toon('#ffffff', { map: createWoodTexture() });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5, 0.4, this.pier.maxZ - start), wood);
    deck.position.set(0, G - 0.1, (start + this.pier.maxZ) / 2);
    deck.receiveShadow = true;
    this.group.add(deck);
    for (let z = edge; z < this.pier.maxZ; z += 3) {
      for (const x of [-2.2, 2.2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3, 0.35), this.toon('#6b4a33'));
        post.position.set(x, -0.6, z);
        this.group.add(post);
      }
    }
    for (let z = start + 2; z < this.pier.maxZ; z += 6) this.lamps.push(new THREE.Vector3(2.2, G + 2.3, z));

    const containers: { x: number; y: number; z: number; color: string }[] = [];
    for (const i of [-1, 1]) {
      const cx = i * CELL;
      const cz = 3 * CELL;
      this.obstacles.push({ minX: cx - 5, maxX: cx + 5, minZ: cz - 5, maxZ: cz + 5 });
      for (let col = 0; col < 2; col++) {
        for (let row = 0; row < 6; row++) {
          const stack = 1 + Math.floor(this.rng() * 3);
          for (let level = 0; level < stack; level++)
            containers.push({
              x: cx - 2 + col * 4,
              y: G + 0.25 + 0.6 + level * 1.2,
              z: cz - 3.6 + row * 1.4,
              color: pick(this.rng, CONTAINER_COLORS),
            });
        }
      }
    }
    const cz = 3 * CELL;
    this.obstacles.push({ minX: -5, maxX: 5, minZ: cz - 5, maxZ: cz + 5 });
    this.box(0, cz, 8, 7, 4, G, '#b9c4d8', false);
    this.plain(new THREE.BoxGeometry(8.4, 0.3, 7.4).translate(0, G + 4.1, cz), '#e07a5f');

    const container = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, 1.15, 1.25), this.toon('#ffffff'), containers.length);
    const color = new THREE.Color();
    containers.forEach((c, index) => {
      this.dummy.position.set(c.x, c.y, c.z);
      this.dummy.updateMatrix();
      container.setMatrixAt(index, this.dummy.matrix);
      container.setColorAt(index, color.set(c.color));
    });
    container.castShadow = true;
    container.receiveShadow = true;
    this.group.add(container);

    const ship = new THREE.Group();
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-2.6, -12);
    hullShape.lineTo(2.6, -12);
    hullShape.lineTo(2.6, 9);
    hullShape.lineTo(0, 13);
    hullShape.lineTo(-2.6, 9);
    hullShape.closePath();
    const hull = new THREE.ExtrudeGeometry(hullShape, { depth: 2.6, bevelEnabled: false });
    hull.rotateX(-Math.PI / 2);
    const hullMesh = new THREE.Mesh(hull, [this.toon('#2b2d42'), this.toon('#d62839')]);
    hullMesh.position.y = -0.8;
    hullMesh.castShadow = true;
    ship.add(hullMesh);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3, 3), this.toon('#f1faee'));
    bridge.position.set(0, 3.3, 9);
    bridge.castShadow = true;
    ship.add(bridge);
    const funnel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2, 1.2), this.accentBasic(1, {}));
    funnel.position.set(0, 5.6, 10);
    ship.add(funnel);
    const shipCargo = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 1.1, 3.4), this.toon('#ffffff'), 24);
    let n = 0;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        for (let level = 0; level < 2; level++) {
          this.dummy.position.set(-1.4 + col * 1.4, 2.4 + level * 1.15, -9 + row * 3.8);
          this.dummy.updateMatrix();
          shipCargo.setMatrixAt(n, this.dummy.matrix);
          shipCargo.setColorAt(n, color.set(pick(this.rng, CONTAINER_COLORS)));
          n++;
        }
      }
    }
    shipCargo.castShadow = true;
    ship.add(shipCargo);
    ship.position.set(7, 0, edge + 12);
    this.ship = ship;
    this.group.add(ship);
    this.obstacles.push({ minX: 4.2, maxX: 9.8, minZ: edge, maxZ: edge + 26 });

    const crane: THREE.BufferGeometry[] = [];
    const red = new THREE.Color('#e63946');
    const add = (g: THREE.BufferGeometry, c: THREE.Color) => {
      this.paint(g, c);
      crane.push(g.toNonIndexed());
    };
    const base = edge + 4;
    for (const dx of [-1.6, 1.6])
      for (const dz of [-1.6, 1.6]) add(new THREE.BoxGeometry(0.3, 10, 0.3).translate(-3.8 + dx, G + 5, base + dz), red);
    add(new THREE.BoxGeometry(0.6, 0.6, 18).translate(-3.8, G + 10, base + 4), new THREE.Color('#f1faee'));
    add(new THREE.BoxGeometry(1.6, 1.2, 1.6).translate(-3.8, G + 9, base), new THREE.Color('#2b2d42'));
    const craneMesh = new THREE.Mesh(mergeGeometries(crane), this.toon('#ffffff', { vertexColors: true }));
    craneMesh.castShadow = true;
    this.group.add(craneMesh);
    this.warnings.push(new THREE.Vector3(-3.8, G + 10.5, base + 13));
    this.screen(['EDITORS', 'TEXT+CODE'], new THREE.Vector3(0, G + 6.2, cz + 3.56), 0, 0.2);
  }

  private buildLighthouse(): void {
    const theta = -2.35;
    const r = islandRadius(theta) * 0.9 - 4;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    this.obstacles.push({ minX: x - 2, maxX: x + 2, minZ: z - 2, maxZ: z + 2 });
    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5 - i * 0.12, 1.6 - i * 0.12, 2, 8),
        this.toon(i % 2 ? '#f1faee' : '#e63946'),
      );
      ring.position.set(x, G + 1 + i * 2, z);
      ring.castShadow = true;
      this.group.add(ring);
    }
    const room = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.4, 8), this.toon('#2b2d42'));
    room.position.set(x, G + 12.7, z);
    this.group.add(room);
    this.lighthouseLamp = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1, 0.9, 1), this.lighthouseLamp);
    lamp.position.set(x, G + 12.7, z);
    this.group.add(lamp);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.4, 8), this.toon('#e63946'));
    roof.position.set(x, G + 14.1, z);
    this.group.add(roof);
    this.beamPivot = new THREE.Object3D();
    this.beamPivot.position.set(x, G + 12.7, z);
    this.beamMaterial = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color('#fff4c2') }, opacity: { value: 0 } },
      vertexShader: BEAM_VERTEX_SHADER,
      fragmentShader: LIGHT_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beamGeometry = new THREE.CylinderGeometry(0.3, 6, 60, 12, 1, true).translate(0, -30, 0).rotateZ(Math.PI / 2);
    for (const side of [1, -1]) {
      const beam = new THREE.Mesh(beamGeometry, this.beamMaterial);
      beam.rotation.y = side > 0 ? 0 : Math.PI;
      beam.layers.set(FX_LAYER);
      this.beamPivot.add(beam);
    }
    this.group.add(this.beamPivot);
  }

  private mergeCity(): void {
    const facade = createFacade();
    this.facadeMaterial = new THREE.MeshToonMaterial({
      map: facade.map,
      emissiveMap: facade.emissive,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      vertexColors: true,
      gradientMap: this.gradient,
    });
    const mesh = new THREE.Mesh(mergeGeometries([...this.facadeParts, ...this.plainParts]), this.facadeMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  private buildNature(): void {
    for (let i = 0; i < 170; i++) {
      const theta = this.rng() * Math.PI * 2;
      const edge = islandRadius(theta) * 0.9;
      const r = range(this.rng, 0, edge - 2);
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      if (Math.abs(x) < CITY_HALF + 6 && Math.abs(z) < CITY_HALF + 6) continue;
      if (Math.abs(x) < 4 && z > 0) continue;
      const nearBeach = r > edge - 9;
      this.trees.push({ x, z, s: range(this.rng, 0.8, 1.4), kind: nearBeach ? 'palm' : this.rng() < 0.6 ? 'pine' : 'round' });
    }
    const trunk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 2, 0.35).translate(0, 1, 0), this.toon('#7a5236'), this.trees.length);
    const pine = this.trees.filter((t) => t.kind === 'pine');
    const round = this.trees.filter((t) => t.kind === 'round');
    const palm = this.trees.filter((t) => t.kind === 'palm');
    const pineMesh = new THREE.InstancedMesh(
      this.faceted(new THREE.ConeGeometry(1.4, 3.2, 6).translate(0, 3.2, 0)),
      this.toon('#ffffff'),
      pine.length,
    );
    const roundMesh = new THREE.InstancedMesh(
      this.faceted(new THREE.IcosahedronGeometry(1.4, 0).translate(0, 2.8, 0)),
      this.toon('#ffffff'),
      round.length,
    );
    const leaf = new THREE.BoxGeometry(2.6, 0.12, 0.5).translate(1.1, 2.4, 0);
    const leaves = mergeGeometries(
      [0, 1, 2, 3, 4].map((k) =>
        leaf
          .clone()
          .rotateY((k / 5) * Math.PI * 2)
          .toNonIndexed(),
      ),
    );
    const palmMesh = new THREE.InstancedMesh(leaves, this.toon('#3fa34d'), palm.length);
    const color = new THREE.Color();
    this.trees.forEach((tree, index) => {
      this.dummy.position.set(tree.x, G, tree.z);
      this.dummy.rotation.set(0, this.rng() * Math.PI, 0);
      this.dummy.scale.setScalar(tree.s);
      this.dummy.updateMatrix();
      trunk.setMatrixAt(index, this.dummy.matrix);
    });
    const place = (mesh: THREE.InstancedMesh, list: typeof this.trees, colors: string[]) => {
      list.forEach((tree, index) => {
        this.dummy.position.set(tree.x, G, tree.z);
        this.dummy.rotation.set(0, this.rng() * Math.PI, 0);
        this.dummy.scale.setScalar(tree.s);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(index, this.dummy.matrix);
        mesh.setColorAt(index, color.set(pick(this.rng, colors)));
      });
      mesh.castShadow = true;
      this.group.add(mesh);
    };
    place(pineMesh, pine, ['#2d6a4f', '#40916c', '#1b4332']);
    place(roundMesh, round, ['#52b788', '#95d5b2', '#74c69d', '#f4a261']);
    place(palmMesh, palm, ['#3fa34d', '#55a630', '#2b9348']);
    this.dummy.scale.setScalar(1);
    trunk.castShadow = true;
    this.group.add(trunk);

    const flies = 160;
    const positions = new Float32Array(flies * 3);
    for (let i = 0; i < flies; i++) {
      const tree = pick(this.rng, this.trees);
      positions.set([tree.x + range(this.rng, -3, 3), G + range(this.rng, 0.5, 4), tree.z + range(this.rng, -3, 3)], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.fireflies = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ color: 0xd8ff7a, size: 1, sizeAttenuation: false, transparent: true, opacity: 0 }),
    );
    this.fireflies.layers.set(FX_LAYER);
    this.group.add(this.fireflies);
  }

  private buildLamps(): void {
    for (const block of this.mapBlocks) {
      if (block.kind === 'harbor') continue;
      for (const [dx, dz] of [
        [-5.3, -5.3],
        [5.3, -5.3],
        [-5.3, 5.3],
        [5.3, 5.3],
      ])
        this.lamps.push(new THREE.Vector3(block.x + dx, G + 2.3, block.z + dz));
    }
    const post = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.14, 2.3, 0.14).translate(0, -1.15, 0),
      this.toon('#2b2d42'),
      this.lamps.length,
    );
    const headMaterial = new THREE.MeshBasicMaterial({ color: 0xffe3a3 });
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), headMaterial, this.lamps.length);
    this.lampGlowMaterial = new THREE.MeshBasicMaterial({
      map: this.glowTexture,
      color: 0xffd27a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.lampGlow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.3, 1.3), this.lampGlowMaterial, this.lamps.length);
    this.lampGlow.layers.set(FX_LAYER);
    this.lamps.forEach((lamp, index) => {
      this.dummy.position.copy(lamp);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      post.setMatrixAt(index, this.dummy.matrix);
      head.setMatrixAt(index, this.dummy.matrix);
    });
    post.castShadow = true;
    this.group.add(post, head, this.lampGlow);

    this.warningMaterial = new THREE.MeshBasicMaterial({ color: 0xff3355 });
    const warnings = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), this.warningMaterial, this.warnings.length);
    this.warnings.forEach((point, index) => {
      this.dummy.position.copy(point);
      this.dummy.updateMatrix();
      warnings.setMatrixAt(index, this.dummy.matrix);
    });
    this.group.add(warnings);
  }

  private buildMonorail(): void {
    const half = CITY_HALF + 3.5;
    const radius = 8;
    const y = G + 6;
    const path = new THREE.CurvePath<THREE.Vector3>();
    const corners: [number, number, number][] = [
      [half - radius, -half + radius, -Math.PI / 2],
      [half - radius, half - radius, 0],
      [-half + radius, half - radius, Math.PI / 2],
      [-half + radius, -half + radius, Math.PI],
    ];
    corners.forEach(([cx, cz, start], index) => {
      const arc = new THREE.EllipseCurve(cx, cz, radius, radius, start, start + Math.PI / 2, false, 0);
      const points = arc.getPoints(8).map((p) => new THREE.Vector3(p.x, y, p.y));
      for (let i = 0; i < points.length - 1; i++) path.add(new THREE.LineCurve3(points[i], points[i + 1]));
      const next = corners[(index + 1) % 4];
      const end = points[points.length - 1];
      const nextStart = new THREE.Vector3(next[0] + Math.cos(next[2]) * radius, y, next[1] + Math.sin(next[2]) * radius);
      path.add(new THREE.LineCurve3(end, nextStart));
    });
    const length = path.getLength();
    const segments = Math.floor(length / 1.2);
    const rail = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.35, 1.1), this.toon('#d9d4e8'), segments);
    const pillars: THREE.Vector3[] = [];
    for (let i = 0; i < segments; i++) {
      const t = i / segments;
      const point = path.getPointAt(t);
      const tangent = path.getTangentAt(t);
      this.dummy.position.copy(point);
      this.dummy.rotation.set(0, Math.atan2(-tangent.z, tangent.x), 0);
      this.dummy.updateMatrix();
      rail.setMatrixAt(i, this.dummy.matrix);
      if (i % 7 === 0) pillars.push(point);
    }
    rail.castShadow = true;
    rail.receiveShadow = true;
    this.group.add(rail);
    const pillar = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.5, y - G, 0.5).translate(0, -(y - G) / 2, 0),
      this.toon('#a59fc0'),
      pillars.length,
    );
    pillars.forEach((point, index) => {
      this.dummy.position.copy(point);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      pillar.setMatrixAt(index, this.dummy.matrix);
    });
    pillar.castShadow = true;
    this.group.add(pillar);

    const cars: THREE.Object3D[] = [];
    for (let i = 0; i < 4; i++) {
      const car = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.3, 1.2), this.toon('#f8f9fa'));
      shell.position.y = 0.85;
      shell.castShadow = true;
      car.add(shell);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.2, 1.22), this.accentBasic(1.3));
      stripe.position.y = 0.55;
      car.add(stripe);
      const windows = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 1.24), new THREE.MeshBasicMaterial({ color: 0x9ad8ff }));
      windows.position.y = 1.05;
      car.add(windows);
      this.group.add(car);
      cars.push(car);
    }
    this.monorail = { curve: path, cars, offset: 0 };
  }

  private buildSky(): void {
    const blimp = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), this.toon('#f1f1f6'));
    hull.scale.set(7, 2.4, 2.4);
    hull.castShadow = true;
    blimp.add(hull);
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 1), this.toon('#2b2d42'));
    gondola.position.y = -2.6;
    blimp.add(gondola);
    for (const [y, z, rx] of [
      [1.4, 0, 0],
      [-1.4, 0, 0],
      [0, 1.4, Math.PI / 2],
      [0, -1.4, Math.PI / 2],
    ] as const) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 0.15), this.accentBasic(1));
      fin.position.set(-6, y, z);
      fin.rotation.x = rx;
      blimp.add(fin);
    }
    const bannerMaterial = new THREE.MeshBasicMaterial({ map: createBanner('TECTRA', '#ffe14f'), side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2), bannerMaterial);
      banner.position.set(0, 0, side * 2.42);
      banner.rotation.y = side > 0 ? 0 : Math.PI;
      blimp.add(banner);
    }
    this.blimp = blimp;
    this.group.add(blimp);

    for (let i = 0; i < 4; i++) {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(3, 0.6, 1.2), this.toon(pick(this.rng, ['#f1faee', '#ffd166', '#ef476f'])));
      hull.position.y = 0.2;
      boat.add(hull);
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3, 0.1), this.toon('#6b4a33'));
      mast.position.y = 1.9;
      boat.add(mast);
      const sail = new THREE.Mesh(this.faceted(new THREE.ConeGeometry(1, 2.6, 3)), this.toon('#ffffff'));
      sail.scale.set(1, 1, 0.12);
      sail.position.set(-0.4, 2, 0);
      boat.add(sail);
      this.group.add(boat);
      this.boats.push({
        mesh: boat,
        radius: range(this.rng, 98, 120),
        angle: this.rng() * Math.PI * 2,
        speed: range(this.rng, 0.02, 0.04) * (this.rng() < 0.5 ? 1 : -1),
      });
    }
  }

  private buildTraffic(): void {
    const lines: number[] = [];
    for (let k = -3; k <= 4; k++) lines.push(k * CELL - CELL / 2);
    for (let n = 0; n < 30; n++) {
      let a = pick(this.rng, lines);
      let b = pick(this.rng, lines);
      while (b === a) b = pick(this.rng, lines);
      let c = pick(this.rng, lines);
      let d = pick(this.rng, lines);
      while (d === c) d = pick(this.rng, lines);
      if (a > b) [a, b] = [b, a];
      if (c > d) [c, d] = [d, c];
      const corners = [new THREE.Vector2(a, c), new THREE.Vector2(b, c), new THREE.Vector2(b, d), new THREE.Vector2(a, d)];
      if (this.rng() < 0.5) corners.reverse();
      const path = corners.map((corner, index) => {
        const prev = corners[(index + 3) % 4];
        const next = corners[(index + 1) % 4];
        const inDir = corner.clone().sub(prev).normalize();
        const outDir = next.clone().sub(corner).normalize();
        const right = new THREE.Vector2(-inDir.y, inDir.x).add(new THREE.Vector2(-outDir.y, outDir.x));
        return corner.clone().add(right.multiplyScalar(0.9));
      });
      const rig = createCar(pick(this.rng, CAR_COLORS), this.gradient, false);
      rig.root.position.y = G;
      rig.root.scale.setScalar(CAR_SCALE);
      this.group.add(rig.root);
      this.traffic.push({
        rig,
        path,
        segment: Math.floor(this.rng() * 4),
        distance: this.rng() * 20,
        speed: range(this.rng, 4, 7),
        heading: 0,
        pace: 1,
        crashed: 0,
        recover: 0,
        velocity: new THREE.Vector2(),
        spin: 0,
      });
    }
    this.setTraffic(this.visibleTraffic);
    this.particleMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
      PARTICLE_LIMIT,
    );
    this.particleMesh.layers.set(FX_LAYER);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.group.add(this.particleMesh);
  }

  private buildBeacons(): void {
    const edge = islandRadius(Math.PI / 2);
    const items = [
      { id: 'ui', label: 'Components', caption: '@tectra-ng/ui — 91 components', x: CELL / 2, z: -CELL / 2 },
      { id: 'charts', label: 'Charts', caption: '@tectra-ng/charts — SVG charts', x: 1.5 * CELL, z: -1.5 * CELL },
      { id: 'editor', label: 'Editors', caption: '@tectra-ng/editor — rich text & code', x: 0, z: edge + 2 },
      { id: 'themes', label: 'Themes', caption: '@tectra-ng/themes — tokens & presets', x: -1.5 * CELL, z: CELL },
      {
        id: 'lighthouse',
        label: 'Lighthouse',
        caption: 'You found the lighthouse. Nice driving.',
        x: Math.cos(-2.35) * (islandRadius(-2.35) * 0.9 - 9),
        z: Math.sin(-2.35) * (islandRadius(-2.35) * 0.9 - 9),
      },
    ];
    const geometry = new THREE.CylinderGeometry(1.3, 1.3, 50, 8, 1, true).translate(0, 25, 0);
    for (const item of items) {
      const material = new THREE.ShaderMaterial({
        uniforms: { color: { value: new THREE.Color(this.accent) }, opacity: { value: 0.8 }, time: { value: 0 } },
        vertexShader: BEAM_VERTEX_SHADER,
        fragmentShader: BEAM_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this.accentMaterials.push({ material, intensity: 1 });
      const pillar = new THREE.Mesh(geometry, material);
      pillar.position.set(item.x, G, item.z);
      pillar.layers.set(FX_LAYER);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.6, 2.1, 8).rotateX(-Math.PI / 2),
        this.accentBasic(1.4, { side: THREE.DoubleSide }),
      );
      ring.position.set(item.x, G + 0.12, item.z);
      this.group.add(pillar, ring);
      this.beacons.push({ ...item, pillar, ring, discovered: false });
    }
  }

  setAccent(hex: string): void {
    this.accent = hex;
    for (const { material, intensity } of this.accentMaterials) {
      if (material instanceof THREE.ShaderMaterial) {
        const beacon = this.beacons.find((b) => b.pillar.material === material);
        if (!beacon?.discovered) (material.uniforms['color'].value as THREE.Color).set(hex).multiplyScalar(intensity);
      } else material.color.set(hex).multiplyScalar(intensity);
    }
    for (const neon of this.neon) if (neon.accent) neon.base.set(hex).multiplyScalar(neon.intensity);
    for (const screen of this.screens) screen.draw(hex);
    if (this.chartBars) this.paintChart();
  }

  private applyXray(): void {
    const patched = new Set<THREE.Material>();
    const skip = new Set<THREE.Material>([this.groundMaterial]);
    this.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || object.layers.mask !== 1) return;
      const materials: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (patched.has(material) || skip.has(material) || material instanceof THREE.ShaderMaterial) continue;
        if (object.position.y < 0 && !(object instanceof THREE.InstancedMesh)) continue;
        patched.add(material);
        this.patchXray(material);
      }
    });
  }

  private patchXray(material: THREE.Material): void {
    material.customProgramCacheKey = () => 'land-xray';
    material.onBeforeCompile = (shader) => {
      shader.uniforms['xrayCenter'] = this.xray.center;
      shader.uniforms['xrayDirection'] = this.xray.direction;
      shader.uniforms['xrayStrength'] = this.xray.strength;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${XRAY_VERTEX_PARS}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${XRAY_VERTEX_MAIN}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${XRAY_FRAGMENT_PARS}`)
        .replace('void main() {', `void main() {\n${XRAY_FRAGMENT_MAIN}`);
    };
  }

  setXray(center: THREE.Vector3 | null, direction: THREE.Vector3): void {
    this.xray.strength.value = center ? 1 : 0;
    if (center) this.xray.center.value.copy(center);
    this.xray.direction.value.copy(direction).normalize();
  }

  setTraffic(count: number): void {
    this.visibleTraffic = count;
    this.traffic.forEach((car, index) => (car.rig.root.visible = index < count));
  }

  discover(beacon: Beacon): void {
    beacon.discovered = true;
    (beacon.pillar.material.uniforms['color'].value as THREE.Color).set('#7dff9a');
    beacon.pillar.material.uniforms['opacity'].value = 0.35;
  }

  resetBeacons(): void {
    for (const beacon of this.beacons) {
      beacon.discovered = false;
      (beacon.pillar.material.uniforms['color'].value as THREE.Color).set(this.accent);
      beacon.pillar.material.uniforms['opacity'].value = 0.8;
    }
  }

  isDrivable(x: number, z: number): boolean {
    if (x > this.pier.minX && x < this.pier.maxX && z > this.pier.minZ && z < this.pier.maxZ) return true;
    return Math.hypot(x, z) < islandRadius(Math.atan2(z, x)) * 0.9 - 1.2;
  }

  update(
    time: number,
    dt: number,
    night: number,
    neonOn: boolean,
    camera: THREE.Camera,
    palette: WaterPalette,
    player: THREE.Vector3 | null,
  ): void {
    this.facadeMaterial.emissiveIntensity = night * 1.25;
    this.lampGlowMaterial.opacity = night * 0.4;
    const quaternion = camera.quaternion;
    for (let i = 0; i < this.lamps.length; i++) {
      this.dummy.position.copy(this.lamps[i]);
      this.dummy.quaternion.copy(quaternion);
      this.dummy.updateMatrix();
      this.lampGlow.setMatrixAt(i, this.dummy.matrix);
    }
    this.dummy.quaternion.identity();
    this.lampGlow.instanceMatrix.needsUpdate = true;
    this.warningMaterial.color.setRGB(1, 0.2, 0.33).multiplyScalar(Math.sin(time * 3) > 0 ? 1.4 : 0.25);
    this.towerTop.color.setRGB(1, 0.2, 0.33).multiplyScalar(Math.sin(time * 2.3) > 0 ? 1.5 : 0.3);
    this.bulbMaterial.color.setScalar(neonOn ? 0.5 + night * 0.9 : 0.15);
    for (const neon of this.neon) {
      let k = neonOn ? 0.55 + night * 0.6 : 0.12;
      if (neon.flicker && neonOn && Math.sin(time * neon.flicker) + Math.sin(time * neon.flicker * 2.3) > 1.3) k *= 0.2;
      neon.material.color.copy(neon.base).multiplyScalar(k);
    }

    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const h = 1 + 5 * (0.5 + 0.5 * Math.sin(time * 1.3 + i * 0.9 + j * 1.4) * Math.cos(time * 0.4 + j - i * 0.5));
        this.dummy.position.set((i - 1.5) * 1.35, 0, (j - 1.5) * 1.35);
        this.dummy.scale.set(1, Math.round(h * 2) / 2, 1);
        this.dummy.updateMatrix();
        this.chartBars.setMatrixAt(i * 4 + j, this.dummy.matrix);
      }
    }
    this.dummy.scale.setScalar(1);
    this.chartBars.instanceMatrix.needsUpdate = true;
    this.chartRing.rotation.z = time * 0.6;

    this.beamPivot.rotation.y = time * 0.9;
    this.beamMaterial.uniforms['opacity'].value = 0.15 + night * 0.45;
    this.lighthouseLamp.color.setRGB(1, 0.95, 0.7).multiplyScalar(0.8 + night * 0.8);

    this.monorail.offset = (this.monorail.offset + dt * 0.022) % 1;
    this.monorail.cars.forEach((car, index) => {
      const t = (this.monorail.offset - index * 0.0105 + 1) % 1;
      const point = this.monorail.curve.getPointAt(t);
      const tangent = this.monorail.curve.getTangentAt(t);
      car.position.copy(point);
      car.rotation.set(0, Math.atan2(-tangent.z, tangent.x), 0);
    });

    const blimpAngle = time * 0.05;
    this.blimp.position.set(Math.cos(blimpAngle) * 62, 34 + Math.sin(time * 0.4) * 1.5, Math.sin(blimpAngle) * 62);
    this.blimp.rotation.set(0, -blimpAngle - Math.PI / 2, Math.sin(time * 0.3) * 0.04);

    for (const boat of this.boats) {
      boat.angle += boat.speed * dt;
      boat.mesh.position.set(
        Math.cos(boat.angle) * boat.radius,
        Math.sin(time * 1.4 + boat.radius) * 0.12,
        Math.sin(boat.angle) * boat.radius,
      );
      boat.mesh.rotation.set(Math.sin(time * 1.1 + boat.radius) * 0.06, -boat.angle - (boat.speed > 0 ? Math.PI / 2 : -Math.PI / 2), 0);
    }
    this.ship.position.y = Math.sin(time * 0.6) * 0.15;
    this.ship.rotation.z = Math.sin(time * 0.45) * 0.01;

    this.fireflies.material.opacity = night * (0.6 + 0.4 * Math.sin(time * 4));
    this.fireflies.position.y = Math.sin(time * 0.8) * 0.3;

    for (const beacon of this.beacons) {
      beacon.pillar.material.uniforms['time'].value = time;
      beacon.ring.rotation.y = time * 0.8;
    }

    this.waterMaterial.uniforms['time'].value = time;
    this.waterMaterial.uniforms['night'].value = night;
    (this.waterMaterial.uniforms['deep'].value as THREE.Color).copy(palette.deep);
    (this.waterMaterial.uniforms['shallow'].value as THREE.Color).copy(palette.shallow);
    (this.waterMaterial.uniforms['glint'].value as THREE.Color).copy(palette.glint);
    this.groundMaterial.color.set('#78c26a').lerp(new THREE.Color('#2f5a4a'), night * 0.5);

    this.updateTraffic(time, dt, night, player);
    this.updateParticles(dt);
  }

  trafficVelocity(car: TrafficCar): THREE.Vector2 {
    if (car.crashed > 0) return car.velocity.clone();
    const from = car.path[car.segment];
    const to = car.path[(car.segment + 1) % 4];
    return to
      .clone()
      .sub(from)
      .normalize()
      .multiplyScalar(car.speed * car.pace);
  }

  crash(car: TrafficCar, velocity: THREE.Vector2, strength: number): void {
    car.velocity.copy(velocity);
    if (strength < 1.5 && car.crashed <= 0) return;
    car.crashed = Math.max(car.crashed, 3 + Math.min(4, strength * 0.25));
    car.recover = 0;
    car.spin += (this.rng() < 0.5 ? -1 : 1) * Math.min(7, strength * 0.7);
  }

  spawnParticles(kind: ParticleKind, origin: THREE.Vector3, count: number, power = 1): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= PARTICLE_LIMIT) this.particles.shift();
      const spark = kind === 'spark';
      const angle = this.rng() * Math.PI * 2;
      const speed = spark ? range(this.rng, 3, 9) * power : range(this.rng, 0.3, 0.9);
      const life = spark ? range(this.rng, 0.25, 0.6) : range(this.rng, 1.2, 2.2);
      this.particles.push({
        kind,
        position: origin.clone().add(new THREE.Vector3(range(this.rng, -0.3, 0.3), spark ? 0.5 : 1, range(this.rng, -0.3, 0.3))),
        velocity: new THREE.Vector3(
          Math.cos(angle) * speed,
          spark ? range(this.rng, 2, 6) * power : range(this.rng, 1.2, 2.2),
          Math.sin(angle) * speed,
        ),
        life,
        maxLife: life,
        size: spark ? range(this.rng, 0.12, 0.22) : range(this.rng, 0.4, 0.7),
        color: new THREE.Color(pick(this.rng, spark ? SPARK_COLORS : SMOKE_COLORS)),
      });
    }
  }

  private updateTraffic(time: number, dt: number, night: number, player: THREE.Vector3 | null): void {
    this.smokeClock -= dt;
    const puff = this.smokeClock <= 0;
    if (puff) this.smokeClock = 0.12;
    const hazard = Math.sin(time * 9) > 0;
    for (let index = 0; index < this.visibleTraffic && index < this.traffic.length; index++) {
      const car = this.traffic[index];
      const root = car.rig.root;
      if (car.crashed > 0) {
        car.crashed -= dt;
        root.position.x += car.velocity.x * dt;
        root.position.z += car.velocity.y * dt;
        car.velocity.multiplyScalar(Math.exp(-2.4 * dt));
        car.heading += car.spin * dt;
        car.spin *= Math.exp(-2.8 * dt);
        root.rotation.y = car.heading;
        car.rig.body.rotation.x = Math.sin(time * 20) * Math.min(0.15, car.velocity.length() * 0.02);
        if (puff) this.spawnParticles('smoke', root.position, 1);
        const blink = hazard ? 1.6 : 0.15;
        car.rig.headLights.color.set(HAZARD_COLOR).multiplyScalar(blink);
        car.rig.brakeLights.color.set(HAZARD_COLOR).multiplyScalar(blink);
        if (car.crashed <= 0) car.recover = 1.4;
        continue;
      }
      const from = car.path[car.segment];
      const to = car.path[(car.segment + 1) % 4];
      const direction = to.clone().sub(from).normalize();
      let pace = 1;
      if (player) {
        const dx = player.x - root.position.x;
        const dz = player.z - root.position.z;
        const ahead = dx * direction.x + dz * direction.y;
        const lateral = Math.abs(dx * direction.y - dz * direction.x);
        if (ahead > 0 && ahead < 6.5 && lateral < 1.7) pace = Math.max(0, (ahead - 2.2) / 4.3);
      }
      car.pace += (pace - car.pace) * Math.min(1, dt * 6);
      const length = from.distanceTo(to);
      car.distance += car.speed * car.pace * dt;
      if (car.distance >= length) {
        car.distance -= length;
        car.segment = (car.segment + 1) % 4;
        continue;
      }
      const t = car.distance / length;
      const x = from.x + (to.x - from.x) * t;
      const z = from.y + (to.y - from.y) * t;
      const target = Math.atan2(-(to.y - from.y), to.x - from.x);
      const delta = Math.atan2(Math.sin(target - car.heading), Math.cos(target - car.heading));
      if (car.recover > 0) {
        car.recover -= dt;
        const k = 1 - Math.exp(-3.5 * dt);
        root.position.x += (x - root.position.x) * k;
        root.position.z += (z - root.position.z) * k;
        car.heading += delta * k;
      } else {
        car.heading += delta * Math.min(1, dt * 8);
        root.position.set(x, G, z);
      }
      car.rig.body.rotation.x = 0;
      root.rotation.y = car.heading;
      car.rig.headLights.color.setRGB(1, 0.95, 0.75).multiplyScalar(0.7 + night);
      car.rig.brakeLights.color.setRGB(1, 0.16, 0.3).multiplyScalar(car.pace < 0.6 ? 1.6 : 0.7);
    }
  }

  private updateParticles(dt: number): void {
    let count = 0;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (particle.kind === 'spark') {
        particle.velocity.y -= 18 * dt;
        particle.velocity.multiplyScalar(Math.exp(-1.5 * dt));
      } else {
        particle.velocity.multiplyScalar(Math.exp(-0.8 * dt));
      }
      particle.position.addScaledVector(particle.velocity, dt);
      if (particle.position.y < G + 0.05) {
        particle.position.y = G + 0.05;
        particle.velocity.y *= -0.3;
      }
      const age = 1 - particle.life / particle.maxLife;
      const size = particle.kind === 'spark' ? particle.size * (1 - age) : particle.size * (1 + age * 2.2);
      this.dummy.position.copy(particle.position);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(Math.max(0.01, size));
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(count, this.dummy.matrix);
      this.particleMesh.setColorAt(count, particle.color);
      count++;
    }
    this.dummy.scale.setScalar(1);
    this.particleMesh.count = count;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }
}
