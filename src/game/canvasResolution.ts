export function canvasPixelRatio(width: number, height: number, minimum: number) {
  const pixelBudget = 5_000_000
  const displayRatio = Math.min(2.5, Math.max(minimum, window.devicePixelRatio || 1))
  return Math.max(1, Math.min(displayRatio, Math.sqrt(pixelBudget / (width * height))))
}
