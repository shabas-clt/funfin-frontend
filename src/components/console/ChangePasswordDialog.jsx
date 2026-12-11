import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, KeyRound, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { api } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';

const RULES = [
  { test: (v) => v.length >= 12, label: '12 or more characters' },
  { test: (v) => /[A-Z]/.test(v) && /[a-z]/.test(v), label: 'Upper and lower case letters' },
  { test: (v) => /\d/.test(v), label: 'A number' },
  { test: (v) => /[^A-Za-z0-9]/.test(v), label: 'A symbol' },
];

function Field({ label, value, onChange, show, autoComplete }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-medium text-[var(--ff-text-2)]">{label}</span>
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        className="h-10 w-full rounded-xl border border-[var(--ff-border-control)] bg-[var(--ff-surface)] px-3 text-[14px] text-[var(--ff-text-1)] outline-none focus:border-[var(--ff-focus)] focus:ring-4 focus:ring-[var(--ff-primary-soft)]"
      />
    </label>
  );
}

/** Change your own password from the account menu. Other sessions end; this one carries on. */
export default function ChangePasswordDialog({ onClose }) {
  const { replaceOwnToken } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const strong = RULES.every((r) => r.test(next));
  const ready = current && strong && next === confirm && !busy;

  const submit = async (e) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/admin-auth/change-password', { currentPassword: current, newPassword: next });
      if (res?.token) replaceOwnToken(res.token);
      toast.success('Password changed. Your other sessions were signed out.');
      onClose();
    } catch (err) {
      setError(typeof err === 'string' ? err : Array.isArray(err) ? (err[0]?.msg || 'Check the new password') : 'Could not change the password');
    } finally {
      setBusy(false);
    }
  };

  // Portalled to <body>: the top bar's backdrop blur would otherwise trap this fixed layer inside it.
  return createPortal(
    <div className="ff-console fixed inset-0 z-[60] flex items-center justify-center p-4 font-sans">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-[rgba(3,10,23,0.48)]" />
      <form onSubmit={submit} className="ff-card relative w-full max-w-md rounded-2xl bg-[var(--ff-raised)] p-5" role="dialog" aria-labelledby="cp-title">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[var(--ff-link)]" aria-hidden />
            <h2 id="cp-title" className="text-[16px] font-semibold text-[var(--ff-text-1)]">Change password</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]" aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3">
          <Field label="Current password" value={current} onChange={setCurrent} show={show} autoComplete="current-password" />
          <Field label="New password" value={next} onChange={setNext} show={show} autoComplete="new-password" />
          <Field label="Type the new password again" value={confirm} onChange={setConfirm} show={show} autoComplete="new-password" />
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
            {RULES.map((r) => (
              <li key={r.label} className={r.test(next) ? 'text-[var(--ff-profit)]' : 'text-[var(--ff-text-3)]'}>{r.test(next) ? '✓' : '·'} {r.label}</li>
            ))}
            {confirm && next !== confirm && <li className="col-span-2 text-[var(--ff-loss)]">The two new passwords don't match</li>}
          </ul>
          <button type="button" onClick={() => setShow((v) => !v)} className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--ff-link)]">
            {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} {show ? 'Hide passwords' : 'Show passwords'}
          </button>
          {error && <p className="rounded-lg bg-[var(--ff-loss-soft)] px-3 py-2 text-[12px] text-[var(--ff-loss)]">{error}</p>}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-xl border border-[var(--ff-border-strong)] bg-[var(--ff-surface)] px-4 text-[13px] font-medium text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)]">Cancel</button>
          <button type="submit" disabled={!ready} className="h-10 rounded-xl bg-[var(--ff-primary)] px-4 text-[13px] font-semibold text-white hover:bg-[var(--ff-primary-pressed)] disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]">
            {busy ? 'Saving…' : 'Change password'}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
