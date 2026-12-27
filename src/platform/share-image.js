let canSave = false;

// #ifdef H5
canSave = true;
// #endif

export const shareImageCanSave = canSave;

export function svgDataUrl(svg) {
  if (!svg) return '';
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// #ifdef H5
export function svgToPngDataUrl(svg, width, height) {
  return new Promise((resolve, reject) => {
    if (!svg || typeof document === 'undefined' || typeof Image === 'undefined') {
      reject(new Error('当前环境不支持导出图片。'));
      return;
    }
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL('image/png'));
      } catch (error) {
        reject(new Error('图片转换失败。'));
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片转换失败。'));
    };
    image.src = url;
  });
}

export function downloadDataUrl(filename, dataUrl) {
  if (!dataUrl || typeof document === 'undefined') return false;
  try {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  } catch (error) {
    return false;
  }
}
// #endif

// #ifndef H5
export function svgToPngDataUrl() {
  return Promise.reject(new Error('当前环境不支持导出图片。'));
}

export function downloadDataUrl() {
  return false;
}
// #endif
