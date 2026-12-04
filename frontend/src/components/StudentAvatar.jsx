import { getAssetUrl, getInitials } from '../utils/formatters';

export default function StudentAvatar({ src, name, size = 'md' }) {
  const sizeClasses = {
    sm: 'h-9 w-9 text-xs',
    md: 'h-11 w-11 text-sm',
    lg: 'h-16 w-16 text-lg',
    xl: 'h-24 w-24 text-2xl',
  };

  if (src) {
    return (
      <img
        src={getAssetUrl(src)}
        alt={name}
        className={`${sizeClasses[size]} shrink-0 rounded-xl border border-gold-500/30 object-cover bg-obsidian-800`}
      />
    );
  }

  return (
    <div
      className={`${sizeClasses[size]} shrink-0 flex items-center justify-center rounded-xl border border-gold-500/30 bg-gradient-to-br from-obsidian-700 to-obsidian-900 font-bold text-gold-400`}
    >
      {getInitials(name)}
    </div>
  );
}
