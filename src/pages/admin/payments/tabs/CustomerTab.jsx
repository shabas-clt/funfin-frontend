import { useCallback, useEffect, useState } from 'react';
import { Gift, Loader2, RefreshCw, Search } from 'lucide-react';
import { toast } from 'react-toastify';
import { Card, CardContent } from '@/components/ui/card';
import { paymentsApi, errorText } from '@/api/paymentsApi';
import { formatNumber, formatShortDate, formatShortDateTime, formatUsd } from '@/lib/format';
import PurchaseTable from '@/components/admin/payments/PurchaseTable';
import ActionDialog from '@/components/admin/payments/ActionDialog';
import { CHANNEL_LABELS, inputClass, selectClass } from '@/components/admin/payments/badges';
import { StatePanel, ErrorState, StaleNote } from '@/components/console/StatePanel';

const bone = 'animate-pulse rounded bg-[var(--ff-sunken)]';

// Bones in the shape of a customer: name line, four summary cards, purchase rows.
function CustomerSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      <div className="space-y-2">
        <div className={`${bone} h-6 w-48`} />
        <div className={`${bone} h-4 w-80 max-w-full`} />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="p-4 space-y-2">
              <div className={`${bone} h-3 w-20`} />
              <div className={`${bone} h-7 w-24`} />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="p-4 space-y-3">
          {[0, 1, 2, 3].map((i) => <div key={i} className={`${bone} h-4 w-full`} />)}
        </CardContent>
      </Card>
    </div>
  );
}

