import { useState, useEffect, useCallback, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { 
  Loader2, 
  Send, 
  Users, 
  User as UserIcon, 
  AlertTriangle, 
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Filter
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import FieldError from '@/components/shared/FieldError';
import { notificationCreateSchema } from '@/lib/validation/schemas';
import PageIcon from '@/components/console/PageIcon';
import { StatePanel, ErrorState, StaleNote } from '@/components/console/StatePanel';

export default function NotificationBroadcast() {
  const [sending, setSending] = useState(false);
  const [logItems, setLogItems] = useState([]);
  const [logTotal, setLogTotal] = useState(0);
  const [logLoading, setLogLoading] = useState(false);
  const [logPage, setLogPage] = useState(0);
  // Set when the last full (first page) history load failed; cleared once one
  // succeeds. A failed "Load more" keeps the list and only shows a toast.
  const [logError, setLogError] = useState(false);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [targetFilter, setTargetFilter] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userMatches, setUserMatches] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const LOG_LIMIT = 20;
  // Counts history requests, so an older answer (the filter or sort changed meanwhile) is ignored.
  const logReq = useRef(0);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(notificationCreateSchema),
    mode: 'onChange',
    defaultValues: {
      title: '',
      body: '',
      target: 'all',
      userId: '',
    },
  });

  const target = watch('target');
  const userId = watch('userId');

  const loadLogs = useCallback(async ({ reset = false } = {}) => {
    const req = ++logReq.current;
    try {
      setLogLoading(true);
      const nextPage = reset ? 0 : logPage;
      const params = {
        skip: nextPage * LOG_LIMIT,
        limit: LOG_LIMIT,
        sortBy,
        sortOrder,
      };
      if (targetFilter) {
        params.target = targetFilter;
      }
      const res = await api.get('/admin/notifications/logs', { params });
      if (req !== logReq.current) return;
      const nextItems = res?.items || [];
      setLogTotal(res?.total ?? 0);
      if (reset) {
        setLogItems(nextItems);
        setLogPage(1);
        setLogError(false);
      } else {
        setLogItems((prev) => [...prev, ...nextItems]);
        setLogPage((prev) => prev + 1);
      }
    } catch (err) {
      if (req !== logReq.current) return;
      console.error('Failed to load notification log:', err);
      if (reset) setLogError(true);
      else toast.error('Couldn’t load more notifications. Try again.');
    } finally {
      if (req === logReq.current) setLogLoading(false);
    }
  }, [logPage, sortBy, sortOrder, targetFilter]);

  useEffect(() => {
    if (target !== 'user') return;
    if (!userSearch.trim()) {
      setUserMatches([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        setLoadingUsers(true);
        const res = await api.get('/students', {
          params: { q: userSearch.trim(), limit: 8, skip: 0, sortBy: 'name', sortOrder: 'asc' },
        });
        setUserMatches(res.students || []);
      } catch {
        setUserMatches([]);
      } finally {
        setLoadingUsers(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [userSearch, target]);

  useEffect(() => {
    loadLogs({ reset: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortBy, sortOrder, targetFilter]);

  const retryLogs = () => loadLogs({ reset: true });
  const clearLogFilters = () => {
    setTargetFilter('');
    setLogPage(0);
  };

  const onSubmit = async (values) => {
    // Broadcasting to everyone is irreversible; require an explicit second
    // confirm so accidental clicks don't spam every user.
    if (values.target === 'all') {
      const confirm = await Swal.fire({
        title: 'Send to ALL users?',
        text: 'Every registered learner will receive this notification. This cannot be undone.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: 'var(--ff-loss-fill)',
        cancelButtonColor: 'var(--ff-text-2)',
        confirmButtonText: 'Yes, send to all',
      });
      if (!confirm.isConfirmed) return;
    }

    setSending(true);
    try {
      const resolvedUserId = values.userId?.trim();

      const payload = {
        title: values.title.trim(),
        body: values.body.trim(),
      };
      if (values.target === 'user') payload.userId = resolvedUserId;
      const res = await api.post('/admin/notifications', payload);
      toast.success(res?.message || 'Notification sent');
      
      // Reload logs to show the newly sent notification
      await loadLogs({ reset: true });
      
      reset();
      setSelectedUser(null);
      setUserSearch('');
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to send notification');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
          Notifications
        </h1>
        <p className="text-[var(--ff-text-2)] text-sm mt-1">
          Broadcast a one-off notification to everyone, or target a specific
          user by ID. This writes an AppNotification document which the mobile
          app picks up on its next refresh.
        </p>
      </div>

      <Card className="border-0 bg-[var(--ff-surface)] rounded-2xl">
        <CardContent className="p-5">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[var(--ff-text-1)] mb-2">
                Target
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <label
                  className={`flex-1 cursor-pointer flex items-start gap-3 p-3 rounded-xl border ${
                    target === 'all'
                      ? 'border-[var(--ff-primary)] bg-[var(--ff-primary-soft)]'
                      : 'border-[var(--ff-border)] bg-[var(--ff-surface)]'
                  }`}
                >
                  <input type="radio" value="all" {...register('target')} className="mt-0.5" />
                  <div>
                    <div className="text-sm font-medium text-[var(--ff-text-1)] flex items-center gap-2">
                      <Users className="w-4 h-4" /> Broadcast to all users
                    </div>
                    <div className="text-xs text-[var(--ff-text-2)] mt-0.5">
                      Inserts one AppNotification per user.
                    </div>
                  </div>
                </label>
                <label
                  className={`flex-1 cursor-pointer flex items-start gap-3 p-3 rounded-xl border ${
                    target === 'user'
                      ? 'border-[var(--ff-primary)] bg-[var(--ff-primary-soft)]'
                      : 'border-[var(--ff-border)] bg-[var(--ff-surface)]'
                  }`}
                >
                  <input type="radio" value="user" {...register('target')} className="mt-0.5" />
                  <div>
                    <div className="text-sm font-medium text-[var(--ff-text-1)] flex items-center gap-2">
                      <UserIcon className="w-4 h-4" /> Single user
                    </div>
                    <div className="text-xs text-[var(--ff-text-2)] mt-0.5">
                      Requires a user's MongoDB _id.
                    </div>
                  </div>
                </label>
              </div>
            </div>

            {target === 'user' && (
              <div>
                <label className="block text-sm font-medium text-[var(--ff-text-1)] mb-1">
                  Choose user
                </label>
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by name or email"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm text-[var(--ff-text-1)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)]"
                />
                {loadingUsers && <p className="mt-1 text-xs text-[var(--ff-text-2)]">Searching...</p>}
                {!loadingUsers && userMatches.length > 0 && (
                  <div className="mt-2 rounded-lg border border-[var(--ff-border)] divide-y divide-[var(--ff-border)] max-h-48 overflow-y-auto">
                    {userMatches.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setSelectedUser(u);
                          setUserSearch(`${u.fullName || ''} (${u.email || ''})`);
                          setValue('userId', u.id, { shouldValidate: true, shouldDirty: true });
                          setUserMatches([]);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-[var(--ff-hover)] transition-colors"
                      >
                        <div className="text-sm text-[var(--ff-text-1)]">{u.fullName || 'Unknown'}</div>
                        <div className="text-xs text-[var(--ff-text-2)]">{u.email || u.id}</div>
                      </button>
                    ))}
                  </div>
                )}
                <input type="hidden" {...register('userId')} />
                <FieldError error={errors.userId} />
                <p className="mt-1 text-xs text-[var(--ff-text-2)]">
                  Select a user from search results. We send their internal user id in the API.
                </p>
                {selectedUser && userId && (
                  <p className="mt-1 text-xs text-[var(--ff-profit)]">
                    Selected: {selectedUser.fullName || selectedUser.email} ({userId})
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[var(--ff-text-1)] mb-1">
                Title
              </label>
              <input
                {...register('title')}
                placeholder="e.g. New course is live!"
                className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm text-[var(--ff-text-1)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)]"
              />
              <FieldError error={errors.title} />
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--ff-text-1)] mb-1">
                Body
              </label>
              <textarea
                {...register('body')}
                rows={4}
                placeholder="Short message body…"
                className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm text-[var(--ff-text-1)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)] resize-none"
              />
              <FieldError error={errors.body} />
            </div>

            {target === 'all' && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-[var(--ff-warning-soft)] border border-[var(--ff-border)]">
                <AlertTriangle className="w-4 h-4 text-[var(--ff-star)] mt-0.5 shrink-0" />
                <div className="text-xs text-[var(--ff-on-warning-soft)]">
                  This will insert one AppNotification per registered user. On
                  larger installs this can take a few seconds.
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] text-white text-sm font-medium transition-colors shadow-sm"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Send notification
              </button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-0 bg-[var(--ff-surface)] rounded-2xl">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-[var(--ff-text-1)]">
                Notification history
              </h3>
              <p className="text-xs text-[var(--ff-text-2)] mt-0.5">
                Complete log of all sent notifications with admin details
              </p>
            </div>
            <button
              onClick={() => loadLogs({ reset: true })}
              disabled={logLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--ff-border)] hover:bg-[var(--ff-hover)] text-sm text-[var(--ff-text-1)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${logLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {/* Filters and Sorting */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[var(--ff-text-2)]" />
              <select
                value={targetFilter}
                onChange={(e) => {
                  setTargetFilter(e.target.value);
                  setLogPage(0);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-[13px] text-[var(--ff-text-1)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)]"
              >
                <option value="">All targets</option>
                <option value="all">Broadcast</option>
                <option value="user">Single user</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--ff-text-2)]">Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setLogPage(0);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-[13px] text-[var(--ff-text-1)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)]"
              >
                <option value="createdAt">Date</option>
                <option value="adminName">Admin</option>
                <option value="pushSent">Push sent</option>
                <option value="pushFailed">Push failed</option>
                <option value="totalUsers">Total users</option>
              </select>
              <button
                onClick={() => {
                  setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                  setLogPage(0);
                }}
                aria-label={sortOrder === 'asc' ? 'Sort descending' : 'Sort ascending'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--ff-border)] hover:bg-[var(--ff-hover)] transition-colors"
              >
                {sortOrder === 'asc' ? (
                  <ChevronUp className="w-4 h-4 text-[var(--ff-text-2)]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[var(--ff-text-2)]" />
                )}
              </button>
            </div>

            <div className="ml-auto text-xs text-[var(--ff-text-2)]">
              {logTotal} total notification{logTotal !== 1 ? 's' : ''}
            </div>
          </div>

          {logError && logItems.length > 0 && <StaleNote onRetry={retryLogs} />}

          {/* Log Items */}
          {logError && logItems.length === 0 ? (
            <ErrorState what="the notification history" onRetry={retryLogs} retrying={logLoading} />
          ) : logLoading && logItems.length === 0 ? (
            <div aria-hidden="true" className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="p-4 rounded-lg border border-[var(--ff-border)] space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="h-3.5 w-1/3 animate-pulse rounded bg-[var(--ff-sunken)]" />
                    <div className="h-3 w-16 animate-pulse rounded bg-[var(--ff-sunken)]" />
                  </div>
                  <div className="h-3 w-2/3 animate-pulse rounded bg-[var(--ff-sunken)]" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--ff-sunken)]" />
                </div>
              ))}
            </div>
          ) : logItems.length === 0 && !targetFilter ? (
            <StatePanel
              art="messages"
              title="No notifications sent yet"
              text="Send the first one with the form above. It will show here with its delivery figures."
            />
          ) : logItems.length === 0 ? (
            <StatePanel
              art="results"
              title="No notification matches"
              text="Nothing in this filter. Try another one."
              secondary={{ label: 'Clear filters', onClick: clearLogFilters }}
            />
          ) : (
            <div className="space-y-3">
              {logItems.map((log) => (
                <div
                  key={log.id}
                  className="p-4 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-sunken)] space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-semibold text-[var(--ff-text-1)]">
                          {log.title}
                        </h4>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                            log.target === 'all'
                              ? 'bg-[var(--ff-primary-soft)] text-[var(--ff-link)]'
                              : 'bg-[var(--ff-primary-soft)] text-[var(--ff-link)]'
                          }`}
                        >
                          {log.target === 'all' ? (
                            <>
                              <Users className="w-3 h-3" /> Broadcast
                            </>
                          ) : (
                            <>
                              <UserIcon className="w-3 h-3" /> Single User
                            </>
                          )}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--ff-text-2)] mt-1 line-clamp-2">
                        {log.body}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-[var(--ff-text-2)]">
                        {new Date(log.createdAt).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                      <div className="text-[11px] text-[var(--ff-text-2)]">
                        {new Date(log.createdAt).toLocaleTimeString('en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-[11px] text-[var(--ff-text-2)]">
                    <div className="flex items-center gap-1">
                      <span className="font-medium text-[var(--ff-text-1)]">
                        Admin:
                      </span>
                      <span>{log.adminName}</span>
                      <span className="text-[var(--ff-text-3)]">({log.adminEmail})</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 pt-2 border-t border-[var(--ff-border)]">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-[var(--ff-text-2)]">Recipients:</span>
                      <span className="font-medium text-[var(--ff-text-1)]">
                        {log.totalUsers}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-[var(--ff-text-2)]">Push sent:</span>
                      <span className="font-medium text-[var(--ff-profit)]">
                        {log.pushSent}
                      </span>
                    </div>
                    {log.pushFailed > 0 && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-[var(--ff-text-2)]">Failed:</span>
                        <span className="font-medium text-[var(--ff-loss)]">
                          {log.pushFailed}
                        </span>
                      </div>
                    )}
                    {log.pushSkipped > 0 && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-[var(--ff-text-2)]">Skipped:</span>
                        <span className="font-medium text-[var(--ff-on-warning-soft)]">
                          {log.pushSkipped}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Load More */}
          {logItems.length < logTotal && (
            <div className="flex justify-center pt-2">
              <button
                onClick={() => loadLogs({ reset: false })}
                disabled={logLoading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--ff-border)] hover:bg-[var(--ff-hover)] text-sm text-[var(--ff-text-1)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors"
              >
                {logLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading...
                  </>
                ) : (
                  <>
                    Load more
                    <span className="text-xs text-[var(--ff-text-2)]">
                      ({logItems.length} of {logTotal})
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
