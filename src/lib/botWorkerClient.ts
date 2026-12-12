import { computeBestBotMove, MINIMAX_H2_FLASH } from './chessEngine';
import { computeH3BestMoveWasm, preloadH3Wasm } from './minimaxH3Wasm';
import type { ComputerBot } from '../types/chess';
import type { BotWorkerRequest, BotWorkerResponse } from '../workers/botEngineWorker';

let sharedWorker: Worker | null = null;
let nextRequestId = 1;

// Preload H3 WebAssembly binary in the browser thread so it is cached and instant
if (typeof window !== 'undefined') {
  void preloadH3Wasm().catch(() => {
    // Silent preload
  });
}

function getOrCreateBotWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (!sharedWorker) {
    try {
      sharedWorker = new Worker(new URL('../workers/botEngineWorker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      sharedWorker = null;
    }
  }
  return sharedWorker;
}

/**
 * Runs the MiniMax H2 / G2 / H3 engines asynchronously in a
 * background Web Worker so deep searches never block 60fps UI animations or board interactions.
 */
export function computeBestBotMoveAsync(
  fen: string,
  bot: ComputerBot = MINIMAX_H2_FLASH,
  priorPositionKeys?: string[],
  signal?: AbortSignal
): Promise<{ from: string; to: string; promotion?: string } | null> {
  if (signal?.aborted) {
    return Promise.resolve(null);
  }

  const worker = getOrCreateBotWorker();
  if (!worker) {
    const isH3 = bot.id === 'computer_minimax_h3_ultra' || bot.id.includes('_h3_');
    if (isH3 && bot.blunderChance === 0) {
      return computeH3BestMoveWasm(fen, {
        maxDepth: bot.depth,
        timeBudgetMs: bot.timeBudgetMs,
        priorPositionKeys,
      });
    }
    return Promise.resolve(computeBestBotMove(fen, bot, priorPositionKeys));
  }

  return new Promise((resolve) => {
    const reqId = nextRequestId++;
    let settled = false;

    const cleanup = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      // Terminate & reset busy worker so next game gets a fresh instant thread
      try {
        sharedWorker?.terminate();
      } catch {
        // ignore
      }
      sharedWorker = null;
      resolve(null);
    };

    const onMessage = (e: MessageEvent<BotWorkerResponse>) => {
      if (!e.data || e.data.id !== reqId || settled) return;
      settled = true;
      cleanup();
      if (e.data.error) {
        resolve(computeBestBotMove(fen, bot, priorPositionKeys));
      } else {
        resolve(e.data.move);
      }
    };

    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      sharedWorker = null;
      resolve(computeBestBotMove(fen, bot, priorPositionKeys));
    };

    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    signal?.addEventListener('abort', onAbort, { once: true });

    const req: BotWorkerRequest = { id: reqId, fen, bot, priorPositionKeys };
    worker.postMessage(req);
  });
}
