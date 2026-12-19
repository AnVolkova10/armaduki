// Invented faces for the demo (Ángela, 18/12): pixel art, 16 by 16, like an old football game.
// Every invented player gets a different mix of skin, hair, eyes, mouth, glasses, cap or headband,
// and the shirt of their team. A face is an SVG in a data URI, so it goes in `avatar` and every
// <img> of the app shows it as it shows a photo.

export const SKINS = ['#f6d7c3', '#e9b994', '#cf9a6f', '#a86e46', '#7a4a2d', '#4e2f1d'] as const;
export const HAIR_COLORS = {
  black: '#1f1b18',
  darkBrown: '#3d2a1f',
  brown: '#7a4a2b',
  blond: '#d4a65a',
  red: '#a3412a',
  dyed: '#6d5bd0',
} as const;
export const HAIRS = ['short', 'buzz', 'bob', 'long', 'ponytail', 'bun', 'curly', 'braids'] as const;
export const EYES = ['dots', 'happy', 'open', 'wink'] as const;
export const MOUTHS = ['smile', 'grin', 'flat', 'o'] as const;
export const EXTRAS = ['none', 'glasses', 'cap', 'headband'] as const;

export interface FaceTraits {
  /** An index into SKINS. */
  skin: number;
  hair: (typeof HAIRS)[number];
  hairColor: keyof typeof HAIR_COLORS;
  eyes: (typeof EYES)[number];
  mouth: (typeof MOUTHS)[number];
  extra: (typeof EXTRAS)[number];
  /** The shirt and its trim: the colours of their team. */
  shirt: readonly [string, string];
}

const INK = '#18151a';
const LIPS = '#3a1716';
const WHITE = '#ffffff';
const LENS = '#cfe3f2';
const BAND = '#f2f1ee';
const SIZE = 16;

