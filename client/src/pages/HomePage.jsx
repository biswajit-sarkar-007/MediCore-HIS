import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarCheck,
  Database,
  FileText,
  FlaskConical,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getDefaultRouteForRole } from '../utils/formatters';

const FEATURES = [
  {
    icon: CalendarCheck,
    title: 'Hospital Operations (HIS)',
    description:
      'Centralized patient registration with duplicate detection, doctor schedules, and conflict-free appointment booking.',
  },
  {
    icon: FileText,
    title: 'Electronic Medical Records (EMR)',
    description:
      'Structured consultations with vitals, prescriptions, ICD-10 coding, immutable signed records, and amendments.',
  },
  {
    icon: FlaskConical,
    title: 'Lab & Radiology (LIS / PACS)',
    description:
      'End-to-end lab order workflow, revisioned results, validated attachments, HL7 v2 & FHIR R4-style mapping, and PACS metadata.',
  },
  {
    icon: BarChart3,
    title: 'Reports & Analytics',
    description:
      'Real-time MySQL dashboard aggregations and exportable operational reports in JSON, CSV, and PDF formats.',
  },
  {
    icon: ShieldCheck,
    title: 'Security & Auditability',
    description:
      'Bearer JWT authentication, backend-enforced RBAC, care-relationship policies, and append-only audit logs.',
  },
  {
    icon: Database,
    title: 'Diagnostics & Support',
    description:
      'Live system & database health checks, structured request tracing, Swagger API docs, and automated test coverage.',
  },
];

export function HomePage() {
  const { user } = useAuth();
  const portalPath = user ? getDefaultRouteForRole(user.role) : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navigation */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-navy-900 text-teal-500">
              <Activity className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold text-navy-900">MediCore HIS</span>
          </div>
          <Link
            to={portalPath}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-navy-900 hover:bg-navy-700 rounded-lg transition-colors"
          >
            {user ? 'Open Portal' : 'Staff Sign In'}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-navy-900 text-white py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-teal-500/20 text-teal-400 border border-teal-500/30 mb-4">
            Hospital Information Management System
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Unified Clinical, Laboratory &amp; Hospital Operations
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto">
            MediCore HIS brings patient registration, appointment scheduling, EMR consultations, LIS
            workflows, and operational reporting into one secure role-based platform.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to={portalPath}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-teal-500 hover:bg-teal-600 text-white rounded-lg transition-colors"
            >
              {user ? `Continue as ${user.fullName}` : 'Sign In to Staff Portal'}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="http://localhost:5000/api/docs"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-navy-700 hover:bg-navy-500 text-white rounded-lg border border-navy-500 transition-colors"
            >
              API Documentation
            </a>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="text-center mb-10">
          <h2 className="text-2xl font-bold text-navy-900">Core Modules &amp; Capabilities</h2>
          <p className="mt-1 text-sm text-slate-500">
            Designed for Administrators, Doctors, Receptionists, and Laboratory Technicians
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:border-navy-500/40 transition-colors"
              >
                <div className="inline-flex p-2.5 rounded-lg bg-navy-50 text-navy-700 mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-navy-900">{feat.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 px-4 text-center text-xs text-slate-500">
        MediCore HIS · Demo Environment (All patient &amp; clinical data is fictional)
      </footer>
    </div>
  );
}
