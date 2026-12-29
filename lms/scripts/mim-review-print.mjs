import { createHash } from 'node:crypto';
import { PDFDict, PDFName, PDFRawStream, PDFRef, decodePDFRawStream } from 'pdf-lib';

// Run after applyM172 and before saving the learner workbook.
export function workbook(doc) {
  if (doc.getPageCount() !== 19) throw Error('Expected the 19-page learner workbook');
  const ref = doc.getPage(18).node.get(PDFName.of('Contents'));
  const stream = doc.context.lookup(ref, PDFRawStream);
  const source = Buffer.from(decodePDFRawStream(stream).decode());
  if (createHash('sha256').update(source).digest('hex') !==
      '50a1cceb0c9a015bcab5a23cbd1216fbe5329ac38ef8476d3c2dc393db03bb3b') {
    throw Error('Unexpected workbook page 19 after M172');
  }

  // In this verified stream, lines 390–430 contain the entire solved
  // example, including the tinted box, operators and ActualText spans.
  const lines = source.toString('latin1').split('\n');
  // Translate each complete row to put their centres 81 pt apart. The
  // text, outlines and answer order of each row stay together unchanged.
  const row = (first, last, dy) => [
    'q', '1 0 0 1 0 ' + dy + ' cm', ...lines.slice(first - 1, last), 'Q',
  ];
  const next = [
    ...lines.slice(0, 389),
    ...row(431, 486, 46),
    ...row(487, 542, 26),
    ...row(543, 598, 6),
    ...lines.slice(598), // divider and original clapping task, including مَرْ / يَ / مُ
  ].join('\n');
  doc.context.assign(ref, doc.context.flateStream(Buffer.from(next, 'latin1')));
}

// Lesson 2, teacher guide p. 4, step 1. The three lines are HarfBuzz-shaped
// at the original 14 pt in the two Noto Naskh Arabic subsets already embedded.
// Their baselines and right edge are unchanged. Keep the audio list verbatim.

const lines = [
  [
    'انطلق من «اِسْمِي مَرْيَمُ». اقرأ الكلمات الستّ من اليمين، وردّد مع الطفل',
    `/F2+0 14 Tf 1 0 0 1 72.522 625.0398 Tm <888c1f0506078908078d> Tj 1 0 0 1 128.466 627.1258 Tm <09> Tj 1 0 0 1 126.366 625.0398 Tm <8d8e8f070102030403050607020807> Tj 1 0 0 1 205.438 626.0898 Tm <09> Tj 1 0 0 1 201.294 625.0398 Tm <0a0b0506070c0d040e0f05060710111206071314> Tj 1 0 0 1 303.634 626.6918 Tm <15> Tj 1 0 0 1 300.764 625.0398 Tm <16> Tj 1 0 0 1 309.626 626.1038 Tm <17> Tj 1 0 0 1 308.156 625.0398 Tm <18> Tj 1 0 0 1 314.848 626.2858 Tm <19> Tj 1 0 0 1 312.958 625.0398 Tm <11> Tj 1 0 0 1 320.938 626.5798 Tm <17> Tj 1 0 0 1 318.614 625.0398 Tm <08071a> Tj 1 0 0 1 339.6 623.7238 Tm <1b> Tj 1 0 0 1 337.71 625.0398 Tm <04> Tj 1 0 0 1 347.58 625.2778 Tm <19> Tj 1 0 0 1 343.492 625.0398 Tm <1c> Tj 1 0 0 1 353.39 623.7238 Tm <1b> Tj 1 0 0 1 352.704 625.0398 Tm <061d070208071e0e1f8006> Tj`,
  ],
  [
    'كلّ كلمة ثمّ ما تحتها. في «مَدْرَسَة» الميم بفتحتها «مَ»، والمقطع الأوّل «مَدْ».',
    `/F2+0 14 Tf 1 0 0 1 49.856 606.0398 Tm <1314> Tj 1 0 0 1 60.776 607.9718 Tm <19> Tj 1 0 0 1 58.536 606.0398 Tm <a0> Tj 1 0 0 1 67.496 607.5798 Tm <17> Tj 1 0 0 1 65.172 606.0398 Tm <081d07> Tj /Fmeem 14 Tf 1 0 0 1 80.446 606.0398 Tm <003d> Tj /F2+0 14 Tf 1 0 0 1 91.394 607.4258 Tm <09> Tj 1 0 0 1 88.776 606.0398 Tm <8f> Tj /Fmeem 14 Tf 1 0 0 1 95.328 606.0398 Tm <000c> Tj /F2+0 14 Tf 1 0 0 1 95.328 606.0398 Tm <930607891f8a0405068f070114> Tj 1 0 0 1 162.444 607.5798 Tm <17> Tj 1 0 0 1 160.4 606.0398 Tm <991d070d818283828c85071603040506071486> Tj 1 0 0 1 260.472 606.3758 Tm <17> Tj 1 0 0 1 256.72 606.0398 Tm <1c> Tj 1 0 0 1 267.486 607.3838 Tm <17> Tj 1 0 0 1 265.932 606.0398 Tm <8e> Tj 1 0 0 1 273.576 607.9718 Tm <19> Tj 1 0 0 1 271.336 606.0398 Tm <a0> Tj 1 0 0 1 280.296 607.5798 Tm <17> Tj 1 0 0 1 277.972 606.0398 Tm <081d071a> Tj /Fmeem 14 Tf 1 0 0 1 302.864 606.0398 Tm <0054> Tj /F2+0 14 Tf 1 0 0 1 308.744 606.0398 Tm <07130d81828384070d0807> Tj 1 0 0 1 360.866 607.6358 Tm <09> Tj 1 0 0 1 357.926 606.0398 Tm <168b0786040e8707> Tj 1 0 0 1 402.026 609.9878 Tm <09> Tj 1 0 0 1 396.916 606.0398 Tm <8887> Tj`,
  ],
  [
    'قارن «مَ» و«مَا»، «مُ» و«مُو»، «مِ» و«مِي». غيّر الترتيب واطلب منه الإشارة.',
    `/F2+0 14 Tf 1 0 0 1 53.286 587.0398 Tm <13908e0d919293060794950807960e97068f07960384118205060711> Tj 1 0 0 1 198.592 586.4798 Tm <09> Tj 1 0 0 1 196.772 587.0398 Tm <03980713141a> Tj 1 0 0 1 232.444 585.7238 Tm <1b> Tj 1 0 0 1 230.274 587.0398 Tm <081d8f0714> Tj 1 0 0 1 260.92 585.7238 Tm <1b> Tj 1 0 0 1 257.896 587.0398 Tm <991d0701149a> Tj 1 0 0 1 291.496 588.6918 Tm <15> Tj 1 0 0 1 288.948 587.0398 Tm <081d8f0714> Tj 1 0 0 1 318.838 588.6918 Tm <15> Tj 1 0 0 1 316.57 587.0398 Tm <991d0701140d> Tj 1 0 0 1 346.936 588.5798 Tm <17> Tj 1 0 0 1 344.612 587.0398 Tm <081d8f0714> Tj 1 0 0 1 374.278 588.5798 Tm <17> Tj 1 0 0 1 372.234 587.0398 Tm <991d079c8e0d12> Tj`,
  ],
];

