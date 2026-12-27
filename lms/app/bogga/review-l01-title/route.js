// Temporary staff review in this preview only. Do not promote this route.
import { getUnitAccess } from '../../../lib/unit-access';
import { unitHeaders } from '../../../lib/unit-resource';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (process.env.VERCEL_ENV !== 'preview') return new Response(null, { status: 404 });
  const { status, audience } = await getUnitAccess(request);
  if (status !== 200 || audience !== 'admin') {
    return new Response(null, { status: status === 200 ? 403 : status, headers: unitHeaders });
  }
  return new Response(review, { headers: { ...unitHeaders, 'Content-Type': 'text/html; charset=utf-8' } });
}

const review = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">
<title>أكاديمية عارم | مقارنة عنوان التدريب 3</title>
<style>
@font-face{font-family:Cairo;src:url('/learn/units/1/fonts/cairo.woff') format('woff');font-weight:200 1000;font-display:swap}
@font-face{font-family:Naskh;src:url('/learn/units/1/fonts/naskh.woff') format('woff');font-weight:100 900;font-display:swap}
*{box-sizing:border-box}body{margin:0;background:#f6f7fb;color:#172d4e;font:600 15px/1.75 Cairo,Arial,sans-serif}
main{max-width:1120px;width:94%;margin:0 auto;padding:18px 0 23px}
header,.brand,.strip,.title,.row,.scene,footer,.sceneLabel,.step{display:flex;align-items:center}
header,footer,.strip,.sceneLabel{justify-content:space-between;gap:12px}
header{border-bottom:1px solid #d7dfeb;padding-bottom:13px}
.brand{gap:10px;font-size:18px;font-weight:850;color:#162b49}.brand img{width:42px;height:42px}.state{font-size:13px;font-weight:800;color:#815516;background:#fff2d5;padding:4px 13px;border-radius:8px}
h1,h2,h3,p{margin:0}h1{font-size:clamp(23px,2.2vw,31px);font-weight:850}
.intro{margin:16px 0}.intro p{font-size:14px;color:#51647d}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:17px}
.version{--accent:#8a4724;--tint:#fff1e6;--outline:#e6bfa5;display:flex;flex-direction:column;min-width:0;background:#fff;border:1px solid #dbe2ec;border-radius:18px;overflow:hidden;box-shadow:0 5px 18px #10245006}
.new{--accent:#036652;--tint:#e1f5ed;--outline:#92d6bb}
.strip{padding:11px 18px;color:var(--accent);background:var(--tint)}.strip h2{font-size:19px;font-weight:850}.strip span{font-size:13px;font-weight:700}
.pad{padding:14px 17px 16px;display:flex;flex:1;flex-direction:column;gap:12px}
h3{font-size:14px;display:flex;align-items:center;gap:8px;margin-bottom:6px;font-weight:800}
h3 svg,.row svg{width:18px;height:18px;flex:none;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
h3 svg{color:#563bbb}.exercise{padding:11px 13px 14px;background:linear-gradient(171deg,#eff7ff 0%,#f7faff 48%,#f6f5ff 100%);border-radius:13px;border:1px solid #dee5f3}
.title{gap:10px;flex-wrap:wrap;color:#192851}.tag{font-weight:850;font-size:13px;border-radius:9px;background:#eae6ff;color:#563bbb;padding:4px 10px}
.title strong{font:750 clamp(24px,2.3vw,30px)/1.68 Naskh,serif}
.scene{gap:14px;margin-top:7px}.scene img{display:block;width:43%;aspect-ratio:3/2;height:auto;object-fit:contain;border-radius:11px;box-shadow:0 2px 8px #19285110}
.sceneLabel{color:#586585;font-size:12px;gap:6px;margin-bottom:7px}.step{color:#563bbb;font:700 17px/1.6 Naskh,serif}
.prompt{flex:1}.prompt p{font:700 clamp(18px,1.78vw,22px)/1.72 Naskh,serif;color:#192851}
.contents{margin-top:auto}.index{border:1px solid #dfe4ee;border-radius:12px;padding:6px;background:#fff}
.row{gap:12px;font:650 20px/1.75 Naskh,serif;min-height:44px;padding:4px 10px;color:#405271;border:1px solid transparent;border-radius:8px}
.row bdi{background:#f0ecff;color:#5537a6;font:750 14px/2 Cairo,Arial,sans-serif;min-width:29px;text-align:center;border-radius:8px}
.row svg{color:#563bbb;margin-inline-start:auto}.row.current{font-size:22px;font-weight:750;color:var(--accent);background:var(--tint);border-color:var(--outline)}
.current bdi{background:white;color:var(--accent)}.current svg{color:var(--accent)}
footer{margin-top:14px;padding:12px 0;font-size:13px;flex-wrap:wrap;line-height:1.85;color:#485c75}
footer b{color:#172d4e}.links{display:flex;flex-wrap:wrap;gap:8px}a{text-decoration:none;background:#fff;border:1px solid #d8dfed;color:#4d389d;border-radius:10px;font-weight:800;display:inline-block;padding:8px 13px}a:focus-visible{outline:3px solid #815516}a:hover{background:#eee9ff}a.next{background:#563bbb;color:white}
@media(max-width:880px){.pad{padding:12px}.sceneLabel{flex-wrap:wrap}.scene{gap:9px}.title strong{font-size:23px}.tag{font-size:12px}.grid{gap:12px}.row{font-size:18px}.row.current{font-size:20px}}
@media(max-width:735px){main{width:min(95%,545px);padding-top:12px}.grid{grid-template-columns:1fr}.strip h2{font-size:17px}.brand{font-size:16px;gap:6px}.brand img{width:32px;height:32px}.state{font-size:11px;padding:4px 8px}.title{gap:6px}.sceneLabel{font-size:11px}.intro p{font-size:13px}.scene img{width:41%}.prompt p{font-size:18px}.strip{padding:9px 13px}.strip span{font-size:12px}footer{margin:0 4px}}
@page{size:A4 landscape;margin:8mm}
@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{background:white}main{width:100%;padding:0;max-width:none}.grid{grid-template-columns:repeat(2,1fr);gap:14px}.version{box-shadow:none;break-inside:avoid}.intro{margin:10px 0}.pad{gap:9px;padding:12px}.strip{padding:7px 13px}h1{font-size:24px}.title strong{font-size:26px}.scene img{width:175px}.prompt p{font-size:20px}.row{min-height:37px;padding:2px 10px}.links{display:none}footer{padding:4px 0;margin-top:10px}header{padding-bottom:8px}}
</style></head>
<body><main><header><div class="brand"><img alt="" src="/learn/units/1/greetings/art/logo.svg">أكاديمية عارم</div><span class="state">معاينة قبل الدمج</span></header>
<div class="intro"><h1>عنوان التدريب 3 في الشاشة والفهرس</h1><p>الوحدة الأولى &nbsp; / &nbsp; الدرس 1 &nbsp; · &nbsp; التحيّة والتعارف &nbsp; / &nbsp; الجزء 1 &nbsp; · &nbsp; أستمع وأفهم</p></div>
<div class="grid"><section class="version old"><div class="strip"><h2>النسخة السابقة</h2><span>المنشورة حاليًا</span></div>
 <div class="pad"><div><h3><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="14" rx="2"/><path d="M12 17v4m-4 0h8"/></svg>شاشة التدريب</h3>
 <div class="exercise"><div class="title"><span class="tag">التَّدْرِيبُ 3</span><strong>أَقْرَأُ الْحِوَارَ وَأُرَدِّدُ</strong></div>
 <div class="scene"><img src="/learn/units/1/greetings/art/dialogue-turns/greeting-bilal.webp" alt="بلال يحيّي مريم عند المدرسة"><div class="prompt"><div class="sceneLabel"><span class="step">التَّحِيَّةُ</span><span>الموقف 1 من 4</span></div><p>أَشِرْ إِلَى مَنْ يَتَكَلَّمُ، ثُمَّ رَدِّدْ كَلَامَهُ.</p></div></div></div></div>
 <div class="contents"><h3><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h12M3 12h12M3 18h12m5-12h1m-1 6h1m-1 6h1"/></svg>فهرس الدرس</h3><div class="index"><div class="row"><bdi dir="ltr">2</bdi><span>لِقَاءُ بِلَالٍ وَمَرْيَمَ</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M17 17 6 6m0 10V6h10"/></svg></div><div class="row current"><bdi dir="ltr">3</bdi><span>أَقْرَأُ الْحِوَارَ وَأُرَدِّدُ</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M17 17 6 6m0 10V6h10"/></svg></div><div class="row"><bdi dir="ltr">4</bdi><span>صَبَاحٌ أَمْ مَسَاءٌ؟</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M17 17 6 6m0 10V6h10"/></svg></div></div></div></div></section><section class="version new"><div class="strip"><h2>النسخة الجديدة</h2><span>بانتظار موافقتك</span></div>
 <div class="pad"><div><h3><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="14" rx="2"/><path d="M12 17v4m-4 0h8"/></svg>شاشة التدريب</h3>
 <div class="exercise"><div class="title"><span class="tag">التَّدْرِيبُ 3</span><strong>أَسْتَمِعُ وَأُشِيرُ وَأُرَدِّدُ</strong></div>
 <div class="scene"><img src="/learn/units/1/greetings/art/dialogue-turns/greeting-bilal.webp" alt="بلال يحيّي مريم عند المدرسة"><div class="prompt"><div class="sceneLabel"><span class="step">التَّحِيَّةُ</span><span>الموقف 1 من 4</span></div><p>أَشِرْ إِلَى مَنْ يَتَكَلَّمُ، ثُمَّ رَدِّدْ كَلَامَهُ.</p></div></div></div></div>
 <div class="contents"><h3><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h12M3 12h12M3 18h12m5-12h1m-1 6h1m-1 6h1"/></svg>فهرس الدرس</h3><div class="index"><div class="row"><bdi dir="ltr">2</bdi><span>لِقَاءُ بِلَالٍ وَمَرْيَمَ</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M17 17 6 6m0 10V6h10"/></svg></div><div class="row current"><bdi dir="ltr">3</bdi><span>أَسْتَمِعُ وَأُشِيرُ وَأُرَدِّدُ</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M17 17 6 6m0 10V6h10"/></svg></div><div class="row"><bdi dir="ltr">4</bdi><span>صَبَاحٌ أَمْ مَسَاءٌ؟</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M17 17 6 6m0 10V6h10"/></svg></div></div></div></div></section></div>
<footer><div><b>تغيّر العنوان وحده.</b> بقيت التعليمة والصور والتسجيلات وطريقة الإجابة كما هي.<br>تعرض المقارنة مقتطفًا من شاشة التدريب والصفوف 2 إلى 4 من الفهرس.</div>
<div class="links"><a href="https://www.aarem.net/learn/units/1/greetings/index.html#p1-t3" target="_blank" rel="noopener noreferrer">فتح التدريب المنشور ↖</a><a class="next" href="/learn/units/1/greetings/index.html#p1-t3" target="_blank" rel="noopener noreferrer">تجربة التصحيح ↖</a></div>
</footer></main></body></html>`;
