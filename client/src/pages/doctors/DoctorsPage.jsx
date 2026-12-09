import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Stethoscope } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ErrorState, Spinner } from '../../components/Feedback';
import { Modal } from '../../components/Modal';

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export function DoctorsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [departmentId, setDepartmentId] = useState('');
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [schedules, setSchedules] = useState([]);

  const { data: departments } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => (await api.get('/departments')).data.data,
  });

  const { data: doctorsRes, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['doctors', departmentId],
    queryFn: async () => {
      const params = departmentId ? { departmentId } : {};
      return (await api.get('/doctors', { params })).data;
    },
  });

  const saveScheduleMutation = useMutation({
    mutationFn: async ({ doctorId, items }) =>
      (await api.put(`/doctors/${doctorId}/schedule`, { schedules: items })).data,
    onSuccess: () => {
      addToast('Doctor schedule updated');
      setEditingDoctor(null);
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const openScheduleEditor = (doc) => {
    setEditingDoctor(doc);
    setSchedules(
      (doc.schedules || []).map((s) => ({
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
        isActive: s.isActive,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Doctors & Schedules</h1>
          <p className="text-sm text-slate-500">Medical staff directory and weekly consultation hours</p>
        </div>
        <select
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Departments</option>
          {(departments || []).map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : isError ? (
        <ErrorState message={getApiErrorMessage(error)} onRetry={refetch} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {doctorsRes.data.map((doc) => {
            const canEdit = user?.role === 'ADMIN' || (user?.role === 'DOCTOR' && user?.doctorId === doc.id);
            return (
              <div key={doc.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between">
                    <div className="p-2 rounded-lg bg-navy-50 text-navy-700">
                      <Stethoscope className="w-5 h-5" />
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-600 font-medium">
                      {doc.department.name}
                    </span>
                  </div>
                  <h2 className="mt-3 text-base font-bold text-navy-900">{doc.user.fullName}</h2>
                  <p className="text-sm text-slate-600">{doc.specialization}</p>
                  <p className="text-xs text-slate-400 mt-1">
                    License: {doc.licenseNumber} · Slot: {doc.slotMinutes} min
                  </p>
                  <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                    {(doc.schedules || []).slice(0, 4).map((s, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span className="font-medium">{s.dayOfWeek}</span>
                        <span>
                          {s.startTime} – {s.endTime}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => openScheduleEditor(doc)}
                    className="mt-4 w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-navy-700 bg-navy-50 hover:bg-navy-100 rounded-lg"
                  >
                    <CalendarClock className="w-4 h-4" /> Edit Weekly Schedule
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(editingDoctor)}
        onClose={() => setEditingDoctor(null)}
        title={`Edit Schedule — ${editingDoctor?.user?.fullName}`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3">
          {schedules.map((s, idx) => (
            <div key={idx} className="grid grid-cols-4 gap-2 items-center">
              <select
                value={s.dayOfWeek}
                onChange={(e) => {
                  const copy = [...schedules];
                  copy[idx].dayOfWeek = e.target.value;
                  setSchedules(copy);
                }}
                className="px-2 py-1.5 text-sm border rounded-lg bg-white"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="time"
                value={s.startTime}
                onChange={(e) => {
                  const copy = [...schedules];
                  copy[idx].startTime = e.target.value;
                  setSchedules(copy);
                }}
                className="px-2 py-1.5 text-sm border rounded-lg"
              />
              <input
                type="time"
                value={s.endTime}
                onChange={(e) => {
                  const copy = [...schedules];
                  copy[idx].endTime = e.target.value;
                  setSchedules(copy);
                }}
                className="px-2 py-1.5 text-sm border rounded-lg"
              />
              <button
                type="button"
                onClick={() => setSchedules(schedules.filter((_, i) => i !== idx))}
                className="text-xs text-red-600 hover:underline"
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setSchedules([...schedules, { dayOfWeek: 'MON', startTime: '09:00', endTime: '13:00', isActive: true }])
            }
            className="text-xs font-medium text-navy-700 hover:underline"
          >
            + Add Time Block
          </button>
          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={() => setEditingDoctor(null)} className="px-4 py-2 text-sm border rounded-lg">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => saveScheduleMutation.mutate({ doctorId: editingDoctor.id, items: schedules })}
              className="px-4 py-2 text-sm font-medium text-white bg-navy-900 rounded-lg"
            >
              Save Schedule
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
