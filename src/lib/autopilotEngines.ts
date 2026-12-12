import type { ComputerBot } from '../types/chess';

export const BOT_RECKLESS: ComputerBot = {
  id: 'computer_reckless',
  difficulty: 'flash',
  name: 'Reckless',
  username: 'Reckless_Bot',
  rating: 2200,
  titleTag: 'BOT',
  badge: 'Hyper-Aggressive · Sacrificial',
  styleLabel: 'Furious Attacks & Wild Sacrifices',
  greeting: 'Defense is for cowards! Prepare for an all-out assault on your king.',
  tagline:
    'Furious tactical engine that hunts king attacks and piece sacrifices with high dynamic momentum.',
  avatar: '/bot_avatar_flash.jpg',
  depth: 6,
  blunderChance: 0,
  responseDelayMs: 25,
  timeBudgetMs: 180,
};

export const BOT_KOMODO_DRAGON: ComputerBot = {
  id: 'computer_komodo_dragon',
  difficulty: 'ultra',
  name: 'Komodo Dragon',
  username: 'Komodo_Dragon',
  rating: 3250,
  titleTag: 'GM',
  badge: 'Grandmaster · Positional Beast',
  styleLabel: 'Deep Positional Squeeze & Precision',
  greeting: 'Every square belongs to the dragon. Play precisely or be constricted.',
  tagline:
    'World-champion caliber engine renowned for active piece harmony, deep endgame technique, and quiet positional domination.',
  avatar: '/bot_avatar_grandmaster.jpg',
  depth: 9,
  blunderChance: 0,
  responseDelayMs: 40,
  timeBudgetMs: 950,
};

export const BOT_TORCH: ComputerBot = {
  id: 'computer_torch',
  difficulty: 'ultra',
  name: 'Torch',
  username: 'Torch_Engine',
  rating: 3400,
  titleTag: 'GM',
  badge: 'Modern NNUE Powerhouse',
  styleLabel: 'Dynamic Initiative & Relentless Pressure',
  greeting: 'Igniting the board with cutting-edge evaluation and unstoppable initiative.',
  tagline:
    'High-octane modern engine with aggressive piece play, deep tactical calculation, and king hunting.',
  avatar: '/bot_avatar_tactician.jpg',
  depth: 9,
  blunderChance: 0,
  responseDelayMs: 40,
  timeBudgetMs: 1050,
};

export const BOT_STOCKFISH: ComputerBot = {
  id: 'computer_stockfish',
  difficulty: 'ultra',
  name: 'Stockfish 19',
  username: 'Stockfish_19',
  rating: 3500,
  titleTag: 'GM',
  badge: 'The World Champion Engine',
  styleLabel: 'Absolute Tactical Perfection',
  greeting: 'Evaluating 50 million nodes. There is no escape from accurate calculation.',
  tagline:
    'Undisputed pinnacle of chess computation. Unforgiving precision, flawless tactical sight, and clinical conversion.',
  avatar: '/bot_avatar_ultra.jpg',
  depth: 14,
  blunderChance: 0,
  responseDelayMs: 50,
  timeBudgetMs: 1000,
};

export const AUTOPILOT_MINIMAX_H2_FLASH: ComputerBot = {
  id: 'computer_minimax_h2_flash',
  difficulty: 'flash',
  name: 'MiniMax H2 Flash',
  username: 'MiniMax_H2_Flash',
  rating: 2480,
  titleTag: 'IM',
  badge: 'Next-Gen Fast · H2',
  styleLabel: 'Hyper-Fast H2 Tactical Engine',
  greeting: 'H2 Flash online — twice the speed, sharper tactics. Let’s play!',
  tagline:
    'Second-generation H2 Flash engine with single-pass move generation, razoring, late-move pruning, and enhanced positional evaluation.',
  avatar: '/bot_avatar_flash.jpg',
  depth: 5,
  blunderChance: 0,
  responseDelayMs: 20,
  timeBudgetMs: 65,
};

