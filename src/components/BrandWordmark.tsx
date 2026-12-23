interface BrandWordmarkProps {
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
}

export function BrandWordmark({ tone = 'dark', size = 'md' }: BrandWordmarkProps) {
  const textColor = tone === 'light' ? 'text-white' : 'text-[#1E293B]';
  const ampColor = tone === 'light' ? 'text-[#F5B4A3]' : 'text-[#E27A63]';

  const sizeClasses =
    size === 'sm'
      ? 'text-[15px] leading-[1.02]'
      : size === 'lg'
        ? 'text-[34px] leading-[0.98]'
        : 'text-[22px] leading-[1.02]';

  return (
    <span
      className={`inline-flex flex-col font-bold tracking-tight select-none whitespace-nowrap shrink-0 ${sizeClasses} ${textColor}`}
      aria-label="Lost and Found"
    >
      <span>
        Lost <span className={ampColor}>&amp;</span>
      </span>
      <span>Found</span>
    </span>
  );
}
