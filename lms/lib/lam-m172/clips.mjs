// Approved for lesson 3. Only identifiers are tracked. Private audio is
// served through the existing authenticated unit route for both audiences.
export const lamClips = Object.freeze({
  "1/greetings/audio/parts/halun.mp3": "80713ed2b3d351e560fe0270317b37ae95df7b8cb469b93783a7d16f6e25d1de",
  "1/greetings/audio/parts/haa.mp3": "e92e97cd113048527f6136610a8216a22e9ed28adf901bab7980e469ed0fdba2",
  "1/greetings/audio/ar-clapLam.mp3": "634cb5ceb4ba07d0f9c4b9f704a76ba576f615df3bb132bf20cdc119b5fa946d",
  "1/greetings/audio/en-clapLam.mp3": "59acf265391260a383ed58fd7acaab4915ee23890b227a857dd95fb17fca0209",
  "1/greetings/audio/fr-clapLam.mp3": "db00cf798bdf94cb3ef5eb491c9594beae1b9622e0e4f1d0f4b08c190f6e58e9"
});

export function withLamClips(assets) {
  const inventory = { ...assets };
  for (const [name,id] of Object.entries(lamClips)) {
    if (Object.hasOwn(assets,name) && assets[name].some(digest => digest !== id))
      throw Error('Conflicting lam recording: ' + name);
    inventory[name] = [id,id];
  }
  return inventory;
}
