import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FileText, Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { ErrorState } from '@/components/console/StatePanel';
import { certificatesApi } from '@/api/certificatesApi';

const MAX = 60;
const EMPTY = {
  instructorName: '',
  instructorTitle: '',
  directorName: '',
  directorTitle: '',
  showInstructor: true,
  showDirector: true,
};

const errorText = (err, fallback) => {
  if (typeof err === 'string') return err;
  if (Array.isArray(err)) return err.map((e) => e?.msg).filter(Boolean).join(', ') || fallback;
  return fallback;
};

function Field({ label, hint, value, placeholder, onChange, disabled }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-wide text-[var(--ff-text-2)]">{label}</span>
      <input
        type="text"
        value={value}
        maxLength={MAX}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full h-10 px-3 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm text-[var(--ff-text-1)] placeholder:text-[var(--ff-text-3)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
      />
      {hint && <span className="mt-1 block text-xs text-[var(--ff-text-3)]">{hint}</span>}
    </label>
  );
}

function SignatureToggle({ label, checked, onChange, disabled }) {
  return (
    <label className="flex items-center gap-2 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-[var(--ff-border-control)] text-[var(--ff-link)] focus:ring-[var(--ff-focus)]"
      />
      <span className="text-sm font-semibold text-[var(--ff-text-1)]">{label}</span>
    </label>
  );
}

// What's wrong with the form, or null. Mirrors the backend rules: at least
// one signature, and every ticked signature needs a name.
const validationError = (v) => {
  if (!v.showInstructor && !v.showDirector) return 'Select at least one signature.';
  if (v.showInstructor && !v.instructorName.trim()) return 'Enter the mentor’s name or untick the mentor signature.';
  if (v.showDirector && !v.directorName.trim()) return 'Enter the director’s name or untick the director signature.';
  return null;
};

// Choose which signature blocks are printed on course certificates (course
// mentor, director, or both) and the names and titles they show. Only the
// ticked signatures are printed.
export default function CertificateSignaturesModal({ isOpen, onClose }) {
  const [values, setValues] = useState(EMPTY);
  const [effective, setEffective] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [dirty, setDirty] = useState(false);
  // A failed load hides the form: saving a blank form would replace the saved signatures.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    setLoading(true);
    setDirty(false);
    certificatesApi
      .getSignatories()
      .then((res) => {
        if (cancelled) return;
        setLoadError(false);
        // A director with no saved name was never printed, so start it unticked.
        setValues({ ...EMPTY, ...res.saved, showDirector: Boolean(res.saved?.showDirector ?? true) && Boolean(res.saved?.directorName) });
        setEffective({ ...EMPTY, ...res.effective });
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, tries]);

  const set = (key) => (value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await certificatesApi.saveSignatories(values);
      setValues({ ...EMPTY, ...res.saved, showDirector: Boolean(res.saved?.showDirector ?? true) && Boolean(res.saved?.directorName) });
      setEffective({ ...EMPTY, ...res.effective });
      setDirty(false);
      toast.success('Signatures saved. New certificates will use them.');
    } catch (err) {
      toast.error(errorText(err, 'Failed to save signatures'));
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = async () => {
    // Open the tab synchronously so the popup blocker allows it, then load
    // the PDF into it.
    const tab = window.open('', '_blank');
    setPreviewing(true);
    try {
      const blob = await certificatesApi.previewPdf();
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.href = url;
      else window.location.assign(url);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      if (tab) tab.close();
      toast.error(errorText(err, 'Failed to build the preview'));
    } finally {
      setPreviewing(false);
    }
  };

  const busy = loading || saving;
  const problem = validationError(values);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Certificate signatures" className="max-w-xl">
      <p className="text-sm text-[var(--ff-text-2)]">
        Tick the signatures to print on newly issued certificates. Certificates already issued keep
        their existing PDF until they are regenerated.
      </p>

      {loadError ? (
        <>
          <ErrorState compact what="the signatures" onRetry={() => setTries((t) => t + 1)} retrying={loading} tries={tries} />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg text-sm font-medium text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]"
            >
              Close
            </button>
          </div>
        </>
      ) : (
      <>
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="space-y-3">
          <SignatureToggle label="Course mentor" checked={values.showInstructor} onChange={set('showInstructor')} disabled={busy} />
          <Field label="Name" value={values.instructorName} placeholder="e.g. full name" onChange={set('instructorName')} disabled={busy || !values.showInstructor} />
          <Field label="Title" value={values.instructorTitle} placeholder={effective.instructorTitle || 'Lead Mentor'} onChange={set('instructorTitle')} disabled={busy || !values.showInstructor} hint="Printed as “Title, FunFin”." />
        </div>
        <div className="space-y-3">
          <SignatureToggle label="Director" checked={values.showDirector} onChange={set('showDirector')} disabled={busy} />
          <Field label="Name" value={values.directorName} placeholder="e.g. full name" onChange={set('directorName')} disabled={busy || !values.showDirector} />
          <Field label="Title" value={values.directorTitle} placeholder="CEO & Managing Director" onChange={set('directorTitle')} disabled={busy || !values.showDirector} />
        </div>
      </div>

      {dirty && problem && (
        <p className="mt-4 text-sm text-[var(--ff-on-warning-soft)]">{problem}</p>
      )}

      <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
        <button
          type="button"
          onClick={handlePreview}
          disabled={busy || previewing || dirty}
          title={dirty ? 'Save first to preview the new names' : 'Open a sample certificate'}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-[var(--ff-border)] text-sm font-medium text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
        >
          {previewing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
          Preview certificate
        </button>
        <div className="flex gap-2 sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-lg text-sm font-medium text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={busy || !dirty || Boolean(problem)}
            className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white text-sm font-medium disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save
          </button>
        </div>
      </div>
      </>
      )}
    </Modal>
  );
}
