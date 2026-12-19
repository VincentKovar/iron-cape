export const GENERATED_ASSETS = {
  arenaDeck: '/src/assets/images/arena_zeppelin_deck_1797700430510.jpg',
  keyArtBanner: '/src/assets/images/key_art_banner_1797700431044.jpg',
  heroPortraits: {
    stardust: '/src/assets/images/hero_stardust_1797700431494.jpg',
    fantomah: '/src/assets/images/hero_fantomah_1797700427793.jpg',
    black_terror: '/src/assets/images/hero_black_terror_1797700432327.jpg',
    miss_fury: '/src/assets/images/hero_miss_fury_1797700431657.jpg',
  },
  cardSheets: {
    skyship: '/src/assets/images/card_sheet_skyship_1797701171785.jpg',
    foundry: '/src/assets/images/card_sheet_foundry_1797701170634.jpg',
    midnight: '/src/assets/images/card_sheet_midnight_1797701171618.jpg',
    tactics: '/src/assets/images/card_sheet_tactics_1797701171878.jpg',
  },
} as const;

export type HeroClassId = keyof typeof GENERATED_ASSETS.heroPortraits;
