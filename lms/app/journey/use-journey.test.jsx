// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
const env = vi.hoisted(() => ({ child: 'self', fetch: vi.fn() }));
vi.mock('../../lib/child-fetch', () => ({ childFetch: (...args) => env.fetch(...args), getActiveChildTab: () => env.child, setActiveChildTab: value => { env.child = value; } }));
import useJourney from './use-journey';
let root, api;
const owner = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const envelope = { identity: { id: owner, name: 'متعلم' }, state: { version: 'one' }, catalog: {} };
const ok = value => ({ ok: true, status: 200, json: async () => structuredClone(value) });
function Harness() { api = useJourney(); return <div>{api.data?.identity?.name || api.error || 'loading'}</div>; }
beforeEach(() => { vi.stubGlobal('React',React); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true); env.child = 'self'; env.fetch.mockReset(); document.body.innerHTML = '<div id="host"></div>'; root = createRoot(document.getElementById('host')); });
afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); });

it('يثبت هوية GET المتحقق منها في التبويب قبل فتح الألعاب القديمة', async () => {
  env.child = null; env.fetch.mockResolvedValue(ok(envelope));
  await act(async () => root.render(<Harness/>));
  expect(env.child).toBe(owner);
  await act(async () => api.send({ action: 'start', activityId: 'goal:one' }));
  expect(env.fetch.mock.calls[1][0]).toBe(`/api/learning-journey?child=${owner}`);
});

it('يرفض إعادة طلب بدء قديم بعد تبديل الطفل دون إرسال أي طلب للطفل الجديد', async () => {
  env.fetch.mockResolvedValueOnce(ok(envelope)).mockRejectedValueOnce(new Error('network unavailable'));
  await act(async () => root.render(<Harness/>));
  await act(async () => api.send({ action: 'start', activityId: 'goal:one' }));
  expect(api.canRetry).toBe(true);
  env.child = other;
  await act(async () => api.retry());
  expect(env.fetch).toHaveBeenCalledTimes(2);
  expect(api.error).toContain('تغيّر حساب المتعلم');
});

it('يرفض استجابة تحميل قديمة إذا تغيّرت هوية التبويب أثناء الاتصال', async () => {
  let resolve;
  env.fetch.mockImplementation(() => new Promise(done => { resolve = done; }));
  await act(async () => root.render(<Harness/>));
  env.child = other;
  await act(async () => resolve(ok(envelope)));
  expect(api.data).toBeNull();
});

it('retries an ambiguous teaching Next with the exact UUID, version and audio report', async () => {
  const advanced = { ...envelope, state: { version: 'two', session: { id: owner, stepIndex: 1 } } };
  env.fetch.mockResolvedValueOnce(ok(envelope)).mockRejectedValueOnce(new Error('connection lost after save')).mockResolvedValueOnce(ok(advanced));
  await act(async () => root.render(<Harness/>));
  await act(async () => api.send({ action: 'next', sessionId: owner, stepId: 'discover:door', audioCompleted: true }));
  expect(api.data).toEqual(envelope);
  expect(api.canRetry).toBe(true);
  const firstBody = env.fetch.mock.calls[1][1].body;
  expect(JSON.parse(firstBody)).toMatchObject({ action: 'next', sessionId: owner, stepId: 'discover:door', audioCompleted: true, version: 'one', requestId: expect.any(String) });
  await act(async () => api.retry());
  expect(env.fetch.mock.calls[2][1].body).toBe(firstBody);
  expect(api.data).toEqual(advanced);
  expect(api.canRetry).toBe(false);
});
