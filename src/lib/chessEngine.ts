import { Chess, type Move, type PieceSymbol } from 'chess.js';
import { createChessFromInitialFen } from './chess960';
import { computeH2BestMove } from './minimaxH2Engine';
import { computeG2BestMove } from './minimaxG2Engine';
import {
  BOT_FLASH_IMAGE,
  BOT_GRANDMASTER_IMAGE,
  BOT_NOVICE_IMAGE,
  BOT_TACTICIAN_IMAGE,
  BOT_ULTRA_IMAGE,
  type ComputerBot,
  type MatchResult,
  type ResultReason,
} from '../types/chess';

export const MINIMAX_H1_FLASH: ComputerBot = {
  id: 'computer_minimax_h1_flash',
  difficulty: 'flash',
  name: 'MiniMax H1 Flash',
  username: 'MiniMax_H1_Flash',
  rating: 2050,
  titleTag: 'FM',
  badge: 'Fast Tier · H1',
  styleLabel: 'Lightning Tactical Blitz',
  greeting: 'Ready when you are — I calculate fast and strike on open diagonals!',
  tagline:
    'Fast tier-one H1 engine with transposition cache, killer-move ordering, quiescence tactics, and tapered positional play.',
  avatar: BOT_FLASH_IMAGE,
  depth: 5,
  blunderChance: 0,
  responseDelayMs: 30,
  timeBudgetMs: 85,
};

export const MINIMAX_H1_PRO: ComputerBot = {
  id: 'computer_minimax_h1_pro',
  difficulty: 'pro',
  name: 'MiniMax H1 Pro',
  username: 'MiniMax_H1_Pro',
  rating: 2350,
  titleTag: 'IM',
  badge: 'Pro Tier · H1',
  styleLabel: 'Positional & PVS Precision',
  greeting: 'Solid pawn structure and deep Principal Variation search. Show me your best plan.',
  tagline:
    'Stronger H1 Pro engine powered by Principal Variation Search, Late Move Reductions, check extensions, history heuristics, and deep endgame precision.',
  avatar: BOT_TACTICIAN_IMAGE,
  depth: 7,
  blunderChance: 0,
  responseDelayMs: 40,
  timeBudgetMs: 520,
};

export const MINIMAX_H1_ULTRA: ComputerBot = {
  id: 'computer_minimax_h1_ultra',
  difficulty: 'ultra',
  name: 'MiniMax H1 Ultra',
  username: 'MiniMax_H1_Ultra',
  rating: 2650,
  titleTag: 'GM',
  badge: 'Ultra Flagship · H1',
  styleLabel: 'Apex Calculation · Ruthless Endgame',
  greeting: 'Every square has a price. I see nine moves ahead — make yours count.',
  tagline:
    'Maximum-strength H1 flagship engineered with Aspiration Windows, Null-Move Pruning, Countermove & History Malus heuristics, SEE Quiescence, and super-grandmaster endgame mastery.',
  avatar: BOT_ULTRA_IMAGE,
  depth: 9,
  blunderChance: 0,
  responseDelayMs: 45,
  timeBudgetMs: 1100,
};

export const MINIMAX_H2_FLASH: ComputerBot = {
  id: 'computer_minimax_h2_flash',
  difficulty: 'flash',
  name: 'MiniMax H2 Flash',
  username: 'MiniMax_H2_Flash',
  rating: 2480,
  titleTag: 'IM',
  badge: 'Next-Gen Fast · H2',
  styleLabel: 'Native 0x88 Hyper-Fast Tactical Engine',
  greeting: 'H2 Flash online — native 0x88 speed, sharper tactics. Let’s play!',
  tagline:
    'Second-generation H2 Flash powered by a native 0x88 zero-allocation engine with Zobrist hashing, PVS, and tapered evaluation.',
  avatar: BOT_FLASH_IMAGE,
  depth: 5,
  blunderChance: 0,
  responseDelayMs: 20,
  timeBudgetMs: 65,
};

export const MINIMAX_H2_PRO: ComputerBot = {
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
  avatar: BOT_GRANDMASTER_IMAGE,
  depth: 7,
  blunderChance: 0,
  responseDelayMs: 25,
  timeBudgetMs: 220,
};

export const MINIMAX_G2_ULTRA: ComputerBot = {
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
  avatar: BOT_ULTRA_IMAGE,
  depth: 18,
  blunderChance: 0,
  responseDelayMs: 25,
  timeBudgetMs: 1100,
};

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
  avatar: BOT_FLASH_IMAGE,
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
  avatar: BOT_GRANDMASTER_IMAGE,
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
  avatar: BOT_TACTICIAN_IMAGE,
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
  avatar: BOT_ULTRA_IMAGE,
  depth: 10,
  blunderChance: 0,
  responseDelayMs: 45,
  timeBudgetMs: 1200,
};

export const COMPUTER_BOTS: ComputerBot[] = [
  MINIMAX_H1_FLASH,
  MINIMAX_H1_PRO,
  MINIMAX_H1_ULTRA,
  MINIMAX_H2_FLASH,
  MINIMAX_H2_PRO,
  MINIMAX_G2_ULTRA,
  BOT_RECKLESS,
  BOT_KOMODO_DRAGON,
  BOT_TORCH,
  BOT_STOCKFISH,
];

export const AUTOPILOT_ENGINES: Record<string, ComputerBot> = {
  flash: MINIMAX_H1_FLASH,
  h1flash: MINIMAX_H1_FLASH,
  pro: MINIMAX_H1_PRO,
  h1pro: MINIMAX_H1_PRO,
  ultra: MINIMAX_H1_ULTRA,
  h1ultra: MINIMAX_H1_ULTRA,
  h1: MINIMAX_H1_ULTRA,
  h2flash: MINIMAX_H2_FLASH,
  h2pro: MINIMAX_H2_PRO,
  h2: MINIMAX_H2_PRO,
  g2ultra: MINIMAX_G2_ULTRA,
  g2: MINIMAX_G2_ULTRA,
  minimaxg2: MINIMAX_G2_ULTRA,
  reckless: BOT_RECKLESS,
  komodo: BOT_KOMODO_DRAGON,
  komododragon: BOT_KOMODO_DRAGON,
  dragon: BOT_KOMODO_DRAGON,
  torch: BOT_TORCH,
  stockfish: BOT_STOCKFISH,
  sf: BOT_STOCKFISH,
};

export interface UpcomingBotModel {
  id: string;
  name: string;
  generation: 'H1' | 'H2' | 'G2';
  tier: string;
  tagline: string;
  avatar: string;
}

export const UPCOMING_H1_MODELS: UpcomingBotModel[] = [];

export const UPCOMING_H2_MODELS: UpcomingBotModel[] = [];

export function calculateEloDeltas(
  whiteRating: number,
  blackRating: number,
  result: '1-0' | '0-1' | '1/2-1/2'
): { whiteRatingDelta: number; blackRatingDelta: number } {
  const k = 32;
  const expectedWhite = 1 / (1 + Math.pow(10, (blackRating - whiteRating) / 400));
  const expectedBlack = 1 - expectedWhite;
  const scoreWhite = result === '1-0' ? 1 : result === '0-1' ? 0 : 0.5;
  const scoreBlack = 1 - scoreWhite;
  return {
    whiteRatingDelta: Math.round(k * (scoreWhite - expectedWhite)),
    blackRatingDelta: Math.round(k * (scoreBlack - expectedBlack)),
  };
}

export interface ValidatedMoveResponse {
  valid: boolean;
  error?: string;
  fen: string;
  pgn: string;
  san: string;
  from: string;
  to: string;
  turn: 'w' | 'b';
  moves: string[];
  inCheck: boolean;
  isGameOver: boolean;
  result: MatchResult;
  resultReason: ResultReason;
  whiteRatingDelta: number;
  blackRatingDelta: number;
}

export interface GameTerminationState {
  isGameOver: boolean;
  result: MatchResult;
  reason: ResultReason;
  inCheck: boolean;
}

export function evaluateGameTermination(chess: Chess): GameTerminationState {
  if (chess.isCheckmate()) {
    return {
      isGameOver: true,
      result: chess.turn() === 'w' ? '0-1' : '1-0',
      reason: 'checkmate',
      inCheck: true,
    };
  }
  if (chess.isStalemate()) {
    return {
      isGameOver: true,
      result: '1/2-1/2',
      reason: 'stalemate',
      inCheck: false,
    };
  }
  if (chess.isThreefoldRepetition()) {
    return {
      isGameOver: true,
      result: '1/2-1/2',
      reason: 'threefold_repetition',
      inCheck: chess.inCheck(),
    };
  }
  if (chess.isInsufficientMaterial()) {
    return {
      isGameOver: true,
      result: '1/2-1/2',
      reason: 'insufficient_material',
      inCheck: chess.inCheck(),
    };
  }
  if (chess.isDraw()) {
    return {
      isGameOver: true,
      result: '1/2-1/2',
      reason: 'fifty_move_rule',
      inCheck: chess.inCheck(),
    };
  }
  return {
    isGameOver: false,
    result: '',
    reason: '',
    inCheck: chess.inCheck(),
  };
}

