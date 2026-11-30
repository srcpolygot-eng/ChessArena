import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe,
  MessageCircle,
  Send,
  Smile,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { PlayerAvatar } from './PlayerAvatar';
import { useChessAudio } from '../contexts/ChessAudioContext';
import {
  getDirectChatRoomId,
  sendChatRoomMessage,
  subscribeChatRoom,
} from '../lib/firestoreService';
import {
  PLAYER_EMOJI_GROUPS,
  QUICK_CHAT_PHRASES,
  QUICK_PLAYER_EMOJIS,
} from '../lib/chatEmojis';
import type { ChatMessage, PublicProfile, UserPrivateProfile } from '../types/chess';

interface ChatViewProps {
  user: UserPrivateProfile;
  friends: PublicProfile[];
  onChallengeFriend?: (friend: PublicProfile) => void;
  onViewProfile?: (uid: string) => void;
}

function formatMessageTime(msg: ChatMessage): string {
  if (!msg.createdAt) return 'now';
  try {
    const date = msg.createdAt.toDate();
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const ChatView: React.FC<ChatViewProps> = ({
  user,
  friends,
  onChallengeFriend,
  onViewProfile,
}) => {
  const { playSound } = useChessAudio();
  const [selectedFriendUid, setSelectedFriendUid] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const prevCountRef = useRef<number>(0);

  const selectedFriend = useMemo(
    () => (selectedFriendUid ? friends.find((f) => f.uid === selectedFriendUid) ?? null : null),
    [friends, selectedFriendUid]
  );

  const activeRoomId = useMemo(
    () => (selectedFriend ? getDirectChatRoomId(user.uid, selectedFriend.uid) : 'lobby'),
    [selectedFriend, user.uid]
  );

  useEffect(() => {
    setChatError(null);
    prevCountRef.current = 0;
    const unsub = subscribeChatRoom(
      activeRoomId,
      (nextMessages) => {
        if (
          prevCountRef.current > 0 &&
          nextMessages.length > prevCountRef.current &&
          nextMessages[nextMessages.length - 1]?.senderId !== user.uid
        ) {
          playSound('notify');
        }
        prevCountRef.current = nextMessages.length;
        setMessages(nextMessages);
      },
      (err) => {
        setChatError(err.message || 'Unable to load chat messages.');
      }
    );
    return () => unsub();
  }, [activeRoomId, playSound, user.uid]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSend = async (overrideText?: string, emojiTag?: string) => {
    const textToSend = (overrideText ?? input).trim();
    if (!textToSend || sending) return;
    setSending(true);
    setChatError(null);
    try {
      await sendChatRoomMessage(activeRoomId, user, textToSend, emojiTag);
      if (!overrideText) {
        setInput('');
      }
      setShowEmojiMenu(false);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    setInput((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${emoji} `);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <MessageCircle className="w-7 h-7 text-[#81B64C]" />
            Player Chat
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-[#9E9C98] mt-1">
            Chat and send emojis with other players in the Arena Lobby or direct message your friends.
          </p>
        </div>
      </div>

      {/* Main Split Workspace: Channels/Friends (Left) + Chat Feed (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Channel & Friends List */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#262421] border border-[#DFDDD8] dark:border-[#3C3A37] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-stone-50 dark:bg-[#211F1C] border-b border-[#DFDDD8] dark:border-[#353330]">
            <p className="font-display text-xs font-extrabold uppercase tracking-wider text-stone-500 dark:text-[#9E9C98]">
              Channels &amp; Players
            </p>
          </div>

          <div className="p-2.5 space-y-1.5 flex-1 overflow-y-auto max-h-[540px]">
            {/* Global Lobby */}
            <button
              type="button"
              onClick={() => setSelectedFriendUid(null)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                !selectedFriend
                  ? 'bg-[#81B64C]/18 border border-[#81B64C]/45 text-slate-900 dark:text-white'
                  : 'hover:bg-stone-100 dark:hover:bg-[#312F2C] text-stone-700 dark:text-[#C3C2C0]'
              }`}
            >
              <div className="w-9 h-9 rounded-lg bg-[#81B64C]/20 text-[#81B64C] flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold truncate">Global Arena Lobby</p>
                <p className="text-[11px] text-stone-500 dark:text-[#9E9C98] truncate">
                  Open chat with all players
                </p>
              </div>
            </button>

            <div className="pt-2 pb-1 px-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-[#8B8985]">
              <Users className="w-3 h-3" />
              Direct Messages ({friends.length})
            </div>

            {friends.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-stone-400 dark:text-[#8B8985]">
                Add friends in Social / Friends to start private player-to-player chats.
              </div>
            ) : (
              friends.map((friend) => {
                const active = selectedFriendUid === friend.uid;
                return (
                  <button
                    key={friend.uid}
                    type="button"
                    onClick={() => setSelectedFriendUid(friend.uid)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#81B64C]/18 border border-[#81B64C]/45 text-slate-900 dark:text-white'
                        : 'hover:bg-stone-100 dark:hover:bg-[#312F2C] text-stone-700 dark:text-[#C3C2C0]'
                    }`}
                  >
                    <PlayerAvatar
                      src={friend.photoURL}
                      name={friend.displayName}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate">{friend.displayName}</p>
                      <p className="text-[11px] font-mono text-stone-500 dark:text-[#9E9C98] truncate">
                        @{friend.username} · {friend.rating}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Chat Panel */}
        <section className="lg:col-span-8 bg-white dark:bg-[#262421] border border-[#DFDDD8] dark:border-[#3C3A37] rounded-xl overflow-hidden flex flex-col min-h-[540px]">
          {/* Room Header */}
          <div className="px-4 py-3 bg-stone-50 dark:bg-[#211F1C] border-b border-[#DFDDD8] dark:border-[#353330] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {selectedFriend ? (
                <>
                  <PlayerAvatar
                    src={selectedFriend.photoURL}
                    name={selectedFriend.displayName}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onViewProfile?.(selectedFriend.uid)}
                      className="font-display text-sm font-extrabold text-slate-900 dark:text-white hover:text-[#81B64C] transition-colors truncate cursor-pointer block"
                    >
                      {selectedFriend.displayName}
                    </button>
                    <p className="text-[11px] font-mono text-stone-500 dark:text-[#9E9C98] truncate">
                      @{selectedFriend.username} · {selectedFriend.rating} Elo
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-8 h-8 rounded-lg bg-[#81B64C]/20 text-[#81B64C] flex items-center justify-center shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      Global Arena Lobby
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-[#9E9C98] truncate">
                      Real players only · Emojis enabled
                    </p>
                  </div>
                </>
              )}
            </div>

            {selectedFriend && onChallengeFriend && (
              <button
                type="button"
                onClick={() => onChallengeFriend(selectedFriend)}
                className="px-3 py-1.5 rounded-lg btn-chess-primary text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5" />
                Challenge
              </button>
            )}
          </div>

          {/* Messages Feed */}
          <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[380px] bg-stone-50/40 dark:bg-[#1B1A17]">
            {chatError && (
              <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-300 text-xs">
                {chatError}
              </div>
            )}

            {messages.length === 0 ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6 text-stone-400 dark:text-[#8B8985] space-y-2">
                <MessageCircle className="w-8 h-8 opacity-40" />
                <p className="text-sm font-semibold">No messages yet</p>
                <p className="text-xs max-w-xs">
                  Say hello or send a quick emoji reaction below to start the conversation!
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = msg.senderId === user.uid;
                const isPureEmoji = Boolean(msg.emoji && msg.text === msg.emoji);

                return (
                  <div
                    key={msg.id}
                    className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isMe && (
                      <PlayerAvatar
                        src={msg.senderPhotoURL}
                        name={msg.senderDisplayName}
                        size="xs"
                      />
                    )}
                    <div className={`max-w-[78%] space-y-0.5 ${isMe ? 'items-end' : 'items-start'} flex flex-col`}>
                      <div className="flex items-center gap-1.5 text-[10px] text-stone-400 dark:text-[#8B8985] px-1">
                        <span className="font-bold">{isMe ? 'You' : msg.senderDisplayName}</span>
                        <span>·</span>
                        <span className="tabular-nums">{formatMessageTime(msg)}</span>
                      </div>
                      <div
                        className={`px-3 py-2 rounded-2xl break-words ${
                          isPureEmoji
                            ? 'text-3xl bg-transparent px-1 py-0.5'
                            : isMe
                            ? 'bg-[#81B64C] text-white rounded-br-sm text-xs sm:text-sm'
                            : 'bg-white dark:bg-[#2B2926] border border-[#DFDDD8] dark:border-[#3C3A37] text-slate-800 dark:text-[#EEEDEB] rounded-bl-sm text-xs sm:text-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={listEndRef} />
          </div>

          {/* Quick Emoji Reactions & Phrases Bar (Other Players Only) */}
          <div className="px-3.5 py-2 bg-stone-50 dark:bg-[#211F1C] border-t border-[#DFDDD8] dark:border-[#353330] flex items-center gap-1.5 overflow-x-auto">
            {QUICK_PLAYER_EMOJIS.map((item) => (
              <button
                key={item.emoji}
                type="button"
                disabled={sending}
                onClick={() => void handleSend(item.emoji, item.emoji)}
                title={`Send ${item.label}`}
                className="px-2 py-1 rounded-lg bg-white dark:bg-[#2B2926] hover:bg-[#81B64C]/20 border border-[#DFDDD8] dark:border-[#3C3A37] text-base leading-none transition-transform hover:scale-110 cursor-pointer shrink-0"
              >
                {item.emoji}
              </button>
            ))}
            <span className="w-px h-5 bg-[#DFDDD8] dark:bg-[#3C3A37] mx-1 shrink-0" />
            {QUICK_CHAT_PHRASES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                disabled={sending}
                onClick={() => void handleSend(phrase)}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#2B2926] hover:bg-[#81B64C]/15 border border-[#DFDDD8] dark:border-[#3C3A37] text-[11px] font-semibold text-stone-700 dark:text-[#D7D5D0] whitespace-nowrap cursor-pointer shrink-0 transition-colors"
              >
                {phrase}
              </button>
            ))}
          </div>

          {/* Input & Expandable Emoji Picker */}
          <div className="relative p-3 bg-white dark:bg-[#262421] border-t border-[#DFDDD8] dark:border-[#353330]">
            {showEmojiMenu && (
              <div className="absolute left-3 right-3 bottom-full mb-2 p-3 rounded-xl bg-white dark:bg-[#1F1E1B] border border-[#DFDDD8] dark:border-[#3C3A37] shadow-2xl z-20 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-[#9E9C98]">
                    Player Emojis
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowEmojiMenu(false)}
                    className="p-0.5 text-stone-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    aria-label="Close emoji picker"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {PLAYER_EMOJI_GROUPS.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <p className="text-[10px] font-bold text-stone-400 dark:text-[#8B8985]">
                      {group.title}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {group.emojis.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleInsertEmoji(emoji)}
                          className="w-8 h-8 rounded-lg hover:bg-stone-100 dark:hover:bg-[#312F2C] text-lg flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="flex items-center gap-2"
            >
              <button
                type="button"
                onClick={() => setShowEmojiMenu((v) => !v)}
                aria-label="Toggle emoji picker"
                title="Insert emoji"
                className={`p-2 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                  showEmojiMenu
                    ? 'bg-[#81B64C]/20 border-[#81B64C]/50 text-[#81B64C]'
                    : 'bg-stone-100 dark:bg-[#1F1E1B] border-[#DFDDD8] dark:border-[#3C3A37] text-stone-500 dark:text-[#9E9C98] hover:text-[#81B64C]'
                }`}
              >
                <Smile className="w-4 h-4" />
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={400}
                placeholder={
                  selectedFriend
                    ? `Message @${selectedFriend.username}...`
                    : 'Message Global Arena Lobby...'
                }
                className="flex-1 px-3 py-2 rounded-lg bg-stone-100 dark:bg-[#1F1E1B] border border-[#DFDDD8] dark:border-[#3C3A37] text-xs sm:text-sm text-slate-900 dark:text-white placeholder-stone-400 dark:placeholder-[#787570] focus:outline-none focus:border-[#81B64C]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="px-3.5 py-2 rounded-lg btn-chess-primary text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
};
