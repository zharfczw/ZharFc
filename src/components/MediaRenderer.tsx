import { Play } from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';
import { getYouTubeEmbedUrl, isDirectVideoUrl } from '../lib/types';

interface VideoPlayerProps {
  src: string;
  title: string;
  className?: string;
}

export function VideoPlayer({ src, title, className = 'w-full h-full object-contain' }: VideoPlayerProps) {
  const youtubeEmbed = getYouTubeEmbedUrl(src);
  if (youtubeEmbed) {
    return (
      <iframe
        src={youtubeEmbed}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className="w-full h-full border-0"
      />
    );
  }
  return (
    <video
      src={src}
      controls
      playsInline
      preload="metadata"
      aria-label={title}
      className={className}
    />
  );
}

interface GalleryMediaThumbProps {
  src: string;
  alt: string;
  mediaType?: 'image' | 'video';
  className?: string;
  fallbackLabel?: string;
}

export function GalleryMediaThumb({
  src,
  alt,
  mediaType,
  className = 'w-full h-full object-cover',
  fallbackLabel,
}: GalleryMediaThumbProps) {
  const isVideo = mediaType === 'video' || Boolean(getYouTubeEmbedUrl(src)) || isDirectVideoUrl(src);

  if (!isVideo) {
    return (
      <ImageWithFallback
        src={src}
        alt={alt}
        className={className}
        fallbackLabel={fallbackLabel}
      />
    );
  }

  const youtubeEmbed = getYouTubeEmbedUrl(src);

  return (
    <div className="relative w-full h-full bg-slate-900 overflow-hidden">
      {youtubeEmbed ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-sapphire-950 text-white px-4 text-center">
          <p className="text-xs font-medium text-gold-300">Video</p>
          <p className="mt-1 text-xs text-slate-300 line-clamp-2">{alt}</p>
        </div>
      ) : (
        <video
          src={src}
          muted
          playsInline
          preload="metadata"
          className={className}
        />
      )}
      <div className="absolute inset-0 bg-slate-950/25 flex items-center justify-center pointer-events-none">
        <span className="w-11 h-11 rounded-full bg-white/95 text-sapphire-800 shadow-lg flex items-center justify-center">
          <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}
