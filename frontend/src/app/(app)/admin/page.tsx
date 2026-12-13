'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  adminApi,
  AdminAuditDto,
  AdminDocumentDto,
  AdminStatusDto,
  AdminTariffListDto,
  AdminUsageDto,
  AdminUserDto,
} from '@/lib/adminApi';

type Tab = 'status' | 'users' | 'documents' | 'usage' | 'tariffs' | 'audit';

export default function AdminPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('status');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [status, setStatus] = useState<AdminStatusDto | null>(null);
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [docs, setDocs] = useState<AdminDocumentDto[]>([]);
  const [usage, setUsage] = useState<AdminUsageDto | null>(null);
  const [tariffs, setTariffs] = useState<AdminTariffListDto | null>(null);
  const [tariffQuery, setTariffQuery] = useState('');
  const [audit, setAudit] = useState<AdminAuditDto[]>([]);

  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [uploadMode, setUploadMode] = useState<'upsert' | 'replace'>('upsert');
  const [confirmText, setConfirmText] = useState('');
  const [dryRunResult, setDryRunResult] = useState<Record<string, unknown> | null>(
    null
  );

  useEffect(() => {
    if (!loading && user?.role !== 'admin') {
      router.replace('/dashboard');
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (loading || user?.role !== 'admin') return;
    setError(null);
    if (tab === 'status') {
      adminApi.getStatus().then(setStatus).catch((e) => setError(e.message));
    } else if (tab === 'users') {
      adminApi.getUsers().then(setUsers).catch((e) => setError(e.message));
    } else if (tab === 'documents') {
      adminApi.getDocuments().then(setDocs).catch((e) => setError(e.message));
    } else if (tab === 'usage') {
      adminApi.getUsage().then(setUsage).catch((e) => setError(e.message));
    } else if (tab === 'tariffs') {
      adminApi
        .getTariffs(tariffQuery)
        .then(setTariffs)
        .catch((e) => setError(e.message));
    } else if (tab === 'audit') {
      adminApi.getAuditLogs().then(setAudit).catch((e) => setError(e.message));
    }
  }, [tab, user, loading, tariffQuery]);

  if (loading || user?.role !== 'admin') {
    return null;
  }

  async function handleToggleDisable(u: AdminUserDto) {
    setError(null);
    setNotice(null);
    try {
      const updated = await adminApi.toggleDisableUser(u.id);
      setUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
      setNotice(
        `${updated.email} is now ${updated.disabled ? 'disabled' : 'active'}.`
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function handleDeleteUser(u: AdminUserDto) {
    if (!window.confirm(`Delete user ${u.email} and all their documents?`)) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await adminApi.deleteUser(u.id);
      setUsers((prev) => prev.filter((x) => x.id !== u.id));
      setNotice(`Deleted user ${u.email}.`);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function handleDeleteDoc(d: AdminDocumentDto) {
    if (!window.confirm(`Delete document ${d.originalFileName}?`)) return;
    setError(null);
    setNotice(null);
    try {
      await adminApi.deleteDocument(d.id);
      setDocs((prev) => prev.filter((x) => x.id !== d.id));
      setNotice(`Deleted document ${d.originalFileName}.`);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function handleTariffUpload(dryRun: boolean) {
    if (!csvFile) return;
    setError(null);
    setNotice(null);
    const fd = new FormData();
    fd.append('file', csvFile);
    fd.append('mode', uploadMode);
    fd.append('dryRun', String(dryRun));
    if (uploadMode === 'replace' && !dryRun) {
      fd.append('confirmText', confirmText);
    }
    try {
      const res = await adminApi.uploadTariffs(fd);
      if (dryRun) {
        setDryRunResult(res);
      } else {
        setDryRunResult(null);
        setConfirmText('');
        setNotice(`Tariff update applied (${String(res.rowsApplied)} rows).`);
        adminApi.getTariffs(tariffQuery).then(setTariffs);
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'status', label: 'System Status' },
    { id: 'users', label: 'Users' },
    { id: 'documents', label: 'Documents' },
    { id: 'usage', label: 'Usage' },
    { id: 'tariffs', label: 'Tariffs' },
    { id: 'audit', label: 'Audit Logs' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-espresso">
          Admin Panel
        </h1>
        <p className="mt-1 text-sm text-espresso-700">
          Manage users, documents, tariff schedule, usage, and audit logs.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-sand-200 pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
              tab === t.id
                ? 'bg-espresso text-sand-50'
                : 'border border-sand-200 bg-sand-50 text-espresso hover:bg-sand-200/60'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-md border border-flare bg-sand-50 px-4 py-3 text-sm text-flare">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-sand-200 bg-sand-50 px-4 py-3 text-sm text-espresso">
          {notice}
        </div>
      )}

      {tab === 'status' && status && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border border-sand-200 bg-sand-50 p-4">
            <p className="text-xs font-semibold uppercase text-espresso-700">
              Database
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-espresso">
              {status.dbState}
            </p>
          </div>
          <div className="rounded-lg border border-sand-200 bg-sand-50 p-4">
            <p className="text-xs font-semibold uppercase text-espresso-700">
              LLM Provider / Model
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-espresso">
              {status.llmProvider}
              {status.geminiModel ? ` (${status.geminiModel})` : ''}
            </p>
          </div>
          <div className="rounded-lg border border-sand-200 bg-sand-50 p-4">
            <p className="text-xs font-semibold uppercase text-espresso-700">
              Collections
            </p>
            <p className="mt-1 font-mono text-xs text-espresso">
              Users: {status.counts.users} | Docs: {status.counts.documents} |
              Tariffs: {status.counts.tariffs} | Cache: {status.counts.cache}
            </p>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-x-auto rounded-lg border border-sand-200 bg-sand-50">
          <table className="w-full text-left text-sm">
            <thead className="bg-espresso text-sand-50">
              <tr>
                <th className="px-4 py-2.5">Name</th>
                <th className="px-4 py-2.5">Email</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2.5">{u.name}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{u.email}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{u.role}</td>
                  <td className="px-4 py-2.5 text-xs">
                    {u.disabled ? 'Disabled' : 'Active'}
                  </td>
                  <td className="space-x-2 px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleToggleDisable(u)}
                      className="rounded border border-sand-200 px-2.5 py-1 text-xs font-medium hover:bg-sand"
                    >
                      {u.disabled ? 'Enable' : 'Disable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(u)}
                      className="rounded bg-flare px-2.5 py-1 text-xs font-medium text-sand-50 hover:bg-flare-600"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'documents' && (
        <div className="overflow-x-auto rounded-lg border border-sand-200 bg-sand-50">
          <table className="w-full text-left text-sm">
            <thead className="bg-espresso text-sand-50">
              <tr>
                <th className="px-4 py-2.5">File</th>
                <th className="px-4 py-2.5">Owner</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Items</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200">
              {docs.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-2.5">{d.originalFileName}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">
                    {d.ownerEmail}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">{d.status}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">
                    {d.itemCount}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(d)}
                      className="rounded bg-flare px-2.5 py-1 text-xs font-medium text-sand-50 hover:bg-flare-600"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'usage' && usage && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-sand-200 bg-sand-50 p-4">
              <p className="text-xs font-semibold uppercase text-espresso-700">
                Total SKUs
              </p>
              <p className="mt-1 font-mono text-xl font-bold">
                {usage.totalSkus}
              </p>
            </div>
            <div className="rounded-lg border border-sand-200 bg-sand-50 p-4">
              <p className="text-xs font-semibold uppercase text-espresso-700">
                Cache Hits
              </p>
              <p className="mt-1 font-mono text-xl font-bold">
                {usage.cacheHits}
              </p>
            </div>
            <div className="rounded-lg border border-sand-200 bg-sand-50 p-4">
              <p className="text-xs font-semibold uppercase text-espresso-700">
                Estimated Cost (USD)
              </p>
              <p className="mt-1 font-mono text-xl font-bold">
                ${usage.totalCostUsd.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === 'tariffs' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-sand-200 bg-sand-50 p-4 space-y-3">
            <h2 className="font-serif text-base font-bold">
              Upload Tariff CSV
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
                className="text-xs"
              />
              <select
                value={uploadMode}
                onChange={(e) =>
                  setUploadMode(e.target.value as 'upsert' | 'replace')
                }
                className="rounded border border-sand-200 bg-sand px-2.5 py-1 text-xs"
              >
                <option value="upsert">Upsert (safe default)</option>
                <option value="replace">Replace all</option>
              </select>
              <button
                type="button"
                onClick={() => handleTariffUpload(true)}
                disabled={!csvFile}
                className="rounded border border-sand-200 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
              >
                Dry-run preview
              </button>
              <button
                type="button"
                onClick={() => handleTariffUpload(false)}
                disabled={!csvFile}
                className="rounded bg-flare px-3 py-1.5 text-xs font-medium text-sand-50 disabled:opacity-50"
              >
                Apply
              </button>
            </div>
            {uploadMode === 'replace' && (
              <input
                type="text"
                placeholder="Type REPLACE_TARIFFS to confirm"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                className="w-full max-w-xs rounded border border-flare px-3 py-1.5 text-xs"
              />
            )}
            {dryRunResult && (
              <pre className="rounded bg-sand p-3 font-mono text-xs">
                {JSON.stringify(dryRunResult, null, 2)}
              </pre>
            )}
          </div>

          <div className="flex items-center gap-3">
            <input
              type="text"
              placeholder="Search tariff code or description..."
              value={tariffQuery}
              onChange={(e) => setTariffQuery(e.target.value)}
              className="w-full max-w-sm rounded border border-sand-200 bg-sand-50 px-3 py-1.5 text-sm"
            />
            {tariffs && (
              <span className="font-mono text-xs text-espresso-700">
                Total: {tariffs.total}
              </span>
            )}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="space-y-2">
          {audit.map((a) => (
            <div
              key={a.id}
              className="rounded-lg border border-sand-200 bg-sand-50 px-4 py-2.5 text-xs"
            >
              <div className="flex justify-between font-semibold">
                <span className="font-mono">{a.action}</span>
                <span className="text-espresso-700">
                  {new Date(a.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 text-espresso-700">
                User: {a.userEmail} | Meta: {JSON.stringify(a.meta)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
