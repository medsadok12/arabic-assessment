'use client';
import { useState } from 'react';
import Link from 'next/link';

const pages = [
  ['فَهِيمٌ وَالْحَرْفُ الْهَارِبُ', 'فِي صَبَاحٍ جَمِيلٍ، فَتَحَ فَهِيمٌ كِتَابَهُ. رَأَى حَرْفًا صَغِيرًا يَقْفِزُ مِنْ بَيْنِ الصَّفَحَاتِ!', 'الْبِدَايَةُ'],
  ['أَيْنَ ذَهَبَ الْحَرْفُ؟', 'نَادَى فَهِيمٌ: «عُدْ يَا صَدِيقِي!» لَكِنَّ الْحَرْفَ طَارَ نَحْوَ الْغَابَةِ، فَتَبِعَهُ فَهِيمٌ.', 'إِلَى الْغَابَةِ'],
  ['لَافِتَةٌ غَرِيبَةٌ', 'وَقَفَ فَهِيمٌ أَمَامَ بَابٍ. كَانَ عَلَى اللَّافِتَةِ: «ـَابٌ». قَالَ: «هُنَاكَ حَرْفٌ نَاقِصٌ!»', 'لُغْزُ الْبَابِ'],
  ['سَاعِدْ فَهِيمًا', 'هَذَا بَابٌ. أَيُّ حَرْفٍ نَضَعُهُ فِي أَوَّلِ «ـَابٌ» لِتُصْبِحَ «بَابٌ»؟', 'دَوْرُكَ الْآنَ'],
  ['لِمَاذَا هَرَبْتَ؟', 'ظَهَرَ حَرْفُ الْبَاءِ خَلْفَ الْبَابِ. قَالَ: «أُرِيدُ أَنْ أَلْعَبَ!» ضَحِكَ فَهِيمٌ: «نَلْعَبُ مَعًا، ثُمَّ نَعُودُ إِلَى الْكِتَابِ».', 'صَدِيقٌ جَدِيدٌ'],
  ['عَادَتِ الْكَلِمَةُ', 'عَادَ الْبَاءُ إِلَى مَكَانِهِ، فَصَارَتِ الْكَلِمَةُ «بَابٌ». أَغْلَقَ فَهِيمٌ كِتَابَهُ وَقَالَ: «غَدًا نَقْرَأُ مُغَامَرَةً جَدِيدَةً!»', 'النِّهَايَةُ'],
];

function Scene({ page }) {
  const door = page >= 2;
  return <svg viewBox="0 0 800 420" role="img" aria-label={door ? 'فهيم الفيل أمام باب في الغابة، وحرف الباء يختبئ قربه' : 'فهيم الفيل يحمل كتابًا في غابة خضراء، وحرف الباء يقفز فوقه'}>
    <defs><linearGradient id="sky" x2="0" y2="1"><stop stopColor="#c9f2ee"/><stop offset="1" stopColor="#fff2cc"/></linearGradient></defs>
    <rect width="800" height="420" rx="24" fill="url(#sky)"/><circle cx="660" cy="70" r="38" fill="#ffcf61"/>
    <path d="M0 310 Q200 220 400 310 T800 290 V420 H0Z" fill="#8bcc9b"/><path d="M0 360 Q260 290 450 360 T800 340 V420 H0Z" fill="#56a985"/>
    {[70, 730].map(x => <g key={x}><rect x={x-12} y="160" width="24" height="180" rx="10" fill="#967252"/><circle cx={x} cy="140" r="68" fill="#348974"/><circle cx={x-30} cy="172" r="44" fill="#439e7a"/></g>)}
    {door && <g><rect x="493" y="115" width="150" height="230" rx="65" fill="#e6c18b"/><rect x="507" y="128" width="122" height="217" rx="53" fill="#a86e45"/><circle cx="606" cy="255" r="7" fill="#ffda72"/><rect x="475" y="65" width="185" height="55" rx="13" fill="#fff9e7"/><text x="567" y="104" textAnchor="middle" fontSize="34" fill="#563b2e" direction="rtl">{page === 5 ? 'بَابٌ' : 'ـَابٌ'}</text></g>}
    <g transform={door ? 'translate(-65,0)' : ''}>
      <ellipse cx="340" cy="355" rx="112" ry="16" fill="#337e72" opacity=".25"/>
      <ellipse cx="325" cy="278" rx="78" ry="65" fill="#91a5d4"/>
      <rect x="271" y="303" width="35" height="54" rx="15" fill="#8297ca"/><rect x="337" y="305" width="35" height="52" rx="15" fill="#8297ca"/>
      <circle cx="316" cy="199" r="66" fill="#a7b8e4"/><ellipse cx="269" cy="203" rx="35" ry="47" fill="#8398ca"/><ellipse cx="269" cy="203" rx="23" ry="33" fill="#b8c5e8"/>
      <path d="M357 213 Q406 266 372 287" fill="none" stroke="#a7b8e4" strokeWidth="29" strokeLinecap="round"/>
      <circle cx="341" cy="188" r="6" fill="#263651"/><circle cx="343" cy="186" r="2" fill="white"/><path d="M325 217 Q338 230 350 220" fill="none" stroke="#53638f" strokeWidth="4" strokeLinecap="round"/>
      <path d="M285 259 L332 273 L379 256 L379 312 L332 329 L285 313Z" fill="#ffdf88" stroke="#be8d44" strokeWidth="4"/><path d="M332 274 V326" stroke="#be8d44" strokeWidth="3"/>
    </g>
    <g transform={door ? 'translate(180,75)' : ''}><circle cx="420" cy="90" r="37" fill="#fff7d5"/><text x="420" y="106" textAnchor="middle" fontSize="53" fill="#a65f2f">ب</text></g>
    {[125, 455, 690].map(x => <g key={x}><path d={`M${x} 382v-22`} stroke="#32775e" strokeWidth="3"/><circle cx={x} cy="357" r="8" fill="#ffe292"/></g>)}
  </svg>;
}

