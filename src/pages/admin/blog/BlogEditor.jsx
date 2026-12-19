import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import { Archive, ArrowLeft, Eye, Loader2, PenLine, Save, Send } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import FieldError from '@/components/shared/FieldError';
import ImageUploader from '@/components/shared/ImageUploader';
import RichTextEditor from '@/components/admin/blog/RichTextEditor';
import '@/components/admin/blog/blog-prose.css';
import PageIcon from '@/components/console/PageIcon';
import { ErrorState } from '@/components/console/StatePanel';
import { blogApi, BLOG_CATEGORIES } from '@/api/blogApi';
import { deleteObject } from '@/api/media';
import { useAuth } from '@/context/AuthContext';
import { blogPostCreateSchema, blogPostUpdateSchema } from '@/lib/validation/schemas';
import { applyServerErrors, serverErrorMessage } from '@/lib/validation/serverErrors';
import { formatShortDate } from '@/lib/format';
import { panelBasePath } from '@/lib/panel';

/**
 * New post and Edit post, for the website blog. Shared by the super admin (/admin/blog) and
 * marketing (/marketing/blog) panels.
 *
 * - The body is rich text (Quill, HTML). Images in it are uploaded, never inlined.
 * - New posts are saved as drafts; Publish and Unpublish are their own buttons (and endpoints).
 *   Publish saves any edits first, so what goes live is what is on screen.
 * - The slug follows the title on the new-post page until you type your own, and is sent only
 *   if you did (otherwise the server makes one from the title and keeps it unique). On the edit
 *   page it never follows the title: changing a live post's address breaks links to it.
 * - Read time blank means "work it out from the text". Author blank means the creator's name.
 */

const EMPTY_SEO = { metaTitle: '', metaDescription: '', ogImage: '', noindex: false, focusKeyword: '' };

const EMPTY = {
  title: '',
  slug: '',
  excerpt: '',
  category: '',
  coverImage: '',
  body: '',
  tags: '',
  seo: EMPTY_SEO,
  readMinutes: '',
  authorName: '',
};

// Same rule as the backend: ASCII-fold, lowercase, anything else becomes a dash, at most 100.
const slugify = (text) =>
  String(text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/g, '');

const seoOf = (post) => ({ ...EMPTY_SEO, ...(post?.seo || {}) });

const formFromPost = (post) => ({
  title: post.title || '',
  slug: post.slug || '',
  excerpt: post.excerpt || '',
  category: post.category || '',
  coverImage: post.coverImage || '',
  body: post.body || '',
  tags: (post.tags || []).join(', '),
  seo: seoOf(post),
  // An automatic read time shows as blank (with the figure as a hint); only a manual one fills the field.
  readMinutes: post.readMinutesAuto ? '' : post.readMinutes ?? '',
  authorName: post.authorName || '',
});

// The read time the author set by hand, or null when the server works it out.
const manualMinutes = (post) => (post?.readMinutesAuto ? null : post?.readMinutes ?? null);

const sameSeo = (a, b) => Object.keys(EMPTY_SEO).every((k) => (a?.[k] ?? EMPTY_SEO[k]) === (b?.[k] ?? EMPTY_SEO[k]));

// Fields the server can name in a 422, as form paths.
const FORM_FIELDS = new Set([
  'title', 'slug', 'excerpt', 'category', 'coverImage', 'body', 'tags', 'readMinutes', 'authorName',
  'seo', 'seo.metaTitle', 'seo.metaDescription', 'seo.ogImage', 'seo.noindex', 'seo.focusKeyword',
]);

/**
 * Server errors onto the form. FastAPI's 422 list is mapped by its full location (so a `seo`
 * field lands on its own input, and the post's own `body` field is not mistaken for the request
 * body); a taken slug (409) lands on the slug; anything else comes back as a message to toast.
 */
function applyBlogServerErrors(form, err, fallback) {
  if (Array.isArray(err)) {
    let placed = 0;
    for (const e of err) {
      const loc = Array.isArray(e?.loc) ? e.loc : [];
      const path = (loc[0] === 'body' ? loc.slice(1) : loc).filter((p) => typeof p === 'string').join('.');
      if (e?.msg && FORM_FIELDS.has(path)) {
        form.setError(path, { type: 'server', message: String(e.msg).replace(/^Value error, /, '') });
        placed += 1;
      }
    }
    return placed ? null : serverErrorMessage(err, fallback);
  }
  if (typeof err === 'string' && /slug/i.test(err)) {
    form.setError('slug', { type: 'server', message: err }, { shouldFocus: true });
    return null;
  }
  if (typeof err === 'string' && /images must be uploaded/i.test(err)) {
    form.setError('body', { type: 'server', message: err });
    return null;
  }
  return applyServerErrors(form, err, fallback);
}

