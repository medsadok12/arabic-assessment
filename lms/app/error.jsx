'use client';
import {useEffect} from 'react';
import Link from 'next/link';
import FriendlyMessage, { primaryBtn, outlineBtn } from '../components/FriendlyMessage';
import {recoverAssetError,retryAppPage} from '../lib/app-error-recovery';

export default function Error({ error, reset }) {
  useEffect(()=>{recoverAssetError(error)},[error]);
  return (
    <FriendlyMessage
      emoji="🐣"
      title="يبدو أنّ هناك عثرةً صغيرة!"
      text="لا تقلق يا بطل — هذا يحدث أحياناً. جرّب مرّةً أخرى وستسير الأمور 💪"
    >
      <button onClick={() => retryAppPage(reset)} style={primaryBtn}>🔄 حاوِل مرّةً أخرى</button>
      <Link href="/" style={outlineBtn}>🏠 الصفحة الرئيسية</Link>
    </FriendlyMessage>
  );
}
