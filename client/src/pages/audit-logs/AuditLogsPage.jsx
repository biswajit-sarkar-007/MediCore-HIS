import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { EmptyState, ErrorState, Spinner } from '../../components/Feedback';
import { Pagination } from '../../components/Pagination';
import { formatIstDateTime } from '../../utils/formatters';

export function AuditLogsPage() {
  const [action, setAction] = useState('');
  const [entity, setEntity] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['audit-logs', action, entity, page],
    queryFn: async () => {
      const params = { page, limit: 20 };
      if (action) params.action = action;
      if (entity) params.entity = entity;
      return (await api.get('/audit-logs', { params })).data;
    },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Audit Logs</h1>
        <p className="text-sm text-slate-500">
          Append-only security & compliance trail (no secrets or clinical text stored)
        </p>
      </div>

      <div className="flex flex-wrap gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <select
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border rounded-lg bg-white"
        >
          <option value="">All Actions</option>
          {['LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGOUT', 'CREATE', 'UPDATE', 'READ', 'STATUS_CHANGE', 'SIGN', 'AMEND', 'VERIFY', 'EXPORT'].map(
            (a) => (
              <option key={a} value={a}>
                {a}
              </option>
            )
          )}
        </select>
        <input
          placeholder="Filter entity (e.g. Patient, MedicalRecord)..."
          value={entity}
          onChange={(e) => {
            setEntity(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border rounded-lg w-64"
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : isError ? (
        <ErrorState message={getApiErrorMessage(error)} onRetry={refetch} />
      ) : data.data.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No audit logs" description="No matching audit events found." />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b">
                <tr>
                  <th className="px-4 py-3 text-left">Timestamp (IST)</th>
                  <th className="px-4 py-3 text-left">User</th>
                  <th className="px-4 py-3 text-left">Action</th>
                  <th className="px-4 py-3 text-left">Entity</th>
                  <th className="px-4 py-3 text-left">Metadata</th>
                  <th className="px-4 py-3 text-left">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {data.data.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 whitespace-nowrap">{formatIstDateTime(log.createdAt)}</td>
                    <td className="px-4 py-2.5">
                      {log.user ? `${log.user.fullName} (${log.user.role?.name})` : 'System'}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-navy-700">{log.action}</td>
                    <td className="px-4 py-2.5">
                      {log.entity} {log.entityId ? `#${log.entityId}` : ''}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                      {log.metadata ? JSON.stringify(log.metadata) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-400">{log.ipAddress || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
