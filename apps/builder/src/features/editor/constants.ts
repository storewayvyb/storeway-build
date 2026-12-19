import type { Breakpoint, StyleKey } from '@storeway/builder-sdk';
import { fluidSpace, fluidType } from '@storeway/design-tokens';

export const DEVICES: { id: Breakpoint; label: string; width: number | '100%'; hint: string }[] = [
  { id: 'base', label: 'Desktop', width: '100%', hint: 'Applies to all screens' },
  { id: 'tablet', label: 'Tablet', width: 820, hint: 'Overrides at 1024px and below' },
  { id: 'mobile', label: 'Mobile', width: 390, hint: 'Overrides at 640px and below' },
];

export interface StyleFieldDef {
  key: StyleKey;
  label: string;
  kind?: 'text' | 'select' | 'color';
  options?: string[];
  presets?: string[];
}

export interface StyleSection {
  title: string;
  fields: StyleFieldDef[];
}

const space = Object.values(fluidSpace);
const type = Object.values(fluidType);

export const STYLE_SECTIONS: StyleSection[] = [
  {
    title: 'Layout',
    fields: [
      { key: 'display', label: 'Display', kind: 'select', options: ['block', 'flex', 'inline-flex', 'grid', 'none'] },
      { key: 'flexDirection', label: 'Direction', kind: 'select', options: ['row', 'column', 'row-reverse', 'column-reverse'] },
      { key: 'flexWrap', label: 'Wrap', kind: 'select', options: ['nowrap', 'wrap'] },
      { key: 'justifyContent', label: 'Justify', kind: 'select', options: ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'] },
      { key: 'alignItems', label: 'Align', kind: 'select', options: ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'] },
      { key: 'gap', label: 'Gap', presets: space },
      { key: 'gridTemplateColumns', label: 'Grid columns', presets: ['repeat(2, 1fr)', 'repeat(3, 1fr)', 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))'] },
    ],
  },
  {
    title: 'Size',
    fields: [
      { key: 'width', label: 'Width' },
      { key: 'maxWidth', label: 'Max width' },
      { key: 'height', label: 'Height' },
      { key: 'minHeight', label: 'Min height' },
      { key: 'aspectRatio', label: 'Aspect ratio' },
    ],
  },
  {
    title: 'Spacing',
    fields: [
      { key: 'padding', label: 'Padding', presets: space },
      { key: 'margin', label: 'Margin', presets: space },
    ],
  },
  {
    title: 'Typography',
    fields: [
      { key: 'fontSize', label: 'Size', presets: type },
      { key: 'fontWeight', label: 'Weight', kind: 'select', options: ['400', '500', '600', '700', '800'] },
      { key: 'lineHeight', label: 'Line height' },
      { key: 'letterSpacing', label: 'Letter spacing' },
      { key: 'textAlign', label: 'Align', kind: 'select', options: ['left', 'center', 'right', 'justify'] },
      { key: 'color', label: 'Color', kind: 'color' },
    ],
  },
  {
    title: 'Background',
    fields: [
      { key: 'backgroundColor', label: 'Color', kind: 'color' },
      { key: 'backgroundImage', label: 'Image (https URL)' },
      { key: 'backgroundSize', label: 'Size', kind: 'select', options: ['cover', 'contain', 'auto'] },
      { key: 'backgroundPosition', label: 'Position' },
    ],
  },
  {
    title: 'Border & effects',
    fields: [
      { key: 'border', label: 'Border' },
      { key: 'borderRadius', label: 'Radius' },
      { key: 'boxShadow', label: 'Shadow' },
      { key: 'opacity', label: 'Opacity' },
    ],
  },
  {
    title: 'Position',
    fields: [
      { key: 'position', label: 'Position', kind: 'select', options: ['static', 'relative', 'absolute', 'sticky'] },
      { key: 'top', label: 'Top' },
      { key: 'right', label: 'Right' },
      { key: 'bottom', label: 'Bottom' },
      { key: 'left', label: 'Left' },
      { key: 'zIndex', label: 'Z-index' },
    ],
  },
];
