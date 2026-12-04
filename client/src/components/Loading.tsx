type LoadingProps = {
  /** text under the spinner */
  message?: string
  /** true = fills the whole screen, false = fits inside its parent */
  fullScreen?: boolean
}

const Loading = ({ message = 'Fetching fresh goodies for you...', fullScreen = true }: LoadingProps) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-5 px-4 text-center bg-app-cream ${
        fullScreen ? 'min-h-screen' : 'min-h-64 w-full py-12'
      }`}
    >
      {/* spinner with emoji in the middle */}
      <div className="relative size-20 sm:size-24">
        <span className="absolute inset-0 rounded-full border-4 border-app-green/15" />
        <span className="absolute inset-0 rounded-full border-4 border-transparent border-t-app-green border-r-app-orange animate-spin" />
        <span className="absolute inset-0 flex items-center justify-center text-3xl sm:text-4xl animate-bounce">
          🛒
        </span>
      </div>

      {/* text */}
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-app-green">
          Fresh<span className="text-app-orange">Kart</span>
        </h2>
        <p className="mt-1 text-sm sm:text-base text-gray-600">{message}</p>
      </div>

      {/* bouncing dots */}
      <div className="flex gap-2" aria-hidden="true">
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            className="size-2.5 rounded-full bg-app-green animate-bounce"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </div>

      <span className="sr-only">Loading</span>
    </div>
  )
}

export default Loading