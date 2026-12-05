import React, { useMemo, useState } from 'react';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { Eraser, RotateCcw, Trash2, AlertCircle, Check } from 'lucide-react';
import { ChessPieceSvg } from './ChessPieces';
import { BOARD_THEMES, type BoardTheme, type PieceStyle } from '../types/chess';
import { STANDARD_START_FEN } from '../lib/chess960';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

export type EditorPiece = { type: PieceSymbol; color: Color };

const PIECE_PALETTE: EditorPiece[] = [
  { type: 'k', color: 'w' },
  { type: 'q', color: 'w' },
  { type: 'r', color: 'w' },
  { type: 'b', color: 'w' },
  { type: 'n', color: 'w' },
  { type: 'p', color: 'w' },
  { type: 'k', color: 'b' },
  { type: 'q', color: 'b' },
  { type: 'r', color: 'b' },
  { type: 'b', color: 'b' },
  { type: 'n', color: 'b' },
  { type: 'p', color: 'b' },
];

function emptyBoard(): (EditorPiece | null)[][] {
  return Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => null));
}

function boardFromFen(fen: string): (EditorPiece | null)[][] {
  const board = emptyBoard();
  try {
    const chess = new Chess(fen);
    const matrix = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = matrix[r][c];
        if (p) board[r][c] = { type: p.type, color: p.color };
      }
    }
  } catch {
    // leave empty
  }
  return board;
}

function boardToFen(
  board: (EditorPiece | null)[][],
  turn: Color,
  castling: string
): { fen: string; error: string | null } {
  const ranks: string[] = [];
  for (let r = 0; r < 8; r++) {
    let rank = '';
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) {
        empty += 1;
      } else {
        if (empty > 0) {
          rank += String(empty);
          empty = 0;
        }
        const letter = p.color === 'w' ? p.type.toUpperCase() : p.type.toLowerCase();
        rank += letter;
      }
    }
    if (empty > 0) rank += String(empty);
    ranks.push(rank);
  }

  const placement = ranks.join('/');
  const castleField = castling || '-';
  const fen = `${placement} ${turn} ${castleField} - 0 1`;

  try {
    const chess = new Chess(fen);
    const whiteKings = chess.board().flat().filter((p) => p?.type === 'k' && p.color === 'w').length;
    const blackKings = chess.board().flat().filter((p) => p?.type === 'k' && p.color === 'b').length;
    if (whiteKings !== 1 || blackKings !== 1) {
      return { fen, error: 'Position must have exactly one white king and one black king.' };
    }
    // Side to move cannot be already in checkmate/stalemate-only edge is ok; invalid if opponent left in check
    // chess.js load already rejects some illegal positions (e.g. both kings in check)
    return { fen: chess.fen(), error: null };
  } catch (err) {
    return {
      fen,
      error: err instanceof Error ? err.message : 'Invalid chess position.',
    };
  }
}

function computeDefaultCastling(board: (EditorPiece | null)[][]): string {
  // Only grant classical castling rights when kings/rooks sit on their home squares
  let rights = '';
  const wk = board[7][4]; // e1
  const bk = board[0][4]; // e8
  if (wk?.type === 'k' && wk.color === 'w') {
    if (board[7][7]?.type === 'r' && board[7][7]?.color === 'w') rights += 'K';
    if (board[7][0]?.type === 'r' && board[7][0]?.color === 'w') rights += 'Q';
  }
  if (bk?.type === 'k' && bk.color === 'b') {
    if (board[0][7]?.type === 'r' && board[0][7]?.color === 'b') rights += 'k';
    if (board[0][0]?.type === 'r' && board[0][0]?.color === 'b') rights += 'q';
  }
  return rights || '-';
}

interface CustomPositionEditorProps {
  valueFen?: string;
  onChange: (fen: string | null, meta: { valid: boolean; error: string | null; turn: Color }) => void;
  boardTheme?: BoardTheme;
  pieceStyle?: PieceStyle;
}