export function validateMoveLocally(params: {
  fen: string;
  initialFen?: string;
  moves: string[];
  from: string;
  to: string;
  promotion?: string;
  whiteRating: number;
  blackRating: number;
  isRated: boolean;
}): ValidatedMoveResponse {
  const chess = createChessFromInitialFen(params.initialFen);
  if (params.moves.length > 0) {
    for (const san of params.moves) {
      chess.move(san);
    }
  } else {
    chess.load(params.fen);
  }

  const moveObj = chess.move({
    from: params.from,
    to: params.to,
    promotion: params.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
  });

  if (!moveObj) {
    return {
      valid: false,
      error: 'Illegal chess move.',
      fen: params.fen,
      pgn: chess.pgn(),
      san: '',
      from: params.from,
      to: params.to,
      turn: chess.turn(),
      moves: params.moves,
      inCheck: chess.inCheck(),
      isGameOver: false,
      result: '',
      resultReason: '',
      whiteRatingDelta: 0,
      blackRatingDelta: 0,
    };
  }

  const term = evaluateGameTermination(chess);
  let whiteRatingDelta = 0;
  let blackRatingDelta = 0;

  if (term.isGameOver && term.result && params.isRated) {
    const deltas = calculateEloDeltas(params.whiteRating, params.blackRating, term.result);
    whiteRatingDelta = deltas.whiteRatingDelta;
    blackRatingDelta = deltas.blackRatingDelta;
  }

  return {
    valid: true,
    fen: chess.fen(),
    pgn: chess.pgn(),
    san: moveObj.san,
    from: moveObj.from,
    to: moveObj.to,
    turn: chess.turn(),
    moves: chess.history(),
    inCheck: term.inCheck,
    isGameOver: term.isGameOver,
    result: term.result,
    resultReason: term.reason,
    whiteRatingDelta,
    blackRatingDelta,
  };
}

export async function validateMoveAuthoritatively(params: {
  fen: string;
  initialFen?: string;
  moves: string[];
  from: string;
  to: string;
  promotion?: string;
  whiteRating: number;
  blackRating: number;
  isRated: boolean;
}): Promise<ValidatedMoveResponse> {
  try {
    const response = await fetch('/api/chess/validate-move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (response.status === 400) {
      const errData = (await response.json()) as { error?: string };
      return {
        valid: false,
        error: errData.error || 'Illegal move.',
        fen: params.fen,
        pgn: '',
        san: '',
        from: params.from,
        to: params.to,
        turn: 'w',
        moves: params.moves,
        inCheck: false,
        isGameOver: false,
        result: '',
        resultReason: '',
        whiteRatingDelta: 0,
        blackRatingDelta: 0,
      };
    }

    if (response.ok) {
      return (await response.json()) as ValidatedMoveResponse;
    }
  } catch {
    // Fallback to local chess.js engine if previewed statically without API proxy
  }

  return validateMoveLocally(params);
}

// ============================================================================
// MINIMAX H1 ENGINE (FLASH + PRO) — PVS + LMR + TT + KILLERS + HISTORY + QUIESCENCE
// ============================================================================
const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 900,
  k: 20000,
};

const PAWN_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  55, 55, 55, 55, 55, 55, 55, 55,
  12, 12, 22, 32, 32, 22, 12, 12,
  5, 5, 12, 27, 27, 12, 5, 5,
  0, 0, 4, 22, 22, 4, 0, 0,
  5, -4, -8, 0, 0, -8, -4, 5,
  5, 10, 10, -22, -22, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 4, 4, 0, -20, -40,
  -30, 4, 12, 18, 18, 12, 4, -30,
  -30, 6, 16, 22, 22, 16, 6, -30,
  -30, 4, 16, 22, 22, 16, 4, -30,
  -30, 6, 12, 16, 16, 12, 6, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP_PST = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 2, 0, 0, 0, 0, 2, -10,
  -10, 0, 8, 12, 12, 8, 0, -10,
  -10, 6, 6, 12, 12, 6, 6, -10,
  -10, 2, 12, 12, 12, 12, 2, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 6, 0, 0, 0, 0, 6, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const ROOK_PST = [
  0, 0, 0, 2, 2, 0, 0, 0,
  8, 14, 14, 14, 14, 14, 14, 8,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 2, 8, 8, 4, 0, 0,
];

const QUEEN_PST = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 6, 6, 5, 0, -5,
  0, 0, 5, 6, 6, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const KING_MIDGAME_PST = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 22, 0, 0, 0, 0, 22, 20,
  20, 32, 12, 0, 0, 12, 32, 20,
];

const KING_ENDGAME_PST = [
  -50, -35, -25, -20, -20, -25, -35, -50,
  -30, -15, -5, 5, 5, -5, -15, -30,
  -30, -5, 20, 32, 32, 20, -5, -30,
  -30, -5, 32, 44, 44, 32, -5, -30,
  -30, -5, 32, 44, 44, 32, -5, -30,
  -30, -5, 20, 32, 32, 20, -5, -30,
  -30, -25, 0, 5, 5, 0, -25, -30,
  -50, -30, -25, -25, -25, -25, -30, -50,
];

const PASSED_PAWN_BONUS = [0, 10, 18, 30, 52, 85, 130, 0];

