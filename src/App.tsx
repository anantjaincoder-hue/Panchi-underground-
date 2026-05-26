import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Terminal, Shield, MessageSquare, Search, Award, RefreshCw, EyeOff, Radio, Eye, Heart, Flame, ShieldAlert, SlidersHorizontal, Hash, ArrowUpRight, HelpCircle, Bird } from 'lucide-react';
import { Post, ReactionType } from './types';
import { getOrCreateAnonymousUser, AnonymousUser } from './lib/nameGenerator';
import CreatePostForm from './components/CreatePostForm';
import PostCard from './components/PostCard';
import CommentsDrawer from './components/CommentsDrawer';
import AdminPanel from './components/AdminPanel';

const TABS: { id: string; label: string; emoji: string }[] = [
  { id: 'all', label: 'ALL VIBES', emoji: '🌌' },
  { id: '#chaotic', label: 'CHAOTIC', emoji: '🌀' },
  { id: '#funny', label: 'FUNNY', emoji: '💀' },
  { id: '#midnight', label: 'MIDNIGHT', emoji: '🌃' },
  { id: '#existential', label: 'EXISTENTIAL', emoji: '🌌' },
  { id: '#confession', label: 'CONFESSION', emoji: '🤫' },
  { id: '#rant', label: 'RANT', emoji: '🤬' },
  { id: '#meta', label: 'META', emoji: '🛸' },
];

