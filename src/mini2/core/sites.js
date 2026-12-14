/**
 * Sample site profiles and laboratory analysis.
 *
 * Site composition is generated deterministically from the site seed so the
 * analysis a player receives is always the same for the same rock - the
 * samples mean something and can be cross-checked between crew members.
 */

import { makeRandom } from '../geom/textures.js';

export const SITE_TYPES = Object.freeze([
  { key: 'outcrop', label: 'TITANIUM BASALT OUTCROP', hint: 'EXPOSED LAVA BASALT' },
  { key: 'rille', label: 'RILLE GRAVEL DEPOSIT', hint: 'IMPACT EJECTA GRAVEL' },
  { key: 'crater', label: 'SHADOW CRATER FLOOR', hint: 'PERMANENT SHADOW ZONE' },
  { key: 'ridge', label: 'MARE RIDGE SCREE', hint: 'SLOPE DEPOSIT' },
  { key: 'vent', label: 'PYROCLASTIC VENT', hint: 'VOLCANIC VENT DEPOSIT' },
]);

/**
 * Build a deterministic composition profile.
 * @param {string|number} seed
 * @param {string} [label]
 */
export function makeSiteProfile(seed, label) {
  const rnd = makeRandom(typeof seed === 'number' ? seed : hashString(String(seed)));
  const type = SITE_TYPES[Math.floor(rnd() * SITE_TYPES.length)];

  const tio2 = round1(5.5 + rnd() * 8.5);
  const feo = round1(8.5 + rnd() * 11);
  const sio2 = round1(39 + rnd() * 9);
  const al2o3 = round1(7.5 + rnd() * 6.5);
  const cao = round1(5.5 + rnd() * 4.5);
  const ice = type.key === 'crater' ? round1(2.4 + rnd() * 5.6) : round1(rnd() * 1.8);
  const solarWind = round1(2 + rnd() * 6);

  return {
    id: String(seed),
    label: label || type.label,
    hint: type.hint,
    type: type.key,
    composition: {
      TiO2: tio2,
      FeO: feo,
      SiO2: sio2,
      Al2O3: al2o3,
      CaO: cao,
    },
    ice,
    solarWind,
  };
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 100000;
}

/**
 * Laboratory readout for a collected profile.
 * @param {object} profile
 */
export function analyseProfile(profile) {
  const { composition = {}, ice = 0, solarWind = 0 } = profile;
  const tio2 = composition.TiO2 || 0;
  const feo = composition.FeO || 0;

  // theoretical oxygen contained in the titania (40% by mass)
  const o2PerTonne = Math.round(tio2 * 0.4 * 10);
  // ice is reported as a mass percentage of the sampled regolith
  const iceKg = Math.round(ice * 10 * 10) / 10;

  const score = tio2 * 1.7 + feo * 0.38 + ice * 5.5 + solarWind * 0.45;
  let grade = 'C';
  if (score > 29) grade = 'A';
  else if (score > 21) grade = 'B';

  let recommendation = 'ARCHIVE - LOW YIELD';
  let note = 'Mature basalt, routine mineralogy. Sample retained for stratigraphy.';
  if (grade === 'A') {
    recommendation = 'PRIORITY CORE FOR O2 BREWING';
    note =
      'Ilmenite-rich mature basalt with a favourable ilmenite/magnetite split - ' +
      'high-value feedstock for oxygen extraction and a candidate for the second reactor.';
  } else if (grade === 'B') {
    recommendation = 'SECONDARY CORE - MARCH TO BASE';
    note = 'Workable titania grade. Bulk tonnage justifies a second coring run.';
  }
  if (ice > 2.5) {
    note += ' Trace ice confirmed; ice-bearing fraction retained for volatiles work.';
    if (grade !== 'A') recommendation = 'VOLATILES PROGRAMME - ICE ASSAY';
  }

  return {
    grade,
    recommendation,
    note,
    metrics: [
      { label: 'O2 POTENTIAL', value: o2PerTonne + ' kg/t', hint: 'TITANIA FEEDSTOCK' },
      { label: 'ICE EQUIVALENT', value: iceKg + ' kg/t', hint: 'REGOLITH VOLATILES' },
      { label: 'SOLAR WIND IMPLANTED', value: solarWind + ' ppb', hint: 'MATURITY INDEX' },
      { label: 'CORE CONFIDENCE', value: (78 + Math.round(tio2 * 1.1)) + ' %', hint: 'SAMPLER REPEAT' },
    ],
    composition,
    ice,
  };
}

/**
 * Default set of sample sites placed around the base.
 * @param {number} count
 * @param {number} radius
 */
export function defaultSites(count = 4, radius = 12) {
  const out = [];
  // Angles keep sites on open ground: the 2.2..4.1 rad sector is the outpost
  // footprint (habitat, labs, berm) at z < -4, where markers would land
  // inside hardware.
  const spread = [0.45, 1.5, 5.55, 4.65, 0.95, 5.95, 2.05, 5.2];
  for (let i = 0; i < count; i += 1) {
    const a = spread[i % spread.length];
    const r = radius * (0.72 + ((i * 0.37) % 0.5));
    const profile = makeSiteProfile('SITE-' + (i + 1));
    out.push({
      id: profile.id,
      label: profile.label,
      hint: profile.hint,
      profile,
      position: [Math.sin(a) * r, 0, Math.cos(a) * r],
      discovered: false,
      sampled: false,
    });
  }
  return out;
}

export default makeSiteProfile;
