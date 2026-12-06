// ---------------------------------------------------------------------------
// Bitmoji-style illustrated avatar presets (DiceBear "avataaars" v9).
//
// v9 schema rules applied everywhere (verified against avataaars.schema):
//   • Component options are ARRAYS:   top: ['theCaesar'],  eyes: ['happy']
//   • Color options are ARRAYS of 6-digit hex WITHOUT '#':
//       skinColor: ['ffdbb4'],  hairColor: ['2c1b18']
//   • Probability options force components on/off:
//       accessoriesProbability: 100 | 0,  facialHairProbability: 100 | 0
//
// Each preset is rendered to a self-contained SVG data URI at module load,
// so the stored user.avatarUrl works in every <img src="…"> across the app.
//
// RESET_TO_INITIALS: passing '' as avatarUrl clears the illustrated avatar
// and every component falls back to the user's initials badge.
// ---------------------------------------------------------------------------
import { createAvatar } from '@dicebear/core';
import * as avataaars from '@dicebear/avataaars';

/** Build a stable SVG data URI from an avataaars v9 option set. */
export function buildAvatarDataUri(options) {
  const svg = createAvatar(avataaars, options).toString();
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// ── 14 distinct, colorful Bitmoji-style presets ───────────────────────────
export const AVATAR_PRESETS = [
  {
    id: 'sunny',
    label: 'Sunny',
    options: {
      seed: 'sunny',
      backgroundColor: ['ffd5dc'],
      top: ['shortWaved'], hairColor: ['d6b370'],
      eyebrows: ['raisedExcited'], eyes: ['happy'], mouth: ['smile'],
      clothing: ['shirtCrewNeck'], clothesColor: ['a7ffc4'],
      skinColor: ['ffdbb4'],
      accessoriesProbability: 0, facialHairProbability: 0,
    },
  },
  {
    id: 'cool-blue',
    label: 'Cool Blue',
    options: {
      seed: 'coolblue',
      backgroundColor: ['b6e3f4'],
      top: ['dreads'], hairColor: ['2c1b18'],
      eyebrows: ['default'], eyes: ['default'], mouth: ['serious'],
      clothing: ['blazerAndShirt'], clothesColor: ['25557c'],
      skinColor: ['d08b5b'],
      accessoriesProbability: 0, facialHairProbability: 0,
    },
  },
  {
    id: 'curly-vibes',
    label: 'Curly Vibes',
    options: {
      seed: 'curlyvibes',
      backgroundColor: ['ffdfbf'],
      top: ['bigHair'], hairColor: ['724133'],
      eyebrows: ['raisedExcited'], eyes: ['wink'], mouth: ['twinkle'],
      clothing: ['collarAndSweater'], clothesColor: ['ff5c5c'],
      skinColor: ['edb98a'],
      accessoriesProbability: 0, facialHairProbability: 0,
    },
  },
  {
    id: 'scholar',
    label: 'Scholar',
    options: {
      seed: 'scholar',
      backgroundColor: ['d1d4f9'],
      top: ['longButNotTooLong'], hairColor: ['d6b370'],
      eyebrows: ['default'], eyes: ['default'], mouth: ['smile'],
      accessories: ['round'], accessoriesProbability: 100,
      clothing: ['shirtVNeck'], clothesColor: ['5199e4'],
      skinColor: ['ffdbb4'],
      facialHairProbability: 0,
    },
  },
  {
    id: 'explorer',
    label: 'Explorer',
    options: {
      seed: 'explorer',
      backgroundColor: ['c0aede'],
      top: ['winterHat02'], hatColor: ['65c9ff'],
      eyebrows: ['upDown'], eyes: ['side'], mouth: ['smile'],
      clothing: ['hoodie'], clothesColor: ['262e33'],
      skinColor: ['ae5d29'],
      accessoriesProbability: 0, facialHairProbability: 0,
    },
  },
  {
    id: 'night-owl',
    label: 'Night Owl',
    options: {
      seed: 'nightowl',
      backgroundColor: ['b6e3f4'],
      top: ['miaWallace'], hairColor: ['2c1b18'],
      eyebrows: ['default'], eyes: ['squint'], mouth: ['serious'],
      accessories: ['sunglasses'], accessoriesProbability: 100,
      clothing: ['blazerAndSweater'], clothesColor: ['3c4f5c'],
      skinColor: ['ffdbb4'],
      facialHairProbability: 0,
    },
  },
  {
    id: 'spring-bloom',
    label: 'Spring Bloom',
    options: {
      seed: 'springbloom',
      backgroundColor: ['ffd5dc'],
      top: ['curvy'], hairColor: ['c93305'],
      eyebrows: ['raisedExcited'], eyes: ['hearts'], mouth: ['twinkle'],
      clothing: ['shirtScoopNeck'], clothesColor: ['ffafb9'],
      skinColor: ['ffdbb4'],
      accessoriesProbability: 0, facialHairProbability: 0,
    },
  },
  {
    id: 'captain',
    label: 'Captain',
    options: {
      seed: 'captain',
      backgroundColor: ['d1d4f9'],
      top: ['frizzle'], hairColor: ['4a312c'],
      eyebrows: ['upDown'], eyes: ['surprised'], mouth: ['grimace'],
      clothing: ['overall'], clothesColor: ['25557c'],
      skinColor: ['614335'],
      accessoriesProbability: 0, facialHairProbability: 0,
    },
  },
  {
    id: 'gentle-soul',
    label: 'Gentle Soul',
    options: {
      seed: 'gentlesoul',
      backgroundColor: ['ffdfbf'],
      top: ['shavedSides'], hairColor: ['2c1b18'],
      eyebrows: ['default'], eyes: ['default'], mouth: ['concerned'],
      facialHair: ['beardLight'], facialHairProbability: 100,
      clothing: ['shirtCrewNeck'], clothesColor: ['ffffb1'],
      skinColor: ['d08b5b'],
      accessoriesProbability: 0,
    },
  },
  {
    id: 'dreamer',
    label: 'Dreamer',
    options: {
      seed: 'dreamer',
      backgroundColor: ['c0aede'],
      top: ['frida'], hairColor: ['2c1b18'],
      eyebrows: ['raisedExcited'], eyes: ['eyeRoll'], mouth: ['tongue'],
      clothing: ['graphicShirt'], clothesColor: ['929598'],
      skinColor: ['f8d25c'],
      accessoriesProbability: 0, facialHairProbability: 0,
    },
  },
  {
    id: 'metro',
    label: 'Metro',
    options: {
      seed: 'metro',
      backgroundColor: ['b6e3f4'],
      top: ['dreads02'], hairColor: ['2c1b18'],
      eyebrows: ['default'], eyes: ['wink'], mouth: ['smile'],
      accessories: ['wayfarers'], accessoriesProbability: 100,
      clothing: ['hoodie'], clothesColor: ['65c9ff'],
      skinColor: ['ae5d29'],
      facialHairProbability: 0,
    },
  },
  {
    id: 'baker',
    label: 'Baker',
    options: {
      seed: 'baker',
      backgroundColor: ['ffd5dc'],
      top: ['hat'], hatColor: ['ff5c5c'],
      eyebrows: ['raisedExcited'], eyes: ['happy'], mouth: ['eating'],
      clothing: ['collarAndSweater'], clothesColor: ['ffafb9'],
      skinColor: ['ffdbb4'],
      accessoriesProbability: 0, facialHairProbability: 0,
    },
  },
  {
    id: 'runner',
    label: 'Runner',
    options: {
      seed: 'runner',
      backgroundColor: ['d1d4f9'],
      top: ['theCaesarAndSidePart'], hairColor: ['d6b370'],
      eyebrows: ['default'], eyes: ['side'], mouth: ['screamOpen'],
      clothing: ['shirtVNeck'], clothesColor: ['65c9ff'],
      skinColor: ['ffdbb4'],
      accessoriesProbability: 0, facialHairProbability: 0,
    },
  },
  {
    id: 'zen',
    label: 'Zen',
    options: {
      seed: 'zen',
      backgroundColor: ['c0aede'],
      top: ['sides'], hairColor: ['2c1b18'],
      eyebrows: ['default'], eyes: ['squint'], mouth: ['serious'],
      facialHair: ['beardMajestic'], facialHairProbability: 100,
      clothing: ['shirtCrewNeck'], clothesColor: ['3c4f5c'],
      skinColor: ['f8d25c'],
      accessoriesProbability: 0,
    },
  },
].map((preset) => ({
  ...preset,
  dataUri: buildAvatarDataUri(preset.options),
}));

/** Find a preset by its stored data URI (for highlighting the active tile). */
export function findPresetByDataUri(dataUri) {
  if (!dataUri) return null;
  return AVATAR_PRESETS.find((p) => p.dataUri === dataUri) || null;
}

/** Sentinel for the "Reset to Initials" option (clears avatarUrl). */
export const RESET_TO_INITIALS = '';
