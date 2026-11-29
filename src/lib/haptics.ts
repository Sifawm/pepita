/** What a vote feels like in the hand. Only these moments vibrate: never navigation, ordinary buttons or undo. */
const PATTERNS = {
  minimum: 10,
  full: 20,
  milestone: [15, 60, 15],
} satisfies Record<string, VibratePattern>

/** Vibrates for a vote (Android). Does nothing where the vibration API is missing (iOS, most desktops). */
export function haptic(kind: keyof typeof PATTERNS) {
  if ('vibrate' in navigator) navigator.vibrate(PATTERNS[kind])
}
