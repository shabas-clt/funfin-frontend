// Loaded only through RichTextEditor (React.lazy), so Quill and its CSS download with the blog
// editor page and nowhere else. Mirrors the CLT blog CMS editor: react-quill-new (Quill 2) with
// quill-table-better for tables.
import { useMemo, useState } from 'react';
import ReactQuill, { Quill } from 'react-quill-new';
import QuillTableBetter from 'quill-table-better';
import { toast } from 'react-toastify';
import { Loader2 } from 'lucide-react';
import { uploadImage } from '@/api/media';
import 'react-quill-new/dist/quill.snow.css';
import 'quill-table-better/dist/quill-table-better.css';
import './rich-text-editor.css';

// Register the table module once. Quill.register is idempotent with overwrite.
Quill.register({ 'modules/table-better': QuillTableBetter }, true);

const Delta = Quill.import('delta');

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_IMAGE_MB = 10;

const TOOLBAR = [
  [{ header: [1, 2, 3, false] }],
  ['bold', 'italic', 'underline', 'strike'],
  ['blockquote', 'code-block'],
  [{ list: 'ordered' }, { list: 'bullet' }],
  [{ indent: '-1' }, { indent: '+1' }],
  ['link', 'image'],
  [{ align: [] }],
  [{ color: [] }, { background: [] }],
  ['table-better'],
  ['clean'],
];

const FORMATS = [
  'header', 'bold', 'italic', 'underline', 'strike', 'blockquote', 'code-block', 'list', 'indent',
  'link', 'image', 'align', 'color', 'background',
  // table-better formats
  'table', 'table-cell-block', 'table-th-block',
];

const errorText = (err) => (typeof err === 'string' ? err : 'Check your connection and try again.');

/**
 * Quill 2's getSemanticHTML writes every space as `&nbsp;`, which would stop the website from
 * wrapping lines between words. Turn each run of n back into n-1 `&nbsp;` and one plain space:
 * the same look, and lines can break.
 */
const relaxSpaces = (html) => html.replace(/(?:&nbsp;)+/g, (run) => `${'&nbsp;'.repeat(run.length / 6 - 1)} `);

export default function RichTextEditorInner({ value, onChange, onBlur, placeholder, invalid, id }) {
  const [uploading, setUploading] = useState(0);
  // Quill must get back exactly the HTML it last emitted, or it reloads the document (and the
  // cursor jumps) on every key. The form gets the cleaned HTML; a new `value` from outside
  // (the post loading, a reset) is passed on to Quill.
  const [quillValue, setQuillValue] = useState(value);
  const [lastOut, setLastOut] = useState(value);
  if (value !== lastOut) {
    setLastOut(value);
    setQuillValue(value);
  }

  const handleChange = (html, _delta, source) => {
    setQuillValue(html);
    const clean = relaxSpaces(html);
    setLastOut(clean);
    onChange(clean, source);
  };

  const modules = useMemo(() => ({
    // Quill's own uploader inlines images as base64, which the backend refuses. Upload each file
    // and insert its URL instead: covers the toolbar image button, pasted files and dropped files.
    uploader: {
      mimetypes: IMAGE_TYPES,
      async handler(range, files) {
        const quill = this.quill;
        let index = range.index;
        if (range.length) quill.deleteText(range.index, range.length, 'user');
        // Keep the insertion point in step with whatever is typed while the files upload (but not
        // with our own inserts, which move it themselves).
        let ownInsert = false;
        const follow = (delta, _old, source) => {
          if (!ownInsert && source === 'user') index = delta.transformPosition(index);
        };
        quill.on('text-change', follow);
        setUploading((n) => n + files.length);
        try {
          for (const file of files) {
            if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
              toast.error(`Couldn’t upload ${file.name}. It is larger than ${MAX_IMAGE_MB} MB.`);
              setUploading((n) => n - 1);
              continue;
            }
            try {
              const { url } = await uploadImage(file);
              // 'user', so it counts as an edit (text-change fires synchronously, inside the flag).
              index = Math.max(0, Math.min(index, quill.getLength() - 1));
              ownInsert = true;
              try {
                quill.insertEmbed(index, 'image', url, 'user');
              } finally {
                ownInsert = false;
              }
              index += 1;
            } catch (err) {
              toast.error(`Couldn’t upload ${file.name}. ${errorText(err)}`);
            } finally {
              setUploading((n) => n - 1);
            }
          }
        } finally {
          quill.off('text-change', follow);
        }
        quill.setSelection(index, 0, 'silent');
      },
    },
    // Images inside pasted content (a web page, a document) can arrive as base64 data. Leave them
    // out and say so: they have to be uploaded as files.
    clipboard: {
      matchers: [
        // Pasted text carries the source page's colours (often black). The website has light and
        // dark themes, so a hard-coded colour turns invisible in one of them. Drop pasted text and
        // background colours; colours picked from the toolbar are kept.
        [Node.ELEMENT_NODE, (node, delta) => {
          delta.ops = delta.ops.map((op) => {
            if (!op.attributes) return op;
            // eslint-disable-next-line no-unused-vars
            const { color, background, ...rest } = op.attributes;
            const next = { ...op };
            if (Object.keys(rest).length) next.attributes = rest;
            else delete next.attributes;
            return next;
          });
          return delta;
        }],
        ['IMG', (node, delta) => {
          const src = node.getAttribute('src') || '';
          if (!src.startsWith('data:')) return delta;
          toast.info('An image in the pasted content was left out. Upload it with the image button, or paste the image on its own.');
          return new Delta();
        }],
      ],
    },
    // Disable Quill's built-in (unusable) table module; table-better replaces it.
    table: false,
    toolbar: TOOLBAR,
    'table-better': {
      language: 'en_US',
      menus: ['column', 'row', 'merge', 'table', 'cell', 'wrap', 'copy', 'delete'],
      toolbarTable: true,
    },
    keyboard: {
      bindings: QuillTableBetter.keyboardBindings,
    },
  }), []);

  return (
    <div className={`ff-rte rounded-xl border bg-[var(--ff-surface)] transition-colors focus-within:border-[var(--ff-focus)] ${invalid ? 'border-[var(--ff-loss)]' : 'border-[var(--ff-border-control)]'}`}>
      <ReactQuill
        id={id}
        theme="snow"
        value={quillValue}
        onChange={handleChange}
        onBlur={onBlur}
        modules={modules}
        formats={FORMATS}
        placeholder={placeholder}
      />
      <div className="flex min-h-8 items-center gap-1.5 border-t border-[var(--ff-border)] px-3 py-1.5 text-[12px] text-[var(--ff-text-3)]" aria-live="polite">
        {uploading > 0 ? (
          <><Loader2 className="h-3.5 w-3.5 animate-spin" />Uploading {uploading === 1 ? 'image' : `${uploading} images`}…</>
        ) : (
          'Paste or drop JPG, PNG or WEBP images to upload them (up to 10 MB each).'
        )}
      </div>
    </div>
  );
}
