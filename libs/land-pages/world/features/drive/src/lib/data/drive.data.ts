import { DriveKeyHint } from '../types/drive.interface';

export const DRIVE_KEYS: DriveKeyHint[] = [
  { keys: ['W', 'A', 'S', 'D'], action: 'drive' },
  { keys: ['SHIFT'], action: 'boost' },
  { keys: ['SPACE'], action: 'drift' },
  { keys: ['C'], action: 'zoom' },
  { keys: ['Q', 'E'], action: 'rotate' },
  { keys: ['H'], action: 'horn' },
  { keys: ['R'], action: 'reset' },
  { keys: ['P'], action: 'photo' },
];

export const MAX_GAUGE_SPEED = 200;
