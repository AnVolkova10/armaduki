// The two dictionaries: same shape (TypeScript checks it too), and every fallback sentence exists
// in both languages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { en } from '../src/i18n/en.ts';
import { es } from '../src/i18n/es.ts';
import { browserLang } from '../src/i18n/index.ts';
import type { FallbackCause, RuleIssue } from '../src/types/index.ts';

function shape(value: unknown, path = ''): string[] {
  if (typeof value === 'function') return [`${path}()`];
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, inner]) => shape(inner, path ? `${path}.${key}` : key));
  }
  return [path];
}

const CAUSES: FallbackCause[] = [
  { kind: 'tooManyGK', count: 3, maxPerTeam: 1 },
  { kind: 'tooManyDEF', count: 5, maxPerTeam: 2 },
  { kind: 'fewKeepers', gkCount: 0, capable: 3, neededPerTeam: 2 },
  { kind: 'wantsChain', nicknames: ['A', 'B', 'C', 'D', 'E', 'F'], teamSize: 5 },
  { kind: 'avoidInChain', from: 'A', to: 'B' },
];

const ISSUES: RuleIssue[] = [
  { kind: 'avoidTogether', link: { from: 'A', to: 'B', mutual: false } },
  { kind: 'avoidTogether', link: { from: 'A', to: 'B', mutual: true } },
  { kind: 'wantSplit', link: { from: 'A', to: 'B', mutual: true } },
  { kind: 'ownerOnStronger', nickname: 'A' },
  { kind: 'defSplit', team1: 2, team2: 0 },
  { kind: 'attSplit', team1: 3, team2: 1 },
  { kind: 'tooManyGK', team: 'T1', count: 2, max: 1 },
  { kind: 'tooManyDEF', team: 'T2', count: 3, max: 2 },
  { kind: 'fewKeepers', team: 'T2', capable: 1, needed: 2 },
];

test('English and Spanish have the same entries', () => {
  assert.deepEqual(shape(es).sort(), shape(en).sort());
});

test('every fallback cause and broken rule has its sentence in both languages', () => {
  for (const dict of [en, es]) {
    for (const cause of CAUSES) {
      const sentence = dict.result.cause(cause);
      assert.ok(sentence.length > 10 && !sentence.includes('undefined'), `${cause.kind}: ${sentence}`);
    }
    for (const issue of ISSUES) {
      const sentence = dict.result.issue(issue);
      assert.ok(sentence.length > 10 && !sentence.includes('undefined'), `${issue.kind}: ${sentence}`);
    }
  }
});

test('the sentences from the design direction', () => {
  assert.equal(es.result.cause(CAUSES[0]), 'Hay 3 GK elegidxs y el máximo es 1 por equipo.');
  assert.equal(es.result.issue(ISSUES[6]), '{T1} quedó con 2 GK (máximo 1).');
  assert.equal(es.result.issue(ISSUES[2]), 'A y B quieren jugar juntxs y quedaron separadxs.');
  assert.equal(en.result.cause(CAUSES[0]), '3 GK selected, and a team takes 1 at most.');
  assert.equal(es.page.generate, 'Armar equipos');
  assert.equal(es.gate.idle, 'Hacé el gol para entrar');
});

test('the texts the browser suites and old habits rely on stay as they were in English', () => {
  assert.equal(en.page.generate, 'Generate Teams');
  assert.equal(en.page.addPlayer, '+ Add Player');
  assert.equal(en.page.savedCopyRefresh, 'Saved copy · Refresh');
  assert.equal(en.gate.idle, 'Score to get in');
  // «Code» since 18/12, as Ángela calls it, now that the penal sits behind the demo's padlock.
  assert.equal(en.gate.saved, "Saved. That's not the code.");
  assert.equal(en.result.copy, 'Copy Teams');
});

// ---------------------------------------------------------------------------
// The analysis in words (25/11): every branch, in both languages.
// ---------------------------------------------------------------------------

