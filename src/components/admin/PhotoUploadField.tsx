import { useRef, useState, type ChangeEvent } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { readFileAsExactDataUrl } from '../../lib/localMedia';
import { VALIDATION_LIMITS } from '../../lib/types';

interface PhotoUploadFieldProps {
  label?: string;
  initials: string;
  tone?: 'sapphire' | 'gold';
  hostedUrl: string;
  localDataUrl: string;
  onHostedUrlChange: (url: string) => void;
  onLocalDataUrlChange: (dataUrl: string) => void;
  onError: (message: string) => void;
}

export function PhotoUploadField({
  label = 'Portrait photo',
  initials,
  tone = 'sapphire',
  hostedUrl,
  localDataUrl,
  onHostedUrlChange,
  onLocalDataUrlChange,
  onError,
}: PhotoUploadFieldProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const previewSrc = localDataUrl || hostedUrl;
  const showImage = Boolean(previewSrc) && !imgFailed;

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError('Please choose an image file (JPG, PNG, WebP).');
      e.target.value = '';
      return;
    }
    try {
      const dataUrl = await readFileAsExactDataUrl(file);
      setImgFailed(false);
      onLocalDataUrlChange(dataUrl);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to read that image file.');
    } finally {
      e.target.value = '';
    }
  }

  function handleClear() {
    setImgFailed(false);
    onLocalDataUrlChange('');
    onHostedUrlChange('');
  }

  return (
    <div className="space-y-2.5">
      <label className="block text-xs font-medium text-slate-700">{label} (optional)</label>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
        <div
          className={`w-16 h-16 rounded-full overflow-hidden shrink-0 border flex items-center justify-center font-display text-sm font-bold ${
            tone === 'gold'
              ? 'bg-gold-50 text-gold-700 border-gold-100'
              : 'bg-sapphire-50 text-sapphire-800 border-sapphire-200'
          }`}
        >
          {showImage ? (
            <img
              src={previewSrc}
              alt="Portrait preview"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{localDataUrl ? 'Replace photo' : 'Upload photo'}</span>
            </button>
            {(localDataUrl || hostedUrl) && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            )}
          </div>

          <input
            type="url"
            maxLength={VALIDATION_LIMITS.crestUrlMax}
            value={hostedUrl}
            onChange={(e) => {
              setImgFailed(false);
              onHostedUrlChange(e.target.value);
            }}
            placeholder="Or paste hosted https:// image link"
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
          />

          <p className="text-[11px] text-slate-500 leading-snug">
            Uploaded files stay unaltered in this browser. Paste an https:// link to sync across all devices.
          </p>
        </div>
      </div>
    </div>
  );
}
