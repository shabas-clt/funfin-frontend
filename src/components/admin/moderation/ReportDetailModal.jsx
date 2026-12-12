import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Modal } from '@/components/ui/modal';
import ActionDialog from '@/components/admin/payments/ActionDialog';
import { errorText } from '@/api/paymentsApi';
import { formatServerDateTime } from '@/lib/format';
import { ErrorState } from '@/components/console/StatePanel';
import {
  moderationApi,
  REASON_LABELS,
  TARGET_LABELS,
  STATUS_LABELS,
  SLA_HOURS,
  formatAge,
} from '@/api/moderationApi';

const ACTIONS = {
  dismiss: {
    title: 'Dismiss report',
    confirmLabel: 'Dismiss',
    danger: false,
    description: 'No violation. The content stays up. Other open reports on the same content are closed too.',
    done: 'Report dismissed',
  },
  remove_content: {
    title: 'Remove content',
    confirmLabel: 'Remove content',
    danger: true,
    description:
      'Reels are hidden (you can restore them later). Comments, memes and course reviews are deleted. For a reported user, their name is reset to "FunFin User" and their profile photo removed. Other open reports on the same content are closed too.',
    done: 'Content removed',
  },
  suspend_author: {
    title: 'Remove content and suspend author',
    confirmLabel: 'Remove and suspend',
    danger: true,
    description:
      'Removes the content and signs the author out everywhere. They cannot log in until an admin reinstates them.',
    done: 'Content removed and author suspended',
  },
};

function Party({ label, party }) {
  return (
    <div className="rounded-lg border border-[var(--ff-border)] p-3">
      <p className="text-xs font-medium text-[var(--ff-text-2)]">{label}</p>
      {party ? (
        <>
          <p className="text-sm font-medium text-[var(--ff-text-1)]">{party.fullName || '—'}</p>
          <p className="text-xs text-[var(--ff-text-2)] break-all">{party.email}</p>
          {party.isActive === false && (
            <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]">
              Inactive
            </span>
          )}
        </>
      ) : (
        <p className="text-sm text-[var(--ff-text-2)]">{label === 'Reporter' ? 'Automatic filter or deleted account' : 'Unknown'}</p>
      )}
    </div>
  );
}

function ContentPreview({ report }) {
  const c = report.content;
  if (!c || !c.exists) {
    return <p className="text-sm text-[var(--ff-text-2)]">The content no longer exists (deleted by its author or already removed).</p>;
  }
  return (
    <div className="space-y-2">
      {c.status && (
        <p className="text-xs text-[var(--ff-text-2)]">
          Current status: <span className="font-medium capitalize">{c.status}</span>
        </p>
      )}
      {c.mediaUrl && (
        <video
          src={c.mediaUrl}
          poster={c.thumbnailUrl || undefined}
          controls
          preload="metadata"
          className="w-full max-h-80 rounded-lg bg-black"
        />
      )}
      {!c.mediaUrl && c.thumbnailUrl && (
        // A reported user's profile photo.
        <img
          src={c.thumbnailUrl}
          alt="Reported profile"
          className="w-24 h-24 rounded-full object-cover bg-[var(--ff-sunken)]"
        />
      )}
      {c.text && (
        <p className="text-sm whitespace-pre-wrap text-[var(--ff-text-1)] rounded-lg bg-[var(--ff-sunken)] p-3">
          {c.text}
        </p>
      )}
    </div>
  );
}

