import * as THREE from 'three';
import { createRng } from '@land-engine/core';
import { FACADE_COLS, FACADE_ROWS } from '../data/facade.data';
import { PIXEL_GLYPH_HEIGHT, PIXEL_GLYPH_WIDTH, PIXEL_GLYPHS } from '../data/pixel-font.data';
import { FacadeTextures, ScreenTexture } from '../types/pixel-textures.interface';

function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const context = element.getContext('2d');
  if (!context) throw new Error('2D canvas is not available');
  context.imageSmoothingEnabled = false;
  return [element, context];
}

export function pixelTexture(element: HTMLCanvasElement, srgb = true, repeat = false): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(element);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function toonGradient(): THREE.DataTexture {
  const data = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]);
  const texture = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

export function createFacade(): FacadeTextures {
  const cell = 8;
  const width = FACADE_COLS * cell;
  const height = FACADE_ROWS * cell;
  const [mapCanvas, map] = canvas(width, height);
  const [emissiveCanvas, emissive] = canvas(width, height);
  const rng = createRng(31);
  map.fillStyle = '#ffffff';
  map.fillRect(0, 0, width, height);
  emissive.fillStyle = '#000';
  emissive.fillRect(0, 0, width, height);
  const lights = ['#ffd36b', '#ffe9a8', '#ffb347', '#7ff3ff', '#ff8fd8', '#fff4d6'];
  for (let row = 0; row < FACADE_ROWS; row++) {
    for (let col = 0; col < FACADE_COLS; col++) {
      const x = col * cell + 2;
      const y = row * cell + 1;
      map.fillStyle = '#2a3550';
      map.fillRect(x, y, 4, 5);
      map.fillStyle = '#5d7aa8';
      map.fillRect(x, y, 1, 2);
      map.fillStyle = '#c9c9c9';
      map.fillRect(x - 1, y + 5, 6, 1);
      const roll = rng();
      if (roll < 0.45) {
        emissive.fillStyle = lights[Math.floor(rng() * lights.length)];
        emissive.fillRect(x, y, 4, 5);
        if (rng() < 0.3) {
          emissive.fillStyle = '#000';
          emissive.fillRect(x, y, 4, 2);
        }
      }
    }
  }
  return { map: pixelTexture(mapCanvas, true, true), emissive: pixelTexture(emissiveCanvas, true, true) };
}

export function pixelTextWidth(text: string): number {
  return text.length * (PIXEL_GLYPH_WIDTH + 1) - 1;
}

export function drawPixelText(context: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
  context.fillStyle = color;
  text
    .toUpperCase()
    .split('')
    .forEach((letter, index) => {
      const glyph = PIXEL_GLYPHS[letter] ?? PIXEL_GLYPHS[' '];
      glyph.forEach((row, gy) => {
        for (let gx = 0; gx < PIXEL_GLYPH_WIDTH; gx++)
          if (row[gx] === '#') context.fillRect(x + index * (PIXEL_GLYPH_WIDTH + 1) + gx, y + gy, 1, 1);
      });
    });
}

export function createPixelSign(text: string, color: string, vertical = false): THREE.CanvasTexture {
  const [element, context] = vertical
    ? canvas(PIXEL_GLYPH_WIDTH + 4, text.length * (PIXEL_GLYPH_HEIGHT + 1) + 3)
    : canvas(pixelTextWidth(text) + 4, PIXEL_GLYPH_HEIGHT + 4);
  context.fillStyle = '#0b0614';
  context.fillRect(0, 0, element.width, element.height);
  context.fillStyle = color;
  context.fillRect(0, 0, element.width, 1);
  context.fillRect(0, element.height - 1, element.width, 1);
  if (vertical) {
    text.split('').forEach((letter, index) => drawPixelText(context, letter, 2, 2 + index * (PIXEL_GLYPH_HEIGHT + 1), color));
  } else {
    drawPixelText(context, text, 2, 2, color);
  }
  return pixelTexture(element);
}

export function createBanner(text: string, color: string): THREE.CanvasTexture {
  const [element, context] = canvas(pixelTextWidth(text) + 6, PIXEL_GLYPH_HEIGHT + 4);
  context.fillStyle = color;
  context.fillRect(0, 0, element.width, element.height);
  drawPixelText(context, text, 3, 2, '#0b0614');
  return pixelTexture(element);
}

export function createScreenTexture(lines: string[], accent: string): ScreenTexture {
  const width = Math.max(...lines.map((line) => pixelTextWidth(line))) + 6;
  const height = lines.length * (PIXEL_GLYPH_HEIGHT + 2) + 4;
  const [element, context] = canvas(width, height);
  const texture = pixelTexture(element);
  const draw = (color: string) => {
    context.fillStyle = '#0b0a1e';
    context.fillRect(0, 0, width, height);
    lines.forEach((line, index) => drawPixelText(context, line, 3, 2 + index * (PIXEL_GLYPH_HEIGHT + 2), index === 0 ? color : '#ffffff'));
    context.fillStyle = color;
    context.fillRect(0, height - 1, width, 1);
    texture.needsUpdate = true;
  };
  draw(accent);
  return { canvas: element, texture, draw, width, height };
}

export function createGlowSprite(): THREE.CanvasTexture {
  const size = 16;
  const [element, context] = canvas(size, size);
  const center = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - center, y - center) / (size / 2);
      const a = d < 0.25 ? 1 : d < 0.55 ? 0.5 : d < 0.85 ? 0.2 : 0;
      context.fillStyle = `rgba(255,255,255,${a})`;
      context.fillRect(x, y, 1, 1);
    }
  }
  return pixelTexture(element);
}

export function createWoodTexture(): THREE.CanvasTexture {
  const [element, context] = canvas(16, 16);
  const rng = createRng(5);
  for (let y = 0; y < 16; y++) {
    const shade = 120 + Math.floor(rng() * 40);
    context.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.7)}, ${Math.floor(shade * 0.45)})`;
    context.fillRect(0, y, 16, 1);
    if (y % 4 === 3) {
      context.fillStyle = '#4a2f1d';
      context.fillRect(0, y, 16, 1);
    }
  }
  return pixelTexture(element, true, true);
}
