import React, { useEffect, useState } from 'react';
import { checkBackendHealth, HealthResponse } from './services/api';
import { 
  Sparkles, 
  Database, 
  Server, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  BookOpen, 
  GraduationCap, 
  Award, 
  Languages 
} from 'lucide-react';

export const App: React.FC = () => {
  const [health, setHealth] = useState<HealthResponse['data'] | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<Date>(new Date());

  const fetchHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await checkBackendHealth();
      if (res.success) {
        setHealth(res.data);
      } else {
        setError('Backend reported degraded health status');
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message || 'Failed to connect to backend server');
      } else {
        setError('Unknown connection error');
      }
    } finally {
      setLoading(false);
      setLastChecked(new Date());
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  return (
    <div className="min-h-screen bg-[#f8f7fc] text-slate-800 flex flex-col justify-between">
      {/* Top Header */}
      <header className="border-b border-[#e6e4f0] bg-white sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-brand-900 to-brand-700 flex items-center justify-center text-white shadow-md shadow-brand-900/20">
              <Sparkles className="h-5 w-5 text-brand-300" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-brand-950">AI StudyMate</span>
              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-brand-100 text-brand-800">
                Phase 1 Foundation
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200">
              <Languages className="w-3.5 h-3.5 text-brand-700" />
              <span>English & Kannada</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 w-full flex-1">
        {/* Hero Banner */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Learn Smarter. Practice Better. Achieve More.
          </h1>
          <p className="mt-3 text-base sm:text-lg text-slate-600">
            Empowering Indian students preparing for competitive examinations with AI-powered personalized practice and structured study materials.
          </p>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-100 text-violet-800">
              <GraduationCap className="w-3.5 h-3.5" /> SSC Exams
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-100 text-violet-800">
              <Award className="w-3.5 h-3.5" /> Railway Recruitment
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-100 text-violet-800">
              <BookOpen className="w-3.5 h-3.5" /> Police Examinations
            </span>
          </div>
        </div>

        {/* Phase 1 Verification / Health Check Card */}
        <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between pb-6 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">System Integration Status</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Phase 1 foundation verification: React + Vite + Express + MongoDB
                </p>
              </div>
              <button
                onClick={fetchHealth}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-brand-50 text-brand-700 hover:bg-brand-100 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="mt-6 space-y-4">
              {/* Frontend Status */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-emerald-100 rounded-lg text-emerald-700">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800">React + Vite Frontend</h3>
                    <p className="text-xs text-slate-500">TypeScript, Tailwind CSS, Responsive Design System</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                  Online
                </span>
              </div>

              {/* Backend Status */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
                <div className="flex items-center space-x-3">
                  <div className={`p-2 rounded-lg ${health ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                    <Server className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800">Express Backend Service</h3>
                    <p className="text-xs text-slate-500">
                      {health ? `${health.service} v${health.version} (Port 5000)` : 'Connecting to API server...'}
                    </p>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                  health 
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60' 
                    : error 
                      ? 'bg-rose-50 text-rose-700 border-rose-200/60' 
                      : 'bg-amber-50 text-amber-700 border-amber-200/60'
                }`}>
                  {loading ? 'Checking...' : health ? 'Connected' : 'Offline'}
                </span>
              </div>

              {/* MongoDB Status */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
                <div className="flex items-center space-x-3">
                  <div className={`p-2 rounded-lg ${
                    health?.database?.status === 'connected' 
                      ? 'bg-emerald-100 text-emerald-700' 
                      : 'bg-amber-100 text-amber-700'
                  }`}>
                    <Database className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800">MongoDB Database</h3>
                    <p className="text-xs text-slate-500">
                      {health?.database 
                        ? `State: ${health.database.status} (Host: ${health.database.host}, DB: ${health.database.name})`
                        : 'Awaiting connection info...'}
                    </p>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                  health?.database?.status === 'connected'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
                    : 'bg-rose-50 text-rose-700 border-rose-200/60'
                }`}>
                  {health?.database?.status === 'connected' ? 'Connected' : 'Disconnected'}
                </span>
              </div>
            </div>

            {/* Error banner if any */}
            {error && (
              <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200/70 text-rose-800 flex items-start gap-2.5 text-xs">
                <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <div>
                  <strong className="font-semibold">Backend communication error:</strong> {error}
                </div>
              </div>
            )}

            {/* Telemetry metadata */}
            {health && (
              <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-medium">Uptime</span>
                  <span className="text-xs font-semibold text-slate-700">{health.uptime}</span>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-medium">Environment</span>
                  <span className="text-xs font-semibold text-slate-700">{health.environment}</span>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-medium">Heap Used</span>
                  <span className="text-xs font-semibold text-slate-700">{health.system.memory.heapUsedMB} MB</span>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-medium">Node.js</span>
                  <span className="text-xs font-semibold text-slate-700">{health.system.nodeVersion}</span>
                </div>
              </div>
            )}

            <div className="mt-4 text-center">
              <span className="text-[11px] text-slate-400">
                Last verified: {lastChecked.toLocaleTimeString()}
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#e6e4f0] bg-white py-4 text-center text-xs text-slate-500">
        AI StudyMate &copy; 2026 &mdash; Built with React, Vite, TypeScript, Express & MongoDB. Free Beta.
      </footer>
    </div>
  );
};

export default App;
