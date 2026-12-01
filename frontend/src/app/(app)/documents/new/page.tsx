'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { UploadDropzone } from '@/components/documents/UploadDropzone';
import { Card } from '@/components/ui/Card';
import { api, ApiClientError } from '@/lib/api';

export default function NewDocumentPage() {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelected = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const doc = await api.uploadDocument(file);
      router.push(`/documents/${doc._id}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Failed to extract invoice. Please verify the file and try again.');
      }
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso-700 hover:text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to documents
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-espresso">
          Upload Commercial Invoice
        </h1>
        <p className="mt-1 text-sm text-espresso-700">
          Upload a PDF, PNG, or JPG invoice. CustomsIQ extracts the header and line items in memory without storing the original file.
        </p>
      </div>

      <Card className="p-6">
        <UploadDropzone
          onFileSelected={(file) => void handleFileSelected(file)}
          uploading={uploading}
          error={error}
        />
      </Card>
    </div>
  );
}
