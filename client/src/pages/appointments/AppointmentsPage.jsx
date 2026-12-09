import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Calendar, Plus, Stethoscope } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { EmptyState, ErrorState, Spinner } from '../../components/Feedback';
import { StatusBadge } from '../../components/StatusBadge';
import { Pagination } from '../../components/Pagination';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { formatIstDateTime } from '../../utils/formatters';

export function AppointmentsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Booking modal state
  const [showBook, setShowBook] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedSlot, setSelectedSlot] = useState('');
  const [reason, setReason] = useState('');

  // Status confirmation state
  const [pendingAction, setPendingAction] = useState(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['appointments', statusFilter, page],
    queryFn: async () => {
      const params = { page, limit: 15 };
      if (statusFilter) params.status = statusFilter;
      return (await api.get('/appointments', { params })).data;
    },
  });

  const { data: doctorsData } = useQuery({
    queryKey: ['doctors-all'],
    queryFn: async () => (await api.get('/doctors', { params: { limit: 100 } })).data.data,
    enabled: showBook,
  });

  const { data: patientMatches } = useQuery({
    queryKey: ['patient-search-book', patientSearch],
    queryFn: async () =>
      (await api.get('/patients', { params: { q: patientSearch, limit: 10 } })).data.data,
    enabled: showBook && patientSearch.length >= 2,
  });

  const { data: availability, refetch: refetchSlots } = useQuery({
    queryKey: ['availability', selectedDoctorId, selectedDate],
    queryFn: async () =>
      (await api.get(`/doctors/${selectedDoctorId}/availability`, { params: { date: selectedDate } }))
        .data.data,
    enabled: Boolean(showBook && selectedDoctorId && selectedDate),
  });

  const bookMutation = useMutation({
    mutationFn: async (payload) => (await api.post('/appointments', payload)).data,
    onSuccess: () => {
      addToast('Appointment booked successfully');
      setShowBook(false);
      setSelectedSlot('');
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => {
      addToast(getApiErrorMessage(err), 'error');
      refetchSlots();
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status, cancelReason }) =>
      (await api.patch(`/appointments/${id}`, { status, ...(cancelReason ? { cancelReason } : {}) })).data,
    onSuccess: () => {
      addToast('Appointment status updated');
      setPendingAction(null);
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => {
      addToast(getApiErrorMessage(err), 'error');
      setPendingAction(null);
    },
  });

  const canBook = ['ADMIN', 'RECEPTIONIST'].includes(user?.role);

  const getAllowedActions = (apt) => {
    const role = user?.role;
    const actions = [];
    if (role === 'RECEPTIONIST' || role === 'ADMIN') {
      if (apt.status === 'SCHEDULED') actions.push({ label: 'Confirm', status: 'CONFIRMED' });
      if (apt.status === 'CONFIRMED') actions.push({ label: 'Check In', status: 'CHECKED_IN' });
      if (['SCHEDULED', 'CONFIRMED', 'CHECKED_IN'].includes(apt.status)) {
        actions.push({ label: 'Cancel', status: 'CANCELLED', danger: true });
      }
      if (['SCHEDULED', 'CONFIRMED'].includes(apt.status)) {
        actions.push({ label: 'No Show', status: 'NO_SHOW' });
      }
    }
    if (role === 'DOCTOR' || role === 'ADMIN') {
      if (apt.status === 'CHECKED_IN') actions.push({ label: 'Start Consult', status: 'IN_PROGRESS' });
      if (apt.status === 'IN_PROGRESS') actions.push({ label: 'Complete', status: 'COMPLETED' });
    }
    return actions;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Appointments</h1>
          <p className="text-sm text-slate-500">Schedule management and real-time consultation queue</p>
        </div>
        {canBook && (
          <button
            type="button"
            onClick={() => setShowBook(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 hover:bg-navy-700 text-white text-sm font-medium rounded-lg"
          >
            <Plus className="w-4 h-4" /> Book Appointment
          </button>
        )}
      </div>

      <div className="flex gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Statuses</option>
          {['SCHEDULED', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'].map(
            (s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ')}
              </option>
            )
          )}
        </select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : isError ? (
        <ErrorState message={getApiErrorMessage(error)} onRetry={refetch} />
      ) : data.data.length === 0 ? (
        <EmptyState icon={Calendar} title="No appointments found" description="No appointments match your filter." />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b">
                <tr>
                  <th className="px-4 py-3 text-left">Time (IST)</th>
                  <th className="px-4 py-3 text-left">Patient</th>
                  <th className="px-4 py-3 text-left">Doctor</th>
                  <th className="px-4 py-3 text-left">Reason</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.data.map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs font-medium">{formatIstDateTime(apt.startsAt)}</td>
                    <td className="px-4 py-3">
                      <Link to={`/patients/${apt.patient.id}`} className="font-medium text-navy-700 hover:underline">
                        {apt.patient.fullName}
                      </Link>
                      <div className="text-xs text-slate-400 font-mono">{apt.patient.patientCode}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{apt.doctor.user.fullName}</div>
                      <div className="text-xs text-slate-400">{apt.doctor.department.name}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{apt.reason || '—'}</td>
                    <td className="px-4 py-3"><StatusBadge status={apt.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap gap-1.5 justify-end">
                        {getAllowedActions(apt).map((act) => (
                          <button
                            key={act.status}
                            type="button"
                            onClick={() => setPendingAction({ apt, ...act })}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md border ${
                              act.danger
                                ? 'border-red-200 text-red-700 hover:bg-red-50'
                                : 'border-slate-200 text-navy-700 hover:bg-navy-50'
                            }`}
                          >
                            {act.label}
                          </button>
                        ))}
                        {user?.role === 'DOCTOR' &&
                          ['CHECKED_IN', 'IN_PROGRESS', 'COMPLETED'].includes(apt.status) && (
                            <Link
                              to={`/consultation/new?patientId=${apt.patient.id}&appointmentId=${apt.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-teal-600 text-white rounded-md hover:bg-teal-500"
                            >
                              <Stethoscope className="w-3 h-3" /> Consult
                            </Link>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPageChange={setPage} />
        </div>
      )}

      <Modal open={showBook} onClose={() => setShowBook(false)} title="Book Appointment" maxWidth="max-w-2xl">
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">1. Search & Select Patient</label>
            <input
              type="text"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              placeholder="Type patient name, PAT code, or phone..."
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
            {patientMatches?.length > 0 && !selectedPatient && (
              <div className="mt-1 border rounded-lg divide-y max-h-36 overflow-y-auto">
                {patientMatches.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPatient(p);
                      setPatientSearch(`${p.patientCode} — ${p.fullName}`);
                    }}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-navy-50"
                  >
                    <span className="font-mono font-semibold">{p.patientCode}</span> — {p.fullName} ({p.phone})
                  </button>
                ))}
              </div>
            )}
            {selectedPatient && (
              <button
                type="button"
                onClick={() => {
                  setSelectedPatient(null);
                  setPatientSearch('');
                }}
                className="mt-1 text-xs text-navy-700 underline"
              >
                Change patient
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">2. Doctor</label>
              <select
                value={selectedDoctorId}
                onChange={(e) => {
                  setSelectedDoctorId(e.target.value);
                  setSelectedSlot('');
                }}
                className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
              >
                <option value="">Select Doctor</option>
                {(doctorsData || []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.user.fullName} ({d.department.name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">3. Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSelectedSlot('');
                }}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
          </div>

          {availability && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                4. Available Slots ({availability.dayOfWeek}, {availability.slotMinutes} min)
              </label>
              {availability.slots.length === 0 ? (
                <p className="text-xs text-slate-500">Doctor has no active schedule on this day.</p>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-40 overflow-y-auto p-1">
                  {availability.slots.map((slot) => (
                    <button
                      key={slot.startsAt}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setSelectedSlot(slot.startsAt)}
                      className={`py-1.5 px-2 text-xs rounded-md border font-medium ${
                        selectedSlot === slot.startsAt
                          ? 'bg-navy-900 text-white border-navy-900'
                          : slot.available
                            ? 'bg-white text-slate-700 border-slate-300 hover:border-navy-500'
                            : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                      }`}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason for Visit</label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Follow-up, fever"
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowBook(false)} className="px-4 py-2 text-sm border rounded-lg">
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedPatient || !selectedDoctorId || !selectedSlot || bookMutation.isPending}
              onClick={() =>
                bookMutation.mutate({
                  patientId: selectedPatient.id,
                  doctorId: Number(selectedDoctorId),
                  startsAt: selectedSlot,
                  reason,
                })
              }
              className="px-4 py-2 text-sm font-medium text-white bg-navy-900 hover:bg-navy-700 rounded-lg disabled:opacity-50"
            >
              {bookMutation.isPending ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={() =>
          statusMutation.mutate({
            id: pendingAction.apt.id,
            status: pendingAction.status,
            ...(pendingAction.status === 'CANCELLED' ? { cancelReason: 'Cancelled by staff' } : {}),
          })
        }
        title={`${pendingAction?.label} Appointment`}
        message={`Change appointment status for ${pendingAction?.apt?.patient?.fullName} to ${pendingAction?.status}?`}
        confirmLabel={pendingAction?.label}
        danger={pendingAction?.danger}
        loading={statusMutation.isPending}
      />
    </div>
  );
}
