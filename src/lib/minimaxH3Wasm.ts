import { Chess } from 'chess.js';
import { computeG2BestMove } from './minimaxG2Engine';

export interface H3SearchOptions {
  maxDepth?: number;
  timeBudgetMs?: number;
  priorPositionKeys?: string[];
  contemptCp?: number;
}

export interface H3SearchStats {
  uci: string;
  scoreCp: number;
  depth: number;
  nodes: number;
  seldepth: number;
  elapsedMs: number;
}

interface H3WasmExports {
  memory: WebAssembly.Memory;
  h3_init: () => void;
  h3_clear_tt: () => void;
  h3_get_io_ptr: () => number;
  h3_eval_fen: () => number;
  h3_perft: (depth: number) => bigint;
  h3_search: (
    maxDepth: number,
    timeBudgetMs: number,
    priorCount: number,
    contemptCp: number
  ) => number;
}

const WASM_PUBLIC_PATH = '/engine/minimax-h3-ultra.wasm';
const IO_BUF_CAPACITY = 32700;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

let instancePromise: Promise<H3WasmExports> | null = null;
let cachedExports: H3WasmExports | null = null;
let lastStats: H3SearchStats | null = null;

function isNodeRuntime(): boolean {
  return typeof process !== 'undefined' && Boolean(process.versions?.node) && typeof window === 'undefined';
}

function getNowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function extractInstance(
  result: WebAssembly.Instance | WebAssembly.WebAssemblyInstantiatedSource
): WebAssembly.Instance {
  if ('instance' in result && (result as { instance?: unknown }).instance) {
    return (result as { instance: WebAssembly.Instance }).instance;
  }
  return result as WebAssembly.Instance;
}

async function instantiateH3Wasm(): Promise<H3WasmExports> {
  const imports: WebAssembly.Imports = {
    env: {
      now_ms: getNowMs,
    },
  };

  let instance: WebAssembly.Instance;

  if (isNodeRuntime()) {
    const fs = await import('node:fs/promises');
    const path = await import('node:path');
    const url = await import('node:url');
    const candidatePaths = [
      path.resolve(process.cwd(), 'public/engine/minimax-h3-ultra.wasm'),
      path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../public/engine/minimax-h3-ultra.wasm'),
    ];
    let bytes: Uint8Array | null = null;
    let lastErr: unknown = null;
    for (const p of candidatePaths) {
      try {
        bytes = await fs.readFile(p);
        break;
      } catch (err) {
        lastErr = err;
      }
    }
    if (!bytes) {
      throw lastErr instanceof Error ? lastErr : new Error('Unable to read minimax-h3-ultra.wasm');
    }
    const result = await WebAssembly.instantiate(bytes, imports);
    instance = extractInstance(result);
  } else {
    const url =
      typeof self !== 'undefined' && typeof self.location?.origin === 'string' && self.location.origin !== 'null'
        ? `${self.location.origin}${WASM_PUBLIC_PATH}`
        : WASM_PUBLIC_PATH;

    if (typeof WebAssembly.instantiateStreaming === 'function') {
      try {
        const streamResult = await WebAssembly.instantiateStreaming(fetch(url), imports);
        instance = streamResult.instance;
      } catch {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Failed to fetch ${WASM_PUBLIC_PATH}: ${res.status}`);
        const buf = await res.arrayBuffer();
        const result = await WebAssembly.instantiate(buf, imports);
        instance = extractInstance(result);
      }
    } else {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Failed to fetch ${WASM_PUBLIC_PATH}: ${res.status}`);
      const buf = await res.arrayBuffer();
      const result = await WebAssembly.instantiate(buf, imports);
      instance = extractInstance(result);
    }
  }

  const exports = instance.exports as unknown as H3WasmExports;
  exports.h3_init();
  cachedExports = exports;
  return exports;
}

export function preloadH3Wasm(): Promise<H3WasmExports> {
  if (cachedExports) return Promise.resolve(cachedExports);
  if (!instancePromise) {
    instancePromise = instantiateH3Wasm().catch((err) => {
      instancePromise = null;
      throw err;
    });
  }
  return instancePromise;
}

export function getCachedH3Exports(): H3WasmExports | null {
  return cachedExports;
}

export function getLastH3SearchStats(): H3SearchStats | null {
  return lastStats;
}

export async function clearH3TranspositionTable(): Promise<void> {
  const exports = await preloadH3Wasm();
  exports.h3_clear_tt();
}

function fenPositionKey(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.length >= 4 ? `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}` : fen.trim();
}

function writeIoString(exports: H3WasmExports, text: string): number {
  const ptr = exports.h3_get_io_ptr();
  const encoded = textEncoder.encode(text);
  const len = Math.min(encoded.length, IO_BUF_CAPACITY);
  const view = new Uint8Array(exports.memory.buffer, ptr, IO_BUF_CAPACITY + 8);
  view.set(encoded.subarray(0, len), 0);
  view[len] = 0;
  return ptr;
}

