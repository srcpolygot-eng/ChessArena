import fs from 'node:fs/promises';
import path from 'node:path';

const wasmBytes = await fs.readFile('public/engine/minimax-h3-ultra.wasm');
const mod = await WebAssembly.instantiate(wasmBytes, {
  env: { now_ms: () => performance.now() }
});
const exp = mod.instance.exports;
exp.h3_init();

console.log('WASM instantiated successfully!');

// Test perft startpos depth 4
const ioPtr = exp.h3_get_io_ptr();
const mem = new Uint8Array(exp.memory.buffer);

function writeStr(str) {
  const enc = new TextEncoder().encode(str);
  mem.set(enc, ioPtr);
  mem[ioPtr + enc.length] = 0;
}
function readStr(len) {
  return new TextDecoder().decode(mem.subarray(ioPtr, ioPtr + len));
}

writeStr('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
const p4 = exp.h3_perft(4);
console.log('Startpos Perft(4):', p4, '(expected 197281)');
if (Number(p4) !== 197281) throw new Error('Perft mismatch!');

// Test search
writeStr('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
const t0 = performance.now();
const outLen = exp.h3_search(12, 500, 0, 18);
const t1 = performance.now();
const res = readStr(outLen);
console.log('Startpos Search output:', res);
console.log('Elapsed wall ms:', (t1 - t0).toFixed(1));

// Test tactical puzzle: Scholar's mate mate-in-1
writeStr('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4');
const outM1 = exp.h3_search(8, 200, 0, 18);
const resM1 = readStr(outM1);
console.log('Mate-in-1 search output:', resM1);
if (!resM1.startsWith('h5f7')) throw new Error('Failed mate-in-1!');

console.log('BENCHMARK PASSED!');
