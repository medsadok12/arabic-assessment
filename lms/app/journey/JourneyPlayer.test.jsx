// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import JourneyPlayer from './JourneyPlayer';
import { applyJourneyAction, freshJourneyState, validateJourneyAction } from '../../lib/learning-journey-state';

const learner = { id: '11111111-1111-4111-8111-111111111111', role: 'student', preview: false, name: 'متعلم تجريبي' };
let root, state, task, goal, send, failAction, onExit;
function envelope() {
  return { identity: learner, settings: {}, catalog: { goals: [goal], activities: [task] },
    state: { ...state, activeAttempt: state.attempts.find(item => item.id === state.activeAttemptId) } };
}
function prepare(mode = 'oral') {
  goal = { id: 'test-goal', title: 'أسمّي شيئاً', childPrompt: 'أحاول',
    learning: { steps: ['ألاحظ المثال مع معلمي'], example: 'مثال التعلم المحجوب' },
    check: { mode, prompt: 'ما هذا؟', displayText: mode === 'reading' ? 'سَمَكٌ' : '' }, help: { steps: ['مساعدة لا تظهر قبل الحفظ'] } };
  task = { ...goal, id: 'goal:test-goal', goalId: goal.id, goalIds: [goal.id], kind: 'goal', modality: mode, enabled: true, contentVersion: 'one' };
  state = applyJourneyAction(freshJourneyState(learner), { action: 'start', activityId: task.id, requestId: randomUUID() }, { activity: task, actorId: learner.id }).state;
}
function Harness() {
  const [data, setData] = useState(envelope());
  send = vi.fn(async body => {
    if (body.action === failAction) return null;
    const command = { ...body, requestId: randomUUID() };
    validateJourneyAction(command, false);
    state = applyJourneyAction(state, command, { activity: task, actorId: learner.id }).state;
    const next = envelope(); setData(next); return next;
  });
  return <JourneyPlayer data={data} send={send} busy={false} onExit={onExit}/>;
}
const button = label => [...document.querySelectorAll('button')].find(item => item.textContent.includes(label));
const click = async label => { await act(async () => button(label).click()); };
beforeEach(() => {
  vi.stubGlobal('React', React); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  document.body.innerHTML = '<div id="host"></div>'; root = createRoot(document.getElementById('host'));
  failAction = null; onExit = vi.fn(); prepare();
});
afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); });

it('يحفظ الانتقال الشفهي دون إرسال مسودة كتابة ويحجب النموذج عند التحقق', async () => {
  await act(async () => root.render(<Harness/>));
  expect(document.body.textContent).toContain('مثال التعلم المحجوب');
  await click('أنا مستعد');
  expect(state.attempts[0].step).toBe('check');
  expect(document.body.textContent).not.toContain('مثال التعلم المحجوب');
  expect(document.querySelector('textarea')).toBeNull();
  await click('أنهيت محاولتي');
  expect(state.attempts[0].status).toBe('awaiting-teacher');
  expect(state.attempts[0].observation).toBeNull();
  expect(document.body.textContent).toContain('يلاحظ المعلم');
});

it('لا يكشف المساعدة قبل نجاح حفظها، ويحتفظ بأثرها عند الاستئناف', async () => {
  await act(async () => root.render(<Harness/>)); await click('أنا مستعد');
  failAction = 'help'; await click('أحتاج مساعدة');
  expect(document.querySelector('.jr-help-panel')).toBeNull();
  expect(state.attempts[0].helpUsed).toBe(false);
  failAction = null; await click('أحتاج مساعدة');
  expect(state.attempts[0].helpUsed).toBe(true);
  expect(document.querySelector('.jr-help-panel').textContent).toContain('مساعدة لا تظهر قبل الحفظ');
  await click('حفظ وإكمال لاحقاً'); expect(onExit).toHaveBeenCalledTimes(1);
  await act(async () => { root.unmount(); });
  root = createRoot(document.getElementById('host')); await act(async () => root.render(<Harness/>));
  expect(document.body.textContent).toContain('المساعدة التي استخدمتها');
  expect(document.querySelector('.jr-help-panel')).toBeNull();
});

it('يعرض نص القراءة المحدد في التحقق دون عرض نموذج التعلّم السابق', async () => {
  prepare('reading'); await act(async () => root.render(<Harness/>)); await click('أنا مستعد');
  expect(document.querySelector('.jr-check-text').textContent).toBe('سَمَكٌ');
  expect(document.body.textContent).not.toContain('مثال التعلم المحجوب');
});

it('يحفظ إجابة مكتوبة حقيقية للمراجعة ولا يمنحها حكماً آلياً', async () => {
  prepare('writing');
  state.attempts[0].step = 'check'; state.attempts[0].draftText = 'هٰذَا كِتَابٌ';
  await act(async () => root.render(<Harness/>));
  expect(document.querySelector('textarea').value).toBe('هٰذَا كِتَابٌ');
  await click('أرسل إجابتي');
  expect(state.attempts[0].status).toBe('pending-review');
  expect(state.attempts[0].submission).toMatchObject({ mode: 'typed-writing', text: 'هٰذَا كِتَابٌ' });
  expect(state.attempts[0].observation).toBeNull();
  expect(document.body.textContent).toContain('حُفظت إجابتك المكتوبة');
});
