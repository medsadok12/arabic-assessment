import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import StoriesPreview from './StoriesPreview';

const stories = [
  { id: 'bird', slug: 'نور-والعصفور', title: 'نور والعصفور', cover_image_url: '/noor-bird.webp', level: 1 },
  { id: 'words', slug: 'faheem-words', title: 'فهيم وسر الكلمات المفقودة', cover_image_url: 'https://example.org/faheem.webp', level: 2 },
  { id: 'missing', title: 'قصة بلا غلاف', cover_image_url: 'javascript:alert(1)', level: 1 },
];

describe('approved picture-book covers', () => {
  for (const embedded of [false, true]) {
    it(`shows only the title above its artwork with one reader link (${embedded ? 'library' : 'preview'})`, () => {
      const dom = new JSDOM(renderToStaticMarkup(<StoriesPreview stories={stories} ownerId="owner" embedded={embedded} />));
      try {
        const cards = [...dom.window.document.querySelectorAll('article')];
        expect(cards).toHaveLength(stories.length);
        cards.forEach((card, index) => {
          const story = stories[index];
          const link = card.querySelector('a');
          const title = link.querySelector('h3');
          expect(card.querySelectorAll('a')).toHaveLength(1);
          expect(link.getAttribute('href')).toBe(`/library/stories/${encodeURIComponent(story.slug || story.id)}`);
          expect(link.getAttribute('aria-labelledby')).toBe(title.id);
          expect(link.firstElementChild).toBe(title);
          expect(title.textContent).toBe(story.title);
          expect(card.querySelector('button, p')).toBeNull();
          expect(card.textContent.replace('📖', '')).toBe(story.title);
          const image = card.querySelector('img');
          if (index < 2) {
            expect(image.getAttribute('src')).toBe(story.cover_image_url);
            expect(image.getAttribute('alt')).toBe('');
          } else {
            expect(image).toBeNull();
          }
        });
      } finally {
        dom.window.close();
      }
    });
  }
});
