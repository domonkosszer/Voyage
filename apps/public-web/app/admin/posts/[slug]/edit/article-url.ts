// Restrict editor and stored Markdown links to non-executable destinations.
export function safeArticleUrl(url: string): boolean {
  if (!url || url !== url.trim() || /[\u0000-\u001f\u007f\\<>]/.test(url)) return false;
  if (/\s/.test(url)) return false;
  if (/^https?:\/\//i.test(url)) {
    try { const parsed = new URL(url); return (parsed.protocol === "https:" || parsed.protocol === "http:") && !!parsed.hostname; } catch { return false; }
  }
  if (/^mailto:/i.test(url)) return /^mailto:[^\s@]+@[^\s@]+$/i.test(url);
  // Keep existing relative Markdown image and article links, but never protocol-relative URLs or other schemes.
  return /^(?:\/(?!\/)|\.\.?\/|#\S|[a-z0-9_-][^:]*)/i.test(url) && !/^[a-z][a-z0-9+.-]*:/i.test(url);
}
