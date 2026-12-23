import { useState, useEffect } from 'react';
import {
  Backpack,
  BookOpen,
  CreditCard,
  KeyRound,
  Package,
  Shirt,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { isSafeHttpUrl } from '../lib/utils';

interface ItemPhotoProps {
  src: string;
  alt: string;
  category: string;
  type: 'lost' | 'found';
  className?: string;
  imgClassName?: string;
  compact?: boolean;
  onZoom?: () => void;
}

function getCategoryIcon(category: string) {
  const lower = category.toLowerCase();
  if (lower.includes('electr')) return Smartphone;
  if (lower.includes('id')) return CreditCard;
  if (lower.includes('key')) return KeyRound;
  if (lower.includes('wallet')) return Wallet;
  if (lower.includes('book')) return BookOpen;
  if (lower.includes('cloth')) return Shirt;
  if (lower.includes('bag')) return Backpack;
  return Package;
}

export function ItemPhoto({
  src,
  alt,
  category,
  type,
  className = '',
  imgClassName = '',
  compact = false,
  onZoom,
}: ItemPhotoProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const validSrc = isSafeHttpUrl(src) && !failed;
  const Icon = getCategoryIcon(category);
  const bgTone =
    type === 'found'
      ? 'bg-gradient-to-br from-[#FDF0EC] via-[#F9E3DC] to-[#F3D1C7] text-[#8A3928]'
      : 'bg-gradient-to-br from-[#EBF0F5] via-[#DCE5EE] to-[#CBD7E4] text-[#2C4359]';

  if (!validSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 select-none ${bgTone} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon className={compact ? 'h-6 w-6 opacity-80' : 'h-10 w-10 opacity-75'} strokeWidth={1.6} />
        {!compact && (
          <span className="text-xs font-medium opacity-75 px-3 text-center truncate max-w-full">
            {category || 'Campus Item'}
          </span>
        )}
      </div>
    );
  }

  if (onZoom) {
    return (
      <button
        type="button"
        onClick={onZoom}
        className={`relative block overflow-hidden cursor-zoom-in group focus-visible:outline-2 focus-visible:outline-offset-2 ${className}`}
        aria-label={`Zoom photo of ${alt}`}
      >
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${imgClassName}`}
        />
      </button>
    );
  }

  return (
    <div className={`relative overflow-hidden ${bgTone} ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
