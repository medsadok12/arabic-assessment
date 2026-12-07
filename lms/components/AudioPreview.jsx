'use client';

import { useEffect, useState } from 'react';
import { createAudioPreview } from '../lib/audio-preview';

export default function AudioPreview({ src, ...props }) {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    const next = createAudioPreview(src);
    setPreview({ input: src, url: next.url });
    return next.dispose;
  }, [src]);
  const source = preview?.input === src ? preview.url
    : src?.startsWith('data:') ? undefined : src;
  return <audio {...props} src={source} />;
}
