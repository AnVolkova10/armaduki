// A team's pill (1/12): its two colours, its text dark or light, and a halo only when one colour is
// light and the other dark, so the name reads over both.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hexLuminance, teamColorStyle } from '../src/utils/teamColors.ts';

const style = (color1: string, color2: string) => teamColorStyle({ color1, color2 }) as Record<string, string>;

test('the text is dark over light colours and light over dark ones', () => {
  assert.equal(style('#ffffff', '#facc15')['--team-text-color'], '#111111');
  assert.equal(style('#111111', '#1d4ed8')['--team-text-color'], '#ffffff');
  assert.equal(hexLuminance('#fff'), 1);
  assert.equal(hexLuminance('red'), null, 'only #rgb or #rrggbb');
});

test('a halo only when one colour is light and the other dark', () => {
  assert.equal(style('#1d4ed8', '#facc15')['--team-text-halo'], 'rgba(0, 0, 0, 0.65)', 'blue and yellow: light text, dark halo');
  assert.equal(style('#ffffff', '#111111')['--team-text-halo'], 'rgba(0, 0, 0, 0.65)', 'white and black: the same');
  assert.equal(style('#facc15', '#ffffff')['--team-text-halo'], 'transparent', 'both light: dark text reads');
  assert.equal(style('#111111', '#1d4ed8')['--team-text-halo'], 'transparent', 'both dark: light text reads');
  assert.equal(style('#16a34a', '#ffffff')['--team-text-halo'], 'transparent', 'a mid green and white: dark text reads');
});

test('missing colours fall back to the dark default, and one colour paints both halves', () => {
  const none = style('', '');
  assert.deepEqual([none['--team-color-1'], none['--team-color-2'], none['--team-text-halo']], ['#3a3a3a', '#111111', 'transparent']);
  assert.equal(style('#e9252a', '')['--team-color-2'], '#e9252a');
});
