// Browser safety headers, added to every answer the shop gives.
// They tell the browser: never show this shop inside another website, only run scripts from places we list,
// never send form data to another site, and do not guess file types.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com", // the scanner and Excel reader load from these two
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://api.qrserver.com", // the QR code picture
  "media-src 'self' blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export function secure(res) {
  const h = new Headers(res.headers), ct = h.get("Content-Type") || "";
  h.set("X-Content-Type-Options", "nosniff");
  h.set("X-Frame-Options", "DENY");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  h.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=(), payment=()"); // the camera is used to scan barcodes
  h.set("Strict-Transport-Security", "max-age=31536000");
  if (/text\/html/i.test(ct)) h.set("Content-Security-Policy", CSP); // pages only (a PDF viewer needs to be left alone)
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
