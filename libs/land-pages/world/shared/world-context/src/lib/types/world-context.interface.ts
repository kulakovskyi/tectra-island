import { TectraAccent } from '@tectra-ng/tokens';

export type StyleName = 'edge' | 'tectra' | 'paper';

export interface ChapterInfo {
  id: string;
  district: string;
}

export interface OptionItem<T> {
  label: string;
  value: T;
  icon?: string;
}

export interface AccentOption {
  label: string;
  value: TectraAccent;
  color: string;
}