function readIoString(exports: H3WasmExports, length: number): string {
  const ptr = exports.h3_get_io_ptr();
  const safeLen = Math.max(0, Math.min(length, IO_BUF_CAPACITY));
  const view = new Uint8Array(exports.memory.buffer, ptr, safeLen);
  return textDecoder.decode(view);
}

function executeH3SearchWithExports(
  exports: H3WasmExports,
  fen: string,
  options: H3SearchOptions = {}
): { from: string; to: string; promotion?: string } | null {
  const rootKey = fenPositionKey(fen);
  const rawPrior = options.priorPositionKeys ?? [];
  const filteredPrior: string[] = [];

  for (let i = 0; i < rawPrior.length; i++) {
    const p = rawPrior[i];
    if (!p) continue;
    // MatchArena & PassAndPlayArena often append the current live position as the last entry
    if (i === rawPrior.length - 1 && fenPositionKey(p) === rootKey) {
      continue;
    }
    filteredPrior.push(p.trim());
  }

  // Keep only the last 96 prior halfmoves so buffer stays compact and strictly inside 32KB
  const tailPrior = filteredPrior.length > 96 ? filteredPrior.slice(-96) : filteredPrior;
  const lines = [fen.trim()];
  let totalBytes = lines[0].length + 2;
  const acceptedPrior: string[] = [];

  for (let i = tailPrior.length - 1; i >= 0; i--) {
    const line = tailPrior[i];
    if (totalBytes + line.length + 1 >= IO_BUF_CAPACITY) break;
    acceptedPrior.push(line);
    totalBytes += line.length + 1;
  }
  acceptedPrior.reverse();

  const payload = acceptedPrior.length > 0 ? `${lines[0]}\n${acceptedPrior.join('\n')}` : lines[0];
  writeIoString(exports, payload);

  const maxDepth = Math.max(1, Math.min(48, Math.round(options.maxDepth ?? 24)));
  const timeBudgetMs = Math.max(20, Math.round(options.timeBudgetMs ?? 1200));
  const contemptCp = Math.round(options.contemptCp ?? 18);

  const outLen = exports.h3_search(maxDepth, timeBudgetMs, acceptedPrior.length, contemptCp);
  const out = readIoString(exports, outLen).trim();
  const parts = out.split(/\s+/);
  const uci = parts[0] || '0000';

  if (parts.length >= 6) {
    lastStats = {
      uci,
      scoreCp: Number.parseInt(parts[1], 10) || 0,
      depth: Number.parseInt(parts[2], 10) || 0,
      nodes: Number.parseInt(parts[3], 10) || 0,
      seldepth: Number.parseInt(parts[4], 10) || 0,
      elapsedMs: Number.parseInt(parts[5], 10) || 1,
    };
  }

  if (!uci || uci === '0000' || uci.length < 4) {
    return null;
  }

  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci.slice(4, 5) : undefined;

  try {
    const chess = new Chess(fen);
    const legal = chess.moves({ verbose: true });
    const match = legal.find(
      (m) => m.from === from && m.to === to && (!promotion || m.promotion === promotion)
    );
    if (match) {
      return { from: match.from, to: match.to, promotion: match.promotion };
    }
  } catch {
    // Ignore illegal FEN parse errors
  }

  return computeG2BestMove(fen, {
    maxDepth: 16,
    timeBudgetMs: Math.min(900, timeBudgetMs),
    evalNoise: 0,
    priorPositionKeys: options.priorPositionKeys,
  });
}

/**
 * Synchronous wrapper when the WASM module is already warmed up in memory;
 * returns null if WASM has not finished loading yet.
 */
export function computeH3BestMoveSync(
  fen: string,
  options: H3SearchOptions = {}
): { from: string; to: string; promotion?: string } | null {
  if (!cachedExports) return null;
  return executeH3SearchWithExports(cachedExports, fen, options);
}

/**
 * Runs the C++20 SIMD128 WebAssembly NNUE search engine (MiniMax H3 Ultra).
 */
export async function computeH3BestMoveWasm(
  fen: string,
  options: H3SearchOptions = {}
): Promise<{ from: string; to: string; promotion?: string } | null> {
  try {
    const exports = await preloadH3Wasm();
    return executeH3SearchWithExports(exports, fen, options);
  } catch {
    return computeG2BestMove(fen, {
      maxDepth: 16,
      timeBudgetMs: Math.min(1000, options.timeBudgetMs ?? 1000),
      evalNoise: 0,
      priorPositionKeys: options.priorPositionKeys,
    });
  }
}

export async function evaluateH3PositionWasm(fen: string): Promise<number> {
  const exports = await preloadH3Wasm();
  writeIoString(exports, fen.trim());
  return exports.h3_eval_fen();
}
