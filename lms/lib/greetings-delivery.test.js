import { describe, expect, it, vi } from 'vitest';
import { greetingsDelivery } from './greetings-delivery.mjs';
import { unitResponse } from './unit-resource';

const page = { name:'1/greetings/index.html', id:'student', contentType:'text/html', filename:'index.html' };
const resolve = name => ({ id:name });
const html = `<head><link rel="preload" href="art/cover.webp" as="image">
<link rel="preload" as="style" href="dialogue.css?v=1">
<link rel="stylesheet" href="../classroom.css?v=words6a">
<style>.cover{background:url(art/cover.webp)}.items{background:url(art/items.webp)}
.scene{background:url(art/scenes.jpg)}.sheet{background:url(art/story.png)}</style></head>
<body><img src="art/logo.svg"><script>
const css='<link rel="stylesheet" href="dialogue.css?v=3">';
const preload=new Image();preload.src='art/scenes.jpg';
if(index===0)frame.fetchPriority='high';
</script></body>`;
const read = async id => Buffer.from(id === page.id ? html : id === '1/classroom.css' ? '.menu{color:red}' : id);

describe('Greetings lesson delivery', () => {
  it('includes the original cover and menu assets, not future exercises, in the authorized page', async () => {
    const bytes = await greetingsDelivery(page,read,resolve);
    const content = bytes.toString();
    expect(content).toContain('<style>.menu{color:red}</style>');
    for (const name of ['cover.webp','items.webp','logo.svg']) {
      expect(content).toContain((await read('1/greetings/art/'+name)).toString('base64'));
      expect(content).not.toContain('art/'+name);
    }
    expect(content).not.toContain('rel="preload"');
    expect(content).not.toContain("preload.src='art/scenes.jpg'");
    expect(content).toContain('url(art/scenes.jpg)');
    expect(content).toContain('rel="stylesheet" href="dialogue.css?v=3"');
    expect(content).toContain('url(art/story.webp)');
    expect(content).toContain("frame.fetchPriority=index<2?'high':'low'");
    const request = new Request('https://example.org/',{headers:{range:'bytes=5-49'}});
    const result = unitResponse(request,page,bytes);
    expect(result.headers.get('cache-control')).toContain('private, no-store');
    expect(result.headers.get('content-range')).toBe('bytes 5-49/'+bytes.length);
    expect(await result.text()).toBe(content.slice(5,50));
  });
  it('uses only resolved files, tolerates missing optional objects and rejects a missing main page', async () => {
    const lookup = vi.fn(async id => {
      if (id === page.id) return read(id);
      throw Error('Unavailable file');
    });
    const content = (await greetingsDelivery(page,lookup,name => name.endsWith('cover.webp') ? resolve(name) : null)).toString();
    expect(lookup.mock.calls).toEqual([['student'],['1/greetings/art/cover.webp']]);
    expect(content).toContain('fetchpriority="high"');
    expect(content).toContain('url(art/story.png)');
    expect(content).toContain('href="../classroom.css?v=words6a"');
    await expect(greetingsDelivery({...page,id:'missing'},lookup,resolve)).rejects.toThrow('Unavailable file');
  });
  it('changes only the known story references and preserves other lessons and binary media', async () => {
    const source = Buffer.from('url(art/story.png)');
    for (const filename of ['dialogue.css','repeat.css']) {
      const result = await greetingsDelivery({name:'1/greetings/'+filename},async()=>source,resolve);
      expect(result.toString()).toBe('url(art/story.webp)');
    }
    for (const name of ['1/introductions/index.html','1/greetings/art/story.png','1/greetings/audio/meeting/dialogue.mp3']) {
      expect(await greetingsDelivery({name},async()=>source,resolve)).toBe(source);
    }
  });
});
