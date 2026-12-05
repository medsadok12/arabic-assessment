'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { imageVocabularyItems, storyImageTargetRect, storyVocabularyWordVisible } from '../lib/story-image-vocabulary';
import { useStoryWordAudio } from '../lib/use-story-word-audio';

export const STORY_IMAGE_VOCABULARY_CSS = `
  button.story-image-word{font:inherit;line-height:inherit;color:#765307;background:transparent;border:0;padding:0;
    margin:0;vertical-align:baseline;letter-spacing:inherit;text-align:inherit;cursor:pointer;
    text-decoration:underline dotted;text-decoration-thickness:2px;text-underline-offset:.2em;
    -webkit-tap-highlight-color:transparent;}
  button.story-image-word[aria-pressed="true"]{background:#ffdf83;color:#654100;}
  button.story-image-word:focus-visible{outline:2px solid #1A2B4A;outline-offset:3px;}
  .story-image-vocabulary-layer{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:visible;}
  .story-image-vocabulary-ring{position:absolute;box-sizing:border-box;border:4px solid #E8B84B;
    border-radius:50%;box-shadow:0 0 0 2px #fffdf5,0 0 0 3px #654100;transform:translate(-50%,-50%);}
  .story-image-vocabulary-hand{position:absolute;transform:translate(-44.097222%,-93.055556%);}
  .story-image-vocabulary-hand img{display:block;width:100%;height:100%;object-fit:contain;}
  .story-image-vocabulary-hint{position:absolute;transform:translateX(-50%);padding:3px 8px;
    background:#fffdf5;color:#765307;border-radius:6px;font:700 12px/1.5 Cairo,Tajawal,sans-serif;
    white-space:nowrap;}
  .story-image-vocabulary-error{position:absolute;bottom:4px;left:12px;right:12px;margin:0;padding:5px 8px;
    border-radius:8px;background:#fffdf5;color:#1A2B4A;text-align:center;font:700 14px/1.6 Cairo,Tajawal,sans-serif;}
`;

const sameBox = (a,b) => a === b || (!!a && !!b && a.targetId === b.targetId && ['left','top','width','height'].every(key=>Math.abs(a[key]-b[key])<.1));

