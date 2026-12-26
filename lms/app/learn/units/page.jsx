import { redirect } from 'next/navigation';
import { getUnitAccess } from '../../../lib/unit-access';
import { loadUnitDirectory } from '../../../lib/curriculum-directory';
import UnitLibrary from '../../bogga/curriculum/UnitLibrary';
import styles from '../../bogga/curriculum/UnitLibrary.module.css';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'وحدات المستوى الأوّل | أكاديمية عارم',
  robots: { index: false, follow: false },
};

export default async function UnitsPage({ searchParams }) {
  const child = searchParams?.child;
  const request = child ? { url: 'https://www.aarem.net/learn/units?child=' + encodeURIComponent(child) } : null;
  const { audience, status } = await getUnitAccess(request);
  if (status === 401) redirect('/auth/login?next=/learn/units');
  if (status !== 200 || !['admin', 'teacher', 'learner'].includes(audience)) {
    const retry = status === 503;
    return <section className={styles.shell} dir="rtl" lang="ar">
      <div className={styles.empty} role="alert">
        <h1>وحدات المستوى الأوّل</h1>
        <p>{retry ? 'تعذّر التحقّق من الحساب الآن.' : 'لا يملك هذا الحساب صلاحية فتح الوحدات.'}</p>
        {retry ? <a href="/learn/units">إعادة المحاولة</a> : <a href="/">العودة إلى الأكاديمية</a>}
      </div>
    </section>;
  }
  const units = await loadUnitDirectory();
  return <UnitLibrary units={units} failed={!units.length} audience={audience} />;
}
