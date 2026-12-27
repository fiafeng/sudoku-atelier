import { ref } from 'vue';

export function useGameLoading() {
  const generating = ref(false);
  const generationError = ref('');

  function beginGeneration() {
    generating.value = true;
    generationError.value = '';
  }

  function endGeneration() {
    generating.value = false;
  }

  return { generating, generationError, beginGeneration, endGeneration };
}
