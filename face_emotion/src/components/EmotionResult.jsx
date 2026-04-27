const statusStyles = {
  Idle: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Detecting: 'border-amber-200 bg-amber-50 text-amber-700',
  Error: 'border-rose-200 bg-rose-50 text-rose-700',
}

function formatConfidence(confidence) {
  if (confidence === null || confidence === undefined || Number.isNaN(Number(confidence))) {
    return '--'
  }

  const normalized = Number(confidence) <= 1 ? Number(confidence) * 100 : Number(confidence)
  return `${normalized.toFixed(1)}%`
}

function EmotionResult({ emotion, confidence, status, errorMessage, backendMode, faceDetected }) {
  const statusClassName = statusStyles[status] ?? statusStyles.Idle
  const snapshotState =
    status === 'Detecting'
      ? 'Processing'
      : faceDetected && confidence !== null
        ? 'Processed'
      : backendMode === 'fallback' || backendMode === 'offline' || backendMode === 'model-missing'
          ? 'Unavailable'
        : confidence !== null
          ? 'No Face'
          : 'Waiting'

  return (
    <div className="flex h-full flex-col gap-5">
      <div className="rounded-3xl bg-slate-950 p-5 text-white shadow-[0_20px_45px_rgba(15,23,42,0.25)] transition-all duration-300">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-slate-300">Detection Status</p>
          <span
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-300 ${statusClassName}`}
          >
            {status}
          </span>
        </div>

        <div className="mt-6">
          <p className="text-sm uppercase tracking-[0.3em] text-slate-400">
            Detected Emotion
          </p>
          <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            {faceDetected ? emotion : '--'}
          </h2>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Confidence</p>
            <p className="mt-3 text-2xl font-semibold">{formatConfidence(confidence)}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Snapshot State</p>
            <p className="mt-3 text-2xl font-semibold">{snapshotState}</p>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-slate-50/80 p-5">
        <p className="text-sm font-semibold text-slate-800">System Notes</p>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {status === 'Detecting' && 'Image captured successfully. The backend is processing the frame.'}
          {status === 'Idle' && !errorMessage && faceDetected && 'Live detection is active. Results update after each successful scan.'}
          {status === 'Idle' && !errorMessage && !faceDetected && 'Live detection is active, but no face is currently marked in the frame.'}
          {status === 'Error' && !errorMessage && 'The request failed before a result was returned.'}
        </p>

        {errorMessage ? (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMessage}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default EmotionResult
