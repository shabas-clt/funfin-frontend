import { useEffect, useRef, useState } from 'react';
import { UploadCloud, Loader2, Film } from 'lucide-react';
import { uploadVideo, deleteObject } from '@/api/media';

// Reads the duration of a local (pre-upload) video file by loading it
// into a transient HTMLVideoElement. Used to give the admin a preview
// and to compute `durationSec` without relying on the backend.
function probeVideoMetadata(file) {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = objectUrl;
    video.onloadedmetadata = () => {
      resolve({
        durationSec: Math.round(video.duration || 0),
        objectUrl,
      });
    };
    video.onerror = () => resolve({ durationSec: 0, objectUrl });
  });
}

// Matches the backend (_VIDEO_SIZE_LIMIT) and nginx client_max_body_size on
// admin-api. Change all three together.
const DEFAULT_MAX_MB = 1024;
const formatLimit = (mb) => (mb >= 1024 ? `${+(mb / 1024).toFixed(1)} GB` : `${mb} MB`);

export default function VideoUploader({
  value,
  durationSec = 0,
  onChange,
  label = 'Video',
  maxMb = DEFAULT_MAX_MB,
}) {
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  // The last upload that failed: { name, message, file } (file is kept so Try again can resend it).
  const [failed, setFailed] = useState(null);
  // Pre-upload preview URL (blob: ...) so the admin can watch the clip
  // before we push it to R2.
  const [previewUrl, setPreviewUrl] = useState('');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handlePick = () => inputRef.current?.click();

  const upload = async (file) => {
    setFailed(null);
    const meta = await probeVideoMetadata(file);
    setPreviewUrl(meta.objectUrl);

    setProgress(0);
    setIsUploading(true);
    try {
      const previousKey = value;
      const { url } = await uploadVideo(file, { onProgress: setProgress });
      onChange({ url, durationSec: meta.durationSec });
      if (previousKey) deleteObject(previousKey);
    } catch (err) {
      setFailed({ name: file.name, message: typeof err === 'string' ? err : 'Check your connection and try again.', file });
      setPreviewUrl('');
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
      setFailed({ name: file.name, message: `It is larger than ${formatLimit(maxMb)}.` });
      return;
    }
    upload(file);
  };

  const handleClear = async () => {
    if (!value && !previewUrl) return;
    const removed = value;
    setPreviewUrl('');
    onChange({ url: '', durationSec: 0 });
    if (removed) deleteObject(removed);
  };

  const playableSrc = previewUrl || value;

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-sm font-medium text-[var(--ff-text-1)]">{label}</label>
        {playableSrc ? (
          <button type="button" onClick={handleClear} className="-my-2 inline-flex h-8 items-center rounded-lg px-2 text-xs font-medium text-[var(--ff-loss)] hover:bg-[var(--ff-loss-soft)]">Remove</button>
        ) : null}
      </div>
      <input ref={inputRef} type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={handleFile} />

      {playableSrc ? (
        <div className="rounded-xl overflow-hidden border border-[var(--ff-border)] bg-black">
          <video src={playableSrc} controls className="w-full max-h-64 bg-black" />
          {isUploading ? (
            <div className="p-2 text-xs text-white bg-black/80 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading… {progress}%
            </div>
          ) : durationSec ? (
            <div className="p-2 text-xs text-[var(--ff-text-3)] bg-black/80 flex items-center gap-2">
              <Film className="w-3.5 h-3.5" /> Duration: {Math.floor(durationSec / 60)}m {durationSec % 60}s
            </div>
          ) : null}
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
              <span>Click to upload video</span>
              <span className="text-xs text-[var(--ff-text-3)] mt-1">MP4 / WEBM / MOV up to {formatLimit(maxMb)}</span>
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
