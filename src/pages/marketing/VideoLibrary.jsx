import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Clapperboard, Clock, HardDrive, RefreshCw, Radio } from 'lucide-react';
import { api } from '@/api/axios';
import { useCachedState } from '@/lib/pageCache';
import { Rise, stagger } from '@/components/console/motion';
import { C, Empty, Kpi, Panel, ShareList, num } from '../admin/analytics/kit';
import { ColumnChart, RankBars, SegmentBar } from '../admin/analytics/charts';

/**
 * Marketing dashboard → Video library: how much video the catalogue holds and what shape it is in.
 * Running time, processing and streaming state, storage used per course, the longest and largest
 * lessons, and the lessons that need fixing. One request: GET /course-dashboard/videos. Sizes are
 * measured from storage and cached on the server for ten minutes; "Measure again" skips the cache.
 */

const FIXES_SHOWN = 6;
const STATUS_LABEL = { ready: 'Ready', processing: 'Processing', pending: 'Queued', failed: 'Failed', skipped: 'Served as uploaded' };

export function hours(sec) {
  if (!sec) return '0 min';
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

export function bytes(n) {
  if (n == null) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i += 1; }
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

const sinceText = (iso) => {
  if (!iso) return '';
  const mins = Math.max(0, Math.round((Date.now() - new Date(`${iso}`.endsWith('Z') ? iso : `${iso}Z`).getTime()) / 60000));
  return mins < 1 ? 'just now' : `${mins} min ago`;
};

export default function VideoLibrary({ onOpenCourse }) {
  const [data, setData] = useCachedState('marketing-dashboard:videos', null);
  const [error, setError] = useState(false);
  const [measuring, setMeasuring] = useState(false);
  const [allFixes, setAllFixes] = useState(false);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setMeasuring(true);
    setError(false);
    try {
      const res = await api.get('/course-dashboard/videos', { params: refresh ? { refresh: true } : {} });
      setData(res);
    } catch {
      setError(true);
    } finally {
      setMeasuring(false);
    }
  }, [setData]);

  useEffect(() => { load(false); }, [load]);

  const head = (
    <div className="flex items-center justify-between gap-3 pt-2">
      <div>
        <h2 className="flex items-center gap-2 text-[16px] font-semibold tracking-tight text-[var(--ff-text-1)]">
          <Clapperboard className="h-[18px] w-[18px] text-[var(--ff-link)]" strokeWidth={1.8} aria-hidden /> Video library
        </h2>
        <p className="text-[12px] text-[var(--ff-text-2)]">Every lesson and intro video: running time, processing and storage.</p>
      </div>
      {data?.storage?.measured && (
        <button
          type="button"
          onClick={() => load(true)}
          disabled={measuring}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--ff-border-strong)] bg-[var(--ff-surface)] px-3 text-[13px] font-medium text-[var(--ff-text-1)] transition-colors hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
        >
          <RefreshCw className={`h-4 w-4 ${measuring ? 'animate-spin' : ''}`} aria-hidden /> {measuring ? 'Measuring…' : 'Measure again'}
        </button>
      )}
    </div>
  );

  if (error && !data) {
    return (
      <section className="space-y-3">
        {head}
        <div className="ff-card flex items-center justify-between gap-3 rounded-2xl p-4 text-[13px] text-[var(--ff-text-2)]">
          Couldn't load the video library.
          <button type="button" onClick={() => load(false)} className="font-medium text-[var(--ff-link)] hover:underline">Retry</button>
        </div>
      </section>
    );
  }
  if (!data) {
    return (
      <section className="space-y-3">
        {head}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="ff-card h-[132px] animate-pulse rounded-2xl" />)}</div>
      </section>
    );
  }

  const t = data.totals;
  const s = data.storage;
  const status = data.status || {};
  const hls = data.hls || {};
  const inFlight = (status.processing || 0) + (status.pending || 0);
  const hlsReady = hls.ready || 0;
  const withVideo = t.withVideo || 0;

  return (
    <section className="space-y-3">
      {head}

      <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Rise>
          <Kpi id="v-count" icon={Clapperboard} label="Lesson videos" value={withVideo} kind="none" className="h-full"
            sub={`${num(t.lessons)} lessons · ${num(t.intros)} course intros`} />
        </Rise>
        <Rise>
          <Kpi id="v-time" icon={Clock} label="Total running time" value={t.durationSec} format={hours} kind="none" className="h-full"
            sub={t.unknownDuration ? `Average ${hours(t.averageSec)} · ${num(t.unknownDuration)} not timed` : `Average ${hours(t.averageSec)} a lesson`} />
        </Rise>
        <Rise>
          <Kpi id="v-size" icon={HardDrive} label="Storage used" value={s.measured ? s.totalBytes : null} format={bytes} kind="none" className="h-full"
            sub={s.measured ? `Measured ${sinceText(s.measuredAt)}` : 'Not measured: storage is not connected here'} />
        </Rise>
        <Rise>
          <Kpi id="v-hls" icon={Radio} label="Streaming ready" value={withVideo ? (hlsReady / withVideo) * 100 : null} format={(v) => `${Math.round(v)}%`}
            kind="ring" pct={withVideo ? (hlsReady / withVideo) * 100 : 0} artH={64} color={C.primary} className="h-full"
            sub={`${num(hlsReady)} of ${num(withVideo)} play adaptively`} />
        </Rise>
      </motion.div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Rise className="xl:col-span-4">
          <Panel className="h-full" title="Processing" sub="Where each lesson video is in the pipeline">
            <ShareList
              rows={[
                { name: STATUS_LABEL.ready, value: status.ready || 0, color: C.sapphire },
                { name: 'In progress', value: inFlight, color: C.teal },
                { name: STATUS_LABEL.skipped, value: status.skipped || 0, color: C.slate },
                { name: STATUS_LABEL.failed, value: status.failed || 0, color: C.loss },
              ].filter((r) => r.value)}
              total={t.lessons}
            />
          </Panel>
        </Rise>
        <Rise className="xl:col-span-4">
          <Panel className="h-full" title="Lesson lengths" sub="How long lessons run">
            {(data.lengths || []).some((b) => b.count)
              ? <ColumnChart data={data.lengths.map((b) => ({ label: b.band.replace(' min', 'm').replace('Over 1 hour', '1h+').replace('Under ', '<').replace(' to ', '–'), v: b.count }))} color={C.sapphire} height={180} unit="lessons" />
              : <Empty>No lesson has a running time yet. It is captured when a video is uploaded.</Empty>}
          </Panel>
        </Rise>
        <Rise className="xl:col-span-4">
          <Panel className="h-full" title="What the storage holds" sub={s.measured ? bytes(s.totalBytes) : 'Not measured here'}>
            {s.measured ? (
              <SegmentBar
                rows={[
                  { name: 'Served files', value: s.servedBytes || 0, color: C.sapphire },
                  { name: 'Streaming (HLS)', value: s.hlsBytes || 0, color: C.teal },
                  { name: 'Original uploads', value: s.originalBytes || 0, color: C.violet },
                ]}
                fmt={bytes}
              />
            ) : <Empty>Sizes are read from storage, which isn't connected on this server.</Empty>}
          </Panel>
        </Rise>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Rise>
          <Panel className="h-full" title="Longest lessons" sub="By running time">
            <RankBars rows={(data.longest || []).map((l) => ({ id: l.courseId, name: l.title, value: l.durationSec, extra: l.course }))} fmt={hours} onPick={(r) => r.id && onOpenCourse?.(r.id)} />
          </Panel>
        </Rise>
        <Rise>
          <Panel className="h-full" title="Largest lessons" sub="Served file, original upload and streaming copy together">
            {s.measured
              ? <RankBars rows={(data.largest || []).map((l) => ({ id: l.courseId, name: l.title, value: l.sizeBytes, extra: l.course }))} fmt={bytes} color={C.teal} onPick={(r) => r.id && onOpenCourse?.(r.id)} />
              : <Empty>Sizes appear once storage is connected.</Empty>}
          </Panel>
        </Rise>
      </div>

      <Rise>
        <Panel title="Video by course" sub="Lessons, running time, streaming and storage for each course" bodyClass="p-0" minHeight={120}>
          {data.courses?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-[13px]">
                <thead className="bg-[var(--ff-panel-head)] text-left text-xs font-medium text-[var(--ff-text-2)]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Course</th>
                    <th className="px-4 py-2.5 text-right font-medium">Lessons</th>
                    <th className="px-4 py-2.5 text-right font-medium">Running time</th>
                    <th className="px-4 py-2.5 font-medium">Streaming ready</th>
                    <th className="px-4 py-2.5 text-right font-medium">Storage</th>
                    <th className="px-4 py-2.5 font-medium">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ff-divider)]">
                  {data.courses.map((c) => {
                    const pct = c.lessons ? (c.hlsReady / c.lessons) * 100 : 0;
                    return (
                      <tr key={c.id} onClick={() => onOpenCourse?.(c.id)} className="cursor-pointer transition-colors hover:bg-[var(--ff-hover)]">
                        <td className="max-w-[280px] truncate px-4 py-2.5 font-medium text-[var(--ff-text-1)]">{c.title}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[var(--ff-text-2)]">{num(c.lessons)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[var(--ff-text-2)]">{hours(c.durationSec)}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--ff-sunken)]">
                              <span className="block h-full rounded-full bg-[var(--ff-primary)]" style={{ width: `${pct}%` }} />
                            </span>
                            <span className="tabular-nums text-[12px] text-[var(--ff-text-2)]">{num(c.hlsReady)}/{num(c.lessons)}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[var(--ff-text-2)]">{bytes(c.totalBytes)}</td>
                        <td className="px-4 py-2.5">
                          {c.failed ? <span className="rounded-full bg-[var(--ff-loss-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ff-loss)]">{c.failed} failed</span>
                            : c.processing ? <span className="rounded-full bg-[var(--ff-primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ff-on-primary-soft)]">{c.processing} processing</span>
                              : <span className="text-[12px] text-[var(--ff-text-3)]">All set</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <div className="p-4"><Empty>No courses yet.</Empty></div>}
        </Panel>
      </Rise>

      <Rise>
        <Panel
          title="Videos to fix"
          sub={data.attentionTotal ? `${num(data.attentionTotal)} lesson${data.attentionTotal === 1 ? '' : 's'}: failed, stuck, missing or untimed` : 'Nothing to fix'}
          minHeight={80}
        >
          {data.attention?.length ? (
            <>
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {(allFixes ? data.attention : data.attention.slice(0, FIXES_SHOWN)).map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => a.courseId && onOpenCourse?.(a.courseId)} className="w-full rounded-xl border border-[var(--ff-border)] p-3 text-left transition-colors hover:border-[var(--ff-primary)]">
                    <p className="truncate text-[13px] font-semibold text-[var(--ff-text-1)]">{a.title}</p>
                    <p className="truncate text-[12px] text-[var(--ff-text-3)]">{a.course}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-[12px] text-[var(--ff-on-warning-soft)]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden /> {a.issues.join(' · ')}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
            {data.attention.length > FIXES_SHOWN && (
              <button type="button" onClick={() => setAllFixes((v) => !v)} className="mt-3 text-[13px] font-medium text-[var(--ff-link)] hover:underline">
                {allFixes ? 'Show fewer' : `Show all ${num(data.attention.length)}${data.attentionTotal > data.attention.length ? ` of ${num(data.attentionTotal)}` : ''}`}
              </button>
            )}
            </>
          ) : <Empty>Every lesson video is processed and timed.</Empty>}
        </Panel>
      </Rise>
    </section>
  );
}
