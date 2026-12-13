import { notFound } from 'next/navigation';
import { studyItems } from '../../../lib/owner-study';
import LessonsShelf from './LessonsShelf';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'دروس طلبتي | أكاديمية عارم', robots: { index: false, follow: false } };

export default async function MyLessons() {
  const items = await studyItems();
  if (!items) notFound();
  return <LessonsShelf initialItems={items} />;
}
