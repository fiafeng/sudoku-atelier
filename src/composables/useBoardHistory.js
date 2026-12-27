export function useBoardHistory(state, options) {
  const opts = options || {};
  const max = Number.isInteger(opts.max) && opts.max > 0 ? opts.max : 80;
  const afterChange = typeof opts.afterChange === 'function' ? opts.afterChange : () => {};

  function snapshot() {
    return { values: state.values.slice(), notes: state.notes.slice() };
  }

  function pushSnapshot(before) {
    state.history.push(before || snapshot());
    if (state.history.length > max) state.history.shift();
    state.future = [];
  }

  function addHistory() {
    pushSnapshot(snapshot());
  }

  function undo() {
    if (!state.history.length) return false;
    state.future.push(snapshot());
    const previous = state.history.pop();
    state.values = previous.values.slice();
    state.notes = previous.notes.slice();
    state.revealed = false;
    afterChange('undo');
    return true;
  }

  function redo() {
    if (!state.future.length) return false;
    state.history.push(snapshot());
    const next = state.future.pop();
    state.values = next.values.slice();
    state.notes = next.notes.slice();
    state.revealed = false;
    afterChange('redo');
    return true;
  }

  return { snapshot, pushSnapshot, addHistory, undo, redo };
}
