import React, { useState, useEffect } from 'react';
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
import type { ItemType } from '../types';
import { safeExternalPhotoUrl } from '../constants';

interface ItemPhotoProps {
  src: string;
  alt: string;
  category: string;
  type: ItemType;
  className?: string;
  imgClassName?: string;
  iconSize?: number;
  showLabel?: boolean;
}

function getCategoryIcon(category: string, size: number) {
  switch (category) {
    case 'Electronics':
      return <Smartphone size={size} strokeWidth={1.6} aria-hidden="true" />;
    case 'ID Card':
      return <CreditCard size={size} strokeWidth={1.6} aria-hidden="true" />;
    case 'Keys':
      return <KeyRound size={size} strokeWidth={1.6} aria-hidden="true" />;
    case 'Wallet':
      return <Wallet size={size} strokeWidth={1.6} aria-hidden="true" />;
    case 'Books':
      return <BookOpen size={size} strokeWidth={1.6} aria-hidden="true" />;
    case 'Clothing':
      return <Shirt size={size} strokeWidth={1.6} aria-hidden="true" />;
    case 'Bag':
      return <Backpack size={size} strokeWidth={1.6} aria-hidden="true" />;
    default:
      return <Package size={size} strokeWidth={1.6} aria-hidden="true" />;
  }
}

export const ItemPhoto: React.FC<ItemPhotoProps> = ({
  src,
  alt,
  category,
  type,
  className = '',
  imgClassName = '',
  iconSize = 36,
  showLabel = true,
}) => {
  const safeSrc = safeExternalPhotoUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [safeSrc]);

  const showImage = Boolean(safeSrc) && !failed;
  const fallbackBg =
    type === 'found'
      ? 'bg-gradient-to-br from-[#FDF1EC] via-[#F9E3DA] to-[#F4D4C7] text-[var(--color-coral-strong)]'
      : 'bg-gradient-to-br from-[#EDF2F7] via-[#E0E9F2] to-[#D1DFEC] text-[var(--color-steel)]';

  return (
    <div className={`relative overflow-hidden ${fallbackBg} ${className}`}>
      {showImage ? (
        <img
          src={safeSrc}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center">
          <div className="opacity-85">{getCategoryIcon(category, iconSize)}</div>
          {showLabel && (
            <span className="text-xs font-medium opacity-80 line-clamp-1">
              {category || 'No photo'}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
