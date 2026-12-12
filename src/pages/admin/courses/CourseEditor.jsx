import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { ArrowLeft, Loader2, Save, Send, Archive } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import ImageUploader from '@/components/shared/ImageUploader';
import VideoUploader from '@/components/shared/VideoUploader';
import FieldError from '@/components/shared/FieldError';
import SyllabusEditor from './SyllabusEditor';
import { courseCreateSchema, courseUpdateSchema } from '@/lib/validation/schemas';
import { applyServerErrors } from '@/lib/validation/serverErrors';
import { formatInr, formatUsd } from '@/lib/format';
import { deleteObject } from '@/api/media';
import { panelBasePath } from '@/lib/panel';
import PageIcon from '@/components/console/PageIcon';
import { ErrorState } from '@/components/console/StatePanel';

const LEVELS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

const CREATE_DEFAULTS = {
  title: '',
  description: '',
  priceUsd: 0,
  priceInr: 0,
  photo: '',
  videoUrl: '',
  level: 'beginner',
  language: '',
  tags: [],
};

// Live funcoin/INR preview from the canonical USD price. Admins enter
// price in USD; this estimates the on-purchase funcoin count and the
// INR display value so the editor surfaces every currency the buyer
// might see. `rate` is INR-per-coin from /funcoin/price.
function FuncoinPreview({ priceUsd, priceInr, rate }) {
  if (!rate || !priceInr || priceInr <= 0) return null;
  const estimate = Math.round(priceInr / rate);
  return (
    <p className="mt-1 text-xs text-[var(--ff-link)]">
      {priceUsd > 0 ? `${formatUsd(priceUsd)} ≈ ` : ''}
      {formatInr(priceInr)} ≈ {estimate.toLocaleString('en-IN')} FunCoins at today&apos;s rate ({formatInr(rate)} / coin)
    </p>
  );
}

// Pick the main courses this course is an add-on for. Owning an add-on
// extends the student's certificate for each selected course from 3 to 5
// years. Add-ons can't stack, so other add-ons aren't offered, and a course
// that already has add-ons can't become one.
function AddOnForPicker({ courseId, courses, value, onChange }) {
  const hasAddOns = Boolean(courseId) && courses.some((c) => (c.addOnFor || []).includes(courseId));
  const options = courses.filter((c) => c.id !== courseId && !(c.addOnFor || []).length);
  const toggle = (id) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  if (hasAddOns) {
    return (
      <p className="text-sm text-[var(--ff-text-2)]">
        Other courses are add-ons for this one, so it can’t be an add-on itself.
      </p>
    );
  }
  if (!options.length) {
    return <p className="text-sm text-[var(--ff-text-2)]">No other courses to choose from yet.</p>;
  }
  return (
    <div className="max-h-56 overflow-y-auto rounded-lg border border-[var(--ff-border)] divide-y divide-[var(--ff-border)]">
      {options.map((c) => (
        <label key={c.id} className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-[var(--ff-hover)]">
          <input
            type="checkbox"
            checked={value.includes(c.id)}
            onChange={() => toggle(c.id)}
            className="h-4 w-4 rounded border-[var(--ff-border-control)] text-[var(--ff-link)] focus:ring-[var(--ff-focus)]"
          />
          <span className="text-sm text-[var(--ff-text-1)] truncate">{c.title}</span>
          {c.state === 'draft' && <span className="ml-auto text-[11px] text-[var(--ff-on-warning-soft)]">draft</span>}
        </label>
      ))}
    </div>
  );
}

