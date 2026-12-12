import { useEffect, useState, useCallback } from 'react';
import { Loader2, Plus, Save, Edit2, X, Trash2, Zap, Award, Crown } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import { useCachedState, hasCached } from '@/lib/pageCache';
import { StatePanel, ErrorState, StaleNote } from '@/components/console/StatePanel';

const OPERATORS = [
  { value: '==', label: 'Equal to (==)' },
  { value: '!=', label: 'Not equal to (!=)' },
  { value: '>', label: 'Greater than (>)' },
  { value: '>=', label: 'Greater than or equal (>=)' },
  { value: '<', label: 'Less than (<)' },
  { value: '<=', label: 'Less than or equal (<=)' },
];

function CreateForm({ badges, titles, metrics, onCreated }) {
  const [achievementType, setAchievementType] = useState('badge');
  const [achievementId, setAchievementId] = useState('');
  const [metricName, setMetricName] = useState('');
  const [operator, setOperator] = useState('>=');
  const [targetValue, setTargetValue] = useState('');
  const [rewardCoins, setRewardCoins] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [autoAward, setAutoAward] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const achievements = achievementType === 'badge' ? badges : titles;

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!achievementId) return toast.error('Please select a badge or title');
    if (!metricName) return toast.error('Please select a metric');
    if (!targetValue || isNaN(targetValue)) return toast.error('Please enter a valid target value');
    if (isNaN(rewardCoins)) return toast.error('Please enter a valid reward coins amount');

    setSubmitting(true);
    try {
      const payload = {
        achievementType,
        achievementId,
        metricName,
        operator,
        targetValue: parseFloat(targetValue),
        rewardCoins: parseInt(rewardCoins, 10),
        isActive,
        autoAward,
      };
      const res = await api.post('/admin/gamification/achievement-rules', payload);
      toast.success('Achievement rule created');
      setAchievementId('');
      setMetricName('');
      setTargetValue('');
      setRewardCoins('0');
      onCreated(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to create achievement rule');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4">
        <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">
          New achievement rule
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Achievement Type */}
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
                Achievement type *
              </label>
              <select
                value={achievementType}
                onChange={(e) => {
                  setAchievementType(e.target.value);
                  setAchievementId('');
                }}
                className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
              >
                <option value="badge">Badge</option>
                <option value="title">Title</option>
              </select>
            </div>

            {/* Achievement Selection */}
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
                {achievementType === 'badge' ? 'Badge' : 'Title'} *
              </label>
              <select
                value={achievementId}
                onChange={(e) => setAchievementId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
              >
                <option value="">Select {achievementType}</option>
                {achievements.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Metric */}
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
                Metric *
              </label>
              <select
                value={metricName}
                onChange={(e) => setMetricName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
              >
                <option value="">Select metric</option>
                {metrics.map((m) => (
                  <option key={m.name} value={m.name}>
                    {m.name} - {m.description}
                  </option>
                ))}
              </select>
            </div>

            {/* Operator */}
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
                Operator *
              </label>
              <select
                value={operator}
                onChange={(e) => setOperator(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
              >
                {OPERATORS.map((op) => (
                  <option key={op.value} value={op.value}>
                    {op.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Target Value */}
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
                Target value *
              </label>
              <input
                type="number"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                placeholder="e.g., 7"
                className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
              />
            </div>

            {/* Reward Coins */}
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
                Reward coins
              </label>
              <input
                type="number"
                value={rewardCoins}
                onChange={(e) => setRewardCoins(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-2 text-sm text-[var(--ff-text-1)]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Active
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-[var(--ff-text-1)]">
                <input
                  type="checkbox"
                  checked={autoAward}
                  onChange={(e) => setAutoAward(e.target.checked)}
                />
                Auto-award
              </label>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] text-white text-sm font-medium"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              Create rule
            </button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function EditCard({ rule, badges, titles, metrics, onSaved, onCancel }) {
  const [metricName, setMetricName] = useState(rule.metricName);
  const [operator, setOperator] = useState(rule.operator);
  const [targetValue, setTargetValue] = useState(rule.targetValue.toString());
  const [rewardCoins, setRewardCoins] = useState(rule.rewardCoins.toString());
  const [isActive, setIsActive] = useState(rule.isActive);
  const [autoAward, setAutoAward] = useState(rule.autoAward);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!targetValue || isNaN(targetValue)) return toast.error('Please enter a valid target value');
    if (isNaN(rewardCoins)) return toast.error('Please enter a valid reward coins amount');

    setSaving(true);
    try {
      const diff = {};
      if (metricName !== rule.metricName) diff.metricName = metricName;
      if (operator !== rule.operator) diff.operator = operator;
      if (parseFloat(targetValue) !== rule.targetValue) diff.targetValue = parseFloat(targetValue);
      if (parseInt(rewardCoins, 10) !== rule.rewardCoins) diff.rewardCoins = parseInt(rewardCoins, 10);
      if (isActive !== rule.isActive) diff.isActive = isActive;
      if (autoAward !== rule.autoAward) diff.autoAward = autoAward;

      if (Object.keys(diff).length === 0) {
        toast.info('No changes to save');
        setSaving(false);
        return;
      }

      const res = await api.patch(`/admin/gamification/achievement-rules/${rule.id}`, diff);
      onSaved(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update rule');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 border rounded-xl border-[var(--ff-border)] bg-[var(--ff-primary-soft)] space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {rule.achievementType === 'badge' ? (
            <Award className="w-4 h-4 text-[var(--ff-star)]" />
          ) : (
            <Crown className="w-4 h-4 text-[var(--ff-link)]" />
          )}
          <span className="text-sm font-semibold text-[var(--ff-text-1)]">
            {rule.achievementName}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
            Metric
          </label>
          <select
            value={metricName}
            onChange={(e) => setMetricName(e.target.value)}
            className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
          >
            {metrics.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
            Operator
          </label>
          <select
            value={operator}
            onChange={(e) => setOperator(e.target.value)}
            className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
          >
            {OPERATORS.map((op) => (
              <option key={op.value} value={op.value}>
                {op.value}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
            Target value
          </label>
          <input
            type="number"
            value={targetValue}
            onChange={(e) => setTargetValue(e.target.value)}
            className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
            Reward coins
          </label>
          <input
            type="number"
            value={rewardCoins}
            onChange={(e) => setRewardCoins(e.target.value)}
            className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <label className="inline-flex items-center gap-2 text-xs text-[var(--ff-text-2)]">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Active
        </label>
        <label className="inline-flex items-center gap-2 text-xs text-[var(--ff-text-2)]">
          <input type="checkbox" checked={autoAward} onChange={(e) => setAutoAward(e.target.checked)} />
          Auto-award
        </label>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--ff-sunken)] text-[var(--ff-text-2)] text-xs"
        >
          <X className="w-3 h-3" /> Cancel
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={saving}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white text-xs"
        >
          {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
          Save
        </button>
      </div>
    </div>
  );
}

function RuleCard({ rule, onEdit, onDelete }) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this achievement rule?')) return;
    
    setDeleting(true);
    try {
      await api.delete(`/admin/gamification/achievement-rules/${rule.id}`);
      toast.success('Achievement rule deleted');
      onDelete(rule.id);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to delete rule');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {rule.achievementType === 'badge' ? (
              <Award className="w-5 h-5 text-[var(--ff-star)] flex-shrink-0" />
            ) : (
              <Crown className="w-5 h-5 text-[var(--ff-link)] flex-shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--ff-text-1)] truncate">
                {rule.achievementName}
              </div>
              <div className="text-[11px] text-[var(--ff-text-2)]">
                {rule.achievementType === 'badge' ? 'Badge' : 'Title'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {rule.isActive ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]">
                Active
              </span>
            ) : (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--ff-sunken)] text-[var(--ff-text-2)]">
                Inactive
              </span>
            )}
          </div>
        </div>

        <div className="bg-[var(--ff-sunken)] rounded-lg p-3 space-y-1.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--ff-text-2)]">Condition:</span>
            <code className="px-2 py-0.5 rounded bg-[var(--ff-surface)] border border-[var(--ff-border)] text-[var(--ff-text-1)] font-mono">
              {rule.metricName} {rule.operator} {rule.targetValue}
            </code>
          </div>
          {rule.rewardCoins > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[var(--ff-text-2)]">Reward:</span>
              <span className="text-[var(--ff-on-warning-soft)] font-semibold">
                {rule.rewardCoins} coins
              </span>
            </div>
          )}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--ff-text-2)]">Auto-award:</span>
            <span className={rule.autoAward ? 'text-[var(--ff-profit)]' : 'text-[var(--ff-text-2)]'}>
              {rule.autoAward ? 'Yes' : 'No'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1 text-xs text-[var(--ff-link)] hover:underline"
          >
            <Edit2 className="w-3 h-3" /> Edit
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="inline-flex items-center gap-1 text-xs text-[var(--ff-loss)] hover:underline disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
          >
            {deleting ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Trash2 className="w-3 h-3" />
            )}
            Delete
          </button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AchievementRulesTab() {
  // Cached so reopening this tab shows the last rules at once while they
  // refresh. The four calls stay together: the create and edit forms need
  // badges, titles and metrics to build their options.
  const [rules, setRules] = useCachedState('gamification-rules:rows', []);
  const [badges, setBadges] = useCachedState('gamification-rules:badges', []);
  const [titles, setTitles] = useCachedState('gamification-rules:titles', []);
  const [metrics, setMetrics] = useCachedState('gamification-rules:metrics', []);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  // Set when the last load failed; cleared once a load succeeds. While a
  // retry runs the error panel stays up with its own "Trying again" state.
  const [loadError, setLoadError] = useState(false);
  // The four lists load together, so either all of them are cached or none.
  const neverLoaded = !hasCached('gamification-rules:rows');
  const showSkeleton = loading && !loadError && neverLoaded;
  // Not while the error panel is up: it shows its own retry progress.
  const isRefreshing = loading && !showSkeleton && !(loadError && rules.length === 0);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [rulesRes, badgesRes, titlesRes, metricsRes] = await Promise.all([
        api.get('/admin/gamification/achievement-rules'),
        api.get('/admin/gamification/badges'),
        api.get('/admin/gamification/titles'),
        api.get('/admin/gamification/metrics'),
      ]);
      setRules(rulesRes.items || []);
      setBadges(badgesRes.badges || []);
      setTitles(titlesRes.titles || []);
      setMetrics(metricsRes.metrics || []);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [setRules, setBadges, setTitles, setMetrics]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-3">
      <div className="bg-[var(--ff-primary-soft)] border border-[var(--ff-border)] rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Zap className="w-5 h-5 text-[var(--ff-link)] flex-shrink-0 mt-0.5" />
          <div className="text-sm text-[var(--ff-link)]">
            <p className="font-semibold mb-1">Achievement rules</p>
            <p className="text-[var(--ff-link)]">
              Define conditions for automatically awarding badges and titles to users. Rules are
              evaluated in real-time when users perform actions like check-ins, completing missions,
              or winning predictions.
            </p>
          </div>
        </div>
      </div>

      {loadError && rules.length > 0 && <StaleNote onRetry={load} />}

      {showSkeleton ? (
        <div aria-hidden="true" className="space-y-3">
          <div className="p-4 space-y-3 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)]">
            <div className="h-3.5 w-24 animate-pulse rounded bg-[var(--ff-sunken)]" />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-9 animate-pulse rounded-lg bg-[var(--ff-sunken)]" />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="p-4 space-y-2 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)]">
                <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--ff-sunken)]" />
                <div className="h-3 w-full animate-pulse rounded bg-[var(--ff-sunken)]" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--ff-sunken)]" />
              </div>
            ))}
          </div>
        </div>
      ) : loadError && neverLoaded ? (
        // The create form needs the badges, titles and metrics, so it waits too.
        <ErrorState card what="the achievement rules" onRetry={load} retrying={loading} />
      ) : (
        <>
          <CreateForm
            badges={badges}
            titles={titles}
            metrics={metrics}
            onCreated={(newRule) => setRules((prev) => [newRule, ...prev])}
          />

          {loadError && rules.length === 0 ? (
            <ErrorState card what="the achievement rules" onRetry={load} retrying={loading} />
          ) : rules.length === 0 ? (
            <StatePanel
              card
              art="box"
              title="No achievement rules yet"
              text="Create the first rule above to award badges and titles automatically."
              className={`transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}
            />
          ) : (
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
              {rules.map((rule) =>
                editingId === rule.id ? (
                  <EditCard
                    key={rule.id}
                    rule={rule}
                    badges={badges}
                    titles={titles}
                    metrics={metrics}
                    onSaved={(updated) => {
                      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
                      setEditingId(null);
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <RuleCard
                    key={rule.id}
                    rule={rule}
                    onEdit={() => setEditingId(rule.id)}
                    onDelete={(id) => setRules((prev) => prev.filter((r) => r.id !== id))}
                  />
                ),
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
