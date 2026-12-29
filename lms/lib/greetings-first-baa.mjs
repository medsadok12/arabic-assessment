// The three t12 replacements and a separate Arabic t15 cue. Private files must be
// installed and verified before promotion. Never alter the archived lesson.
const replacements = {
  "1/greetings/audio/ar-inWord.mp3": [
    "350fc9d52595236056aa9fb5a03607d22811cf0b58d2bcfed17b48f31feafc8c",
    "296beba313076fb87bde5a5860312305574133756f90df4b5a07fc40ac8ac393"
  ],
  "1/greetings/audio/en-inWord.mp3": [
    "4aef503fb20ad4b1f43b14b3c41013516c090e1c0158fedf9c513cf2b748e3fa",
    "701afac1986fe364cce2b0a32b92579957356bda29ea7c6dc20a7e75cc4e2050"
  ],
  "1/greetings/audio/fr-inWord.mp3": [
    "9d97ebee1e2498abfa841d2776270ae152ca754d68f78f0d93bc9b7570a84d91",
    "d7d38b12f218c7be486fc8dc2d54571560870866599a76a2523fd9787c98ecfa"
  ]
};
// M79. The visual activity still uses ar-placeB. Only the listening
// question uses the full Arabic recording, including the opening اِسْتَمِعْ.
export const baaLocationPath = '1/greetings/audio/ar-p3-t15.mp3';
export const baaLocationDigest = 'bc32dc77e794e17a065565f8c5c7dff06fa8c4d93f36799f589ef64aa0ce8378';
export function withBaaLocationPrompt(source) {
  return source.replace(
    "if(cue==='hearPlaceB')return [[lang+'-listen',el],[lang+'-placeB',el]];",
    "if(cue==='hearPlaceB')return lang==='ar'?[['ar-p3-t15',el]]:[[lang+'-listen',el],[lang+'-placeB',el]];"
  );
}

export function withFirstBaa(assets) {
  const next = {...assets};
  for (const [path,[oldId,newId]] of Object.entries(replacements)) {
    if (assets[path]) next[path] = assets[path].map(id => id === oldId ? newId : id);
  }
  if (!Object.hasOwn(next, baaLocationPath)) next[baaLocationPath] = [baaLocationDigest, baaLocationDigest];
  return next;
}
export const firstBaaDigests = Object.values(replacements).map(pair => pair[1]);
