'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Image, RefreshCw, Smartphone, Volume2 } from 'lucide-react';
import { displayNumber } from '../../../lib/display-number';

const gapLabels = {
  'ambiguous-vocalized-forms':'يلزم فصل الكلمتين المختلفتين في الحركات والمعنى',
  'word-media-disabled':'الصورة أو التسجيل معطّل من مصدره',
  'word-image-missing':'تحتاج صورة', 'word-audio-missing':'تحتاج تسجيل الكلمة منفردة',
  'sentence-source-links-stale':'تحتاج تحديث ربط مفردات الجملة',
  'sentence-vocabulary-not-ready':'بعض مفردات الجملة لم تكتمل صورها وتسجيلاتها',
  'sentence-media-missing-or-disabled':'صورة الجملة أو تسجيلها مفقود أو معطّل',
  'need-two-ready-picture-choices':'تحتاج صورتين مسموعتين قبل تدريب الاختيار',
  'letter-name-audio-missing':'تحتاج تسجيل اسم الحرف',
  'sentence-prerequisite-unit-not-ready':'تحتاج استكمال النمط التمهيدي أولاً',
  'sentence-token-bank-invalid':'تحتاج مراجعة قطع تركيب الجملة',
  'action-recording-unavailable':'تحتاج تسجيل الفعل قبل تدريب فهمه',
};

export default function SelfLearningOverview({ isAdmin }) {
  const [data, setData] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/learning-journey/self/manage',{cache:'no-store'});
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || 'تعذر تحميل المتابعة.');
      setData(value);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  },[]);
  useEffect(() => { load(); },[load]);
  const modules = (data?.catalog?.modules || []).filter(module => module.available && module.enabled !== false), students = data?.students || [];
  return <section className="jr-editor">
    <div className="jr-toplinks"><Link className="jr-primary" href="/journey">جرّب الرحلة <ArrowLeft size={18}/></Link><Link className="jr-secondary" href="/journey/preview"><Smartphone size={18}/>معاينة الهاتف والحاسوب</Link><button className="jr-secondary" onClick={load} disabled={loading}><RefreshCw size={17}/>تحديث</button></div>
    <h2>تعلّم ذاتي بالصورة والصوت</h2><p>يسمع الطفل ويرى النموذج، ثم يختار ويكوّن الإجابة ويحصل على نتيجة فورية. تُحفظ خطوته وإجاباته والمساعدة تلقائياً؛ لا ينتظر ملاحظة معلم للانتقال. المواد مأخوذة من مكتبة الأكاديمية ومصادر الألعاب الحالية.</p>
    {error && <p className="jr-error" role="alert">{error}</p>}
    {loading && !data ? <p role="status">نحمّل الرحلات…</p> : <>
      <h3>رحلات الطلاب</h3>
      {!students.length ? <p>تظهر هنا رحلات الأطفال بعد أن يبدأوا اللعب. معاينات حسابات الإدارة والمعلمين منفصلة عنها.</p> : <div className="jr-self-table-wrap"><table className="jr-self-table"><thead><tr><th>الطفل</th><th>عوالم مكتملة</th><th>خطوات مكتملة</th><th>استجابات مستقلة</th><th>استجابات بدعم</th></tr></thead><tbody>{students.map(student => <tr key={student.id}><th>{student.name || 'متعلم'}</th><td>{displayNumber(student.completedModules || 0)}</td><td>{displayNumber(student.completedSteps || 0)}</td><td>{displayNumber(student.independentResponses || 0)}</td><td>{displayNumber(student.assistedResponses || 0)}</td></tr>)}</tbody></table></div>}
      <h3>المواد الجاهزة للطفل</h3><div className="jr-self-modules">{modules.map(module => <article key={module.id}><strong>{module.title}</strong><span><Image size={16}/>{displayNumber(module.wordCount || module.wordIds?.length || 0)} مفردة</span><span><Volume2 size={16}/>{displayNumber(module.stepCount || module.totalSteps || module.steps?.length || 0)} خطوة</span></article>)}</div>
      {isAdmin && <><h3>تحرير المواد الأصلية</h3><p>تُحترم الصور والتسجيلات وتفعيلها من مصادرها الأصلية. «المرجع التربوي» يحتفظ بالأهداف السابقة للرجوع إليها؛ لا يعرضها كتعليمات مطوّلة للطفل.</p><div className="jr-toplinks"><Link href="/library/games/picture-quest/topics/manage">اكتشف الصورة</Link><Link href="/library/games/letter-catcher">صياد الحروف</Link><Link href="/library/games/sentence-builder/manage">تكوين الجمل</Link><Link href="/bogga/curriculum">المرجع المحدث</Link></div></>}
      {isAdmin && (data?.catalog?.gaps || []).length > 0 && <details className="jr-self-gaps"><summary>مواد تحتاج استكمالاً قبل عرضها للتعلّم الذاتي ({displayNumber(data.catalog.gaps.length)})</summary><ul>{data.catalog.gaps.map((gap,index) => <li key={gap.id || index}>{typeof gap === 'string' ? gap : [gap.title || gap.label || gap.word || gap.letter || gap.sentenceId || gap.wordId, gap.reason || gap.message || gapLabels[gap.code] || 'تحتاج مراجعة المادة الأصلية'].filter(Boolean).join(' — ')}</li>)}</ul></details>}
    </>}
  </section>;
}
