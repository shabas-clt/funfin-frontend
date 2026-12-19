import { useRef, useState } from 'react';
import { UploadCloud, X, Loader2 } from 'lucide-react';
import { uploadImage, deleteObject } from '@/api/media';

// `deleteOnRemove` (default true) deletes the stored file when the image is removed or replaced.
// Pass false for a field whose value may point at a file another field still uses.
export default function ImageUploader({ value, onChange, label = 'Cover Image', accept = 'image/*', maxMb = 10, deleteOnRemove = true }) {
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  // The last upload that failed: { name, message, file } (file is kept so Try again can resend it).
  const [failed, setFailed] = useState(null);

  const handlePick = () => inputRef.current?.click();

  const upload = async (file) => {
    setFailed(null);
    setProgress(0);
    setIsUploading(true);
    try {
      const previousKey = value;
      const { url } = await uploadImage(file, { onProgress: setProgress });
      onChange(url);
      // If the admin was replacing an existing image, drop the old one.
      if (previousKey && deleteOnRemove) deleteObject(previousKey);
    } catch (err) {
      setFailed({ name: file.name, message: typeof err === 'string' ? err : 'Check your connection and try again.', file });
    } finally {
      setIsUploading(false);
      setProgress(0);
    }
  };

  const handleFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > maxMb * 1024 * 1024) {
      setFailed({ name: file.name, message: `It is larger than ${maxMb} MB.` });
      return;
    }
    upload(file);
  };

  const handleClear = async () => {
    if (!value) return;
    const removed = value;
    onChange('');
    if (deleteOnRemove) deleteObject(removed);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-sm font-medium text-[var(--ff-text-1)]">{label}</label>
        {value ? (
          <button type="button" onClick={handleClear} className="-my-2 inline-flex h-8 items-center rounded-lg px-2 text-xs font-medium text-[var(--ff-loss)] hover:bg-[var(--ff-loss-soft)]">Remove</button>
        ) : null}
      </div>
      <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={handleFile} />

      {value ? (
        <div className="relative rounded-xl overflow-hidden border border-[var(--ff-border)] bg-[var(--ff-sunken)]">
          <img src={value} alt="preview" className="w-full h-40 object-cover" />
        </div>
      ) : (
        <button
          type="button"
          onClick={handlePick}
          disabled={isUploading}
          className="w-full h-40 rounded-xl border-2 border-dashed border-[var(--ff-border)] bg-[var(--ff-sunken)] flex flex-col items-center justify-center text-sm text-[var(--ff-text-2)] hover:border-[var(--ff-primary)] hover:text-[var(--ff-link)] transition-colors"
        >
          {isUploading ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin mb-2" />
              <span>Uploading... {progress}%</span>
            </>
          ) : (
            <>
              <UploadCloud className="w-6 h-6 mb-2" />
              <span>Click to upload image</span>
              <span className="text-xs text-[var(--ff-text-3)] mt-1">JPG / PNG / WEBP up to {maxMb} MB</span>
            </>
          )}
        </button>
      )}
      {failed && !isUploading && (
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-[var(--ff-loss)]/30 bg-[var(--ff-loss-soft)] px-3 py-2 text-[13px] text-[var(--ff-text-1)]">
          <span className="min-w-0 flex-1">Couldn’t upload <b className="font-semibold">{failed.name}</b>. {failed.message}</span>
          {failed.file && <button type="button" onClick={() => upload(failed.file)} className="inline-flex h-8 items-center rounded-lg px-2.5 text-[13px] font-semibold text-[var(--ff-link)] hover:bg-[var(--ff-hover)]">Try again</button>}
          <button type="button" onClick={handlePick} className="inline-flex h-8 items-center rounded-lg px-2.5 text-[13px] font-semibold text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)]">Choose another file</button>
        </div>
      )}
    </div>
  );
}
