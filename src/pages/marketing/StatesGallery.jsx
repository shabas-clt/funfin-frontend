import { useEffect, useRef, useState } from 'react';
import { ExternalLink, RotateCcw } from 'lucide-react';
import { StatePanel } from '@/components/console/StatePanel';

/**
 * DEVELOPMENT ONLY (mounted at /marketing-states when `npm run dev`; not in a production build).
 * Every state of the Marketing pages on one page: each is the real page, live, in a scaled-down
 * frame at a laptop width (1440 px) and its full height. Pinned states use the pages' own `?state=`.
 * The frames are pictures (the wheel scrolls this page, not them); click a title to open that state
 * full size and use it.
 */

const W = 1440;

// Every state picture (StatePanel's `art` names), with the words a page would put under it.
const ARTS = [
  ['results', 'No match', 'Nothing matches “jane”. Try another word or clear the filters.'],
  ['error', 'Couldn’t load the students', 'Nothing was changed. Check your connection and try again.'],
  ['people', 'No students yet', 'Learners appear here when they sign up in the app.'],
  ['payments', 'No payments yet', 'Purchases from the app show up here.'],
  ['clear', 'All clear', 'No report is waiting for review.'],
  ['data', 'No activity in this period', 'Try a longer period.'],
  ['messages', 'No notification sent yet', 'Send the first one above.'],
  ['offline', 'The live engine isn’t answering', 'Market data will show when it is back.'],
  ['box', 'No coin packs yet', 'Create the first pack.'],
  ['podium', 'No ranking yet', 'The board fills once learners play.'],
  ['courses', 'No courses yet', 'Create the first one to get started.'],
  ['coursesMatch', 'No course matches', 'Try another word or tab.'],
  ['drafts', 'Nothing live yet', 'Publish a draft.'],
  ['videos', 'No lesson video yet', 'Upload one in a course.'],
];

function ArtSheet() {
  const [run, setRun] = useState(0);
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[18px] font-semibold">State pictures</h2>
        <button type="button" onClick={() => setRun((r) => r + 1)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--ff-border)] px-4 text-[13px] font-semibold hover:bg-[var(--ff-hover)]"><RotateCcw className="h-4 w-4" />Replay</button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ARTS.map(([art, title, text]) => <StatePanel key={`${art}-${run}`} card art={art} title={title} text={text} />)}
      </div>
    </section>
  );
}

const GROUPS = [
  {
    title: 'Dashboard',
    items: [
      ['With data', '/marketing/dashboard'],
      ['Loading', '/marketing/dashboard?state=loading'],
      ['Empty: no course yet', '/marketing/dashboard?state=empty'],
      ['Only drafts, nothing live', '/marketing/dashboard?state=drafts'],
      ['Courses but no videos', '/marketing/dashboard?state=no-videos'],
      ['Uploads failed to load', '/marketing/dashboard?state=uploads-error'],
      ['Error', '/marketing/dashboard?state=error'],
    ],
  },
  {
    title: 'Dashboard · Video library',
    items: [
      ['With data', '/marketing/dashboard?view=videos'],
      ['Loading', '/marketing/dashboard?view=videos&state=loading'],
      ['Empty: no video yet', '/marketing/dashboard?view=videos&state=empty'],
      ['Error', '/marketing/dashboard?view=videos&state=error'],
    ],
  },
  {
    title: 'Courses · List view',
    items: [
      ['With data', '/marketing/courses?view=list&tab=all&q='],
      ['Loading', '/marketing/courses?view=list&state=loading'],
      ['Empty: no course yet', '/marketing/courses?view=list&state=empty'],
      ['No match', '/marketing/courses?view=list&tab=all&q=zzzz'],
      ['Error', '/marketing/courses?view=list&state=error'],
    ],
  },
  {
    title: 'Courses · Grid view',
    items: [
      ['With data', '/marketing/courses?view=grid&tab=all&q='],
      ['Loading', '/marketing/courses?view=grid&state=loading'],
      ['Empty: no course yet', '/marketing/courses?view=grid&state=empty'],
      ['Draft tab', '/marketing/courses?view=grid&tab=draft&q='],
      ['No match', '/marketing/courses?view=grid&tab=all&q=zzzz'],
      ['Error', '/marketing/courses?view=grid&state=error'],
    ],
  },
];

/** One state: the page in a frame, scaled to the card's width, grown to the page's full height. */
function Frame({ label, src }) {
  const box = useRef(null);
  const frame = useRef(null);
  const [scale, setScale] = useState(0.4);
  const [height, setHeight] = useState(900);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / W));
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  // The page loads its data after it opens, so its height is read again for a few seconds.
  const measure = () => {
    let n = 0;
    const tick = () => {
      try {
        const doc = frame.current?.contentDocument;
        if (doc) {
          // The frame grows to the page, so the page itself never scrolls or shows a scrollbar.
          if (!doc.getElementById('states-gallery-style')) {
            const st = doc.createElement('style');
            st.id = 'states-gallery-style';
            st.textContent = 'html, body { overflow: hidden !important; scrollbar-width: none; }';
            doc.head.appendChild(st);
          }
          setHeight(Math.max(820, doc.documentElement.scrollHeight, doc.body.scrollHeight));
        }
      } catch { /* not the same origin */ }
      if (++n < 12) setTimeout(tick, 500);
    };
    tick();
  };

  return (
    <figure className="ff-card overflow-hidden rounded-2xl">
      <figcaption className="flex items-center justify-between gap-3 border-b border-[var(--ff-divider)] px-4 py-3">
        <a href={src} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--ff-text-1)] hover:text-[var(--ff-link)]">{label}<ExternalLink className="h-3.5 w-3.5" /></a>
        <code className="truncate text-[11px] text-[var(--ff-text-3)]">{src.replace('/marketing/', '')}</code>
      </figcaption>
      <div ref={box} className="relative overflow-hidden bg-[var(--ff-canvas)]" style={{ height: height * scale }}>
        <iframe
          ref={frame}
          title={label}
          src={src}
          loading="lazy"
          onLoad={measure}
          className="pointer-events-none absolute left-0 top-0 origin-top-left border-0"
          style={{ width: W, height, transform: `scale(${scale})` }}
        />
      </div>
    </figure>
  );
}

export default function StatesGallery() {
  const [cols, setCols] = useState(2);
  return (
    <div className="ff-console min-h-screen bg-[var(--ff-canvas)] px-6 py-8 font-sans text-[var(--ff-text-1)]">
      <div className="mx-auto max-w-[1800px] space-y-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-semibold tracking-tight">Marketing pages, every state</h1>
            <p className="text-[14px] text-[var(--ff-text-2)]">Each frame is the real page, live, at 1440 px wide and its full height. Click a title to open and use it full size.</p>
          </div>
          <div role="group" aria-label="Columns" className="inline-flex rounded-full border border-[var(--ff-border)] p-1">
            {[1, 2, 3].map((n) => <button key={n} type="button" onClick={() => setCols(n)} aria-pressed={cols === n} className={`rounded-full px-4 py-1.5 text-[12px] font-medium ${cols === n ? 'bg-[var(--ff-primary)] text-white' : 'text-[var(--ff-text-2)]'}`}>{n} column{n > 1 ? 's' : ''}</button>)}
          </div>
        </header>
        <ArtSheet />
        {GROUPS.map((g) => (
          <section key={g.title} className="space-y-4">
            <h2 className="text-[16px] font-semibold">{g.title} <span className="font-medium text-[var(--ff-text-3)]">{g.items.length} states</span></h2>
            <div className="grid gap-5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
              {g.items.map(([label, src]) => <Frame key={src} label={label} src={src} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