// Expanded classical & grandmaster opening book keyed by FEN board + side-to-move
// First candidate in each list is the sharpest GM mainline preferred by MiniMax H1 Ultra
const OPENING_BOOK: Record<string, string[]> = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['e2e4', 'd2d4', 'c2c4', 'g1f3'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['c7c5', 'e7e5', 'e7e6', 'c7c6'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': ['g8f6', 'd7d5', 'e7e6'],
  'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b': ['e7e5', 'g8f6', 'c7c5'],
  'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b': ['d7d5', 'g8f6', 'c7c5'],
  // Open Games: Ruy Lopez & Italian
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w': ['g1f3', 'f1c4', 'b1c3'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b': ['b8c6', 'g8f6'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w': ['f1b5', 'f1c4', 'd2d4'],
  'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b': ['a7a6', 'g8f6'],
  'r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w': ['b5a4', 'b5c6'],
  'r1bqkbnr/1ppp1ppp/p1n5/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R b': ['g8f6', 'f8e7'],
  'r1bqkb1r/1ppp1ppp/p1n2n2/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R w': ['e1g1', 'd2d3'],
  'r1bqkb1r/1ppp1ppp/p1n2n2/4p3/B3P3/5N2/PPPP1PPP/RNBQ1RK1 b': ['f8e7', 'b7b5'],
  'r1bqk2r/1pppbppp/p1n2n2/4p3/B3P3/5N2/PPPP1PPP/RNBQ1RK1 w': ['f1e1', 'c2c3'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b': ['f8c5', 'g8f6'],
  'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w': ['c2c3', 'd2d3', 'e1g1'],
  'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w': ['d2d3', 'b1c3', 'e1g1'],
  // Sicilian Najdorf, Sveshnikov & Classical
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w': ['g1f3', 'b1c3', 'c2c3'],
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b': ['d7d6', 'b8c6', 'e7e6'],
  'rnbqkbnr/pp2pppp/3p4/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w': ['d2d4', 'f1b5'],
  'rnbqkbnr/pp2pppp/3p4/8/3pP3/5N2/PPP2PPP/RNBQKB1R w': ['f3d4'],
  'rnbqkbnr/pp2pppp/3p4/8/3NP3/8/PPP2PPP/RNBQKB1R b': ['g8f6'],
  'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/8/PPP2PPP/RNBQKB1R w': ['b1c3'],
  'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b': ['a7a6', 'e7e5', 'b8c6'],
  'rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w': ['c1e3', 'c1g5', 'f1e2'],
  'r1bqkbnr/pp1ppppp/2n5/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w': ['d2d4', 'f1b5'],
  // Queen's Gambit, Catalan, Nimzo-Indian & King's Indian
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w': ['c2c4', 'g1f3', 'c1f4'],
  'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b': ['e7e6', 'c7c6', 'd5c4'],
  'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w': ['b1c3', 'g1f3'],
  'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR b': ['g8f6', 'f8e7'],
  'rnbqkb1r/ppp2ppp/4pn2/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR w': ['c4d5', 'c1g5', 'g1f3'],
  'rnbqkbnr/pp2pppp/2p5/3p4/2PP4/8/PP2PPPP/RNBQKBNR w': ['g1f3', 'b1c3'],
  'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w': ['c2c4', 'g1f3', 'c1f4'],
  'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b': ['e7e6', 'g7g6', 'c7c5'],
  'rnbqkb1r/pppp1ppp/4pn2/8/2PP4/8/PP2PPPP/RNBQKBNR w': ['b1c3', 'g1f3', 'g2g3'],
  'rnbqkb1r/pppp1ppp/4pn2/8/2PP4/2N5/PP2PPPP/R1BQKBNR b': ['f8b4', 'd7d5'],
  'rnbqk2r/pppp1ppp/4pn2/8/1bPP4/2N5/PP2PPPP/R1BQKBNR w': ['e2e3', 'd1c2', 'g1f3'],
  'rnbqkb1r/pppppp1p/5np1/8/2PP4/8/PP2PPPP/RNBQKBNR w': ['b1c3', 'g1f3'],
  'rnbqkb1r/pppppp1p/5np1/8/2PP4/2N5/PP2PPPP/R1BQKBNR b': ['f8g7', 'd7d5'],
  'rnbqk2r/ppppppbp/5np1/8/2PP4/2N5/PP2PPPP/R1BQKBNR w': ['e2e4', 'g1f3'],
  'rnbqk2r/ppppppbp/5np1/8/2PPP3/2N5/PP3PPP/R1BQKBNR b': ['d7d6', 'e8g8'],
  // French, Caro-Kann & Scandinavian
  'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w': ['d2d4', 'g1f3'],
  'rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w': ['b1c3', 'b1d2', 'e4e5'],
  'rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/2N5/PPP2PPP/R1BQKBNR b': ['g8f6', 'f8b4'],
  'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w': ['d2d4', 'b1c3'],
  'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w': ['b1c3', 'e4e5', 'e4d5'],
  'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/2N5/PPP2PPP/R1BQKBNR b': ['d5e4'],
  'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w': ['e4d5'],
  'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b': ['d8d5', 'g8f6'],
};

function lookupOpeningBook(chess: Chess, ultraMode = false): Move | null {
  const parts = chess.fen().split(' ');
  const key = `${parts[0]} ${parts[1]}`;
  const candidates = OPENING_BOOK[key];
  if (!candidates || candidates.length === 0) return null;

  const legal = chess.moves({ verbose: true });
  const legalMatches = candidates
    .map((uci) => legal.find((m) => `${m.from}${m.to}${m.promotion || ''}` === uci))
    .filter((m): m is Move => Boolean(m));

  if (legalMatches.length === 0) return null;
  if (ultraMode) {
    // Ultra strongly prefers top-tier theoretical mainlines (index 0 or 1)
    const topPool = legalMatches.slice(0, Math.min(2, legalMatches.length));
    return Math.random() < 0.75 ? topPool[0] : topPool[topPool.length - 1];
  }
  return legalMatches[Math.floor(Math.random() * legalMatches.length)];
}

function getPstValue(
  type: PieceSymbol,
  color: 'w' | 'b',
  row: number,
  col: number,
  endgameWeight: number
): number {
  const idx = color === 'w' ? row * 8 + col : (7 - row) * 8 + col;
  switch (type) {
    case 'p':
      return PAWN_PST[idx];
    case 'n':
      return KNIGHT_PST[idx];
    case 'b':
      return BISHOP_PST[idx];
    case 'r':
      return ROOK_PST[idx];
    case 'q':
      return QUEEN_PST[idx];
    case 'k':
      return Math.round(
        KING_MIDGAME_PST[idx] * (1 - endgameWeight) + KING_ENDGAME_PST[idx] * endgameWeight
      );
  }
}

/**
 * Rich, O(64) tapered positional evaluation from White's perspective (in centipawns).
 * - `proMode`: knight outposts, connected rooks, king-safety tropism, endgame mop-up.
 * - `ultraMode`: adds center/space control, fianchetto bishops, rooks behind passed pawns,
 *   protected passed pawns, king escort in endgames, development tempo, and open-file king danger.
 */
function evaluateBoard(chess: Chess, proMode = false, ultraMode = false, h2Mode = false): number {
  const board = chess.board();
  let nonPawnMaterial = 0;
  let whiteMaterial = 0;
  let blackMaterial = 0;
  let whiteBishops = 0;
  let blackBishops = 0;
  let whiteQueens = 0;
  let blackQueens = 0;

  const whitePawnsByFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const blackPawnsByFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const whitePawnMinRow = [8, 8, 8, 8, 8, 8, 8, 8];
  const blackPawnMaxRow = [-1, -1, -1, -1, -1, -1, -1, -1];
  const whiteRookPositions: [number, number][] = [];
  const blackRookPositions: [number, number][] = [];
  const whitePassedPawns: [number, number][] = [];
  const blackPassedPawns: [number, number][] = [];

  let whiteKingRow = 7;
  let whiteKingCol = 4;
  let blackKingRow = 0;
  let blackKingCol = 4;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      if (piece.type === 'p') {
        if (piece.color === 'w') {
          whiteMaterial += 100;
          whitePawnsByFile[c]++;
          if (r < whitePawnMinRow[c]) whitePawnMinRow[c] = r;
        } else {
          blackMaterial += 100;
          blackPawnsByFile[c]++;
          if (r > blackPawnMaxRow[c]) blackPawnMaxRow[c] = r;
        }
      } else if (piece.type === 'k') {
        if (piece.color === 'w') {
          whiteKingRow = r;
          whiteKingCol = c;
        } else {
          blackKingRow = r;
          blackKingCol = c;
        }
      } else {
        const pv = PIECE_VALUES[piece.type];
        nonPawnMaterial += pv;
        if (piece.color === 'w') {
          whiteMaterial += pv;
          if (piece.type === 'b') whiteBishops++;
          else if (piece.type === 'r') whiteRookPositions.push([r, c]);
          else if (piece.type === 'q') whiteQueens++;
        } else {
          blackMaterial += pv;
          if (piece.type === 'b') blackBishops++;
          else if (piece.type === 'r') blackRookPositions.push([r, c]);
          else if (piece.type === 'q') blackQueens++;
        }
      }
    }
  }

  const maxPhaseMaterial = 6200;
  const endgameWeight = Math.max(0, Math.min(1, 1 - nonPawnMaterial / maxPhaseMaterial));

  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      let val = PIECE_VALUES[piece.type] + getPstValue(piece.type, piece.color, r, c, endgameWeight);

      if (piece.type === 'p') {
        if (piece.color === 'w') {
          const supportedLeft =
            r < 6 && c > 0 && board[r + 1][c - 1]?.type === 'p' && board[r + 1][c - 1]?.color === 'w';
          const supportedRight =
            r < 6 && c < 7 && board[r + 1][c + 1]?.type === 'p' && board[r + 1][c + 1]?.color === 'w';

          let blocked = false;
          for (let f = Math.max(0, c - 1); f <= Math.min(7, c + 1); f++) {
            if (blackPawnsByFile[f] > 0 && blackPawnMaxRow[f] > -1) {
              for (let rr = 0; rr < r; rr++) {
                const sq = board[rr][f];
                if (sq && sq.type === 'p' && sq.color === 'b') {
                  blocked = true;
                  break;
                }
              }
            }
            if (blocked) break;
          }
          if (!blocked) {
            const rankFromStart = 7 - r;
            val += Math.round(PASSED_PAWN_BONUS[rankFromStart] * (0.65 + 0.65 * endgameWeight));
            if (ultraMode) {
              whitePassedPawns.push([r, c]);
              if (supportedLeft || supportedRight) val += 12 + rankFromStart * 4;
            }
          }
          if (proMode && (supportedLeft || supportedRight)) {
            val += 10;
          }
          if (ultraMode && (r === 3 || r === 4) && (c === 3 || c === 4)) {
            val += 12; // Classical central duo control
          }
        } else {
          const supportedLeft =
            r > 1 && c > 0 && board[r - 1][c - 1]?.type === 'p' && board[r - 1][c - 1]?.color === 'b';
          const supportedRight =
            r > 1 && c < 7 && board[r - 1][c + 1]?.type === 'p' && board[r - 1][c + 1]?.color === 'b';

          let blocked = false;
          for (let f = Math.max(0, c - 1); f <= Math.min(7, c + 1); f++) {
            if (whitePawnsByFile[f] > 0) {
              for (let rr = r + 1; rr < 8; rr++) {
                const sq = board[rr][f];
                if (sq && sq.type === 'p' && sq.color === 'w') {
                  blocked = true;
                  break;
                }
              }
            }
            if (blocked) break;
          }
          if (!blocked) {
            const rankFromStart = r;
            val += Math.round(PASSED_PAWN_BONUS[rankFromStart] * (0.65 + 0.65 * endgameWeight));
            if (ultraMode) {
              blackPassedPawns.push([r, c]);
              if (supportedLeft || supportedRight) val += 12 + rankFromStart * 4;
            }
          }
          if (proMode && (supportedLeft || supportedRight)) {
            val += 10;
          }
          if (ultraMode && (r === 3 || r === 4) && (c === 3 || c === 4)) {
            val += 12;
          }
        }
      } else if (piece.type === 'r') {
        const ownPawns = piece.color === 'w' ? whitePawnsByFile[c] : blackPawnsByFile[c];
        const oppPawns = piece.color === 'w' ? blackPawnsByFile[c] : whitePawnsByFile[c];
        if (ownPawns === 0 && oppPawns === 0) val += ultraMode ? 32 : proMode ? 28 : 22;
        else if (ownPawns === 0) val += ultraMode ? 18 : proMode ? 15 : 12;

        if ((piece.color === 'w' && r === 1) || (piece.color === 'b' && r === 6)) {
          val += ultraMode ? 34 : proMode ? 30 : 24;
        }
      } else if (proMode && piece.type === 'n') {
        // Outpost bonus: knight on 4th-6th rank supported by friendly pawn (& unassailable in Ultra)
        if (piece.color === 'w' && r >= 2 && r <= 4 && c >= 2 && c <= 5) {
          const leftP = c > 0 && board[r + 1][c - 1]?.type === 'p' && board[r + 1][c - 1]?.color === 'w';
          const rightP = c < 7 && board[r + 1][c + 1]?.type === 'p' && board[r + 1][c + 1]?.color === 'w';
          if (leftP || rightP) {
            val += 22;
            if (ultraMode) {
              const enemyCanChase =
                (c > 0 && blackPawnsByFile[c - 1] > 0 && blackPawnMaxRow[c - 1] < r) ||
                (c < 7 && blackPawnsByFile[c + 1] > 0 && blackPawnMaxRow[c + 1] < r);
              if (!enemyCanChase) val += 14;
            }
          }
        } else if (piece.color === 'b' && r >= 3 && r <= 5 && c >= 2 && c <= 5) {
          const leftP = c > 0 && board[r - 1][c - 1]?.type === 'p' && board[r - 1][c - 1]?.color === 'b';
          const rightP = c < 7 && board[r - 1][c + 1]?.type === 'p' && board[r - 1][c + 1]?.color === 'b';
          if (leftP || rightP) {
            val += 22;
            if (ultraMode) {
              const enemyCanChase =
                (c > 0 && whitePawnsByFile[c - 1] > 0 && whitePawnMinRow[c - 1] > r) ||
                (c < 7 && whitePawnsByFile[c + 1] > 0 && whitePawnMinRow[c + 1] > r);
              if (!enemyCanChase) val += 14;
            }
          }
        }
        if (ultraMode && endgameWeight < 0.55) {
          if ((piece.color === 'w' && r === 7) || (piece.color === 'b' && r === 0)) {
            val -= 12; // Encourage rapid minor piece development
          }
        }
      } else if (proMode && (piece.type === 'q' || piece.type === 'b')) {
        // King tropism in middlegame
        if (endgameWeight < 0.65) {
          const oppKR = piece.color === 'w' ? blackKingRow : whiteKingRow;
          const oppKC = piece.color === 'w' ? blackKingCol : whiteKingCol;
          const dist = Math.abs(r - oppKR) + Math.abs(c - oppKC);
          val += Math.round((14 - dist) * (piece.type === 'q' ? 2.4 : 1.2) * (1 - endgameWeight));
        }
        if (ultraMode && piece.type === 'b') {
          // Fianchetto long-diagonal bonus
          if (piece.color === 'w' && r === 6 && (c === 1 || c === 6)) val += 16;
          else if (piece.color === 'b' && r === 1 && (c === 1 || c === 6)) val += 16;
          if (endgameWeight < 0.55 && ((piece.color === 'w' && r === 7) || (piece.color === 'b' && r === 0))) {
            val -= 10;
          }
        }
      }

      score += piece.color === 'w' ? val : -val;
    }
  }

  // Doubled & isolated pawn structure penalties
  for (let f = 0; f < 8; f++) {
    if (whitePawnsByFile[f] > 1) score -= (whitePawnsByFile[f] - 1) * (ultraMode ? 18 : 16);
    if (blackPawnsByFile[f] > 1) score += (blackPawnsByFile[f] - 1) * (ultraMode ? 18 : 16);

    if (whitePawnsByFile[f] > 0) {
      const left = f > 0 ? whitePawnsByFile[f - 1] : 0;
      const right = f < 7 ? whitePawnsByFile[f + 1] : 0;
      if (left === 0 && right === 0) score -= ultraMode ? 16 : 14;
    }
    if (blackPawnsByFile[f] > 0) {
      const left = f > 0 ? blackPawnsByFile[f - 1] : 0;
      const right = f < 7 ? blackPawnsByFile[f + 1] : 0;
      if (left === 0 && right === 0) score += ultraMode ? 16 : 14;
    }
  }

  // Bishop pair bonus
  if (whiteBishops >= 2) score += ultraMode ? 48 : proMode ? 42 : 35;
  if (blackBishops >= 2) score -= ultraMode ? 48 : proMode ? 42 : 35;

  // Connected rooks & endgame mop-up
  if (proMode) {
    if (whiteRookPositions.length === 2) {
      const [[r1, c1], [r2, c2]] = whiteRookPositions;
      if (r1 === r2 || c1 === c2) score += 18;
    }
    if (blackRookPositions.length === 2) {
      const [[r1, c1], [r2, c2]] = blackRookPositions;
      if (r1 === r2 || c1 === c2) score -= 18;
    }

    if (endgameWeight > 0.6) {
      const matDiff = whiteMaterial - blackMaterial;
      if (matDiff >= 250) {
        const blackCenterDist = Math.abs(3.5 - blackKingRow) + Math.abs(3.5 - blackKingCol);
        const kingDist = Math.abs(whiteKingRow - blackKingRow) + Math.abs(whiteKingCol - blackKingCol);
        score += Math.round((blackCenterDist * 16 + (14 - kingDist) * 8) * endgameWeight);
      } else if (matDiff <= -250) {
        const whiteCenterDist = Math.abs(3.5 - whiteKingRow) + Math.abs(3.5 - whiteKingCol);
        const kingDist = Math.abs(whiteKingRow - blackKingRow) + Math.abs(whiteKingCol - blackKingCol);
        score -= Math.round((whiteCenterDist * 16 + (14 - kingDist) * 8) * endgameWeight);
      }
    }
  }

  // Ultra-exclusive: Rooks behind passed pawns & Endgame King Escort
  if (ultraMode) {
    for (const [pr, pc] of whitePassedPawns) {
      for (const [rr, rc] of whiteRookPositions) {
        if (rc === pc && rr > pr) score += 24;
      }
      if (endgameWeight > 0.45) {
        const ownKingDist = Math.max(Math.abs(whiteKingRow - pr), Math.abs(whiteKingCol - pc));
        const oppKingDist = Math.max(Math.abs(blackKingRow - pr), Math.abs(blackKingCol - pc));
        score += Math.round((oppKingDist * 7 - ownKingDist * 5) * endgameWeight);
      }
    }
    for (const [pr, pc] of blackPassedPawns) {
      for (const [rr, rc] of blackRookPositions) {
        if (rc === pc && rr < pr) score -= 24;
      }
      if (endgameWeight > 0.45) {
        const ownKingDist = Math.max(Math.abs(blackKingRow - pr), Math.abs(blackKingCol - pc));
        const oppKingDist = Math.max(Math.abs(whiteKingRow - pr), Math.abs(whiteKingCol - pc));
        score -= Math.round((oppKingDist * 7 - ownKingDist * 5) * endgameWeight);
      }
    }
  }

  // Midgame king pawn shield & open-file danger
  if (endgameWeight < 0.75) {
    const shieldScale = 1 - endgameWeight;
    if (whiteKingRow === 7 && (whiteKingCol <= 2 || whiteKingCol >= 5)) {
      let shield = 0;
      for (let f = Math.max(0, whiteKingCol - 1); f <= Math.min(7, whiteKingCol + 1); f++) {
        const p6 = board[6][f];
        const p5 = board[5][f];
        if (p6 && p6.type === 'p' && p6.color === 'w') shield += 14;
        else if (p5 && p5.type === 'p' && p5.color === 'w') shield += 6;
        else if (ultraMode && whitePawnsByFile[f] === 0 && (blackQueens > 0 || blackRookPositions.length > 0)) {
          shield -= 18; // Open/semi-open file directly aimed at White's castled king
        }
      }
      score += Math.round(shield * shieldScale);
    }
    if (blackKingRow === 0 && (blackKingCol <= 2 || blackKingCol >= 5)) {
      let shield = 0;
      for (let f = Math.max(0, blackKingCol - 1); f <= Math.min(7, blackKingCol + 1); f++) {
        const p1 = board[1][f];
        const p2 = board[2][f];
        if (p1 && p1.type === 'p' && p1.color === 'b') shield += 14;
        else if (p2 && p2.type === 'p' && p2.color === 'b') shield += 6;
        else if (ultraMode && blackPawnsByFile[f] === 0 && (whiteQueens > 0 || whiteRookPositions.length > 0)) {
          shield -= 18;
        }
      }
      score -= Math.round(shield * shieldScale);
    }
  }

  // H2-exclusive: King safety in center, knight outposts, 7th-rank rook pressure, open-file rooks & passed pawn acceleration
  if (h2Mode) {
    // Penalize uncastled king stuck in the center when queens are still on the board
    if (endgameWeight < 0.55) {
      const centerScale = 1 - endgameWeight;
      if (whiteKingRow === 7 && (whiteKingCol === 3 || whiteKingCol === 4) && blackQueens > 0) {
        score -= Math.round(28 * centerScale);
      }
      if (blackKingRow === 0 && (blackKingCol === 3 || blackKingCol === 4) && whiteQueens > 0) {
        score += Math.round(28 * centerScale);
      }
    }

    // Rook on open/semi-open files and 7th/2nd rank
    for (const [rr, rc] of whiteRookPositions) {
      if (whitePawnsByFile[rc] === 0) {
        score += blackPawnsByFile[rc] === 0 ? 22 : 12;
      }
      if (rr === 1) score += 26;
    }
    for (const [rr, rc] of blackRookPositions) {
      if (blackPawnsByFile[rc] === 0) {
        score -= whitePawnsByFile[rc] === 0 ? 22 : 12;
      }
      if (rr === 6) score -= 26;
    }

    // Knight outposts on enemy half protected by own pawn
    for (let r = 2; r <= 5; r++) {
      for (let c = 1; c <= 6; c++) {
        const p = board[r][c];
        if (!p || p.type !== 'n') continue;
        if (p.color === 'w' && r <= 3) {
          const leftSup = board[r + 1][c - 1]?.type === 'p' && board[r + 1][c - 1]?.color === 'w';
          const rightSup = board[r + 1][c + 1]?.type === 'p' && board[r + 1][c + 1]?.color === 'w';
          if (leftSup || rightSup) score += 20;
        } else if (p.color === 'b' && r >= 4) {
          const leftSup = board[r - 1][c - 1]?.type === 'p' && board[r - 1][c - 1]?.color === 'b';
          const rightSup = board[r - 1][c + 1]?.type === 'p' && board[r - 1][c + 1]?.color === 'b';
          if (leftSup || rightSup) score -= 20;
        }
      }
    }

    // Extra unstoppable passed-pawn acceleration on 6th/7th rank
    for (const [pr] of whitePassedPawns) {
      if (pr <= 2) score += (3 - pr) * Math.round(22 + 26 * endgameWeight);
    }
    for (const [pr] of blackPassedPawns) {
      if (pr >= 5) score -= (pr - 4) * Math.round(22 + 26 * endgameWeight);
    }
  }

  score += chess.turn() === 'w' ? 8 : -8;

  return score;
}

