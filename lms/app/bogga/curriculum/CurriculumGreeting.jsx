'use client';

import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import s from './CurriculumGreeting.module.css';

// The two halves of one H.264 frame carry colour and its matching matte.
// This keeps the silhouette in sync with the original audio on mobile Safari too.
function makePainter(canvas) {
  const surface = canvas.getContext('2d');
  const buffer = document.createElement('canvas');
  const source = buffer.getContext('2d', { willReadFrequently: true });
  if (!surface || !source) return null;

  return video => {
    const size = video.videoWidth;
    if (!size || video.videoHeight !== 2 * size || video.readyState < 2) return false;
    if (buffer.width !== size || buffer.height !== size * 2) {
      buffer.width = canvas.width = canvas.height = size;
      buffer.height = size * 2;
    }
    source.drawImage(video, 0, 0);
    const frame = source.getImageData(0, 0, size, size * 2);
    const { data } = frame;
    const half = data.length / 2;
    for (let i = 0; i < half; i += 4) {
      // Remove compression noise from fully clear / fully opaque areas.
      const opacity = data[half + i + 1];
      data[i + 3] = opacity < 12 ? 0 : opacity > 243 ? 255 : opacity;
    }
    surface.putImageData(frame, 0, 0, 0, 0, size, size);
    return true;
  };
}

export default function CurriculumGreeting() {
  const canvas = useRef(null);
  const speaker = useRef(null);
  const [visible, setVisible] = useState(false);
  const [muted, setMuted] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const atIndex = () => !location.hash || location.hash === '#units';
    if (!atIndex()) return;
    const paint = makePainter(canvas.current);
    if (!paint) return;
    const video = document.createElement('video');
    video.playsInline = true;
    video.preload = 'auto';
    const nativeFrames = typeof video.requestVideoFrameCallback === 'function';
    let stopped = false, shown = false, blocked = false;
    let frameId, timeout, lastTime = -1;

    function cancelFrame() {
      if (frameId == null) return;
      if (nativeFrames) video.cancelVideoFrameCallback(frameId);
      else cancelAnimationFrame(frameId);
      frameId = null;
    }

    function dispose() {
      if (stopped) return;
      stopped = true;
      clearTimeout(timeout);
      cancelFrame();
      speaker.current = null;
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pagehide', hide);
      video.onended = video.onerror = video.onplaying = video.onwaiting = null;
      video.ontimeupdate = video.onpause = video.onloadeddata = null;
      video.pause();
      video.removeAttribute('src');
      video.load();
    }

    function hide() {
      dispose();
      setVisible(false);
    }

    function onHash() { if (!atIndex()) hide(); }
    function onKey(event) { if (event.key === 'Escape') hide(); }

    function paintOnce() {
      if (stopped) return;
      if (video.currentTime !== lastTime && paint(video)) {
        lastTime = video.currentTime;
        if (!shown) {
          shown = true;
          setVisible(true);
        }
      }
    }

    function draw() {
      paintOnce();
      if (!stopped && !video.ended) {
        frameId = nativeFrames ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
      }
    }

    function watchLoading() {
      clearTimeout(timeout);
      timeout = setTimeout(hide, 15000);
    }

    video.onerror = hide;
    video.onwaiting = watchLoading;
    video.onpause = () => { if (!video.ended) watchLoading(); };
    // A detached video may advance without delivering compositor callbacks.
    video.ontimeupdate = () => {
      if (Math.abs(video.currentTime - lastTime) > 0.12) paintOnce();
    };
    video.onplaying = () => {
      clearTimeout(timeout);
      cancelFrame();
      draw();
    };
    video.onended = () => {
      cancelFrame();
      clearTimeout(timeout);
      paintOnce();
      setFinished(true);
      // Keep the last painted frame for two seconds, even after buffering.
      timeout = setTimeout(hide, 2000);
    };

    speaker.current = () => {
      if (stopped || video.ended) return;
      if (blocked) {
        blocked = false;
        video.currentTime = 0;
        video.muted = false;
        video.play().catch(() => { if (!stopped) hide(); });
      } else {
        video.muted = !video.muted;
      }
      setMuted(video.muted);
    };

    window.addEventListener('hashchange', onHash);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pagehide', hide);
    video.src = '/media/bilal-greeting-v1.mp4';
    watchLoading();
    video.play().catch(error => {
      if (stopped) return;
      if (error.name !== 'NotAllowedError') return hide();
      blocked = true;
      video.muted = true;
      setMuted(true);
      video.play().catch(reason => {
        if (stopped) return;
        if (reason.name !== 'NotAllowedError') return hide();
        // Low-power mode may require a gesture even without sound.
        video.onloadeddata = paintOnce;
        paintOnce();
      });
    });
    return dispose;
  }, []);

  const label = muted ? 'سماع تحيّة بلال' : 'كتم صوت التحيّة';
  return (
    <div hidden={!visible} className={s.greeting} data-finished={finished}>
      <div className={s.figure}>
        <canvas ref={canvas} role="img" aria-label="بلال يلوّح بيده ويحيّيك" />
        {!finished && <button type="button" aria-label={label} title={label} onClick={() => speaker.current?.()}>
          {muted ? <VolumeX aria-hidden="true" size={19} /> : <Volume2 aria-hidden="true" size={19} />}
        </button>}
      </div>
    </div>
  );
}