export default function StoryDemo() {
  const [page, setPage] = useState(0);
  const [answer, setAnswer] = useState('');
  const [solved, setSolved] = useState(false);
  const [done, setDone] = useState(false);
  const [title, text, chapter] = pages[page];
  function restart() { setPage(0); setAnswer(''); setSolved(false); setDone(false); }
  return <main className="story-demo" dir="rtl">
    <style>{`
      .story-demo{min-height:100vh;background:#f7f4e9;color:#263e43;padding:24px 16px 48px;font-family:inherit}
      .story-demo *{box-sizing:border-box}.story-demo .shell{max-width:880px;margin:auto}
      .story-demo header,.story-demo nav{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .story-demo a{color:#276c5d}.story-demo .tag{font-size:14px;color:#586e68}
      .story-demo article{margin:20px 0;background:white;border:1px solid #e1e8dc;border-radius:28px;overflow:hidden;box-shadow:0 12px 40px #254f4210}
      .story-demo .story-illustration{display:block;width:100%;height:auto;background:#e5f4ea}
      .story-demo .copy{padding:24px 32px}.story-demo h1{font-size:clamp(24px,4vw,34px);margin:8px 0 16px;line-height:1.7}
      .story-demo p{font-size:clamp(21px,3.4vw,28px);line-height:2.2;margin:0 0 16px}
      .story-demo button{font:inherit;font-weight:700;min-height:48px;border-radius:14px;border:1px solid #bfd4ca;background:white;color:#275f52;padding:10px 22px;cursor:pointer}
      .story-demo button:focus-visible{outline:3px solid #c87c20;outline-offset:4px}.story-demo button:disabled{opacity:.45;cursor:default}
      .story-demo .primary{background:#286c5b;color:white;border-color:#286c5b}.story-demo .choices{display:flex;gap:16px;margin:14px 0}.story-demo .choices button{font-size:36px;min-width:75px}
      .story-demo .feedback{font-size:20px;color:#77501b;min-height:44px}.story-demo progress{width:100%;height:9px;accent-color:#286c5b;margin-top:16px}
      .story-demo .done{background:#eef8ed;border-radius:18px;padding:22px;margin-top:18px;text-align:center}.story-demo small{display:block;margin-top:18px;color:#64766e;line-height:1.8}
      @media(max-width:520px){.story-demo .copy{padding:18px}.story-demo{padding:16px 10px}.story-demo nav button{padding:10px 16px}}
    `}</style>
    <div className="shell"><header><Link href="/">أكاديمية عارم</Link><span className="tag">نموذج قصة تفاعلية · ٧ سنوات</span></header>
      <progress max={pages.length} value={page+1} aria-label="التقدم في القصة"/>
      <article><img className="story-illustration" src="/stories/faheem-runaway-letter-generated.png" alt="مشاهد قصة فهيم والحرف الهارب — صورة قصصية مولّدة" fetchPriority="high"/><div className="copy"><span className="tag">{chapter}</span><h1>{title}</h1><p>{text}</p>
        {page === 3 && <section aria-label="اختيار الحرف"><div className="choices">{['ت', 'ب', 'ن'].map(letter => <button key={letter} aria-label={`حرف ${letter}`} aria-pressed={answer === letter} onClick={() => { setAnswer(letter); if (letter === 'ب') setSolved(true); }} disabled={solved}>{letter}</button>)}</div><p className="feedback" role="status">{solved ? 'أَحْسَنْتَ! ب + اب = بَابٌ. لِنُكْمِلِ الْقِصَّةَ!' : answer ? 'حَاوِلْ مَرَّةً أُخْرَى. ابْحَثْ عَنِ الْحَرْفِ ذِي النُّقْطَةِ الْوَاحِدَةِ تَحْتَهُ.' : 'اخْتَرِ الْحَرْفَ الْمُنَاسِبَ.'}</p></section>}
        <nav aria-label="صفحات القصة"><button onClick={() => setPage(p => p-1)} disabled={page === 0}>السابقة</button><span aria-live="polite">{page+1} / {pages.length}</span>{page < pages.length-1 ? <button className="primary" disabled={page === 3 && !solved} onClick={() => setPage(p => p+1)}>التالية</button> : <button className="primary" onClick={() => setDone(true)}>أَنْهَيْتُ الْقِصَّةَ</button>}</nav>
        {done && <section className="done" role="status"><h2>أَحْسَنْتَ يَا صَدِيقَ فَهِيمٍ!</h2><p>مَا الْكَلِمَةُ الَّتِي أَكْمَلْتَهَا؟</p><button onClick={restart}>إعادة القصة من البداية</button></section>}
      </div></article><small>معاينة تجريبية بصورة قصصية مولّدة، بلا تسجيل دخول أو حفظ نقاط. لم يُضَف تسجيل صوتي لهذا النموذج بعد.</small>
    </div>
  </main>;
}
