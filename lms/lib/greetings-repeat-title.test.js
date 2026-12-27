import { expect, it } from 'vitest';
import { greetingsDelivery } from './greetings-delivery.mjs';
import { partTitles, readCatalog, searchCatalog } from './curriculum-units';

const oldTitle = 'أَقْرَأُ الْحِوَارَ وَأُرَدِّدُ';
const newTitle = 'أَسْتَمِعُ وَأُشِيرُ وَأُرَدِّدُ';
const menu = "stage(0,'" + oldTitle + "','story',null)";
const heading = '<h1>' + oldTitle + '</h1>';
const render = async (file, text) => (await greetingsDelivery(
  { name: '1/greetings/' + file, id: 'test' }, async () => Buffer.from(text), () => null
)).toString();

it('keeps the dialogue intact when serving the menu and heading inline or separately', async () => {
  for (const [file, text] of [['meet.js', menu], ['repeat.js', heading],
    ['index.html', '<head></head>' + menu + heading]]) {
    const result = await render(file, text + '<p>' + oldTitle + '</p>');
    expect(result).toBe(text.replaceAll(oldTitle, newTitle) + '<p>' + oldTitle + '</p>');
    expect(await render(file, result)).toBe(result);
  }
  expect(await render('dialogue.js', heading)).toBe(heading);
});

it('updates only lesson 1 part 1 exercise 3, retaining the original fragment and other lessons', () => {
  const lesson = {
    id: 1, path: 'greetings/', title: 'التحية', sheet: 'greetings/writing80.pdf',
    sessions: partTitles.map(title => ({ title, items: [
      {title: oldTitle, number: 3, hash: '#p1-t3'}, {title: oldTitle, number: 4, hash: '#p1-t4'},
    ]})),
  };
  const units = readCatalog([1, 2].map(unit_no => ({unit_no, lessons: [lesson]})));
  const parts = units[0].lessons[0].sessions;
  expect(parts[0].items[0]).toEqual({title: newTitle, number: 3, hash: '#p1-t3'});
  expect(parts[0].items[1].title).toBe(oldTitle);
  expect(parts[1].items[0].title).toBe(oldTitle);
  expect(units[1].lessons[0].sessions[0].items[0].title).toBe(oldTitle);
  expect(lesson.sessions[0].items[0].title).toBe(oldTitle);
  const hits = searchCatalog(units, 'أستمع وأشير وأردّد');
  expect(hits).toHaveLength(1);
  expect(hits[0].lessons[0].results).toEqual([{title: newTitle, number: 3, hash: '#p1-t3', session: 0}]);
});