function UserSearch({ onSelect }) {
  const [input, setInput] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  // The term the shown results (or the failure) belong to.
  const [searched, setSearched] = useState('');
  const [failed, setFailed] = useState(false);

  const run = async (q) => {
    if (!q) return;
    setLoading(true);
    setSearched(q);
    try {
      const res = await paymentsApi.searchUsers(q);
      setResults(res.users || []);
      setFailed(false);
      if (res.users?.length === 1) onSelect(res.users[0].id);
    } catch {
      setResults(null);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const search = (e) => {
    e.preventDefault();
    run(input.trim());
  };

  const clear = () => {
    setInput('');
    setResults(null);
    setFailed(false);
  };

  return (
    <div className="space-y-2">
      <form onSubmit={search} className="relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Find a user by name, email or id, then press Enter"
          className={`${inputClass} pl-9`}
        />
        {loading && <Loader2 className="w-4 h-4 animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />}
      </form>
      {failed && (
        <ErrorState compact what="the user search" onRetry={() => run(searched)} retrying={loading} />
      )}
      {!failed && results && results.length === 0 && (
        <StatePanel
          compact
          art="results"
          title="No user matches"
          text={`Nothing matches “${searched}”. Try a full email address or the user id.`}
          secondary={{ label: 'Clear search', onClick: clear }}
        />
      )}
      {results && results.length > 1 && (
        <ul className="divide-y divide-[var(--ff-border)] border border-[var(--ff-border)] rounded-lg">
          {results.map((u) => (
            <li key={u.id}>
              <button
                type="button"
                onClick={() => onSelect(u.id)}
                className="w-full text-left px-3 py-2 hover:bg-[var(--ff-hover)]"
              >
                <span className="text-sm text-[var(--ff-text-1)]">{u.name}</span>
                <span className="text-xs text-[var(--ff-text-2)] ml-2">{u.email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GrantPanel({ user, onGranted }) {
  const [kind, setKind] = useState('course');
  const [courses, setCourses] = useState([]);
  // True when the course list failed to load; the admin can try again.
  const [coursesError, setCoursesError] = useState(false);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [courseId, setCourseId] = useState('');
  const [days, setDays] = useState(30);
  const [coins, setCoins] = useState(100);
  const [action, setAction] = useState(null);

  const loadCourses = useCallback(() => {
    setCoursesLoading(true);
    paymentsApi
      .courses()
      .then((res) => {
        setCourses(res.courses || []);
        setCoursesError(false);
      })
      .catch(() => setCoursesError(true))
      .finally(() => setCoursesLoading(false));
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const owned = new Set((user.courses || []).map((c) => c.courseId));
  const course = courses.find((c) => c.id === courseId);

  const summary =
    kind === 'course'
      ? course && `the course "${course.title}"`
      : kind === 'pro_signal'
        ? days > 0 && `${days} days of Pro Signals (added after any time they already have)`
        : coins > 0 && `${formatNumber(coins)} FunCoins`;

  const confirm = () => {
    if (!summary) return;
    setAction({
      title: 'Grant access',
      confirmLabel: 'Grant',
      description: (
        <p>
          Gives {user.user.name} {summary}. No payment is recorded; it shows as an admin grant.
        </p>
      ),
      run: async (reason) => {
        try {
          const payload = { userId: user.user.id, kind, reason };
          if (kind === 'course') payload.courseId = courseId;
          if (kind === 'pro_signal') payload.days = Number(days);
          if (kind === 'coins') payload.coins = Number(coins);
          await paymentsApi.grant(payload);
          toast.success('Granted');
          onGranted();
        } catch (err) {
          toast.error(errorText(err, 'Grant failed'));
          throw err;
        }
      },
    });
  };

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ff-text-1)]">
          <Gift className="w-4 h-4" /> Grant
        </div>
        <div className="flex flex-col md:flex-row gap-3">
          <select value={kind} onChange={(e) => setKind(e.target.value)} className={selectClass}>
            <option value="course">Course</option>
            <option value="pro_signal">Pro Signals days</option>
            <option value="coins">FunCoins</option>
          </select>
          {kind === 'course' && (
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              disabled={coursesLoading || (coursesError && !courses.length)}
              className={`${selectClass} flex-1 min-w-0`}
            >
              <option value="">
                {coursesLoading
                  ? 'Loading courses…'
                  : coursesError && !courses.length
                    ? 'Couldn’t load the courses'
                    : courses.length
                      ? 'Choose a course…'
                      : 'No courses yet'}
              </option>
              {courses.map((c) => (
                <option key={c.id} value={c.id} disabled={owned.has(c.id)}>
                  {c.title}
                  {owned.has(c.id) ? ' (already has it)' : ''}
                  {!c.isPublished ? ' (unpublished)' : ''}
                </option>
              ))}
            </select>
          )}
          {kind === 'course' && coursesError && !coursesLoading && (
            <button
              type="button"
              onClick={loadCourses}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--ff-border)] px-3 text-sm text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)]"
            >
              <RefreshCw className="w-4 h-4" /> Try again
            </button>
          )}
          {kind === 'pro_signal' && (
            <input
              type="number"
              min={1}
              max={3650}
              value={days}
              onChange={(e) => setDays(e.target.value)}
              aria-label="Days"
              className={`${selectClass} w-32`}
            />
          )}
          {kind === 'coins' && (
            <input
              type="number"
              min={1}
              value={coins}
              onChange={(e) => setCoins(e.target.value)}
              aria-label="Coins"
              className={`${selectClass} w-40`}
            />
          )}
          <button
            type="button"
            onClick={confirm}
            disabled={!summary}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
          >
            Grant…
          </button>
        </div>
      </CardContent>
      <ActionDialog action={action} onClose={() => setAction(null)} />
    </Card>
  );
}

function Summary({ data }) {
  const { pro } = data;
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <Card>
        <CardContent className="p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">Wallet</div>
          <div className="text-[28px] font-bold leading-tight tracking-tight tabular-nums text-[var(--ff-text-1)] mt-1">
            {formatNumber(data.walletBalance)}
          </div>
          <div className="text-[11px] text-[var(--ff-text-3)]">FunCoins</div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">Pro Signals</div>
          <div
            className={`text-[28px] font-bold leading-tight tracking-tight tabular-nums mt-1 ${
              pro?.isActive ? 'text-[var(--ff-profit)]' : 'text-[var(--ff-text-3)]'
            }`}
          >
            {pro?.isActive ? 'Active' : 'Inactive'}
          </div>
          <div className="text-[11px] text-[var(--ff-text-3)]">
            {pro?.isActive ? `until ${formatShortDate(pro.endsAt)}` : 'No current pass'}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">Courses owned</div>
          <div className="text-[28px] font-bold leading-tight tracking-tight tabular-nums text-[var(--ff-text-1)] mt-1">
            {formatNumber(data.courses?.length)}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">Paid in total</div>
          <div className="text-[28px] font-bold leading-tight tracking-tight tabular-nums text-[var(--ff-text-1)] mt-1">
            {formatUsd(data.stats?.paidUsd)}
          </div>
          <div className="text-[11px] text-[var(--ff-text-3)]">
            {formatNumber(data.stats?.purchases)} purchases · {formatNumber(data.stats?.refunds)} refunded
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AccessLists({ data }) {
  return (
    <div className="grid lg:grid-cols-2 gap-3">
      <Card>
        <CardContent className="p-4">
          <div className="text-sm font-semibold text-[var(--ff-text-1)] mb-2">Courses</div>
          {!data.courses?.length ? (
            <div className="text-sm text-[var(--ff-text-2)]">No courses yet.</div>
          ) : (
            <ul className="text-sm divide-y divide-[var(--ff-border)]">
              {data.courses.map((c) => (
                <li key={c.courseId} className="py-1.5 flex justify-between gap-3">
                  <span className="text-[var(--ff-text-1)]">{c.title}</span>
                  <span className="text-xs text-[var(--ff-text-2)] whitespace-nowrap">
                    {c.via.length ? c.via.map((v) => CHANNEL_LABELS[v] || v).join(', ') : 'No paid purchase'}
                    {' · '}
                    {String(c.progress).replace('_', ' ')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <div className="text-sm font-semibold text-[var(--ff-text-1)] mb-2">Pro Signals passes</div>
          {!data.pro?.passes?.length ? (
            <div className="text-sm text-[var(--ff-text-2)]">No Pro Signals passes yet.</div>
          ) : (
            <ul className="text-sm divide-y divide-[var(--ff-border)]">
              {data.pro.passes.map((p) => (
                <li key={p.id} className="py-1.5 flex justify-between gap-3">
                  <span className="text-[var(--ff-text-1)]">
                    {formatShortDateTime(p.startsAt)} → {formatShortDateTime(p.endsAt)}
                  </span>
                  <span className="text-xs text-[var(--ff-text-2)] capitalize">{p.status}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function CustomerTab({ userId, onSelectUser }) {
  // `data` is only shown for the user it was loaded for, so switching users
  // never shows the previous customer while the next one loads.
  const [loaded, setLoaded] = useState({ userId: null, data: null });
  const [loading, setLoading] = useState(false);
  // Set when the last load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  const data = userId && loaded.userId === userId ? loaded.data : null;

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await paymentsApi.user(userId);
      setLoaded({ userId, data: res });
      setLoadError(false);
    } catch (err) {
      setLoadError(true);
      setTries((n) => n + 1);
      toast.error(errorText(err, 'Couldn’t load this customer'));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-3">
      <UserSearch onSelect={onSelectUser} />

      {!userId && (
        <StatePanel
          card
          art="people"
          title="Pick a customer"
          text="Search for a user above, or click a user in Purchases, to see everything they have paid for."
        />
      )}

      {userId && !data && loadError && (
        <ErrorState card what="this customer" onRetry={load} retrying={loading} tries={tries} />
      )}

      {userId && !data && !loadError && <CustomerSkeleton />}

      {data && (
        <>
          {loadError && <StaleNote onRetry={load} what="the last details" />}
          <div>
            <div className="text-lg font-semibold text-[var(--ff-text-1)]">{data.user.name}</div>
            <div className="text-sm text-[var(--ff-text-2)]">
              {data.user.email} · joined {formatShortDate(data.user.createdAt)} · id {data.user.id}
            </div>
          </div>
          <Summary data={data} />
          <GrantPanel user={data} onGranted={load} />
          <AccessLists data={data} />
          <Card>
            <CardContent className="p-4">
              <div className="text-sm font-semibold text-[var(--ff-text-1)] mb-2">Purchase history</div>
              <div className={`transition-opacity ${loading ? 'opacity-60' : ''}`}>
                <PurchaseTable
                  rows={data.purchases || []}
                  loading={false}
                  onReload={load}
                  showUser={false}
                  state={
                    <StatePanel compact art="payments" title="No purchases yet" text="This user hasn’t bought anything yet." />
                  }
                />
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
