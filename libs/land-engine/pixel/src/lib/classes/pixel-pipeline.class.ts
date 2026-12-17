import * as THREE from 'three';
import { PIXEL_FRAGMENT_SHADER, PIXEL_VERTEX_SHADER } from '../data/pixel-shader.data';

export class PixelPipeline {
  readonly color: THREE.WebGLRenderTarget;
  readonly normal: THREE.WebGLRenderTarget;
  private readonly normalMaterial = new THREE.MeshNormalMaterial();
  private readonly quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly quadScene = new THREE.Scene();
  private readonly quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  width = 1;
  height = 1;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    const options = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType, generateMipmaps: false };
    this.color = new THREE.WebGLRenderTarget(1, 1, { ...options, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    this.normal = new THREE.WebGLRenderTarget(1, 1, { ...options, type: THREE.UnsignedByteType });
    this.quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: {
          tColor: { value: this.color.texture },
          tDepth: { value: this.color.depthTexture },
          tNormal: { value: this.normal.texture },
          resolution: { value: new THREE.Vector2(1, 1) },
          depthRange: { value: 1 },
          levels: { value: 24 },
          outline: { value: 0.42 },
          highlight: { value: 1.35 },
          tint: { value: new THREE.Color(1, 1, 1) },
          vignette: { value: 0.35 },
        },
        vertexShader: PIXEL_VERTEX_SHADER,
        fragmentShader: PIXEL_FRAGMENT_SHADER,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  get uniforms(): Record<string, THREE.IUniform> {
    return this.quad.material.uniforms;
  }

  setSize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.color.setSize(width, height);
    this.normal.setSize(width, height);
    (this.uniforms['resolution'].value as THREE.Vector2).set(width, height);
  }

  render(scene: THREE.Scene, camera: THREE.OrthographicCamera): void {
    this.uniforms['depthRange'].value = camera.far - camera.near;
    const background = scene.background;
    const fog = scene.fog;
    camera.layers.set(0);
    scene.overrideMaterial = this.normalMaterial;
    scene.background = null;
    scene.fog = null;
    this.renderer.setRenderTarget(this.normal);
    this.renderer.setClearColor(0x8080ff, 1);
    this.renderer.clear();
    this.renderer.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = background;
    scene.fog = fog;
    camera.layers.enableAll();
    this.renderer.setRenderTarget(this.color);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  dispose(): void {
    this.color.dispose();
    this.normal.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
    this.normalMaterial.dispose();
  }
}
