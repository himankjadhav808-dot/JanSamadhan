// ---------------------------------------------------------------------------
// Bitmoji-style illustrated avatar presets (DiceBear "avataaars" collection).
//
// Each preset is rendered to a self-contained SVG data URI at module load,
// so the stored user.avatarUrl works in every <img src="…"> across the app
// (navbar, sidebar, feed cards, issue details, profile) with no extra
// network calls or image assets.
//
// RESET_TO_INITIALS: passing '' as avatarUrl clears the illustrated avatar
// and every component falls back to the user's initials badge.
// ---------------------------------------------------------------------------
import { createAvatar } from '@dicebear/core';
import * as avataaars from '@dicebear/avataaars';

/** Build a stable SVG data URI from an avataaars option set. */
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
      seed: 'sunny', backgroundColor: '#fcd34d',
      top: 'ShortHairTheCaesar', hairColor: 'brown',
      eyes: 'Happy', eyebrows: 'raised', mouth: 'Smile',
      clothing: 'ShirtCrewNeck', clothesColor: '#65a30d',
      skinColor: 'light',
    },
  },
  {
    id: 'cool-blue',
    label: 'Cool Blue',
    options: {
      seed: 'coolblue', backgroundColor: '#bfdbfe',
      top: 'ShortHairDreads', hairColor: 'black',
      eyes: 'Default', eyebrows: 'default', mouth: 'Serious',
      clothing: 'BlazerAndShirt', clothesColor: '#2563eb',
      skinColor: 'brown',
    },
  },
  {
    id: 'curly-vibes',
    label: 'Curly Vibes',
    options: {
      seed: 'curly', backgroundColor: '#fbcfe8',
      top: 'BigHair', hairColor: 'auburn',
      eyes: 'Wink', eyebrows: 'raised', mouth: 'Twinkle',
      clothing: 'CollarAndSweater', clothesColor: '#db2777',
      skinColor: 'light',
    },
  },
  {
    id: 'scholar',
    label: 'Scholar',
    options: {
      seed: 'scholar', backgroundColor: '#e0f2fe',
      top: 'LongButNotTooLong', hairColor: 'blonde',
      eyes: 'Default', eyebrows: 'default',
      mouth: 'Smile', accessory: 'Round',
      clothing: 'ShirtVNeck', clothesColor: '#0891b2',
      skinColor: 'pale',
    },
  },
  {
    id: 'explorer',
    label: 'Explorer',
    options: {
      seed: 'explorer', backgroundColor: '#d1fae5',
      top: 'WinterHat02', hatColor: '#059669',
      eyes: 'Side', eyebrows: 'raised', mouth: 'Smile',
      clothing: 'Hoodie', clothesColor: '#10b981',
      skinColor: 'dark',
    },
  },
  {
    id: 'night-owl',
    label: 'Night Owl',
    options: {
      seed: 'nightowl', backgroundColor: '#c7d2fe',
      top: 'MiaWallace', hairColor: 'black',
      eyes: 'Squint', eyebrows: 'default', mouth: 'Serious',
      accessory: 'Sunglasses',
      clothing: 'BlazerAndSweater', clothesColor: '#312e81',
      skinColor: 'light',
    },
  },
  {
    id: 'spring-bloom',
    label: 'Spring Bloom',
    options: {
      seed: 'bloom', backgroundColor: '#fce7f3',
      top: 'LongCurvy', hairColor: 'red',
      eyes: 'Hearts', eyebrows: 'raised', mouth: 'Twinkle',
      clothing: 'ShirtScoopNeck', clothesColor: '#e11d48',
      skinColor: 'light',
    },
  },
  {
    id: 'captain',
    label: 'Captain',
    options: {
      seed: 'captain', backgroundColor: '#e0e7ff',
      top: 'ShortHairFrizzle', hairColor: 'brownDark',
      eyes: 'Surprised', eyebrows: 'raised', mouth: 'Grimace',
      clothing: 'Overall', clothesColor: '#4338ca',
      skinColor: 'black',
    },
  },
  {
    id: 'gentle-soul',
    label: 'Gentle Soul',
    options: {
      seed: 'gentle', backgroundColor: '#fef3c7',
      top: 'ShavedSides', hairColor: 'black',
      eyes: 'Default', eyebrows: 'default', mouth: 'Concerned',
      facialHair: 'BeardLight',
      clothing: 'ShirtCrewNeck', clothesColor: '#f59e0b',
      skinColor: 'darkBrown',
    },
  },
  {
    id: 'dreamer',
    label: 'Dreamer',
    options: {
      seed: 'dreamer', backgroundColor: '#ddd6fe',
      top: 'Frida', hairColor: 'black',
      eyes: 'EyeRoll', eyebrows: 'raised', mouth: 'Tongue',
      clothing: 'GraphicShirt', clothesColor: '#7c3aed',
      skinColor: 'yellow',
    },
  },
  {
    id: 'metro',
    label: 'Metro',
    options: {
      seed: 'metro', backgroundColor: '#cffafe',
      top: 'Dreads02', hairColor: 'black',
      eyes: 'Wink', eyebrows: 'default', mouth: 'Smile',
      accessory: 'Wayfarers',
      clothing: 'Hoodie', clothesColor: '#06b6d4',
      skinColor: 'brown',
    },
  },
  {
    id: 'baker',
    label: 'Baker',
    options: {
      seed: 'baker', backgroundColor: '#fde8e8',
      top: 'Hat', hatColor: '#dc2626',
      eyes: 'Happy', eyebrows: 'raised', mouth: 'Eating',
      clothing: 'CollarAndSweater', clothesColor: '#991b1b',
      skinColor: 'pale',
    },
  },
  {
    id: 'runner',
    label: 'Runner',
    options: {
      seed: 'runner', backgroundColor: '#d9f99d',
      top: 'ShortHairTheCaesarSidePart', hairColor: 'blonde',
      eyes: 'Side', eyebrows: 'default', mouth: 'Scream',
      clothing: 'ShirtVNeck', clothesColor: '#65a30d',
      skinColor: 'light',
    },
  },
  {
    id: 'monk',
    label: 'Zen',
    options: {
      seed: 'zen', backgroundColor: '#e2e8f0',
      top: 'NoHair', eyes: 'Squint', eyebrows: 'default',
      mouth: 'Serious', facialHair: 'BeardMajestic',
      clothing: 'ShirtCrewNeck', clothesColor: '#475569',
      skinColor: 'light',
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
