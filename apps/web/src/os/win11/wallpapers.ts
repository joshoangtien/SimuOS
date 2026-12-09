/** Original wallpapers rendered with SVG/CSS (no third-party artwork). */

const enc = (svg: string) => `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;

const bloom = (bg1: string, bg2: string, p1: string, p2: string, p3: string) =>
  enc(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 1000' preserveAspectRatio='xMidYMid slice'>
<defs>
<linearGradient id='bg' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${bg1}'/><stop offset='1' stop-color='${bg2}'/></linearGradient>
<linearGradient id='a' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${p1}'/><stop offset='1' stop-color='${p2}'/></linearGradient>
<linearGradient id='b' x1='1' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${p2}'/><stop offset='1' stop-color='${p3}'/></linearGradient>
<filter id='blur'><feGaussianBlur stdDeviation='6'/></filter>
<filter id='soft'><feGaussianBlur stdDeviation='40'/></filter>
</defs>
<rect width='1600' height='1000' fill='url(#bg)'/>
<ellipse cx='820' cy='560' rx='520' ry='300' fill='${p3}' opacity='.45' filter='url(#soft)'/>
<g transform='translate(800 540)' filter='url(#blur)' opacity='.97'>
<path d='M0 0 C -140 -220 -60 -380 40 -420 C 120 -300 120 -140 0 0Z' fill='url(#a)'/>
<path d='M0 0 C 200 -170 360 -130 420 -40 C 300 40 150 60 0 0Z' fill='url(#b)'/>
<path d='M0 0 C 170 120 210 290 160 380 C 40 330 -10 180 0 0Z' fill='url(#a)' opacity='.9'/>
<path d='M0 0 C -200 160 -380 140 -440 60 C -320 -30 -160 -40 0 0Z' fill='url(#b)' opacity='.92'/>
<path d='M0 0 C -230 -60 -330 -200 -320 -300 C -190 -270 -70 -170 0 0Z' fill='url(#a)' opacity='.85'/>
<path d='M0 0 C 90 -210 230 -300 340 -290 C 310 -170 180 -60 0 0Z' fill='url(#b)' opacity='.85'/>
</g>
</svg>`);

const waves = (c1: string, c2: string, c3: string) =>
  enc(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 1000' preserveAspectRatio='xMidYMid slice'>
<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient>
<filter id='b'><feGaussianBlur stdDeviation='3'/></filter></defs>
<rect width='1600' height='1000' fill='url(#g)'/>
<g filter='url(#b)'>
<path d='M0 620 C 300 520 520 760 820 660 S 1300 520 1600 600 V1000 H0Z' fill='${c3}' opacity='.35'/>
<path d='M0 720 C 260 640 560 860 880 760 S 1360 640 1600 720 V1000 H0Z' fill='${c3}' opacity='.5'/>
<path d='M0 830 C 320 760 600 940 920 860 S 1380 780 1600 840 V1000 H0Z' fill='${c3}' opacity='.75'/>
</g></svg>`);

const glow = (c1: string, c2: string, c3: string) =>
  `radial-gradient(60% 70% at 70% 30%, ${c1} 0%, transparent 60%), radial-gradient(60% 70% at 20% 80%, ${c2} 0%, transparent 65%), ${c3}`;

export interface Wallpaper {
  id: string;
  name: string;
  css: string;
  dark?: boolean;
}

export const WALLPAPERS: Wallpaper[] = [
  { id: 'bloom-light', name: 'Bloom', css: bloom('#cfe3f7', '#7fb2ea', '#5fb0ff', '#1d6fe0', '#0a3e9e') },
  { id: 'bloom-dark', name: 'Bloom (dark)', css: bloom('#0d1a33', '#030812', '#4aa6ff', '#1557c9', '#0a2b6e'), dark: true },
  { id: 'sunrise', name: 'Sunrise', css: bloom('#fde6d4', '#f2a98c', '#ffb36b', '#e8556d', '#8a2c6b') },
  { id: 'glow', name: 'Glow', css: glow('#7c3aed', '#0ea5e9', '#0b1023'), dark: true },
  { id: 'waves', name: 'Captured motion', css: waves('#203a5c', '#0b1628', '#4fa3e0'), dark: true },
  { id: 'meadow', name: 'Meadow', css: waves('#d7ecf9', '#a8d2ee', '#2f8f5b') },
];

export const SOLID_COLORS = ['#0063b1', '#2d7d9a', '#038387', '#486860', '#525e54', '#7e735f', '#4c4a48', '#744da9', '#881798', '#c30052', '#ca5010', '#000000'];

export const ACCENTS = ['#0067c0', '#0078d4', '#8764b8', '#b146c2', '#c30052', '#e81123', '#ca5010', '#ffb900', '#107c10', '#00b294', '#038387', '#69797e'];

export function wallpaperCss(bg: { type: string; value: string } | undefined, imageResolver: (id: string) => string | null): string {
  if (!bg) return WALLPAPERS[0].css;
  if (bg.type === 'solid') return bg.value;
  if (bg.type === 'image') {
    const src = imageResolver(bg.value);
    if (src) return `center / cover no-repeat url("${src}")`;
  }
  return (WALLPAPERS.find((w) => w.id === bg.value) ?? WALLPAPERS[0]).css;
}
