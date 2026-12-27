export const APP_VERSION = '0.4.0';

const DEFAULT_SHARE_BASE_URL = 'https://fiafeng.github.io/sudoku-atelier/';

function normalizeBase(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  return text.endsWith('/') ? text : `${text}/`;
}

function configuredShareBase() {
  try {
    return normalizeBase(import.meta.env && import.meta.env.VITE_SHARE_BASE_URL);
  } catch (error) {
    return '';
  }
}

function runtimeShareBase() {
  // H5 部署在别的域名时，分享链接默认指回当前站点。App 和小程序没有
  // 可公开的页面地址，因此仍使用 DEFAULT_SHARE_BASE_URL（或在构建时配置）。
  // #ifdef H5
  if (typeof window !== 'undefined' && window.location && /^https?:$/.test(window.location.protocol)) {
    return normalizeBase(`${window.location.origin}${window.location.pathname.replace(/[^/]*$/, '')}`);
  }
  // #endif
  return '';
}

export const SHARE_BASE_URL = configuredShareBase() || runtimeShareBase() || DEFAULT_SHARE_BASE_URL;
