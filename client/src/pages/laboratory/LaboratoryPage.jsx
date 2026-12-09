import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FlaskConical, Upload } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { EmptyState, ErrorState, Spinner } from '../../components/Feedback';
import { StatusBadge } from '../../components/StatusBadge';
import { Pagination } from '../../components/Pagination';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { formatIstDateTime } from '../../utils/formatters';

export function LaboratoryPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [page, setPage] = useState(1);

  const [resultModalOrder, setResultModalOrder] = useState(null);
  const [resultForm, setResultForm] = useState({ value: '', unit: '', referenceRange: '', flag: 'NORMAL', remarks: '' });
  const [verifyOrder, setVerifyOrder] = useState(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['lab-orders', statusFilter, priorityFilter, page],
    queryFn: async () => {
      const params = { page, limit: 15 };
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      return (await api.get('/lab/orders', { params })).data;
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }) => (await api.patch(`/lab/orders/${id}`, { status })).data,
    onSuccess: () => {
      addToast('Lab order updated');
      setVerifyOrder(null);
      queryClient.invalidateQueries({ queryKey: ['lab-orders'] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const submitResultMutation = useMutation({
    mutationFn: async (payload) => (await api.post('/lab/results', payload)).data,
    onSuccess: () => {
      addToast('Lab result submitted');
      setResultModalOrder(null);
      setResultForm({ value: '', unit: '', referenceRange: '', flag: 'NORMAL', remarks: '' });
      queryClient.invalidateQueries({ queryKey: ['lab-orders'] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const uploadAttachment = async (resultId, file) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      await api.post(`/lab/results/${resultId}/attachment`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      addToast('Report file attached');
      queryClient.invalidateQueries({ queryKey: ['lab-orders'] });
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Laboratory Information System (LIS)</h1>
        <p className="text-sm text-slate-500">
          {user?.role === 'LAB_TECH'
            ? 'Sample collection, processing queue, and result entry'
            : 'Lab orders and doctor verification'}
        </p>
      </div>

      <div className="flex flex-wrap gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border rounded-lg bg-white"
        >
          <option value="">All Statuses</option>
          {['REQUESTED', 'SAMPLE_COLLECTED', 'PROCESSING', 'COMPLETED', 'VERIFIED', 'CANCELLED'].map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border rounded-lg bg-white"
        >
          <option value="">All Priorities</option>
          <option value="ROUTINE">Routine</option>
          <option value="URGENT">Urgent</option>
          <option value="STAT">STAT</option>
        </select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : isError ? (
        <ErrorState message={getApiErrorMessage(error)} onRetry={refetch} />
      ) : data.data.length === 0 ? (
        <EmptyState icon={FlaskConical} title="No lab orders" description="No laboratory orders match your filters." />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b">
                <tr>
                  <th className="px-4 py-3 text-left">Order</th>
                  <th className="px-4 py-3 text-left">Patient</th>
                  <th className="px-4 py-3 text-left">Test</th>
                  <th className="px-4 py-3 text-left">Priority</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Latest Result</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.data.map((o) => {
                  const latest = o.results?.[0];
                  return (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-navy-700">{o.orderCode}</div>
                        <div className="text-[11px] text-slate-400">{formatIstDateTime(o.createdAt)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{o.patient.fullName}</div>
                        <div className="text-xs text-slate-400 font-mono">{o.patient.patientCode}</div>
                      </td>
                      <td className="px-4 py-3 font-medium">{o.labTest.name}</td>
                      <td className="px-4 py-3"><StatusBadge status={o.priority} /></td>
                      <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                      <td className="px-4 py-3">
                        {latest ? (
                          <div className="flex items-center gap-2">
                            <span className="font-medium">
                              {latest.value} {latest.unit || ''}
                            </span>
                            <StatusBadge status={latest.flag} />
                            <span className="text-xs text-slate-400">v{latest.revision}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap gap-1.5 justify-end items-center">
                          {user?.role === 'LAB_TECH' && o.status === 'REQUESTED' && (
                            <button
                              type="button"
                              onClick={() => statusMutation.mutate({ id: o.id, status: 'SAMPLE_COLLECTED' })}
                              className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-md hover:bg-navy-50"
                            >
                              Collect Sample
                            </button>
                          )}
                          {user?.role === 'LAB_TECH' && o.status === 'SAMPLE_COLLECTED' && (
                            <button
                              type="button"
                              onClick={() => statusMutation.mutate({ id: o.id, status: 'PROCESSING' })}
                              className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-md hover:bg-navy-50"
                            >
                              Start Processing
                            </button>
                          )}
                          {user?.role === 'LAB_TECH' && ['PROCESSING', 'COMPLETED'].includes(o.status) && (
                            <button
                              type="button"
                              onClick={() => {
                                setResultModalOrder(o);
                                setResultForm({
                                  value: '',
                                  unit: o.labTest.unit || '',
                                  referenceRange: o.labTest.referenceRange || '',
                                  flag: 'NORMAL',
                                  remarks: '',
                                });
                              }}
                              className="px-2.5 py-1 text-xs font-medium bg-navy-900 text-white rounded-md hover:bg-navy-700"
                            >
                              {o.status === 'COMPLETED' ? 'Add Revision' : 'Enter Result'}
                            </button>
                          )}
                          {user?.role === 'LAB_TECH' && latest && (
                            <label className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-md cursor-pointer hover:bg-slate-100">
                              <Upload className="w-3 h-3" /> File
                              <input
                                type="file"
                                accept=".pdf,.png,.jpg,.jpeg"
                                className="hidden"
                                onChange={(e) => {
                                  if (e.target.files?.[0]) uploadAttachment(latest.id, e.target.files[0]);
                                }}
                              />
                            </label>
                          )}
                          {user?.role === 'DOCTOR' && o.status === 'COMPLETED' && (
                            <button
                              type="button"
                              onClick={() => setVerifyOrder(o)}
                              className="px-2.5 py-1 text-xs font-medium bg-emerald-600 text-white rounded-md hover:bg-emerald-700"
                            >
                              Verify Result
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPageChange={setPage} />
        </div>
      )}

      <Modal
        open={Boolean(resultModalOrder)}
        onClose={() => setResultModalOrder(null)}
        title={`Submit Result — ${resultModalOrder?.orderCode}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitResultMutation.mutate({
              labOrderId: resultModalOrder.id,
              ...resultForm,
            });
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Result Value *</label>
            <input
              required
              value={resultForm.value}
              onChange={(e) => setResultForm({ ...resultForm, value: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Unit</label>
              <input
                value={resultForm.unit}
                onChange={(e) => setResultForm({ ...resultForm, unit: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Flag</label>
              <select
                value={resultForm.flag}
                onChange={(e) => setResultForm({ ...resultForm, flag: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
              >
                <option value="NORMAL">NORMAL</option>
                <option value="HIGH">HIGH</option>
                <option value="LOW">LOW</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Reference Range</label>
            <input
              value={resultForm.referenceRange}
              onChange={(e) => setResultForm({ ...resultForm, referenceRange: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Remarks</label>
            <input
              value={resultForm.remarks}
              onChange={(e) => setResultForm({ ...resultForm, remarks: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResultModalOrder(null)} className="px-4 py-2 text-sm border rounded-lg">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 text-sm text-white bg-navy-900 rounded-lg">
              Submit Result
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(verifyOrder)}
        onClose={() => setVerifyOrder(null)}
        onConfirm={() => statusMutation.mutate({ id: verifyOrder.id, status: 'VERIFIED' })}
        title="Verify Laboratory Result"
        message={`Verify lab result for ${verifyOrder?.patient?.fullName} (${verifyOrder?.labTest?.name})?`}
        confirmLabel="Verify"
        loading={statusMutation.isPending}
      />
    </div>
  );
}
