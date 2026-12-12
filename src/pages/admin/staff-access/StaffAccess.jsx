import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, LogIn, RefreshCw, ShieldAlert, Wand2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import { api } from '@/api/axios';
import { useCachedState } from '@/lib/pageCache';
import { formatShortDate, parseServerDate } from '@/lib/format';
import { ROLE_LABELS } from '@/constants/departments';
import { PageHeader, Panel } from '../analytics/kit';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';

/**
 * IT → Staff access (super admins only): every staff account's password, setting a new one, and
 * "view as" another staff member. Sign-in never uses the shown password: it is a separately
 * encrypted copy the server keeps only when PASSWORD_VIEW_KEY is set. Every reveal, password set
 * and view-as is logged, and the log is at the bottom of this page.
 */

const HIDE_AFTER_MS = 30_000;
const ACTION_LABEL = {
  password_viewed: 'viewed the password of',
  password_set: 'set a new password for',
  password_changed: 'changed their own password',
  impersonation_started: 'started viewing as',
  impersonation_ended: 'stopped viewing as',
  impersonation_revoked: 'ended a view-as session for',
};

const initials = (name) => (name || 'Staff').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const when = (iso) => {
  const d = parseServerDate(iso);
  return d ? d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
};

function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { toast.error('Copy failed'); }
      }}
      className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]"
      aria-label="Copy password"
      title="Copy"
    >
      {done ? <Check className="h-3.5 w-3.5 text-[var(--ff-profit)]" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

function PasswordCell({ account, enabled, shown, onShow, onHide }) {
  if (!enabled) return <span className="text-[12px] text-[var(--ff-text-3)]">Off on this server</span>;
  if (!account.passwordViewable) return <span className="text-[12px] text-[var(--ff-text-3)]">Not stored: set a new one</span>;
  if (shown != null) {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <code className="rounded-md bg-[var(--ff-sunken)] px-2 py-0.5 font-mono text-[12.5px] text-[var(--ff-text-1)]">{shown}</code>
        <CopyButton text={shown} />
        <button type="button" onClick={onHide} className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]" aria-label="Hide password"><EyeOff className="h-3.5 w-3.5" /></button>
      </span>
    );
  }
  return (
    <button type="button" onClick={onShow} className="inline-flex h-8 items-center gap-1.5 rounded-md px-1.5 text-[13px] text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]">
      <span className="tracking-[0.2em]">••••••••</span> <Eye className="h-3.5 w-3.5" aria-label="Show password" />
    </button>
  );
}

