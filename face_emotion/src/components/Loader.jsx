function Loader({ label = 'Analyzing...' }) {
  return (
    <div className="inline-flex items-center gap-3 text-sm font-medium text-white">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
      <span>{label}</span>
    </div>
  )
}

export default Loader