/** Fast (<0.3ms) White-perspective evaluation in centipawns for live UI Eval Bar. */
export function evaluatePositionFast(fen: string): { cpWhite: number; mateWhite: number | null } {
  try {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) {
      return {
        cpWhite: chess.turn() === 'w' ? -10000 : 10000,
        mateWhite: chess.turn() === 'w' ? -0 : 0,
      };
    }
    if (chess.isDraw()) {
      return { cpWhite: 0, mateWhite: null };
    }
    return { cpWhite: evaluateBoard(chess, true, true, true), mateWhite: null };
  } catch {
    return { cpWhite: 0, mateWhite: null };
  }
}

type TTFlag = 'EXACT' | 'LOWER' | 'UPPER';

interface TTEntry {
  depth: number;
  score: number;
  flag: TTFlag;
  bestMoveUci: string;
}

interface SearchState {
  deadline: number;
  nodes: number;
  aborted: boolean;
  proMode: boolean;
  ultraMode: boolean;
  h2Mode: boolean;
  h2ProMode: boolean;
  qMaxDepth: number;
  tt: Map<string, TTEntry>;
  killers: Map<number, [string, string]>;
  history: Map<string, number>;
  countermoves: Map<string, string>;
}

function getTtKey(chess: Chess): string {
  const parts = chess.fen().split(' ');
  return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
}

