import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Send, CornerDownRight, ShieldAlert, Trash2, Calendar, RefreshCw } from 'lucide-react';
import { Post, Comment } from '../types';
import { AnonymousUser, getAvatarStyle } from '../lib/nameGenerator';

interface CommentsDrawerProps {
  post: Post | null;
  isOpen: boolean;
  onClose: () => void;
  currentUser: AnonymousUser;
  isAdminMode: boolean;
  adminPassword?: string;
  onCommentAdded: (postId: string) => void;
  onCommentRemoved: (postId: string) => void;
}

export default function CommentsDrawer({
  post,
  isOpen,
  onClose,
  currentUser,
  isAdminMode,
  adminPassword,
  onCommentAdded,
  onCommentRemoved
}: CommentsDrawerProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  
  const commentsEndRef = useRef<HTMLDivElement>(null);

  // Fetch comments when post changes or drawer opens
  useEffect(() => {
    if (isOpen && post) {
      fetchComments();
    }
  }, [isOpen, post]);

  // Scroll to bottom when comments list updates
  useEffect(() => {
    if (comments.length > 0) {
      commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [comments]);

  const fetchComments = async () => {
    if (!post) return;
    setIsLoading(true);
    try {
      const response = await fetch(`/api/posts/${post.id}/comments`);
      if (response.ok) {
        const data = await response.json();
        setComments(data);
      }
    } catch (e) {
      console.error("Error fetching comments:", e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || newComment.trim().length === 0) return;
    if (newComment.length > 300) {
      setError('Comments must be under 300 characters.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const response = await fetch(`/api/posts/${post.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: newComment.trim(),
          authorName: currentUser.username,
          authorAvatar: currentUser.avatarColor
        })
      });

      if (!response.ok) {
        throw new Error('Failed to post comment');
      }

      const commentData = await response.json();
      setComments((prev) => [...prev, commentData]);
      setNewComment('');
      onCommentAdded(post.id);
    } catch (err: any) {
      setError(err.message || 'Error publishing comment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDeleteComment = async (commentId: string) => {
    if (!post || !adminPassword) return;
    if (!window.confirm("Purge this anonymous comment?")) return;

    try {
      const response = await fetch(`/api/admin/comments/${post.id}/${commentId}`, {
        method: 'DELETE',
        headers: {
          'x-admin-password': adminPassword
        }
      });

      if (response.ok) {
        setComments((prev) => prev.filter(c => c.id !== commentId));
        onCommentRemoved(post.id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const formatCommentTime = (isoString: string) => {
    const parsed = new Date(isoString);
    const secs = Math.floor((Date.now() - parsed.getTime()) / 1000);
    const mins = Math.floor(secs / 60);
    const hrs = Math.floor(mins / 60);

    if (secs < 60) return 'now';
    if (mins < 60) return `${mins}m ago`;
    if (hrs < 24) return `${hrs}h ago`;
    return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  return (
    <AnimatePresence>
      {isOpen && post && (
        <>
          {/* Backdrop Blur overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#020104]/80 backdrop-filter backdrop-blur-sm z-40 transition-opacity"
          />

          {/* Sliding drawer panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="fixed right-0 top-0 bottom-0 w-full sm:w-[460px] bg-[#07050d] border-l border-white/10 z-50 flex flex-col shadow-[0_0_50px_rgba(0,0,0,0.8)]"
            id="comments-slider-drawer"
          >
            {/* Header section with scanning visual effect */}
            <div className="relative border-b border-white/10 p-5 bg-[#0d0a16] flex items-center justify-between shrink-0">
              <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[#00ffff] to-transparent shadow-[0_0_8px_#00ffff]" />
              
              <div>
                <span className="text-[9px] text-[#00ffff] font-mono tracking-widest font-bold uppercase block mb-0.5">UNDERGROUND DISCUSSION</span>
                <h3 className="text-sm font-semibold font-display text-white line-clamp-1">
                  Comments for u/{post.authorName}'s post
                </h3>
              </div>

              <button
                onClick={onClose}
                className="text-gray-400 hover:text-white p-1 rounded-lg border border-transparent hover:border-white/10 hover:bg-white/5 transition-all text-sm flex items-center"
                id="btn-close-comments-drawer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Post Summary Bubble */}
            <div className="p-4 bg-[#0a0812] border-b border-white/5 max-h-36 overflow-y-auto shrink-0 select-text">
              <p className="text-gray-400 text-xs italic line-clamp-4 leading-relaxed font-sans">
                "{post.content}"
              </p>
            </div>

            {/* Scrollable comments list */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 min-h-0 bg-[#030206] cyber-grid">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center h-48 space-y-2">
                  <RefreshCw size={20} className="text-[#ff007f] animate-spin" />
                  <span className="text-gray-500 font-mono text-[11px] uppercase tracking-wider">RETRIEVING DISPATCHES</span>
                </div>
              ) : comments.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 border border-dashed border-white/5 rounded-2xl p-6 bg-white/[0.01]">
                  <span className="text-2xl mb-1.5">🦗</span>
                  <span className="text-xs text-gray-500 font-mono uppercase tracking-wider text-center">Radio silence. Be the first to stir the pot.</span>
                </div>
              ) : (
                comments.map((comment, index) => {
                  const avatarColorStyle = getAvatarStyle(comment.authorAvatar);
                  return (
                    <motion.div
                      key={comment.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.03, duration: 0.25 }}
                      className="group flex gap-2.5 items-start bg-white/[0.015] border border-white/5 rounded-2xl p-4 hover:border-white/10 hover:bg-white/[0.025]"
                    >
                      {/* Minimal visual thread arrow */}
                      <CornerDownRight size={12} className="text-gray-700 shrink-0 mt-1" />

                      <div className="flex-1 space-y-1.5 select-text">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[12px] font-mono font-bold ${avatarColorStyle.textClass}`}>
                            u/{comment.authorName}
                          </span>
                          <span className="text-[9px] text-gray-600 font-mono font-medium">
                            • {formatCommentTime(comment.createdAt)}
                          </span>
                        </div>
                        <p className="text-[13px] text-gray-300 leading-relaxed break-words font-sans selection:bg-[#ff007f]/40">
                          {comment.content}
                        </p>
                      </div>

                      {/* Admin delete comment */}
                      {isAdminMode && (
                        <button
                          onClick={() => handleAdminDeleteComment(comment.id)}
                          className="shrink-0 text-red-500 hover:text-red-400 p-1 bg-red-950/20 rounded border border-red-900/30 font-mono text-[10px] items-center text-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title="Purge comment"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </motion.div>
                  );
                })
              )}
              <div ref={commentsEndRef} />
            </div>

            {/* Input reply form */}
            <div className="p-4 bg-[#0a0812] border-t border-white/10 shrink-0">
              <form onSubmit={handleSubmit} className="relative flex items-center">
                <textarea
                  value={newComment}
                  onChange={(e) => {
                    setNewComment(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Draft encrypted reply..."
                  rows={2}
                  className="w-full bg-[#030206] text-white placeholder-gray-600 rounded-xl p-3 pr-12 text-xs border border-white/10 focus:border-[#ff007f]/40 focus:ring-1 focus:ring-[#ff007f]/20 transition-all resize-none font-sans leading-normal"
                  id="textarea-comment-input"
                />
                <button
                  type="submit"
                  disabled={isSubmitting || newComment.trim().length === 0}
                  className={`absolute right-2.5 bottom-2.5 w-8 h-8 rounded-lg flex items-center justify-center border transition-all ${
                    newComment.trim().length === 0
                      ? 'bg-transparent border-white/5 text-gray-700 cursor-not-allowed'
                      : 'bg-white text-black border-transparent hover:bg-transparent hover:text-white hover:border-[#ff007f] cursor-pointer'
                  }`}
                  id="btn-comment-submit"
                >
                  <Send size={12} />
                </button>
              </form>
              <div className="flex justify-between items-center mt-1.5 px-0.5 text-[9px] font-mono">
                <span className="text-red-500">{error}</span>
                <span className="text-gray-600 ml-auto">{newComment.length}/300</span>
              </div>
            </div>

          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
