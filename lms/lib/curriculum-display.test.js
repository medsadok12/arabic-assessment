import { describe, it, expect } from 'vitest';
import { parseDisplayDocument, parseDocument } from './curriculum-format';

describe('curriculum display Markdown', () => {
  it('يبني جدولاً بعناوين وخلايا واتجاهات محاذاة، دون تمرير صف الفاصل كنص', () => {
    const blocks = parseDisplayDocument('# وحدة\n\n| الهدف | الدليل |\n| :--- | ---: |\n| **تسمية** | `T01-O01` |\n| قراءة | ملاحظة |\n\n## التالي');
    expect(blocks).toEqual([
      { kind: 'heading', level: 1, text: 'وحدة' },
      { kind: 'table', headers: ['الهدف', 'الدليل'], rows: [['**تسمية**', '`T01-O01`'], ['قراءة', 'ملاحظة']], alignments: ['left', 'right'] },
      { kind: 'heading', level: 2, text: 'التالي' },
    ]);
  });
  it('لا يقطع أنبوباً مهرباً أو داخل الشيفرة إلى عمود جديد، ويحفظ الصف غير المطابق', () => {
    const blocks = parseDisplayDocument('اسم | مثال\n--- | :---:\nأ\\|ب | `x|y`\n| صف | زائد | محفوظ |');
    expect(blocks[0]).toEqual({ kind: 'table', headers: ['اسم', 'مثال'], alignments: ['start', 'center'], rows: [['أ|ب', '`x|y`']] });
    expect(blocks[1]).toEqual({ kind: 'paragraph', text: '| صف | زائد | محفوظ |' });
  });
  it('يبقي النص الحرفي داخل سياج الشيفرة ووسوم HTML غير مفسرة', () => {
    expect(parseDisplayDocument('```html\n<script>alert(1)</script>\n| لا | جدول |\n```\n<img src=x onerror=alert(1)>')).toEqual([
      { kind: 'code', text: '<script>alert(1)</script>\n| لا | جدول |' },
      { kind: 'paragraph', text: '<img src=x onerror=alert(1)>' },
    ]);
  });
  it('يجمع القوائم ويحافظ على عقد المحلل القديم المستخدم للتصدير', () => {
    expect(parseDisplayDocument('- واحد\n- اثنان\n\n3. ثالث\n4. رابع')).toEqual([
      { kind: 'list', ordered: false, items: ['واحد', 'اثنان'] },
      { kind: 'list', ordered: true, start: 3, items: ['ثالث', 'رابع'] },
    ]);
    expect(parseDocument('# عنوان\n- نص\n| أ | ب |')).toEqual([{ kind: 'heading', text: 'عنوان' }, { kind: 'bullet', text: 'نص' }, { kind: 'paragraph', text: '| أ | ب |' }]);
    expect(parseDisplayDocument('## C#')[0].text).toBe('C#');
    expect(parseDisplayDocument('| هدف |\n| --- |\n| قراءة |')[0]).toMatchObject({ kind: 'table', headers: ['هدف'], rows: [['قراءة']] });
  });
});