function moveToUci(m: Move): string {
  return `${m.from}${m.to}${m.promotion || ''}`;
}

function hasSideNonPawnMaterial(chess: Chess, side: 'w' | 'b'): boolean {
  for (const row of chess.board()) {
    for (const sq of row) {
      if (sq && sq.color === side && sq.type !== 'p' && sq.type !== 'k') {
        return true;
      }
    }
  }
  return false;
}

function makeNullMoveChess(chess: Chess): Chess | null {
  try {
    const parts = chess.fen().split(' ');
    if (parts.length < 6) return null;
    parts[1] = parts[1] === 'w' ? 'b' : 'w';
    parts[3] = '-'; // Reset en-passant target on null move
    return new Chess(parts.join(' '));
  } catch {
    return null;
  }
}

function orderMoves(
  moves: Move[],
  ttBestUci?: string,
  killerPair?: [string, string],
  history?: Map<string, number>,
  counterMoveUci?: string
): Move[] {
  return moves.sort((a, b) => {
    const uciA = moveToUci(a);
    const uciB = moveToUci(b);
    if (ttBestUci) {
      if (uciA === ttBestUci && uciB !== ttBestUci) return -1;
      if (uciB === ttBestUci && uciA !== ttBestUci) return 1;
    }

    let scoreA = 0;
    let scoreB = 0;

    if (a.captured) scoreA += 100000 + 10 * PIECE_VALUES[a.captured] - PIECE_VALUES[a.piece];
    if (b.captured) scoreB += 100000 + 10 * PIECE_VALUES[b.captured] - PIECE_VALUES[b.piece];
    if (a.promotion) scoreA += 90000 + PIECE_VALUES[a.promotion];
    if (b.promotion) scoreB += 90000 + PIECE_VALUES[b.promotion];

    if (killerPair) {
      if (uciA === killerPair[0]) scoreA += 50000;
      else if (uciA === killerPair[1]) scoreA += 42000;
      if (uciB === killerPair[0]) scoreB += 50000;
      else if (uciB === killerPair[1]) scoreB += 42000;
    }

    if (counterMoveUci) {
      if (uciA === counterMoveUci) scoreA += 38000;
      if (uciB === counterMoveUci) scoreB += 38000;
    }

    if (history) {
      scoreA += history.get(`${a.color}:${uciA}`) ?? history.get(uciA) ?? 0;
      scoreB += history.get(`${b.color}:${uciB}`) ?? history.get(uciB) ?? 0;
    }

    if (a.san.includes('+')) scoreA += 3500;
    if (b.san.includes('+')) scoreB += 3500;
    return scoreB - scoreA;
  });
}

function recordQuietCutoff(
  search: SearchState,
  ply: number,
  color: 'w' | 'b',
  cutoffUci: string,
  depth: number,
  prevMoveUci: string | undefined,
  quietTried: string[]
): void {
  const existing = search.killers.get(ply);
  if (!existing) {
    search.killers.set(ply, [cutoffUci, '']);
  } else if (existing[0] !== cutoffUci) {
    search.killers.set(ply, [cutoffUci, existing[0]]);
  }

  if (search.proMode) {
    const key = `${color}:${cutoffUci}`;
    const bonus = depth * depth * (search.ultraMode ? 16 : 12);
    const prev = search.history.get(key) || 0;
    search.history.set(key, Math.min(36000, prev + bonus));

    if (search.ultraMode) {
      if (prevMoveUci) {
        search.countermoves.set(prevMoveUci, cutoffUci);
      }
      // History malus for quiet moves that failed before the beta cutoff
      const malus = depth * depth * 6;
      for (const failedUci of quietTried) {
        if (failedUci === cutoffUci) continue;
        const fKey = `${color}:${failedUci}`;
        const cur = search.history.get(fKey) || 0;
        search.history.set(fKey, Math.max(-18000, cur - malus));
      }
    }
  }
}

