import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldCheck, X, ShieldAlert, Pin, Eye, EyeOff, Trash2, KeyRound, Terminal, Database, SlidersHorizontal, RefreshCw } from 'lucide-react';
import { Post } from '../types';

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  isAdminMode: boolean;
  setAdminMode: (active: boolean) => void;
  adminPassword: string;
  setAdminPassword: (password: string) => void;
  onDatabaseRefreshed?: () => void;
}

export default function AdminPanel({
  isOpen,
  onClose,
  isAdminMode,
  setAdminMode,
  adminPassword,
  setAdminPassword,
  onDatabaseRefreshed
}: AdminPanelProps) {
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  
  // Dashboard states
  const [adminPosts, setAdminPosts] = useState<Post[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'flagged' | 'hidden'>('flagged');

  useEffect(() => {
    if (isOpen && isAdminMode) {
      fetchAdminData();
    }
  }, [isOpen, isAdminMode, activeTab]);

  const fetchAdminData = async () => {
    setIsLoadingPosts(true);
    try {
      const response = await fetch('/api/admin/posts', {
        headers: {
          'x-admin-password': adminPassword
        }
      });
      if (response.ok) {
        const postsData = await response.json();
        setAdminPosts(postsData);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingPosts(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim()) return;

    setIsVerifying(true);
    setAuthError('');

    try {
      const response = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput.trim() })
      });

      const data = await response.json();

      if (response.ok && data.authorized) {
        setAdminPassword(passwordInput.trim());
        setAdminMode(true);
        setPasswordInput('');
      } else {
        setAuthError(data.error || 'Identity rejection');
      }
    } catch (err) {
      setAuthError('Connection lost to terminal core');
    } finally {
      setIsVerifying(false);
    }
  };

  const logoutAdmin = () => {
    setAdminMode(false);
    setAdminPassword('');
    setAdminPosts([]);
  };

  // --- GRID INTERACTIONS ---
  const handleTogglePin = async (postId: string) => {
    try {
      const response = await fetch(`/api/admin/posts/${postId}/pin`, {
        method: 'POST',
        headers: { 'x-admin-password': adminPassword }
      });
      if (response.ok) {
        setAdminPosts(prev => 
          prev.map(p => p.id === postId ? { ...p, isPinned: !p.isPinned } : p)
        );
        if (onDatabaseRefreshed) onDatabaseRefreshed();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleHide = async (postId: string) => {
    try {
      const response = await fetch(`/api/admin/posts/${postId}/hide`, {
        method: 'POST',
        headers: { 'x-admin-password': adminPassword }
      });
      if (response.ok) {
        setAdminPosts(prev => 
          prev.map(p => p.id === postId ? { ...p, hidden: !p.hidden } : p)
        );
        if (onDatabaseRefreshed) onDatabaseRefreshed();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!window.confirm("Purge this feed entry forever?")) return;
    try {
      const response = await fetch(`/api/admin/posts/${postId}`, {
        method: 'DELETE',
        headers: { 'x-admin-password': adminPassword }
      });
      if (response.ok) {
        setAdminPosts(prev => prev.filter(p => p.id !== postId));
        if (onDatabaseRefreshed) onDatabaseRefreshed();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Filter lists based on local admin tab selects
  const getFilteredList = () => {
    switch (activeTab) {
      case 'flagged':
        return adminPosts.filter(p => (p.reportsCount || 0) > 0);
      case 'hidden':
        return adminPosts.filter(p => p.hidden);
      case 'all':
      default:
        return adminPosts;
    }
  };

  const displayedPosts = getFilteredList();

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Blur Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#010103]/90 backdrop-filter backdrop-blur-md z-50 transition-opacity"
          />

          {/* CRT Screen Panel */}
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', duration: 0.4 }}
            className="fixed inset-4 md:inset-x-12 md:inset-y-8 lg:max-w-4xl lg:mx-auto bg-[#07090b] border border-[#39ff14]/30 rounded-2xl z-50 overflow-hidden flex flex-col shadow-[0_0_50px_rgba(57,255,20,0.15)]"
            id="admin-security-terminal"
          >
            {/* Terminal Header */}
            <div className="bg-[#0b100e] border-b border-[#39ff14]/20 p-4 shrink-0 flex items-center justify-between font-mono">
              <div className="flex items-center gap-2.5">
                <Terminal size={15} className="text-[#39ff14] animate-pulse" />
                <span className="text-xs text-[#39ff14] font-bold uppercase tracking-widest neon-text-green">
                  PANCHI SECURE CORE v1.0.9
                </span>
              </div>
              <button
                onClick={onClose}
                className="text-gray-500 hover:text-white p-1 rounded-md hover:bg-white/5 border border-transparent transition-all"
              >
                <X size={15} />
              </button>
            </div>

            {/* Authentication Screen */}
            {!isAdminMode ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 font-mono max-w-sm mx-auto text-center space-y-6">
                <div className="w-16 h-16 rounded-2xl bg-[#39ff14]/10 border border-[#39ff14]/30 flex items-center justify-center shadow-[inset_0_0_15px_rgba(57,255,20,0.1)]">
                  <KeyRound size={26} className="text-[#39ff14] animate-bounce" />
                </div>
                
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-white uppercase tracking-tight">IDENTITY VERIFICATION</h4>
                  <p className="text-[10px] text-gray-500 leading-normal">
                    Decryption payload required to operate the administrative moderation guild. Enter secret passcode.
                  </p>
                </div>

                <form onSubmit={handleVerify} className="w-full space-y-3">
                  <input
                    type="password"
                    placeholder="ENTER SECRET PASSKEY..."
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full bg-[#030405] text-[#39ff14] placeholder-[#39ff14]/30 border border-[#39ff14]/30 focus:border-[#39ff14] rounded-xl p-3 text-xs text-center tracking-widest focus:ring-1 focus:ring-[#39ff14]/20 outline-none"
                    id="input-admin-password"
                  />
                  {authError && (
                    <span className="text-red-500 text-[10px] block font-bold uppercase animate-wiggle">
                      ✕ ERR: {authError}
                    </span>
                  )}

                  <button
                    type="submit"
                    disabled={isVerifying || !passwordInput.trim()}
                    className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#39ff14] text-black hover:bg-transparent hover:text-[#39ff14] hover:border-[#39ff14] border border-[#39ff14] transition-all flex items-center justify-center gap-2"
                  >
                    {isVerifying ? (
                      <>
                        <RefreshCw size={12} className="animate-spin" />
                        <span>VERIFYING...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={12} />
                        <span>ACCESS TERMINAL</span>
                      </>
                    )}
                  </button>
                </form>
                <span className="text-[9px] text-gray-600">Default key is in server logs (env example)</span>
              </div>
            ) : (
              /* Authenticated Control Center */
              <div className="flex-1 flex flex-col min-h-0 min-w-0 font-mono">
                {/* Stats ribbon */}
                <div className="grid grid-cols-3 divide-x divide-white/5 bg-[#0a0f0d] border-b border-white/5 shrink-0 text-center text-xs">
                  <div className="p-4 space-y-0.5">
                    <span className="text-[9px] text-gray-500 uppercase tracking-widest block font-medium">INDEX SIZE</span>
                    <span className="text-sm font-bold text-white flex items-center justify-center gap-1.5">
                      <Database size={11} className="text-gray-500" />
                      {adminPosts.length} POSTS
                    </span>
                  </div>
                  <div className="p-4 space-y-0.5">
                    <span className="text-[9px] text-gray-500 uppercase tracking-widest block font-medium">REVIEWS FLAGGED</span>
                    <span className="text-sm font-bold text-yellow-500">
                      {adminPosts.filter(p => (p.reportsCount || 0) > 0).length} ALERTS
                    </span>
                  </div>
                  <div className="p-4 space-y-0.5">
                    <span className="text-[9px] text-gray-500 uppercase tracking-widest block font-medium">INVISIBLE</span>
                    <span className="text-sm font-bold text-pink-500">
                      {adminPosts.filter(p => p.hidden).length} HIDDEN
                    </span>
                  </div>
                </div>

                {/* Sub tabs and controls */}
                <div className="p-4 shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-white/5 bg-[#080b0f]">
                  <div className="flex items-center gap-2 bg-[#0d1217] p-1 rounded-xl border border-white/5 text-[10px] font-bold">
                    <button
                      onClick={() => setActiveTab('flagged')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                        activeTab === 'flagged' 
                          ? 'bg-[#39ff14]/10 text-[#39ff14] border border-[#39ff14]/25' 
                          : 'text-gray-400 hover:text-white border border-transparent'
                      }`}
                    >
                      <ShieldAlert size={11} />
                      <span>FLAGGED</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('hidden')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                        activeTab === 'hidden' 
                          ? 'bg-[#39ff14]/10 text-[#39ff14] border border-[#39ff14]/25' 
                          : 'text-gray-400 hover:text-white border border-transparent'
                      }`}
                    >
                      <EyeOff size={11} />
                      <span>HIDDEN</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('all')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                        activeTab === 'all' 
                          ? 'bg-[#39ff14]/10 text-[#39ff14] border border-[#39ff14]/25' 
                          : 'text-gray-400 hover:text-white border border-transparent'
                      }`}
                    >
                      <SlidersHorizontal size={11} />
                      <span>ALL POSTS</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5 ml-auto text-[10px]">
                    <button
                      onClick={fetchAdminData}
                      title="Sync core indices"
                      className="text-gray-500 hover:text-[#39ff14] bg-white/5 border border-white/5 hover:border-[#39ff14]/30 rounded-lg p-2 flex items-center transition-all"
                    >
                      <RefreshCw size={11} className={isLoadingPosts ? 'animate-spin text-[#39ff14]' : ''} />
                    </button>

                    <button
                      onClick={logoutAdmin}
                      className="px-3 py-1.5 bg-red-950/20 text-red-400 border border-red-500/30 rounded-xl hover:bg-red-500/10 hover:text-red-500 transition-all text-[10px] font-bold uppercase"
                    >
                      EXIT ADMINMODE
                    </button>
                  </div>
                </div>

                {/* Moderation table columns */}
                <div className="flex-1 overflow-y-auto p-4 min-h-0 min-w-0 bg-[#030406] cyber-grid">
                  {isLoadingPosts ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-1.5 text-gray-500">
                      <RefreshCw size={16} className="animate-spin text-[#39ff14]" />
                      <span className="text-[10px] uppercase font-bold text-center">ACCESSING SECURE REGISTRY</span>
                    </div>
                  ) : displayedPosts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-gray-500 border border-dashed border-white/5 rounded-2xl bg-white/[0.01]">
                      <span className="text-xl mb-1 flex items-center">🍃</span>
                      <span className="text-[10px] uppercase text-center tracking-widest font-bold">Guards reporting: Secure sectors clear.</span>
                    </div>
                  ) : (
                    <div className="space-y-3 min-w-0">
                      {displayedPosts.map((post) => (
                        <div
                          key={post.id}
                          className={`border rounded-xl p-3.5 bg-[#0a0d11]/80 select-text flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                            post.reportsCount && post.reportsCount >= 5 
                              ? 'border-red-500/30 bg-red-950/5' 
                              : post.hidden 
                                ? 'border-pink-500/20' 
                                : 'border-white/5 hover:border-white/10'
                          }`}
                        >
                          <div className="flex-1 space-y-1.5 min-w-0 select-text pr-2">
                            <div className="flex flex-wrap items-center gap-2 text-[10px]">
                              <span className="text-[#39ff14] font-bold">u/{post.authorName}</span>
                              <span className="text-gray-500">• {new Date(post.createdAt).toLocaleDateString()}</span>
                              <span className="bg-gray-800 text-gray-400 border border-gray-700 rounded px-1.5 py-0.2 font-semibold">
                                {post.moodTag}
                              </span>
                              
                              {post.reportsCount && post.reportsCount > 0 ? (
                                <span className="bg-red-950/50 text-red-400 border border-red-900/40 px-1.5 py-0.2 rounded font-bold">
                                  ⚠️ FLAGGED {post.reportsCount} TIMES
                                </span>
                              ) : null}
                            </div>
                            <p className="text-xs text-gray-300 break-words leading-relaxed font-sans font-normal selection:bg-[#39ff14]/30 select-text">
                              {post.content}
                            </p>
                          </div>

                          {/* Quick Moderator Toolbar inside Panel */}
                          <div className="shrink-0 flex items-center gap-1.5 text-[10px] font-bold">
                            <button
                              onClick={() => handleTogglePin(post.id)}
                              className={`p-2 rounded-lg border transition-all ${
                                post.isPinned 
                                  ? 'bg-[#39ff14]/15 border-[#39ff14]/40 text-[#39ff14]' 
                                  : 'bg-white/5 border-white/5 text-gray-500 hover:text-white'
                              }`}
                              title="Toggle Pin"
                            >
                              <Pin size={12} className={post.isPinned ? 'fill-[#39ff14]' : ''} />
                            </button>

                            <button
                              onClick={() => handleToggleHide(post.id)}
                              className={`p-2 rounded-lg border transition-all ${
                                post.hidden 
                                  ? 'bg-yellow-950/20 border-yellow-500/40 text-yellow-400' 
                                  : 'bg-white/5 border-white/5 text-gray-500 hover:text-white'
                              }`}
                              title="Toggle Visibility"
                            >
                              {post.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                            </button>

                            <button
                              onClick={() => handleDeletePost(post.id)}
                              className="p-2 rounded-lg bg-red-950/20 text-red-400 border border-red-500/30 hover:bg-red-500/10 hover:text-red-500 transition-all cursor-pointer"
                              title="Purge Document"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
