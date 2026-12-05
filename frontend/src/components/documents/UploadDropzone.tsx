'use client';

import React, { useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
]);

const MAX_UPLOAD_MB = (() => {
  const parsed = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 15;
})();
const MAX_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

interface UploadDropzoneProps {
  onFileSelected: (file: File) => void;
  uploading: boolean;
  error?: string | null;
}

export function UploadDropzone({
  onFileSelected,
  uploading,
  error,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  const validateAndSelect = (file: File | undefined) => {
    if (!file) return;
    setClientError(null);

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const validType =
      ALLOWED_TYPES.has(file.type) ||
      ['pdf', 'png', 'jpg', 'jpeg'].includes(ext);

    if (!validType) {
      setClientError('Only PDF, PNG, and JPG/JPEG files are supported.');
      return;
    }

    if (file.size > MAX_BYTES) {
      setClientError(`File exceeds the ${MAX_UPLOAD_MB} MB size limit.`);
      return;
    }

    onFileSelected(file);
  };

  const openFilePicker = () => {
    if (!uploading) {
      inputRef.current?.click();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openFilePicker();
    }
  };

  const displayError = clientError || error;

  return (
    <div>
      <div
        role="button"
        tabIndex={uploading ? -1 : 0}
        aria-label={`Upload commercial invoice file (PDF, PNG, or JPG up to ${MAX_UPLOAD_MB} MB)`}
        aria-disabled={uploading}
        onClick={openFilePicker}
        onKeyDown={handleKeyDown}
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!uploading) {
            validateAndSelect(e.dataTransfer.files[0]);
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare ${
          dragging
            ? 'border-flare bg-sand-200/60'
            : 'border-sand-200 bg-sand-50 hover:border-espresso-300'
        } ${uploading ? 'cursor-wait opacity-75' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          className="sr-only"
          onChange={(e) => {
            validateAndSelect(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {uploading ? (
          <div className="flex flex-col items-center gap-3" aria-live="polite">
            <Spinner size="lg" className="text-flare" />
            <p className="text-sm font-semibold text-espresso">
              Extracting invoice header and line items...
            </p>
            <p className="text-xs text-espresso-700">
              Files are processed in memory and not stored on disk.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sand-200 text-espresso">
              <FileUp className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-espresso">
              Drag and drop your commercial invoice here, or click to browse
            </p>
            <p className="mt-1 text-xs text-espresso-700">
              Accepted formats: PDF, PNG, JPG (max {MAX_UPLOAD_MB} MB)
            </p>
          </>
        )}
      </div>

      {displayError && (
        <p className="mt-2 text-xs font-semibold text-flare" role="alert">
          {displayError}
        </p>
      )}
    </div>
  );
}