function orderMovesFast(
  moves: Move[],
  ttBestUci?: string,
  killerPair?: [string, string],
  history?: Map<string, number>,
  counterMoveUci?: string
): Move[] {
  const n = moves.length;
  if (n <= 1) return moves;
  const scored: { move: Move; score: number }[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const m = moves[i];
    const uci = moveToUci(m);
    let s = 0;
    if (ttBestUci && uci === ttBestUci) {
      s = 1000000;
    } else {
      if (m.captured) s += 100000 + 10 * PIECE_VALUES[m.captured] - PIECE_VALUES[m.piece];
      if (m.promotion) s += 90000 + PIECE_VALUES[m.promotion];
      if (killerPair) {
        if (uci === killerPair[0]) s += 50000;
        else if (uci === killerPair[1]) s += 42000;
      }
      if (counterMoveUci && uci === counterMoveUci) s += 38000;
      if (history) {
        s += history.get(`${m.color}:${uci}`) ?? 0;
      }
      if (m.san.includes('+')) s += 3500;
    }
    scored[i] = { move: m, score: s };
  }
  scored.sort((a, b) => b.score - a.score);
  const out: Move[] = new Array(n);
  for (let i = 0; i < n; i++) out[i] = scored[i].move;
  return out;
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
  qDepth: number,
  search: SearchState
): number {
  search.nodes++;
  if ((search.nodes & 31) === 0 && performance.now() >= search.deadline) {
    search.aborted = true;
    return 0;
  }

  const inCheck = chess.inCheck();

  if (!search.h2Mode) {
    if (chess.isCheckmate()) {
      return chess.turn() === 'w' ? -99900 : 99900;
    }
    if (chess.isDraw()) {
      return 0;
    }
  }

  const standPat = evaluateBoard(chess, search.proMode, search.ultraMode, search.h2Mode);
  if (qDepth <= 0 && !inCheck) return standPat;

  if (!inCheck) {
    if (maximizingWhite) {
      if (standPat >= beta) return beta;
      if (standPat + 975 < alpha) return alpha; // Big delta pruning
      if (standPat > alpha) alpha = standPat;
    } else {
      if (standPat <= alpha) return alpha;
      if (standPat - 975 > beta) return beta;
      if (standPat < beta) beta = standPat;
    }
  }

  const allLegal = chess.moves({ verbose: true });
  if (allLegal.length === 0) {
    return inCheck ? (chess.turn() === 'w' ? -99900 : 99900) : 0;
  }

  const sortFn = search.h2Mode ? orderMovesFast : orderMoves;
  const candidates = inCheck
    ? sortFn(allLegal)
    : sortFn(
        allLegal.filter((m) => {
          if (m.promotion) return true;
          if (!m.captured) return false;
          // Ultra / H2 SEE-lite delta filter: skip hopeless captures when far below alpha
          if (search.ultraMode || search.h2Mode) {
            const margin = search.h2Mode ? 220 : 200;
            const gain = PIECE_VALUES[m.captured] + margin;
            if (maximizingWhite && standPat + gain < alpha) return false;
            if (!maximizingWhite && standPat - gain > beta) return false;
          }
          return true;
        })
      );

  if (maximizingWhite) {
    let best = inCheck ? -Infinity : standPat;
    for (const move of candidates) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, false, qDepth - 1, search);
      chess.undo();
      if (search.aborted) return 0;
      if (score > best) best = score;
      if (score > alpha) alpha = score;
      if (beta <= alpha) break;
    }
    return best === -Infinity ? standPat : best;
  } else {
    let best = inCheck ? Infinity : standPat;
    for (const move of candidates) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, true, qDepth - 1, search);
      chess.undo();
      if (search.aborted) return 0;
      if (score < best) best = score;
      if (score < beta) beta = score;
      if (beta <= alpha) break;
    }
    return best === Infinity ? standPat : best;
  }
}

function minimax(
  chess: Chess,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
  search: SearchState,
  allowNull = true,
  prevMoveUci?: string
): number {
  search.nodes++;
  if ((search.nodes & 15) === 0 && performance.now() >= search.deadline) {
    search.aborted = true;
    return 0;
  }

  if (!search.h2Mode) {
    if (chess.isCheckmate()) {
      return chess.turn() === 'w' ? -99999 + ply : 99999 - ply;
    }
    if (chess.isDraw()) {
      return 0;
    }
  } else if (ply >= 4 && chess.isInsufficientMaterial()) {
    return 0;
  }

  const inCheck = chess.inCheck();
  const maxCheckExtPly = search.h2ProMode ? 18 : search.ultraMode || search.h2Mode ? 15 : 10;
  const effectiveDepth = (search.proMode || search.h2Mode) && inCheck && ply < maxCheckExtPly ? depth + 1 : depth;

  if (effectiveDepth <= 0) {
    return quiescence(chess, alpha, beta, maximizingWhite, search.qMaxDepth, search);
  }

  const alphaOrig = alpha;
  const betaOrig = beta;
  const isPvNode = beta - alpha > 1;
  const ttKey = getTtKey(chess);
  const ttEntry = search.tt.get(ttKey);

  if (ttEntry && ttEntry.depth >= effectiveDepth && (!isPvNode || ttEntry.flag === 'EXACT')) {
    if (ttEntry.flag === 'EXACT') return ttEntry.score;
    if (ttEntry.flag === 'LOWER') alpha = Math.max(alpha, ttEntry.score);
    else if (ttEntry.flag === 'UPPER') beta = Math.min(beta, ttEntry.score);
    if (alpha >= beta) return ttEntry.score;
  }

  // Ultra Reverse Futility Pruning & Ultra/H2 Null-Move Pruning
  let staticEval: number | null = null;
  if ((search.ultraMode || search.h2Mode) && !inCheck && !isPvNode && Math.abs(alpha) < 90000 && Math.abs(beta) < 90000) {
    // 1. Reverse Futility Pruning (H1 Ultra only — H2 avoids shallow RFP to prevent hanging pieces)
    if (!search.h2Mode && effectiveDepth <= 2) {
      staticEval = evaluateBoard(chess, true, true, false);
      const margin = 115 * effectiveDepth;
      if (maximizingWhite && staticEval - margin >= beta) return staticEval;
      if (!maximizingWhite && staticEval + margin <= alpha) return staticEval;
    }

    // 2. Null-Move Pruning when side has non-pawn pieces
    const minNullDepth = search.h2Mode ? 4 : 3;
    if (
      allowNull &&
      effectiveDepth >= minNullDepth &&
      ply > 0 &&
      hasSideNonPawnMaterial(chess, chess.turn())
    ) {
      if (staticEval === null) staticEval = evaluateBoard(chess, true, true, search.h2Mode);
      if ((maximizingWhite && staticEval >= beta) || (!maximizingWhite && staticEval <= alpha)) {
        const nullChess = makeNullMoveChess(chess);
        if (nullChess) {
          const R = effectiveDepth >= 6 ? 3 : 2;
          const nullScore = maximizingWhite
            ? minimax(nullChess, effectiveDepth - 1 - R, ply + 1, beta - 1, beta, false, search, false)
            : minimax(nullChess, effectiveDepth - 1 - R, ply + 1, alpha, alpha + 1, true, search, false);
          if (search.aborted) return 0;
          if (maximizingWhite && nullScore >= beta && nullScore < 90000) return beta;
          if (!maximizingWhite && nullScore <= alpha && nullScore > -90000) return alpha;
        }
      }
    }
  }

  const rawMoves = chess.moves({ verbose: true });
  if (rawMoves.length === 0) {
    return inCheck ? (chess.turn() === 'w' ? -99999 + ply : 99999 - ply) : 0;
  }

  const counterMove = (search.ultraMode || search.h2Mode) && prevMoveUci ? search.countermoves.get(prevMoveUci) : undefined;
  const sortFn = search.h2Mode ? orderMovesFast : orderMoves;
  const moves = sortFn(
    rawMoves,
    ttEntry?.bestMoveUci,
    search.killers.get(ply),
    search.proMode || search.h2Mode ? search.history : undefined,
    counterMove
  );

  let bestMoveUci = moveToUci(moves[0]);
  let bestScore = maximizingWhite ? -Infinity : Infinity;
  let moveIndex = 0;
  const quietTried: string[] = [];
  const sideToMove = chess.turn();

  if (maximizingWhite) {
    for (const move of moves) {
      const uci = moveToUci(move);
      const isQuietCandidate = !move.captured && !move.promotion && !move.san.includes('+');

      // H1 Ultra futility pruning on late quiet frontier moves (skipped in H2 for tactical accuracy)
      if (
        search.ultraMode &&
        !search.h2Mode &&
        effectiveDepth === 1 &&
        !inCheck &&
        !isPvNode &&
        moveIndex >= 4 &&
        isQuietCandidate
      ) {
        if (staticEval === null) staticEval = evaluateBoard(chess, true, true, false);
        if (staticEval + 165 <= alpha) {
          moveIndex++;
          continue;
        }
      }

      chess.move(move);
      const givesCheck = chess.inCheck();
      const isQuiet = !move.captured && !move.promotion && !inCheck && !givesCheck;
      if (isQuiet) quietTried.push(uci);

      // Ultra / H2 7th-rank passed pawn push extension
      const pawnPushExt =
        (search.ultraMode || search.h2Mode) && move.piece === 'p' && move.to[1] === '7' && ply < 12 ? 1 : 0;
      const nextDepth = effectiveDepth - 1 + pawnPushExt;

      let evaluation: number;
      if ((search.proMode || search.h2Mode) && moveIndex > 0) {
        let reduction = 0;
        if (isQuiet) {
          if (search.h2Mode) {
            if (effectiveDepth >= 4 && moveIndex >= 5) {
              reduction = !isPvNode && effectiveDepth >= 6 && moveIndex >= 12 ? 2 : 1;
            }
          } else if (effectiveDepth >= 3 && moveIndex >= 3) {
            reduction = search.ultraMode && effectiveDepth >= 5 && moveIndex >= 8 ? 2 : 1;
          }
        }
        evaluation = minimax(
          chess,
          Math.max(0, nextDepth - reduction),
          ply + 1,
          alpha,
          alpha + 1,
          false,
          search,
          true,
          uci
        );
        if (!search.aborted && evaluation > alpha && (reduction > 0 || evaluation < beta)) {
          evaluation = minimax(chess, nextDepth, ply + 1, alpha, beta, false, search, true, uci);
        }
      } else {
        evaluation = minimax(chess, nextDepth, ply + 1, alpha, beta, false, search, true, uci);
      }

      chess.undo();
      if (search.aborted) return 0;

      if (evaluation > bestScore) {
        bestScore = evaluation;
        bestMoveUci = uci;
      }
      if (evaluation > alpha) alpha = evaluation;
      if (beta <= alpha) {
        if (!move.captured && !move.promotion) {
          recordQuietCutoff(search, ply, sideToMove, uci, effectiveDepth, prevMoveUci, quietTried);
        }
        break;
      }
      moveIndex++;
    }
  } else {
    for (const move of moves) {
      const uci = moveToUci(move);
      const isQuietCandidate = !move.captured && !move.promotion && !move.san.includes('+');

      if (
        search.ultraMode &&
        !search.h2Mode &&
        effectiveDepth === 1 &&
        !inCheck &&
        !isPvNode &&
        moveIndex >= 4 &&
        isQuietCandidate
      ) {
        if (staticEval === null) staticEval = evaluateBoard(chess, true, true, false);
        if (staticEval - 165 >= beta) {
          moveIndex++;
          continue;
        }
      }

      chess.move(move);
      const givesCheck = chess.inCheck();
      const isQuiet = !move.captured && !move.promotion && !inCheck && !givesCheck;
      if (isQuiet) quietTried.push(uci);

      const pawnPushExt =
        (search.ultraMode || search.h2Mode) && move.piece === 'p' && move.to[1] === '2' && ply < 12 ? 1 : 0;
      const nextDepth = effectiveDepth - 1 + pawnPushExt;

      let evaluation: number;
      if ((search.proMode || search.h2Mode) && moveIndex > 0) {
        let reduction = 0;
        if (isQuiet) {
          if (search.h2Mode) {
            if (effectiveDepth >= 4 && moveIndex >= 5) {
              reduction = !isPvNode && effectiveDepth >= 6 && moveIndex >= 12 ? 2 : 1;
            }
          } else if (effectiveDepth >= 3 && moveIndex >= 3) {
            reduction = search.ultraMode && effectiveDepth >= 5 && moveIndex >= 8 ? 2 : 1;
          }
        }
        evaluation = minimax(
          chess,
          Math.max(0, nextDepth - reduction),
          ply + 1,
          beta - 1,
          beta,
          true,
          search,
          true,
          uci
        );
        if (!search.aborted && evaluation < beta && (reduction > 0 || evaluation > alpha)) {
          evaluation = minimax(chess, nextDepth, ply + 1, alpha, beta, true, search, true, uci);
        }
      } else {
        evaluation = minimax(chess, nextDepth, ply + 1, alpha, beta, true, search, true, uci);
      }

      chess.undo();
      if (search.aborted) return 0;

      if (evaluation < bestScore) {
        bestScore = evaluation;
        bestMoveUci = uci;
      }
      if (evaluation < beta) beta = evaluation;
      if (beta <= alpha) {
        if (!move.captured && !move.promotion) {
          recordQuietCutoff(search, ply, sideToMove, uci, effectiveDepth, prevMoveUci, quietTried);
        }
        break;
      }
      moveIndex++;
    }
  }

  const maxTtSize = search.h2ProMode ? 180000 : search.ultraMode || search.h2Mode ? 120000 : search.proMode ? 65000 : 24000;
  if (search.tt.size < maxTtSize) {
    let flag: TTFlag = 'EXACT';
    if (bestScore <= alphaOrig) flag = 'UPPER';
    else if (bestScore >= betaOrig) flag = 'LOWER';
    search.tt.set(ttKey, { depth: effectiveDepth, score: bestScore, flag, bestMoveUci });
  }

  return bestScore;
}

