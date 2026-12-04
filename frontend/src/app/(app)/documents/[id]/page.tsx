'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Download,
  Save,
  Sparkles,
} from 'lucide-react';
import { AuditTimeline } from '@/components/documents/AuditTimeline';
import { ClassificationPanel } from '@/components/documents/ClassificationPanel';
import { InvoiceHeaderForm } from '@/components/documents/InvoiceHeaderForm';
import {
  EditableLineRow,
  LineItemsTable,
} from '@/components/documents/LineItemsTable';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { api, ApiClientError } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { computeTotalsSummary } from '@/lib/totals';
import {
  ApprovalSource,
  AuditLogDto,
  DocumentDto,
  InvoiceHeaderDto,
} from '@/lib/types';

function toEditableRows(doc: DocumentDto): EditableLineRow[] {
  return doc.lineItems.map((item) => ({
    clientKey: item._id,
    _id: item._id,
    description: item.description,
    quantity: item.quantity,
    unit: item.unit,
    unitPrice: item.unitPrice,
    totalValue: item.totalValue,
    countryOfOrigin: item.countryOfOrigin,
    material: item.material,
    use: item.use,
    classification: item.classification,
  }));
}

export default function DocumentDetailPage() {
  const params = useParams<{ id: string }>();
  const documentId = params.id;

  const [doc, setDoc] = useState<DocumentDto | null>(null);
  const [headerDraft, setHeaderDraft] = useState<InvoiceHeaderDto | null>(null);
  const [rowsDraft, setRowsDraft] = useState<EditableLineRow[]>([]);
  const [audits, setAudits] = useState<AuditLogDto[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [classifyingAll, setClassifyingAll] = useState(false);
  const [classifyingKey, setClassifyingKey] = useState<string | null>(null);
  const [approvingCode, setApprovingCode] = useState<string | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'json' | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const applyDocumentState = useCallback((loaded: DocumentDto) => {
    setDoc(loaded);
    setHeaderDraft(loaded.header);
    const editable = toEditableRows(loaded);
    setRowsDraft(editable);
    setHasUnsavedChanges(false);
    setSelectedKey((prev) => {
      if (prev && editable.some((r) => r.clientKey === prev)) {
        return prev;
      }
      return editable[0]?.clientKey ?? null;
    });
  }, []);

  const refreshAudits = useCallback(async () => {
    try {
      const entries = await api.getDocumentAudit(documentId);
      setAudits(entries);
    } catch {
      // Non-blocking
    }
  }, [documentId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      api.getDocument(documentId),
      api.getDocumentAudit(documentId),
    ])
      .then(([loadedDoc, loadedAudits]) => {
        if (!active) return;
        applyDocumentState(loadedDoc);
        setAudits(loadedAudits);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Failed to load document'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [documentId, applyDocumentState]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges]);

  const selectedLineItem = useMemo(() => {
    if (!doc || !selectedKey) return null;
    return doc.lineItems.find((item) => item._id === selectedKey) ?? null;
  }, [doc, selectedKey]);

  const allApproved = useMemo(() => {
    if (!doc || doc.lineItems.length === 0) return false;
    return doc.lineItems.every(
      (item) => item.classification.status === 'approved'
    );
  }, [doc]);

  const handleSaveChanges = async () => {
    if (!headerDraft) return;
    const emptyDesc = rowsDraft.some((r) => !r.description.trim());
    if (emptyDesc) {
      setError('Every line item must have a non-empty description.');
      return;
    }

    setSaving(true);
    setError(null);
    setStatusMessage('Saving document edits...');
    try {
      const updated = await api.updateDocument(documentId, {
        header: headerDraft,
        lineItems: rowsDraft.map((r) => ({
          ...(r._id ? { _id: r._id } : {}),
          description: r.description.trim(),
          quantity: r.quantity,
          unit: r.unit,
          unitPrice: r.unitPrice,
          totalValue: r.totalValue,
          countryOfOrigin: r.countryOfOrigin,
          material: r.material,
          use: r.use,
        })),
      });
      applyDocumentState(updated);
      await refreshAudits();
      setStatusMessage('Changes saved.');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to save changes'
      );
      setStatusMessage('');
    } finally {
      setSaving(false);
    }
  };

  const handleClassifyRow = async (
    itemId: string,
    clientKey: string,
    additionalInfo?: string
  ) => {
    setClassifyingKey(clientKey);
    setError(null);
    setStatusMessage('Classifying line item...');
    try {
      await api.classifyItem(documentId, itemId, additionalInfo);
      const refreshedDoc = await api.getDocument(documentId);
      applyDocumentState(refreshedDoc);
      await refreshAudits();
      setStatusMessage('Line item classified.');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to classify line item'
      );
      setStatusMessage('');
    } finally {
      setClassifyingKey(null);
    }
  };

  const handleClassifyAll = async () => {
    setClassifyingAll(true);
    setError(null);
    setStatusMessage('Classifying all unapproved line items...');
    try {
      const res = await api.classifyAll(documentId);
      applyDocumentState(res.document);
      await refreshAudits();
      if (res.classifiedCount === 0 && res.failed.length === 0) {
        setStatusMessage('All items are already approved.');
      } else if (res.failed.length > 0) {
        setStatusMessage(
          `${res.classifiedCount} items classified, ${res.failed.length} failed: ${res.failed[0].error}`
        );
      } else {
        setStatusMessage('Batch line classification complete.');
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to classify all items'
      );
      setStatusMessage('');
    } finally {
      setClassifyingAll(false);
    }
  };

  const handleApprove = async (
    itemId: string,
    code: string,
    source: ApprovalSource
  ) => {
    setApprovingCode(source === 'manual' ? `manual:${code}` : code);
    setError(null);
    setStatusMessage(`Approving HS code ${code}...`);
    try {
      const updated = await api.approveItem(documentId, itemId, code, source);
      applyDocumentState(updated);
      await refreshAudits();
      setStatusMessage(`Approved HS code ${code}.`);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to approve code'
      );
      setStatusMessage('');
    } finally {
      setApprovingCode(null);
    }
  };

  const handleExport = async (format: 'pdf' | 'json') => {
    setExportingFormat(format);
    setError(null);
    setStatusMessage(`Generating ${format.toUpperCase()} pre-declaration draft...`);
    try {
      const { blob, fileName } = await api.exportDocument(documentId, format);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      await refreshAudits();
      setStatusMessage(`Exported ${fileName}.`);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to export draft'
      );
      setStatusMessage('');
    } finally {
      setExportingFormat(null);
    }
  };

  if (loading) {
    return (
      <Card className="flex items-center justify-center p-12">
        <div className="flex items-center gap-3 text-espresso">
          <Spinner size="md" />
          <span className="text-sm font-medium">Loading invoice workspace...</span>
        </div>
      </Card>
    );
  }

  if (!doc || !headerDraft) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-semibold text-flare">
          {error ?? 'Document not found.'}
        </p>
        <div className="mt-4">
          <Link
            href="/dashboard"
            className="text-xs font-semibold text-espresso underline"
          >
            Return to documents
          </Link>
        </div>
      </Card>
    );
  }

  const exportBlockedTooltip = hasUnsavedChanges
    ? 'Save unsaved changes and approve every line item before exporting'
    : !allApproved
      ? 'Approve every line item before exporting the pre-declaration draft'
      : 'Export pre-declaration draft';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso-700 hover:text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to documents
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-espresso">
              {doc.originalFileName}
            </h1>
            <StatusBadge status={doc.status} />
            {hasUnsavedChanges && (
              <span className="rounded-md bg-flare px-2 py-0.5 text-xs font-semibold text-sand-50">
                Unsaved edits
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            disabled={!hasUnsavedChanges}
            loading={saving}
            onClick={() => void handleSaveChanges()}
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            Save changes
          </Button>

          <Button
            variant="secondary"
            disabled={hasUnsavedChanges || rowsDraft.length === 0}
            loading={classifyingAll}
            title={
              hasUnsavedChanges
                ? 'Save changes before classifying all items'
                : 'Classify all unapproved line items'
            }
            onClick={() => void handleClassifyAll()}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Classify all
          </Button>

          <Button
            variant="primary"
            disabled={!allApproved || hasUnsavedChanges}
            loading={exportingFormat === 'pdf'}
            title={exportBlockedTooltip}
            onClick={() => void handleExport('pdf')}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export PDF
          </Button>

          <Button
            variant="secondary"
            disabled={!allApproved || hasUnsavedChanges}
            loading={exportingFormat === 'json'}
            title={exportBlockedTooltip}
            onClick={() => void handleExport('json')}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON
          </Button>
        </div>
      </div>

      {!allApproved && (
        <p className="text-xs text-espresso-700">
          Export is disabled until every line item has an approved HS code.
        </p>
      )}

      <div aria-live="polite" className="sr-only">
        {statusMessage}
      </div>

      {error && (
        <div
          className="rounded-xl bg-flare px-4 py-3 text-sm font-semibold text-sand-50"
          role="alert"
        >
          {error}
        </div>
      )}

      <InvoiceHeaderForm
        header={headerDraft}
        onChange={(next) => {
          setHeaderDraft(next);
          setHasUnsavedChanges(true);
        }}
      />

      {(() => {
        const { lineItemsTotal, totalsMismatch } = computeTotalsSummary(
          rowsDraft,
          headerDraft.declaredTotalValue
        );
        if (!totalsMismatch) return null;
        return (
          <div
            role="alert"
            className="rounded-lg border-2 border-flare bg-sand-50 px-4 py-3 text-sm font-medium text-espresso"
          >
            Line items total{' '}
            <span className="font-mono font-bold">
              {formatMoney(lineItemsTotal, headerDraft.currency)}
            </span>{' '}
            does not match declared total{' '}
            <span className="font-mono font-bold">
              {formatMoney(headerDraft.declaredTotalValue, headerDraft.currency)}
            </span>
            . Review before exporting.
          </div>
        );
      })()}

      <LineItemsTable
        rows={rowsDraft}
        selectedKey={selectedKey}
        hasUnsavedChanges={hasUnsavedChanges}
        classifyingKey={classifyingKey}
        onSelectRow={(key) => setSelectedKey(key)}
        onChangeRow={(key, next) => {
          setRowsDraft((prev) =>
            prev.map((row) => (row.clientKey === key ? next : row))
          );
          setHasUnsavedChanges(true);
        }}
        onAddRow={() => {
          const newKey = `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          setRowsDraft((prev) => [
            ...prev,
            {
              clientKey: newKey,
              description: '',
              quantity: null,
              unit: null,
              unitPrice: null,
              totalValue: null,
              countryOfOrigin: null,
              material: null,
              use: null,
            },
          ]);
          setSelectedKey(newKey);
          setHasUnsavedChanges(true);
        }}
        onDeleteRow={(key) => {
          if (rowsDraft.length <= 1) return;
          setRowsDraft((prev) => prev.filter((row) => row.clientKey !== key));
          if (selectedKey === key) {
            setSelectedKey(null);
          }
          setHasUnsavedChanges(true);
        }}
        onClassifyRow={(itemId, key) =>
          void handleClassifyRow(itemId, key)
        }
      />

      <ClassificationPanel
        item={selectedLineItem}
        hasUnsavedChanges={hasUnsavedChanges}
        classifying={
          Boolean(selectedLineItem) &&
          classifyingKey === selectedLineItem?._id
        }
        approvingCode={approvingCode}
        onClassifyWithInfo={(itemId, info) =>
          void handleClassifyRow(itemId, itemId, info)
        }
        onApprove={(itemId, code, source) =>
          void handleApprove(itemId, code, source)
        }
      />

      <AuditTimeline entries={audits} />
    </div>
  );
}
