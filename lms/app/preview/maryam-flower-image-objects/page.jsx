import StoryReader from '../../library/stories/[slug]/StoryReader';
import { applyMaryamFlowerImageObjects } from '../../../lib/maryam-flower-object-layers';
import source from '../../../content/stories/maryam-and-the-flower/source-story-20261211.json';
import pages from '../../../content/stories/maryam-and-the-flower/image-vocabulary-20261211.json';

export const metadata = { title: 'معاينة عناصر مريم والزهرة', robots: { index: false, follow: false } };

export default function MaryamFlowerImageObjectsPreview() {
  const story = { ...source, content: applyMaryamFlowerImageObjects(source.content, pages) };
  return <main><StoryReader story={story} alreadyRead={false} isTeacher isPublic /></main>;
}
