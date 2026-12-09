import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Activity, Plus, UserCheck, UserX } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';

export function SettingsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [showCreateUser, setShowCreateUser] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'RECEPTIONIST',
    departmentId: '1',
    specialization: '',
    licenseNumber: '',
  });

  const { data: health } = useQuery({
    queryKey: ['system-health'],
    queryFn: async () => (await api.get('/health')).data.data,
  });

  const { data: usersRes } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => (await api.get('/users', { params: { limit: 50 } })).data.data,
    enabled: user?.role === 'ADMIN',
  });

  const { data: departments } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => (await api.get('/departments')).data.data,
    enabled: user?.role === 'ADMIN',
  });

  const createUserMutation = useMutation({
    mutationFn: async (payload) => (await api.post('/users', payload)).data,
    onSuccess: () => {
      addToast('Staff user created');
      setShowCreateUser(false);
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }) => (await api.patch(`/users/${id}`, { isActive })).data,
    onSuccess: () => {
      addToast('User status updated');
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) => addToast(getApiErrorMessage(err), 'error'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Settings & System Diagnostics</h1>
        <p className="text-sm text-slate-500">Account profile, health diagnostics, and staff management</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-2 text-sm">
          <h2 className="font-semibold text-navy-900">My Profile</h2>
          <div>Name: <strong>{user?.fullName}</strong></div>
          <div>Email: <strong>{user?.email}</strong></div>
          <div>Role: <StatusBadge status={user?.role} /></div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-2 text-sm">
          <div className="flex items-center gap-2 font-semibold text-navy-900">
            <Activity className="w-4 h-4 text-teal-600" /> System & Database Health
          </div>
          {health ? (
            <>
              <div>API Status: <StatusBadge status={health.status === 'ok' ? 'ACTIVE' : 'CRITICAL'} /></div>
              <div>MySQL Database: <strong>{health.db}</strong></div>
              <div>Uptime: <strong>{health.uptimeSeconds}s</strong></div>
            </>
          ) : (
            <div className="text-slate-400">Checking...</div>
          )}
        </div>
      </div>

      {user?.role === 'ADMIN' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-semibold text-navy-900">Staff User Management</h2>
            <button
              type="button"
              onClick={() => setShowCreateUser(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-navy-900 text-white rounded-lg"
            >
              <Plus className="w-4 h-4" /> Add Staff User
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b">
                <tr>
                  <th className="px-4 py-3 text-left">Name</th>
                  <th className="px-4 py-3 text-left">Email</th>
                  <th className="px-4 py-3 text-left">Role</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(usersRes || []).map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium">{u.fullName}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3 text-xs font-semibold">{u.role}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.isActive ? 'ACTIVE' : 'ARCHIVED'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.id !== user.id && (
                        <button
                          type="button"
                          onClick={() => toggleActiveMutation.mutate({ id: u.id, isActive: !u.isActive })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border rounded-md hover:bg-slate-50"
                        >
                          {u.isActive ? (
                            <>
                              <UserX className="w-3.5 h-3.5 text-red-600" /> Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5 text-emerald-600" /> Activate
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={showCreateUser} onClose={() => setShowCreateUser(false)} title="Create Staff User">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const payload = {
              fullName: form.fullName,
              email: form.email,
              password: form.password,
              role: form.role,
              ...(form.role === 'DOCTOR'
                ? {
                    doctorProfile: {
                      departmentId: Number(form.departmentId),
                      specialization: form.specialization,
                      licenseNumber: form.licenseNumber,
                      slotMinutes: 15,
                    },
                  }
                : {}),
            };
            createUserMutation.mutate(payload);
          }}
          className="space-y-3"
        >
          <input required placeholder="Full Name *" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input required type="email" placeholder="Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input required type="password" placeholder="Password (min 10 chars, mixed) *" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white">
            <option value="RECEPTIONIST">RECEPTIONIST</option>
            <option value="DOCTOR">DOCTOR</option>
            <option value="LAB_TECH">LAB_TECH</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          {form.role === 'DOCTOR' && (
            <div className="space-y-3 pt-2 border-t">
              <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white">
                {(departments || []).map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
              <input required placeholder="Specialization *" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
              <input required placeholder="License Number *" value={form.licenseNumber} onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowCreateUser(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-4 py-2 text-sm text-white bg-navy-900 rounded-lg">Create User</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
