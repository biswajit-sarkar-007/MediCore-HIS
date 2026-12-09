import { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileCheck2, FlaskConical, Plus, Save } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ErrorState, Spinner } from '../../components/Feedback';
import { StatusBadge } from '../../components/StatusBadge';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { formatIstDateTime } from '../../utils/formatters';

export function ConsultationPage() {
  const { recordId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const patientIdParam = searchParams.get('patientId');
  const appointmentIdParam = searchParams.get('appointmentId');
  const isNew = !recordId || recordId === 'new';

  const [symptoms, setSymptoms] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');

  // Sub-forms
  const [vitals, setVitals] = useState({ temperatureC: '', pulseBpm: '', systolicBp: '', diastolicBp: '', spo2Percent: '' });
  const [icdQuery, setIcdQuery] = useState('');
  const [diagDesc, setDiagDesc] = useState('');
  const [selectedIcd, setSelectedIcd] = useState('');
  const [rxForm, setRxForm] = useState({ medication: '', dosage: '', frequency: '', durationDays: 5, instructions: '' });
  const [amendForm, setAmendForm] = useState({ reason: '', amendment: '' });

  const [showSignConfirm, setShowSignConfirm] = useState(false);
  const [showLabModal, setShowLabModal] = useState(false);
  const [labForm, setLabForm] = useState({ labTestId: '', priority: 'ROUTINE', clinicalInfo: '' });

  const { data: record, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['medical-record', recordId],
    queryFn: async () => (await api.get(`/medical-records/${recordId}`)).data.data,
    enabled: !isNew,
  });

  useEffect(() => {
    if (record) {
      setSymptoms(record.symptoms || '');
      setClinicalNotes(record.clinicalNotes || '');
      setTreatmentPlan(record.treatmentPlan || '');
    }
  }, [record]);

  const { data: icdResults } = useQuery({
    queryKey: ['icd10', icdQuery],
    queryFn: async () => (await api.get('/icd10', { params: { q: icdQuery } })).data.data,
    enabled: icdQuery.length >= 2,
  });

  const { data: labTests } = useQuery({
    queryKey: ['lab-tests'],
    queryFn: async () => (await api.get('/lab/tests')).data.data,
    enabled: showLabModal,
  });

  const createMutation = useMutation({
    mutationFn: async (payload) => (await api.post('/medical-records', payload)).data.data,
    onSuccess: (created) => {
      addToast('Draft medical record created');
      navigate(`/consultation/${created.id}`, { replace: true });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: async (payload) => (await api.patch(`/medical-records/${recordId}`, payload)).data.data,
    onSuccess: () => {
      addToast('Draft saved');
      queryClient.invalidateQueries({ queryKey: ['medical-record', recordId] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const signMutation = useMutation({
    mutationFn: async () => (await api.post(`/medical-records/${recordId}/sign`)).data.data,
    onSuccess: () => {
      addToast('Medical record signed and locked');
      setShowSignConfirm(false);
      queryClient.invalidateQueries({ queryKey: ['medical-record', recordId] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const addVitalsMutation = useMutation({
    mutationFn: async (payload) => (await api.post(`/medical-records/${recordId}/vitals`, payload)).data,
    onSuccess: () => {
      addToast('Vitals recorded');
      setVitals({ temperatureC: '', pulseBpm: '', systolicBp: '', diastolicBp: '', spo2Percent: '' });
      queryClient.invalidateQueries({ queryKey: ['medical-record', recordId] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const addDiagnosisMutation = useMutation({
    mutationFn: async (payload) => (await api.post(`/medical-records/${recordId}/diagnoses`, payload)).data,
    onSuccess: () => {
      addToast('Diagnosis added');
      setDiagDesc('');
      setSelectedIcd('');
      setIcdQuery('');
      queryClient.invalidateQueries({ queryKey: ['medical-record', recordId] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const addRxMutation = useMutation({
    mutationFn: async (payload) => (await api.post(`/medical-records/${recordId}/prescriptions`, payload)).data,
    onSuccess: () => {
      addToast('Prescription added');
      setRxForm({ medication: '', dosage: '', frequency: '', durationDays: 5, instructions: '' });
      queryClient.invalidateQueries({ queryKey: ['medical-record', recordId] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const amendMutation = useMutation({
    mutationFn: async (payload) => (await api.post(`/medical-records/${recordId}/amendments`, payload)).data,
    onSuccess: () => {
      addToast('Amendment appended');
      setAmendForm({ reason: '', amendment: '' });
      queryClient.invalidateQueries({ queryKey: ['medical-record', recordId] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const orderLabMutation = useMutation({
    mutationFn: async (payload) => (await api.post('/lab/orders', payload)).data,
    onSuccess: () => {
      addToast('Lab order created');
      setShowLabModal(false);
      setLabForm({ labTestId: '', priority: 'ROUTINE', clinicalInfo: '' });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  if (!isNew && isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }
  if (!isNew && isError) return <ErrorState message={getApiErrorMessage(error)} onRetry={refetch} />;

  const isSigned = record?.status === 'SIGNED';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-navy-900">
              {isNew ? 'New Consultation Record' : `Consultation — ${record.recordCode}`}
            </h1>
            {record && <StatusBadge status={record.status} />}
          </div>
          {record && (
            <p className="text-sm text-slate-500 mt-0.5">
              Patient: <span className="font-medium text-slate-800">{record.patient.fullName}</span> (
              {record.patient.patientCode}) · Created {formatIstDateTime(record.createdAt)}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {!isNew && (
            <button
              type="button"
              onClick={() => setShowLabModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-teal-600 hover:bg-teal-500 text-white rounded-lg"
            >
              <FlaskConical className="w-4 h-4" /> Order Lab Test
            </button>
          )}
          {!isNew && !isSigned && (
            <button
              type="button"
              onClick={() => setShowSignConfirm(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
            >
              <FileCheck2 className="w-4 h-4" /> Sign & Lock
            </button>
          )}
        </div>
      </div>

      {/* Clinical Notes Section */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <h2 className="font-semibold text-navy-900">Clinical Documentation</h2>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Chief Complaints & Symptoms</label>
            <textarea
              rows={2}
              disabled={isSigned}
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Clinical Examination Notes</label>
            <textarea
              rows={3}
              disabled={isSigned}
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Treatment Plan</label>
            <textarea
              rows={2}
              disabled={isSigned}
              value={treatmentPlan}
              onChange={(e) => setTreatmentPlan(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-50"
            />
          </div>
          {!isSigned && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  if (isNew) {
                    createMutation.mutate({
                      patientId: Number(patientIdParam),
                      ...(appointmentIdParam ? { appointmentId: Number(appointmentIdParam) } : {}),
                      symptoms,
                      clinicalNotes,
                      treatmentPlan,
                    });
                  } else {
                    updateMutation.mutate({ symptoms, clinicalNotes, treatmentPlan });
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-navy-900 hover:bg-navy-700 rounded-lg"
              >
                <Save className="w-4 h-4" /> {isNew ? 'Create Draft Record' : 'Save Draft'}
              </button>
            </div>
          )}
        </div>
      </div>

      {!isNew && (
        <>
          {/* Vitals */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <h2 className="font-semibold text-navy-900">Vital Signs</h2>
            {record.vitals?.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                {record.vitals.slice(0, 1).map((v) => (
                  <div key={v.id} className="col-span-full grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-50 p-3 rounded-lg">
                    <div>Temp: <strong>{v.temperatureC ?? '—'} °C</strong></div>
                    <div>Pulse: <strong>{v.pulseBpm ?? '—'} bpm</strong></div>
                    <div>BP: <strong>{v.systolicBp ?? '—'}/{v.diastolicBp ?? '—'}</strong></div>
                    <div>SpO2: <strong>{v.spo2Percent ?? '—'}%</strong></div>
                    <div>Recorded: <strong>{formatIstDateTime(v.recordedAt)}</strong></div>
                  </div>
                ))}
              </div>
            )}
            {!isSigned && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const payload = {};
                  if (vitals.temperatureC) payload.temperatureC = Number(vitals.temperatureC);
                  if (vitals.pulseBpm) payload.pulseBpm = Number(vitals.pulseBpm);
                  if (vitals.systolicBp) payload.systolicBp = Number(vitals.systolicBp);
                  if (vitals.diastolicBp) payload.diastolicBp = Number(vitals.diastolicBp);
                  if (vitals.spo2Percent) payload.spo2Percent = Number(vitals.spo2Percent);
                  addVitalsMutation.mutate(payload);
                }}
                className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end"
              >
                <input placeholder="Temp °C" type="number" step="0.1" value={vitals.temperatureC} onChange={(e) => setVitals({ ...vitals, temperatureC: e.target.value })} className="px-2.5 py-1.5 text-sm border rounded-lg" />
                <input placeholder="Pulse bpm" type="number" value={vitals.pulseBpm} onChange={(e) => setVitals({ ...vitals, pulseBpm: e.target.value })} className="px-2.5 py-1.5 text-sm border rounded-lg" />
                <input placeholder="Sys BP" type="number" value={vitals.systolicBp} onChange={(e) => setVitals({ ...vitals, systolicBp: e.target.value })} className="px-2.5 py-1.5 text-sm border rounded-lg" />
                <input placeholder="Dia BP" type="number" value={vitals.diastolicBp} onChange={(e) => setVitals({ ...vitals, diastolicBp: e.target.value })} className="px-2.5 py-1.5 text-sm border rounded-lg" />
                <input placeholder="SpO2 %" type="number" value={vitals.spo2Percent} onChange={(e) => setVitals({ ...vitals, spo2Percent: e.target.value })} className="px-2.5 py-1.5 text-sm border rounded-lg" />
                <button type="submit" className="px-3 py-1.5 text-xs font-medium bg-navy-900 text-white rounded-lg">
                  + Record Vitals
                </button>
              </form>
            )}
          </div>

          {/* Diagnoses & ICD-10 */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <h2 className="font-semibold text-navy-900">Diagnoses (ICD-10)</h2>
            <ul className="space-y-1.5 text-sm">
              {record.diagnoses.map((d) => (
                <li key={d.id} className="p-2.5 bg-slate-50 rounded-lg flex items-center justify-between">
                  <span>
                    {d.icd10Code && (
                      <span className="font-mono text-xs bg-navy-50 text-navy-700 px-2 py-0.5 rounded mr-2">
                        {d.icd10Code}
                      </span>
                    )}
                    {d.description}
                  </span>
                </li>
              ))}
            </ul>
            {!isSigned && (
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    placeholder="Search ICD-10 (e.g. fever, J06)..."
                    value={icdQuery}
                    onChange={(e) => setIcdQuery(e.target.value)}
                    className="sm:w-1/3 px-3 py-1.5 text-sm border rounded-lg"
                  />
                  <input
                    placeholder="Diagnosis description *"
                    value={diagDesc}
                    onChange={(e) => setDiagDesc(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-sm border rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={!diagDesc}
                    onClick={() =>
                      addDiagnosisMutation.mutate({
                        description: diagDesc,
                        ...(selectedIcd ? { icd10Code: selectedIcd } : {}),
                        isPrimary: record.diagnoses.length === 0,
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-navy-900 text-white rounded-lg disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
                {icdResults?.length > 0 && (
                  <div className="border rounded-lg divide-y max-h-32 overflow-y-auto text-xs">
                    {icdResults.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => {
                          setSelectedIcd(c.code);
                          setDiagDesc(c.description);
                          setIcdQuery('');
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-navy-50"
                      >
                        <strong className="font-mono">{c.code}</strong> — {c.description}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Prescriptions */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <h2 className="font-semibold text-navy-900">Prescriptions</h2>
            <ul className="space-y-1.5 text-sm">
              {record.prescriptions.map((rx) => (
                <li key={rx.id} className="p-2.5 bg-slate-50 rounded-lg">
                  <strong>{rx.medication}</strong> — {rx.dosage}, {rx.frequency} for {rx.durationDays} days
                  {rx.instructions && <span className="text-slate-500"> ({rx.instructions})</span>}
                </li>
              ))}
            </ul>
            {!isSigned && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addRxMutation.mutate({ ...rxForm, durationDays: Number(rxForm.durationDays) });
                }}
                className="grid grid-cols-1 sm:grid-cols-5 gap-2"
              >
                <input required placeholder="Medication *" value={rxForm.medication} onChange={(e) => setRxForm({ ...rxForm, medication: e.target.value })} className="px-2.5 py-1.5 text-sm border rounded-lg" />
                <input required placeholder="Dosage *" value={rxForm.dosage} onChange={(e) => setRxForm({ ...rxForm, dosage: e.target.value })} className="px-2.5 py-1.5 text-sm border rounded-lg" />
                <input required placeholder="Frequency *" value={rxForm.frequency} onChange={(e) => setRxForm({ ...rxForm, frequency: e.target.value })} className="px-2.5 py-1.5 text-sm border rounded-lg" />
                <input required type="number" min={1} placeholder="Days" value={rxForm.durationDays} onChange={(e) => setRxForm({ ...rxForm, durationDays: e.target.value })} className="px-2.5 py-1.5 text-sm border rounded-lg" />
                <button type="submit" className="px-3 py-1.5 text-xs font-medium bg-navy-900 text-white rounded-lg">
                  + Add Rx
                </button>
              </form>
            )}
          </div>

          {/* Amendments (if SIGNED) */}
          {isSigned && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
              <h2 className="font-semibold text-navy-900">Record Amendments (Immutable Audit Trail)</h2>
              {record.amendments?.map((am) => (
                <div key={am.id} className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm">
                  <div className="text-xs font-semibold text-amber-800">
                    Reason: {am.reason} · {formatIstDateTime(am.createdAt)}
                  </div>
                  <p className="mt-1 text-slate-800">{am.amendment}</p>
                </div>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  amendMutation.mutate(amendForm);
                }}
                className="space-y-2"
              >
                <input
                  required
                  placeholder="Reason for amendment *"
                  value={amendForm.reason}
                  onChange={(e) => setAmendForm({ ...amendForm, reason: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border rounded-lg"
                />
                <textarea
                  required
                  rows={2}
                  placeholder="Amendment text *"
                  value={amendForm.amendment}
                  onChange={(e) => setAmendForm({ ...amendForm, amendment: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border rounded-lg"
                />
                <button type="submit" className="px-4 py-1.5 text-xs font-medium bg-amber-600 text-white rounded-lg">
                  Append Amendment
                </button>
              </form>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={showSignConfirm}
        onClose={() => setShowSignConfirm(false)}
        onConfirm={() => signMutation.mutate()}
        title="Sign & Lock Medical Record"
        message="Once signed, this medical record becomes immutable and can only be corrected via appended amendments. Proceed?"
        confirmLabel="Sign Record"
        loading={signMutation.isPending}
      />

      <Modal open={showLabModal} onClose={() => setShowLabModal(false)} title="Create Lab Order">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            orderLabMutation.mutate({
              patientId: record.patientId,
              labTestId: Number(labForm.labTestId),
              priority: labForm.priority,
              clinicalInfo: labForm.clinicalInfo,
            });
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Lab Test *</label>
            <select
              required
              value={labForm.labTestId}
              onChange={(e) => setLabForm({ ...labForm, labTestId: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
            >
              <option value="">Select Test</option>
              {(labTests || []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Priority</label>
            <select
              value={labForm.priority}
              onChange={(e) => setLabForm({ ...labForm, priority: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
            >
              <option value="ROUTINE">Routine</option>
              <option value="URGENT">Urgent</option>
              <option value="STAT">STAT</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Clinical Info</label>
            <input
              value={labForm.clinicalInfo}
              onChange={(e) => setLabForm({ ...labForm, clinicalInfo: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowLabModal(false)} className="px-4 py-2 text-sm border rounded-lg">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 text-sm text-white bg-navy-900 rounded-lg">
              Submit Order
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
