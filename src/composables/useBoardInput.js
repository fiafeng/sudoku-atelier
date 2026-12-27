import * as Game from '../core/game-api.js';

export function useBoardInput(options) {
  const opts = options || {};
  const {
    state,
    prefs,
    canInput,
    editableSelection,
    canErase,
    addHistory,
    updateSolved,
    saveGame,
    persistPrefs,
    toast,
  } = opts;

  function inputDigit(digit) {
    if (!canInput.value) return;
    const targets = editableSelection.value;
    if (!targets.length) {
      if (state.selected >= 0 && state.puzzle[state.selected] !== 0) toast('已知数字不能修改。');
      else toast('先选择一个空格。');
      return;
    }
    if (state.notesMode) {
      const noteTargets = targets.filter((index) => state.values[index] === 0);
      if (!noteTargets.length) {
        toast('笔记模式下请选择空格。');
        return;
      }
      const bit = 1 << (digit - 1);
      const allHave = noteTargets.every((index) => (state.notes[index] & bit) !== 0);
      addHistory();
      for (const index of noteTargets) {
        if (allHave) state.notes[index] &= ~bit;
        else state.notes[index] |= bit;
      }
      saveGame();
      return;
    }

    const changing = targets.filter((index) => (
      state.values[index] !== digit || state.notes[index] !== 0
    ));
    if (!changing.length) return;
    addHistory();
    const placed = [];
    for (const index of changing) {
      if (state.values[index] !== digit) {
        if (digit !== state.solution[index]) state.mistakes += 1;
        state.values[index] = digit;
        placed.push({ index, digit });
      }
      state.notes[index] = 0;
    }
    if (prefs.autoClean && placed.length) {
      try {
        Game.pruneNotes(state.notes, state.values, state.rules, placed);
      } catch (error) {
        // Keep editing available if a custom rule cannot be pruned.
      }
    }
    updateSolved(true);
    saveGame();
  }

  function eraseSelected() {
    if (!canErase.value) return;
    const targets = editableSelection.value.filter((index) => (
      state.values[index] !== 0 || state.notes[index] !== 0
    ));
    if (!targets.length) return;
    addHistory();
    for (const index of targets) {
      state.values[index] = 0;
      state.notes[index] = 0;
    }
    updateSolved(false);
    saveGame();
  }

  function toggleNotesMode() {
    if (!canInput.value) return;
    state.notesMode = !state.notesMode;
    if (state.notesMode && prefs.autoCandidates) {
      prefs.autoCandidates = false;
      persistPrefs();
    }
  }

  return { inputDigit, eraseSelected, toggleNotesMode };
}
