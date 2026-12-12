import { useState, useRef } from 'react';
import { Upload, X, FileVideo, AlertCircle } from 'lucide-react';
import { toast } from 'react-toastify';

export default function VideoUpload({ 
  value, 
  onChange, 
  disabled = false,
  maxSize = 250 * 1024 * 1024, // 250MB
  acceptedFormats = ['video/mp4', 'video/webm', 'video/ogg', 'video/avi', 'video/mov']
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  // The file whose upload failed, kept so Try again does not make the admin pick it again.
  const [failedFile, setFailedFile] = useState(null);
  const fileInputRef = useRef(null);

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const validateFile = (file) => {
    if (!file) return { valid: false, error: 'No file selected' };
    
    if (!acceptedFormats.includes(file.type)) {
      return { 
        valid: false, 
        error: `Invalid file type. Accepted formats: ${acceptedFormats.map(f => f.split('/')[1]).join(', ')}` 
      };
    }
    
    if (file.size > maxSize) {
      return { 
        valid: false, 
        error: `File too large. Maximum size: ${formatFileSize(maxSize)}` 
      };
    }
    
    return { valid: true };
  };

  const handleFileSelect = async (file) => {
    const validation = validateFile(file);
    if (!validation.valid) {
      toast.error(validation.error);
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setFailedFile(null);

    try {
      // Step 1: Get presigned URL
      const response = await fetch('/api/v1/admin/courses/introduction-video/presign', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error('Failed to get upload URL');
      }

      const { uploadUrl, videoUrl } = await response.json();

      // Step 2: Upload directly to R2
      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type
        }
      });

      if (!uploadResponse.ok) {
        throw new Error('Failed to upload video');
      }

      // Step 3: Update form with video URL
      onChange(videoUrl);
      toast.success('Video uploaded successfully');
      
    } catch (error) {
      console.error('Upload error:', error);
      setFailedFile(file);
    } finally {
      setUploading(false);
      setUploadProgress(0);
      // Let the same file be picked again from the dialog.
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (disabled || uploading) return;
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleFileInputChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleRemove = () => {
    onChange('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const openFileDialog = () => {
    if (disabled || uploading) return;
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-[var(--ff-text-1)]">
          Introduction video
        </label>
        {value && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={disabled || uploading}
            className="inline-flex h-8 items-center rounded-lg px-2.5 text-[var(--ff-loss)] hover:bg-[var(--ff-loss-soft)] text-sm disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors"
          >
            <X className="w-4 h-4 mr-1" />
            Remove
          </button>
        )}
      </div>

      {value ? (
        // Video Preview
        <div className="bg-[var(--ff-sunken)] rounded-lg p-4 border-2 border-dashed border-[var(--ff-border)]">
          <div className="flex items-center gap-4">
            <div className="flex-shrink-0">
              <div className="w-16 h-16 bg-[var(--ff-primary-soft)] rounded-lg flex items-center justify-center">
                <FileVideo className="w-8 h-8 text-[var(--ff-link)]" />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[var(--ff-text-1)]">Introduction video</p>
              <p className="text-sm text-[var(--ff-text-2)]">Video uploaded successfully</p>
              <div className="mt-2">
                <video
                  src={value}
                  controls
                  className="w-full max-w-md h-32 rounded border border-[var(--ff-border)]"
                  preload="metadata"
                >
                  Your browser does not support the video tag.
                </video>
              </div>
            </div>
          </div>
        </div>
      ) : (
        // Upload Area
        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          onDragEnter={(e) => e.preventDefault()}
          className={`relative border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
            disabled || uploading
              ? 'border-[var(--ff-border)] bg-[var(--ff-sunken)] cursor-not-allowed'
              : 'border-[var(--ff-border-strong)] hover:border-[var(--ff-border-strong)] cursor-pointer'
          }`}
          onClick={openFileDialog}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={acceptedFormats.join(',')}
            onChange={handleFileInputChange}
            disabled={disabled || uploading}
            className="hidden"
          />

          {uploading ? (
            <div className="space-y-2">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--ff-primary)] mx-auto"></div>
              <p className="text-sm text-[var(--ff-text-2)]">Uploading video...</p>
              {uploadProgress > 0 && (
                <div className="w-full bg-[var(--ff-border-strong)] rounded-full h-2">
                  <div 
                    className="bg-[var(--ff-primary)] h-2 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  ></div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <Upload className="mx-auto h-8 w-8 text-[var(--ff-text-3)]" />
              <div>
                <p className="text-sm text-[var(--ff-text-2)]">
                  <span className="font-medium text-[var(--ff-link)]">Click to upload</span> or drag and drop
                </p>
                <p className="text-xs text-[var(--ff-text-2)]">
                  Video files up to {formatFileSize(maxSize)}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {failedFile && !uploading && !value && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-loss-soft)] px-3 py-2">
          <p className="min-w-0 text-sm text-[var(--ff-loss)]">
            Couldn’t upload {failedFile.name}. Nothing was saved. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => handleFileSelect(failedFile)}
            disabled={disabled}
            className="inline-flex h-8 shrink-0 items-center rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 text-sm font-semibold text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)] disabled:opacity-60"
          >
            Try again
          </button>
        </div>
      )}

      <div className="bg-[var(--ff-primary-soft)] border border-[var(--ff-border)] rounded-lg p-3">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-[var(--ff-link)] mt-0.5 flex-shrink-0" />
          <div className="text-sm text-[var(--ff-link)]">
            <p className="font-medium">Introduction video guidelines:</p>
            <ul className="mt-1 space-y-1 text-xs">
              <li>• This video will be accessible to all logged-in users without purchase</li>
              <li>• Maximum file size: {formatFileSize(maxSize)}</li>
              <li>• Supported formats: {acceptedFormats.map(f => f.split('/')[1]).join(', ')}</li>
              <li>• Use this to provide a preview or introduction to your course content</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