export default function App() {
  // Anonymous session state
  const [currentUser, setCurrentUser] = useState<AnonymousUser>({ userId: 'loading', username: 'ghost_soul', avatarColor: 'pink' });
  
  // Feed states
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('all');
  const [sortMode, setSortMode] = useState<'latest' | 'trending'>('latest');
  
  // Pagination
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // Active drawers
  const [selectedPostForComments, setSelectedPostForComments] = useState<Post | null>(null);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  
  // Admin Mode states
  const [isAdminActive, setIsAdminActive] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');

  // Scroll visibility
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Mount/Session logic
  useEffect(() => {
    // Sync anonymous identifier from web local storage
    const user = getOrCreateAnonymousUser();
    setCurrentUser(user);

    // Initial dispatches grab
    fetchPosts(true);

    // Setup live-polling interval (every 10 seconds) to fetch fresh dispatches safely
    const pollInterval = setInterval(() => {
      fetchLatestPoll();
    }, 10000);

    // Page-scroll listeners
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };
    window.addEventListener('scroll', handleScroll);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [selectedTag, sortMode, searchQuery]);

  // Retrieve initial page data
  const fetchPosts = async (resetPage = false) => {
    const targetPage = resetPage ? 1 : page;
    if (resetPage) {
      setIsLoading(true);
      setPage(1);
    } else {
      setIsLoadingMore(true);
    }

    try {
      let url = `/api/posts?page=${targetPage}&limit=10&sort=${sortMode}`;
      if (selectedTag !== 'all') {
        url += `&tag=${encodeURIComponent(selectedTag)}`;
      }
      if (searchQuery.trim()) {
        url += `&search=${encodeURIComponent(searchQuery.trim())}`;
      }

      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        if (resetPage) {
          setPosts(data.posts);
        } else {
          setPosts((prev) => {
            // Deduplicate incoming posts
            const existingIds = new Set(prev.map(p => p.id));
            const uniqueIncoming = data.posts.filter((p: Post) => !existingIds.has(p.id));
            return [...prev, ...uniqueIncoming];
          });
        }
        setHasMore(data.hasMore);
      }
    } catch (err) {
      console.error('Core failure pulling posts:', err);
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  // Dedicated background polling to merge top dispatches
  const fetchLatestPoll = async () => {
    try {
      let url = `/api/posts?page=1&limit=5&sort=latest`;
      if (selectedTag !== 'all') {
        url += `&tag=${encodeURIComponent(selectedTag)}`;
      }
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setPosts((currentList) => {
          // Identify missing documents
          const currentIds = new Set(currentList.map(p => p.id));
          const freshPosts = data.posts.filter((p: Post) => !currentIds.has(p.id));
          
          if (freshPosts.length === 0) return currentList;
          // Prepend new dispatches to feed safely
          return [...freshPosts, ...currentList];
        });
      }
    } catch (e) {
      // Slient catch for live polls
    }
  };

  // Paginated load more action
  const handleLoadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    // Trigger lazy fetch
    setTimeout(() => {
      setIsLoadingMore(true);
      let url = `/api/posts?page=${nextPage}&limit=10&sort=${sortMode}`;
      if (selectedTag !== 'all') {
        url += `&tag=${encodeURIComponent(selectedTag)}`;
      }
      if (searchQuery.trim()) {
        url += `&search=${encodeURIComponent(searchQuery.trim())}`;
      }
      fetch(url)
        .then(res => res.json())
        .then(data => {
          setPosts((prev) => {
            const existingIds = new Set(prev.map(p => p.id));
            const uniqueIncoming = data.posts.filter((p: Post) => !existingIds.has(p.id));
            return [...prev, ...uniqueIncoming];
          });
          setHasMore(data.hasMore);
          setIsLoadingMore(false);
        })
        .catch(err => setIsLoadingMore(false));
    }, 100);
  };

  // Re-roll anonymous persona
  const handleRerollUser = () => {
    localStorage.removeItem('panchi_underground_user');
    const newUser = getOrCreateAnonymousUser();
    setCurrentUser(newUser);
  };

  // Post Submission broadcast Callback
  const handleNewPostCreated = (newPost: Post) => {
    setPosts((prev) => [newPost, ...prev]);
    // Smooth scroll back to feed top
    window.scrollTo({ top: 300, behavior: 'smooth' });
  };

  // Social reaction state-merger
  const handlePostReacted = (postId: string, updatedReactions: Record<ReactionType, number>, userReaction: ReactionType | null) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id === postId) {
          return {
            ...p,
            reactions: updatedReactions,
            userReactions: {
              ...(p.userReactions || {}),
              [currentUser.userId]: userReaction as ReactionType
            }
          };
        }
        return p;
      })
    );
  };

  // Comments count live increment
  const handleCommentAdded = (postId: string) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, commentsCount: (p.commentsCount || 0) + 1 } : p))
    );
    // sync comment counts on selected active comment view
    if (selectedPostForComments?.id === postId) {
      setSelectedPostForComments(prev => prev ? { ...prev, commentsCount: (prev.commentsCount || 0) + 1 } : null);
    }
  };

  const handleCommentRemoved = (postId: string) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, commentsCount: Math.max(0, (p.commentsCount || 1) - 1) } : p))
    );
    if (selectedPostForComments?.id === postId) {
      setSelectedPostForComments(prev => prev ? { ...prev, commentsCount: Math.max(0, (prev.commentsCount || 1) - 1) } : null);
    }
  };

  // Clean updates from admin mod panels
  const handlePostDeleted = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handlePostUpdated = (updatedPost: Post) => {
    setPosts((prev) => prev.map((p) => (p.id === updatedPost.id ? updatedPost : p)));
  };

  // Tag distribution stats finder
  const getTagBreakdown = () => {
    const counts: Record<string, number> = {};
    posts.forEach(p => {
      counts[p.moodTag] = (counts[p.moodTag] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([tag, val]) => ({ tag, count: val }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
  };

  return (
    <div className="min-h-screen pb-16 relative">
      {/* Retro CRT Line Overlay */}
      <div className="scanline" />
      
      {/* Dynamic glow matrix grid */}
      <div className="absolute inset-0 cyber-grid opacity-60 pointer-events-none z-0" />

      {/* Cyberpunk Top Accent line */}
      <div className="h-1 w-full bg-gradient-to-r from-[#ff007f] via-[#00ffff] to-[#8a2be2] shrink-0" />

      {/* Primary Container */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 relative z-10 space-y-8 pt-8">
        
        {/* HEADER BRANDING */}
        <header className="flex flex-col items-center justify-center text-center py-6 select-none relative group border border-white/5 bg-[#08070c]/70 backdrop-blur-md rounded-2xl p-6 overflow-hidden">
          {/* Animated decorative lights */}
          <div className="absolute top-[-30px] left-[-30px] w-24 h-24 bg-[#ff007f] rounded-full blur-3xl opacity-20 group-hover:opacity-35 transition-all duration-700" />
          <div className="absolute bottom-[-30px] right-[-30px] w-24 h-24 bg-[#00ffff] rounded-full blur-3xl opacity-15 group-hover:opacity-30 transition-all duration-700" />

          {/* Core logo branding */}
          <div className="flex items-center gap-3.5 mb-1 bg-black/45 border border-[#ff007f]/30 px-4 py-1.5 rounded-full select-none shadow-[0_0_15px_rgba(255,0,127,0.15)]">
            <Bird className="text-[#ff007f] animate-pulse" size={16} />
            <span className="text-[10px] font-mono font-bold tracking-widest text-[#ff007f] uppercase neon-text-pink">
              PANCHI LABS SECURITY GATEWAY
            </span>
          </div>

          <h1 className="text-3xl md:text-5xl font-extrabold font-display tracking-tighter text-white select-none">
            PANCHI <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#ff007f] to-[#00ffff] neon-text-pink">UNDERGROUND</span>
          </h1>

          <p className="text-[10px] md:text-xs text-gray-500 font-mono tracking-wider mt-3 select-none flex items-center justify-center gap-1.5 flex-wrap">
            <span>ANONYMOUS SOCIAL BROADCAST SYSTEM // INTERNAL DISPATCH DECK</span>
            <span className="text-gray-700">•</span>
            <span className="text-[#39ff14]/70 font-bold uppercase tracking-widest flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#39ff14] inline-block animate-ping" />
              STATION ONLINE
            </span>
          </p>
        </header>

        {/* 3-COLUMN ADAPTIVE BENTO GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT COLUMN: IDENTITY & BROADCAST UTILITIES -- COL-SPAN: 4 */}
          <section className="lg:col-span-4 space-y-6">
            
            {/* ANONYMOUS DECK DETAILS */}
            <div className="glass-panel border-white/5 p-5 rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-2 h-2 shrink-0 bg-[#00ffff] rounded-full m-3 animate-ping" />
              
              <div className="flex items-center gap-2 mb-3">
                <Radio size={13} className="text-[#00ffff]" />
                <span className="text-[10px] font-mono font-bold tracking-wider text-gray-400 uppercase">
                  RECONNAISSANCE ID
                </span>
              </div>

              <div className="flex items-center gap-4 bg-[#0a0812] p-4 rounded-xl border border-white/5">
                <div className="w-11 h-11 bg-gradient-to-tr from-[#00ffff] to-[#8a2be2] rounded-xl flex items-center justify-center text-black font-mono font-black text-lg select-none">
                  {currentUser.username.substr(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-gray-500 font-mono block font-semibold leading-normal">LOCAL DECK SESSION</span>
                  <span className="text-sm font-mono text-white font-bold block truncate">
                    u/{currentUser.username}
                  </span>
                </div>
              </div>

              <div className="mt-3 text-[10px] text-gray-600 font-mono leading-relaxed px-1">
                Your profile is active, highly localized, and generated securely by Panchi Labs. Re-roll at any time to dump cached cookie footprints.
              </div>
            </div>

            {/* INTEGRATED POST CREATOR BOX */}
            <CreatePostForm 
              currentUser={currentUser} 
              onRerollUser={handleRerollUser}
              onPostCreated={handleNewPostCreated}
            />

          </section>

          {/* MIDDLE COLUMN: CENTRAL BULLETINS & SOCIAL DISPATCH DECK -- COL-SPAN: 5 (AESTHETIC HERO WIDTH) */}
          <section className="lg:col-span-5 space-y-6">
            
            {/* EXPLORATION SCROLLING VIBE TABS */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 px-1 scrollbar-thin select-none" id="vibe-scroll-filter">
              {TABS.map((tab) => {
                const isActive = selectedTag === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setSelectedTag(tab.id);
                      setPage(1);
                    }}
                    className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-mono font-bold border transition-all flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-white border-white text-black font-semibold shadow-[0_0_10px_rgba(255,255,255,0.15)] scale-102'
                        : 'bg-[#09070e] border-white/5 text-gray-400 hover:text-white hover:border-white/10 hover:bg-white/5'
                    }`}
                  >
                    <span>{tab.emoji}</span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* SECTOR SEARCH MODULE & RANKING SELECT */}
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-[#08070c]/90 border border-white/5 p-3 rounded-2xl glass-panel relative shrink-0">
              {/* SEARCH RIG */}
              <div className="relative w-full sm:flex-1 shrink-0">
                <Search size={14} className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-gray-600" />
                <input
                  type="text"
                  placeholder="Intercept dispatches..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  className="w-full bg-[#030206] text-white placeholder-gray-600 rounded-xl py-2 pl-9 pr-4 text-xs font-mono border border-transparent focus:border-[#ff007f]/40 outline-none transition-all placeholder:text-[11px]"
                  id="feed-input-search"
                />
              </div>

              {/* SORT MODULES */}
              <div className="flex items-center gap-1.5 border-t sm:border-t-0 sm:border-l border-white/5 pt-2.5 sm:pt-0 sm:pl-3 w-full sm:w-auto text-[10px] uppercase font-mono font-bold shrink-0">
                <button
                  onClick={() => {
                    setSortMode('latest');
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg border transition-all ${
                    sortMode === 'latest'
                      ? 'bg-white/[0.04] text-[#00ffff] border-[#00ffff]/20 font-semibold'
                      : 'border-transparent text-gray-400 hover:text-white'
                  }`}
                >
                  LATEST
                </button>
                
                <button
                  onClick={() => {
                    setSortMode('trending');
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg border transition-all ${
                    sortMode === 'trending'
                      ? 'bg-white/[0.04] text-[#ff007f] border-[#ff007f]/20 font-semibold'
                      : 'border-transparent text-gray-400 hover:text-white'
                  }`}
                >
                  TRENDING
                </button>
              </div>
            </div>

            {/* CENTRAL DISPATCH STREAM */}
            <div className="space-y-4">
              {isLoading ? (
                /* Beautiful Skeletal Dispatch loader */
                <div className="space-y-4">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="glass-panel p-5 rounded-2xl border-white/5 space-y-4 animate-pulse">
                      <div className="flex gap-3">
                        <div className="w-10 h-10 bg-white/5 rounded-xl shrink-0" />
                        <div className="flex-1 space-y-2 mt-1.5">
                          <div className="h-2.5 bg-white/5 w-1/3 rounded" />
                          <div className="h-2 bg-white/5 w-1/4 rounded" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="h-3 bg-white/5 w-full rounded" />
                        <div className="h-3 bg-white/5 w-5/6 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : posts.length === 0 ? (
                /* No posts matching search/tag criteria empty template */
                <div className="glass-panel border-white/5 rounded-2xl p-10 text-center select-none bg-white/[0.005]">
                  <span className="text-3xl mb-3 inline-block">🛸</span>
                  <p className="text-sm font-semibold text-white font-mono uppercase tracking-tight">TRANSMISSION SCRAPED EMPTY</p>
                  <p className="text-xs text-gray-500 mt-2 max-w-xs mx-auto">
                    We couldn't parse any underground disclosures matching that filter tag or keyword. Broadcast something yourself to wake the stream up!
                  </p>
                </div>
              ) : (
                /* Social stream cards */
                <div className="space-y-4">
                  <AnimatePresence mode="popLayout">
                    {posts.map((post) => (
                      <PostCard
                        key={post.id}
                        post={post}
                        currentUser={currentUser}
                        isAdminMode={isAdminActive}
                        adminPassword={adminPassword}
                        onPostReacted={handlePostReacted}
                        onCommentsToggle={setSelectedPostForComments}
                        onPostDeleted={handlePostDeleted}
                        onPostUpdated={handlePostUpdated}
                      />
                    ))}
                  </AnimatePresence>
                  
                  {/* Load more infinite scroll button triggers */}
                  {hasMore && (
                    <div className="pt-2 text-center select-none" id="dispatch-endless-scroll">
                      <button
                        onClick={handleLoadMore}
                        disabled={isLoadingMore}
                        className="px-6 py-3 border border-white/10 hover:border-[#ff007f]/40 hover:text-white hover:bg-[#ff007f]/5 rounded-xl text-xs font-mono font-bold tracking-wider text-gray-400 transition-all cursor-pointer shadow-md inline-flex items-center gap-2 font-semibold"
                      >
                        {isLoadingMore ? (
                          <>
                            <RefreshCw size={12} className="animate-spin text-[#ff007f]" />
                            <span>RETRIEVING DISPATCHES...</span>
                          </>
                        ) : (
                          <>
                            <span>LOAD OLDER DISPATCHES</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

          </section>

          {/* RIGHT COLUMN: GATED SERVICES, STATS & OWNED BY PANCHI -- COL-SPAN: 3 */}
          <section className="lg:col-span-3 space-y-6">
            
            {/* OWNED BY PANCHI BRAND BLOCK */}
            <div className="glass-panel border-white/5 p-5 rounded-2xl relative overflow-hidden group select-none">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 rounded-full blur-3xl" />
              
              <div className="flex items-center gap-2 mb-3 pb-3 border-b border-white/5">
                <Bird size={14} className="text-[#ff007f]" />
                <span className="text-[10px] font-mono font-bold tracking-widest text-[#ff007f] uppercase neon-text-pink">
                  OWNED BY PANCHI
                </span>
              </div>

              <div className="space-y-3 font-mono">
                <p className="text-[11px] text-gray-400 leading-relaxed font-normal">
                  "Panchi Underground is the unvetted, night-shift sanctuary of unmitigated late-night digital observations. Enter silently, post untraceably, and exit without a footprint."
                </p>
                <div className="text-[9px] text-[#39ff14] font-bold flex items-center gap-1.5 uppercase">
                  <span>● REBEL PLATFORM GATEWAY</span>
                </div>
              </div>
            </div>

            {/* DYNAMIC TRENDING STATS */}
            <div className="glass-panel border-white/5 p-5 rounded-2xl">
              <div className="flex items-center gap-2 mb-3.5 pb-2.5 border-b border-white/5">
                <Award size={13} className="text-[#39ff14]" />
                <span className="text-[10px] font-mono font-bold tracking-wide text-gray-400 uppercase">
                  POPULAR VIBES
                </span>
              </div>

              {posts.length === 0 ? (
                <span className="text-[10px] text-gray-500 font-mono block">Syncing telemetry data...</span>
              ) : (
                <div className="space-y-3 font-mono">
                  {getTagBreakdown().map(({ tag, count }) => (
                    <div key={tag} className="flex items-center justify-between text-xs">
                      <span className="text-gray-400 font-semibold">{tag}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-900 border border-white/5 h-2 rounded overflow-hidden">
                          <div 
                            style={{ width: `${Math.min(100, (count / posts.length) * 100)}%` }} 
                            className="bg-gradient-to-r from-[#ff007f] to-[#00ffff] h-full" 
                          />
                        </div>
                        <span className="text-[10px] text-gray-500 font-bold">{count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* PRIVATE ADMIN ACCESS GATES */}
            <div className="glass-panel border-white/5 p-5 rounded-2xl text-center select-none space-y-3">
              <div className="flex items-center justify-center gap-2 text-gray-400 font-mono text-[10px] font-bold">
                <Shield size={12} />
                <span>MODERATOR STATION</span>
              </div>

              {isAdminActive ? (
                <div className="bg-[#141d1a]/50 border border-[#39ff14]/30 rounded-xl p-3 text-center text-xs space-y-2">
                  <span className="text-[#39ff14] font-mono font-bold flex items-center justify-center gap-1 text-[10px]">
                    ● ACTIVE TERMINAL
                  </span>
                  <button
                    onClick={() => setIsAdminPanelOpen(true)}
                    className="w-full py-2 bg-[#39ff14] text-black hover:bg-transparent hover:text-[#39ff14] hover:border-[#39ff14] border border-[#39ff14] transition-all rounded-lg font-mono text-[10px] font-bold uppercase cursor-pointer"
                  >
                    SCREEN TERMINAL
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsAdminPanelOpen(true)}
                  className="w-full py-2.5 border border-dashed border-white/10 hover:border-[#ff007f]/40 hover:bg-[#ff007f]/5 rounded-xl font-mono text-[10px] text-gray-500 hover:text-white transition-all cursor-pointer"
                  id="btn-admin-panel-init"
                >
                  🔒 ACCESS MODERATION
                </button>
              )}
            </div>

          </section>

        </div>

      </div>

      {/* FLOATING ACCESSORY DRAWS */}
      
      {/* 1. Expandable comments sliding side panel */}
      <CommentsDrawer
        post={selectedPostForComments}
        isOpen={selectedPostForComments !== null}
        onClose={() => setSelectedPostForComments(null)}
        currentUser={currentUser}
        isAdminMode={isAdminActive}
        adminPassword={adminPassword}
        onCommentAdded={handleCommentAdded}
        onCommentRemoved={handleCommentRemoved}
      />

      {/* 2. Admin verification and console diagnostic terminal overlay */}
      <AdminPanel
        isOpen={isAdminPanelOpen}
        onClose={() => setIsAdminPanelOpen(false)}
        isAdminMode={isAdminActive}
        setAdminMode={setIsAdminActive}
        adminPassword={adminPassword}
        setAdminPassword={setAdminPassword}
        onDatabaseRefreshed={() => fetchPosts(true)}
      />

      {/* Back to top scroll button */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="fixed bottom-6 right-6 p-3 bg-[#0d091a] text-white hover:text-[#ff007f] border border-white/10 hover:border-[#ff007f]/40 rounded-full cursor-pointer z-30 shadow-2xl hover:scale-105 transition-all text-sm"
            id="btn-scroll-top"
          >
            ↑ TOP
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
