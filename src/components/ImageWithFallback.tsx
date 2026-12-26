import { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  variant?: 'photo' | 'crest';
}

export function ImageWithFallback({
  src,
  alt,
  className = '',
  fallbackLabel = 'ZFC',
  variant = 'photo',
}: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    if (variant === 'crest') {
      return (
        <div
          className={`flex flex-col items-center justify-center bg-sapphire-900 text-white rounded-lg border border-gold-500/60 select-none ${className}`}
          aria-label={alt}
        >
          <span className="font-display font-extrabold tracking-tight leading-none text-[13px]">
            {fallbackLabel}
          </span>
        </div>
      );
    }

    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-sapphire-50 to-slate-100 text-slate-500 p-6 ${className}`}
        aria-label={alt}
      >
        <Shield className="w-8 h-8 text-sapphire-700/50 mb-2 stroke-[1.5]" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-600 text-center">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
