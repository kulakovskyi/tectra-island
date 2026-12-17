import { Quality } from '@land-engine/core';

export const CAMERA_ELEVATION = (30 * Math.PI) / 180;
export const DRIVE_ELEVATION = (58 * Math.PI) / 180;
export const CAMERA_DISTANCE = 320;
export const DEFAULT_QUALITY: Quality = 'ultra';
export const PIXEL_SIZE: Record<Quality, number> = { low: 4, high: 3, ultra: 2 };
export const SPEED_SCALE = 6.5;
export const INTRO_SECONDS = 4.8;
export const DRIVE_HOUR = 20.8;
export const CAR_SPAWN = { x: -6.5, z: 32, heading: Math.PI / 2 };
export const RAIN_DROPS = 2600;
