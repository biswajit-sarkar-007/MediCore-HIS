import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  CartesianGrid,
} from 'recharts';
import { Calendar, FlaskConical, Stethoscope, Users } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { ErrorState, Spinner } from '../../components/Feedback';
import { StatusBadge } from '../../components/StatusBadge';
import { formatIstDateTime } from '../../utils/formatters';

export function DashboardPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/reports/dashboard')).data.data,
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }
  if (isError) return <ErrorState message={getApiErrorMessage(error)} onRetry={refetch} />;

  const { summary, appointmentsPerDay, appointmentsByStatus, labOrdersByStatus, recentAppointments, recentPatients } = data;

  const cards = [
    { label: 'Total Active Patients', value: summary.totalPatients, sub: `+${summary.newPatientsThisMonth} this month`, icon: Users },
    { label: 'Active Doctors', value: summary.totalDoctors, sub: 'Across all departments', icon: Stethoscope },
    { label: "Today's Appointments", value: summary.todayAppointments, sub: `${summary.completedToday} completed today`, icon: Calendar },
    { label: 'Pending Lab Tests', value: summary.pendingLabTests, sub: `${summary.completedLabReports} completed/verified`, icon: FlaskConical },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Hospital Operations Dashboard</h1>
        <p className="text-sm text-slate-500">Live metrics aggregated from MySQL</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">{c.label}</span>
                <div className="p-2 rounded-lg bg-navy-50 text-navy-700">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-bold text-navy-900">{c.value}</div>
              <div className="mt-1 text-xs text-slate-500">{c.sub}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-sm font-semibold text-navy-900 mb-4">Appointments (Last 14 Days)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={appointmentsPerDay}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#0B2545" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-sm font-semibold text-navy-900 mb-4">Appointments & Lab Orders by Status</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={appointmentsByStatus}>
                <XAxis dataKey="status" tick={{ fontSize: 9 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#1F4E8C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={labOrdersByStatus}>
                <XAxis dataKey="status" tick={{ fontSize: 9 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#13A89E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-navy-900">Recent Appointments</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-4 py-2.5 text-left">Patient</th>
                  <th className="px-4 py-2.5 text-left">Doctor</th>
                  <th className="px-4 py-2.5 text-left">Time (IST)</th>
                  <th className="px-4 py-2.5 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {recentAppointments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-medium">{a.patient.fullName}</td>
                    <td className="px-4 py-2.5 text-slate-600">{a.doctor.user.fullName}</td>
                    <td className="px-4 py-2.5 text-slate-500 text-xs">{formatIstDateTime(a.startsAt)}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-navy-900">Recent Patient Registrations</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-4 py-2.5 text-left">Code</th>
                  <th className="px-4 py-2.5 text-left">Name</th>
                  <th className="px-4 py-2.5 text-left">Gender</th>
                  <th className="px-4 py-2.5 text-left">Phone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {recentPatients.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-mono text-xs text-navy-700">{p.patientCode}</td>
                    <td className="px-4 py-2.5 font-medium">{p.fullName}</td>
                    <td className="px-4 py-2.5 text-slate-600">{p.gender}</td>
                    <td className="px-4 py-2.5 text-slate-500">{p.phone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
