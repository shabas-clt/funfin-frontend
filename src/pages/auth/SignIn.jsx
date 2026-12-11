import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Check, Eye, EyeOff, Loader2, Moon, ShieldCheck, Sun, TriangleAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { api } from '@/api/axios';
import { signInSchema } from '@/lib/validation/schemas';
import { applyServerErrors } from '@/lib/validation/serverErrors';
import { useBoot } from '@/components/console/BootScreen';
import MarketBackdrop from '@/components/console/MarketBackdrop';
import { homePathForRole } from '@/lib/panel';
import { cn } from '@/lib/utils';
import '@/components/console/console.css';

/**
 * Staff sign-in, laid out like CLT Connect's: FunFin's market backdrop behind everything, what the
 * console is for on the left, and a frosted card on the right. Wrong details shake the card once;
 * a right password with 2FA on swaps the fields for the code; success draws a ring and a tick,
 * then the boot screen opens the console. Colours and type are DESIGN.md's roles, in either theme.
 */

const FIELD = cn(
  'h-12 w-full rounded-xl border border-[var(--ff-border-control)] bg-[var(--ff-surface)] px-4 text-[14px] font-medium text-[var(--ff-text-1)]',
  'placeholder:font-normal placeholder:text-[var(--ff-text-3)] outline-none transition-[border-color,box-shadow]',
  'focus:border-[var(--ff-focus)] focus:ring-4 focus:ring-[var(--ff-primary-soft)]',
  'aria-[invalid=true]:border-[var(--ff-loss)] aria-[invalid=true]:ring-4 aria-[invalid=true]:ring-[var(--ff-loss-soft)]',
);
const LABEL = 'text-[13px] font-semibold text-[var(--ff-text-1)]';
const POINTS = [
  'Courses, learners and payments, team by team',
  'Live market data and the practice simulator',
  'Every staff sign-in protected by two-factor',
];

