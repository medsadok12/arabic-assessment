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

// مناطق مرسومة على الأجزاء الظاهرة فعلًا، مستقلة عن مستطيل الصورة وعن قصاصة الحركة.
// كل نقطة بنسبة مئوية من المشهد الأصلي؛ الثقوب تستثني الأجسام التي تحجب السطح.
export function normalizeStoryHitRegions(value) {
  const polygon = points => {
    const result = (Array.isArray(points) ? points : []).slice(0, 512)
      .filter(point => Array.isArray(point) && point.length >= 2
        && point.slice(0, 2).every(number => typeof number === 'number' && Number.isFinite(number) && number >= 0 && number <= 100))
      .map(point => point.slice(0, 2));
    return result.length >= 3 ? result : null;
  };
  return (Array.isArray(value) ? value : []).slice(0, 32).flatMap(region => {
    const points = polygon(region?.points);
    return points ? [{ points, holes:(Array.isArray(region.holes) ? region.holes : []).slice(0, 32).map(polygon).filter(Boolean) }] : [];
  });
}

export function createStoryRegionAlphaMask(regions, naturalWidth = 4, naturalHeight = 3, maxSize = 512) {
  const normalized = normalizeStoryHitRegions(regions);
  if (!normalized.length || !(naturalWidth > 0 && naturalHeight > 0)) return null;
  const limit = Math.max(1, Math.min(512, Number(maxSize) || 512));
  const scale = limit / Math.max(naturalWidth, naturalHeight);
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));
  const alpha = new Uint8Array(width * height);
  const spans = (points, y) => {
    const intersections = [];
    for (let index = 0, previous = points.length - 1; index < points.length; previous = index++) {
      const [x1, y1] = points[previous], [x2, y2] = points[index];
      if ((y1 > y) !== (y2 > y)) intersections.push(x1 + (y-y1)*(x2-x1)/(y2-y1));
    }
    intersections.sort((a,b) => a-b);
    const result = [];
    for (let index = 0; index + 1 < intersections.length; index += 2)
      result.push([Math.max(0, Math.ceil(intersections[index]/100*width-.5)), Math.min(width, Math.ceil(intersections[index+1]/100*width-.5))]);
    return result;
  };
  for (const region of normalized) {
    const row = new Uint8Array(width);
    for (let y = 0; y < height; y += 1) {
      row.fill(0);
      const ordinate = (y+.5)/height*100;
      for (const [start,end] of spans(region.points,ordinate)) row.fill(255,start,end);
      for (const hole of region.holes) for (const [start,end] of spans(hole,ordinate)) row.fill(0,start,end);
      for (let x = 0; x < width; x += 1) if (row[x]) alpha[y*width+x] = 255;
    }
  }
  return {width,height,alpha};
}

// القصاصات المرئية المحددة أولى من السطوح الواسعة. لا يحجب قناع الزينة الثابت
// منطقةً دلالية رُسمت على بكسلات مرئية؛ أما العنصر المعطل نفسه فيظل حاجبًا.
export function pickStoryVocabularyTarget(sprites, regions, clientX, clientY) {
  const semanticIds = new Set(regions.map(item => item.id));
  for (let index = sprites.length - 1; index >= 0; index -= 1) {
    const candidate = sprites[index];
    if (!storyLiftAlphaHit(candidate.mask,candidate.rect,clientX,clientY)) continue;
    if (candidate.static) break;
    if (semanticIds.has(candidate.id)) continue;
    return candidate.enabled === false ? null : candidate.id;
  }
  const ordered = regions.map((item,index) => ({...item,index})).sort((a,b) =>
    (Number(a.hitPriority) || 0)-(Number(b.hitPriority) || 0) || a.index-b.index);
  return pickStoryLiftTarget(ordered,clientX,clientY);
}

// تتحرّك أجزاء الجسم مع أصلها، بينما يمكن اختيار الجزء وحده أيضًا.
export function storyLiftMotionItem(item, selectedId, sprites) {
  if (!item || !selectedId) return null;
  const byId = new Map(sprites.map(sprite => [sprite.id, sprite]));
  const selected = byId.get(selectedId);
  if (!selected || selected.liftEnabled === false || selected.recognitionOnly) return null;
  const visited = new Set();
  let current = item;
  while (current && !visited.has(current.id)) {
    if (current.id === selectedId) return selected;
    visited.add(current.id);
    current = byId.get(current.liftParentId);
  }
  return null;
}
