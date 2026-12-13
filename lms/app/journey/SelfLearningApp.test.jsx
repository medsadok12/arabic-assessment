// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import SelfLearningApp from './SelfLearningApp';
import {
  applySelfAction, freshSelfState, publicSelfSession, publicPreparedNextSession, selfProgress, validateSelfAction,
} from '../../lib/self-learning-state';

vi.mock('next/link', () => ({ default: ({ href, children, ...props }) => <a href={href} {...props}>{children}</a> }));
vi.mock('../library/games/picture-quest/topics/JourneyArt', () => ({ default: () => <span aria-hidden="true"/> }));
vi.mock('./use-journey', () => ({ default: () => useMockJourney() }));

const identity = { id: '11111111-1111-4111-8111-111111111111', role: 'student', name: 'طفل تجريبي', preview: false };
const targetName = 'بَابٌ';
let root, catalog, state, send, publish, responseGate, lastError;
let audios, nextPlayError;
class ControlledAudio {
  constructor(src) { this.src = src; this.paused = true; this.ended = false; this.currentTime = 0; audios.push(this); }
  play = vi.fn(async () => {
    const error = nextPlayError; nextPlayError = null;
    if (error) throw error;
    this.paused = false; this.onplaying?.();
  });
  pause = vi.fn(() => { this.paused = true; this.onpause?.(); });
  removeAttribute = vi.fn(name => { if (name === 'src') this.src = ''; });
  load = vi.fn();
  finish() { this.currentTime = 2; this.ended = true; this.paused = true; this.onended?.(); }
  fail() { this.onerror?.(new Event('error')); }
}
function currentSession() { return state.sessions.find(item => item.id === state.activeSessionId); }
function currentRecord() { return currentSession().steps.at(-1); }
function envelope() {
  const session = publicSelfSession(currentSession(), catalog);
  return {
    identity, settings: { enabled: true, soundEnabled: true, imageEnabled: true, motionEnabled: false, mascotEnabled: false },
    catalog: { modules: catalog.modules.map(item => ({ ...item, unlocked: true, available: true })), activities: [], sources: [], gaps: [] },
    recommendations: [{ moduleId: 'home' }],
    state: { version: 'one', session, preparedNext: publicPreparedNextSession(currentSession(), catalog), progress: selfProgress(state, catalog) },
  };
}
function useMockJourney() {
  const [data, setData] = useState(envelope());
  publish = setData;
  return { data, loading: false, busy: false, error: lastError, send, load: vi.fn(), canRetry: false, retry: vi.fn() };
}
function choiceStep(kind = 'listen-pick') {
  return {
    id: kind + ':door', kind, contentVersion: 'one', enabled: true,
    prompt: 'تفاصيل تربوية طويلة لا ينبغي عرضها للطفل أو طلب معلم لشرحها',
    label: targetName, imageUrl: '/door.webp', audioUrl: '/door.mp3',
    audioRequired: true, mediaEnabled: { image: true, audio: true },
    choices: [
      { id: 'door', label: targetName, imageUrl: '/door.webp' },
      { id: 'window', label: 'نَافِذَةٌ', imageUrl: '/window.webp' },
    ],
    correctChoiceId: 'door',
    feedback: { label: targetName, imageUrl: '/door.webp', audioUrl: '/door.mp3' },
  };
}
function teachingStep() {
  return { id: 'discover:door', kind: 'discover', contentVersion: 'one', enabled: true,
    imageUrl: '/door.webp', audioUrl: '/door.mp3', label: targetName, showText: false,
    completionGate: 'audio-ended', mediaEnabled: { image: true, audio: true } };
}
function prepare(steps = [choiceStep()]) {
  catalog = {
    modules: [{ id: 'home', title: 'في البيت', topicId: 'home', enabled: true, available: true,
      contentVersion: 'one', stepIds: steps.map(step => step.id) }],
    steps,
  };
  state = freshSelfState(identity);
}
function actionCalls(action) { return send.mock.calls.map(([body]) => body).filter(body => body.action === action); }
function buttonByText(text) {
  return [...document.querySelectorAll('button')].find(button => button.textContent.trim() === text);
}
function choiceButton(src) {
  return [...document.querySelectorAll('.sl-choice')].find(button => button.querySelector('img')?.getAttribute('src') === src);
}
async function click(button) { expect(button).toBeTruthy(); await act(async () => button.click()); }
async function loadImages() {
  await act(async () => document.querySelectorAll('.sl-board img').forEach(image => image.dispatchEvent(new Event('load'))));
}
async function finishAudio() {
  const audio = audios.at(-1);
  expect(audio).toBeTruthy();
  await act(async () => audio.finish());
  return audio;
}
async function mountAndStart() {
  await act(async () => root.render(<SelfLearningApp/>));
  await click(buttonByText('ابدأ'));
}
beforeEach(() => {
  vi.stubGlobal('React', React); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  audios = []; nextPlayError = null; vi.stubGlobal('Audio', ControlledAudio);
  document.body.innerHTML = '<div id="host"></div>'; root = createRoot(document.getElementById('host'));
  responseGate = null; lastError = null; prepare();
  send = vi.fn(async body => {
    if (responseGate?.action === body.action) await responseGate.promise;
    const command = { ...body, requestId: randomUUID() };
    validateSelfAction(command);
    state = applySelfAction(state, command, { catalog, actorId: identity.id }).state;
    const response = envelope(); publish(response); return response;
  });
});
afterEach(async () => { await act(async () => root.unmount()); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('child-facing self-learning flow against the server contract', () => {
  it.each([
    ['نَافِذَةٌ', 'ف', ['فِ']],
    ['بَابٌ', 'ب', ['بَ', 'بٌ']],
  ])('highlights each target with its marks in %s', async (text, focusLetter, expected) => {
    prepare([{ ...teachingStep(), kind: 'letter-teach', displayText: text, focusLetter, showText: true }]);
    await mountAndStart();
    await loadImages();
    expect(document.querySelector('.sl-word-model').textContent).toBe(text);
    expect([...document.querySelectorAll('.sl-focus-letter')].map(node => node.textContent)).toEqual(expected);
  });

  it('uses an illustrated task without a teacher request, written lesson or exposed listening answer', async () => {
    await mountAndStart(); await loadImages();
    expect(document.querySelector('[data-step-kind="listen-pick"]')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/معلم|أرسل.*المراجعة|تفاصيل تربوية/);
    expect(document.querySelector('textarea')).toBeNull();
    expect(document.querySelector('.sl-word-model')).toBeNull();
    expect(document.body.textContent).not.toContain(targetName);
    for (const item of document.querySelectorAll('[aria-label],[alt],[title]')) {
      expect([item.getAttribute('aria-label'), item.getAttribute('alt'), item.getAttribute('title')].join(' ')).not.toContain(targetName);
    }
    expect(document.querySelectorAll('.sl-image-choices .sl-choice img')).toHaveLength(2);
  });

  it.each(['listen-pick', 'word-pick', 'letter-pick'])('opens %s on natural audio end and reports listening with the first answer', async kind => {
    prepare([choiceStep(kind)]);
    await mountAndStart(); await loadImages();
    const correctButton = () => kind === 'listen-pick' ? choiceButton('/door.webp') : buttonByText(targetName);
    const correct = correctButton();
    expect(correct.disabled).toBe(true);
    await click(correct);
    expect(actionCalls('answer')).toHaveLength(0);
    await finishAudio();
    expect(actionCalls('audio-ended')).toHaveLength(0);
    expect(send.mock.calls.map(([body]) => body.action)).toEqual(['start']);
    expect(currentRecord().audioReady).toBe(false);
    expect(document.querySelector('.sl-correct-card')).toBeNull();
    expect(document.querySelector('.sl-request-status')).toBeNull();
    expect(correctButton().disabled).toBe(false);
    await click(correctButton());
    expect(actionCalls('answer')).toHaveLength(1);
    expect(actionCalls('answer')[0].audioCompleted).toBe(true);
    expect(currentRecord().audioReady).toBe(true);
    expect(currentRecord().correct).toBe(true);
  });

  it('opens teaching Next on natural audio end and saves exposure with that one action', async () => {
    prepare([teachingStep()]);
    await mountAndStart(); await loadImages();
    await finishAudio();
    expect(actionCalls('audio-ended')).toHaveLength(0);
    expect(send.mock.calls.map(([body]) => body.action)).toEqual(['start']);
    expect(currentRecord().audioReady).toBe(false);
    expect(document.querySelector('.sl-learn-mark .sl-request-spinner')).toBeNull();
    expect(document.body.textContent).toContain('اكتمل الاستماع');
    expect(buttonByText('نجرّب').disabled).toBe(false);
    await click(buttonByText('نجرّب'));
    expect(actionCalls('next')).toHaveLength(1);
    expect(actionCalls('next')[0].audioCompleted).toBe(true);
    expect(currentRecord().audioReady).toBe(true);
    expect(currentSession().status).toBe('completed');
  });

  it('recognizes cached pictures without load events and opens choices immediately after natural audio end', async () => {
    const widths = { '/door.webp': 171, '/window.webp': 1000 };
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockImplementation(function () {
      return Object.hasOwn(widths, this.getAttribute('src'));
    });
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockImplementation(function () {
      return widths[this.getAttribute('src')] || 0;
    });

    // A browser cache can finish before React's load listener/effects. There is
    // deliberately no loadImages() call or synthetic load event in this test.
    await mountAndStart();
    await act(async () => { await Promise.resolve(); });
    const pictures = [...document.querySelectorAll('.sl-image-choices img')];
    expect(pictures).toHaveLength(2);
    expect(pictures.every(image => image.complete && image.naturalWidth > 0)).toBe(true);
    expect(document.querySelectorAll('.sl-image-choices .sl-artwork.is-ready')).toHaveLength(2);
    expect(document.querySelector('.sl-image-choices .sl-image-wait')).toBeNull();
    expect(audios).toHaveLength(1);
    expect(audios[0].play).toHaveBeenCalledOnce();
    expect(choiceButton('/door.webp').disabled).toBe(true);

    await finishAudio();
    expect(actionCalls('audio-ended')).toHaveLength(0);
    expect(send.mock.calls.map(([body]) => body.action)).toEqual(['start']);
    expect(choiceButton('/door.webp').disabled).toBe(false);
    await click(choiceButton('/door.webp'));
    expect(currentRecord().correct).toBe(true);
    expect(actionCalls('answer')).toHaveLength(1);
    expect(actionCalls('answer')[0].audioCompleted).toBe(true);
  });

  it.each(['paused', 'error', 'blocked'])('does not open an interactive question on %s audio', async failure => {
    await mountAndStart();
    if (failure === 'blocked') nextPlayError = Object.assign(new Error('Autoplay denied'), { name: 'NotAllowedError' });
    await loadImages();
    const first = audios.at(-1);
    if (failure === 'paused') await act(async () => first.pause());
    if (failure === 'error') await act(async () => first.fail());
    await act(async () => first.finish());
    expect(choiceButton('/door.webp').disabled).toBe(true);
    await click(choiceButton('/door.webp'));
    expect(actionCalls('answer')).toHaveLength(0);
    expect(actionCalls('audio-ended')).toHaveLength(0);
    expect(currentRecord().audioReady).toBe(false);

    await click(buttonByText(failure === 'blocked' ? 'اسمع' : 'أعد الصوت'));
    expect(choiceButton('/door.webp').disabled).toBe(true);
    await finishAudio();
    expect(choiceButton('/door.webp').disabled).toBe(false);
    await click(choiceButton('/door.webp'));
    expect(actionCalls('answer')[0].audioCompleted).toBe(true);
    expect(currentRecord().correct).toBe(true);
  });

  it('keeps teaching next closed on pause/error, then opens after a completed replay', async () => {
    prepare([teachingStep()]);
    await mountAndStart(); await loadImages();
    expect(buttonByText('نجرّب').disabled).toBe(true);
    await act(async () => audios.at(-1).pause());
    await click(buttonByText('نجرّب'));
    expect(actionCalls('next')).toHaveLength(0);
    expect(actionCalls('audio-ended')).toHaveLength(0);

    await click(document.querySelector('[aria-label="اسمع وانظر"]'));
    await act(async () => audios.at(-1).fail());
    await click(buttonByText('نجرّب'));
    expect(actionCalls('next')).toHaveLength(0);
    expect(actionCalls('audio-ended')).toHaveLength(0);
    await click(buttonByText('أعد الصوت'));
    await finishAudio();
    expect(currentRecord().audioReady).toBe(false);
    expect(buttonByText('نجرّب').disabled).toBe(false);
    await click(buttonByText('نجرّب'));
    expect(actionCalls('next')[0].audioCompleted).toBe(true);
    expect(currentRecord().audioReady).toBe(true);
    expect(currentSession().status).toBe('completed');
  });

  it('acknowledges a tap immediately, submits once, and waits for server correctness', async () => {
    await mountAndStart(); await loadImages(); await finishAudio();
    let release;
    responseGate = { action: 'answer', promise: new Promise(resolve => { release = resolve; }) };
    await click(choiceButton('/door.webp'));
    const selected = choiceButton('/door.webp');
    expect(selected.getAttribute('aria-busy')).toBe('true');
    expect(selected.classList.contains('sl-choice-pending')).toBe(true);
    expect(selected.querySelector('.sl-choice-pending-mark')).toBeTruthy();
    expect(selected.querySelector('img').getAttribute('src')).toBe('/door.webp');
    expect(choiceButton('/window.webp').getAttribute('aria-busy')).not.toBe('true');
    expect(document.body.textContent).toContain('نحفظ اختيارك');
    expect(document.querySelector('.sl-correct-card')).toBeNull();
    expect(document.body.textContent).not.toContain(targetName);
    expect(currentSession().evidence).toEqual([]);
    await click(selected);
    await click(choiceButton('/window.webp'));
    expect(actionCalls('answer')).toHaveLength(1);
    const request = actionCalls('answer')[0];
    expect(Object.keys(request).sort()).toEqual(['action', 'audioCompleted', 'choiceId', 'sessionId', 'stepId']);
    expect(request.audioCompleted).toBe(true);
    expect(currentRecord().audioReady).toBe(false);
    await act(async () => release());
    responseGate = null;
    expect(document.querySelector('.sl-choice-pending')).toBeNull();
    expect(document.querySelector('.sl-choice[aria-busy="true"]')).toBeNull();
    expect(document.body.textContent).not.toContain('نحفظ اختيارك');
    expect(document.querySelector('.sl-correct-card').textContent).toContain(targetName);
    expect(currentSession().evidence[0].scope).toBe('audio-to-picture-choice');
  });

  it('keeps a wrong-then-correct response assisted and waits for the success voice before next', async () => {
    await mountAndStart(); await loadImages(); await finishAudio();
    let release;
    responseGate = { action: 'answer', promise: new Promise(resolve => { release = resolve; }) };
    await click(choiceButton('/window.webp'));
    expect(choiceButton('/window.webp').getAttribute('aria-busy')).toBe('true');
    expect(currentRecord().wrongAttempts).toBe(0);
    await act(async () => release());
    responseGate = null;
    expect(document.querySelector('.sl-choice-pending')).toBeNull();
    expect(document.querySelector('.sl-choice[aria-busy="true"]')).toBeNull();
    expect(choiceButton('/door.webp').disabled).toBe(false);
    expect(currentRecord().wrongAttempts).toBe(1);
    expect(document.querySelector('.sl-correct-card')).toBeNull();
    expect(currentSession().evidence).toEqual([]);
    expect(document.body.textContent).not.toContain(targetName);
    await click(choiceButton('/door.webp'));
    expect(currentSession().evidence[0]).toMatchObject({ independent: false, assisted: true });
    expect(buttonByText('التالي').disabled).toBe(true);
    await click(buttonByText('التالي'));
    expect(actionCalls('next')).toHaveLength(0);
    await finishAudio(); await loadImages();
    expect(buttonByText('التالي').disabled).toBe(false);
  });

  it('clears the pending tap after a failed save without inventing a result or blocking retry', async () => {
    await mountAndStart(); await loadImages(); await finishAudio();
    let release;
    const failure = new Promise(resolve => { release = resolve; });
    // The real hook catches transport failures and returns null with an error.
    send.mockImplementationOnce(async () => {
      await failure;
      lastError = 'تعذّر الحفظ.';
      publish(envelope());
      return null;
    });
    await click(choiceButton('/door.webp'));
    expect(choiceButton('/door.webp').getAttribute('aria-busy')).toBe('true');
    expect(document.querySelector('.sl-correct-card')).toBeNull();
    await act(async () => release());
    expect(document.querySelector('[role="alert"]').textContent).toContain('تعذّر الحفظ.');
    expect(document.querySelector('.sl-choice-pending')).toBeNull();
    expect(document.querySelector('.sl-choice[aria-busy="true"]')).toBeNull();
    expect(document.body.textContent).not.toContain('نحفظ اختيارك');
    expect(document.querySelector('.sl-correct-card')).toBeNull();
    expect(currentSession().evidence).toEqual([]);
    expect(choiceButton('/door.webp').disabled).toBe(false);
    expect(actionCalls('answer')).toHaveLength(1);
    await click(choiceButton('/door.webp'));
    expect(actionCalls('answer')).toHaveLength(2);
    expect(actionCalls('answer').every(body => body.audioCompleted === true)).toBe(true);
    expect(currentRecord().correct).toBe(true);
  });

  it('does not turn a help reveal or retry into a client-authored correct result', async () => {
    await mountAndStart(); await loadImages(); await finishAudio();
    let release;
    responseGate = { action: 'help', promise: new Promise(resolve => { release = resolve; }) };
    await click(document.querySelector('[aria-label="ساعدني"]'));
    expect(actionCalls('audio-ended')).toHaveLength(0);
    expect(actionCalls('help')[0].audioCompleted).toBe(true);
    expect(currentRecord().audioReady).toBe(false);
    expect(document.querySelector('.sl-help-model')).toBeNull();
    expect(document.body.textContent).not.toContain(targetName);
    await act(async () => release());
    responseGate = null;
    expect(currentRecord()).toMatchObject({ helpUsed: true, correct: false });
    expect(currentRecord().audioReady).toBe(true);
    expect(currentSession().evidence).toEqual([]);
    expect(document.querySelector('.sl-help-model').textContent).toContain(targetName);
    await finishAudio(); await loadImages();
    await click(buttonByText('أجرّب')); await loadImages();
    expect(currentRecord().helpUsed).toBe(true);
    expect(currentRecord().correct).toBe(false);
    await click(choiceButton('/door.webp'));
    expect(currentSession().evidence[0]).toMatchObject({ independent: false, assisted: true });
    expect(actionCalls('help')[0]).not.toHaveProperty('correct');
    expect(actionCalls('retry')[0]).not.toHaveProperty('assisted');
  });

  it('stops playback on leaving and ignores a late completion from the departed step', async () => {
    await mountAndStart(); await loadImages();
    const oldAudio = audios.at(-1), oldEnd = oldAudio.onended;
    await click(document.querySelector('[aria-label="الخروج وحفظ مكاني"]'));
    expect(oldAudio.pause).toHaveBeenCalled();
    await click(buttonByText('العوالم'));
    const count = actionCalls('audio-ended').length;
    await act(async () => oldEnd?.());
    expect(actionCalls('audio-ended')).toHaveLength(count);
    expect(document.querySelector('.sl-board')).toBeNull();
    expect(document.documentElement.classList.contains('sl-focus')).toBe(true);
    expect(currentSession().status).toBe('active');
    await click(buttonByText('نكمل')); await loadImages();
    await act(async () => oldEnd?.());
    expect(choiceButton('/door.webp').disabled).toBe(true);
    expect(currentRecord().audioReady).toBe(false);
    expect(actionCalls('answer')).toHaveLength(0);
    await finishAudio();
    expect(choiceButton('/door.webp').disabled).toBe(false);
  });

  it('does not carry a completed question voice or its late callback into the next question', async () => {
    prepare([
      choiceStep(),
      { ...choiceStep(), id: 'listen-pick:window', audioUrl: '/window.mp3', correctChoiceId: 'window',
        feedback: { label: 'نَافِذَةٌ', imageUrl: '/window.webp', audioUrl: '/window.mp3' } },
    ]);
    await mountAndStart(); await loadImages();
    const oldEnd = audios.at(-1).onended;
    await finishAudio(); await click(choiceButton('/door.webp'));
    await finishAudio(); await loadImages();
    await click(buttonByText('التالي')); await loadImages();
    expect(currentSession().stepIndex).toBe(1);
    expect(choiceButton('/window.webp').disabled).toBe(true);
    await act(async () => oldEnd?.());
    expect(choiceButton('/window.webp').disabled).toBe(true);
    expect(currentRecord().audioReady).toBe(false);
    expect(actionCalls('answer')).toHaveLength(1);
    expect(actionCalls('audio-ended')).toHaveLength(0);
    await finishAudio();
    expect(choiceButton('/window.webp').disabled).toBe(false);
    await click(choiceButton('/window.webp'));
    expect(actionCalls('answer')[1].audioCompleted).toBe(true);
    expect(currentRecord().correct).toBe(true);
  });

  it('shows the prepared next exercise immediately, then preserves its completed voice across the save acknowledgement', async () => {
    prepare([teachingStep(), choiceStep()]);
    await mountAndStart(); await loadImages(); await finishAudio();
    expect(document.querySelector('audio[preload="auto"]').getAttribute('src')).toBe('/door.mp3');
    let release;
    responseGate = { action: 'next', promise: new Promise(resolve => { release = resolve; }) };
    await click(buttonByText('نجرّب'));
    expect(currentSession().stepIndex).toBe(0);
    expect(currentSession().steps).toHaveLength(1);
    expect(currentRecord().audioReady).toBe(false);
    expect(document.querySelector('[data-step-kind="listen-pick"][data-navigation-pending="true"]')).toBeTruthy();
    expect(document.querySelector('.sl-counter').textContent).toBe('2 / 2');
    expect(document.querySelector('.sl-request-status')).toBeNull();
    expect(document.querySelector('.sl-correct-card')).toBeNull();
    await loadImages();
    const nextVoice = audios.at(-1);
    await finishAudio();
    expect(choiceButton('/door.webp').disabled).toBe(true);
    await click(choiceButton('/door.webp'));
    expect(actionCalls('answer')).toHaveLength(0);
    const played = audios.length;

    await act(async () => release());
    responseGate = null;
    expect(currentSession().stepIndex).toBe(1);
    expect(currentSession().steps[0]).toMatchObject({ audioReady: true, completedAt: expect.any(String) });
    expect(currentRecord().audioReady).toBe(false);
    expect(document.querySelector('[data-navigation-pending]')).toBeNull();
    expect(audios).toHaveLength(played);
    expect(nextVoice.play).toHaveBeenCalledOnce();
    expect(choiceButton('/door.webp').disabled).toBe(false);
    await click(choiceButton('/door.webp'));
    expect(actionCalls('answer')[0].audioCompleted).toBe(true);
    expect(currentRecord().correct).toBe(true);
  });

  it('waits for the new teaching picture before playing a prepared successor voice', async () => {
    prepare([teachingStep(), { ...teachingStep(), id: 'word-teach:window', kind: 'word-teach', imageUrl: '/window.webp', audioUrl: '/window.mp3', label: 'نَافِذَةٌ' }]);
    await mountAndStart(); await loadImages(); await finishAudio();
    const previousVoices = audios.length;
    let release;
    responseGate = { action: 'next', promise: new Promise(resolve => { release = resolve; }) };
    await click(buttonByText('نجرّب'));
    expect(document.querySelector('[data-step-kind="word-teach"][data-navigation-pending="true"]')).toBeTruthy();
    expect(audios).toHaveLength(previousVoices);
    await loadImages();
    expect(audios).toHaveLength(previousVoices + 1);
    expect(audios.at(-1).src).toBe('/window.mp3');
    await act(async () => release());
    responseGate = null;
    expect(audios).toHaveLength(previousVoices + 1);
  });

  it('restores the saved step and stops the prepared voice if Next fails without recording exposure or progress', async () => {
    prepare([teachingStep(), choiceStep()]);
    await mountAndStart(); await loadImages(); await finishAudio();
    let release;
    const failure = new Promise(resolve => { release = resolve; });
    send.mockImplementationOnce(async () => {
      await failure;
      lastError = 'تعذّر الحفظ.';
      publish(envelope());
      return null;
    });
    await click(buttonByText('نجرّب')); await loadImages();
    expect(document.querySelector('[data-navigation-pending="true"]')).toBeTruthy();
    const nextVoice = audios.at(-1);
    const lateEnd = nextVoice.onended;
    expect(currentSession().stepIndex).toBe(0);
    await act(async () => release());
    expect(document.querySelector('[data-step-kind="discover"]')).toBeTruthy();
    expect(document.querySelector('[data-navigation-pending]')).toBeNull();
    expect(nextVoice.pause).toHaveBeenCalled();
    expect(document.querySelector('[role="alert"]').textContent).toContain('تعذّر الحفظ.');
    expect(currentSession().steps).toHaveLength(1);
    expect(currentRecord()).toMatchObject({ audioReady: false, completedAt: null });
    expect(selfProgress(state, catalog).home.completedSteps).toBe(0);
    await act(async () => lateEnd?.());
    expect(buttonByText('نجرّب').disabled).toBe(true);
    expect(actionCalls('answer')).toHaveLength(0);
    expect(actionCalls('audio-ended')).toHaveLength(0);
  });

  it('ignores a prepared successor whose session or content identity does not match', async () => {
    prepare([teachingStep(), choiceStep()]);
    await mountAndStart(); await loadImages(); await finishAudio();
    const value = envelope();
    value.state.preparedNext.contentVersion = 'foreign';
    await act(async () => publish(value));
    let release;
    responseGate = { action: 'next', promise: new Promise(resolve => { release = resolve; }) };
    await click(buttonByText('نجرّب'));
    expect(document.querySelector('[data-step-kind="discover"]')).toBeTruthy();
    expect(document.querySelector('[data-navigation-pending]')).toBeNull();
    expect(actionCalls('next')).toHaveLength(1);
    await act(async () => release());
    responseGate = null;
    expect(currentSession().stepIndex).toBe(1);
  });

  it('drops a prepared step and its voice when the displayed learner changes', async () => {
    prepare([teachingStep(), choiceStep()]);
    await mountAndStart(); await loadImages(); await finishAudio();
    let release;
    send.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
    await click(buttonByText('نجرّب')); await loadImages();
    const nextVoice = audios.at(-1), lateEnd = nextVoice.onended;
    expect(document.querySelector('[data-navigation-pending="true"]')).toBeTruthy();
    const another = envelope();
    another.identity = { ...identity, id: '22222222-2222-4222-8222-222222222222' };
    another.state = { version: null, session: null, preparedNext: null, progress: {} };
    await act(async () => publish(another));
    expect(document.querySelector('.sl-board')).toBeNull();
    expect(nextVoice.pause).toHaveBeenCalled();
    const audioCount = audios.length;
    await act(async () => { lateEnd?.(); release(null); });
    expect(document.querySelector('.sl-board')).toBeNull();
    expect(audios).toHaveLength(audioCount);
    expect(actionCalls('answer')).toHaveLength(0);
    expect(actionCalls('audio-ended')).toHaveLength(0);
  });

  it('keeps Exit open and the next step silent when a pending Next response arrives', async () => {
    prepare([
      teachingStep(),
      { ...teachingStep(), id: 'discover:window', imageUrl: '/window.webp', audioUrl: '/window.mp3', label: 'نَافِذَةٌ' },
    ]);
    await mountAndStart(); await loadImages(); await finishAudio();
    let release;
    responseGate = { action: 'next', promise: new Promise(resolve => { release = resolve; }) };
    await click(buttonByText('نجرّب'));
    expect(actionCalls('next')).toHaveLength(1);
    await loadImages();
    const pendingVoice = audios.at(-1);
    await click(document.querySelector('[aria-label="الخروج وحفظ مكاني"]'));
    expect(pendingVoice.pause).toHaveBeenCalled();
    expect(document.querySelector('[role="dialog"][aria-label="حفظ مكاني"]')).toBeTruthy();
    const audioCount = audios.length;

    await act(async () => release());
    responseGate = null;
    await loadImages();
    expect(currentSession().stepIndex).toBe(1);
    expect(document.querySelector('[role="dialog"][aria-label="حفظ مكاني"]')).toBeTruthy();
    expect(audios).toHaveLength(audioCount);

    await click(buttonByText('أكمل اللعب'));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(audios).toHaveLength(audioCount + 1);
    expect(audios.at(-1).src).toBe('/window.mp3');
    expect(audios.at(-1).play).toHaveBeenCalledOnce();
  });

  it('permits only the required sentence pieces when the bank also contains a distractor', async () => {
    prepare([{
      id: 'sentence:door', kind: 'sentence-build', contentVersion: 'one', enabled: true,
      imageUrl: '/door.webp', audioUrl: '', mediaEnabled: { image: true, audio: true },
      tokens: [{ id: 'this', text: 'هَذَا' }, { id: 'door', text: 'بَابٌ' }, { id: 'that', text: 'ذَلِكَ' }],
      correctTokenIds: ['this', 'door'], feedback: { label: 'هَذَا بَابٌ', audioUrl: '' },
    }]);
    await mountAndStart(); await loadImages();
    const bankButton = text => [...document.querySelectorAll('.sl-token-bank button')].find(button => button.textContent === text);
    await click(bankButton('هَذَا')); await click(bankButton('بَابٌ'));
    expect(buttonByText('تحقّق').disabled).toBe(false);
    await click(buttonByText('تحقّق'));
    const submitted = actionCalls('answer')[0];
    expect(Object.keys(submitted).sort()).toEqual(['action', 'sessionId', 'stepId', 'tokenIds']);
    expect(submitted.tokenIds).toHaveLength(2);
    expect(currentRecord().correct).toBe(true);
    expect(currentSession().evidence[0].scope).toBe('given-token-sentence-construction');
  });

  it('opens sentence pieces on natural audio end and saves listening with the submitted order', async () => {
    prepare([{
      id: 'sentence:door', kind: 'sentence-build', contentVersion: 'one', enabled: true,
      imageUrl: '/door.webp', audioUrl: '/sentence.mp3', mediaEnabled: { image: true, audio: true },
      tokens: [{ id: 'this', text: 'هَذَا' }, { id: 'door', text: 'بَابٌ' }],
      correctTokenIds: ['this', 'door'], feedback: { label: 'هَذَا بَابٌ', audioUrl: '/sentence.mp3' },
    }]);
    await mountAndStart(); await loadImages();
    const bankButton = text => [...document.querySelectorAll('.sl-token-bank button')].find(button => button.textContent === text);
    expect(bankButton('هَذَا').disabled).toBe(true);
    await finishAudio();
    expect(actionCalls('audio-ended')).toHaveLength(0);
    expect(currentRecord().audioReady).toBe(false);
    expect(bankButton('هَذَا').disabled).toBe(false);
    await click(bankButton('هَذَا')); await click(bankButton('بَابٌ'));
    await click(buttonByText('تحقّق'));
    const submitted = actionCalls('answer')[0];
    expect(Object.keys(submitted).sort()).toEqual(['action', 'audioCompleted', 'sessionId', 'stepId', 'tokenIds']);
    expect(submitted.audioCompleted).toBe(true);
    expect(currentRecord()).toMatchObject({ audioReady: true, correct: true });
    expect(currentSession().evidence[0].scope).toBe('heard-sentence-reconstruction');
  });

  it('offers a real image retry without submitting an answer or pretending the image loaded', async () => {
    await mountAndStart();
    const image = choiceButton('/door.webp').querySelector('img');
    await act(async () => image.dispatchEvent(new Event('error')));
    expect(document.querySelector('.sl-image-error')).toBeTruthy();
    const retryButton = buttonByText('أعد الصور') || buttonByText('أعد الصورة');
    expect(retryButton).toBeTruthy();
    expect(retryButton.disabled).toBe(false);
    await click(retryButton);
    const restored = choiceButton('/door.webp');
    expect(restored?.querySelector('img')).toBeTruthy();
    expect(restored.disabled).toBe(true);
    expect(actionCalls('answer')).toHaveLength(0);
  });
});


describe('Baa lesson through the real session adapter', () => {
  const words = ['بَيْتٌ','جَبَلٌ','كَلْبٌ','بَابٌ','بَحْرٌ','قَمَرٌ','حَبْلٌ','عِنَبٌ','كِتَابٌ'].map((label,i) => ({
    label,key:label.replace(/\p{M}/gu,''),id:'word'+i,ready:true,imageUrl:'/image'+i+'.webp',audioUrl:'/word'+i+'.mp3',sourceRefs:[],
  }));
  const byLabel = name => document.querySelector('[aria-label="'+name+'"]');
  async function startAt(mode, predicate=()=>true) {
    const { buildBaaFoundation } = await import('../../lib/baa-foundation');
    const unit = buildBaaFoundation({words,letter:{id:'b',audioEnabled:true,audioUrl:'/baa.mp3',sourceRef:{}},hash:()=> 'one'});
    const start = unit.steps.findIndex(step=>step.baa.mode===mode && predicate(step));
    expect(start).toBeGreaterThanOrEqual(0);
    const steps = unit.steps.slice(start);
    steps[0].requires=[];
    catalog={modules:[{ ...unit.module,stepIds:steps.map(step=>step.id) }],steps};
    await mountAndStart();
    await loadImages();
    await finishAudio();
  }
  it('keeps the two targets joined and neutral, waits for both, then speaks the saved answer', async () => {
    await startAt('find', step => step.correctTokenIds.length===2);
    const letters = [...document.querySelectorAll('span[role="button"]')];
    expect(letters.map(node=>node.textContent)).toEqual(['بَ','ا','بٌ']);
    expect(letters.every(el=>el.getAttribute('aria-pressed')==='false')).toBe(true);
    await click(letters[2]);
    expect(buttonByText('تَحَقَّقْ').disabled).toBe(true);
    await click(letters[0]); await click(buttonByText('تَحَقَّقْ'));
    expect(currentRecord().correct).toBe(true);
    expect(buttonByText('التَّالِي').disabled).toBe(true);
    expect(audios.at(-1).src).toBe('/word3.mp3');
    await finishAudio(); await click(buttonByText('التَّالِي'));
    expect(document.querySelector('.sl-counter').textContent).toContain('11 / 11');
  });
  it('requires the two spoken words without revealing their spelling', async () => {
    await startAt('listen');
    expect(document.body.textContent).not.toMatch(/بَحْرٌ|قَمَرٌ/);
    const sea = document.querySelector('img[src="/image4.webp"]').closest('button');
    expect(sea.disabled).toBe(true);
    await click(byLabel('استمع للكلمة 1')); await finishAudio();
    expect(sea.disabled).toBe(true);
    await click(byLabel('استمع للكلمة 2')); await finishAudio();
    await click(sea);
    expect(currentRecord().correct).toBe(true);
    await finishAudio(); await click(buttonByText('التَّالِي'));
    await finishAudio();
    expect(byLabel('أحفظ المرحلة وأعود إلى رحلتي')).toBeNull();
    await click(buttonByText('أَسْمَعُ وَأُقَارِنُ')); await finishAudio();
    await click(byLabel('أحفظ المرحلة وأعود إلى رحلتي'));
    await click(buttonByText('نكمل'));
    expect(document.querySelector('.sl-counter').textContent).toContain('1 / 11');
    expect(document.querySelector('.sl-board').dataset.stepKind).toBe('baa-touch');
    expect(currentSession().evidence).toHaveLength(1);
  });
  it('shows the indicated sentence only after listening and choosing the corresponding picture',async()=>{
    await startAt('meaning');
    expect(document.body.textContent).not.toContain('هَذَا كَلْبٌ');
    await click(document.querySelector('img[src="/image2.webp"]').closest('button'));
    expect(document.body.textContent).toContain('هَذَا كَلْبٌ');
    await finishAudio(); await click(buttonByText('التَّالِي')); await loadImages(); await finishAudio();
    await click(buttonByText('بَيْتٌ'));
    expect(currentRecord().correct).toBe(true);
    await finishAudio(); await click(buttonByText('التَّالِي')); await loadImages(); await finishAudio();
    for (const label of ['هَذَا','كَلْبٌ']) {
      await click(buttonByText(label));
      expect(buttonByText('تَحَقَّقْ').disabled).toBe(true);
      await finishAudio();
    }
    await click(buttonByText('تَحَقَّقْ'));
    expect(currentRecord().correct).toBe(true);
    expect(audios.at(-1).src).toContain('/dog.mp3');
  });
  it('records help, clears the model on retry, and requires a new independent action', async()=>{
    await startAt('symbol',step=>step.correctChoiceId==='بَ');
    expect(document.querySelector('.sl-board h2').textContent).not.toContain('بَ');
    await click(buttonByText('بِ'));
    await click(byLabel('ساعدني')); await finishAudio();
    expect(buttonByText('بَ').disabled).toBe(true);
    await click(buttonByText('أُجَرِّبُ'));
    expect(buttonByText('بَ').disabled).toBe(false);
    await click(buttonByText('بَ'));
    expect(currentSession().evidence.at(-1)).toMatchObject({assisted:true,independent:false});
  });
});
