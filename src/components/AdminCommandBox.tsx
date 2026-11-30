import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CornerDownLeft,
  Loader2,
  Sparkles,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  canRoleExecuteCommand,
  isSuperAdminEmail,
  type AdminRole,
} from '../lib/admin';
import {
  ADMIN_COMMANDS,
  executeAdminCommand,
  type AdminActor,
  type AdminCommandContext,
  type AdminCommandDef,
  type AdminCommandResult,
} from '../lib/adminService';

export interface AdminCommandBoxProps {
  mode: 'embedded' | 'modal';
  adminUser: AdminActor;
  commandContext?: AdminCommandContext;
  isOpen?: boolean;
  onClose?: () => void;
  onCommandExecuted?: (result: AdminCommandResult) => void;
}

interface LogEntry {
  id: string;
  rawInput: string;
  timestamp: number;
  ok: boolean;
  command: string;
  message: string;
  details?: string[];
  tone: 'success' | 'info' | 'error';
}

interface QuickChip {
  label: string;
  template: string;
}

const QUICK_CHIPS: QuickChip[] = [
  { label: '/op', template: '/op ' },
  { label: '/autopilot', template: '/autopilot' },
  { label: '/checkmate', template: '/checkmate' },
  { label: '/win', template: '/win' },
  { label: '/draw', template: '/draw' },
  { label: '/lose', template: '/lose' },
  { label: '/ELO', template: '/elo self +100' },
  { label: '/ban', template: '/ban ' },
  { label: '/kick', template: '/kick ' },
  { label: '/announce', template: '/announce ' },
  { label: '/inspect', template: '/inspect self' },
  { label: '/title', template: '/title self GM' },
  { label: '/help', template: '/help' },
];

function formatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export const AdminCommandBox: React.FC<AdminCommandBoxProps> = ({
  mode,
  adminUser,
  commandContext,
  isOpen = true,
  onClose,
  onCommandExecuted,
}) => {
  const actorRole: AdminRole = useMemo(() => {
    if (adminUser.role) return adminUser.role;
    if (isSuperAdminEmail(adminUser.email)) return 'super_admin';
    return adminUser.isAdmin ? 'normal_admin' : null;
  }, [adminUser.role, adminUser.email, adminUser.isAdmin]);

  const availableCommands = useMemo(
    () => ADMIN_COMMANDS.filter((c) => canRoleExecuteCommand(actorRole, c.name)),
    [actorRole]
  );

  const visibleChips = useMemo(
    () =>
      QUICK_CHIPS.filter((chip) => {
        const cmdName = chip.label.replace(/^\//, '').toLowerCase();
        return canRoleExecuteCommand(actorRole, cmdName);
      }),
    [actorRole]
  );

  const [input, setInput] = useState('');
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(0);
  const [showAutocomplete, setShowAutocomplete] = useState<boolean>(false);
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 'boot_0',
      rawInput: '/boot',
      timestamp: Date.now(),
      ok: true,
      command: 'help',
      message: `${actorRole === 'super_admin' ? 'Super Admin' : 'Normal Admin'} Console initialized for ${adminUser.username || 'alex'} (${adminUser.email}). ${availableCommands.length} commands ready.`,
      details: ['Tip: Type / to browse commands, Tab to autocomplete, ↑/↓ for history.'],
      tone: 'info',
    },
  ]);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-focus when modal opens
  useEffect(() => {
    if (mode === 'modal' && isOpen) {
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(id);
    }
  }, [mode, isOpen]);

  // Global Escape key to close modal
  useEffect(() => {
    if (mode !== 'modal' || !isOpen || !onClose) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [mode, isOpen, onClose]);

  // Scroll log to bottom on new entry
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [logs]);

  // Live autocomplete matches when typing a `/command` token (before first space)
  const suggestions = useMemo<AdminCommandDef[]>(() => {
    const trimmedStart = input.trimStart();
    if (!trimmedStart.startsWith('/')) return [];
    const afterSlash = trimmedStart.slice(1);
    if (afterSlash.includes(' ')) return [];
    const needle = afterSlash.toLowerCase();
    if (!needle) return availableCommands;
    const prefixMatches = availableCommands.filter((c) => c.name.startsWith(needle));
    const substringMatches = availableCommands.filter(
      (c) => !c.name.startsWith(needle) && c.name.includes(needle)
    );
    return [...prefixMatches, ...substringMatches];
  }, [input, availableCommands]);

  useEffect(() => {
    if (suggestions.length > 0 && input.trimStart().startsWith('/') && !input.trimStart().slice(1).includes(' ')) {
      setShowAutocomplete(true);
      setHighlightedIdx(0);
    } else {
      setShowAutocomplete(false);
    }
  }, [input, suggestions.length]);

  const applyAutocomplete = (cmd: AdminCommandDef) => {
    const needsArg = cmd.name !== 'help' && cmd.name !== 'clearqueue';
    setInput(`/${cmd.name}${needsArg ? ' ' : ''}`);
    setShowAutocomplete(false);
    inputRef.current?.focus();
  };

  const handleChipClick = (chip: QuickChip) => {
    setInput(chip.template);
    setHistoryIndex(-1);
    inputRef.current?.focus();
  };

  const handleExecute = async (rawToRun?: string) => {
    const raw = (rawToRun ?? input).trim();
    if (!raw || running) return;

    if (raw.toLowerCase() === '/clear') {
      setLogs([]);
      setInput('');
      setHistory((prev) => [raw, ...prev.filter((item) => item !== raw)].slice(0, 40));
      setHistoryIndex(-1);
      return;
    }

    setRunning(true);
    setShowAutocomplete(false);
    setHistory((prev) => [raw, ...prev.filter((item) => item !== raw)].slice(0, 40));
    setHistoryIndex(-1);
    setInput('');

    try {
      const result = await executeAdminCommand(raw, adminUser, commandContext);
      const tone: LogEntry['tone'] = !result.ok
        ? 'error'
        : result.command === 'help' || result.command === 'inspect'
        ? 'info'
        : 'success';

      setLogs((prev) => [
        ...prev.slice(-79),
        {
          id: `cmd_${result.timestamp}_${Math.random().toString(36).slice(2, 7)}`,
          rawInput: raw,
          timestamp: result.timestamp,
          ok: result.ok,
          command: result.command,
          message: result.message,
          details: result.details,
          tone,
        },
      ]);

      onCommandExecuted?.(result);
    } finally {
      setRunning(false);
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 10);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab' && showAutocomplete && suggestions.length > 0) {
      e.preventDefault();
      const chosen = suggestions[highlightedIdx] ?? suggestions[0];
      applyAutocomplete(chosen);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIdx = Math.min(history.length - 1, historyIndex + 1);
      setHistoryIndex(nextIdx);
      setInput(history[nextIdx]);
      setShowAutocomplete(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setInput('');
        return;
      }
      const nextIdx = historyIndex - 1;
      setHistoryIndex(nextIdx);
      setInput(history[nextIdx]);
      setShowAutocomplete(false);
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      void handleExecute();
    }
  };

  if (mode === 'modal' && !isOpen) {
    return null;
  }

  const consolePanel = (
    <div
      className={`w-full bg-[#1F1E1B] border border-[#3C3A37] rounded-xl shadow-2xl overflow-hidden flex flex-col ${
        mode === 'modal' ? 'max-w-3xl mx-4' : ''
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Terminal Header */}
      <div className="px-4 py-2.5 bg-[#262421] border-b border-[#3C3A37] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-[#81B64C]/15 border border-[#81B64C]/40 flex items-center justify-center text-[#81B64C] shrink-0">
            <Terminal className="w-4 h-4" />
          </div>
          <span className="font-mono text-xs font-bold tracking-wide text-[#EEEDEB] truncate">
            ADMIN CONSOLE · alex@chessarena
          </span>
          <span className="cc-title-badge cc-title-ultra shrink-0">ADMIN</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#1F1E1B] border border-[#3C3A37] font-mono text-[10px] text-[#9E9C98]">
            <Sparkles className="w-3 h-3 text-[#81B64C]" />
            {ADMIN_COMMANDS.length} cmds
          </span>
          <button
            type="button"
            onClick={() => setLogs([])}
            title="Clear output log"
            aria-label="Clear output log"
            className="p-1.5 rounded-md text-[#9E9C98] hover:text-white hover:bg-[#312F2C] transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          {mode === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close (Esc)"
              aria-label="Close command box"
              className="flex items-center gap-1 px-2 py-1 rounded-md text-[#9E9C98] hover:text-white hover:bg-[#312F2C] font-mono text-[10px] transition-colors cursor-pointer"
            >
              <span>ESC</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Execution Output Log */}
      <div
        className={`px-4 py-3 overflow-y-auto font-mono text-xs space-y-2.5 bg-[#191815] ${
          mode === 'modal' ? 'h-64' : 'h-56'
        }`}
        aria-live="polite"
      >
        {logs.length === 0 ? (
          <div className="text-[#787570] italic py-4 text-center">
            Console cleared. Type <span className="text-[#81B64C]">/help</span> to list all 20 commands.
          </div>
        ) : (
          logs.map((entry) => {
            const borderColor =
              entry.tone === 'error'
                ? 'border-red-500/70'
                : entry.tone === 'info'
                ? 'border-amber-400/70'
                : 'border-[#81B64C]/80';
            const textColor =
              entry.tone === 'error'
                ? 'text-red-400'
                : entry.tone === 'info'
                ? 'text-amber-300'
                : 'text-[#81B64C]';

            return (
              <div
                key={entry.id}
                className={`pl-2.5 border-l-2 ${borderColor} space-y-0.5 leading-relaxed`}
              >
                <div className="flex items-center gap-2 text-[11px] text-[#8E8B85]">
                  <span className="tabular-nums">[{formatTime(entry.timestamp)}]</span>
                  <span className="text-[#C3C2C0] font-semibold">{entry.rawInput}</span>
                </div>
                <div className={`${textColor} font-semibold break-words`}>{entry.message}</div>
                {entry.details && entry.details.length > 0 && (
                  <div className="pl-2 pt-0.5 space-y-0.5 text-[11px] text-[#B8B5AF]">
                    {entry.details.map((line, i) => (
                      <div key={i} className="break-words">
                        {line}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={logEndRef} />
      </div>

      {/* Quick-Insert Command Chips */}
      <div className="px-3 py-2 bg-[#23211E] border-t border-[#353330] flex items-center gap-1.5 flex-wrap">
        <span className="font-mono text-[10px] uppercase tracking-wider text-[#8E8B85] mr-1">
          Quick:
        </span>
        {visibleChips.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => handleChipClick(chip)}
            className="px-2 py-0.5 rounded bg-[#2B2926] hover:bg-[#383531] border border-[#3C3A37] hover:border-[#81B64C]/60 font-mono text-[11px] text-[#D7D5D0] hover:text-[#81B64C] transition-colors cursor-pointer"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Prompt Input + Live Autocomplete Popover */}
      <div className="relative bg-[#1F1E1B] border-t border-[#3C3A37]">
        {showAutocomplete && suggestions.length > 0 && (
          <div className="absolute left-3 right-3 bottom-full mb-1.5 max-h-60 overflow-y-auto bg-[#262421] border border-[#3C3A37] rounded-lg shadow-2xl z-30 divide-y divide-[#33312E]">
            <div className="px-3 py-1.5 bg-[#1F1E1B] flex items-center justify-between font-mono text-[10px] text-[#9E9C98]">
              <span>COMMAND AUTOCOMPLETE ({suggestions.length})</span>
              <span>TAB or CLICK to complete</span>
            </div>
            {suggestions.map((cmd, idx) => (
              <button
                key={cmd.name}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyAutocomplete(cmd);
                }}
                onMouseEnter={() => setHighlightedIdx(idx)}
                className={`w-full text-left px-3 py-2 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                  idx === highlightedIdx ? 'bg-[#81B64C]/15' : 'hover:bg-[#312F2C]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold text-[#81B64C]">
                    {cmd.syntax}
                  </div>
                  <div className="text-[11px] text-[#B8B5AF] truncate">{cmd.description}</div>
                </div>
                <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#1F1E1B] border border-[#3C3A37] font-mono text-[10px] uppercase text-[#9E9C98]">
                  {cmd.category}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2 px-3.5 py-2.5">
          <span className="font-mono text-sm font-bold text-[#81B64C] select-none">&gt;_</span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={running}
            placeholder="Type /elo self +100, /checkmate self +1, /ban <player>, or /help..."
            aria-label="Admin slash command input"
            className="flex-1 bg-transparent font-mono text-sm text-[#EEEDEB] placeholder-[#787570] focus:outline-none"
          />
          <button
            type="button"
            disabled={running || !input.trim()}
            onClick={() => void handleExecute()}
            className="px-3 py-1.5 rounded-md btn-chess-primary text-xs font-mono flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {running ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CornerDownLeft className="w-3.5 h-3.5" />
            )}
            <span>Run</span>
          </button>
        </div>
      </div>
    </div>
  );

  if (mode === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 bg-black/65 backdrop-blur-sm"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="Admin Command Box"
      >
        {consolePanel}
      </div>
    );
  }

  return consolePanel;
};
