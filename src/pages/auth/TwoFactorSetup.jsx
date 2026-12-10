import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { toast } from 'react-toastify';
import { Copy, Download, ShieldCheck } from 'lucide-react';
import { api } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import { homePathForRole } from '@/lib/panel';

// Staff who must use two-factor sign-in land here after their password. They
// scan the QR code with an authenticator app, confirm one code, and save their
// recovery codes. Until then the backend refuses every other admin route.
export default function TwoFactorSetup() {
  const navigate = useNavigate();
  const { admin, login, logout, isAuthenticated } = useAuth();

  const [setup, setSetup] = useState(null);
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null); // { token, admin, recoveryCodes }
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (isAuthenticated === false) navigate('/auth/login', { replace: true });
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.post('/admin-auth/2fa/setup');
        if (cancelled) return;
        setSetup(res);
        setQr(await QRCode.toDataURL(res.otpauthUrl, { margin: 1, width: 220 }));
      } catch (err) {
        if (!cancelled) setError(typeof err === 'string' ? err : 'Could not start setup. Sign in again.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const confirm = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/admin-auth/2fa/enable', { code: code.trim() });
      setDone(res);
    } catch (err) {
      setError(typeof err === 'string' ? err : 'That code did not match.');
    } finally {
      setSubmitting(false);
    }
  };

  const codesText = done ? done.recoveryCodes.join('\n') : '';

  const copyCodes = async () => {
    try {
      await navigator.clipboard.writeText(codesText);
      toast.success('Recovery codes copied');
    } catch {
      toast.error('Copy failed. Select the codes and copy them by hand.');
    }
  };

  const downloadCodes = () => {
    const blob = new Blob(
      [`FunFin admin recovery codes for ${admin?.email || ''}\nEach code works once.\n\n${codesText}\n`],
      { type: 'text/plain' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'funfin-admin-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const finish = () => {
    login(done.token, done.admin);
    const role = String(done.admin?.role || '').toLowerCase();
    navigate(homePathForRole(role), { replace: true });
  };

  const card = 'w-full max-w-md bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-2xl shadow-xl overflow-hidden';
  const button = 'w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm py-3 rounded-xl transition-colors';

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F0f2f5] dark:bg-[#0f0f0f] px-4 py-10">
      <div className={card}>
        <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-400" />
        <div className="px-8 py-8">
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="w-5 h-5 text-indigo-500" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Set up two-factor sign-in</h2>
          </div>

          {!done ? (
            <>
              <p className="text-sm text-slate-500 mb-5">
                Staff accounts need a code from an authenticator app (Google Authenticator,
                Microsoft Authenticator, 1Password) as well as the password.
              </p>

              {error && (
                <div className="mb-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-sm rounded-xl px-4 py-3">
                  {error}
                </div>
              )}

              <ol className="text-sm text-slate-700 dark:text-slate-300 space-y-4">
                <li>
                  <p className="font-medium mb-2">1. Scan this QR code with the app</p>
                  <div className="flex justify-center">
                    {qr ? (
                      <img src={qr} alt="QR code for your authenticator app" className="w-[220px] h-[220px] rounded-lg bg-white p-2" />
                    ) : (
                      <div className="w-[220px] h-[220px] rounded-lg bg-slate-100 dark:bg-neutral-800 animate-pulse" />
                    )}
                  </div>
                  {setup && (
                    <p className="mt-2 text-xs text-slate-500 text-center break-all">
                      Can't scan? Enter this key: <span className="font-mono text-slate-700 dark:text-slate-300">{setup.secret}</span>
                    </p>
                  )}
                </li>
                <li>
                  <p className="font-medium mb-2">2. Enter the 6-digit code it shows</p>
                  <form onSubmit={confirm} className="space-y-3">
                    <input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full text-center tracking-[0.4em] font-mono bg-slate-50 dark:bg-neutral-800 text-slate-900 dark:text-white text-lg px-4 py-3 rounded-xl border border-slate-200 dark:border-neutral-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button type="submit" disabled={submitting || code.length !== 6 || !setup} className={button}>
                      {submitting ? 'Checking...' : 'Turn on two-factor sign-in'}
                    </button>
                  </form>
                </li>
              </ol>

              <button type="button" onClick={logout} className="w-full text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 mt-6">
                Cancel and sign out
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-500 mb-4">
                Two-factor sign-in is on. Save these recovery codes somewhere safe. Each one
                works once, if you lose your phone. <strong>They won't be shown again.</strong>
              </p>
              <div className="grid grid-cols-2 gap-2 font-mono text-sm bg-slate-50 dark:bg-neutral-800 rounded-xl p-4 mb-3 select-all">
                {done.recoveryCodes.map((c) => (
                  <span key={c} className="text-slate-800 dark:text-slate-200">{c}</span>
                ))}
              </div>
              <div className="flex gap-2 mb-5">
                <button type="button" onClick={copyCodes} className="flex-1 flex items-center justify-center gap-1.5 text-sm border border-slate-200 dark:border-neutral-700 rounded-xl py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-neutral-800">
                  <Copy className="w-4 h-4" /> Copy
                </button>
                <button type="button" onClick={downloadCodes} className="flex-1 flex items-center justify-center gap-1.5 text-sm border border-slate-200 dark:border-neutral-700 rounded-xl py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-neutral-800">
                  <Download className="w-4 h-4" /> Download
                </button>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 mb-4">
                <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
                I have saved my recovery codes
              </label>
              <button type="button" disabled={!saved} onClick={finish} className={button}>
                Continue to the panel
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
