import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Lock, Mail, ArrowRight, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import SamuraiEmblem from '../components/SamuraiEmblem';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await login(email, password);
      toast.success('Welcome back to Samurai Martial Arts Academy.');
      navigate('/', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || 'Unable to sign in. Check your credentials.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-obsidian-950 px-4 py-10">
      {/* Ambient Gold Radial Glows */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-gold-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-80 w-80 rounded-full bg-gold-600/5 blur-[100px]" />

      <div className="relative w-full max-w-md animate-fade-up">
        <div className="samurai-card border-gold-500/25 p-8 sm:p-10">
          {/* Crest */}
          <div className="flex flex-col items-center text-center">
            <SamuraiEmblem className="h-auto w-72 max-w-full" />
            <p className="mt-2.5 text-xs text-zinc-400">Abu Dhabi, United Arab Emirates</p>
          </div>

          <div className="my-6 h-px bg-gradient-to-r from-transparent via-gold-500/35 to-transparent" />

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="samurai-label">Admin Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="email"
                  required
                  placeholder="admin@samuraiacademy.ae"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="samurai-input pl-10"
                />
              </div>
            </div>

            <div>
              <label className="samurai-label">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="samurai-input pl-10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="samurai-btn-primary mt-2 w-full py-3"
            >
              <span>{submitting ? 'Authenticating...' : 'Enter Dojo Command'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-zinc-800/80 bg-obsidian-950/60 px-3 py-2.5 text-[11px] text-zinc-400">
            <Shield className="h-3.5 w-3.5 text-gold-500" />
            <span>Protected JWT Admin Portal • MongoDB Powered</span>
          </div>
        </div>
      </div>
    </div>
  );
}
