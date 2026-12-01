'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FilePlus2, FileText, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { DocumentSummaryDto } from '@/lib/types';

export default function DashboardPage() {
  const [documents, setDocuments] = useState<DocumentSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadDocuments = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listDocuments();
      setDocuments(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load documents'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDocuments();
  }, []);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      await api.deleteDocument(id);
      setDocuments((prev) => prev.filter((doc) => doc._id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to delete document'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-espresso">
            Commercial Invoices
          </h1>
          <p className="mt-1 text-sm text-espresso-700">
            Review extracted line items, classify HS codes, and approve before exporting pre-declaration drafts.
          </p>
        </div>

        <Link
          href="/documents/new"
          className="inline-flex items-center gap-2 rounded-lg border border-flare bg-flare px-4 py-2 text-sm font-medium text-sand-50 transition-colors hover:border-flare-600 hover:bg-flare-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare focus-visible:ring-offset-2 focus-visible:ring-offset-sand"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          Upload invoice
        </Link>
      </div>

      {error && (
        <div
          className="rounded-xl bg-flare px-4 py-3 text-sm font-semibold text-sand-50"
          role="alert"
        >
          {error}
        </div>
      )}

      {loading ? (
        <Card className="flex items-center justify-center p-12">
          <div className="flex items-center gap-3 text-espresso">
            <Spinner size="md" />
            <span className="text-sm font-medium">Loading documents...</span>
          </div>
        </Card>
      ) : documents.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sand-200 text-espresso">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-espresso">
            No commercial invoices yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-espresso-700">
            Upload a PDF, PNG, or JPG commercial invoice to extract line items and receive ITC-HS classification suggestions.
          </p>
          <div className="mt-5">
            <Link
              href="/documents/new"
              className="inline-flex items-center gap-2 rounded-lg border border-flare bg-flare px-4 py-2 text-sm font-medium text-sand-50 transition-colors hover:border-flare-600 hover:bg-flare-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Upload invoice
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead className="bg-espresso text-xs uppercase tracking-wider text-sand">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    File Name
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Invoice #
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Approved Items
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Created
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200 bg-sand-50">
                {documents.map((doc) => (
                  <tr key={doc._id} className="hover:bg-sand/60">
                    <td className="px-4 py-3 font-medium text-espresso">
                      <Link
                        href={`/documents/${doc._id}`}
                        className="underline decoration-sand-200 underline-offset-4 hover:text-flare hover:decoration-flare focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                      >
                        {doc.originalFileName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-espresso-700">
                      {doc.header.invoiceNumber ?? '-'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={doc.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-espresso">
                      {doc.approvedItems} / {doc.totalItems}
                    </td>
                    <td className="px-4 py-3 text-espresso-700">
                      {formatDate(doc.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {confirmDeleteId === doc._id ? (
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            loading={deletingId === doc._id}
                            onClick={() => void handleDelete(doc._id)}
                          >
                            Confirm delete
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/documents/${doc._id}`}
                            className="rounded-md border border-sand-200 px-3 py-1.5 text-xs font-medium text-espresso hover:bg-sand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                          >
                            Open
                          </Link>
                          <button
                            type="button"
                            aria-label={`Delete ${doc.originalFileName}`}
                            onClick={() => setConfirmDeleteId(doc._id)}
                            className="rounded-md p-1.5 text-espresso-700 hover:bg-sand-200 hover:text-flare focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