// One report with the reported content, both parties, and the actions.
export default function ReportDetailModal({ reportId, onClose, onChanged }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [action, setAction] = useState(null);
  const [busy, setBusy] = useState(false);
  // A failed load shows an error with Try again inside the modal instead of
  // closing it. `tries` reruns the load and replays the error picture.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    setLoadError(false);
    setTries(0);
  }, [reportId]);

  useEffect(() => {
    if (!reportId) {
      setReport(null);
      return;
    }
    let live = true;
    setLoading(true);
    moderationApi
      .report(reportId)
      .then((r) => {
        if (!live) return;
        setReport(r);
        setLoadError(false);
      })
      .catch(() => {
        if (live) setLoadError(true);
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [reportId, tries]);

  const open = report && ['pending', 'reviewing'].includes(report.status);

  const startAction = (key) => {
    const cfg = ACTIONS[key];
    setAction({
      title: cfg.title,
      confirmLabel: cfg.confirmLabel,
      danger: cfg.danger,
      description: <p>{cfg.description}</p>,
      run: async (note) => {
        try {
          const updated = await moderationApi.resolve(report.id, key, note);
          setReport(updated);
          toast.success(cfg.done);
          onChanged();
        } catch (err) {
          toast.error(errorText(err, 'Action failed'));
          throw err;
        }
      },
    });
  };

  const undo = async (kind) => {
    setBusy(true);
    try {
      if (kind === 'video') await moderationApi.restoreVideo(report.targetId);
      else await moderationApi.reinstateUser(report.author.userId);
      toast.success(kind === 'video' ? 'Reel restored' : 'Author reinstated');
      setReport(await moderationApi.report(report.id));
      onChanged();
    } catch (err) {
      toast.error(errorText(err, 'Action failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal isOpen={!!reportId} onClose={onClose} title="Report" className="max-w-2xl">
        {loadError ? (
          <ErrorState
            compact
            what="this report"
            onRetry={() => setTries((t) => t + 1)}
            retrying={loading}
            tries={tries}
          />
        ) : loading || !report || report.id !== reportId ? (
          <div aria-hidden="true" className="space-y-4">
            <div className="flex gap-2">
              <div className="h-5 w-16 animate-pulse rounded-full bg-[var(--ff-sunken)]" />
              <div className="h-5 w-20 animate-pulse rounded-full bg-[var(--ff-sunken)]" />
              <div className="h-5 w-28 animate-pulse rounded bg-[var(--ff-sunken)]" />
            </div>
            <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--ff-sunken)]" />
            <div className="h-24 w-full animate-pulse rounded-lg bg-[var(--ff-sunken)]" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="h-16 animate-pulse rounded-lg bg-[var(--ff-sunken)]" />
              <div className="h-16 animate-pulse rounded-lg bg-[var(--ff-sunken)]" />
            </div>
          </div>
        ) : (
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-[var(--ff-primary-soft)] text-[var(--ff-link)] font-semibold">
                {TARGET_LABELS[report.targetType] || report.targetType}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--ff-sunken)] font-semibold">
                {REASON_LABELS[report.reason] || report.reason}
              </span>
              <span className="text-[var(--ff-text-2)]">{STATUS_LABELS[report.status] || report.status}</span>
              <span className={open && report.ageHours >= SLA_HOURS ? 'text-[var(--ff-loss)] font-semibold' : 'text-[var(--ff-text-2)]'}>
                Reported {formatAge(report.ageHours)} ago
              </span>
              {report.source === 'auto_filter' && <span className="text-[var(--ff-text-2)]">(automatic filter)</span>}
            </div>

            {report.details && (
              <p className="text-sm text-[var(--ff-text-1)]">
                <span className="text-[var(--ff-text-2)]">Reporter says: </span>
                {report.details}
              </p>
            )}

            <ContentPreview report={report} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Party label="Author" party={report.author} />
              <Party label="Reporter" party={report.reporter} />
            </div>

            <p className="text-xs text-[var(--ff-text-2)]">
              {report.reportsOnSameContent} report(s) on this content · {report.reportsOnSameAuthor} report(s) on this author
            </p>

            {!open && (
              <div className="text-xs text-[var(--ff-text-2)] rounded-lg bg-[var(--ff-sunken)] p-3">
                Resolved {formatServerDateTime(report.resolvedAt)}
                {report.resolutionNote && <>: {report.resolutionNote}</>}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--ff-border)]">
              {open ? (
                <>
                  <button
                    type="button"
                    onClick={() => startAction('dismiss')}
                    className="px-3 py-2 rounded-lg text-sm text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)]"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => startAction('remove_content')}
                    className="px-3 py-2 rounded-lg text-sm font-semibold text-white bg-[var(--ff-loss-fill)] hover:bg-[var(--ff-loss-fill)]"
                  >
                    Remove content
                  </button>
                  <button
                    type="button"
                    onClick={() => startAction('suspend_author')}
                    className="px-3 py-2 rounded-lg text-sm font-semibold text-white bg-[var(--ff-loss-fill)] hover:bg-[var(--ff-loss-fill)]"
                  >
                    Remove and suspend author
                  </button>
                </>
              ) : (
                <>
                  {report.targetType === 'video' && report.content?.status === 'hidden' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => undo('video')}
                      className="px-3 py-2 rounded-lg text-sm text-[var(--ff-on-profit-soft)] hover:bg-[var(--ff-profit-soft)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                    >
                      Restore reel
                    </button>
                  )}
                  {report.author && report.author.isActive === false && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => undo('user')}
                      className="px-3 py-2 rounded-lg text-sm text-[var(--ff-on-profit-soft)] hover:bg-[var(--ff-profit-soft)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                    >
                      Reinstate author
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </Modal>
      <ActionDialog action={action} onClose={() => setAction(null)} />
    </>
  );
}
