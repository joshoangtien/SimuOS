/** Original CSS-gradient wallpapers (no distribution artwork). */
export interface Wallpaper {
  id: string;
  name: string;
  css: string;
  dark?: boolean;
}

export const WALLPAPERS: Wallpaper[] = [
  {
    id: 'numbat',
    name: 'Ember',
    css:
      'radial-gradient(ellipse 60% 70% at 78% 30%, #ff8a3d 0%, #f0582a 22%, transparent 60%),' +
      'radial-gradient(ellipse 70% 80% at 20% 85%, #9c1f5a 0%, transparent 65%),' +
      'radial-gradient(ellipse 55% 55% at 55% 60%, #d1382f 0%, transparent 70%),' +
      'linear-gradient(135deg, #2c0f2e 0%, #5b1440 45%, #2a0d26 100%)',
    dark: true,
  },
  {
    id: 'aubergine',
    name: 'Aubergine',
    css:
      'radial-gradient(circle at 25% 25%, #7a2a65 0%, transparent 45%),' +
      'radial-gradient(circle at 80% 75%, #e95420aa 0%, transparent 40%),' +
      'linear-gradient(160deg, #3b1236 0%, #20091c 100%)',
    dark: true,
  },
  {
    id: 'dawn',
    name: 'Dawn',
    css:
      'radial-gradient(ellipse 80% 60% at 50% 110%, #ffd1a8 0%, transparent 60%),' +
      'radial-gradient(ellipse 60% 50% at 15% 20%, #f7b2c4 0%, transparent 60%),' +
      'linear-gradient(180deg, #a9c6f0 0%, #f3c6d6 60%, #ffe3c9 100%)',
  },
  {
    id: 'fjord',
    name: 'Fjord',
    css:
      'linear-gradient(180deg, transparent 55%, #0b2a3c 55%, #0b2a3c 100%),' +
      'radial-gradient(ellipse 40% 25% at 70% 55%, #f9d48a 0%, transparent 70%),' +
      'linear-gradient(180deg, #13385a 0%, #3f6f95 40%, #9ab9c9 55%)',
    dark: true,
  },
  {
    id: 'mint-waves',
    name: 'Waves',
    css:
      'repeating-radial-gradient(circle at 0% 100%, #ffffff10 0 18px, transparent 18px 40px),' +
      'linear-gradient(135deg, #1f7a6b 0%, #2fae8c 50%, #a6e3c4 100%)',
  },
  {
    id: 'graphite',
    name: 'Graphite',
    css:
      'radial-gradient(circle at 70% 30%, #4a4a52 0%, transparent 55%),' +
      'linear-gradient(160deg, #2b2b30 0%, #121214 100%)',
    dark: true,
  },
  {
    id: 'sky',
    name: 'Sky',
    css:
      'radial-gradient(ellipse 50% 30% at 30% 30%, #ffffffcc 0%, transparent 70%),' +
      'radial-gradient(ellipse 40% 20% at 75% 45%, #ffffffaa 0%, transparent 70%),' +
      'linear-gradient(180deg, #4f94e8 0%, #9fc8f5 70%, #d9ecff 100%)',
  },
  {
    id: 'dusk',
    name: 'Dusk',
    css:
      'radial-gradient(circle at 50% 95%, #ffb35c 0%, #ff6f5c 18%, transparent 45%),' +
      'linear-gradient(180deg, #1a1446 0%, #5a2b78 50%, #c2477a 100%)',
    dark: true,
  },
];

export const SOLID_COLORS = ['#2c001e', '#3d3846', '#1a5fb4', '#26a269', '#c64600', '#813d9c', '#5e5c64', '#f6f5f4'];

export type WallpaperSetting = { type: 'preset' | 'color' | 'image'; value: string };

export function wallpaperCss(bg: WallpaperSetting | undefined, imageOf: (id: string) => string | null): string {
  if (!bg) return WALLPAPERS[0].css;
  if (bg.type === 'color') return bg.value;
  if (bg.type === 'image') {
    const src = imageOf(bg.value);
    return src ? `center / cover no-repeat url("${src}")` : WALLPAPERS[0].css;
  }
  return WALLPAPERS.find((w) => w.id === bg.value)?.css ?? WALLPAPERS[0].css;
}