export default function CourseEditor() {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = panelBasePath(location.pathname);
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [initialLoading, setInitialLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState(false);
  const [loadTick, setLoadTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [rate, setRate] = useState(null);
  const [course, setCourse] = useState(null);
  const [tagsDraft, setTagsDraft] = useState('');
  const [addOnFor, setAddOnFor] = useState([]);
  const [allCourses, setAllCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState(false);
  const [coursesTick, setCoursesTick] = useState(0);

  const form = useForm({
    resolver: yupResolver(isEdit ? courseUpdateSchema : courseCreateSchema),
    mode: 'onChange',
    defaultValues: CREATE_DEFAULTS,
  });
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = form;

  const photo = watch('photo');
  const videoUrl = watch('videoUrl');
  const priceInr = watch('priceInr');
  const priceUsd = watch('priceUsd');

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/funcoin/price');
        setRate(res.pricePerCoin || null);
      } catch {
        // Non-fatal; the preview simply won't render.
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      setCoursesLoading(true);
      setCoursesError(false);
      try {
        const res = await api.get('/courses', { params: { limit: 200 } });
        setAllCourses(res.courses || []);
      } catch {
        // Not fatal for the form: the add-on picker says it couldn't load, with Try again.
        setCoursesError(true);
      } finally {
        setCoursesLoading(false);
      }
    })();
  }, [coursesTick]);

  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      try {
        setInitialLoading(true);
        setLoadError(false);
        const res = await api.get(`/courses/${id}`);
        const data = res.course || res;
        setCourse(data);
        reset({
          title: data.title || '',
          description: data.description || '',
          priceUsd: data.priceUsd || 0,
          priceInr: data.priceInr || 0,
          photo: data.photo || '',
          videoUrl: data.videoUrl || '',
          level: data.level || 'beginner',
          language: data.language || '',
          tags: data.tags || [],
        });
        setTagsDraft((data.tags || []).join(', '));
        setAddOnFor(data.addOnFor || []);
      } catch {
        // Stay on the page and say so, with Try again, instead of leaving for the list.
        setLoadError(true);
      } finally {
        setInitialLoading(false);
      }
    })();
  }, [id, isEdit, reset, loadTick]);

  const onSubmit = async (values) => {
    // Transform the comma-separated tag input into the array the backend
    // expects. We keep the text field easy to type into and normalize on
    // submit.
    const tags = tagsDraft
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const payload = { ...values, tags, addOnFor };

    setSaving(true);
    try {
      if (isEdit) {
        // Only send fields that actually changed so optional backend
        // fields don't get clobbered with no-ops.
        const diff = {};
        const keys = ['title', 'description', 'priceUsd', 'priceInr', 'photo', 'videoUrl', 'level', 'language'];
        const norm = (v) => (v === '' || v === undefined ? null : v);
        for (const k of keys) {
          if (norm(course?.[k]) !== norm(payload[k])) {
            // Pass through the user's value (including ""). The backend's
            // PATCH handlers treat `None` as "no change", so to actually
            // clear a field the caller must send the empty string. Only
            // `photo`/`videoUrl` support clearing today; for title and
            // description we also send empty on purpose to surface the
            // 422 from the backend validator if the admin tried that.
            diff[k] = payload[k] ?? '';
          }
        }
        const originalTags = (course?.tags || []).join(',');
        if (originalTags !== tags.join(',')) diff.tags = tags;
        const sortedIds = (ids) => [...ids].sort().join(',');
        if (sortedIds(course?.addOnFor || []) !== sortedIds(addOnFor)) diff.addOnFor = addOnFor;
        if (Object.keys(diff).length === 0) {
          toast.info('No changes to save');
          setSaving(false);
          return;
        }
        const res = await api.patch(`/courses/${id}`, diff);
        setCourse(res.course || res);
        toast.success('Course updated');
      } else {
        const res = await api.post('/courses', payload);
        const created = res.course || res;
        toast.success('Draft course created');
        // Drop the admin straight into the edit view so they can add
        // modules and videos without an extra click.
        navigate(`${basePath}/courses/${created.id}/edit`, { replace: true });
      }
    } catch (err) {
      const fallback = applyServerErrors(form, err, 'Failed to save course');
      if (fallback) toast.error(fallback);
    } finally {
      setSaving(false);
    }
  };

  const handlePublishToggle = async () => {
    if (!course) return;
    const state = course.state || (course.isPublished ? 'published' : 'draft');
    const isPublished = state === 'published';
    const target = isPublished ? 'unpublish' : 'publish';
    const confirm = await Swal.fire({
      title: `${isPublished ? 'Unpublish' : 'Publish'} this course?`,
      text: isPublished
        ? 'Students will no longer see this course.'
        : 'Students will be able to see and purchase this course.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: isPublished ? 'Unpublish' : 'Publish',
      confirmButtonColor: 'var(--ff-primary)',
    });
    if (!confirm.isConfirmed) return;
    setPublishing(true);
    try {
      const res = await api.post(`/courses/${id}/${target}`);
      setCourse(res.course || res);
      toast.success(isPublished ? 'Moved to draft' : 'Published');
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to change state');
    } finally {
      setPublishing(false);
    }
  };

  // Loading and couldn't load: the header stays, the form's place shows its shape or the error.
  if (initialLoading || (loadError && !course)) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(`${basePath}/courses`)}
            className="w-9 h-9 rounded-lg bg-[var(--ff-surface)] border border-[var(--ff-border)] flex items-center justify-center"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
            Edit course
          </h1>
        </div>
        {initialLoading ? (
          <div className="space-y-5" aria-busy="true" aria-label="Loading course">
            {[4, 2, 3].map((rows, i) => (
              <div key={i} className="ff-card space-y-4 rounded-2xl p-4 sm:p-6">
                <div className="h-4 w-24 animate-pulse rounded bg-[var(--ff-sunken)]" />
                {Array.from({ length: rows }, (_, j) => (
                  <div key={j} className="h-9 w-full animate-pulse rounded bg-[var(--ff-sunken)]" />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <ErrorState card what="the course" onRetry={() => setLoadTick((t) => t + 1)} retrying={initialLoading} tries={loadTick} />
        )}
      </div>
    );
  }

  const state = course?.state || (course?.isPublished ? 'published' : 'draft');
  const isPublished = state === 'published';

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(`${basePath}/courses`)}
            className="w-9 h-9 rounded-lg bg-[var(--ff-surface)] border border-[var(--ff-border)] flex items-center justify-center"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
              {isEdit ? 'Edit course' : 'New course'}
            </h1>
            {isEdit ? (
              <p className="text-xs text-[var(--ff-text-2)]">
                State:{' '}
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  isPublished
                    ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]'
                    : 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]'
                }`}>
                  {state}
                </span>
              </p>
            ) : (
              <p className="text-xs text-[var(--ff-text-2)]">New courses start in draft. Publish when ready.</p>
            )}
          </div>
        </div>
        {isEdit ? (
          <Button
            type="button"
            onClick={handlePublishToggle}
            disabled={publishing}
            className={isPublished ? 'bg-[var(--ff-reward)] hover:bg-[var(--ff-reward)] text-white' : 'bg-[var(--ff-profit)] hover:bg-[var(--ff-profit)] text-white'}
          >
            {isPublished ? <><Archive className="w-4 h-4 mr-1" /> Unpublish</> : <><Send className="w-4 h-4 mr-1" /> Publish</>}
          </Button>
        ) : null}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Card className="border-0 bg-[var(--ff-surface)] rounded-2xl">
          <CardContent className="p-4 sm:p-6 space-y-4">
            <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)]">Basics</h2>
            <div>
              <label className="text-sm font-medium text-[var(--ff-text-1)]">Title</label>
              <Input {...register('title')} className="mt-1" />
              <FieldError error={errors.title} />
            </div>
            <div>
              <label className="text-sm font-medium text-[var(--ff-text-1)]">Description</label>
              <textarea
                {...register('description')}
                rows="4"
                className="mt-1 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
              />
              <FieldError error={errors.description} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium text-[var(--ff-text-1)]">Level</label>
                <select
                  {...register('level')}
                  className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                >
                  {LEVELS.map((l) => (
                    <option key={l.value} value={l.value}>{l.label}</option>
                  ))}
                </select>
                <FieldError error={errors.level} />
              </div>
              <div>
                <label className="text-sm font-medium text-[var(--ff-text-1)]">Language</label>
                <Input {...register('language')} className="mt-1" placeholder="English, Hindi..." />
                <FieldError error={errors.language} />
              </div>
              <div>
                <label className="text-sm font-medium text-[var(--ff-text-1)]">Tags</label>
                <Input
                  value={tagsDraft}
                  onChange={(e) => setTagsDraft(e.target.value)}
                  placeholder="trading, intraday, nifty"
                  className="mt-1"
                />
                <p className="mt-1 text-xs text-[var(--ff-text-3)]">Comma-separated. Up to 20 tags, 30 chars each.</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 bg-[var(--ff-surface)] rounded-2xl">
          <CardContent className="p-4 sm:p-6 space-y-4">
            <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)]">Pricing</h2>
            <div className="grid gap-4 sm:grid-cols-2 max-w-2xl">
              <div>
                <label className="text-sm font-medium text-[var(--ff-text-1)]">Price (USD) — canonical</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  {...register('priceUsd', { valueAsNumber: true })}
                  className="mt-1"
                />
                <FieldError error={errors.priceUsd} />
              </div>
              <div>
                <label className="text-sm font-medium text-[var(--ff-text-1)]">Price (INR) — derived</label>
                <Input
                  type="number"
                  step="1"
                  min="0"
                  {...register('priceInr', { valueAsNumber: true })}
                  className="mt-1"
                />
                <FieldError error={errors.priceInr} />
                <p className="mt-1 text-xs text-[var(--ff-text-3)]">Optional — backend derives from USD if blank.</p>
              </div>
            </div>
            <FuncoinPreview priceUsd={Number(priceUsd) || 0} priceInr={Number(priceInr) || 0} rate={rate} />
          </CardContent>
        </Card>

        <Card className="border-0 bg-[var(--ff-surface)] rounded-2xl">
          <CardContent className="p-4 sm:p-6 space-y-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)]">Add-on for</h2>
              <p className="mt-1 text-xs text-[var(--ff-text-2)]">
                Certificates are valid for 3 years. Students who own this course get the certificate of each
                selected course extended to 5 years. Leave empty for a regular course.
              </p>
            </div>
            {coursesLoading && !allCourses.length ? (
              <div className="space-y-2" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-9 animate-pulse rounded bg-[var(--ff-sunken)]" />)}</div>
            ) : coursesError && !allCourses.length ? (
              <ErrorState compact what="the other courses" onRetry={() => setCoursesTick((t) => t + 1)} retrying={coursesLoading} />
            ) : (
              <AddOnForPicker courseId={id} courses={allCourses} value={addOnFor} onChange={setAddOnFor} />
            )}
          </CardContent>
        </Card>

        <Card className="border-0 bg-[var(--ff-surface)] rounded-2xl">
          <CardContent className="p-4 sm:p-6 space-y-4">
            <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)]">Media</h2>
            <p className="text-xs text-[var(--ff-text-2)]">Upload a cover image, a trailer video, or both. At least one is required. Make the cover 16:9, 1280 × 720 or larger: the app and the course cards show it at that shape, so other shapes get cropped.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ImageUploader
                label="Cover image"
                value={photo}
                onChange={(url) => setValue('photo', url, { shouldDirty: true })}
              />
              <VideoUploader
                label="Trailer video (optional)"
                value={videoUrl}
                onChange={({ url }) => setValue('videoUrl', url, { shouldDirty: true })}
              />
            </div>
            <FieldError error={errors[''] || errors._form} />
          </CardContent>
        </Card>

        <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              // If the admin bails on a new course with assets already in
              // R2, try to clean them up so we don't orphan.
              if (!isEdit) {
                if (photo) deleteObject(photo);
                if (videoUrl) deleteObject(videoUrl);
              }
              navigate(`${basePath}/courses`);
            }}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving} className="bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white">
            {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-1" /> Saving…</> : <><Save className="w-4 h-4 mr-1" /> {isEdit ? 'Save changes' : 'Save draft'}</>}
          </Button>
        </div>
      </form>

      {isEdit ? (
        <Card className="border-0 bg-[var(--ff-surface)] rounded-2xl">
          <CardContent className="p-4 sm:p-6 space-y-4">
            <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)]">Modules &amp; Videos</h2>
            <SyllabusEditor courseId={id} />
          </CardContent>
        </Card>
      ) : (
        <p className="text-xs text-[var(--ff-text-3)] text-center">Save the course as a draft first to start adding modules and videos.</p>
      )}
    </div>
  );
}
