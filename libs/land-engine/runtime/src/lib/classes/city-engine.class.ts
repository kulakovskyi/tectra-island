import * as THREE from 'three';
import { SoundDesk } from '@land-engine/audio';
import {
  CameraView,
  damp,
  settle,
  easeInOutCubic,
  EngineEvents,
  EngineMode,
  FX_LAYER,
  lerp,
  PlayerPose,
  Quality,
  smoothstep,
  VirtualControl,
  Weather,
} from '@land-engine/core';
import { PixelPipeline } from '@land-engine/pixel';
import { Beacon, CarRig, createCar, G, Island, MapBlock, PierArea, WaterPalette } from '@land-engine/world';
import { CAMERA_SHOTS, CHAPTER_COUNT } from '../data/shots.data';
import {
  CAMERA_DISTANCE,
  CAMERA_ELEVATION,
  CAR_SPAWN,
  DRIVE_ELEVATION,
  DRIVE_HOUR,
  INTRO_SECONDS,
  PIXEL_SIZE,
  RAIN_DROPS,
  SPEED_SCALE,
} from '../data/runtime.data';
import { RAIN_FRAGMENT_SHADER, RAIN_VERTEX_SHADER } from '../data/rain-shader.data';
import { cloneShot } from '../functions/shot.function';
import { CameraShot, DriveInput, TourTransition, VirtualInput } from '../types/shot.interface';

