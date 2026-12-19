import { Suspense } from 'react';
import { lazyPage } from '@/lib/lazyPage';

// Quill and quill-table-better are large, so they load only when a blog post is opened. lazyPage
// reloads once if a deploy replaced the file (it opens before anything is typed).
const RichTextEditorInner = lazyPage(() => import('./RichTextEditorInner'));

function EditorLoading() {
  return (
    <div className="rounded-xl border border-[var(--ff-border-control)] bg-[var(--ff-surface)]" aria-busy="true" aria-label="Loading the editor">
      <div className="flex gap-2 border-b border-[var(--ff-border)] px-3 py-2.5">
        {Array.from({ length: 9 }, (_, i) => <div key={i} className="h-6 w-8 animate-pulse rounded bg-[var(--ff-sunken)]" />)}
      </div>
      <div className="min-h-[420px] px-4 py-3 text-[14px] text-[var(--ff-text-3)]">Loading editor…</div>
    </div>
  );
}

/**
 * The blog body: a rich-text editor (Quill, snow theme) that gives HTML, as the CLT blog CMS does.
 * Images are uploaded through /uploads/image and inserted by URL, never inlined.
 *
 *   <RichTextEditor value={html} onChange={(html, source) => …} onBlur={…} invalid={…} />
 *
 * `source` is 'user' for an edit and 'api' when Quill re-reads a value it was given.
 */
export default function RichTextEditor(props) {
  return (
    <Suspense fallback={<EditorLoading />}>
      <RichTextEditorInner {...props} />
    </Suspense>
  );
}
