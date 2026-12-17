import { CameraView, Quality, Weather } from '@land-engine/core';
import { ACCENT_PALETTES, TectraAccent } from '@tectra-ng/tokens';
import { AccentOption, ChapterInfo, OptionItem, StyleName } from '../types/world-context.interface';

export const WORLD_CHAPTERS: ChapterInfo[] = [
  { id: 'island', district: 'Tectra Island' },
  { id: 'downtown', district: 'Downtown · Components' },
  { id: 'signal', district: 'Signal Tower · Charts' },
  { id: 'harbor', district: 'Harbor · Editors' },
  { id: 'market', district: 'Night Market · Themes' },
  { id: 'install', district: 'Lights out · Install' },
];

export const WEATHER_OPTIONS: OptionItem<Weather>[] = [
  { label: 'Clear', value: 'clear', icon: 'sun' },
  { label: 'Rain', value: 'rain', icon: 'cloud' },
  { label: 'Fog', value: 'fog', icon: 'eye' },
];

export const QUALITY_OPTIONS: OptionItem<Quality>[] = [
  { label: 'Chunky', value: 'low' },
  { label: 'Classic', value: 'high' },
  { label: 'Fine', value: 'ultra' },
];

export const STYLE_OPTIONS: OptionItem<StyleName>[] = [
  { label: 'Edge', value: 'edge' },
  { label: 'Tectra', value: 'tectra' },
  { label: 'Paper', value: 'paper' },
];

const ACCENT_NAMES: TectraAccent[] = ['cyan', 'fuchsia', 'amber', 'emerald', 'violet', 'rose', 'sky', 'lime'];

export const ACCENT_OPTIONS: AccentOption[] = ACCENT_NAMES.map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
  color: ACCENT_PALETTES[value][400],
}));

export const LOADING_TIPS = [
  'Every control on this page is a tectra component.',
  'Scroll to sail around the island. Each district is a package.',
  'Press G any time to take the wheel.',
  'In the Night Market, pick an accent: the UI and the neon repaint together.',
  'Drive through the light beams to discover every district.',
  'Press P for photo mode. C switches the camera while driving.',
];

export const DEFAULT_TRAFFIC = 22;

export const CRASH_WORDS = ['BONK!', 'CRASH!', 'WHAM!', 'OOF!', 'BAM!'];

export const CRASH_WORDS_HEAVY = ['KA-BOOM!', 'WRECKED!', 'TOTALED!', 'SMASH!'];

export const CAMERA_VIEW_LABELS: Record<CameraView, string> = { chase: 'City', far: 'Wide', hood: 'Close' };

export const SITE_TITLE = 'Tectra Island';

export const SITE_TAGLINE = 'the Angular UI kit as a pixel-art city';
