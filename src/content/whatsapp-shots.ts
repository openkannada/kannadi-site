// The pictures of the WhatsApp guide: real keyboard screens, cropped, each with a ring around the 1 thing to tap.
// The files are in src/assets/whatsapp/. Android 16 with Gboard 15.1 and iPhone with iOS 27, taken in December 2026.
// To change a picture, replace the file and set its size and ring here; the words are in whatsapp.ts.

export interface Shot {
  width: number;
  height: number;
  /** The ring, in the picture's pixels: left, top, width, height. */
  ring?: readonly [number, number, number, number];
}

export const SHOTS = {
  "android-gear": { width: 720, height: 497, ring: [420, 4, 91, 78] },
  "android-languages": { width: 720, height: 440, ring: [20, 107, 680, 120] },
  "android-add": { width: 720, height: 413, ring: [27, 312, 373, 75] },
  "android-search": { width: 720, height: 453, ring: [635, 15, 81, 81] },
  "android-search-typed": { width: 720, height: 220, ring: [107, 12, 200, 73] },
  "android-kannada": { width: 720, height: 533, ring: [24, 443, 233, 83] },
  "android-layouts": { width: 720, height: 433, ring: [24, 348, 517, 65] },
  "android-done": { width: 720, height: 123, ring: [533, 23, 163, 93] },
  "android-space": { width: 720, height: 497, ring: [253, 400, 283, 87] },
  "android-menu": { width: 720, height: 764, ring: [48, 320, 624, 128] },
  "android-menu-letters": { width: 720, height: 764, ring: [48, 468, 624, 132] },
  "android-type": { width: 720, height: 497, ring: [273, 3, 287, 75] },
  "android-letter": { width: 720, height: 577, ring: [579, 327, 64, 68] },
  "android-letters": { width: 720, height: 577, ring: [5, 85, 709, 159] },
  "android-mic": { width: 720, height: 577, ring: [640, 2, 77, 77] },
  "android-allow": { width: 720, height: 638, ring: [53, 240, 615, 116] },
  "android-speak": { width: 720, height: 83 },
  "iphone-settings": { width: 720, height: 190, ring: [540, 8, 138, 170] },
  "iphone-general": { width: 720, height: 382, ring: [30, 12, 660, 93] },
  "iphone-keyboard": { width: 720, height: 472, ring: [30, 282, 660, 93] },
  "iphone-keyboards": { width: 720, height: 573, ring: [36, 127, 648, 91] },
  "iphone-add": { width: 720, height: 490, ring: [36, 375, 648, 96] },
  "iphone-kannada": { width: 720, height: 197, ring: [36, 64, 648, 96] },
  "iphone-translit": { width: 720, height: 442, ring: [36, 149, 648, 93] },
  "iphone-tick": { width: 720, height: 442, ring: [604, 11, 96, 96] },
  "iphone-alphabetical": { width: 720, height: 442, ring: [36, 339, 648, 93] },
  "iphone-alphabetical-tick": { width: 720, height: 442, ring: [604, 11, 96, 96] },
  "iphone-globe": { width: 720, height: 573, ring: [33, 472, 84, 84] },
  "iphone-menu": { width: 720, height: 710, ring: [27, 296, 382, 90] },
  "iphone-menu-letters": { width: 720, height: 710, ring: [27, 385, 382, 90] },
  "iphone-type": { width: 720, height: 573, ring: [209, 3, 224, 81] },
  "iphone-letter": { width: 720, height: 561, ring: [288, 310, 68, 70] },
  "iphone-letters": { width: 720, height: 561, ring: [364, 18, 352, 218] },
} as const satisfies Record<string, Shot>;

export type ShotName = keyof typeof SHOTS;