export function guide(doc) {
  const ref = PDFRef.of(138);
  const form = doc.context.lookup(ref, PDFRawStream);
  const bytes = Buffer.from(decodePDFRawStream(form).decode());
  if (doc.getPageCount() !== 8 || createHash('sha256').update(bytes).digest('hex') !==
      '42705a9cd88ab02a769ce573c3381ca52d21a8f4a7294436cb666346df5d9760') {
    throw Error('Unexpected lesson 2 teacher guide p. 4');
  }
  const source = bytes.toString('latin1');
  const spans = [...source.matchAll(/\/Span << \/ActualText /g)];
  const replacement = lines.map(([text, run]) => {
    const hex = Buffer.from(text, 'utf16le').swap16().toString('hex');
    return `/Span << /ActualText <FEFF${hex}> >> BDC\n.094118 .184314 .313725 rg\nBT ${run} ET\nEMC\nQ\nq\n`;
  }).join('');
  const content = source.slice(0, spans[0].index) + replacement + source.slice(spans[3].index);
  const resources = form.dict.lookup(PDFName.of('Resources'), PDFDict).clone();
  const fonts = resources.lookup(PDFName.of('Font'), PDFDict).clone();
  fonts.set(PDFName.of('Fmeem'), PDFRef.of(16));
  resources.set(PDFName.of('Font'), fonts);
  const attrs = Object.fromEntries(form.dict.entries().map(([k,v]) => [k.decodeText(), v]));
  delete attrs.Filter;
  delete attrs.Length;
  delete attrs.DecodeParms;
  attrs.Resources = resources;
  doc.context.assign(ref, doc.context.flateStream(Buffer.from(content, 'latin1'), attrs));
}