export const AUTOPILOT_MINIMAX_H2_PRO: ComputerBot = {
  id: 'computer_minimax_h2_pro',
  difficulty: 'pro',
  name: 'MiniMax H2 Pro',
  username: 'MiniMax_H2_Pro',
  rating: 2820,
  titleTag: 'GM',
  badge: 'Next-Gen Pro · H2',
  styleLabel: 'Native 0x88 Deep PVS Grandmaster',
  greeting: 'MiniMax H2 Pro ready. Native 0x88 calculation, relentless precision — bring your best opening.',
  tagline:
    'Second-generation H2 Pro powerhouse combining native 0x88 search speed with deep Principal Variation Search, Zobrist TT, and ruthless tactical conversion.',
  avatar: '/bot_avatar_grandmaster.jpg',
  depth: 7,
  blunderChance: 0,
  responseDelayMs: 25,
  timeBudgetMs: 220,
};

export const AUTOPILOT_MINIMAX_G2_ULTRA: ComputerBot = {
  id: 'computer_minimax_g2_ultra',
  difficulty: 'ultra',
  name: 'MiniMax G2 Ultra',
  username: 'MiniMax_G2_Ultra',
  rating: 3100,
  titleTag: 'GM',
  badge: 'Flagship Ultra · G2',
  styleLabel: 'Zero-Alloc 0x88 · 64-bit TT · SEE Grandmaster',
  greeting: 'MiniMax G2 Ultra online. Zero-allocation 0x88 search, 64-bit Zobrist TT, and SEE calculation — prepare for battle.',
  tagline:
    'Apex G2 flagship powered by a zero-allocation 0x88 engine with persistent 64-bit TT, Static Exchange Evaluation, Null-Move Pruning, Aspiration Windows, and tapered GM evaluation.',
  avatar: '/bot_avatar_ultra.jpg',
  depth: 18,
  blunderChance: 0,
  responseDelayMs: 25,
  timeBudgetMs: 1100,
};

export const AUTOPILOT_MINIMAX_H3_ULTRA: ComputerBot = {
  id: 'computer_minimax_h3_ultra',
  difficulty: 'ultra',
  name: 'MiniMax H3 Ultra',
  username: 'MiniMax_H3_Ultra',
  rating: 3450,
  titleTag: 'GM',
  badge: 'C++20 WASM NNUE · H3',
  styleLabel: 'SIMD128 Neural Network · 3450 Elo Apex Engine',
  greeting: 'MiniMax H3 Ultra active. C++20 SIMD128 neural evaluation and deep alpha-beta search engaged. Play your finest game.',
  tagline:
    'Apex C++20 WebAssembly hybrid NNUE engine with 8 king buckets, SIMD128 dual accumulators, 16-feature HCE, and PVS search designed to outplay 3200+ grandmaster engines.',
  avatar: '/bot_avatar_ultra.jpg',
  depth: 24,
  blunderChance: 0,
  responseDelayMs: 25,
  timeBudgetMs: 1200,
};

export const AUTOPILOT_ENGINES: Record<string, ComputerBot> = {
  h3ultra: AUTOPILOT_MINIMAX_H3_ULTRA,
  minimaxh3ultra: AUTOPILOT_MINIMAX_H3_ULTRA,
  wasm: AUTOPILOT_MINIMAX_H3_ULTRA,
  flash: AUTOPILOT_MINIMAX_H2_FLASH,
  pro: AUTOPILOT_MINIMAX_H2_PRO,
  ultra: AUTOPILOT_MINIMAX_H3_ULTRA,
  h2flash: AUTOPILOT_MINIMAX_H2_FLASH,
  h2pro: AUTOPILOT_MINIMAX_H2_PRO,
  h2: AUTOPILOT_MINIMAX_H2_PRO,
  g2ultra: AUTOPILOT_MINIMAX_G2_ULTRA,
  g2: AUTOPILOT_MINIMAX_G2_ULTRA,
  minimaxg2: AUTOPILOT_MINIMAX_G2_ULTRA,
  reckless: BOT_RECKLESS,
  komodo: BOT_KOMODO_DRAGON,
  komododragon: BOT_KOMODO_DRAGON,
  dragon: BOT_KOMODO_DRAGON,
  torch: BOT_TORCH,
  stockfish: BOT_STOCKFISH,
  sf: BOT_STOCKFISH,
};