function SetPasswordDialog({ account, onClose, onDone }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const save = async (generate) => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post(`/staff-access/accounts/${account.id}/password`, generate ? {} : { password: value });
      setResult(res.password);
      onDone();
    } catch (err) {
      setError(typeof err === 'string' ? err : Array.isArray(err) ? (err[0]?.msg || 'Check the password') : 'Could not set the password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-[rgba(3,10,23,0.48)]" />
      <div className="ff-card relative w-full max-w-md rounded-2xl bg-[var(--ff-raised)] p-5" role="dialog" aria-labelledby="sp-title">
        <div className="mb-1 flex items-start justify-between gap-3">
          <h2 id="sp-title" className="text-[16px] font-semibold text-[var(--ff-text-1)]">New password for {account.fullName}</h2>
          <button type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]" aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        <p className="mb-4 text-[12px] text-[var(--ff-text-2)]">{account.email} is signed out everywhere and signs in with the new password.</p>
        {result ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--ff-profit-soft)] px-3 py-2.5">
              <code className="font-mono text-[14px] text-[var(--ff-on-profit-soft)]">{result}</code>
              <CopyButton text={result} />
            </div>
            <p className="text-[12px] text-[var(--ff-text-2)]">Pass it on privately. Ask them to change it from their account menu once they're in.</p>
            <div className="flex justify-end">
              <button type="button" onClick={onClose} className="h-10 rounded-xl bg-[var(--ff-primary)] px-4 text-[13px] font-semibold text-white hover:bg-[var(--ff-primary-pressed)]">Done</button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-[12px] font-medium text-[var(--ff-text-2)]">Type one (12+ characters, upper and lower case, a number and a symbol)</span>
              <input
                type="text"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                className="h-10 w-full rounded-xl border border-[var(--ff-border-control)] bg-[var(--ff-surface)] px-3 font-mono text-[14px] text-[var(--ff-text-1)] outline-none focus:border-[var(--ff-focus)] focus:ring-4 focus:ring-[var(--ff-primary-soft)]"
              />
            </label>
            {error && <p className="rounded-lg bg-[var(--ff-loss-soft)] px-3 py-2 text-[12px] text-[var(--ff-loss)]">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button type="button" disabled={busy} onClick={() => save(true)} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--ff-border-strong)] bg-[var(--ff-surface)] px-4 text-[13px] font-medium text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]">
                <Wand2 className="h-4 w-4" /> Generate one
              </button>
              <button type="button" disabled={busy || value.length < 12} onClick={() => save(false)} className="h-10 rounded-xl bg-[var(--ff-primary)] px-4 text-[13px] font-semibold text-white hover:bg-[var(--ff-primary-pressed)] disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]">
                {busy ? 'Saving…' : 'Set this password'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function StaffAccess() {
  const [data, setData] = useCachedState('staff-access:data', null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tries, setTries] = useState(0);
  const [shown, setShown] = useState({});
  const [setting, setSetting] = useState(null);
  // View-as session being ended, so its button can't be pressed twice.
  const [revoking, setRevoking] = useState(null);
  const timers = useRef({});

  // The error flag stays until a load succeeds, so a failed retry keeps its error (or stale note).
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [accounts, sessions, log] = await Promise.all([
        api.get('/staff-access/accounts'),
        api.get('/staff-access/sessions'),
        api.get('/staff-access/log'),
      ]);
      setData({ ...accounts, sessions: sessions.sessions, log: log.entries });
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [setData]);

  const retry = () => {
    setTries((t) => t + 1);
    load();
  };

  useEffect(() => { load(); }, [load]);
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const hide = (id) => {
    clearTimeout(timers.current[id]);
    setShown((s) => { const n = { ...s }; delete n[id]; return n; });
  };

  const reveal = async (a) => {
    try {
      const res = await api.get(`/staff-access/accounts/${a.id}/password`);
      if (!res.available) { toast.info(res.reason === 'feature_disabled' ? 'Showing passwords is off on this server' : 'Not stored for this account: set a new one'); return; }
      setShown((s) => ({ ...s, [a.id]: res.password }));
      // Shown for 30 seconds, then hidden again.
      clearTimeout(timers.current[a.id]);
      timers.current[a.id] = setTimeout(() => hide(a.id), HIDE_AFTER_MS);
      load();
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Could not show the password');
    }
  };

  const viewAs = async (a) => {
    const ok = await Swal.fire({
      // Text, not HTML: names and emails are typed by staff.
      titleText: `View as ${a.fullName}?`,
      text: `A new tab opens with the panel exactly as ${a.email} sees it, for up to an hour. Everything you do there is recorded as you. Your own session stays open here.`,
      showCancelButton: true,
      confirmButtonText: 'Open their view',
      confirmButtonColor: 'var(--ff-primary)',
      cancelButtonColor: 'var(--ff-text-2)',
    });
    if (!ok.isConfirmed) return;
    // Open the tab inside the click, so the browser doesn't block it; fill it in once the token is here.
    const tab = window.open('about:blank', '_blank');
    try {
      const res = await api.post(`/staff-access/impersonate/${a.id}`);
      const url = `${window.location.origin}/view-as#t=${encodeURIComponent(res.token)}`;
      if (tab) tab.location.href = url;
      else window.open(url, '_blank');
      load();
    } catch (err) {
      tab?.close();
      toast.error(typeof err === 'string' ? err : 'Could not start view as');
    }
  };

  const revoke = async (s) => {
    setRevoking(s.id);
    try { await api.post(`/staff-access/sessions/${s.id}/revoke`); toast.success('Session ended'); load(); }
    catch { toast.error('Could not end the session'); }
    finally { setRevoking(null); }
  };

  if (error && !data) {
    return (
      <div className="w-full space-y-3 pb-6 pt-1">
        <PageHeader title="Staff access" icon={KeyRound} description="See or set a staff member's password, and view the panel as them. Every action here is logged." />
        <ErrorState card what="staff access" onRetry={retry} retrying={loading} tries={tries} />
      </div>
    );
  }

  const accounts = data?.accounts || [];
  const activeSessions = (data?.sessions || []).filter((s) => s.active);
  const pastSessions = (data?.sessions || []).filter((s) => !s.active).slice(0, 10);

  return (
    <div className="w-full space-y-3 pb-6 pt-1">
      <PageHeader title="Staff access" icon={KeyRound} description="See or set a staff member's password, and view the panel as them. Every action here is logged.">
        <button type="button" onClick={load} disabled={loading} className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--ff-border-strong)] bg-[var(--ff-surface)] px-3 text-[13px] font-medium text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)] disabled:opacity-60">
          <RefreshCw className="h-4 w-4" aria-hidden /> {loading && data ? 'Refreshing…' : 'Refresh'}
        </button>
      </PageHeader>

      {error && data && <StaleNote onRetry={retry} what="the last figures" />}

      {data && !data.passwordViewEnabled && (
        <div className="flex items-start gap-3 rounded-2xl bg-[var(--ff-warning-soft)] px-4 py-3 text-[13px] text-[var(--ff-on-warning-soft)]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            <strong className="font-semibold">Showing passwords is off on this server.</strong> You can still set a new password and pass it on.
            To turn it on, whoever runs the server sets <code className="font-mono">PASSWORD_VIEW_KEY</code> in its environment;
            passwords set after that can be shown.
          </p>
        </div>
      )}

      <Panel title="Staff accounts" sub={data ? `${accounts.length} accounts` : 'Loading…'} bodyClass="p-0" minHeight={160}>
        {!data ? (
          <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-[var(--ff-sunken)]" />)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-[13px]">
              <thead className="bg-[var(--ff-panel-head)] text-left text-xs font-medium text-[var(--ff-text-2)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Name</th>
                  <th className="px-4 py-2.5 font-medium">Role</th>
                  <th className="px-4 py-2.5 font-medium">Password</th>
                  <th className="whitespace-nowrap px-4 py-2.5 font-medium">Last changed</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ff-divider)]">
                {!accounts.length && (
                  <TableState colSpan={5}>
                    <StatePanel compact art="people" title="No staff accounts yet" text="Staff appear here once they're added under Staff and roles." />
                  </TableState>
                )}
                {accounts.map((a) => (
                  <tr key={a.id} className="transition-colors hover:bg-[var(--ff-hover)]">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ff-primary-soft)] text-[11px] font-semibold text-[var(--ff-on-primary-soft)]">{initials(a.fullName)}</span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[var(--ff-text-1)]">{a.fullName}{a.isSelf && <span className="ml-1.5 text-[11px] font-normal text-[var(--ff-text-3)]">(you)</span>}</p>
                          <p className="truncate text-[12px] text-[var(--ff-text-2)]">{a.email}{!a.isActive && ' · inactive'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-[var(--ff-text-2)]">{ROLE_LABELS[a.role] || a.role}</td>
                    <td className="px-4 py-2.5">
                      <PasswordCell account={a} enabled={data.passwordViewEnabled} shown={shown[a.id]} onShow={() => reveal(a)} onHide={() => hide(a.id)} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-[var(--ff-text-2)]">{a.passwordChangedAt ? formatShortDate(a.passwordChangedAt) : '—'}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setSetting(a)} className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--ff-border-strong)] bg-[var(--ff-surface)] px-2.5 text-[12px] font-medium text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)]">
                          <KeyRound className="h-3.5 w-3.5" aria-hidden /> Set password
                        </button>
                        {a.canViewAs && (
                          <button type="button" onClick={() => viewAs(a)} className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--ff-primary)] px-2.5 text-[12px] font-semibold text-white hover:bg-[var(--ff-primary-pressed)]">
                            <LogIn className="h-3.5 w-3.5" aria-hidden /> View as
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Panel title="View-as sessions" sub={activeSessions.length ? `${activeSessions.length} open now` : 'None open'} minHeight={120}>
          {!data ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded bg-[var(--ff-sunken)]" />)}</div>
          ) : data.sessions?.length ? (
            <ul className="divide-y divide-[var(--ff-divider)]">
              {[...activeSessions, ...pastSessions].map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                  <div className="min-w-0">
                    <p className="truncate text-[var(--ff-text-1)]"><span className="font-medium">{s.actorEmail}</span> as <span className="font-medium">{s.targetName || s.targetEmail}</span></p>
                    <p className="text-[12px] text-[var(--ff-text-3)]">
                      {when(s.startedAt)} · {s.active ? `ends ${when(s.expiresAt)}` : s.endReason === 'revoked' ? 'ended by a super admin' : s.endReason === 'exit' ? 'exited' : 'expired'}
                    </p>
                  </div>
                  {s.active ? (
                    <button type="button" onClick={() => revoke(s)} disabled={revoking === s.id} className="h-8 shrink-0 rounded-lg bg-[var(--ff-loss-soft)] px-2.5 text-[12px] font-semibold text-[var(--ff-loss)] disabled:opacity-60">{revoking === s.id ? 'Ending…' : 'End now'}</button>
                  ) : <span className="shrink-0 text-[12px] text-[var(--ff-text-3)]">Ended</span>}
                </li>
              ))}
            </ul>
          ) : (
            <StatePanel compact art="clear" title="No view-as sessions yet" text="When a super admin views the panel as someone, the session shows here." />
          )}
        </Panel>

        <Panel title="Access log" sub="Newest first: reveals, password changes and view as" minHeight={120}>
          {!data ? (
            <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-8 animate-pulse rounded bg-[var(--ff-sunken)]" />)}</div>
          ) : data.log?.length ? (
            <ul className="max-h-[360px] divide-y divide-[var(--ff-divider)] overflow-y-auto">
              {data.log.map((e) => (
                <li key={e.id} className="py-2 text-[13px]">
                  <p className="text-[var(--ff-text-1)]">
                    <span className="font-medium">{e.actorEmail || 'Someone'}</span> {ACTION_LABEL[e.action] || e.action}
                    {e.action !== 'password_changed' && e.targetEmail && <> <span className="font-medium">{e.targetEmail}</span></>}
                  </p>
                  <p className="text-[12px] text-[var(--ff-text-3)]">{when(e.createdAt)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <StatePanel compact art="box" title="Nothing logged yet" text="Password reveals, password changes and view-as sessions are listed here." />
          )}
        </Panel>
      </div>

      {setting && <SetPasswordDialog account={setting} onClose={() => setSetting(null)} onDone={load} />}
    </div>
  );
}
