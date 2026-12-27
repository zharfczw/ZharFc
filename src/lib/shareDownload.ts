import { getYouTubeEmbedUrl, isDirectVideoUrl } from './types';

function sanitizeFilename(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || fallback;
}

function guessExtension(url: string, mimeType?: string, isVideo?: boolean): string {
  if (mimeType) {
    if (mimeType.includes('mp4')) return 'mp4';
    if (mimeType.includes('webm')) return 'webm';
    if (mimeType.includes('quicktime') || mimeType.includes('mov')) return 'mov';
    if (mimeType.includes('png')) return 'png';
    if (mimeType.includes('webp')) return 'webp';
    if (mimeType.includes('gif')) return 'gif';
    if (mimeType.includes('svg')) return 'svg';
    if (mimeType.includes('jpeg') || mimeType.includes('jpg')) return 'jpg';
  }
  const match = url.match(/\.([a-z0-9]{2,5})(\?|#|$)/i);
  if (match && !url.startsWith('data:') && !url.startsWith('blob:')) {
    return match[1].toLowerCase();
  }
  return isVideo ? 'mp4' : 'jpg';
}

function triggerAnchorDownload(href: string, filename: string): void {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function openExternalLink(href: string): void {
  const link = document.createElement('a');
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function canDownloadUrl(url: string): boolean {
  if (!url) return false;
  return !getYouTubeEmbedUrl(url);
}

export async function downloadMediaFile(
  url: string,
  title: string,
  isVideoHint?: boolean,
): Promise<'downloaded' | 'opened' | 'unavailable'> {
  if (!url || getYouTubeEmbedUrl(url)) {
    return 'unavailable';
  }

  const isVideo = isVideoHint ?? isDirectVideoUrl(url);
  const baseName = sanitizeFilename(title, isVideo ? 'zhar-fc-video' : 'zhar-fc-photo');

  // Local blob:, data:, or same-origin bundled assets download immediately
  if (url.startsWith('blob:') || url.startsWith('data:')) {
    const mimeMatch = url.startsWith('data:') ? url.match(/^data:([^;]+);/)?.[1] : undefined;
    const ext = guessExtension(url, mimeMatch, isVideo);
    triggerAnchorDownload(url, `${baseName}.${ext}`);
    return 'downloaded';
  }

  if (url.startsWith('/')) {
    const ext = guessExtension(url, undefined, isVideo);
    triggerAnchorDownload(url, `${baseName}.${ext}`);
    return 'downloaded';
  }

  // External https:// URLs — fetch as Blob when CORS allows, otherwise open in a new tab
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Download failed');
    const blob = await res.blob();
    const ext = guessExtension(url, blob.type, isVideo);
    const objUrl = URL.createObjectURL(blob);
    triggerAnchorDownload(objUrl, `${baseName}.${ext}`);
    window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
    return 'downloaded';
  } catch {
    openExternalLink(url);
    return 'opened';
  }
}

export async function shareContent(payload: {
  title: string;
  text: string;
  url?: string;
}): Promise<'shared' | 'copied' | 'failed'> {
  const shareUrl = payload.url || window.location.href;
  const fullText = [payload.title, payload.text, shareUrl].filter(Boolean).join('\n');

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: shareUrl,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(fullText);
      return 'copied';
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = fullText;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok ? 'copied' : 'failed';
  } catch {
    return 'failed';
  }
}

export function shareViaWhatsapp(payload: {
  title: string;
  text?: string;
  url?: string;
}): void {
  const shareUrl = payload.url || window.location.href;
  const lines = [payload.title];
  if (payload.text) lines.push(payload.text);
  lines.push(shareUrl);
  openExternalLink(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`);
}