export function computeBestBotMove(
  fen: string,
  bot: ComputerBot = MINIMAX_H1_FLASH,
  priorPositionKeys?: string[]
): { from: string; to: string; promotion?: string } | null {
  const chess = new Chess(fen);
  const rootMoves = orderMoves(chess.moves({ verbose: true }));
  if (rootMoves.length === 0) return null;

  const g2Mode = bot.id === MINIMAX_G2_ULTRA.id || bot.id.includes('_g2_');
  const h2Mode =
    bot.id === MINIMAX_H2_FLASH.id ||
    bot.id === MINIMAX_H2_PRO.id ||
    bot.id.includes('_h2_');
  const h2ProMode = bot.id === MINIMAX_H2_PRO.id || bot.id.includes('_h2_pro');
  const ultraMode = bot.difficulty === 'ultra' || h2Mode || g2Mode;
  const proMode = bot.difficulty === 'pro' || ultraMode;

  if (bot.blunderChance === 0) {
    const bookMove = lookupOpeningBook(chess, ultraMode);
    if (bookMove) {
      return { from: bookMove.from, to: bookMove.to, promotion: bookMove.promotion };
    }
  }

  // Zero-allocation G2 Ultra 0x88 engine
  if (g2Mode && bot.blunderChance === 0) {
    const g2Move = computeG2BestMove(fen, {
      maxDepth: Math.max(16, bot.depth),
      timeBudgetMs: bot.timeBudgetMs && bot.timeBudgetMs > 0 ? bot.timeBudgetMs : 1100,
      evalNoise: 0,
      priorPositionKeys,
    });
    if (g2Move) {
      const legalMatch = rootMoves.find(
        (m) =>
          m.from === g2Move.from &&
          m.to === g2Move.to &&
          (!g2Move.promotion || m.promotion === g2Move.promotion)
      );
      if (legalMatch) {
        return { from: legalMatch.from, to: legalMatch.to, promotion: legalMatch.promotion };
      }
    }
  }

  // Native 0x88 second-generation H2 engine (50x-150x faster NPS than chess.js search)
  if (h2Mode && bot.blunderChance === 0) {
    const h2Move = computeH2BestMove(fen, {
      maxDepth: h2ProMode ? Math.max(6, bot.depth) : Math.max(4, bot.depth),
      timeBudgetMs: bot.timeBudgetMs && bot.timeBudgetMs > 0 ? bot.timeBudgetMs : h2ProMode ? 220 : 65,
      evalNoise: h2ProMode ? 6 : 30,
      priorPositionKeys,
    });
    if (h2Move) {
      const legalMatch = rootMoves.find(
        (m) =>
          m.from === h2Move.from &&
          m.to === h2Move.to &&
          (!h2Move.promotion || m.promotion === h2Move.promotion)
      );
      if (legalMatch) {
        return { from: legalMatch.from, to: legalMatch.to, promotion: legalMatch.promotion };
      }
    }
  }

  if (bot.blunderChance > 0 && Math.random() < bot.blunderChance) {
    const randomMove = rootMoves[Math.floor(Math.random() * rootMoves.length)];
    return { from: randomMove.from, to: randomMove.to, promotion: randomMove.promotion };
  }

  const maximizingWhite = chess.turn() === 'w';
  const defaultBudget = h2ProMode ? 650 : h2Mode ? 140 : ultraMode ? 1100 : proMode ? 520 : 85;
  const timeBudgetMs = bot.timeBudgetMs && bot.timeBudgetMs > 0 ? bot.timeBudgetMs : defaultBudget;
  const maxDepth = Math.max(1, bot.depth);

  // Build repetition lookup so Ultra/H2 avoid accidental draw by repetition when winning
  const seenCounts = new Map<string, number>();
  if (priorPositionKeys) {
    for (const k of priorPositionKeys) {
      const clean = k.split(' ').slice(0, 4).join(' ');
      seenCounts.set(clean, (seenCounts.get(clean) || 0) + 1);
    }
  }

  const start = performance.now();
  const deadline = start + timeBudgetMs;
  const tt = new Map<string, TTEntry>();
  const killers = new Map<number, [string, string]>();
  const history = new Map<string, number>();
  const countermoves = new Map<string, string>();

  let bestMove = rootMoves[0];
  let prevIterScore = 0;

  for (let currentDepth = 1; currentDepth <= maxDepth; currentDepth++) {
    if (currentDepth > 1 && performance.now() >= deadline) break;

    const runRootWindow = (winAlpha: number, winBeta: number) => {
      const sortFn = h2Mode ? orderMovesFast : orderMoves;
      const ordered = sortFn(
        [...rootMoves],
        moveToUci(bestMove),
        undefined,
        proMode ? history : undefined
      );
      const search: SearchState = {
        deadline: currentDepth === 1 ? start + Math.max(timeBudgetMs, h2Mode && !h2ProMode ? 240 : 500) : deadline,
        nodes: 0,
        aborted: false,
        proMode,
        ultraMode,
        h2Mode,
        h2ProMode,
        qMaxDepth: h2ProMode ? 7 : h2Mode ? 4 : ultraMode ? 8 : proMode ? 5 : 3,
        tt,
        killers,
        history,
        countermoves,
      };

      let iterBestMove = ordered[0];
      let iterBestScore = maximizingWhite ? -Infinity : Infinity;
      let alpha = winAlpha;
      let beta = winBeta;
      let moveIdx = 0;

      for (const move of ordered) {
        const uci = moveToUci(move);
        chess.move(move);
        const childKey = getTtKey(chess);
        const repCount = seenCounts.get(childKey) || 0;

        let score: number;
        if (repCount >= 2) {
          score = 0; // Immediate threefold repetition draw
        } else if (proMode && moveIdx > 0) {
          // Root PVS zero-window scout after first PV move
          if (maximizingWhite) {
            score = minimax(chess, currentDepth - 1, 1, alpha, alpha + 1, false, search, true, uci);
            if (!search.aborted && score > alpha && score < beta) {
              score = minimax(chess, currentDepth - 1, 1, alpha, beta, false, search, true, uci);
            }
          } else {
            score = minimax(chess, currentDepth - 1, 1, beta - 1, beta, true, search, true, uci);
            if (!search.aborted && score < beta && score > alpha) {
              score = minimax(chess, currentDepth - 1, 1, alpha, beta, true, search, true, uci);
            }
          }
        } else {
          score = minimax(chess, currentDepth - 1, 1, alpha, beta, !maximizingWhite, search, true, uci);
        }

        // Ultra / H2 contempt: discourage repeating positions early when holding an advantage
        if (!search.aborted && (ultraMode || h2Mode) && repCount >= 1 && Math.abs(score) < 90000) {
          const contempt = h2Mode ? 36 : 28;
          score += maximizingWhite ? -contempt : contempt;
        }

        chess.undo();
        if (search.aborted) break;

        if (maximizingWhite) {
          if (score > iterBestScore) {
            iterBestScore = score;
            iterBestMove = move;
          }
          if (score > alpha) alpha = score;
        } else {
          if (score < iterBestScore) {
            iterBestScore = score;
            iterBestMove = move;
          }
          if (score < beta) beta = score;
        }
        if (beta <= alpha) break;
        moveIdx++;
      }

      return { aborted: search.aborted, iterBestMove, iterBestScore };
    };

    if ((ultraMode || h2Mode) && currentDepth >= 4 && Math.abs(prevIterScore) < 90000) {
      let delta = h2ProMode ? 35 : 45;
      let winAlpha = prevIterScore - delta;
      let winBeta = prevIterScore + delta;
      let res = runRootWindow(winAlpha, winBeta);

      while (!res.aborted && (res.iterBestScore <= winAlpha || res.iterBestScore >= winBeta)) {
        delta *= 4;
        if (delta > 600) {
          winAlpha = -Infinity;
          winBeta = Infinity;
        } else {
          winAlpha = prevIterScore - delta;
          winBeta = prevIterScore + delta;
        }
        res = runRootWindow(winAlpha, winBeta);
        if (winAlpha === -Infinity && winBeta === Infinity) break;
      }

      if (!res.aborted) {
        bestMove = res.iterBestMove;
        prevIterScore = res.iterBestScore;
        if (Math.abs(res.iterBestScore) >= 99000) break;
      } else {
        break;
      }
    } else {
      const res = runRootWindow(-Infinity, Infinity);
      if (!res.aborted) {
        bestMove = res.iterBestMove;
        prevIterScore = res.iterBestScore;
        if (Math.abs(res.iterBestScore) >= 99000) break;
      } else {
        break;
      }
    }
  }

  return {
    from: bestMove.from,
    to: bestMove.to,
    promotion: bestMove.promotion,
  };
}

