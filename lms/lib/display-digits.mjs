import { displayNumber } from './display-number.js';

// Runs in Next, in assessment, and in each independently served lesson.
// Keep this function self-contained. Private HTML has no external script loader.
export function installDisplayDigits(root, format = displayNumber, live = true) {
  const attrs = ['title','alt','aria-label','aria-valuetext','aria-description','placeholder','label','aria-placeholder'];
  const protectedText = 'script,style,noscript,template,textarea,[contenteditable]:not([contenteditable="false"])';
  const needs = /[\u0660-\u0669\u06f0-\u06f9]/;
  function attribute(el, key) {
    const value = el.getAttribute(key);
    if (value && needs.test(value)) el.setAttribute(key, format(value));
  }
  function visit(node) {
    if (node.nodeType === 3) {
      const parent = node.parentElement;
      if (!parent || !needs.test(node.data) || parent.closest(protectedText)) return;
      // A missing value attribute makes the displayed text the submission value.
      const option = parent.closest('option');
      if (option && !option.hasAttribute('value')) option.value = option.value;
      node.data = format(node.data);
    } else if (node.nodeType === 1) {
      for (const key of attrs) if (node.hasAttribute(key)) attribute(node, key);
    }
  }
  function scan(node) {
    if (node.nodeType !== 1 && node.nodeType !== 3) return;
    visit(node);
    if (node.nodeType === 3) return;
    const walker = node.ownerDocument.createTreeWalker(node, 5); // elements and text
    while (walker.nextNode()) visit(walker.currentNode);
  }
  scan(root);
  if (!live) return;
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') attribute(record.target, record.attributeName);
      else if (record.type === 'characterData') visit(record.target);
      else for (const child of record.addedNodes) scan(child);
    }
  });
  observer.observe(root, {subtree:true, childList:true, characterData:true, attributeFilter:attrs});
  return () => observer.disconnect();
}

// Pass the formatter explicitly so the inline copy needs no module bindings.
export const displayDigitScript = ';(' + installDisplayDigits.toString() + ')(document.documentElement,(' + displayNumber.toString() + '));';
