/**
 * What a screen shows while it loads (its code or its data): a title and two cards in outline, never an empty page.
 * Shown after a beat, so a load the eye wouldn't notice doesn't flash. Silent for screen readers: the screen's title
 * takes the focus once it's there.
 */
function ScreenSkeleton() {
  const block = 'rounded-lg bg-muted motion-safe:animate-pulse'
  return (
    <div aria-hidden className="space-y-6 motion-safe:animate-in motion-safe:fade-in motion-safe:fill-mode-backwards motion-safe:delay-150">
      <div className={`h-8 w-2/3 ${block}`} />
      <div className="space-y-3">
        <div className={`h-20 ${block}`} />
        <div className={`h-20 ${block}`} />
      </div>
    </div>
  )
}

export { ScreenSkeleton }
