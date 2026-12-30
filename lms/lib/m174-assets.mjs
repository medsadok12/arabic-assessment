// Final takes only. Keep the previous comparison copies out of the lesson.
export const m174Clips = Object.freeze({
  baloon: ['baloon.wav', 'b4356a06aa4b4707e2f1a918705958aa62839f3412275a741f7eeb1ca7d26b84'],
  feel: ['feel.mp3', '3ccdfcbd3b1f8f975d12b20183dc54d1cf18f4aee773fd44ce33508014bc6139'],
  haal: ['haal.mp3', '785b107fb0ec0442fbc2022fd5249dc013eaeff31f4e8ab5ab959dc009ffc909'],
  haleeb: ['haleeb.mp3', '7c5bd33b07643b8adb7a056990b61320e1ff819ad6fadcb161a8d226520d9060'],
  la: ['la.mp3', '41e3463a636c849cdf796451d2976fac1c7919dac19ce45e713df98edd5bd885'],
  laam: ['laam.mp3', 'c713ca17e2d332a998a09d75aac557b9ae30dd400e558fdc6978a27b8fa64abd'],
  laban: ['laban.mp3', '22868332da15ec9d6812f4e1f096505471b814f0044ad48321eaca5aedd0d11f'],
  layla: ['layla.mp3', 'faba3fa9062fbeccc5a711b916fff77a6a91482f1be9077b9808eebf3b303e1e'],
  laymoon: ['laymoon.mp3', '11074b227f3afb2513244701d2dc218e2b04fb7e86b627efda545b7ce32da1bd'],
  lee: ['lee.wav', '1369f6091ca57992bcc45f4c4cd9a5a4a714caaff09da86e76c190b4b83ba070'],
  li: ['li.mp3', '7fc46af5a9de78dcd3f4d0b93e381bf8425c0cf2449cc8610594e287549c25ca'],
  lisan: ['lisan.mp3', '9c377329923ce46f7fcbcc126a0568d67abec802e76530719dcb913e0e92263a'],
  loo: ['loo.wav', 'c9a695e0a1a9c5eb1fc9a7cc12ea2ca4d997cdb86d808d66e41c146a40f67f5e'],
  lu: ['lu.mp3', '8c315d372fca1a7a65a931a61894f40ba3043862530c0d56ec3929de21718430'],
  luba: ['luba.mp3', '2991661920da3b163ccc07f61583da2ea47876d4c8d1daa14d8e90e699c56fa0'],
  maa: ['maa.wav', '54809c9ea5519daea5107caedfa179db5c3b2d6483fcd048e14f95338f804292'],
  madrasa: ['madrasa.mp3', '866b28f824db8031099902610fc16c49c068b0928369949ea0344e74086a5aa9'],
  mama: ['mama.mp3', '13cfa8d10dfe6e31acf959302156700c46a8f554937cadb3f3a7dd5ba872a185'],
  mar: ['mar.mp3', 'f94b9593c94a40ecf0557afa2f6e7e34ced1086f4a2a6be0bf20aaa58960da2e'],
  maryam: ['maryam.wav', 'cb4cb034cfa45ed7a1478846e34cd4bdb00dd6ebf05dee40884a60c16041e662'],
  mee: ['mee.wav', '00837f4a59c4e2a222e0772b6caa7cef49dd70b7a0a47ab12e8f2d759727fc8e'],
  mi: ['mi.mp3', 'a3509e89dcaac344da9be3a04b56eaa0a4f0b75e0a528e99da58ba27e7bbb1c4'],
  miftah: ['miftah.mp3', '37f2b4900d2983fe3ee9c4e15c98872b1acfd515037c242f1039e75941b47cb1'],
  moo: ['moo.wav', 'fea4c4264cccf11ca480af1f28035d711fa6ce340cff19d8d453c88d15e0f2bf'],
  mu: ['mu.mp3', 'b86d8dd93b0722cde123cc28946ef1a30b4ecd13b6d48cc82ce725e48f1531a3'],
  muallim: ['muallim.mp3', 'fd5bf5bcfc558bff09a8bc61708d39b486b1241b95cb00ba5c0eb08e027c3ff7'],
  qalam: ['qalam.wav', 'bd8bcccb52714c23c6fcb3c0d9019bd411189d49d5d6eba9fdc1b9483c97e7a7'],
  qamar: ['qamar.mp3', '52672e5db041108e519cd46686422f70bda16cb4d3877385a89b61858c7a5719'],
  qamees: ['qamees.mp3', '9c0b4909d4ec3798dca88c7070a61e32db10a5fe6a18fa70d35fccc5706c54e8'],
  ya: ['ya.mp3', '7729567d45ccb42abcd1b1fd9b2215fa3a94b343024d4a0a23d07959d5622872'],
});

export function withM174Assets(assets) {
  const result = { ...assets };
  for (const [file,id] of Object.values(m174Clips)) {
    const path = '1/greetings/audio/m174/' + file;
    if (Object.hasOwn(result,path)) throw Error('M174 duplicate recording');
    result[path] = [id,id];
  }
  return result;
}

export const m174Paths = Object.fromEntries(Object.entries(m174Clips).map(([key,[file]]) => [key,'m174/' + file]));
for (const key of ['ba','bu','bi','baa','buu','bii','bilal']) m174Paths[key] = key + '.mp3';
for (const key of ['ma','laa']) m174Paths[key] = 'parts/' + key + '.mp3';
for (const key of ['duck','brown','girl','door','owl','doctor']) m174Paths[key] = 'discover/' + key + '.wav';
m174Paths.bee = m174Paths.bii;
