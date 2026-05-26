export type ReactionType = 'fire' | 'clown' | 'skull' | 'alien' | 'heart';

export type MoodTag = 'chaotic' | 'funny' | 'midnight' | 'existential' | 'confession' | 'rant' | 'meta';

export interface Post {
  id: string;
  content: string;
  authorName: string;
  authorAvatar: string; // seed or name identifier for avatar
  createdAt: string; // ISO string
  moodTag: string; // with '#' or purely mood tag name
  reactions: Record<ReactionType, number>;
  userReactions: Record<string, ReactionType>; // maps userId -> reactionType to allow toggle
  commentsCount: number;
  reportsCount: number;
  reporterIds: string[]; // list of userId to prevent multiple reports
  isPinned?: boolean;
  hidden?: boolean;
}

export interface Comment {
  id: string;
  postId: string;
  content: string;
  authorName: string;
  authorAvatar: string;
  createdAt: string; // ISO string
}

export interface dbSchema {
  posts: Post[];
  comments: Comment[];
}
