// Shown when a page crashes instead of a blank screen. The crash has already
// been sent to Sentry by the error boundary.
export default function CrashFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--ff-canvas)] p-6">
      <div className="max-w-md w-full ff-card rounded-2xl p-8 text-center">
        <h1 className="text-lg font-semibold text-[var(--ff-text-1)]">Something went wrong</h1>
        <p className="mt-2 text-sm text-[var(--ff-text-2)]">
          This page hit an error and the team has been notified. Reload to try again.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex items-center justify-center h-10 px-5 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white text-sm font-medium"
        >
          Reload
        </button>
      </div>
    </div>
  );
}
