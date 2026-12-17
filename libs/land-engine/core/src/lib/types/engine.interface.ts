export type EngineMode = 'loading' | 'intro' | 'tour' | 'drive';
export type Quality = 'low' | 'high' | 'ultra';
export type CameraView = 'chase' | 'far' | 'hood';
export type Weather = 'clear' | 'rain' | 'fog';
export type VirtualControl = 'throttle' | 'brake' | 'left' | 'right' | 'boost';

export interface Telemetry {
  fps: number;
  speed: number;
  gear: string;
  boost: boolean;
  hour: number;
  night: number;
  drawCalls: number;
  triangles: number;
  pixels: number;
  discovered: number;
  total: number;
  waypointLabel: string;
  waypointDistance: number;
  waypointBearing: number;
}

export interface PlayerPose {
  x: number;
  z: number;
  heading: number;
  driving: boolean;
}

export interface DiscoveredDistrict {
  id: string;
  label: string;
  caption: string;
}

export interface EngineEvents {
  telemetry(data: Telemetry): void;
  discovered(district: DiscoveredDistrict, count: number, total: number): void;
  qualityChanged(quality: Quality): void;
  crashed(strength: number): void;
}

export interface SoundState {
  driving: boolean;
  speed: number;
  throttle: number;
  rain: number;
  night: number;
}
