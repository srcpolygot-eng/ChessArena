import { computeBestBotMove } from '../lib/chessEngine';
import { computeH3BestMoveWasm, preloadH3Wasm } from '../lib/minimaxH3Wasm';
import type { ComputerBot } from '../types/chess';

export interface BotWorkerRequest {
  id: number;
  fen: string;
  bot: ComputerBot;
  priorPositionKeys?: string[];
}

export interface BotWorkerResponse {
  id: number;
  move: { from: string; to: string; promotion?: string } | null;
  error?: string;
}

// Warm up WebAssembly compilation in the worker background thread immediately
void preloadH3Wasm().catch(() => {
  // Silent background warming
});

self.onmessage = async (event: MessageEvent<BotWorkerRequest>) => {
  const { id, fen, bot, priorPositionKeys } = event.data;
  try {
    let move: { from: string; to: string; promotion?: string } | null = null;
    const isH3 = bot.id === 'computer_minimax_h3_ultra' || bot.id.includes('_h3_');

    if (isH3 && bot.blunderChance === 0) {
      move = await computeH3BestMoveWasm(fen, {
        maxDepth: bot.depth,
        timeBudgetMs: bot.timeBudgetMs,
        priorPositionKeys,
      });
      if (!move) {
        move = computeBestBotMove(fen, bot, priorPositionKeys);
      }
    } else {
      move = computeBestBotMove(fen, bot, priorPositionKeys);
    }

    const payload: BotWorkerResponse = { id, move };
    self.postMessage(payload);
  } catch (err) {
    const payload: BotWorkerResponse = {
      id,
      move: null,
      error: err instanceof Error ? err.message : 'Bot calculation failed.',
    };
    self.postMessage(payload);
  }
};