test('keepers: each case of a team without a GK reads right', () => {
  assert.equal(en.result.keepersTeam('T1', 1, [], [], 2), '{T1} has its GK.');
  assert.equal(es.result.keepersTeam('T2', 2, [], [], 2), '{T2} tiene 2 GK.');
  assert.equal(es.result.keepersTeam('T1', 0, [], [], 2), '{T1} no tiene GK ni quien ataje (necesita 2).');
  assert.equal(es.result.keepersTeam('T1', 0, [], ['Flor'], 2), '{T1} no tiene GK y solo puede atajar Flor (necesita 2).');
  assert.equal(en.result.keepersTeam('T1', 0, ['Maru'], [], 2), '{T1} has no GK, and only Maru can keep goal (it needs 2).');
  assert.equal(
    es.result.keepersTeam('T1', 0, ['Maru'], ['Flor', 'Tana', 'Caro', 'Rochi'], 2),
    '{T1} no tiene GK: ataja bien Maru; si hace falta, pueden 4 más.',
  );
  assert.equal(
    en.result.keepersTeam('T2', 0, ['Maru', 'Sol'], [], 2),
    '{T2} has no GK: Maru and Sol keep goal well.',
  );
  assert.equal(es.result.keepersTeam('T2', 0, [], ['Flor', 'Tana'], 2), '{T2} no tiene GK: pueden atajar Flor y Tana, ningunx muy bien.');
  assert.equal(es.result.keepersTeam('T2', 0, [], ['A', 'B', 'C', 'D'], 2), '{T2} no tiene GK: pueden atajar 4, ningunx muy bien.');
});

test('rating, attributes and links: the even, one-sided and empty cases', () => {
  assert.equal(es.result.ratingSentence(0, 'Even', [30, 30]), 'Los dos equipos suman el mismo rating (30 a 30).');
  assert.equal(es.result.ratingSentence(1, 'T2', null), '{T2} suma 1 punto más de rating.');
  assert.equal(en.result.ratingSentence(2, 'T1', [38, 36]), '{T1} adds up to 2 more rating points (38 to 36).');
  assert.equal(es.result.attributesSentence([], ['remate'], ['pase', 'marca']), '{T2} es mejor en remate. Iguales en pase y marca.');
  assert.equal(
    en.result.attributesSentence(['passing', 'defense'], ['shooting', 'grit', 'stamina'], ['pace']),
    '{T1} is better at passing and defense; {T2} at shooting, grit and stamina. Even in pace.',
  );
  assert.equal(es.result.attributesSentence([], [], ['remate']), 'Iguales en todos los atributos.');
  assert.equal(es.result.linksSentence(0, 0, 0, 0), 'No hay wants ni avoids entre estxs diez.');
  assert.equal(en.result.linksSentence(3, 4, 0, 0), 'Wants kept: 3 of 4, playing together.');
  assert.equal(es.result.linksSentence(3, 3, 1, 1), 'Wants cumplidos: 3 de 3, juegan juntxs. Avoids cumplidos: 1 de 1, juegan separadxs.');
  assert.equal(es.result.oneWaySplit(15), 'Para emparejar, se separaron estos wants de un solo lado (15 puntos menos cada uno):');
});

test('a split want says what keeping it cost; a second option more even says what it gives up (2/12)', () => {
  assert.equal(es.result.keptTogether('60', 40, 'highlyBalanced'), 'Juntxs costaba 60 puntos (el want vale 40) y quedaba muy parejo.');
  assert.equal(es.result.keptTogetherNone, 'Juntxs, ningún armado cumplía las reglas.');
  assert.equal(
    es.result.keptTogetherTie(40, 'highlyBalanced'),
    'Juntxs costaba lo mismo que el want (40 puntos) y quedaba muy parejo: este armado ganó en el desempate.',
  );
  assert.equal(en.result.keptTogether('100', 40, 'imbalanced'), 'Together it cost 100 points (the want is worth 40), and it was uneven.');
  assert.equal(en.result.keptTogetherNone, 'Together, no split kept every rule.');
  // The owner's row: what is short, or no margin at all (her side level, or the stronger one).
  assert.equal(es.result.scoreOwnerHelp('0,6', 1, 20), 'faltan 0,6 de Power para 1, × 20');
  assert.equal(es.result.scoreOwnerNone(1, 20), 'sin margen (pide 1 de Power), × 20');
  assert.equal(en.result.scoreOwnerNone(1, 20), 'no margin (it asks for 1 of Power), × 20');
  assert.equal(es.result.secondGivesUp([es.result.givesUp.wants(1)]), 'Es más parejo, pero separa 1 want de un solo lado.');
  assert.equal(
    en.result.secondGivesUp([en.result.givesUp.wants(2), en.result.givesUp.cover(1)]),
    'It is more even, but splits 2 one-way wants and leaves 1 team without DEF or ATT cover.',
  );
});

