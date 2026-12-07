// Teacher uploads are saved as data URLs, but media-src permits blob: and not
// data:. Preview the same bytes through a temporary URL without changing what
// is submitted to storage or weakening the site's content security policy.
export function createAudioPreview(src) {
  const empty = { url: undefined, dispose() {} };
  if (!src) return empty;
  if (!src.startsWith('data:')) return { url: src, dispose() {} };
  const match = /^data:(audio\/[^;,]+)(?:;[^,]*)?;base64,([\s\S]+)$/i.exec(src);
  if (!match) return empty;
  try {
    const binary = atob(match[2]);
    if (!binary.length) return empty;
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: match[1] }));
    let disposed = false;
    return {
      url,
      dispose() {
        if (disposed) return;
        disposed = true;
        URL.revokeObjectURL(url);
      },
    };
  } catch { return empty; }
}