// Teacher guide p. 8, workbook p. 19. Replace only the three lines under
// «حرفان ومقطع», retaining the original 14.25 pt Noto Naskh Arabic subset,
// baselines and right margin. The next row already contains the M172 patch.
export function key(doc) {
  const ref = PDFRef.of(54);
  const stream = doc.context.lookup(ref, PDFRawStream);
  const bytes = Buffer.from(decodePDFRawStream(stream).decode());
  if (doc.getPageCount() !== 8 || createHash('sha256').update(bytes).digest('hex') !==
      '88072ece7dfff0e15dfa357578c04830fdba59eedea478d10bde191d3edf5611') {
    throw Error('Unexpected lesson 2 teacher guide p. 8 after M172');
  }

  const lines = [
    [
      'دَعِ الطفل يجمع الحرفين بنفسه، ثمّ يختار المقطع ويقرؤه بصوت مسموع.',
      `1 0 0 1 81.1535 329.7488 Tm <2ec31c07a30a20101c1d1320aec70b8c191820970c8c070809201b118dba1920> Tj 1 0 0 1 270.1085 331.3733 Tm <01> Tj 1 0 0 1 267.116 329.7488 Tm <0203200484a31e8e13200506bd0bbb0809209707b919200e1e0c080920> Tj 1 0 0 1 428.38325 324.9608 Tm <9c> Tj 1 0 0 1 424.2935 329.7488 Tm <c3> Tj 1 0 0 1 434.73875 331.81505 Tm <9b> Tj 1 0 0 1 432.9005 329.7488 Tm <92> Tj`,
    ],
    [
      'في السّطر الأخير، لا تُظْهِر المثال على الشّاشة إلّا إذا طلب الطفل المساعدة.',
      `1 0 0 1 78.104 309.2288 Tm <2e8f948311a3070809200e1e0c0809209fa41f2009ca89208b> Tj 1 0 0 1 209.90225 313.48955 Tm <01> Tj 1 0 0 1 205.54175 309.2288 Tm <818920a19011> Tj 1 0 0 1 243.44675 310.55405 Tm <01> Tj 1 0 0 1 239.357 309.2288 Tm <8a08092088a483201511b1070809200b> Tj 1 0 0 1 322.61975 305.70905 Tm <9c> Tj 1 0 0 1 320.411 309.2288 Tm <b5> Tj 1 0 0 1 330.91325 311.9648 Tm <9e> Tj 1 0 0 1 325.84025 309.2288 Tm <a8> Tj 1 0 0 1 335.58725 311.92205 Tm <ab> Tj 1 0 0 1 334.8035 309.2288 Tm <a0208b8120040b06b6808109200b0c> Tj 1 0 0 1 408.134 309.6278 Tm <01> Tj 1 0 0 1 404.01575 309.2288 Tm <a30809201abd> Tj`,
    ],
    [
      'الإجابات بالترتيب «مُو، مِي، مَا». أَخْفِ الخيارين واطلب منه أن يُعيد القراءة.',
      `1 0 0 1 70.10975 288.7088 Tm <2e8fc5090b8c0809209406a2> Tj 1 0 0 1 128.81975 289.9058 Tm <ab> Tj 1 0 0 1 127.0955 288.7088 Tm <1920911420848e0a209fa41f09182005191b1106ba080920> Tj 1 0 0 1 258.23825 287.3693 Tm <9c> Tj 1 0 0 1 254.53325 288.7088 Tm <c4> Tj 1 0 0 1 269.43875 290.8748 Tm <9e> Tj 1 0 0 1 266.1755 288.7088 Tm <b6> Tj 1 0 0 1 275.56625 295.3778 Tm <9b> Tj 1 0 0 1 275.2385 288.7088 Tm <14202e9a11> Tj 1 0 0 1 296.585 290.2763 Tm <9b> Tj 1 0 0 1 294.2195 288.7088 Tm <0a20041a> Tj 1 0 0 1 318.88625 287.3693 Tm <9c> Tj 1 0 0 1 316.6775 288.7088 Tm <0a20041c> Tj 1 0 0 1 338.60825 290.3903 Tm <ab> Tj 1 0 0 1 336.01475 288.7088 Tm <0a9d209f06a00b8d0811132010111311a7c68109> Tj`,
    ],
  ];
  const source = bytes.toString('latin1');
  const spans = [...source.matchAll(/\/Span << \/ActualText /g)];
  const start = spans[31].index;
  const end = source.indexOf('EMC\n', spans[33].index) + 4;
  const replacement = lines.map(([text, run]) => {
    const hex = Buffer.from(text, 'utf16le').swap16().toString('hex');
    return `/Span << /ActualText <feff${hex}> >> BDC\nBT /F4+0 14.25 Tf 17.1 TL ${run} ET\nEMC\n`;
  }).join('.098039 .176471 .294118 rg\n');
  const content = source.slice(0, start) + replacement + source.slice(end);
  const attrs = Object.fromEntries(stream.dict.entries().map(([k,v]) => [k.decodeText(), v]));
  delete attrs.Filter;
  delete attrs.Length;
  delete attrs.DecodeParms;
  doc.context.assign(ref, doc.context.flateStream(Buffer.from(content, 'latin1'), attrs));
}
