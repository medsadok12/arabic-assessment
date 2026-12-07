import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioPreview } from './audio-preview';

afterEach(() => vi.restoreAllMocks());

describe('teacher audio preview', () => {
  it('previews the exact upload bytes and MIME as a blob and releases it once', async () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:word-preview');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const source = 'data:audio/mpeg;base64,' + btoa('ID3\0\xff');
    const preview = createAudioPreview(source);
    expect(preview.url).toBe('blob:word-preview');
    const blob = create.mock.calls[0][0];
    expect(blob.type).toBe('audio/mpeg');
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([73, 68, 51, 0, 255]);
    preview.dispose(); preview.dispose();
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:word-preview');
  });

  it('keeps existing storage recordings and browser recordings unchanged', () => {
    for (const url of ['https://example.test/word.mp3', 'blob:microphone']) {
      const preview = createAudioPreview(url);
      expect(preview.url).toBe(url);
      expect(() => preview.dispose()).not.toThrow();
    }
  });

  it('does not expose malformed or non-audio inline data to the media element', () => {
    const create = vi.spyOn(URL, 'createObjectURL');
    for (const value of ['', null, 'data:audio/mpeg;base64,!', 'data:text/html;base64,eA==']) {
      expect(createAudioPreview(value).url).toBeUndefined();
    }
    expect(create).not.toHaveBeenCalled();
  });

  it('supports microphone data with a codec parameter without altering its bytes', () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:microphone-preview');
    const preview = createAudioPreview('data:audio/webm;codecs=opus;base64,eA==');
    expect(preview.url).toBe('blob:microphone-preview');
    expect(create.mock.calls[0][0].type).toBe('audio/webm');
    preview.dispose();
  });
});