function channels(hex: string): number[] {
  return [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
}

function toHex(values: number[]): string {
  return `#${values.map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('')}`;
}

function darken(hex: string, amount: number): string {
  return toHex(channels(hex).map((value) => value * (1 - amount)));
}

function mix(a: string, b: string, amount: number): string {
  const second = channels(b);
  return toHex(channels(a).map((value, index) => value * (1 - amount) + second[index] * amount));
}

/** The face as an SVG: one path per colour, each row's runs of the same colour as one rectangle. */
export function pixelFace(face: FaceTraits): string {
  const background = mix(face.shirt[0], '#202024', 0.72);
  const grid: string[][] = Array.from({ length: SIZE }, () => Array<string>(SIZE).fill(background));
  const put = (x: number, y: number, color: string) => {
    if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) grid[y][x] = color;
  };
  const row = (from: number, to: number, y: number, color: string) => {
    for (let x = from; x <= to; x++) put(x, y, color);
  };

  const skin = SKINS[face.skin] ?? SKINS[0];
  const shade = darken(skin, 0.15);
  const hair = HAIR_COLORS[face.hairColor];
  const hairDark = darken(hair, 0.3);
  const [jersey, trim] = face.shirt;
  const longSides = face.hair === 'bob' || face.hair === 'long';

  // The shirt, with its V and trim.
  row(3, 12, 13, jersey);
  row(2, 13, 14, jersey);
  row(2, 13, 15, jersey);
  put(7, 13, shade);
  put(8, 13, shade);
  put(6, 13, trim);
  put(9, 13, trim);
  put(7, 14, trim);
  put(8, 14, trim);

  // Hair behind the head.
  if (face.hair === 'bob') for (let y = 5; y <= 11; y++) { put(3, y, hair); put(12, y, hair); }
  if (face.hair === 'long') {
    for (let y = 5; y <= 14; y++) { put(3, y, hair); put(12, y, hair); }
    for (let y = 11; y <= 14; y++) { put(2, y, hair); put(13, y, hair); }
  }
  if (face.hair === 'ponytail') {
    put(12, 4, hair); put(13, 4, hair); put(13, 5, hair); put(14, 6, hair); put(14, 7, hair); put(13, 8, hair); put(12, 5, trim);
  }
  if (face.hair === 'bun') { row(7, 8, 1, hair); row(6, 9, 2, hair); }
  if (face.hair === 'braids') {
    for (let y = 6; y <= 12; y++) { put(3, y, y % 2 ? hair : hairDark); put(12, y, y % 2 ? hair : hairDark); }
  }

  // Neck, head and ears, with a shade down one side.
  put(7, 12, shade);
  put(8, 12, shade);
  row(5, 10, 4, skin);
  for (let y = 5; y <= 10; y++) row(4, 11, y, skin);
  row(5, 10, 11, skin);
  for (let y = 5; y <= 10; y++) put(11, y, shade);
  if (!longSides) { put(3, 7, skin); put(3, 8, skin); put(12, 7, shade); put(12, 8, shade); }

  // Eyes, glasses and mouth.
  if (face.extra === 'glasses') row(5, 10, 7, LENS);
  switch (face.eyes) {
    case 'dots': put(6, 7, INK); put(9, 7, INK); break;
    case 'happy': row(5, 6, 7, INK); row(9, 10, 7, INK); break;
    case 'open': put(5, 7, WHITE); put(6, 7, INK); put(9, 7, INK); put(10, 7, WHITE); break;
    case 'wink': put(6, 7, INK); row(9, 10, 7, INK); break;
  }
  if (face.extra === 'glasses') row(5, 10, 6, INK);
  const blush = mix(skin, '#ff7a6b', 0.35);
  switch (face.mouth) {
    case 'smile': put(6, 9, INK); row(7, 8, 10, INK); put(9, 9, INK); put(5, 9, blush); put(10, 9, blush); break;
    case 'grin': row(6, 9, 9, INK); row(7, 8, 9, WHITE); row(7, 8, 10, LIPS); break;
    case 'flat': row(7, 8, 10, INK); break;
    case 'o': row(7, 8, 9, LIPS); row(7, 8, 10, LIPS); break;
  }

  // Hair on top, or the cap.
  if (face.extra === 'cap') {
    const visor = darken(jersey, 0.3);
    row(5, 10, 2, jersey); row(4, 11, 3, jersey); row(4, 11, 4, jersey); row(9, 13, 5, visor); put(7, 2, visor);
  } else if (face.hair === 'buzz') {
    row(5, 10, 4, hair); put(4, 5, hair); put(11, 5, hair);
  } else if (face.hair === 'curly') {
    row(5, 10, 2, hair); row(4, 11, 3, hair); row(3, 12, 4, hair); put(3, 5, hair); put(12, 5, hair); row(4, 6, 5, hair); put(11, 5, hair);
    for (const [x, y] of [[5, 2], [8, 2], [4, 3], [10, 3], [6, 4], [9, 4], [3, 5]] as const) put(x, y, hairDark);
  } else if (longSides) {
    row(5, 10, 3, hair); row(4, 11, 4, hair); row(4, 7, 5, hair); put(11, 5, hair);
  } else {
    row(5, 10, 3, hair); row(4, 11, 4, hair); put(4, 5, hair); put(11, 5, hair); row(5, 6, 5, hair);
  }
  if (face.extra === 'headband') row(4, 11, 5, BAND);

  // One path per colour; the background is the first rectangle, under everything.
  const runs = new Map<string, string[]>();
  for (let y = 0; y < SIZE; y++) {
    let x = 0;
    while (x < SIZE) {
      const color = grid[y][x];
      let end = x;
      while (end + 1 < SIZE && grid[y][end + 1] === color) end++;
      if (color !== background) {
        const list = runs.get(color) ?? [];
        list.push(`M${x} ${y}h${end - x + 1}v1H${x}z`);
        runs.set(color, list);
      }
      x = end + 1;
    }
  }
  const paths = [...runs].map(([color, list]) => `<path fill="${color}" d="${list.join('')}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect width="16" height="16" fill="${background}"/>${paths}</svg>`;
}

/** The face as an image address, for `avatar`. */
export function faceDataUri(face: FaceTraits): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pixelFace(face))}`;
}
