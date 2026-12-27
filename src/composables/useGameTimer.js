export function useGameTimer(options) {
  const opts = options || {};
  const state = opts.state;
  const generating = opts.generating;
  const onTick = typeof opts.onTick === 'function' ? opts.onTick : null;
  let clockLast = Date.now();
  let timerHandle = null;
  let pageVisible = true;
  let lastTimerSaveAt = Date.now();

  function isRunning() {
    return Boolean(
      state.hasGame
      && pageVisible
      && !state.paused
      && !state.solved
      && !state.revealed
      && !(generating && generating.value),
    );
  }

  function advanceClock() {
    const now = Date.now();
    const delta = (now - clockLast) / 1000;
    clockLast = now;
    if (!Number.isFinite(delta) || delta <= 0) return;
    if (isRunning()) {
      state.elapsed += Math.min(delta, 5);
    }
  }

  function tickClock() {
    advanceClock();
    if (state.hasGame && isRunning() && onTick) {
      const now = Date.now();
      if (now - lastTimerSaveAt > 5000) onTick();
    }
  }

  function startTimer() {
    if (timerHandle) return;
    timerHandle = setInterval(tickClock, 500);
  }

  function stopTimer() {
    if (!timerHandle) return;
    clearInterval(timerHandle);
    timerHandle = null;
  }

  function markSaved() {
    lastTimerSaveAt = Date.now();
  }

  function resetClock() {
    const now = Date.now();
    clockLast = now;
    lastTimerSaveAt = now;
  }

  function setPageVisible(visible) {
    pageVisible = Boolean(visible);
    if (pageVisible) clockLast = Date.now();
  }

  return {
    isRunning,
    advanceClock,
    startTimer,
    stopTimer,
    markSaved,
    resetClock,
    setPageVisible,
  };
}
