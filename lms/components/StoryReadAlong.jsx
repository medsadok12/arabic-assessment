'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { htmlToText } from '../lib/html-text';
import { readAlongWords } from '../lib/story-read-along';
import { BALANCED_STORY_CSS, prepareBalancedStoryLayout, scrollBalancedActiveWord } from '../lib/story-balanced-layout';
import { createStoryReadingPager, STORY_READING_PAGER_CSS } from '../lib/story-reading-pager';
import { storyReadingStyle, readStoryLearning } from '../lib/story-learning';
import { decorateStoryImageVocabulary } from '../lib/story-image-vocabulary';
import StoryImageVocabulary from './StoryImageVocabulary';
import StorySceneLayers from './StorySceneLayers';

const BLOCK_END = /^(P|DIV|H[1-6]|LI|BLOCKQUOTE)$/;
const MEDIA = 'img,video,audio,iframe,svg,canvas,input,select,textarea,button,table,tbody,thead,tfoot,tr,td,th';
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const CSS = `
  .story-read-word { display:inline-block; position:relative; transform-origin:50% 65%;
    border-radius:.18em; transition:transform 120ms ease,background-color 120ms ease,color 120ms ease; }
  .story-read-word.story-read-current { background:#ffdf83; color:#654100 !important; transform:scale(1.1); z-index:1; }
  .story-read-word.story-read-current * { color:#654100 !important; }
  @media(prefers-reduced-motion:reduce) { .story-read-word { transition:none; } }
`;

// صفحات قريبة فقط: نُحضّر النص الآمن قبل الانتقال بدل إعادة بنائه بعد اللمسة.
const preparedPages = new Map();
let preparedSize=0;
const preparedKey = (html, words, balanced) => JSON.stringify([html,words,balanced]);
function prepareMarkup(html, words, balanced) {
  const key=preparedKey(html,words,balanced);
  if(preparedPages.has(key))return preparedPages.get(key);
  const root=document.createElement('div');root.innerHTML=DOMPurify.sanitize(html || '');
  if(words)wrapReadAlongWords(root,html);
  const learning=readStoryLearning(html);
  if(learning.imageEnabled)decorateStoryImageVocabulary(root,learning.imageVocabulary);
  if(balanced)prepareBalancedStoryLayout(root);
  const clean=root.innerHTML,size=key.length+clean.length;
  if(size<250_000) {
    preparedPages.set(key,clean);preparedSize+=size;
    while(preparedPages.size>18 || preparedSize>1_000_000) {
      const oldest=preparedPages.keys().next().value;
      preparedSize-=oldest.length+preparedPages.get(oldest).length;preparedPages.delete(oldest);
    }
  }
  return clean;
}
export function warmStoryReadingPage(html) {
  if(typeof document!=='undefined')prepareMarkup(html,true,true);
}

/** Preserve the sanitized tree, including partially bold/colored words. Ranges
 * are processed backwards so earlier UTF-16 text offsets remain valid. */
export function wrapReadAlongWords(root, originalHtml) {
  let flattened = '';
  const nodes = [];
  const visit = node => {
    if (node.nodeType === 3) {
      const start = flattened.length;
      flattened += node.nodeValue || '';
      if (flattened.length > start) nodes.push({ node, start, end: flattened.length });
      return;
    }
    if (node.nodeType !== 1) return;
    if (/^(SCRIPT|STYLE)$/.test(node.tagName)) return;
    if (node.tagName === 'BR') { flattened += '\n'; return; }
    Array.from(node.childNodes).forEach(visit);
    if (BLOCK_END.test(node.tagName)) flattened += '\n';
  };
  Array.from(root.childNodes).forEach(visit);
  const words = readAlongWords(flattened);
  const canonical = readAlongWords(htmlToText(originalHtml));
  if (words.length !== canonical.length || words.some((word, i) => word.text !== canonical[i].text)) return false;

  for (const word of [...words].reverse()) {
    const first = nodes.find(part => word.start >= part.start && word.start < part.end);
    const last = nodes.find(part => word.end > part.start && word.end <= part.end);
    if (!first || !last) continue;
    const range = root.ownerDocument.createRange();
    range.setStart(first.node, word.start - first.start);
    range.setEnd(last.node, word.end - last.start);
    if (range.cloneContents().querySelector?.(MEDIA)) continue;
    const common = range.commonAncestorContainer;
    const contents = range.extractContents();
    const span = root.ownerDocument.createElement('span');
    span.className = 'story-read-word';
    span.dataset.storyWord = String(word.index);
    span.appendChild(contents);
    if (common.nodeType === 3 || range.startContainer === common) range.insertNode(span);
    else {
      // After extraction the start branch contains only the original prefix.
      // Insert outside that branch so its font/color cannot leak into the word.
      let branch = range.startContainer;
      while (branch.parentNode && branch.parentNode !== common) branch = branch.parentNode;
      common.insertBefore(span, branch.nextSibling);
    }
  }
  return true;
}

