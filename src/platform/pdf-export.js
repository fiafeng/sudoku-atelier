import { svgToPngDataUrl } from './share-image.js';

// #ifdef H5
export async function downloadPdfFromSvgs(svgs, filename) {
  if (!Array.isArray(svgs) || !svgs.length) throw new Error('没有可导出的 PDF 页面。');
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  pdf.setProperties({ title: '数独工坊题集', creator: '数独工坊' });
  for (let index = 0; index < svgs.length; index += 1) {
    const png = await svgToPngDataUrl(svgs[index], 1191, 1684);
    if (index > 0) pdf.addPage();
    pdf.addImage(png, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
  }
  pdf.save(filename);
  return true;
}
// #endif

// #ifndef H5
export async function downloadPdfFromSvgs() {
  throw new Error('PDF 导出目前仅在 H5 版可用。');
}
// #endif