export const CustomPositionEditor: React.FC<CustomPositionEditorProps> = ({
  valueFen,
  onChange,
  boardTheme = 'classic',
  pieceStyle = 'neo',
}) => {
  const [board, setBoard] = useState<(EditorPiece | null)[][]>(() =>
    boardFromFen(valueFen || STANDARD_START_FEN)
  );
  const [selectedPiece, setSelectedPiece] = useState<EditorPiece | 'erase' | null>(null);
  const [turn, setTurn] = useState<Color>('w');
  const [castlingManual, setCastlingManual] = useState<string | null>(null);

  const castling = castlingManual ?? computeDefaultCastling(board);
  const validation = useMemo(() => boardToFen(board, turn, castling === '-' ? '' : castling), [board, turn, castling]);

  // Notify parent whenever board/turn changes
  React.useEffect(() => {
    onChange(validation.error ? null : validation.fen, {
      valid: !validation.error,
      error: validation.error,
      turn,
    });
  }, [validation.fen, validation.error, turn, onChange]);

  const theme = BOARD_THEMES[boardTheme] || BOARD_THEMES.classic;

  const placeOnSquare = (r: number, c: number) => {
    setBoard((prev) => {
      const next = prev.map((row) => row.slice());
      if (selectedPiece === 'erase') {
        next[r][c] = null;
      } else if (selectedPiece) {
        // Kings: ensure only one of each color
        if (selectedPiece.type === 'k') {
          for (let rr = 0; rr < 8; rr++) {
            for (let cc = 0; cc < 8; cc++) {
              const p = next[rr][cc];
              if (p?.type === 'k' && p.color === selectedPiece.color) {
                next[rr][cc] = null;
              }
            }
          }
        }
        // Toggle off if same piece already there
        const existing = next[r][c];
        if (
          existing &&
          existing.type === selectedPiece.type &&
          existing.color === selectedPiece.color
        ) {
          next[r][c] = null;
        } else {
          next[r][c] = { ...selectedPiece };
        }
      } else {
        // No palette selection: click removes piece
        next[r][c] = null;
      }
      return next;
    });
    setCastlingManual(null);
  };

  const resetStart = () => {
    setBoard(boardFromFen(STANDARD_START_FEN));
    setTurn('w');
    setCastlingManual(null);
    setSelectedPiece(null);
  };

  const clearBoard = () => {
    setBoard(emptyBoard());
    setCastlingManual(null);
  };

  const toggleCastle = (flag: 'K' | 'Q' | 'k' | 'q') => {
    const current = castling === '-' ? '' : castling;
    const next = current.includes(flag) ? current.replace(flag, '') : current + flag;
    // Keep KQkq order
    const ordered = (['K', 'Q', 'k', 'q'] as const).filter((f) => next.includes(f)).join('');
    setCastlingManual(ordered || '-');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Board */}
        <div className="w-full max-w-[360px] mx-auto lg:mx-0">
          <div
            className="w-full aspect-square grid grid-cols-8 grid-rows-8 rounded-[4px] overflow-hidden ring-1 ring-black/30 shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
            role="grid"
            aria-label="Custom position setup board"
          >
            {RANKS.map((rank, rIdx) =>
              FILES.map((file, fIdx) => {
                const piece = board[rIdx][fIdx];
                const isLight = (fIdx + rIdx) % 2 === 0;
                const sq = `${file}${rank}` as Square;
                const bg = isLight ? theme.light : theme.dark;
                const coordColor = isLight ? theme.coordLight : theme.coordDark;
                return (
                  <button
                    key={sq}
                    type="button"
                    onClick={() => placeOnSquare(rIdx, fIdx)}
                    style={{ backgroundColor: bg }}
                    className="relative flex items-center justify-center w-full h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#81B64C] cursor-pointer"
                    aria-label={`${sq}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ' empty'}`}
                  >
                    {fIdx === 0 && (
                      <span
                        style={{ color: coordColor }}
                        className="absolute top-0.5 left-0.5 text-[9px] font-display font-extrabold leading-none pointer-events-none"
                      >
                        {rank}
                      </span>
                    )}
                    {rIdx === 7 && (
                      <span
                        style={{ color: coordColor }}
                        className="absolute bottom-0.5 right-0.5 text-[9px] font-display font-extrabold leading-none pointer-events-none"
                      >
                        {file}
                      </span>
                    )}
                    {piece && (
                      <div className="w-[86%] h-[86%] flex items-center justify-center">
                        <ChessPieceSvg type={piece.type} color={piece.color} style={pieceStyle} />
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex-1 space-y-3 min-w-0">
          <div>
            <p className="text-xs font-bold text-stone-500 dark:text-[#9E9C98] mb-2 uppercase tracking-wider">
              Piece palette
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PIECE_PALETTE.map((p) => {
                const active =
                  selectedPiece &&
                  selectedPiece !== 'erase' &&
                  selectedPiece.type === p.type &&
                  selectedPiece.color === p.color;
                return (
                  <button
                    key={`${p.color}${p.type}`}
                    type="button"
                    onClick={() => setSelectedPiece(active ? null : p)}
                    title={`${p.color === 'w' ? 'White' : 'Black'} ${p.type.toUpperCase()}`}
                    className={`w-10 h-10 rounded-lg flex items-center justify-center border-2 transition-all cursor-pointer ${
                      active
                        ? 'border-[#81B64C] bg-[#81B64C]/15 ring-2 ring-[#81B64C]/30'
                        : 'border-[#DFDDD8] dark:border-[#3C3A37] bg-stone-50 dark:bg-[#1F1E1B] hover:border-stone-400'
                    }`}
                  >
                    <ChessPieceSvg type={p.type} color={p.color} style={pieceStyle} className="w-7 h-7" />
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setSelectedPiece(selectedPiece === 'erase' ? null : 'erase')}
                title="Eraser"
                className={`w-10 h-10 rounded-lg flex items-center justify-center border-2 transition-all cursor-pointer ${
                  selectedPiece === 'erase'
                    ? 'border-red-500 bg-red-500/15 ring-2 ring-red-500/30'
                    : 'border-[#DFDDD8] dark:border-[#3C3A37] bg-stone-50 dark:bg-[#1F1E1B] hover:border-stone-400'
                }`}
              >
                <Eraser className="w-4 h-4 text-stone-600 dark:text-[#C3C2C0]" />
              </button>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-[#9E9C98] mt-1.5">
              Select a piece, then tap squares to place. Tap again to remove. Eraser clears squares.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-stone-600 dark:text-[#C3C2C0]">Side to move:</span>
              <div className="inline-flex rounded-lg overflow-hidden border border-[#DFDDD8] dark:border-[#3C3A37]">
                <button
                  type="button"
                  onClick={() => setTurn('w')}
                  className={`px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    turn === 'w'
                      ? 'bg-[#81B64C] text-white'
                      : 'bg-stone-50 dark:bg-[#1F1E1B] text-stone-700 dark:text-[#C3C2C0]'
                  }`}
                >
                  White
                </button>
                <button
                  type="button"
                  onClick={() => setTurn('b')}
                  className={`px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    turn === 'b'
                      ? 'bg-[#81B64C] text-white'
                      : 'bg-stone-50 dark:bg-[#1F1E1B] text-stone-700 dark:text-[#C3C2C0]'
                  }`}
                >
                  Black
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-stone-600 dark:text-[#C3C2C0]">Castling:</span>
              {(['K', 'Q', 'k', 'q'] as const).map((flag) => {
                const on = (castling === '-' ? '' : castling).includes(flag);
                return (
                  <button
                    key={flag}
                    type="button"
                    onClick={() => toggleCastle(flag)}
                    className={`w-8 h-8 rounded-md text-xs font-extrabold cursor-pointer border ${
                      on
                        ? 'bg-[#81B64C] text-white border-[#81B64C]'
                        : 'bg-stone-50 dark:bg-[#1F1E1B] text-stone-500 border-[#DFDDD8] dark:border-[#3C3A37]'
                    }`}
                  >
                    {flag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={resetStart}
              className="px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 bg-stone-100 dark:bg-[#312F2C] text-stone-700 dark:text-[#C3C2C0] hover:bg-stone-200 dark:hover:bg-[#3C3A37] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Starting position
            </button>
            <button
              type="button"
              onClick={clearBoard}
              className="px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 bg-stone-100 dark:bg-[#312F2C] text-stone-700 dark:text-[#C3C2C0] hover:bg-stone-200 dark:hover:bg-[#3C3A37] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear board
            </button>
          </div>

          {validation.error ? (
            <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{validation.error}</span>
            </div>
          ) : (
            <div className="p-2.5 rounded-lg bg-[#81B64C]/12 border border-[#81B64C]/35 text-slate-800 dark:text-[#D5E8C0] text-xs flex items-start gap-2">
              <Check className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#81B64C]" />
              <span className="font-mono break-all">{validation.fen}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
