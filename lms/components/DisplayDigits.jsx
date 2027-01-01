'use client';

import { useLayoutEffect } from 'react';
import { installDisplayDigits } from '../lib/display-digits.mjs';

// Wait for React to hydrate, then catch late data and route changes before paint.
export default function DisplayDigits() {
  useLayoutEffect(() => installDisplayDigits(document.documentElement), []);
  return null;
}