export default function StoryImageVocabulary({ contentRef, contentKey, config, active = true, sound = true,
  onInteract, onAudioStop, seen, resolveAudioSource }) {
  const items = useMemo(() => imageVocabularyItems(config), [config]);
  const enabled = !!(active && config?.enabled && items.length);
  const layerRef = useRef(null), handRef = useRef(null), localSeen = useRef(new Set());
  const interactRef = useRef(onInteract); interactRef.current = onInteract;
  const { play, stop, failed, playingId } = useStoryWordAudio({
    enabled: enabled && sound && config?.audioEnabled !== false,
    resolveAudioSource,
  });
  const playRef = useRef(play); playRef.current = play;
  const stopRef = useRef(stop); stopRef.current = stop;
  const [ring, setRing] = useState(null), [hand, setHand] = useState(null);

  useEffect(() => {
    onAudioStop?.(stop);
    return () => onAudioStop?.(null);
  }, [onAudioStop,stop]);

  useEffect(() => {
    const root = contentRef.current, layer = layerRef.current;
    setRing(null); setHand(null);
    if (!enabled || !root || !layer) return;
    const view = root.ownerDocument.defaultView;
    const picture = root.querySelector('.story-page-illustrations img') || root.querySelector('img');
    if (!picture) return;
    const handImage = handRef.current;
    const seenWords = seen || localSeen.current;
    const timers = new Set();
    let disposed = false, selection = null, selectionVersion = 0, guideVersion = 0, motion;
    let guideStarted = false, guideArrived = false;
    let geometryKey;
    let part = root.querySelector('.story-page-reading')?.dataset.readingPart;
    const schedule = (fn,delay) => {
      const timer = setTimeout(() => { timers.delete(timer); if (!disposed) fn(); },delay);
      timers.add(timer); return timer;
    };
    const clearPressed = () => root.querySelectorAll('[data-story-image-word]').forEach(button => {
      button.setAttribute('aria-pressed','false');
    });
    const localPoint = (x,y) => {
      const box = layer.getBoundingClientRect();
      const scaleX = layer.offsetWidth > 0 ? box.width / layer.offsetWidth : 1;
      const scaleY = layer.offsetHeight > 0 ? box.height / layer.offsetHeight : 1;
      return { left:(x-box.left)/(scaleX || 1),top:(y-box.top)/(scaleY || 1),scaleX:scaleX || 1,scaleY:scaleY || 1 };
    };
    const positionRing = item => {
      if (!item || config.highlightEnabled === false || item.highlightEnabled === false) return null;
      const box = picture.getBoundingClientRect();
      const target = storyImageTargetRect(box,picture.naturalWidth,picture.naturalHeight,item);
      if (!target) return null;
      const point = localPoint(target.left,target.top);
      return { targetId:item.id,left:point.left,top:point.top,width:target.width/point.scaleX,height:target.height/point.scaleY };
    };
    const buttons = () => [...root.querySelectorAll('button[data-story-image-word]')];
    const visibleButton = id => buttons().find(button=>button.dataset.storyImageWord===id && storyVocabularyWordVisible(button,root));
    const showTarget = item => {
      const version = ++selectionVersion;
      selection = item;
      clearPressed();
      buttons().filter(button=>button.dataset.storyImageWord===item.id).forEach(button=>button.setAttribute('aria-pressed','true'));
      setRing(positionRing(item));
      schedule(() => {
        if (version !== selectionVersion) return;
        selection = null; clearPressed(); setRing(null);
      },2200);
    };
    const cancelGuide = () => {
      guideVersion += 1;
      motion?.cancel(); motion = null;
      setHand(null);
    };
    const click = event => {
      const button = event.target.closest?.('button[data-story-image-word]');
      if (!button || !root.contains(button)) return;
      const item = items.find(item=>item.id===button.dataset.storyImageWord);
      if (!item || !storyVocabularyWordVisible(button,root)) return;
      event.preventDefault(); event.stopPropagation();
      cancelGuide(); interactRef.current?.(); showTarget(item); playRef.current(item);
    };
    const positionHand = button => {
      let box = button.getBoundingClientRect();
      const range = root.ownerDocument.createRange();
      range.selectNodeContents(button);
      const textBox = range.getBoundingClientRect?.();
      if (textBox?.width > 0 && textBox?.height > 0) box = textBox;
      const point = localPoint(box.left + box.width/2,box.top + 2);
      return { left:point.left,top:point.top,size:64 };
    };
    const guide = () => {
      if (guideStarted || config.handEnabled === false || !config.handImageUrl || seenWords.has('story-image-vocabulary-hand')) return;
      if (!picture.complete || !(picture.naturalWidth > 0) || !handRef.current?.complete || !(handRef.current.naturalWidth > 0)) return;
      if (!(picture.getBoundingClientRect().width > 0 && picture.getBoundingClientRect().height > 0)) return;
      const button = buttons().find(button=>storyVocabularyWordVisible(button,root));
      const item = items.find(item=>item.id===button?.dataset.storyImageWord);
      if (!button || !item) return;
      guideStarted = true; guideArrived = false;
      const version = ++guideVersion;
      seenWords.add('story-image-vocabulary-hand');
      setHand(positionHand(button));
      const arrive = () => {
        if (version !== guideVersion || disposed || guideArrived) return;
        guideArrived = true; showTarget(item);
        schedule(() => { if (version===guideVersion) setHand(null); },220);
      };
      // React places the hand at its exact endpoint before this inner-only motion.
      schedule(() => {
        if (version !== guideVersion) return;
        const sprite = handRef.current;
        const reduced = view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (!sprite || reduced || typeof sprite.animate !== 'function') { arrive(); return; }
        motion = sprite.animate([{transform:'translateY(-14px)'},{transform:'translateY(0)'}],
          {duration:850,easing:'ease-in-out',fill:'both'});
        motion.finished.then(arrive).catch(()=>{});
        schedule(arrive,1000);
      },30);
    };
    const measure = () => {
      if (disposed) return;
      const contentBox = root.getBoundingClientRect(), pictureBox = picture.getBoundingClientRect();
      const nextGeometry = [contentBox.left,contentBox.top,contentBox.width,contentBox.height,
        pictureBox.left,pictureBox.top,pictureBox.width,pictureBox.height].join(',');
      if (geometryKey !== undefined && nextGeometry !== geometryKey) cancelGuide();
      geometryKey = nextGeometry;
      const nextPart = root.querySelector('.story-page-reading')?.dataset.readingPart;
      if (nextPart !== part) {
        part = nextPart; cancelGuide(); selectionVersion += 1; selection=null;
        clearPressed(); setRing(null); stopRef.current();
      }
      if (selection) {
        if (!visibleButton(selection.id)) { selectionVersion += 1; selection=null; clearPressed(); setRing(null); }
        else setRing(previous => { const next = positionRing(selection); return sameBox(previous,next) ? previous : next; });
      }
      guide();
    };
    const resized = () => { cancelGuide(); measure(); };
    root.addEventListener('click',click);
    picture.addEventListener('load',measure);
    handImage?.addEventListener('load',measure);
    view?.addEventListener('resize',resized);
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    resize?.observe(root); resize?.observe(picture);
    const mutations = typeof MutationObserver !== 'undefined' ? new MutationObserver(measure) : null;
    mutations?.observe(root,{subtree:true,attributes:true,attributeFilter:['style','data-reading-part','hidden','aria-hidden']});
    measure(); schedule(measure,250);
    return () => {
      disposed = true; guideVersion += 1; selectionVersion += 1;
      timers.forEach(clearTimeout); motion?.cancel(); clearPressed(); stopRef.current();
      root.removeEventListener('click',click); picture.removeEventListener('load',measure);
      handImage?.removeEventListener('load',measure); view?.removeEventListener('resize',resized);
      resize?.disconnect(); mutations?.disconnect();
    };
  }, [contentRef,contentKey,config,enabled,items,seen]);

  if (!enabled) return null;
  return <>
    <style>{STORY_IMAGE_VOCABULARY_CSS}</style>
    <div ref={layerRef} className="story-image-vocabulary-layer" data-story-image-vocabulary
      data-story-image-playing={playingId || undefined} data-story-word-audio-playing={playingId || undefined} aria-hidden={failed ? undefined : true}>
      {ring && <span className="story-image-vocabulary-ring" data-story-image-ring data-story-image-target={ring.targetId}
        style={{left:ring.left,top:ring.top,width:ring.width,height:ring.height}} />}
      {config.handEnabled !== false && config.handImageUrl && <span className="story-image-vocabulary-hand"
        style={{left:hand?.left || 0,top:hand?.top || 0,width:64,height:64,visibility:hand ? 'visible' : 'hidden'}}>
        <img ref={handRef} src={config.handImageUrl} alt="" width="144" height="144" draggable="false" />
      </span>}
      {hand && <span className="story-image-vocabulary-hint" style={{left:hand.left,top:Math.max(0,hand.top-85)}}>المس الكلمة الملوّنة</span>}
      {failed && <p className="story-image-vocabulary-error" role="status">المس الكلمة مرة أخرى لسماع اسمها.</p>}
    </div>
  </>;
}
