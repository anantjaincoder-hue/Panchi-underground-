import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { Post, Comment, ReactionType } from './src/types';

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;
const DB_FILE = path.join(process.cwd(), 'posts_db.json');
const ADMIN_PASSWORD = process.env.ADMIN_SECRET_PASSWORD || 'panchi_secret_key';

app.use(express.json());

// Helper to read database
function readDb(): { posts: Post[]; comments: Comment[] } {
  try {
    if (!fs.existsSync(DB_FILE)) {
      return { posts: [], comments: [] };
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (error) {
    console.error('Error reading database:', error);
    return { posts: [], comments: [] };
  }
}

// Helper to write database
function writeDb(data: { posts: Post[]; comments: Comment[] }) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error writing database:', error);
  }
}

// Admin Password Check Middleware
const checkAdmin = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers['x-admin-password'];
  if (authHeader === ADMIN_PASSWORD) {
    next();
  } else {
    res.status(401).json({ error: 'Unauthorized: Invalid admin password' });
  }
};

// --- API ENDPOINTS ---

// 1. Verify Admin Password
app.post('/api/admin/verify', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    res.json({ authorized: true });
  } else {
    res.status(401).json({ authorized: false, error: 'Incorrect code' });
  }
});

// 2. Fetch Posts
app.get('/api/posts', (req, res) => {
  const { tag, search, sort, page = '1', limit = '10' } = req.query;
  const db = readDb();
  
  // Exclude hidden posts for standard feed
  let filteredPosts = db.posts.filter(p => !p.hidden);

  // Filter by tag
  if (tag && typeof tag === 'string') {
    const formattedTag = tag.startsWith('#') ? tag : `#${tag}`;
    filteredPosts = filteredPosts.filter(p => p.moodTag.toLowerCase() === formattedTag.toLowerCase());
  }

  // Search filter
  if (search && typeof search === 'string') {
    const term = search.toLowerCase();
    filteredPosts = filteredPosts.filter(p => 
      p.content.toLowerCase().includes(term) || 
      p.authorName.toLowerCase().includes(term) ||
      p.moodTag.toLowerCase().includes(term)
    );
  }

  // Sort logic
  if (sort === 'trending') {
    // Score criteria: total reactions + commentsCount * 3 + (isPinned ? 100 : 0)
    const computeScore = (post: Post) => {
      const rxCount = Object.values(post.reactions || {}).reduce((acc, val) => acc + (val || 0), 0);
      const score = rxCount + (post.commentsCount || 0) * 3;
      return score;
    };

    filteredPosts.sort((a, b) => {
      // Pinned posts always stay at the very top
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return computeScore(b) - computeScore(a);
    });
  } else {
    // Default sorting: Latest
    filteredPosts.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  // Pagination
  const p = parseInt(page as string, 10) || 1;
  const lim = parseInt(limit as string, 10) || 10;
  const startIndex = (p - 1) * lim;
  const paginatedPosts = filteredPosts.slice(startIndex, startIndex + lim);
  const hasMore = startIndex + lim < filteredPosts.length;

  res.json({
    posts: paginatedPosts,
    hasMore,
    total: filteredPosts.length
  });
});

// 3. Create Post
app.post('/api/posts', (req, res) => {
  const { content, moodTag, authorName, authorAvatar, creatorId } = req.body;

  if (!content || typeof content !== 'string' || content.trim().length === 0) {
    return res.status(400).json({ error: 'Content is required.' });
  }
  if (content.length > 500) {
    return res.status(400).json({ error: 'Max 500 characters.' });
  }

  const db = readDb();
  
  // Format mood tag (e.g., "#chaotic")
  let tag = moodTag || '#chaotic';
  if (!tag.startsWith('#')) {
    tag = `#${tag}`;
  }

  const newPost: Post = {
    id: `post-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    content: content.trim(),
    authorName: authorName || 'shrouded_soul',
    authorAvatar: authorAvatar || 'purple',
    createdAt: new Date().toISOString(),
    moodTag: tag,
    reactions: {
      fire: 0,
      clown: 0,
      skull: 0,
      alien: 0,
      heart: 0
    },
    userReactions: {}, // user reactions map: userId -> reactionType
    commentsCount: 0,
    reportsCount: 0,
    reporterIds: [],
    isPinned: false,
    hidden: false
  };

  db.posts.unshift(newPost);
  writeDb(db);

  res.status(201).json(newPost);
});

// 4. Toggle Reaction on a Post
app.post('/api/posts/:postId/react', (req, res) => {
  const { postId } = req.params;
  const { reactionType, userId } = req.body;

  if (!userId || typeof userId !== 'string') {
    return res.status(400).json({ error: 'userId is required' });
  }
  const permitted: ReactionType[] = ['fire', 'clown', 'skull', 'alien', 'heart'];
  if (!permitted.includes(reactionType)) {
    return res.status(400).json({ error: 'Invalid reaction type' });
  }

  const db = readDb();
  const post = db.posts.find(p => p.id === postId);

  if (!post) {
    return res.status(404).json({ error: 'Post not found' });
  }

  if (!post.userReactions) {
    post.userReactions = {};
  }
  if (!post.reactions) {
    post.reactions = { fire: 0, clown: 0, skull: 0, alien: 0, heart: 0 };
  }

  const existingReaction = post.userReactions[userId];

  if (existingReaction === reactionType) {
    // Remove reaction
    post.reactions[reactionType] = Math.max(0, (post.reactions[reactionType] || 1) - 1);
    delete post.userReactions[userId];
  } else {
    // If they already made a different reaction, decrement that first
    if (existingReaction) {
      post.reactions[existingReaction] = Math.max(0, (post.reactions[existingReaction] || 1) - 1);
    }
    // Set new reaction
    post.reactions[reactionType] = (post.reactions[reactionType] || 0) + 1;
    post.userReactions[userId] = reactionType;
  }

  writeDb(db);
  res.json({
    reactions: post.reactions,
    userReaction: post.userReactions[userId] || null
  });
});

// 5. Fetch Comments for a Post
app.get('/api/posts/:postId/comments', (req, res) => {
  const { postId } = req.params;
  const db = readDb();
  
  const comments = db.comments
    .filter(c => c.postId === postId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  res.json(comments);
});

// 6. Create Comment for a Post
app.post('/api/posts/:postId/comments', (req, res) => {
  const { postId } = req.params;
  const { content, authorName, authorAvatar } = req.body;

  if (!content || typeof content !== 'string' || content.trim().length === 0) {
    return res.status(400).json({ error: 'Comment content is required.' });
  }
  if (content.length > 300) {
    return res.status(400).json({ error: 'Max 300 characters.' });
  }

  const db = readDb();
  const postIndex = db.posts.findIndex(p => p.id === postId);

  if (postIndex === -1) {
    return res.status(404).json({ error: 'Post not found.' });
  }

  const newComment: Comment = {
    id: `comment-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    postId,
    content: content.trim(),
    authorName: authorName || 'anonymous_spectator',
    authorAvatar: authorAvatar || 'cyan',
    createdAt: new Date().toISOString()
  };

  db.comments.push(newComment);
  db.posts[postIndex].commentsCount = (db.posts[postIndex].commentsCount || 0) + 1;
  
  writeDb(db);

  res.status(201).json(newComment);
});

// 7. Report Post
app.post('/api/posts/:postId/report', (req, res) => {
  const { postId } = req.params;
  const { userId } = req.body;

  if (!userId || typeof userId !== 'string') {
    return res.status(400).json({ error: 'userId is required' });
  }

  const db = readDb();
  const post = db.posts.find(p => p.id === postId);

  if (!post) {
    return res.status(404).json({ error: 'Post not found' });
  }

  if (!post.reporterIds) {
    post.reporterIds = [];
  }

  if (post.reporterIds.includes(userId)) {
    return res.status(400).json({ error: 'You have already reported this post' });
  }

  post.reporterIds.push(userId);
  post.reportsCount = (post.reportsCount || 0) + 1;

  writeDb(db);
  res.json({ success: true, reportsCount: post.reportsCount });
});


// --- ADMIN PANELS ENDPOINTS (PROTECTED) ---

// A. Get reported / hidden / all posts for review
app.get('/api/admin/posts', checkAdmin, (req, res) => {
  const db = readDb();
  // Return all posts sorted by reportsCount descending, then state
  const adminPosts = [...db.posts].sort((a, b) => {
    if ((b.reportsCount || 0) !== (a.reportsCount || 0)) {
      return (b.reportsCount || 0) - (a.reportsCount || 0);
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
  res.json(adminPosts);
});

// B. Toggle Pinned State
app.post('/api/admin/posts/:postId/pin', checkAdmin, (req, res) => {
  const { postId } = req.params;
  const db = readDb();
  const post = db.posts.find(p => p.id === postId);

  if (!post) {
    return res.status(404).json({ error: 'Post not found' });
  }

  post.isPinned = !post.isPinned;
  writeDb(db);
  res.json({ success: true, isPinned: post.isPinned });
});

// C. Toggle Hidden state
app.post('/api/admin/posts/:postId/hide', checkAdmin, (req, res) => {
  const { postId } = req.params;
  const db = readDb();
  const post = db.posts.find(p => p.id === postId);

  if (!post) {
    return res.status(404).json({ error: 'Post not found' });
  }

  post.hidden = !post.hidden;
  writeDb(db);
  res.json({ success: true, hidden: post.hidden });
});

// D. Permanent Delete Post
app.delete('/api/admin/posts/:postId', checkAdmin, (req, res) => {
  const { postId } = req.params;
  const db = readDb();
  
  const initialPostCount = db.posts.length;
  db.posts = db.posts.filter(p => p.id !== postId);
  
  // also delete corresponding comments
  db.comments = db.comments.filter(c => c.postId !== postId);

  if (db.posts.length === initialPostCount) {
    return res.status(404).json({ error: 'Post not found' });
  }

  writeDb(db);
  res.json({ success: true, message: 'Post and comments deleted permanently' });
});

// E. Delete comment
app.delete('/api/admin/comments/:postId/:commentId', checkAdmin, (req, res) => {
  const { postId, commentId } = req.params;
  const db = readDb();

  const commentIndex = db.comments.findIndex(c => c.id === commentId);
  if (commentIndex === -1) {
    return res.status(404).json({ error: 'Comment not found' });
  }

  db.comments.splice(commentIndex, 1);

  // Decrement commentsCount of post
  const post = db.posts.find(p => p.id === postId);
  if (post) {
    post.commentsCount = Math.max(0, (post.commentsCount || 1) - 1);
  }

  writeDb(db);
  res.json({ success: true, message: 'Comment deleted successfully' });
});


// --- VITE PIPELINE SERVING ---

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`PANCHI UNDERGROUND running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
