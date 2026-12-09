export const startingHearts = 5;

export function intervalPracticePoints(elapsedMs: number): number {
  const progress = Math.min(1, Math.max(0, (elapsedMs - 300) / (2000 - 300)));
  return Math.round(1000 - 500 * progress);
}

export function createIntervalPracticeGame(now = () => performance.now()) {
  let hearts = startingHearts;
  let score = 0;
  let attemptOpen = false;
  let elapsedMs = 0;
  let startedAt: number | null = null;
  let paused = false;

  return {
    reset() {
      hearts = startingHearts;
      score = 0;
      attemptOpen = false;
      elapsedMs = 0;
      startedAt = null;
      return { hearts, score };
    },
    openAttempt() {
      attemptOpen = hearts > 0;
      elapsedMs = 0;
      startedAt = attemptOpen && !paused ? now() : null;
    },
    setPaused(value: boolean) {
      if (paused === value) return;
      paused = value;
      if (!attemptOpen) return;
      if (paused && startedAt !== null) {
        elapsedMs += now() - startedAt;
        startedAt = null;
      } else if (!paused) {
        startedAt = now();
      }
    },
    answer(correct: boolean) {
      if (attemptOpen && !paused) {
        if (correct) score += intervalPracticePoints(elapsedMs + (startedAt === null ? 0 : now() - startedAt));
        else hearts--;
        attemptOpen = false;
        startedAt = null;
      }
      return { hearts, score };
    },
  };
}