/** Pixel-art island renderer: owns the three.js scene, the camera tour, free roam driving, weather and sound. */
export class CityEngine {
  readonly island = new Island();
  readonly sound = new SoundDesk();
  mode: EngineMode = 'loading';

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900);
  private readonly pipeline: PixelPipeline;
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  private readonly fog = new THREE.Fog(0xff9e7a, 300, 600);
  private rain!: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly timer = new THREE.Timer();
  private frame = 0;
  private running = false;
  private quality: Quality = 'high';
  private weather: Weather = 'clear';
  private neon = true;
  private hourOverride: number | null = null;
  private tourIndex = 0;
  private tourTransition: TourTransition | null = null;
  private tourBase: CameraShot = cloneShot(CAMERA_SHOTS[0]);
  private introTime = 0;
  private readonly pointer = new THREE.Vector2();
  private readonly pointerSmooth = new THREE.Vector2();
  private readonly target = new THREE.Vector3(0, 6, 0);
  private azimuth = THREE.MathUtils.degToRad(-135);
  private zoom = 460;
  private elevation = CAMERA_ELEVATION;
  private hour = 16.4;
  private time = 0;
  private fpsFrames = 0;
  private fpsTime = 0;
  private fps = 60;
  private telemetryTimer = 0;
  private qualitySamples: number[] = [];
  private qualityClock = 0;
  private shake = 0;
  private cameraView: CameraView = 'chase';
  private driveAzimuth = Math.PI / 4;
  private rainLevel = 0;
  private fogLevel = 0;
  private flash = 0;
  private flashTimer = 5;

  private car!: CarRig;
  private marker!: THREE.Mesh;
  private readonly headlightMaterial = new THREE.MeshBasicMaterial({
    color: 0xfff1b0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  private readonly carPos = new THREE.Vector3(CAR_SPAWN.x, G, CAR_SPAWN.z);
  private readonly carVel = new THREE.Vector3();
  private carHeading = CAR_SPAWN.heading;
  private carSpeed = 0;
  private carSteer = 0;
  private carRoll = 0;
  private carSpin = 0;
  private damage = 0;
  private smokeClock = 0;
  private readonly keys = new Set<string>();
  private readonly virtual: VirtualInput = { throttle: 0, brake: 0, left: 0, right: 0, boost: 0 };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly events: EngineEvents,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.pipeline = new PixelPipeline(this.renderer);
    this.quality = window.matchMedia('(pointer: coarse)').matches ? 'low' : 'high';
    this.scene.fog = this.fog;
    this.scene.background = this.fog.color;
    this.scene.add(this.island.group, this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const shadow = this.sun.shadow.camera;
    shadow.left = -110;
    shadow.right = 110;
    shadow.top = 110;
    shadow.bottom = -110;
    shadow.near = 1;
    shadow.far = 500;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
  }

  get mapBlocks(): readonly MapBlock[] {
    return this.island.mapBlocks;
  }

  get beacons(): readonly Beacon[] {
    return this.island.beacons;
  }

  get outline(): readonly THREE.Vector2[] {
    return this.island.outline;
  }

  get pier(): PierArea {
    return this.island.pier;
  }

  async init(progress: (value: number, label: string) => void): Promise<void> {
    await document.fonts?.load('8px "Press Start 2P"');
    const steps = this.island.steps();
    for (let i = 0; i < steps.length; i++) {
      progress(i / (steps.length + 1), steps[i][0]);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      steps[i][1]();
    }
    progress(steps.length / (steps.length + 1), 'Warming up pixels');
    this.buildRain();
    this.car = createCar('#ff4f6d', this.island.gradient);
    this.car.root.scale.setScalar(0.9);
    this.car.root.visible = false;
    this.scene.add(this.car.root);
    const beam = new THREE.Mesh(
      new THREE.BufferGeometry()
        .setFromPoints([
          new THREE.Vector3(1.1, 0.05, 0.3),
          new THREE.Vector3(7, 0.05, 2.4),
          new THREE.Vector3(7, 0.05, -2.4),
          new THREE.Vector3(1.1, 0.05, -0.3),
        ])
        .setIndex([0, 1, 2, 0, 2, 3]),
      this.headlightMaterial,
    );
    beam.layers.set(FX_LAYER);
    this.car.root.add(beam);
    this.marker = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.2, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffe14f }));
    this.marker.visible = false;
    this.scene.add(this.marker);
    this.resize();
    window.addEventListener('resize', this.onResize);
    this.updateCamera(0.016);
    this.updateLighting(0.016);
    this.renderer.compile(this.scene, this.camera);
    this.pipeline.render(this.scene, this.camera);
    progress(1, 'Ready');
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('pointermove', this.onPointer);
    window.addEventListener('blur', this.onBlur);
    this.running = true;
    this.loop();
  }

  start(): void {
    this.sound.start();
    this.sound.setChapter(0);
    this.mode = 'intro';
    this.introTime = 0;
  }

  pose(): PlayerPose {
    if (this.mode === 'drive') return { x: this.carPos.x, z: this.carPos.z, heading: this.carHeading, driving: true };
    return {
      x: this.target.x,
      z: this.target.z,
      heading: Math.atan2(Math.cos(this.azimuth), -Math.sin(this.azimuth)) + Math.PI,
      driving: false,
    };
  }

  setTourProgress(value: number): void {
    const index = Math.max(0, Math.min(CHAPTER_COUNT - 1, Math.round(value)));
    if (index === this.tourIndex) return;
    const steps = Math.abs(index - this.tourIndex);
    this.tourTransition = { from: cloneShot(this.tourBase), toIndex: index, progress: 0, duration: Math.min(2.4, 1.3 + steps * 0.22) };
    this.tourIndex = index;
  }

  setHour(hour: number | null): void {
    this.hourOverride = hour;
  }

  setWeather(weather: Weather): void {
    this.weather = weather;
  }

  setTraffic(count: number): void {
    this.island.setTraffic(count);
  }

  setNeon(enabled: boolean): void {
    this.neon = enabled;
  }

  setAccent(hex: string): void {
    this.island.setAccent(hex);
  }

  setSound(enabled: boolean): void {
    this.sound.setEnabled(enabled);
  }

  setCameraView(view: CameraView): void {
    this.cameraView = view;
  }

  cycleCamera(): CameraView {
    this.cameraView = this.cameraView === 'chase' ? 'far' : this.cameraView === 'far' ? 'hood' : 'chase';
    return this.cameraView;
  }

  rotateView(direction: number): void {
    this.driveAzimuth += (direction * Math.PI) / 2;
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    this.qualitySamples = [];
    this.resize();
  }

  setVirtual(control: VirtualControl, value: number): void {
    this.virtual[control] = value;
  }

  enterDrive(): void {
    this.mode = 'drive';
    this.driveAzimuth = Math.round((this.azimuth - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4;
    this.car.root.visible = true;
    this.marker.visible = true;
    if (this.carSpeed === 0 && this.carVel.lengthSq() === 0) this.resetCar(false);
  }

  exitDrive(): void {
    this.mode = 'tour';
    this.keys.clear();
    this.car.root.visible = false;
    this.marker.visible = false;
    this.island.setXray(null, this.camera.position);
    this.carSpeed = 0;
    this.carVel.set(0, 0, 0);
    for (const key of Object.keys(this.virtual) as VirtualControl[]) this.virtual[key] = 0;
  }

  resetCar(keepPlace = true): void {
    if (!keepPlace || !this.island.isDrivable(this.carPos.x, this.carPos.z)) {
      this.carPos.set(CAR_SPAWN.x, G, CAR_SPAWN.z);
      this.carHeading = CAR_SPAWN.heading;
    }
    this.carSpeed = 0;
    this.carVel.set(0, 0, 0);
    this.carSteer = 0;
  }

  resetDiscoveries(): void {
    this.island.resetBeacons();
  }

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointermove', this.onPointer);
    window.removeEventListener('blur', this.onBlur);
    this.sound.dispose();
    this.pipeline.dispose();
    this.renderer.dispose();
  }

  private buildRain(): void {
    const positions = new Float32Array(RAIN_DROPS * 6);
    const tails = new Float32Array(RAIN_DROPS * 2);
    for (let i = 0; i < RAIN_DROPS; i++) {
      const x = Math.random() * 90;
      const y = Math.random() * 46;
      const z = Math.random() * 90;
      positions.set([x, y, z, x, y, z], i * 6);
      tails.set([0, 1], i * 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('tail', new THREE.BufferAttribute(tails, 1));
    this.rain = new THREE.LineSegments(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 }, center: { value: new THREE.Vector3() }, opacity: { value: 0 } },
        vertexShader: RAIN_VERTEX_SHADER,
        fragmentShader: RAIN_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.rain.frustumCulled = false;
    this.rain.layers.set(FX_LAYER);
    this.scene.add(this.rain);
  }

  private resize(): void {
    const size = PIXEL_SIZE[this.quality];
    const w = Math.max(64, Math.ceil(window.innerWidth / size));
    const h = Math.max(48, Math.ceil(window.innerHeight / size));
    this.canvas.style.width = `${w * size}px`;
    this.canvas.style.height = `${h * size}px`;
    this.renderer.setSize(w, h, false);
    this.pipeline.setSize(w, h);
    this.events.qualityChanged(this.quality);
  }

  private readonly onResize = (): void => this.resize();

  private readonly onPointer = (event: PointerEvent): void => {
    this.pointer.set((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
  };

  private readonly onBlur = (): void => this.keys.clear();

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.mode !== 'drive') return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, [contenteditable]')) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    this.keys.add(event.code);
    if (event.code === 'KeyH') this.sound.horn();
    if (event.code === 'KeyR') this.resetCar();
    if (event.code === 'KeyQ') this.rotateView(1);
    if (event.code === 'KeyE') this.rotateView(-1);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly loop = (): void => {
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.loop);
    this.timer.update();
    const dt = Math.min(0.05, this.timer.getDelta());
    this.time += dt;
    this.tick(dt);
  };

  private tick(dt: number): void {
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fps = this.fpsFrames / this.fpsTime;
      this.fpsFrames = 0;
      this.fpsTime = 0;
      this.watchQuality();
    }
    this.pointerSmooth.x = damp(this.pointerSmooth.x, this.pointer.x, 3, dt);
    this.pointerSmooth.y = damp(this.pointerSmooth.y, this.pointer.y, 3, dt);
    if (this.mode === 'drive') this.updateDrive(dt);
    else this.updateTour(dt);
    this.updateCamera(dt);
    const night = this.updateLighting(dt);
    this.island.update(this.time, dt, night, this.neon, this.camera, this.waterPalette(night), this.mode === 'drive' ? this.carPos : null);
    this.headlightMaterial.opacity = Math.max(night, this.rainLevel * 0.6) * 0.32;
    this.sound.update({
      driving: this.mode === 'drive',
      speed: this.carVel.length() * 3,
      throttle: this.input().throttle,
      rain: this.rainLevel,
      night,
    });
    this.renderer.info.reset();
    this.pipeline.render(this.scene, this.camera);
    this.telemetryTimer -= dt;
    if (this.telemetryTimer <= 0) {
      this.telemetryTimer = 0.1;
      this.emitTelemetry(night);
    }
  }

  private watchQuality(): void {
    if (this.mode === 'loading' || this.quality === 'low') return;
    this.qualityClock += 0.5;
    if (this.qualityClock < 3) return;
    this.qualitySamples.push(this.fps);
    if (this.qualitySamples.length > 8) this.qualitySamples.shift();
    if (this.qualitySamples.length === 8 && this.qualitySamples.reduce((a, b) => a + b, 0) / 8 < 30) {
      this.quality = this.quality === 'ultra' ? 'high' : 'low';
      this.qualitySamples = [];
      this.resize();
    }
  }

  private advanceTour(dt: number): CameraShot {
    const transition = this.tourTransition;
    if (!transition) return this.tourBase;
    transition.progress = Math.min(1, transition.progress + dt / transition.duration);
    const t = easeInOutCubic(transition.progress);
    const from = transition.from;
    const to = CAMERA_SHOTS[transition.toIndex];
    const turn = ((((to.azimuth - from.azimuth) % 360) + 540) % 360) - 180;
    this.tourBase = {
      target: from.target.clone().lerp(to.target, t),
      azimuth: from.azimuth + turn * t,
      zoom: lerp(from.zoom, to.zoom, t) + Math.sin(Math.PI * t) * (30 + transition.duration * 20),
      hour: lerp(from.hour, to.hour, t),
    };
    if (transition.progress >= 1) {
      this.tourBase = { ...cloneShot(to), azimuth: from.azimuth + turn };
      this.tourTransition = null;
    }
    return this.tourBase;
  }

  private updateTour(dt: number): void {
    this.sound.setChapter(this.tourIndex);
    const shot = cloneShot(this.advanceTour(dt));
    let azimuth = shot.azimuth;
    let zoom = shot.zoom;
    const right = new THREE.Vector3(Math.cos(THREE.MathUtils.degToRad(azimuth)), 0, -Math.sin(THREE.MathUtils.degToRad(azimuth)));
    shot.target.addScaledVector(right, this.pointerSmooth.x * zoom * 0.02);
    shot.target.y -= this.pointerSmooth.y * zoom * 0.015;
    if (this.mode === 'intro') {
      this.introTime += dt;
      const t = Math.min(1, this.introTime / INTRO_SECONDS);
      const ease = 1 - Math.pow(1 - t, 4);
      azimuth = lerp(-135, azimuth, ease);
      zoom = lerp(460, zoom, ease);
      if (t >= 1) this.mode = 'tour';
    }
    const lambda = this.mode === 'intro' || this.tourTransition ? 30 : 5;
    this.azimuth = settle(this.azimuth, THREE.MathUtils.degToRad(azimuth), lambda, dt, 0.0005);
    this.zoom = settle(this.zoom, zoom, lambda, dt, 0.02);
    this.target.x = damp(this.target.x, shot.target.x, lambda, dt);
    this.target.y = damp(this.target.y, shot.target.y, lambda, dt);
    this.target.z = damp(this.target.z, shot.target.z, lambda, dt);
    this.hour = this.hourOverride ?? shot.hour;
  }

  private updateCamera(dt: number): void {
    const aspect = this.pipeline.width / this.pipeline.height;
    const half = this.zoom / 2;
    this.camera.left = -half * aspect;
    this.camera.right = half * aspect;
    this.camera.top = half;
    this.camera.bottom = -half;
    this.camera.updateProjectionMatrix();
    this.elevation = damp(this.elevation, this.mode === 'drive' ? DRIVE_ELEVATION : CAMERA_ELEVATION, 2.5, dt);
    const offset = new THREE.Vector3(
      Math.sin(this.azimuth) * Math.cos(this.elevation),
      Math.sin(this.elevation),
      Math.cos(this.azimuth) * Math.cos(this.elevation),
    ).multiplyScalar(CAMERA_DISTANCE);
    this.shake = damp(this.shake, 0, 6, dt);
    const focus = this.target.clone().add(new THREE.Vector3((Math.random() - 0.5) * this.shake, 0, (Math.random() - 0.5) * this.shake));
    this.camera.position.copy(focus).add(offset);
    this.camera.lookAt(focus);
    this.camera.updateMatrixWorld();
    const pixel = this.zoom / this.pipeline.height;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const r = focus.dot(right);
    const u = focus.dot(up);
    focus.addScaledVector(right, Math.round(r / pixel) * pixel - r).addScaledVector(up, Math.round(u / pixel) * pixel - u);
    this.camera.position.copy(focus).add(offset);
    this.camera.updateMatrixWorld();
    if (this.mode === 'drive') {
      this.island.setXray(this.carPos.clone().setY(G + 0.6), offset);
      this.marker.position.set(this.carPos.x, G + 4.2 + Math.abs(Math.sin(this.time * 4)) * 0.8, this.carPos.z);
      this.marker.rotation.y = this.time * 2;
    }
    this.fog.near = CAMERA_DISTANCE + this.zoom * lerp(0.35, -0.1, this.fogLevel);
    this.fog.far = CAMERA_DISTANCE + this.zoom * lerp(3.4, 0.8, this.fogLevel);
  }

  private updateLighting(dt: number): number {
    const elevation = Math.sin((Math.PI * (this.hour - 6)) / 12) * 55;
    const night = smoothstep(4, -8, elevation);
    const golden = smoothstep(30, 6, elevation) * (1 - night);
    const dusk = smoothstep(4, -4, elevation) * (1 - smoothstep(-4, -10, elevation));
    this.rainLevel = damp(this.rainLevel, this.weather === 'rain' ? 1 : 0, 1.2, dt);
    this.fogLevel = damp(this.fogLevel, this.weather === 'fog' ? 1 : 0, 1.2, dt);
    const sky = new THREE.Color('#9fd3ff')
      .lerp(new THREE.Color('#ffa07a'), golden)
      .lerp(new THREE.Color('#7b5ea7'), dusk)
      .lerp(new THREE.Color('#151339'), night);
    sky.lerp(new THREE.Color('#5c6378').multiplyScalar(lerp(1, 0.35, night)), this.rainLevel * 0.75);
    sky.lerp(new THREE.Color('#c7c3d6').multiplyScalar(lerp(1, 0.3, night)), this.fogLevel * 0.8);
    this.fog.color.copy(sky);

    if (this.weather === 'rain') {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.flash = 1;
        this.flashTimer = 4 + Math.random() * 7;
        this.sound.thunder();
      }
    }
    this.flash = damp(this.flash, 0, 7, dt);

    const azimuth = THREE.MathUtils.degToRad(60 + (this.hour - 18) * 10);
    const sunUp = elevation > -2;
    const lightElevation = THREE.MathUtils.degToRad(sunUp ? Math.max(8, elevation) : 40);
    const direction = sunUp
      ? new THREE.Vector3(
          Math.sin(azimuth) * Math.cos(lightElevation),
          Math.sin(lightElevation),
          Math.cos(azimuth) * Math.cos(lightElevation),
        )
      : new THREE.Vector3(-0.5, 0.75, -0.4).normalize();
    this.sun.position.copy(this.target).addScaledVector(direction, 200);
    this.sun.target.position.copy(this.target);
    this.sun.color.copy(sunUp ? new THREE.Color('#fff1d6').lerp(new THREE.Color('#ffab6b'), golden) : new THREE.Color('#8fa2ff'));
    this.sun.intensity = (sunUp ? lerp(2.6, 2.2, golden) : 0.7) * (1 - this.rainLevel * 0.55) * (1 - this.fogLevel * 0.3);
    this.hemi.color.copy(
      new THREE.Color('#d6ecff')
        .lerp(new THREE.Color('#ffc2a1'), golden)
        .lerp(new THREE.Color('#6a5acd'), dusk)
        .lerp(new THREE.Color('#3b3f8f'), night),
    );
    this.hemi.groundColor.copy(new THREE.Color('#6b5a4a').lerp(new THREE.Color('#5a3d6b'), golden).lerp(new THREE.Color('#15112b'), night));
    this.hemi.intensity = lerp(1.3, 0.9, night) + this.flash * 3;

    const uniforms = this.pipeline.uniforms;
    (uniforms['tint'].value as THREE.Color).setRGB(1 + this.flash * 0.6, 1 + this.flash * 0.6, 1 + this.flash * 0.8);
    uniforms['levels'].value = this.quality === 'ultra' ? 32 : 22;

    const rain = this.rain.material.uniforms;
    rain['time'].value = this.time;
    (rain['center'].value as THREE.Vector3).copy(this.target);
    rain['opacity'].value = this.rainLevel * 0.55;
    this.rain.visible = this.rainLevel > 0.02;
    return night;
  }

  private waterPalette(night: number): WaterPalette {
    return {
      deep: new THREE.Color('#2b4f9a').lerp(new THREE.Color('#0c1238'), night).lerp(new THREE.Color('#3a4456'), this.rainLevel * 0.6),
      shallow: new THREE.Color('#3fd0c9').lerp(new THREE.Color('#1e5a8a'), night).lerp(new THREE.Color('#5f7a86'), this.rainLevel * 0.5),
      glint: new THREE.Color('#ffe0b0').lerp(new THREE.Color('#ff9e7a'), (1 - night) * 0.3).lerp(new THREE.Color('#a8b8ff'), night),
    };
  }

  private input(): DriveInput {
    if (this.mode !== 'drive') return { throttle: 0, brake: 0, steer: 0, boost: false, handbrake: false };
    const k = this.keys;
    const throttle = Math.max(k.has('KeyW') || k.has('ArrowUp') ? 1 : 0, this.virtual.throttle);
    const brake = Math.max(k.has('KeyS') || k.has('ArrowDown') ? 1 : 0, this.virtual.brake);
    const left = Math.max(k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0, this.virtual.left);
    const right = Math.max(k.has('KeyD') || k.has('ArrowRight') ? 1 : 0, this.virtual.right);
    return {
      throttle,
      brake,
      steer: left - right,
      boost: k.has('ShiftLeft') || k.has('ShiftRight') || this.virtual.boost > 0,
      handbrake: k.has('Space'),
    };
  }

  private updateDrive(dt: number): void {
    const input = this.input();
    if (this.keys.has('KeyC')) {
      this.keys.delete('KeyC');
      this.cycleCamera();
    }
    const forward = new THREE.Vector3(Math.cos(this.carHeading), 0, -Math.sin(this.carHeading));
    const maxSpeed = input.boost ? 27 : 17;
    if (input.throttle) this.carSpeed += (input.boost ? 16 : 10) * input.throttle * dt * Math.max(0.05, 1 - this.carSpeed / maxSpeed);
    if (input.brake) this.carSpeed -= (this.carSpeed > 0.3 ? 22 : 7) * input.brake * dt;
    if (!input.throttle && !input.brake) this.carSpeed = damp(this.carSpeed, 0, 0.6, dt);
    if (this.carSpeed > maxSpeed) this.carSpeed = damp(this.carSpeed, maxSpeed, 2, dt);
    this.carSpeed = Math.max(-6, this.carSpeed);
    if (input.handbrake) this.carSpeed = damp(this.carSpeed, 0, 1, dt);
    const steerLimit = 0.65 / (1 + Math.abs(this.carSpeed) * 0.05);
    this.carSteer = damp(this.carSteer, input.steer * steerLimit, 10, dt);
    let yaw = (this.carSpeed / 1.45) * Math.tan(this.carSteer);
    if (input.handbrake) yaw *= 1.7;
    this.carHeading += yaw * dt + this.carSpin * dt;
    this.carSpin *= Math.exp(-3 * dt);
    this.damage = Math.max(0, this.damage - dt * 0.5);
    this.smokeClock -= dt;
    if (this.damage > 0.6 && this.smokeClock <= 0) {
      this.smokeClock = 0.18 / this.damage;
      this.island.spawnParticles('smoke', this.carPos, 1);
    }
    const grip = input.handbrake ? 1.6 : 8;
    this.carVel.lerp(forward.clone().multiplyScalar(this.carSpeed), 1 - Math.exp(-grip * dt));
    const previous = this.carPos.clone();
    this.carPos.addScaledVector(this.carVel, dt);
    this.collide(previous);

    for (const beacon of this.island.beacons) {
      if (!beacon.discovered && Math.hypot(beacon.x - this.carPos.x, beacon.z - this.carPos.z) < 3) {
        this.island.discover(beacon);
        this.sound.chime();
        this.events.discovered(beacon, this.island.beacons.filter((b) => b.discovered).length, this.island.beacons.length);
      }
    }

    const speed = this.carVel.length();
    this.carRoll = damp(this.carRoll, -this.carSteer * Math.min(1, speed / 12) * 0.12, 6, dt);
    this.car.root.position.copy(this.carPos);
    this.car.root.rotation.set(0, this.carHeading, 0);
    this.car.body.rotation.set(this.carRoll, 0, input.brake && this.carSpeed > 1 ? -0.04 : input.throttle ? 0.02 : 0);
    for (const wheel of this.car.wheels) wheel.rotation.z -= (this.carSpeed * dt) / 0.25;
    for (const wheel of this.car.frontWheels) wheel.rotation.y = this.carSteer;
    this.car.brakeLights.color.setRGB(1, 0.16, 0.3).multiplyScalar(input.brake ? 1.6 : 0.8);

    const zoom = this.cameraView === 'far' ? 64 : this.cameraView === 'hood' ? 28 : 42;
    this.zoom = settle(this.zoom, zoom, 4, dt, 0.02);
    this.azimuth = settle(this.azimuth, this.driveAzimuth, 6, dt, 0.0005);
    const lead = forward.clone().multiplyScalar(Math.min(5, speed * 0.2));
    this.target.x = damp(this.target.x, this.carPos.x + lead.x, 5, dt);
    this.target.y = damp(this.target.y, G + 1, 5, dt);
    this.target.z = damp(this.target.z, this.carPos.z + lead.z, 5, dt);
    this.hour = this.hourOverride ?? DRIVE_HOUR;
  }

  private collide(previous: THREE.Vector3): void {
    const p = this.carPos;
    const radius = 0.9;
    for (const box of this.island.obstacles) {
      const cx = Math.max(box.minX, Math.min(p.x, box.maxX));
      const cz = Math.max(box.minZ, Math.min(p.z, box.maxZ));
      let dx = p.x - cx;
      let dz = p.z - cz;
      const distance = Math.hypot(dx, dz);
      if (distance >= radius) continue;
      if (distance < 1e-4) {
        p.copy(previous);
        this.bump(4);
        continue;
      }
      dx /= distance;
      dz /= distance;
      p.x += dx * (radius - distance);
      p.z += dz * (radius - distance);
      const into = this.carVel.x * dx + this.carVel.z * dz;
      if (into < 0) {
        this.carVel.x -= dx * into * 1.5;
        this.carVel.z -= dz * into * 1.5;
        if (-into > 3) this.bump(-into);
      }
    }
    for (const car of this.island.traffic) {
      if (!car.rig.root.visible) continue;
      const other = car.rig.root.position;
      const dx = p.x - other.x;
      const dz = p.z - other.z;
      const distance = Math.hypot(dx, dz);
      const reach = 1.75;
      if (distance < 0.01 || distance >= reach) continue;
      const nx = dx / distance;
      const nz = dz / distance;
      p.x += nx * (reach - distance) * 0.6;
      p.z += nz * (reach - distance) * 0.6;
      other.x -= nx * (reach - distance) * 0.4;
      other.z -= nz * (reach - distance) * 0.4;
      const otherVelocity = this.island.trafficVelocity(car);
      const closing = (this.carVel.x - otherVelocity.x) * nx + (this.carVel.z - otherVelocity.y) * nz;
      if (closing >= 0) continue;
      const strength = -closing;
      const impulse = (-(1 + 0.35) * closing) / 2;
      this.carVel.x += nx * impulse;
      this.carVel.z += nz * impulse;
      otherVelocity.x -= nx * impulse;
      otherVelocity.y -= nz * impulse;
      this.island.crash(car, otherVelocity, strength);
      this.carSpeed = this.carVel.dot(new THREE.Vector3(Math.cos(this.carHeading), 0, -Math.sin(this.carHeading)));
      if (strength > 1.5) {
        const contact = new THREE.Vector3(p.x - nx * 0.9, G, p.z - nz * 0.9);
        this.island.spawnParticles('spark', contact, Math.min(28, 6 + Math.round(strength * 2)), Math.min(1.6, 0.5 + strength / 12));
        this.carSpin += (Math.random() < 0.5 ? -1 : 1) * Math.min(4, strength * 0.25);
        this.shake = Math.min(2.2, strength / 5);
        this.damage = Math.min(4, this.damage + strength * 0.15);
        this.sound.crash(strength);
        if (strength > 3.5) this.events.crashed(strength);
      }
    }
    if (!this.island.isDrivable(p.x, p.z)) {
      p.copy(previous);
      this.carVel.multiplyScalar(-0.3);
      this.carSpeed *= -0.3;
      this.bump(3);
    }
  }

  private bump(impact: number): void {
    this.carSpeed *= 0.55;
    this.shake = Math.min(1.5, impact / 8);
    this.sound.impact(impact * 3);
  }

  private emitTelemetry(night: number): void {
    const speed = this.carVel.length() * SPEED_SCALE;
    const forward = this.carVel.dot(new THREE.Vector3(Math.cos(this.carHeading), 0, -Math.sin(this.carHeading)));
    const gear = this.mode !== 'drive' ? 'P' : speed < 2 ? 'N' : forward < 0 ? 'R' : String(Math.min(5, 1 + Math.floor(speed / 38)));
    const pose = this.pose();
    let waypoint: Beacon | null = null;
    let best = Infinity;
    for (const beacon of this.island.beacons) {
      if (beacon.discovered) continue;
      const distance = Math.hypot(beacon.x - pose.x, beacon.z - pose.z);
      if (distance < best) {
        best = distance;
        waypoint = beacon;
      }
    }
    let bearing = 0;
    if (waypoint) {
      const angle = Math.atan2(-(waypoint.z - pose.z), waypoint.x - pose.x);
      bearing = Math.atan2(Math.sin(angle - pose.heading), Math.cos(angle - pose.heading));
    }
    const info = this.renderer.info.render;
    this.events.telemetry({
      fps: this.fps,
      speed,
      gear,
      boost: this.input().boost,
      hour: this.hour,
      night,
      drawCalls: info.calls,
      triangles: info.triangles,
      pixels: this.pipeline.width * this.pipeline.height,
      discovered: this.island.beacons.filter((b) => b.discovered).length,
      total: this.island.beacons.length,
      waypointLabel: waypoint?.label ?? '',
      waypointDistance: waypoint ? best * 2 : 0,
      waypointBearing: bearing,
    });
  }
}
