import React, { useState } from 'react';
import { motion } from 'motion/react';
import { MessageSquare, Heart, Skull, Flame, ShieldAlert, Award, MoreVertical, Trash2, ShieldCheck, Pin, EyeOff, Clipboard, AlertOctagon } from 'lucide-react';
import { Post, ReactionType } from '../types';
import { getAvatarStyle, AnonymousUser } from '../lib/nameGenerator';

interface PostCardProps {
  post: Post;
  currentUser: AnonymousUser;
  isAdminMode: boolean;
  adminPassword?: string;
  onPostReacted: (postId: string, updatedReactions: Record<ReactionType, number>, userReaction: ReactionType | null) => void;
  onCommentsToggle: (post: Post) => void;
  onPostDeleted?: (postId: string) => void;
  onPostUpdated?: (updatedPost: Post) => void;
}

const REACTION_EMOJIS: Record<ReactionType, { emoji: string; label: string; activeColor: string }> = {
  fire: { emoji: '🔥', label: 'lit', activeColor: 'text-orange-500 bg-orange-500/10 border-orange-500/30' },
  clown: { emoji: '🤡', label: 'clown', activeColor: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30' },
  skull: { emoji: '💀', label: 'skull', activeColor: 'text-gray-300 bg-gray-300/10 border-gray-300/30' },
  alien: { emoji: '👽', label: 'alien', activeColor: 'text-[#39ff14] bg-[#39ff14]/10 border-[#39ff14]/30' },
  heart: { emoji: '💖', label: 'love', activeColor: 'text-[#ff007f] bg-[#ff007f]/10 border-[#ff007f]/30' }
};

export default function PostCard({ 
  post, 
  currentUser, 
  isAdminMode, 
  adminPassword,
  onPostReacted, 
  onCommentsToggle,
  onPostDeleted,
  onPostUpdated
}: PostCardProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [hasReported, setHasReported] = useState(post.reporterIds?.includes(currentUser.userId) || false);
  const [reportResult, setReportResult] = useState('');
  const [adminActionLoading, setAdminActionLoading] = useState(false);

  const styleSettings = getAvatarStyle(post.authorAvatar);
  const currentReaction = post.userReactions?.[currentUser.userId] || null;

  // React action
  const handleReact = async (type: ReactionType) => {
    try {
      const response = await fetch(`/api/posts/${post.id}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reactionType: type, userId: currentUser.userId })
      });
      if (response.ok) {
        const data = await response.json();
        onPostReacted(post.id, data.reactions, data.userReaction);
      }
    } catch (e) {
      console.error("Failed to register reaction", e);
    }
  };

  // Report action
  const handleReport = async () => {
    if (hasReported) return;
    setIsReporting(true);
    try {
      const response = await fetch(`/api/posts/${post.id}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.userId })
      });
      if (response.ok) {
        setHasReported(true);
        setReportResult('Reported successfully');
        setTimeout(() => {
          setReportResult('');
          setShowMenu(false);
        }, 2000);
      } else {
        const data = await response.json();
        setReportResult(data.error || 'Report failed');
      }
    } catch (err) {
      setReportResult('Error reporting');
    } finally {
      setIsReporting(false);
    }
  };

  // Copy shareable code
  const handleCopy = () => {
    navigator.clipboard.writeText(`${window.location.origin}/?post=${post.id}`);
    setReportResult('Link copied!');
    setTimeout(() => {
      setReportResult('');
      setShowMenu(false);
    }, 2000);
  };

  // --- ADMIN ACTIONS ---
  
  const handleAdminTogglePin = async () => {
    if (!adminPassword) return;
    setAdminActionLoading(true);
    try {
      const response = await fetch(`/api/admin/posts/${post.id}/pin`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword
        }
      });
      if (response.ok) {
        const data = await response.json();
        if (onPostUpdated) {
          onPostUpdated({ ...post, isPinned: !post.isPinned });
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setAdminActionLoading(false);
    }
  };

  const handleAdminToggleHide = async () => {
    if (!adminPassword) return;
    setAdminActionLoading(true);
    try {
      const response = await fetch(`/api/admin/posts/${post.id}/hide`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword
        }
      });
      if (response.ok) {
        const data = await response.json();
        if (onPostUpdated) {
          onPostUpdated({ ...post, hidden: !post.hidden });
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setAdminActionLoading(false);
    }
  };

  const handleAdminDelete = async () => {
    if (!adminPassword) return;
    if (!window.confirm("Permanently delete this unhinged post from the underground database?")) return;
    setAdminActionLoading(true);
    try {
      const response = await fetch(`/api/admin/posts/${post.id}`, {
        method: 'DELETE',
        headers: { 'x-admin-password': adminPassword }
      });
      if (response.ok) {
        if (onPostDeleted) {
          onPostDeleted(post.id);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setAdminActionLoading(false);
    }
  };

  // Humanize time difference in Gen-Z format
  const formatTimeAgo = (isoString: string) => {
    const parsedDate = new Date(isoString);
    const diffMs = Date.now() - parsedDate.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHr = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHr / 24);

    if (diffSec < 60) return 'just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    if (diffDays === 1) return 'yesterday';
    return `${diffDays}d ago`;
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3 }}
      className={`relative rounded-2xl glass-panel p-5 border-white/5 hover:bg-white/[0.025] transition-all group ${
        post.isPinned ? 'border border-[#39ff14]/30 shadow-[0_0_15px_rgba(57,255,20,0.05)]' : 'border-white/5'
      }`}
      id={`post-card-${post.id}`}
    >
      {/* Pinned Crown/Badge */}
      {post.isPinned && (
        <div className="absolute right-12 top-5 flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-[#39ff14]/30 bg-[#39ff14]/5 text-[#39ff14] text-[9px] font-mono font-bold tracking-widest uppercase">
          <Pin size={8} className="fill-[#39ff14]" />
          <span>PINNED BY PANCHI</span>
        </div>
      )}

      {/* Main Row */}
      <div className="flex gap-4 items-start">
        {/* Colorful Avatar Circle */}
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-extrabold text-[#111] leading-none shrink-0 border relative ${
          post.authorAvatar === 'pink' ? 'bg-[#ff007f] border-[#ff007f]/50 text-white' :
          post.authorAvatar === 'cyan' ? 'bg-[#00ffff] border-[#00ffff]/50 text-black' :
          post.authorAvatar === 'lime' ? 'bg-[#39ff14] border-[#39ff14]/50 text-black' :
          post.authorAvatar === 'violet' ? 'bg-[#8a2be2] border-[#8a2be2]/50 text-white' :
          post.authorAvatar === 'orange' ? 'bg-[#ff6b00] border-[#ff6b00]/50 text-white' :
          'bg-[#ffaa00] border-[#ffaa00]/50 text-black'
        }`}>
          {post.authorName.substr(0, 2).toUpperCase()}
          {/* Subtle Online Status Dot */}
          <span className="absolute bottom-[-1px] right-[-1px] w-2.5 h-2.5 bg-[#39ff14] ring-2 ring-[#030206] rounded-full" />
        </div>

        {/* Contents Column */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className={`text-[13px] font-mono font-bold tracking-tight ${styleSettings.textClass}`}>
              u/{post.authorName}
            </span>
            <span className="text-[10px] text-gray-600 font-mono">
              • {formatTimeAgo(post.createdAt)}
            </span>
            <span className={`text-[10px] uppercase tracking-wider font-mono px-2 py-0.5 rounded-full border border-gray-800 bg-gray-900/40 text-gray-500 font-semibold`}>
              {post.moodTag}
            </span>
          </div>

          <p className="text-[14px] text-gray-200 font-normal leading-relaxed break-words whitespace-pre-wrap select-text pr-2">
            {post.content}
          </p>

          {/* Core Interactive Toolbar */}
          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/5 mt-4">
            
            {/* Reactions panel */}
            <div className="flex items-center gap-1.5 bg-black/40 border border-white/5 p-1 rounded-xl">
              {(Object.keys(REACTION_EMOJIS) as ReactionType[]).map((rx) => {
                const isSelected = currentReaction === rx;
                const emojiConfig = REACTION_EMOJIS[rx];
                const count = post.reactions?.[rx] || 0;

                return (
                  <button
                    key={rx}
                    onClick={() => handleReact(rx)}
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono transition-all font-semibold ${
                      isSelected 
                        ? emojiConfig.activeColor
                        : 'border-transparent bg-transparent text-gray-500 hover:text-white hover:bg-white/5'
                    }`}
                    id={`reaction-${post.id}-${rx}`}
                  >
                    <span>{emojiConfig.emoji}</span>
                    {count > 0 && <span>{count}</span>}
                  </button>
                );
              })}
            </div>

            {/* Comments Counter Trigger */}
            <button
              onClick={() => onCommentsToggle(post)}
              className="flex items-center gap-2 px-3.5 py-1.5 text-gray-500 hover:text-[#00ffff] bg-black/40 hover:bg-[#00ffff]/5 border border-white/5 hover:border-[#00ffff]/30 rounded-xl transition-all font-mono text-[11px]"
              id={`btn-toggle-comments-${post.id}`}
            >
              <MessageSquare size={13} className="text-[#00ffff]/50 group-hover:text-[#00ffff] transition-colors" />
              <span>DISCUSSION</span>
              <span className="font-bold text-[#00ffff] bg-[#00ffff]/10 px-1.5 py-0.5 rounded ml-0.5 text-[9px]">{post.commentsCount || 0}</span>
            </button>

            {/* Subtle Right Dots Indicator (Trigger more menu) */}
            <div className="relative ml-auto">
              <button 
                onClick={() => setShowMenu(!showMenu)}
                className="text-gray-600 hover:text-white hover:bg-white/5 p-1 rounded-lg transition-colors border border-transparent hover:border-white/5 cursor-pointer"
                id={`btn-extra-menu-${post.id}`}
              >
                <MoreVertical size={14} />
              </button>

              {/* Action Dropdown Portal */}
              {showMenu && (
                <div className="absolute right-0 bottom-8 z-20 w-44 rounded-xl glass-panel-neon border-[#ff007f]/20 bg-[#0c0912]/95 p-1.5 shadow-2xl font-mono text-[11px]">
                  <button
                    onClick={handleCopy}
                    className="w-full flex items-center gap-2 px-3 py-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg text-left"
                  >
                    <Clipboard size={12} className="text-[#00ffff]" />
                    <span>COPY SHARED LINK</span>
                  </button>

                  <button
                    onClick={handleReport}
                    disabled={hasReported || isReporting}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left ${
                      hasReported 
                        ? 'text-gray-600 cursor-not-allowed' 
                        : 'text-gray-400 hover:text-red-500 hover:bg-red-500/5'
                    }`}
                  >
                    <AlertOctagon size={12} className={hasReported ? 'text-gray-700' : 'text-red-500'} />
                    <span>{hasReported ? 'REPORTED' : 'REPORT TO PANCHI'}</span>
                  </button>

                  {reportResult && (
                    <span className="block px-3 py-1 text-[10px] text-center text-pink-400 select-none">
                      {reportResult}
                    </span>
                  )}
                </div>
              )}
            </div>

          </div>

          {/* ADMIN ACTION PANEL RENDERING DIRECTLY ON CARD */}
          {isAdminMode && (
            <div className="mt-4 pt-3.5 border-t border-[#39ff14]/15 bg-[#14121a]/60 p-3 rounded-xl border border-[#39ff14]/5 space-y-2.5 font-mono">
              <div className="flex items-center justify-between text-[10px] text-[#39ff14] font-bold">
                <span className="flex items-center gap-1">
                  <ShieldCheck size={11} /> MODERATOR SECTOR
                </span>
                <span className="bg-red-950/40 text-red-400 px-2 py-0.5 rounded border border-red-900/30 font-semibold">
                  REPORTS DETECTED: {post.reportsCount || 0}
                </span>
              </div>

              <div className="flex gap-2 flex-wrap text-[10px] font-bold">
                <button
                  onClick={handleAdminTogglePin}
                  disabled={adminActionLoading}
                  className={`px-3 py-1.5 rounded border flex items-center gap-1.5 transition-all ${
                    post.isPinned 
                      ? 'bg-[#39ff14]/15 text-[#39ff14] border-[#39ff14]/40 hov:bg-[#39ff14]/25' 
                      : 'bg-transparent text-gray-400 border-white/10 hover:text-white hover:border-white/25 hover:bg-white/5'
                  }`}
                >
                  <Pin size={11} className={post.isPinned ? 'fill-[#39ff14]' : ''} />
                  <span>{post.isPinned ? 'UNPIN' : 'PIN'}</span>
                </button>

                <button
                  onClick={handleAdminToggleHide}
                  disabled={adminActionLoading}
                  className={`px-3 py-1.5 rounded border flex items-center gap-1.5 transition-all ${
                    post.hidden 
                      ? 'bg-yellow-950/20 text-yellow-500 border-yellow-500/40' 
                      : 'bg-transparent text-gray-400 border-white/10 hover:text-white hover:border-white/25 hover:bg-white/5'
                  }`}
                >
                  <EyeOff size={11} />
                  <span>{post.hidden ? 'UNHIDE' : 'HIDE'}</span>
                </button>

                <button
                  onClick={handleAdminDelete}
                  disabled={adminActionLoading}
                  className="px-3 py-1.5 rounded bg-red-950/20 text-red-400 border border-red-500/30 hover:bg-red-500/10 hover:text-red-500 transition-all flex items-center gap-1.5 ml-auto cursor-pointer"
                >
                  <Trash2 size={11} />
                  <span>PURGE PERMANENTLY</span>
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </motion.div>
  );
}
