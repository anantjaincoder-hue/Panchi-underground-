const PREFIXES = [
  'ghost', 'void', 'pixel', 'cyber', 'neural', 'matrix', 'glitch', 'static',
  'toxic', 'vapor', 'chrono', 'dust', 'crypto', 'zero', 'neon', 'proxy',
  'vector', 'quantum', 'pulse', 'spectre', 'omega', 'helix', 'syndrome'
];

const AVATAR_COLORS = [
  'pink',   // #ff007f (neon pink)
  'cyan',   // #00ffff (neon cyan)
  'lime',   // #39ff14 (neon green)
  'violet', // #8a2be2 (violet)
  'orange', // #ff6b00 (neon orange)
  'amber'   // #ffaa00 (warning amber)
];

export interface AnonymousUser {
  userId: string;
  username: string;
  avatarColor: string;
}

export function getOrCreateAnonymousUser(): AnonymousUser {
  if (typeof window === 'undefined') {
    return { userId: 'server', username: 'server_soul', avatarColor: 'pink' };
  }

  const storedAuth = localStorage.getItem('panchi_underground_user');
  if (storedAuth) {
    try {
      return JSON.parse(storedAuth);
    } catch (e) {
      // If corrupted, fallback to generating new
    }
  }

  // Generate new anonymous identity
  const randPrefix = PREFIXES[Math.floor(Math.random() * PREFIXES.length)];
  const randNum = Math.floor(100 + Math.random() * 899); // 100 to 999
  const username = `${randPrefix}${randNum}`;
  
  const randColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const userId = `usr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const user: AnonymousUser = {
    userId,
    username,
    avatarColor: randColor
  };

  localStorage.setItem('panchi_underground_user', JSON.stringify(user));
  return user;
}

export function getAvatarStyle(color: string): { borderClass: string; textClass: string; bgClass: string; ringClass: string } {
  switch (color) {
    case 'pink':
      return {
        borderClass: 'border-[#ff007f]/40 hover:border-[#ff007f]',
        textClass: 'text-[#ff007f]',
        bgClass: 'bg-[#ff007f]/10',
        ringClass: 'ring-[#ff007f]'
      };
    case 'cyan':
      return {
        borderClass: 'border-[#00ffff]/40 hover:border-[#00ffff]',
        textClass: 'text-[#00ffff]',
        bgClass: 'bg-[#00ffff]/10',
        ringClass: 'ring-[#00ffff]'
      };
    case 'lime':
      return {
        borderClass: 'border-[#39ff14]/40 hover:border-[#39ff14]',
        textClass: 'text-[#39ff14]',
        bgClass: 'bg-[#39ff14]/10',
        ringClass: 'ring-[#39ff14]'
      };
    case 'violet':
      return {
        borderClass: 'border-[#8a2be2]/40 hover:border-[#8a2be2]',
        textClass: 'text-[#c084fc]',
        bgClass: 'bg-[#8a2be2]/15',
        ringClass: 'ring-[#8a2be2]'
      };
    case 'orange':
      return {
        borderClass: 'border-[#ff6b00]/40 hover:border-[#ff6b00]',
        textClass: 'text-[#ff6b00]',
        bgClass: 'bg-[#ff6b00]/10',
        ringClass: 'ring-[#ff6b00]'
      };
    case 'amber':
    default:
      return {
        borderClass: 'border-[#ffaa00]/40 hover:border-[#ffaa00]',
        textClass: 'text-[#ffaa00]',
        bgClass: 'bg-[#ffaa00]/10',
        ringClass: 'ring-[#ffaa00]'
      };
  }
}
