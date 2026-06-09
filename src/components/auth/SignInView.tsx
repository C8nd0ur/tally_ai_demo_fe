import { useState } from 'react';
import { signIn } from '../../lib/auth';

interface Props {
  onSuccess: () => void;
}

export default function SignInView({ onSuccess }: Props) {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setError('');
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#f0f4f2]">
      <div className="w-full max-w-sm bg-white border border-[#e8edeb] rounded-2xl shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex flex-col items-center gap-3 px-6 pt-8 pb-6 border-b border-[#e8edeb] bg-[#f5f7f6]">
          <div className="w-10 h-10 rounded-full bg-[#1D9E75] flex items-center justify-center">
            <svg viewBox="0 0 16 16" fill="none" className="w-5 h-5">
              <path d="M3 8h10M8 3l5 5-5 5" stroke="#E1F5EE" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div className="text-center">
            <div className="text-base font-semibold text-[#111815]">Digit-Tally AI</div>
            <div className="text-[11px] text-[#5a6b65] mt-0.5">Sign in to continue</div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-6 py-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[#5a6b65]" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              disabled={loading}
              placeholder="you@example.com"
              className="w-full border border-[#d4deda] rounded-xl px-3 py-2.5 text-sm bg-[#f5f7f6] text-[#111815] outline-none transition-colors focus:border-[#1D9E75] placeholder-[#9aaba5] disabled:opacity-50"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[#5a6b65]" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={loading}
              placeholder="••••••••"
              className="w-full border border-[#d4deda] rounded-xl px-3 py-2.5 text-sm bg-[#f5f7f6] text-[#111815] outline-none transition-colors focus:border-[#1D9E75] placeholder-[#9aaba5] disabled:opacity-50"
            />
          </div>

          {error && (
            <p className="text-xs text-[#c0392b] bg-[#fff0f0] border border-[#f5c6c2] rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !email.trim() || !password}
            className="w-full bg-[#1D9E75] hover:bg-[#0F6E56] text-white text-sm font-medium py-2.5 rounded-xl transition-colors disabled:bg-[#d4deda] disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading && (
              <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full spin" />
            )}
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
