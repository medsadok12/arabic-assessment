// Only the three lesson-one instruction recordings. Private files must be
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
export function withFirstBaa(assets) {
  const next = {...assets};
  for (const [path,[oldId,newId]] of Object.entries(replacements)) {
    if (assets[path]) next[path] = assets[path].map(id => id === oldId ? newId : id);
  }
  return next;
}
export const firstBaaDigests = Object.values(replacements).map(pair => pair[1]);