export default function StoryReadAlong({ html, enabled = false, activeWord = -1, balanced = false,
  paged = false, onReadingPager, initialReadingAnchor = 0, style, className,
  imageVocabularyActive = true, imageVocabularyLocked = false, vocabularySound = true, onVocabularyInteract,
  onVocabularyAudioStop, vocabularySeen, resolveAudioSource, ...props }) {
  const rootRef = useRef(null);
  const lastScrollRef = useRef({ clean: null, index: -1 });
  const pagerRef = useRef(null);
  const callbackRef = useRef(onReadingPager);
  const initialAnchorRef = useRef(initialReadingAnchor);
  callbackRef.current = onReadingPager;
  initialAnchorRef.current = initialReadingAnchor;
  const learning=useMemo(()=>readStoryLearning(html),[html]);
  const imageVocabulary=learning.imageEnabled ? learning.imageVocabulary : undefined;
  const imageScene=learning.imageEnabled ? learning.imageScene : undefined;
  const useBalanced = balanced || paged;
  const needsWords = enabled || paged || !!imageVocabulary?.enabled;
  const markupKey = useMemo(() => preparedKey(html,needsWords,useBalanced), [html,needsWords,useBalanced]);
  const [prepared, setPrepared] = useState(() => ({key:markupKey,markup:preparedPages.get(markupKey) ?? null}));
  const clean = prepared.key === markupKey ? prepared.markup : null;
  const fontStyle=useMemo(()=>storyReadingStyle(html),[html]);
  const readingStyle=useMemo(()=>({...style,...fontStyle}),[style,fontStyle]);
  const safeMarkup = useMemo(() => ({ __html: clean || '' }), [clean]);
  useClientLayoutEffect(() => {
    setPrepared({key:markupKey,markup:prepareMarkup(html,needsWords,useBalanced)});
  }, [html, needsWords, useBalanced]);

  useClientLayoutEffect(() => {
    if (!paged || clean === null || !rootRef.current) return;
    const pager = createStoryReadingPager(rootRef.current, {
      initialAnchor: initialAnchorRef.current,
      onChange: controller => callbackRef.current?.(controller),
    });
    pagerRef.current = pager;
    return () => {
      if (pagerRef.current === pager) pagerRef.current = null;
      pager?.destroy();
    };
  }, [clean, paged]);

  useClientLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.querySelectorAll('button[data-story-image-word]').forEach(word => {
      word.disabled = !imageVocabularyActive || imageVocabularyLocked;
      word.setAttribute('aria-disabled', String(word.disabled));
      word.tabIndex = word.disabled ? -1 : 0;
      if (word.disabled) word.setAttribute('aria-pressed', 'false');
    });
    root.dataset.storyVocabularyLocked = String(imageVocabularyLocked);
    root.querySelectorAll('[data-story-word]').forEach(word => {
      word.classList.toggle('story-read-current', enabled && Number(word.dataset.storyWord) === activeWord);
    });
    root.dataset.storyAppliedWord = String(enabled ? activeWord : -1);
    if (useBalanced && enabled && activeWord >= 0 && (lastScrollRef.current.clean !== clean || lastScrollRef.current.index !== activeWord)) {
      if (paged) pagerRef.current?.revealWord(activeWord);
      else scrollBalancedActiveWord(root, root.querySelector(`[data-story-word="${activeWord}"]`));
    }
    lastScrollRef.current = { clean, index: enabled ? activeWord : -1 };
  }); // Reapply after every commit: the flipbook/HTML renderer can replace a text run.

  return (
    <>
      {(enabled || paged) && <style>{CSS}</style>}
      {useBalanced && <style>{BALANCED_STORY_CSS}</style>}
      {paged && <style>{STORY_READING_PAGER_CSS}</style>}
      {clean === null
        ? <div {...props} ref={rootRef} className={[className, useBalanced && 'story-balanced-content', paged && 'story-reading-paged'].filter(Boolean).join(' ') || undefined} data-story-balanced={String(useBalanced)} data-story-paged={String(paged)} data-story-active-word={enabled ? activeWord : -1}
            data-story-read-along={String(enabled)} data-story-markup-ready="false"
            style={{...readingStyle,...(!paged ? {whiteSpace:'pre-line'} : {})}}>{!paged ? htmlToText(html) : null}</div>
        : <div {...props} ref={rootRef} className={[className, useBalanced && 'story-balanced-content', paged && 'story-reading-paged'].filter(Boolean).join(' ') || undefined} data-story-balanced={String(useBalanced)} data-story-paged={String(paged)} data-story-active-word={enabled ? activeWord : -1}
            data-story-read-along={String(enabled)} data-story-markup-ready="true" style={readingStyle} dangerouslySetInnerHTML={safeMarkup} />}
      {clean !== null && imageScene?.enabled ? <StorySceneLayers key={clean} contentRef={rootRef} config={imageScene}
        active={imageVocabularyActive} locked={imageVocabularyLocked} sound={vocabularySound} onInteract={onVocabularyInteract}
        onAudioStop={onVocabularyAudioStop} resolveAudioSource={resolveAudioSource} /> : clean !== null && imageVocabulary?.enabled && <StoryImageVocabulary contentKey={clean}
        contentRef={rootRef} config={imageVocabulary} active={imageVocabularyActive} locked={imageVocabularyLocked}
        sound={vocabularySound} onInteract={onVocabularyInteract}
        onAudioStop={onVocabularyAudioStop} seen={vocabularySeen} resolveAudioSource={resolveAudioSource} />}
    </>
  );
}
