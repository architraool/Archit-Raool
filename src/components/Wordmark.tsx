import React from 'react';

interface WordmarkProps {
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const Wordmark: React.FC<WordmarkProps> = ({
  tone = 'dark',
  size = 'md',
  className = '',
}) => {
  const sizeClass =
    size === 'sm'
      ? 'text-[17px]'
      : size === 'lg'
        ? 'text-[34px] sm:text-[40px]'
        : 'text-[21px]';

  const topColor = tone === 'light' ? 'text-white' : 'text-[var(--color-steel-deep)]';
  const ampColor = tone === 'light' ? 'text-[#F6B4A2]' : 'text-[var(--color-coral-strong)]';
  const bottomColor = tone === 'light' ? 'text-white' : 'text-[var(--color-steel)]';

  return (
    <span
      className={`inline-flex flex-col font-bold leading-[0.94] tracking-[-0.03em] select-none whitespace-nowrap shrink-0 ${sizeClass} ${className}`}
      aria-label="Lost and Found"
    >
      <span className={topColor}>
        Lost <span className={ampColor}>&amp;</span>
      </span>
      <span className={bottomColor}>Found</span>
    </span>
  );
};
