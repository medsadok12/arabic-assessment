// قناع لمس صغير من شفافية العنصر نفسه؛ لا يجعل المستطيل المحيط به هدفًا للمس.
export function createStoryLiftAlphaMask(image, maxSize = 512) {
  if (!image?.complete || !(image.naturalWidth > 0 && image.naturalHeight > 0)) throw new Error('صورة العنصر غير جاهزة');
  const limit = Math.max(1, Math.min(512, Number(maxSize) || 512));
  const scale = Math.min(1, limit / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = image.ownerDocument.createElement('canvas');
  canvas.width = width; canvas.height = height;
  try {
    const context = canvas.getContext('2d', { willReadFrequently:true });
    if (!context) throw new Error('تعذّر تجهيز لمس العنصر');
    context.drawImage(image, 0, 0, width, height);
    const rgba = context.getImageData(0, 0, width, height).data;
    if (rgba.length !== width * height * 4) throw new Error('قناع العنصر غير مكتمل');
    const alpha = new Uint8Array(width * height);
    for (let index = 0; index < alpha.length; index += 1) alpha[index] = rgba[index * 4 + 3];
    return { width, height, alpha };
  } finally {
    canvas.width = 0; canvas.height = 0;
  }
}

// المستطيل هنا هو مستطيل الصورة بعد التكبير؛ لذلك تبقى الأطراف المكبّرة قابلة للمس.
export function storyLiftAlphaHit(mask, rect, clientX, clientY, threshold = 32) {
  if (!mask?.alpha || !(rect?.width > 0 && rect?.height > 0)
    || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return false;
  const x = (clientX - rect.left) / rect.width, y = (clientY - rect.top) / rect.height;
  if (!(x >= 0 && x < 1 && y >= 0 && y < 1)) return false;
  const index = Math.floor(y * mask.height) * mask.width + Math.floor(x * mask.width);
  return mask.alpha[index] > threshold;
}

// ترتيب المرشحين من الخلف إلى الأمام. العنصر المعطّل يحجب ما وراءه، ولا يختار عنصرًا مخفيًا.
export function pickStoryLiftTarget(candidates, clientX, clientY) {
  for (let index = candidates.length - 1; index >= 0; index -= 1) {
    const candidate = candidates[index];
    if (!storyLiftAlphaHit(candidate.mask, candidate.rect, clientX, clientY)) continue;
    return candidate.enabled === false ? null : candidate.id;
  }
  return null;
}

// تتحرّك أجزاء الجسم مع أصلها، بينما يمكن اختيار الجزء وحده أيضًا.
export function storyLiftMotionItem(item, selectedId, sprites) {
  if (!item || !selectedId) return null;
  const byId = new Map(sprites.map(sprite => [sprite.id, sprite]));
  const selected = byId.get(selectedId);
  if (!selected || selected.liftEnabled === false) return null;
  const visited = new Set();
  let current = item;
  while (current && !visited.has(current.id)) {
    if (current.id === selectedId) return selected;
    visited.add(current.id);
    current = byId.get(current.liftParentId);
  }
  return null;
}
