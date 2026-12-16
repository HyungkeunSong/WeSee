import { useId } from 'react';

/** 같이봄 로고: 함께 자라는 막대 끝에 두 사람의 잎 (원본 public/favicon.svg) */
export function AppLogo({ size = 48, className = '' }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 130 130" className={className} aria-label="같이봄" role="img">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3B82F6" />
          <stop offset="1" stopColor="#9333EA" />
        </linearGradient>
      </defs>
      <rect width="130" height="130" rx="30" fill={`url(#${id})`} />
      <rect x="23" y="80" width="18" height="30" rx="5" fill="#fff" fillOpacity="0.5" />
      <rect x="48" y="65" width="18" height="45" rx="5" fill="#fff" fillOpacity="0.5" />
      <rect x="73" y="50" width="18" height="60" rx="5" fill="#fff" />
      <path d="M82 52C66 52 59 39 60 26C74 26 82 36 82 52Z" fill="#FFB8D2" />
      <path d="M82 48C99 48 107 32 105 18C90 18 82 30 82 48Z" fill="#B9DCFF" />
    </svg>
  );
}
