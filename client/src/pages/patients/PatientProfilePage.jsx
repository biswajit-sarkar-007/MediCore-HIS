import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus, Stethoscope, Trash2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ErrorState, Spinner } from '../../components/Feedback';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import {
  calculateAge,
  formatBloodGroup,
  formatIstDate,
  formatIstDateTime,
} from '../../utils/formatters';

export function PatientProfilePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('overview');
  const [showAllergyModal, setShowAllergyModal] = useState(false);
  const [allergyForm, setAllergyForm] = useState({ substance: '', reaction: '', severity: 'MODERATE' });

  const { data: patient, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['patient', id],
    queryFn: async () => (await api.get(`/patients/${id}`)).data.data,
  });

  const addAllergyMutation = useMutation({
    mutationFn: async (payload) => (await api.post(`/patients/${id}/allergies`, payload)).data,
    onSuccess: () => {
      addToast('Allergy added');
      setShowAllergyModal(false);
      setAllergyForm({ substance: '', reaction: '', severity: 'MODERATE' });
      queryClient.invalidateQueries({ queryKey: ['patient', id] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const deleteAllergyMutation = useMutation({
    mutationFn: async (allergyId) => (await api.delete(`/patients/${id}/allergies/${allergyId}`)).data,
    onSuccess: () => {
      addToast('Allergy removed');
      queryClient.invalidateQueries({ queryKey: ['patient', id] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }
  if (isError) return <ErrorState message={getApiErrorMessage(error)} onRetry={refetch} />;

  const canManageAllergies = ['ADMIN', 'DOCTOR'].includes(user?.role);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded bg-navy-50 text-navy-700 font-mono text-xs font-semibold">
                {patient.patientCode}
              </span>
              {patient.isArchived && <StatusBadge status="ARCHIVED" />}
            </div>
            <h1 className="text-2xl font-bold text-navy-900 mt-1">{patient.fullName}</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {calculateAge(patient.dateOfBirth)} yrs · {patient.gender} · DOB:{' '}
              {formatIstDate(patient.dateOfBirth)}
              {patient.bloodGroup && ` · Blood Group: ${formatBloodGroup(patient.bloodGroup)}`}
            </p>
          </div>
          {user?.role === 'DOCTOR' && (
            <Link
              to={`/consultation/new?patientId=${patient.id}`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium rounded-lg"
            >
              <Stethoscope className="w-4 h-4" /> New Consultation
            </Link>
          )}
        </div>

        {patient.allergies?.length > 0 && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex flex-wrap items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span className="text-xs font-semibold text-red-800">Allergies:</span>
            {patient.allergies.map((al) => (
              <span
                key={al.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-red-200 text-xs text-red-700 font-medium"
              >
                {al.substance} ({al.severity})
                {canManageAllergies && (
                  <button
                    type="button"
                    onClick={() => deleteAllergyMutation.mutate(al.id)}
                    className="text-red-400 hover:text-red-700"
                    title="Remove allergy"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto">
        {['overview', 'appointments', ...(user?.role === 'DOCTOR' ? ['records'] : []), 'lab', 'radiology'].map(
          (t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 capitalize whitespace-nowrap ${
                tab === t
                  ? 'border-navy-900 text-navy-900'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {t === 'lab' ? 'Lab Orders' : t === 'radiology' ? 'Radiology (PACS)' : t}
            </button>
          )
        )}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3 text-sm">
            <h2 className="font-semibold text-navy-900">Contact & Demographics</h2>
            <div className="grid grid-cols-2 gap-2 text-slate-600">
              <span className="text-slate-400">Phone:</span>
              <span>{patient.phone || '—'}</span>
              <span className="text-slate-400">Email:</span>
              <span>{patient.email || '—'}</span>
              <span className="text-slate-400">Address:</span>
              <span>{patient.address || '—'}</span>
              <span className="text-slate-400">Emergency Contact:</span>
              <span>{patient.emergencyContact || '—'}</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-navy-900 text-sm">Allergies</h2>
              {canManageAllergies && (
                <button
                  type="button"
                  onClick={() => setShowAllergyModal(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-navy-700 hover:text-navy-900"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Allergy
                </button>
              )}
            </div>
            {patient.allergies?.length ? (
              <ul className="space-y-2 text-sm">
                {patient.allergies.map((al) => (
                  <li key={al.id} className="p-2.5 bg-slate-50 rounded-lg flex justify-between">
                    <div>
                      <span className="font-medium text-slate-900">{al.substance}</span>
                      {al.reaction && <span className="text-slate-500"> — {al.reaction}</span>}
                    </div>
                    <StatusBadge status={al.severity} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No known allergies recorded.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'appointments' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b">
              <tr>
                <th className="px-4 py-3 text-left">Date/Time (IST)</th>
                <th className="px-4 py-3 text-left">Doctor</th>
                <th className="px-4 py-3 text-left">Reason</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(patient.appointments || []).map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3">{formatIstDateTime(a.startsAt)}</td>
                  <td className="px-4 py-3">{a.doctor?.user?.fullName}</td>
                  <td className="px-4 py-3 text-slate-600">{a.reason || '—'}</td>
                  <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'records' && user?.role === 'DOCTOR' && (
        <div className="space-y-3">
          {(patient.medicalRecords || []).map((rec) => (
            <div key={rec.id} className="bg-white p-5 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-navy-700">{rec.recordCode}</span>
                  <StatusBadge status={rec.status} />
                  <span className="text-xs text-slate-500">{formatIstDateTime(rec.createdAt)}</span>
                </div>
                <p className="text-sm font-medium text-slate-900 mt-1">
                  {rec.symptoms || 'Consultation Record'}
                </p>
                <p className="text-xs text-slate-500">By {rec.doctor?.user?.fullName}</p>
              </div>
              <Link
                to={`/consultation/${rec.id}`}
                className="px-3 py-1.5 text-xs font-medium bg-navy-50 text-navy-700 rounded-lg hover:bg-navy-100"
              >
                Open Record →
              </Link>
            </div>
          ))}
        </div>
      )}

      {tab === 'lab' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b">
              <tr>
                <th className="px-4 py-3 text-left">Order Code</th>
                <th className="px-4 py-3 text-left">Test</th>
                <th className="px-4 py-3 text-left">Priority</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Latest Result</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(patient.labOrders || []).map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-mono text-xs">{o.orderCode}</td>
                  <td className="px-4 py-3 font-medium">{o.labTest?.name}</td>
                  <td className="px-4 py-3"><StatusBadge status={o.priority} /></td>
                  <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                  <td className="px-4 py-3">
                    {o.results?.[0]
                      ? `${o.results[0].value} ${o.results[0].unit || ''} (${o.results[0].flag})`
                      : 'Pending'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'radiology' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
            Metadata only — external PACS/DICOM server integration is not implemented in this prototype.
          </div>
          {(patient.radiologyStudies || []).length === 0 ? (
            <p className="text-sm text-slate-500">No radiology study metadata recorded.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b">
                <tr>
                  <th className="px-4 py-2 text-left">Modality</th>
                  <th className="px-4 py-2 text-left">Study UID</th>
                  <th className="px-4 py-2 text-left">Description</th>
                  <th className="px-4 py-2 text-left">PACS Ref</th>
                  <th className="px-4 py-2 text-left">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {patient.radiologyStudies.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2 font-semibold">{s.modality}</td>
                    <td className="px-4 py-2 font-mono text-xs">{s.studyUid}</td>
                    <td className="px-4 py-2">{s.description || '—'}</td>
                    <td className="px-4 py-2 font-mono text-xs">{s.pacsReference || '—'}</td>
                    <td className="px-4 py-2 text-xs">{formatIstDate(s.studyDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <Modal open={showAllergyModal} onClose={() => setShowAllergyModal(false)} title="Add Allergy">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addAllergyMutation.mutate(allergyForm);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Substance *</label>
            <input
              required
              value={allergyForm.substance}
              onChange={(e) => setAllergyForm({ ...allergyForm, substance: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reaction</label>
            <input
              value={allergyForm.reaction}
              onChange={(e) => setAllergyForm({ ...allergyForm, reaction: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Severity</label>
            <select
              value={allergyForm.severity}
              onChange={(e) => setAllergyForm({ ...allergyForm, severity: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="MILD">Mild</option>
              <option value="MODERATE">Moderate</option>
              <option value="SEVERE">Severe</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAllergyModal(false)} className="px-4 py-2 text-sm border rounded-lg">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 text-sm text-white bg-navy-900 rounded-lg">
              Save Allergy
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
