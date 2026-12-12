export default function ChallengeTypeSelector({ value, onChange, disabled = false }) {
  const challengeTypes = [
    { value: 'daily', label: 'Daily challenge', description: 'Challenge for a specific date' },
    { value: 'weekly', label: 'Weekly challenge', description: 'Challenge for a specific week' },
    { value: 'special', label: 'Special challenge', description: 'Challenge with custom date range' }
  ];

  return (
    <div className="space-y-3">
      <label className="block text-xs font-medium text-[var(--ff-text-2)]">
        Challenge type
      </label>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {challengeTypes.map((type) => (
          <label
            key={type.value}
            className={`relative flex cursor-pointer rounded-lg border p-4 focus:outline-none ${
              value === type.value
                ? 'border-[var(--ff-primary)] bg-[var(--ff-primary-soft)]'
                : 'border-[var(--ff-border)] bg-[var(--ff-surface)]'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <input
              type="radio"
              name="challengeType"
              value={type.value}
              checked={value === type.value}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled}
              className="sr-only"
            />
            <div className="flex flex-col">
              <span className={`block text-sm font-medium ${
                value === type.value
                  ? 'text-[var(--ff-link)]'
                  : 'text-[var(--ff-text-1)]'
              }`}>
                {type.label}
              </span>
              <span className={`mt-1 block text-xs ${
                value === type.value
                  ? 'text-[var(--ff-link)]'
                  : 'text-[var(--ff-text-2)]'
              }`}>
                {type.description}
              </span>
            </div>
            {value === type.value && (
              <div className="absolute -inset-px rounded-lg border-2 border-[var(--ff-primary)] pointer-events-none" />
            )}
          </label>
        ))}
      </div>
    </div>
  );
}