export default function ErrorBanner({ message }) {
  return (
    <div className="bg-critical-bg border border-[#F1948A] text-critical rounded-card p-4 text-sm">
      Failed to load data: {message}
    </div>
  )
}