/** Convert standard SAN (e.g. "Nf3", "Qxd5+", "e8=Q#") into Chess.com-style figurine notation. */
export function formatSanWithFigurine(san: string, color: 'w' | 'b'): string {
  if (!san) return '';
  const figurines: Record<string, string> =
    color === 'w'
      ? { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' }
      : { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞' };

  let formatted = san;
  if (/^[KQRBN]/.test(formatted)) {
    formatted = (figurines[formatted[0]] || formatted[0]) + formatted.slice(1);
  }
  formatted = formatted.replace(/=([QRBN])/, (_, p: string) => `=${figurines[p] || p}`);
  return formatted;
}

/** Dynamic Chess.com-style bot dialogue bubble lines based on live match context. */
export function getBotMatchCommentary(params: {
  bot: ComputerBot;
  moveCount: number;
  lastSan?: string;
  isGameOver?: boolean;
  botWon?: boolean;
  isDraw?: boolean;
  botThinking?: boolean;
}): string {
  const { bot, moveCount, lastSan = '', isGameOver, botWon, isDraw, botThinking } = params;
  const isUltra = bot.difficulty === 'ultra';
  const isPro = bot.difficulty === 'pro';

  if (isGameOver) {
    if (isDraw) {
      return isUltra
        ? 'An equilibrium worthy of study. Neither side blinked.'
        : isPro
        ? 'Well defended — a balanced draw across every phase.'
        : 'Good game! Dead even to the very end.';
    }
    if (botWon) {
      return isUltra
        ? 'Checkmate was inevitable six plies ago. Review the critical turning point with Coach.'
        : isPro
        ? 'Precision in the transition sealed it. Ready for a rematch?'
        : 'Sharp tactical finish! Want to run it back?';
    }
    return isUltra
      ? 'Impressive calculation — you found the narrow path through my defenses.'
      : isPro
      ? 'Strong game! Your positional pressure broke through.'
      : 'Nice victory! You caught me in the tactics.';
  }

  if (botThinking) {
    return isUltra
      ? 'Scanning principal variations and endgame extensions...'
      : isPro
      ? 'Evaluating candidate lines...'
      : 'Calculating fast reply...';
  }

  if (moveCount === 0) {
    return bot.greeting || 'Make your opening move when ready.';
  }

  if (lastSan.includes('+')) {
    return isUltra
      ? 'Forcing checks narrow the tree — let us see where your king steps.'
      : isPro
      ? 'A forcing check! King safety comes first.'
      : 'Check on the board — watch the diagonals!';
  }

  if (lastSan === 'O-O' || lastSan === 'O-O-O') {
    return isUltra
      ? 'Kings are tucked away. Now the central pawn break decides the initiative.'
      : 'Castled and connected — classic middlegame tension ahead.';
  }

  if (lastSan.includes('x')) {
    return isUltra
      ? 'Every exchange transforms the pawn structure and the endgame.'
      : isPro
      ? 'Piece tension resolved — watch the newly opened files.'
      : 'Trades on the board! Open lines favor active pieces.';
  }

  if (moveCount <= 10) {
    return isUltra
      ? 'Classical theory holds for now. One inaccuracy cedes the initiative.'
      : isPro
      ? 'Clean development and central control — textbook opening.'
      : 'Fast development! Let us fight for the center.';
  }

  if (moveCount >= 50) {
    return isUltra
      ? 'Endgame geometry: king activity and passed pawns outweigh everything.'
      : 'Deep into the endgame — activate your king!';
  }

  return isUltra
    ? 'Every quiet move shifts control of key squares. Calculate before committing.'
    : isPro
    ? 'Interesting structure. Look for outposts and open files.'
    : 'Solid move — let us see how the tactics unfold!';
}

export interface CapturedPiecesSummary {
  capturedByWhite: PieceSymbol[];
  capturedByBlack: PieceSymbol[];
  whiteAdvantage: number;
  blackAdvantage: number;
}

export function getCapturedPieces(fen: string): CapturedPiecesSummary {
  const initialCounts: Record<PieceSymbol, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  const currentWhite: Record<PieceSymbol, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  const currentBlack: Record<PieceSymbol, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };

  const chess = new Chess(fen);
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      if (sq.color === 'w') currentWhite[sq.type]++;
      else currentBlack[sq.type]++;
    }
  }

  const order: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: PieceSymbol[] = [];
  const capturedByBlack: PieceSymbol[] = [];
  const materialWeight: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (const p of order) {
    whiteMaterial += currentWhite[p] * materialWeight[p];
    blackMaterial += currentBlack[p] * materialWeight[p];

    const missingBlack = Math.max(0, initialCounts[p] - currentBlack[p]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(p);

    const missingWhite = Math.max(0, initialCounts[p] - currentWhite[p]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(p);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: Math.max(0, whiteMaterial - blackMaterial),
    blackAdvantage: Math.max(0, blackMaterial - whiteMaterial),
  };
}

export function formatResultReason(reason: ResultReason): string {
  switch (reason) {
    case 'checkmate':
      return 'Checkmate';
    case 'stalemate':
      return 'Stalemate';
    case 'draw_agreement':
      return 'Draw by agreement';
    case 'threefold_repetition':
      return 'Threefold repetition';
    case 'fifty_move_rule':
      return 'Fifty-move rule';
    case 'insufficient_material':
      return 'Insufficient material';
    case 'resignation':
      return 'Resignation';
    case 'abandonment':
      return 'Abandonment';
    case 'admin_kick':
      return 'Admin Action';
    default:
      return 'Completed';
  }
}