export default function SignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { theme, toggle } = useTheme();
  const boot = useBoot();

  const [showPassword, setShowPassword] = useState(false);
  const [caps, setCaps] = useState(false);
  const [serverError, setServerError] = useState('');
  // Second step: the password was right and the account uses 2FA.
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  const [succeeded, setSucceeded] = useState(false);
  const card = useRef(null);
  const codeEl = useRef(null);

  const from = location.state?.from?.pathname;

  const form = useForm({
    resolver: yupResolver(signInSchema),
    mode: 'onBlur',
    defaultValues: { email: '', password: '' },
  });
  const { register, handleSubmit, formState: { errors, isSubmitting }, clearErrors } = form;

  useEffect(() => { if (needsCode) codeEl.current?.focus(); }, [needsCode]);

  // The card shakes its head once; restarted even when the same mistake is made twice.
  const shake = () => {
    const el = card.current;
    if (!el) return;
    el.classList.remove('ff-shake');
    void el.offsetWidth;
    el.classList.add('ff-shake');
  };
  const watchCaps = (e) => setCaps(e.getModifierState?.('CapsLock') ?? false);

  const finish = (res) => {
    setSucceeded(true);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // Let the tick finish drawing, then the boot screen covers the switch to the console.
    setTimeout(() => {
      login(res.token, res.admin);
      boot.play();
      navigate(from || homePathForRole(res.admin?.role), { replace: true });
    }, reduced ? 150 : 1100);
  };

  const onSubmit = async (values) => {
    setServerError('');
    clearErrors('root');
    try {
      const body = needsCode ? { ...values, code: code.trim() } : values;
      const res = await api.post('/admin-auth/login', body);
      if (res.twoFactorRequired) {
        setNeedsCode(true);
        return;
      }
      if (res.twoFactorSetupRequired) {
        login(res.token, res.admin, { setupRequired: true });
        navigate('/auth/2fa-setup', { replace: true });
        return;
      }
      finish(res);
    } catch (err) {
      const fallback = applyServerErrors(form, err, needsCode ? 'That code didn’t work' : 'Invalid email or password');
      if (fallback) setServerError(fallback);
      shake();
    }
  };

  const busy = isSubmitting || succeeded;
  const swap = 'transition-[opacity,filter,transform] duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)]';

  return (
    <div className="ff-console fixed inset-0 overflow-y-auto font-sans text-[var(--ff-text-1)]">
      <div className="ff-backdrop" aria-hidden="true" />
      <MarketBackdrop showGlyphs />

      <header className="absolute inset-x-5 top-6 z-20 flex items-center justify-between lg:inset-x-[10vw]">
        <span className="flex items-center gap-3">
          <img src="/branding/wordmark-light.png" alt="FunFin" className="block h-9 w-auto select-none dark:hidden" draggable={false} />
          <img src="/branding/wordmark-dark.png" alt="FunFin" className="hidden h-9 w-auto select-none dark:block" draggable={false} />
          <span className="hidden border-l border-[var(--ff-border-strong)] pl-3 text-[13px] font-semibold text-[var(--ff-text-2)] sm:block">Staff console</span>
        </span>
        <button
          type="button"
          onClick={toggle}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="grid h-10 w-10 place-items-center rounded-full border border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text-2)] transition-colors hover:text-[var(--ff-text-1)]"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </header>

      <main className="relative z-10 grid min-h-full items-center gap-10 px-5 py-24 lg:grid-cols-[minmax(0,1fr)_minmax(400px,460px)] lg:gap-20 lg:px-[10vw]">
        <div
          ref={card}
          className={cn(
            'relative mx-auto w-full max-w-[460px] rounded-[24px] border border-[var(--ff-border)] px-6 py-10 sm:px-9 sm:py-12 lg:order-2',
            'bg-[rgba(255,255,255,0.86)] shadow-[0_24px_60px_-24px_rgba(0,84,148,0.35)] backdrop-blur-xl dark:bg-[rgba(15,26,40,0.82)] dark:shadow-none',
            succeeded ? 'scale-[0.99] transition-transform duration-1000' : 'ff-card-in',
          )}
        >
          {/* Accepted: the form gives way to a ring that draws itself and a tick. */}
          <div
            aria-hidden={!succeeded}
            className={cn(
              'absolute inset-0 z-10 flex flex-col items-center justify-center rounded-[24px] px-8 text-center transition-opacity duration-500',
              succeeded ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          >
            {succeeded && (
              <>
                <svg viewBox="0 0 100 100" className="h-24 w-24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="50" cy="50" r="44" strokeWidth="4" className="ff-ring" style={{ stroke: 'var(--ff-primary)' }} transform="rotate(-90 50 50)" />
                  <path d="M32 52 L45 65 L69 38" strokeWidth="6" className="ff-tick" style={{ stroke: 'var(--ff-text-1)' }} />
                </svg>
                <p className="mt-6 text-[26px] font-semibold tracking-tight">Welcome back.</p>
                <p className="mt-1 text-[14px] text-[var(--ff-text-2)]">Opening your console…</p>
              </>
            )}
          </div>

          <div className={cn(swap, succeeded && 'pointer-events-none -translate-y-2 opacity-0 blur-[3px]')}>
            <p className="mb-4 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--ff-link)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--ff-primary)]" aria-hidden="true" />
              {needsCode ? 'Two-factor sign-in' : 'Welcome back'}
            </p>
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{needsCode ? 'Enter your code' : 'Sign in'}</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-[var(--ff-text-2)]">
              {needsCode
                ? 'Open your authenticator app and type the 6-digit code for FunFin. Lost your phone? A recovery code works too.'
                : 'Use your FunFin staff email and password.'}
            </p>
          </div>

          {serverError && (
            <p role="alert" className="mt-6 flex items-start gap-2 rounded-xl bg-[var(--ff-loss-soft)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--ff-loss)]">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {serverError}
            </p>
          )}

          <form onSubmit={(e) => handleSubmit(onSubmit)(e)} noValidate className={cn('mt-7 space-y-5', swap, succeeded && 'pointer-events-none translate-y-2 opacity-0 blur-[3px]')}>
            {/* The email and password stay mounted under the code step, so the form still sends them. */}
            <div className={cn('space-y-5', needsCode && 'hidden')}>
              <div className="space-y-2">
                <label htmlFor="email" className={LABEL}>Email</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  autoFocus
                  placeholder="you@funfin.com"
                  aria-invalid={errors.email ? 'true' : 'false'}
                  className={FIELD}
                  {...register('email')}
                />
                {errors.email && <p className="text-[12px] font-medium text-[var(--ff-loss)]">{errors.email.message}</p>}
              </div>

              <div className="space-y-2">
                {/* Caps Lock sits on the label row, so warning about it costs no height. */}
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="password" className={LABEL}>Password</label>
                  <span role="status" className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ff-on-warning-soft)]">
                    {caps && <><TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" /> Caps Lock is on</>}
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    aria-invalid={errors.password ? 'true' : 'false'}
                    className={cn(FIELD, 'pr-12')}
                    onKeyDown={watchCaps}
                    onKeyUp={watchCaps}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl text-[var(--ff-text-2)] transition-colors hover:text-[var(--ff-text-1)]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
                {errors.password && <p className="text-[12px] font-medium text-[var(--ff-loss)]">{errors.password.message}</p>}
              </div>
            </div>

            {needsCode && (
              <div className="space-y-2">
                <label htmlFor="code" className={LABEL}>Authentication code</label>
                <input
                  id="code"
                  ref={codeEl}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={32}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123 456"
                  className={cn(FIELD, 'text-center font-mono text-[20px] tracking-[0.35em] placeholder:tracking-[0.35em]')}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy || (needsCode && code.trim().length < 6)}
              className={cn(
                'flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--ff-primary)] text-[14px] font-semibold text-white transition-colors hover:bg-[var(--ff-primary-pressed)]',
                'disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]',
                succeeded && 'disabled:bg-[var(--ff-primary)] disabled:text-white',
              )}
            >
              {succeeded ? (
                <><Check className="h-4 w-4" aria-hidden="true" /> Signed in</>
              ) : isSubmitting ? (
                <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {needsCode ? 'Checking' : 'Signing in'}</>
              ) : needsCode ? 'Verify and sign in' : 'Sign in'}
            </button>

            {needsCode && (
              <button
                type="button"
                onClick={() => { setNeedsCode(false); setCode(''); setServerError(''); }}
                className="mx-auto flex items-center gap-1.5 text-[13px] font-medium text-[var(--ff-link)] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Use a different account
              </button>
            )}

            <p className="border-t border-[var(--ff-divider)] pt-5 text-center text-[12px] leading-relaxed text-[var(--ff-text-2)]">
              Forgot your password? A super admin can set a new one for you from Staff access.
            </p>
          </form>
        </div>

        {/* What is behind the sign-in. Hidden on a phone, where the form is all there is room for. */}
        <aside className={cn('relative hidden max-w-2xl lg:order-1 lg:block', succeeded ? 'ff-aside-out' : 'ff-aside-in')}>
          <h2 className="text-5xl font-bold leading-[1.05] tracking-tight xl:text-[4rem]">
            Run FunFin,
            <span className="block text-[var(--ff-link)]">from one console.</span>
          </h2>
          <ul className="mt-9 space-y-4 text-[16px] font-medium text-[var(--ff-text-1)]">
            {POINTS.map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-[var(--ff-primary)] text-white">
                  <Check className="h-3 w-3" strokeWidth={4} aria-hidden="true" />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <p className="mt-12 flex items-center gap-2 text-[12px] text-[var(--ff-text-2)]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Staff only. Every sign-in and change is recorded.
          </p>
          <p className="mt-3 text-[12px] text-[var(--ff-text-3)]">&copy; {new Date().getFullYear()} FunFin</p>
        </aside>
      </main>
    </div>
  );
}