test('who knows whom, side by side (Sprint 11): with the amounts, and without them in privacy mode', () => {
  const sides = [
    { label: 'T1' as const, groups: [{ team: 'Celestes', names: ['Sol', 'Caro', 'Flor'] }], plus: '0,6' },
    { label: 'T2' as const, groups: [{ team: 'Violetas', names: ['Lu', 'Noe'] }], plus: '0,2' },
  ];
  assert.equal(
    es.result.matesSentence(sides, '0,2'),
    'En {T1}, Sol, Caro y Flor, de Celestes (+0,6 de Power); en {T2}, Lu y Noe, de Violetas (+0,2 de Power). Cada par de compañerxs del mismo lado suma 0,2 de Power.',
  );
  assert.equal(
    es.result.matesSentence(sides.map((side) => ({ ...side, plus: null })), null),
    'En {T1}, Sol, Caro y Flor, de Celestes; en {T2}, Lu y Noe, de Violetas. Cada par de compañerxs del mismo lado suma un poco de Power.',
  );
  assert.equal(
    en.result.matesSentence([{ label: 'T1', groups: [{ team: 'Celestes', names: ['Sol', 'Caro'] }, { team: 'Violetas', names: ['Mica', 'Pau'] }], plus: '0.4' }], '0.2'),
    'On {T1}, Sol and Caro, from Celestes, and Mica and Pau, from Violetas (+0.4 Power). Each pair of teammates on the same side adds 0.2 Power.',
  );
  // In a friendly the side is named after the team: no «de Celestes» again.
  assert.equal(
    es.result.matesSentence([{ label: 'T1', groups: [{ team: null, names: ['Sol', 'Caro'] }, { team: 'Violetas', names: ['Caro', 'Pau'] }], plus: '0,4' }], '0,2'),
    'En {T1}, Sol y Caro, y Caro y Pau, de Violetas (+0,4 de Power). Cada par de compañerxs del mismo lado suma 0,2 de Power.',
  );
  assert.equal(es.result.mateTitle([{ team: 'Celestes', others: ['Caro', 'Flor'] }]), 'Juega en Celestes con Caro y Flor');
  assert.equal(en.result.mateTitle([{ team: 'Celestes', others: ['Caro'] }, { team: 'Violetas', others: ['Pau'] }]), 'Plays at Celestes with Caro, and at Violetas with Pau');
  assert.equal(es.result.mateTitle([{ team: 'Celestes', others: ['Caro'] }, { team: 'Violetas', others: ['Pau'] }]), 'Juega en Celestes con Caro, y en Violetas con Pau');
  assert.deepEqual([es.result.lead.mates, en.result.lead.mates], ['Se conocen', 'Teammates']);
});

test('the score: negative with a real minus, and what added nothing named in a sentence', () => {
  assert.equal(es.result.balanceSentence('imbalanced', -4), 'Los equipos están desparejos: uno es claramente más fuerte. Score −4: cuanto más alto, más parejo.');
  assert.equal(en.result.score(-4), 'Score −4');
  assert.equal(en.result.balanceSentence('highlyBalanced', 90), 'The teams are very even. Score 90: the higher, the more even.');
  assert.equal(es.result.scoreNoEffect(['la velocidad', 'el aire', 'la marca']), 'Esta vez no suman ni restan: la velocidad, el aire y la marca.');
  assert.equal(en.result.scoreTimes('1.5', 10), '1.5 × 10');
});

