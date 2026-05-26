import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Hash, Send, RefreshCw, Flame } from 'lucide-react';
import { AnonymousUser, getAvatarStyle } from '../lib/nameGenerator';
import { MoodTag } from '../types';

interface CreatePostFormProps {
  currentUser: AnonymousUser;
  onRerollUser: () => void;
  onPostCreated: (newPost: any) => void;
}

const MOODS: { tag: MoodTag; label: string; color: string }[] = [
  { tag: 'chaotic', label: '#chaotic 🌀', color: 'border-[#ff007f] text-[#ff007f] bg-[#ff007f]/5' },
  { tag: 'funny', label: '#funny 💀', color: 'border-[#39ff14] text-[#39ff14] bg-[#39ff14]/5' },
  { tag: 'midnight', label: '#midnight 🌃', color: 'border-[#00ffff] text-[#00ffff] bg-[#00ffff]/5' },
  { tag: 'existential', label: '#existential 🌌', color: 'border-[#8a2be2] text-[#8a2be2] bg-[#8a2be2]/5' },
  { tag: 'confession', label: '#confession 🤫', color: 'border-[#ffaa00] text-[#ffaa00] bg-[#ffaa00]/5' },
  { tag: 'rant', label: '#rant 🤬', color: 'border-[#ff6b00] text-[#ff6b00] bg-[#ff6b00]/5' },
  { tag: 'meta', label: '#meta 🛸', color: 'border-white/30 text-white/70 bg-white/5' }
];

export default function CreatePostForm({ currentUser, onRerollUser, onPostCreated }: CreatePostFormProps) {
  const [content, setContent] = useState('');
  const [selectedMood, setSelectedMood] = useState<MoodTag>('chaotic');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const styleSetting = getAvatarStyle(currentUser.avatarColor);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (content.trim().length === 0) return;
    if (content.length > 500) {
      setError('Limit to 500 characters, keep it punchy.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const response = await fetch('/api/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          content: content.trim(),
          moodTag: `#${selectedMood}`,
          authorName: currentUser.username,
          authorAvatar: currentUser.avatarColor,
          creatorId: currentUser.userId
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to publish post');
      }

      const newPost = await response.json();
      setContent('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      onPostCreated(newPost);
    } catch (err: any) {
      setError(err.message || 'Server down. Try again later.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="glass-panel border-white/10 p-6 rounded-2xl relative overflow-hidden group"
      id="post-creator-box"
    >
      {/* Background radial accent glow */}
      <div className={`absolute -right-16 -top-16 w-32 h-32 rounded-full blur-3xl opacity-10 transition-colors duration-500 bg-${currentUser.avatarColor === 'lime' ? '[#39ff14]' : currentUser.avatarColor === 'pink' ? '[#ff007f]' : '[#00ffff]'}`} />
      
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-sm font-bold ${styleSetting.bgClass} border ${styleSetting.borderClass} ${styleSetting.textClass} shadow-md`}>
            {currentUser.username.substring(0, 2).toUpperCase()}
          </div>
          <div>
            <span className="text-[11px] text-gray-500 font-mono tracking-wider block font-medium">ANONYMOUS RECRUIT</span>
            <span className={`text-[14px] font-mono font-bold tracking-tight ${styleSetting.textClass}`}>
              u/{currentUser.username}
            </span>
          </div>
        </div>

        <button 
          onClick={onRerollUser}
          type="button" 
          title="Reroll anonymous identity"
          className="text-gray-500 hover:text-white hover:bg-white/5 p-1.5 rounded-lg border border-transparent hover:border-white/10 transition-all font-mono text-[11px] flex items-center gap-1.5"
          id="btn-reroll-alias"
        >
          <RefreshCw size={12} className="animate-pulse" />
          <span>REROLL</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <textarea
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (error) setError('');
            }}
            placeholder="Whisper your unhinged thoughts, midnight epiphanies, or secret confessions..."
            className="w-full h-28 bg-[#0b0912] text-white placeholder-gray-600 rounded-xl p-4 text-[14px] border border-white/5 focus:border-[#ff007f]/40 focus:ring-1 focus:ring-[#ff007f]/20 transition-all resize-none font-sans leading-relaxed"
            id="textarea-post-content"
          />
          <div className="flex justify-between items-center mt-1.5 px-1">
            <div className="text-[11px]">
              {error && <span className="text-red-500 font-mono">{error}</span>}
              {success && <span className="text-[#39ff14] font-mono flex items-center gap-1">✓ Broadcasted safely</span>}
            </div>
            <span className={`text-[10px] font-mono ${content.length > 500 ? 'text-red-500 font-bold' : content.length > 450 ? 'text-yellow-500' : 'text-gray-600'}`}>
              {content.length}/500
            </span>
          </div>
        </div>

        {/* Mood Tags */}
        <div>
          <span className="text-[11px] text-gray-500 font-mono tracking-wider block mb-2 px-1">SELECT VIBE TAG</span>
          <div className="flex flex-wrap gap-2">
            {MOODS.map((mood) => (
              <button
                key={mood.tag}
                type="button"
                onClick={() => setSelectedMood(mood.tag)}
                className={`px-3 py-1.5 rounded-xl border text-[11px] font-mono transition-all font-semibold ${
                  selectedMood === mood.tag 
                    ? `${mood.color} scale-102 border-current shadow-sm` 
                    : 'border-white/5 text-gray-400 hover:text-white hover:bg-white/5 hover:border-white/15'
                }`}
                id={`mood-tag-selector-${mood.tag}`}
              >
                {mood.label}
              </button>
            ))}
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-between items-center pt-2">
          <div className="flex items-center gap-1.5 text-gray-500 font-mono text-[10px]">
            <Flame size={12} className="text-[#ff007f] animate-bounce" />
            <span>ENCRYPTED END-TO-END</span>
          </div>
          <button
            type="submit"
            disabled={isSubmitting || content.trim().length === 0}
            className={`px-5 py-2.5 rounded-xl font-mono text-xs font-bold tracking-tight transition-all flex items-center gap-2 border shadow-lg ${
              content.trim().length === 0 
                ? 'bg-white/5 border-white/5 text-gray-600 cursor-not-allowed'
                : 'bg-white text-black hover:bg-transparent hover:text-white hover:border-[#ff007f] cursor-pointer'
            }`}
            id="btn-broadcast-submit"
          >
            {isSubmitting ? (
              <>
                <RefreshCw size={13} className="animate-spin" />
                <span>BROADCASTING...</span>
              </>
            ) : (
              <>
                <Send size={13} />
                <span>BROADCAST INSTANTLY</span>
              </>
            )}
          </button>
        </div>
      </form>
    </motion.div>
  );
}
