// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStoryReadAlong } from './use-story-read-along';

const firstText = 'أَنا أَعيشُ';
const firstSource = 'https://example.test/page-0.mp3';
const timings = [{ index: 0, start: 0.2, end: 0.5 }, { index: 1, start: 0.6, end: 1 }];
let host, root, pending;

function Harness(props) {
  const read = useStoryReadAlong(props);
  return <output data-enabled={String(read.enabledFor(0))}>{JSON.stringify(read.timingsFor(0))}</output>;
}
function props(overrides = {}) {
  return { storyId: 'story-one', pages: [`<p>${firstText}</p>`, '<p>هُنا</p>', '<p>غَدًا</p>'],
    pageAudio: [firstSource, 'https://example.test/page-1.mp3', 'https://example.test/page-2.mp3'],
    visiblePages: [0], ...overrides };
}
async function respond(request, data) {
  await act(async () => { request.resolve({ ok: true, json: async () => data }); });
}
const response = overrides => ({ enabled: true, source: firstSource, text: firstText, timings, ...overrides });

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  pending = [];
  vi.stubGlobal('fetch', vi.fn((url, options) => new Promise(resolve => pending.push({ url, options, resolve }))));
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('story read-along timing requests', () => {
  it('reuses verified timings when moving forward and back, without extra recognition requests',async()=>{
    const original=props();
    act(()=>root.render(<Harness {...original}/>));
    await respond(pending[0],response());
    await respond(pending[1],response({source:original.pageAudio[1],text:'هُنا'}));
    act(()=>root.render(<Harness {...original} visiblePages={[1]}/>));
    expect(pending).toHaveLength(3);
    expect(pending[2].url).toContain('page=2');
    await respond(pending[2],response({source:original.pageAudio[2],text:'غَدًا'}));
    act(()=>root.render(<Harness {...original} visiblePages={[0]}/>));
    expect(pending).toHaveLength(3);
    expect(host.querySelector('output').dataset.enabled).toBe('true');
  });
  it('requests visible pages before the immediate successor and never fetches the whole story', async () => {
    act(() => root.render(<Harness {...props()} />));
    expect(pending).toHaveLength(1);
    expect(pending[0].url).toContain('page=0');
    await respond(pending[0], response());
    expect(host.querySelector('output').dataset.enabled).toBe('true');
    expect(pending).toHaveLength(2);
    expect(pending[1].url).toContain('page=1');
    await respond(pending[1], response({ source: 'https://example.test/page-1.mp3', text: 'هُنا' }));
    expect(pending).toHaveLength(2);
  });

  it('refuses stale audio or changed story wording instead of highlighting an unrelated word', async () => {
    act(() => root.render(<Harness {...props({ pages: [`<p>${firstText}</p>`], pageAudio: [firstSource] })} />));
    await respond(pending[0], response({ source: 'https://example.test/old.mp3' }));
    expect(host.querySelector('output').dataset.enabled).toBe('false');
    act(() => root.render(<Harness {...props({ pages: ['<p>أَنا هُنا</p>'], pageAudio: [firstSource] })} />));
    await respond(pending[1], response());
    expect(host.querySelector('output').dataset.enabled).toBe('false');
    expect(host.querySelector('output').textContent).toBe('[]');
  });

  it('clears cached boundaries immediately when a page recording changes and ignores its old request', async () => {
    const old = props({ pages: [`<p>${firstText}</p>`], pageAudio: [firstSource] });
    act(() => root.render(<Harness {...old} />));
    const oldRequest = pending[0];
    const changedSource = 'https://example.test/new.mp3';
    act(() => root.render(<Harness {...old} pageAudio={[changedSource]} />));
    expect(oldRequest.options.signal.aborted).toBe(true);
    await respond(oldRequest, response());
    expect(host.querySelector('output').dataset.enabled).toBe('false');
    await respond(pending[1], response({ source: changedSource }));
    expect(host.querySelector('output').dataset.enabled).toBe('true');
  });

  it('disables the effect immediately from teacher controls and refetches when enabled again', async () => {
    act(() => root.render(<Harness {...props({ pages: [`<p>${firstText}</p>`], pageAudio: [firstSource] })} />));
    await respond(pending[0], response());
    expect(host.querySelector('output').dataset.enabled).toBe('true');
    act(() => window.dispatchEvent(new CustomEvent('aarem:story-read-along-changed', {
      detail: { storyId: 'story-one', enabled: false },
    })));
    expect(host.querySelector('output').dataset.enabled).toBe('false');
    expect(pending).toHaveLength(1);
    act(() => window.dispatchEvent(new CustomEvent('aarem:story-read-along-changed', {
      detail: { storyId: 'story-one', enabled: true },
    })));
    expect(pending).toHaveLength(2);
    await respond(pending[1], response());
    expect(host.querySelector('output').dataset.enabled).toBe('true');
  });

  it('carries the public share authorization without changing the requested audio source', () => {
    act(() => root.render(<Harness {...props({ shareToken: 'token/+', pages: [`<p>${firstText}</p>`], pageAudio: [firstSource] })} />));
    expect(pending[0].url).toBe('/api/stories/story-one/read-along?page=0&share=token%2F%2B');
    expect(pending[0].options.credentials).toBe('same-origin');
    expect(pending[0].options.cache).toBe('no-store');
  });
});
