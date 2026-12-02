import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import StoryReadAlong, { wrapReadAlongWords } from './StoryReadAlong';

function wrap(html) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const root = dom.window.document.createElement('div');
  root.innerHTML = html;
  const originalText = root.textContent;
  const wrapped = wrapReadAlongWords(root, html);
  return { root, originalText, wrapped };
}

describe('story read-along word wrapping', () => {
  it('keeps every word and mark in order when several words share a text node', () => {
    const { root, originalText, wrapped } = wrap('<p>أَنا أَعيشُ مَعَ عائِلَتي الصَّغيرَةِ.</p>');
    expect(wrapped).toBe(true);
    expect(root.textContent).toBe(originalText);
    expect([...root.querySelectorAll('[data-story-word]')].map(word => word.textContent))
      .toEqual(['أَنا', 'أَعيشُ', 'مَعَ', 'عائِلَتي', 'الصَّغيرَةِ.']);
    expect([...root.querySelectorAll('[data-story-word]')].map(word => word.dataset.storyWord))
      .toEqual(['0', '1', '2', '3', '4']);
  });

  it('keeps one joined word across nested inline fragments and preserves their formatting', () => {
    const { root, originalText } = wrap('<p>أَنا أَعيشُ <strong>مَعَ عا</strong>ئِلَتي.</p>');
    expect(root.textContent).toBe(originalText);
    const family = root.querySelector('[data-story-word="3"]');
    expect(family.textContent).toBe('عائِلَتي.');
    expect(family.querySelector('strong').textContent).toBe('عا');
    expect(family.parentElement.tagName).toBe('P');
    expect(root.querySelector('[data-story-word="2"]').closest('strong')).not.toBe(null);
    expect(root.querySelectorAll('[data-story-word]')).toHaveLength(4);
  });

  it('preserves different inline styles inside the same Arabic word without duplicating it', () => {
    const { root, originalText } = wrap('<p>عا<strong><em>ئِلَ</em></strong><span style="color: red">تي</span> سَعيدَةٌ.</p>');
    expect(root.textContent).toBe(originalText);
    const word = root.querySelector('[data-story-word="0"]');
    expect(word.textContent).toBe('عائِلَتي');
    expect(word.querySelector('strong em').textContent).toBe('ئِلَ');
    expect(word.querySelector('[style]').style.color).toBe('red');
    expect(word.parentElement.tagName).toBe('P');
    expect(root.querySelectorAll('[data-story-word]')).toHaveLength(2);
  });

  it('keeps paragraphs, line breaks, punctuation and pictures in their original positions', () => {
    const html = '<p>أَنا<br>هُنا.</p><p><img src="/story.png" alt="عائلة"> عائِلَتي سَعيدَةٌ.</p>';
    const { root, originalText } = wrap(html);
    expect(root.textContent).toBe(originalText);
    expect(root.querySelectorAll('p')).toHaveLength(2);
    expect(root.querySelectorAll('br')).toHaveLength(1);
    expect(root.querySelector('img').getAttribute('src')).toBe('/story.png');
    expect(root.querySelector('img').closest('[data-story-word]')).toBe(null);
    expect([...root.querySelectorAll('[data-story-word]')].map(word => word.textContent))
      .toEqual(['أَنا', 'هُنا.', 'عائِلَتي', 'سَعيدَةٌ.']);
  });

  it('does not move an image into a highlighted word when author markup splits a token around it', () => {
    const { root, originalText } = wrap('<p>كَلْ<img src="/cat.png">بٌ جَميلٌ.</p>');
    expect(root.textContent).toBe(originalText);
    expect(root.querySelector('img').closest('[data-story-word]')).toBe(null);
    expect(root.querySelector('[data-story-word="0"]')).toBe(null);
    expect(root.querySelector('[data-story-word="1"]').textContent).toBe('جَميلٌ.');
  });
});

describe('story read-along server fallback', () => {
  it('preserves Arabic text and diacritics before client sanitization without exposing raw HTML', () => {
    const html = '<p>أَنا أَعيشُ <strong>مَعَ عائِلَتي</strong>.</p><p>أُحِبُّ أُسْرَتي.</p>';
    const rendered = renderToStaticMarkup(<StoryReadAlong html={html} enabled activeWord={2} />);
    expect(rendered).toContain('أَنا أَعيشُ مَعَ عائِلَتي.\nأُحِبُّ أُسْرَتي.');
    expect(rendered).not.toContain('<strong>');
    expect(rendered).not.toContain('data-story-word=');
  });

  it('never emits story markup, scripts or event handlers on the server', () => {
    const html = '<script>alert(1)</script><img src="bad" onerror="alert(2)"><p>أَنا &lt;مُعَلِّمٌ&gt;</p>';
    const rendered = renderToStaticMarkup(<StoryReadAlong html={html} enabled activeWord={0} />);
    expect(rendered).toContain('أَنا &lt;مُعَلِّمٌ&gt;');
    expect(rendered).not.toContain('<img');
    expect(rendered).not.toContain('alert(');
    expect(rendered).not.toContain('onerror');
  });

  it('keeps the ordinary reader unchanged when alignment is disabled or unavailable', () => {
    const rendered = renderToStaticMarkup(<StoryReadAlong html="<p>نَصٌّ عَرَبِيٌّ.</p>" style={{ flex: 1 }} />);
    expect(rendered).toContain('نَصٌّ عَرَبِيٌّ.');
    expect(rendered).toContain('flex:1');
    expect(rendered).not.toContain('<style>');
    expect(rendered).not.toContain('data-story-word=');
  });
});
