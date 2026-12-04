// QR code tools for Nudge: make a QR (SVG) and read one from a camera frame/photo.
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
function svg(text, dark = '#0f1f3a') {
  const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), q = 2; let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * q} ${n + 2 * q}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="${dark}"/></svg>`;
}
function read(imageData) { const r = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'attemptBoth' }); return r ? r.data : null; }
window.NudgeQR = { svg, read };
