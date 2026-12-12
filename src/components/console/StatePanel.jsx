import { Link } from 'react-router-dom';
import { Loader2, RefreshCw } from 'lucide-react';
import {
  AllClearArt, DraftsArt, EmptyBoxArt, EmptyCoursesArt, LoadErrorArt, NoDataArt, NoMatchArt,
  NoMessagesArt, NoPaymentsArt, NoPeopleArt, NoResultsArt, NoVideosArt, OfflineArt, PodiumArt,
} from './StateArt';

/**
 * One way to show a page's states, the way the marketing pages do it: a picture that plays once,
 * a short title, a line saying what to do next and, when there is one, the button that does it.
 *
 *   <StatePanel art="people" title="No students yet" text="…" action={{ label, onClick | to }} />
 *   <ErrorState what="students" onRetry={load} retrying={loading} />
 *   <TableState colSpan={6}>…a StatePanel…</TableState>     (a state inside a table body)
 *   <StaleNote onRetry={load} />                             (figures shown are the last ones)
 *
 * Which state to show, in this order: loading (the page's own skeleton) → error with nothing to
 * show (ErrorState) → nothing at all (art for the kind of thing, and the action that makes the
 * first one) → nothing matches the search or filter (art "results", and a way to clear them).
 * When a refresh fails but older data is on screen, keep the data and add a StaleNote.
 */

const ARTS = {
  results: NoResultsArt,
  error: LoadErrorArt,
  people: NoPeopleArt,
  payments: NoPaymentsArt,
  clear: AllClearArt,
  data: NoDataArt,
  messages: NoMessagesArt,
  offline: OfflineArt,
  box: EmptyBoxArt,
  podium: PodiumArt,
  courses: EmptyCoursesArt,
  coursesMatch: NoMatchArt,
  drafts: DraftsArt,
  videos: NoVideosArt,
};

const btn = 'inline-flex h-9 items-center gap-1.5 rounded-full px-5 text-[14px] font-semibold transition-colors';
const primary = `${btn} bg-[var(--ff-primary)] text-white hover:bg-[var(--ff-primary-pressed)]`;
const quiet = `${btn} border border-[var(--ff-border)] text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)]`;

function Action({ a, main }) {
  if (!a) return null;
  const cls = main ? primary : quiet;
  const body = <>{a.icon && <a.icon className="h-4 w-4" />}{a.label}</>;
  if (a.to) return <Link to={a.to} className={cls}>{body}</Link>;
  return <button type="button" onClick={a.onClick} disabled={a.disabled} className={`${cls} disabled:opacity-60`}>{body}</button>;
}

/**
 * `art` is a name from ARTS (or a picture element); `card` wraps it in a glass card for a state
 * that stands in for a whole page section; `compact` for small panels (smaller art, less padding).
 * `action` is the main button, `secondary` a quiet one beside it.
 */
export function StatePanel({ art = 'box', title, text, action, secondary, card = false, compact = false, role, className = '', artKey }) {
  const Art = typeof art === 'string' ? ARTS[art] : null;
  return (
    <div role={role} className={`flex flex-col items-center text-center ${compact ? 'px-4 py-6' : 'px-6 py-10'} ${card ? 'ff-card rounded-2xl' : ''} ${className}`}>
      <div className={compact ? 'origin-center scale-[0.8]' : ''}>{Art ? <Art key={artKey} /> : art}</div>
      {title && <p className={`${compact ? 'mt-0' : 'mt-2'} text-[16px] font-semibold text-[var(--ff-text-1)]`}>{title}</p>}
      {text && <p className="mt-1 max-w-[46ch] text-[14px] text-[var(--ff-text-2)]">{text}</p>}
      {(action || secondary) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Action a={action} main />
          <Action a={secondary} />
        </div>
      )}
    </div>
  );
}

/**
 * Couldn't load: says what failed, that nothing was changed, and offers Try again. `what` is the
 * thing in plain words ("the students", "your coupons"). `art="offline"` for a service that is down.
 */
export function ErrorState({ what = 'this page', onRetry, retrying = false, text, art = 'error', card = false, compact = false, tries = 0 }) {
  return (
    <StatePanel
      role="alert"
      art={art}
      artKey={tries}
      card={card}
      compact={compact}
      title={`Couldn’t load ${what}`}
      text={text || 'Nothing was changed. Check your connection and try again.'}
      action={onRetry ? { label: retrying ? 'Trying again…' : 'Try again', icon: retrying ? Spin : RefreshCw, onClick: onRetry, disabled: retrying } : null}
    />
  );
}

const Spin = (p) => <Loader2 {...p} className={`${p.className || ''} animate-spin`} />;

/** A state inside a table: one row across every column, without the row hover. */
export function TableState({ colSpan, children }) {
  return (
    <tr className="ff-state-row">
      <td colSpan={colSpan} className="p-0">{children}</td>
    </tr>
  );
}

/** Older figures are on screen because the last refresh failed. */
export function StaleNote({ onRetry, what = 'the last list', className = '' }) {
  return (
    <p role="status" className={`text-[12px] text-[var(--ff-text-2)] ${className}`}>
      Couldn’t refresh, showing {what}.{' '}
      {onRetry && <button type="button" onClick={onRetry} className="font-semibold text-[var(--ff-link)] hover:underline">Try again</button>}
    </p>
  );
}

export default StatePanel;