test('the sides are ROJO and NEGRO (RED and BLACK): names for labels, {T1}/{T2} in sentences', () => {
  assert.deepEqual([es.common.team('T1'), es.common.team('T2'), en.common.team('T1'), en.common.team('T2')], ['ROJO', 'NEGRO', 'RED', 'BLACK']);
  assert.equal(es.result.powerDiff('0,5', 'T2'), 'Power +0,5 para {T2}');
  assert.equal(es.result.powerSentence('0,5', 'T2', ['33,8', '34,3']), '{T2} es más fuerte: 0,5 más de Power (33,8 a 34,3). El Power es el rating de cada unx, un poco más o menos según sus atributos.');
  assert.equal(es.result.movedTo('T1'), 'Pasa a {T1}');
  assert.equal(es.result.attSentence(2, 1), '{T1} tiene 2 y {T2}, 1.');
  assert.equal(en.result.comparison, '{T1} vs {T2}');
  // No sentence names a side in words: they all leave it to the colours.
  for (const dict of [en, es]) {
    for (const issue of ISSUES) assert.doesNotMatch(dict.result.issue(issue), /\b(Rojo|Negro|Red|Black|Equipo|Team) [12]?/);
  }
});

test('Spanish names people with x, never in the feminine', () => {
  const texts: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === 'string') texts.push(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  walk(es);
  for (const cause of CAUSES) texts.push(es.result.cause(cause));
  for (const issue of ISSUES) texts.push(es.result.issue(issue));
  texts.push(es.result.linksSentence(2, 3, 1, 1), es.result.linksSentence(0, 0, 0, 0), es.page.total(9), es.page.selectExactly(9));
  texts.push(es.result.keepersTeam('T1', 0, [], ['A', 'B'], 2), es.form.wantsYou('A'), es.form.avoidsYou('A'));
  texts.push(es.result.keptTogether('52', 40, 'balanced'), es.result.keptTogetherTie(40, 'balanced'));
  texts.push(es.result.secondGivesUp([es.result.givesUp.wants(2), es.result.givesUp.cover(2)]));
  texts.push(es.result.matesSentence([{ label: 'T1', groups: [{ team: 'A', names: ['B', 'C'] }], plus: null }], null), es.result.mateTitle([{ team: 'A', others: ['B'] }]));
  // Words for things stay as they are: «todas las reglas», «las diferencias, todas juntas».
  const feminine = /\b(jugadoras?|elegidas?|arqueras?|quedaron juntas|jugar juntas|juegan juntas|separadas|ninguna muy|entre ellas|con ella|la evita|estas diez|Las 2 DEF|Las ATT|una por equipo|todas las jugadoras)\b/i;
  for (const text of texts) assert.doesNotMatch(text, feminine, text);
  assert.equal(es.page.title, 'Jugadorxs');
  assert.equal(es.page.selected, 'elegidxs');
  assert.deepEqual([es.result.wantsTogether, es.result.avoidsApart], ['Juntxs', 'Separadxs']);
});

// Since 18/12 a device that never chose a language starts in its browser's (Ángela).
test('a new device starts in its browser\'s language: Spanish if it asks for Spanish, else English', () => {
  assert.equal(browserLang(['es-AR']), 'es');
  assert.equal(browserLang(['es']), 'es');
  assert.equal(browserLang(['ES-es']), 'es');
  assert.equal(browserLang(['en-US', 'es-AR']), 'en', 'the first preference decides');
  assert.equal(browserLang(['pt-BR', 'es-419', 'en']), 'es', 'the first one it has');
  assert.equal(browserLang(['fr-FR']), 'en', 'neither: English');
  assert.equal(browserLang([]), 'en');
  assert.equal(browserLang(undefined), 'en');
});
