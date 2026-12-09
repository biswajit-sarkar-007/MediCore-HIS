import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Plus, Search, Users, AlertTriangle } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { EmptyState, ErrorState, Spinner } from '../../components/Feedback';
import { Pagination } from '../../components/Pagination';
import { Modal } from '../../components/Modal';
import { calculateAge, formatBloodGroup, formatIstDate } from '../../utils/formatters';

export function PatientsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [gender, setGender] = useState('');
  const [page, setPage] = useState(1);
  const [showRegister, setShowRegister] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    dateOfBirth: '',
    gender: 'MALE',
    phone: '',
    email: '',
    address: '',
    bloodGroup: 'UNKNOWN',
    emergencyContact: '',
  });
  const [duplicateCandidates, setDuplicateCandidates] = useState([]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['patients', debouncedQ, gender, page],
    queryFn: async () => {
      const params = { page, limit: 15 };
      if (debouncedQ) params.q = debouncedQ;
      if (gender) params.gender = gender;
      return (await api.get('/patients', { params })).data;
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (payload) => (await api.post('/patients', payload)).data,
    onSuccess: (res) => {
      addToast(`Patient ${res.data.patientCode} registered`);
      setShowRegister(false);
      setDuplicateCandidates([]);
      setForm({
        fullName: '',
        dateOfBirth: '',
        gender: 'MALE',
        phone: '',
        email: '',
        address: '',
        bloodGroup: 'UNKNOWN',
        emergencyContact: '',
      });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
    },
    onError: (err) => {
      if (err.response?.data?.error?.code === 'POSSIBLE_DUPLICATE') {
        setDuplicateCandidates(err.response.data.error.details || []);
      } else {
        addToast(getApiErrorMessage(err), 'error');
      }
    },
  });

  const canRegister = ['ADMIN', 'RECEPTIONIST'].includes(user?.role);

  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    registerMutation.mutate(form);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Patients</h1>
          <p className="text-sm text-slate-500">
            {user?.role === 'DOCTOR'
              ? 'Showing patients under your care'
              : user?.role === 'LAB_TECH'
                ? 'Showing patients with laboratory orders'
                : 'Centralized patient registry'}
          </p>
        </div>
        {canRegister && (
          <button
            type="button"
            onClick={() => setShowRegister(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 hover:bg-navy-700 text-white text-sm font-medium rounded-lg"
          >
            <Plus className="w-4 h-4" /> Register Patient
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, PAT code, or phone..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={gender}
          onChange={(e) => {
            setGender(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Genders</option>
          <option value="MALE">Male</option>
          <option value="FEMALE">Female</option>
          <option value="OTHER">Other</option>
        </select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : isError ? (
        <ErrorState message={getApiErrorMessage(error)} onRetry={refetch} />
      ) : data.data.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No patients found"
          description="Try adjusting your search query or register a new patient."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 text-left">Patient Code</th>
                  <th className="px-4 py-3 text-left">Full Name</th>
                  <th className="px-4 py-3 text-left">Age / Gender</th>
                  {user?.role !== 'LAB_TECH' && <th className="px-4 py-3 text-left">Phone</th>}
                  {user?.role !== 'LAB_TECH' && <th className="px-4 py-3 text-left">Blood Group</th>}
                  {user?.role !== 'LAB_TECH' && <th className="px-4 py-3 text-left">Registered</th>}
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.data.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-navy-700">
                      {p.patientCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{p.fullName}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {calculateAge(p.dateOfBirth)} yrs · {p.gender}
                    </td>
                    {user?.role !== 'LAB_TECH' && <td className="px-4 py-3 text-slate-600">{p.phone}</td>}
                    {user?.role !== 'LAB_TECH' && (
                      <td className="px-4 py-3 text-slate-600">{formatBloodGroup(p.bloodGroup)}</td>
                    )}
                    {user?.role !== 'LAB_TECH' && (
                      <td className="px-4 py-3 text-slate-500 text-xs">{formatIstDate(p.registeredAt)}</td>
                    )}
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/patients/${p.id}`}
                        className="text-navy-700 hover:text-navy-900 font-medium text-xs"
                      >
                        View Profile →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPageChange={setPage} />
        </div>
      )}

      <Modal
        open={showRegister}
        onClose={() => {
          setShowRegister(false);
          setDuplicateCandidates([]);
        }}
        title="Register New Patient"
        maxWidth="max-w-xl"
      >
        {duplicateCandidates.length > 0 && (
          <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-sm">
            <div className="flex items-center gap-2 font-semibold text-amber-800 mb-1">
              <AlertTriangle className="w-4 h-4" /> Possible Duplicate Patient Found
            </div>
            <ul className="list-disc pl-5 text-xs text-amber-700 space-y-1 mb-3">
              {duplicateCandidates.map((c) => (
                <li key={c.id}>
                  {c.patientCode} — {c.fullName} ({c.phone})
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() =>
                registerMutation.mutate({
                  ...form,
                  confirmDuplicate: true,
                  possibleDuplicateOfId: duplicateCandidates[0].id,
                })
              }
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium rounded-md"
            >
              Register Anyway (Flag as Possible Duplicate)
            </button>
          </div>
        )}

        <form onSubmit={handleRegisterSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth *</label>
            <input
              type="date"
              required
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Gender *</label>
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
              <option value="UNKNOWN">Unknown</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Phone (10-digit) *</label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="9876543210"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Blood Group</label>
            <select
              value={form.bloodGroup}
              onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="UNKNOWN">Unknown</option>
              <option value="A_POS">A+</option>
              <option value="A_NEG">A-</option>
              <option value="B_POS">B+</option>
              <option value="B_NEG">B-</option>
              <option value="AB_POS">AB+</option>
              <option value="AB_NEG">AB-</option>
              <option value="O_POS">O+</option>
              <option value="O_NEG">O-</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Emergency Contact</label>
            <input
              value={form.emergencyContact}
              onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowRegister(false)}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={registerMutation.isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-navy-900 hover:bg-navy-700 rounded-lg disabled:opacity-50"
            >
              {registerMutation.isPending ? 'Saving...' : 'Register Patient'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
