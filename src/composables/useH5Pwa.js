import { onMounted, onUnmounted, ref } from 'vue';

/**
 * H5 PWA 安装与更新提示。
 * - beforeinstallprompt 可用时暴露 installAvailable。
 * - 首次安装不提示更新；之后 Service Worker 控制权变化时提示刷新。
 */
export function useH5Pwa() {
  const installAvailable = ref(false);
  const updateReady = ref(false);

  // #ifdef H5
  let installPrompt = null;
  let registration = null;
  let hadController = false;

  const onBeforeInstallPrompt = (event) => {
    event.preventDefault();
    installPrompt = event;
    installAvailable.value = true;
  };

  const onAppInstalled = () => {
    installPrompt = null;
    installAvailable.value = false;
  };

  const onControllerChange = () => {
    if (hadController) updateReady.value = true;
  };

  function checkForUpdate() {
    if (!registration) return;
    registration.update().catch(() => {
      // 离线或网络异常时忽略更新检查。
    });
  }

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') checkForUpdate();
  };

  onMounted(() => {
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('focus', checkForUpdate);
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    navigator.serviceWorker.register('./sw.js').then((registered) => {
      registration = registered;
      if (registration.waiting && hadController) updateReady.value = true;
      checkForUpdate();
    }).catch(() => {
      // 离线能力是增强项；注册失败不影响正常使用。
    });
  });

  onUnmounted(() => {
    window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.removeEventListener('appinstalled', onAppInstalled);
    window.removeEventListener('focus', checkForUpdate);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    }
  });
  // #endif

  async function install() {
    // #ifdef H5
    if (!installPrompt) return false;
    try {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      installPrompt = null;
      installAvailable.value = false;
      return Boolean(choice && choice.outcome === 'accepted');
    } catch (error) {
      installPrompt = null;
      installAvailable.value = false;
      return false;
    }
    // #endif
    return false;
  }

  function applyUpdate() {
    // #ifdef H5
    window.location.reload();
    // #endif
  }

  return {
    installAvailable,
    updateReady,
    install,
    applyUpdate,
  };
}