function Counter({ value = '', max }) {
  const n = value.length;
  return (
    <span className={`text-[11px] tabular-nums ${n > max ? 'font-semibold text-[var(--ff-loss)]' : 'text-[var(--ff-text-3)]'}`}>
      {n}/{max}
    </span>
  );
}

function Label({ htmlFor, children, aside }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <label htmlFor={htmlFor} className="text-sm font-medium text-[var(--ff-text-1)]">{children}</label>
      {aside}
    </div>
  );
}

const Hint = ({ children }) => <p className="mt-1 text-xs text-[var(--ff-text-3)]">{children}</p>;

function StatusBadge({ status }) {
  const published = status === 'published';
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
      published
        ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]'
        : 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]'
    }`}>
      {published ? 'Published' : 'Draft'}
    </span>
  );
}

const cardClass = 'border-0 bg-[var(--ff-surface)] rounded-2xl';
const textareaClass = 'mt-1 w-full rounded-md border border-[var(--ff-border-control)] bg-[var(--ff-surface)] px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--ff-focus)]';

function Header({ onBack, title, children, actions }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)]"
          aria-label="Back to posts"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />{title}</h1>
          {children}
        </div>
      </div>
      {actions}
    </div>
  );
}

function PostEditor({ id }) {
  const navigate = useNavigate();
  const basePath = panelBasePath(useLocation().pathname);
  const { admin } = useAuth();
  const isEdit = Boolean(id);

  const [post, setPost] = useState(null);
  const [initialLoading, setInitialLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState(false);
  const [loadTick, setLoadTick] = useState(0);
  // What is being sent: 'save', 'publish' or 'unpublish'.
  const [busy, setBusy] = useState(null);
  const [tab, setTab] = useState('write');
  // New post only: the slug follows the title until the author types their own.
  const [slugTouched, setSlugTouched] = useState(false);

  const form = useForm({
    resolver: yupResolver(isEdit ? blogPostUpdateSchema : blogPostCreateSchema),
    mode: 'onTouched',
    defaultValues: EMPTY,
  });
  const { register, control, handleSubmit, watch, setValue, reset, formState: { errors } } = form;

  const title = watch('title');
  const slug = watch('slug');
  const excerpt = watch('excerpt');
  const coverImage = watch('coverImage');
  const body = watch('body');
  const seo = watch('seo');
  const readMinutes = watch('readMinutes');

  useEffect(() => {
    if (isEdit || slugTouched) return;
    setValue('slug', slugify(title), { shouldValidate: Boolean(errors.slug) });
  }, [title, isEdit, slugTouched, setValue, errors.slug]);

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    (async () => {
      setInitialLoading(true);
      setLoadError(false);
      try {
        const res = await blogApi.get(id);
        if (!alive) return;
        setPost(res);
        reset(formFromPost(res));
      } catch {
        // Stay on the page and say so, with Try again, instead of leaving for the list.
        if (alive) setLoadError(true);
      } finally {
        if (alive) setInitialLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [id, isEdit, reset, loadTick]);

  const back = () => navigate(`${basePath}/blog`);

  // Create body: everything, minus what should be left to the server.
  const createPayload = (v) => {
    const out = {
      title: v.title,
      excerpt: v.excerpt,
      category: v.category,
      body: v.body,
      tags: v.tags || [],
      seo: v.seo,
      readMinutes: v.readMinutes ?? null,
    };
    if (v.coverImage) out.coverImage = v.coverImage;
    if (v.authorName) out.authorName = v.authorName;
    if (slugTouched && v.slug) out.slug = v.slug;
    return out;
  };

  // Edit body: only what changed, so a field nobody touched is never overwritten.
  const updatePayload = (v) => {
    const out = {};
    for (const k of ['title', 'excerpt', 'category', 'body']) {
      if (v[k] !== undefined && v[k] !== post[k]) out[k] = v[k];
    }
    if (v.slug && v.slug !== post.slug) out.slug = v.slug;
    if ((v.coverImage || null) !== (post.coverImage || null)) out.coverImage = v.coverImage || null;
    const tags = v.tags || [];
    if (tags.join(',') !== (post.tags || []).join(',')) out.tags = tags;
    if (!sameSeo(v.seo, post.seo)) out.seo = v.seo;
    // Sent only when changed; null (a cleared field) means work it out from the text again.
    const minutes = v.readMinutes ?? null;
    if (minutes !== manualMinutes(post)) out.readMinutes = minutes;
    // Cleared author: null, so the server goes back to the creator's name.
    const author = v.authorName ?? null;
    if (author !== (post.authorName ?? null)) out.authorName = author;
    return out;
  };

  const afterSave = (saved) => {
    setPost(saved);
    reset(formFromPost(saved));
  };

  // Saves the form. Returns the saved post, or null when nothing was sent or it failed.
  const save = async (values, { quiet = false } = {}) => {
    try {
      if (!isEdit) {
        const created = await blogApi.create(createPayload(values));
        if (!quiet) toast.success('Draft saved');
        return created;
      }
      const diff = updatePayload(values);
      if (!Object.keys(diff).length) {
        if (!quiet) toast.info('No changes to save');
        return post;
      }
      const saved = await blogApi.update(id, diff);
      afterSave(saved);
      if (!quiet) toast.success('Changes saved');
      return saved;
    } catch (err) {
      const message = applyBlogServerErrors(form, err, 'Couldn’t save the post');
      toast.error(message || 'Couldn’t save the post. Check the highlighted fields.');
      return null;
    }
  };

  const onInvalid = () => toast.error('Check the highlighted fields.');

  const onSave = handleSubmit(async (values) => {
    setBusy('save');
    const saved = await save(values);
    setBusy(null);
    // A new post opens in its edit page, so the next save updates it.
    if (saved && !isEdit) navigate(`${basePath}/blog/${saved.id}/edit`, { replace: true });
  }, onInvalid);

  const onPublish = handleSubmit(async (values) => {
    const confirm = await Swal.fire({
      title: 'Publish this post?',
      text: isEdit
        ? 'Your edits are saved first, then the post goes live on the FunFin website.'
        : 'The post is saved, then goes live on the FunFin website.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Publish',
      confirmButtonColor: 'var(--ff-primary)',
      cancelButtonColor: 'var(--ff-text-2)',
    });
    if (!confirm.isConfirmed) return;
    setBusy('publish');
    try {
      const saved = await save(values, { quiet: true });
      if (!saved) return;
      try {
        const published = await blogApi.publish(saved.id);
        toast.success('Published on the website');
        if (isEdit) afterSave(published);
        else navigate(`${basePath}/blog/${saved.id}/edit`, { replace: true });
      } catch (err) {
        toast.error(serverErrorMessage(err, isEdit ? 'Couldn’t publish the post' : 'Saved as a draft, but couldn’t publish it'));
        if (!isEdit) navigate(`${basePath}/blog/${saved.id}/edit`, { replace: true });
      }
    } finally {
      setBusy(null);
    }
  }, onInvalid);

  const onUnpublish = async () => {
    const confirm = await Swal.fire({
      title: 'Unpublish this post?',
      text: 'It comes off the website and goes back to drafts. Unsaved edits stay on this page.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Unpublish',
      confirmButtonColor: 'var(--ff-primary)',
      cancelButtonColor: 'var(--ff-text-2)',
    });
    if (!confirm.isConfirmed) return;
    setBusy('unpublish');
    try {
      const res = await blogApi.unpublish(id);
      // Only the status changed: keep whatever is being edited on screen.
      setPost(res);
      toast.success('Moved to drafts');
    } catch (err) {
      toast.error(serverErrorMessage(err, 'Couldn’t unpublish the post'));
    } finally {
      setBusy(null);
    }
  };

  const cancel = () => {
    // Leaving a new post: drop the cover already uploaded for it, so it isn't left behind. The
    // share image is never deleted: it can be a pasted address of a file something else uses.
    if (!isEdit && coverImage) deleteObject(coverImage);
    back();
  };

  // Loading and couldn't load: the header stays, the form's place shows its shape or the error.
  if (initialLoading || (loadError && !post)) {
    return (
      <div className="space-y-3">
        <Header onBack={back} title="Edit post" />
        {initialLoading ? (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]" aria-busy="true" aria-label="Loading post">
            {[5, 4].map((rows, i) => (
              <div key={i} className="ff-card space-y-4 rounded-2xl p-4 sm:p-6">
                <div className="h-4 w-24 animate-pulse rounded bg-[var(--ff-sunken)]" />
                {Array.from({ length: rows }, (_, j) => (
                  <div key={j} className="h-9 w-full animate-pulse rounded bg-[var(--ff-sunken)]" />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <ErrorState card what="the post" onRetry={() => setLoadTick((t) => t + 1)} retrying={initialLoading} tries={loadTick} />
        )}
      </div>
    );
  }

  const status = post?.status || 'draft';
  const published = status === 'published';
  const sending = Boolean(busy);
  const slugChanged = isEdit && published && slug && slug !== post.slug;

  const actions = (
    <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={onSave} disabled={sending} variant="outline">
        {busy === 'save' ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
        {isEdit ? 'Save changes' : 'Save draft'}
      </Button>
      {published ? (
        <Button type="button" onClick={onUnpublish} disabled={sending} className="bg-[var(--ff-reward)] text-[var(--ff-reward-ink)] hover:bg-[var(--ff-reward)]">
          {busy === 'unpublish' ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Archive className="mr-1 h-4 w-4" />}
          Unpublish
        </Button>
      ) : (
        <Button type="button" onClick={onPublish} disabled={sending} className="bg-[var(--ff-primary)] text-white hover:bg-[var(--ff-primary-pressed)]">
          {busy === 'publish' ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}
          {isEdit ? 'Publish' : 'Save and publish'}
        </Button>
      )}
    </div>
  );

  return (
    <div className="space-y-3">
      <Header onBack={back} title={isEdit ? 'Edit post' : 'New post'} actions={actions}>
        {isEdit ? (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ff-text-2)]">
            <StatusBadge status={status} />
            {post.publishedAt && <span>First published {formatShortDate(post.publishedAt)}</span>}
            <span>Updated {formatShortDate(post.updatedAt)}</span>
            {post.readMinutes ? <span>{post.readMinutes} min read</span> : null}
            {published && <span>Saved changes go live at once.</span>}
          </p>
        ) : (
          <p className="text-xs text-[var(--ff-text-2)]">New posts are saved as drafts. Readers see a post only once it is published.</p>
        )}
      </Header>

      <form onSubmit={onSave} noValidate className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Main column: what readers read. */}
        <div className="min-w-0 space-y-4">
          <Card className={cardClass}>
            <CardContent className="space-y-4 p-4 sm:p-6">
              <div>
                <Label htmlFor="blog-title" aside={<Counter value={title} max={160} />}>Title</Label>
                <Input id="blog-title" {...register('title')} className="mt-1 text-base" placeholder="What is a stop-loss, and where should it go?" />
                <FieldError error={errors.title} />
              </div>
              <div>
                <Label htmlFor="blog-slug">Address (slug)</Label>
                <div className="mt-1 flex items-center rounded-md border border-[var(--ff-border-control)] bg-[var(--ff-surface)] shadow-sm focus-within:ring-1 focus-within:ring-[var(--ff-focus)]">
                  <span className="select-none pl-3 font-mono text-xs text-[var(--ff-text-3)]">/blog/</span>
                  <input
                    id="blog-slug"
                    {...register('slug', {
                      onChange: (e) => {
                        // Typing your own slug stops it following the title; clearing it resumes.
                        if (!isEdit) setSlugTouched(e.target.value.trim() !== '');
                      },
                    })}
                    placeholder={isEdit ? '' : 'made-from-the-title'}
                    spellCheck={false}
                    className="h-9 min-w-0 flex-1 bg-transparent pl-0.5 pr-3 font-mono text-sm outline-none"
                  />
                </div>
                <FieldError error={errors.slug} />
                {slugChanged ? (
                  <p className="mt-1 text-xs text-[var(--ff-on-warning-soft)]">This post is live: a new address breaks links already shared to /blog/{post.slug}.</p>
                ) : (
                  <Hint>
                    {isEdit
                      ? 'Lowercase letters, numbers and dashes.'
                      : slugTouched
                        ? 'Your own address. Clear it to make one from the title again.'
                        : 'Made from the title. If it is taken, the server adds -2, -3 and so on.'}
                  </Hint>
                )}
              </div>
              <div>
                <Label htmlFor="blog-excerpt" aside={<Counter value={excerpt} max={300} />}>Excerpt</Label>
                <textarea id="blog-excerpt" {...register('excerpt')} rows={3} className={textareaClass} placeholder="One or two sentences shown on the blog list and in link previews." />
                <FieldError error={errors.excerpt} />
              </div>
            </CardContent>
          </Card>

          <Card className={cardClass}>
            <CardContent className="space-y-3 p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)]">Post</h2>
                <div className="flex items-center gap-0.5 rounded-lg bg-[var(--ff-sunken)] p-0.5" role="group" aria-label="View">
                  {[{ key: 'write', label: 'Write', icon: PenLine }, { key: 'preview', label: 'Preview', icon: Eye }].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setTab(t.key)}
                      aria-pressed={tab === t.key}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium transition-colors ${
                        tab === t.key ? 'bg-[var(--ff-surface)] text-[var(--ff-text-1)] shadow-sm' : 'text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)]'
                      }`}
                    >
                      <t.icon className="h-3.5 w-3.5" />
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              {/* The editor stays mounted while previewing, so its undo history and cursor survive. */}
              <div className={tab === 'write' ? '' : 'hidden'}>
                <Controller
                  name="body"
                  control={control}
                  render={({ field }) => (
                    <RichTextEditor
                      id="blog-body"
                      value={field.value}
                      onChange={(html) => field.onChange(html)}
                      onBlur={() => field.onBlur()}
                      invalid={Boolean(errors.body)}
                      placeholder="Write the post. Use Heading 2 for each section, and paste or drop images to upload them."
                    />
                  )}
                />
              </div>
              {tab === 'preview' && (
                <article className="rounded-xl border border-[var(--ff-border)] px-5 py-5 sm:px-8">
                  {coverImage && <img src={coverImage} alt="" className="mb-5 aspect-[16/9] w-full rounded-xl object-cover" />}
                  <h1 className="ff-h1-plain text-[28px] font-semibold leading-tight tracking-tight text-[var(--ff-text-1)]">{title || 'Untitled post'}</h1>
                  {excerpt && <p className="mt-2 text-[15px] text-[var(--ff-text-2)]">{excerpt}</p>}
                  <hr className="my-5 border-[var(--ff-border)]" />
                  {/* The author's own HTML from the editor; the server sanitizes it on save. */}
                  {body && body !== '<p></p>' ? (
                    <div className="ff-prose" dangerouslySetInnerHTML={{ __html: body }} />
                  ) : (
                    <p className="text-[14px] text-[var(--ff-text-3)]">Nothing to preview yet.</p>
                  )}
                </article>
              )}
              <FieldError error={errors.body} />
            </CardContent>
          </Card>
        </div>

        {/* Side column: how the post is filed and found. */}
        <div className="min-w-0 space-y-4">
          <Card className={cardClass}>
            <CardContent className="space-y-4 p-4 sm:p-6">
              <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)]">Details</h2>
              <div>
                <Label htmlFor="blog-category">Category</Label>
                <select id="blog-category" {...register('category')} className="mt-1 h-9 w-full rounded-md border border-[var(--ff-border-control)] bg-[var(--ff-surface)] px-3 text-sm">
                  <option value="" disabled>Choose a category</option>
                  {BLOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <FieldError error={errors.category} />
              </div>
              <div>
                <Label htmlFor="blog-tags">Tags</Label>
                <Input id="blog-tags" {...register('tags')} className="mt-1" placeholder="stop-loss, risk, beginners" />
                <FieldError error={Array.isArray(errors.tags) ? errors.tags.find(Boolean) : errors.tags} />
                <Hint>Comma-separated. Up to 10 tags, 30 characters each.</Hint>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="blog-author">Author name</Label>
                  <Input id="blog-author" {...register('authorName')} className="mt-1" placeholder={isEdit ? 'Creator’s name' : admin?.fullName || 'Your name'} />
                  <FieldError error={errors.authorName} />
                </div>
                <div>
                  <Label htmlFor="blog-read">Read time (min)</Label>
                  <Input id="blog-read" type="number" min="1" max="120" step="1" inputMode="numeric" {...register('readMinutes')} className="mt-1" placeholder="Auto" />
                  <FieldError error={errors.readMinutes} />
                  {isEdit && post?.readMinutesAuto && readMinutes === '' && <Hint>Auto ({post.readMinutes} min)</Hint>}
                </div>
              </div>
              <Hint>Blank = creator’s name. Read time blank: worked out from the text.</Hint>
            </CardContent>
          </Card>

          <Card className={cardClass}>
            <CardContent className="space-y-2 p-4 sm:p-6">
              <ImageUploader
                label="Cover image"
                value={coverImage}
                onChange={(url) => setValue('coverImage', url, { shouldDirty: true, shouldValidate: true })}
              />
              <FieldError error={errors.coverImage} />
              <Hint>16:9, 1280 × 720 or larger. Without one, the website draws the category’s cover.</Hint>
            </CardContent>
          </Card>

          <Card className={cardClass}>
            <CardContent className="space-y-4 p-4 sm:p-6">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)]">Search and sharing</h2>
                <p className="mt-0.5 text-xs text-[var(--ff-text-2)]">Optional. Blank fields use the title, excerpt and cover image.</p>
              </div>
              <div>
                <Label htmlFor="blog-meta-title" aside={<Counter value={seo?.metaTitle} max={70} />}>Meta title</Label>
                <Input id="blog-meta-title" {...register('seo.metaTitle')} className="mt-1" placeholder={title || 'The post title'} />
                <FieldError error={errors.seo?.metaTitle} />
              </div>
              <div>
                <Label htmlFor="blog-meta-desc" aside={<Counter value={seo?.metaDescription} max={160} />}>Meta description</Label>
                <textarea id="blog-meta-desc" {...register('seo.metaDescription')} rows={3} className={textareaClass} placeholder={excerpt || 'The excerpt'} />
                <FieldError error={errors.seo?.metaDescription} />
              </div>
              <div>
                <Label htmlFor="blog-focus" aside={<Counter value={seo?.focusKeyword} max={60} />}>Focus keyword</Label>
                <Input id="blog-focus" {...register('seo.focusKeyword')} className="mt-1" placeholder="stop-loss order" />
                <FieldError error={errors.seo?.focusKeyword} />
              </div>
              <div className="space-y-2">
                {/* Never deletes the stored file: the share image may be the cover image's file. */}
                <ImageUploader
                  label="Share image"
                  deleteOnRemove={false}
                  value={seo?.ogImage}
                  onChange={(url) => setValue('seo.ogImage', url, { shouldDirty: true, shouldValidate: true })}
                />
                <Input
                  aria-label="Share image address"
                  {...register('seo.ogImage')}
                  placeholder="…or paste an https:// image address"
                  spellCheck={false}
                  className="font-mono text-xs"
                />
                <FieldError error={errors.seo?.ogImage} />
                <Hint>Shown when the post is shared. 1200 × 630 works best. Blank uses the cover image.</Hint>
              </div>
              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[var(--ff-text-1)]">
                <input type="checkbox" {...register('seo.noindex')} className="mt-0.5 h-4 w-4 rounded border-[var(--ff-border-control)]" />
                <span>
                  Hide from search engines
                  <span className="block text-xs text-[var(--ff-text-3)]">Readers with the link can still open it; it is left out of search results and the sitemap.</span>
                </span>
              </label>

              {/* How the post reads in a search result. */}
              <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-sunken)] p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--ff-text-3)]">Search result</p>
                <p className="mt-1.5 truncate font-mono text-[11px] text-[var(--ff-text-2)]">/blog/{slug || slugify(title) || 'your-post'}</p>
                <p className="line-clamp-2 text-[15px] font-medium leading-snug text-[var(--ff-link)]">{seo?.metaTitle || title || 'The post title'}</p>
                <p className="mt-0.5 line-clamp-3 text-xs text-[var(--ff-text-2)]">{seo?.metaDescription || excerpt || 'The excerpt shows here.'}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end xl:col-span-2">
          <Button type="button" variant="outline" onClick={cancel} disabled={sending}>Cancel</Button>
          {actions}
        </div>
      </form>
    </div>
  );
}

// A fresh form per post, so moving from New post to the saved post's edit page starts clean.
export default function BlogEditor() {
  const { id } = useParams();
  return <PostEditor key={id || 'new'} id={id} />;
}
