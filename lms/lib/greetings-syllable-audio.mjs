// The four words and twelve syllables from the approved lesson 1 preview.
// Only the digests live in source control. Both roles use the private unit route.
export const baaClips = Object.freeze({
  "1/greetings/audio/parts/am.mp3": "17973f2dc3bd2ca272b4d2863ca6f51df4f155f3d565303b040a19430625d62d",
  "1/greetings/audio/parts/baa.mp3": "67c7dd62b6e4cd866b367f5caa3dace5cd69d654f0db3211274eb775befe2b4d",
  "1/greetings/audio/parts/bi.mp3": "038f0654528a73fe7a7fed5bc0304ee1231bf687fa7233e2555dee6120f378f8",
  "1/greetings/audio/parts/bii.mp3": "9903d2647c3f80af13f60dfab4c8248b6076a3cc2df422acb3ecf20b9c260b16",
  "1/greetings/audio/parts/bilal.mp3": "08c519c1b0f4b8d2c79005f9fe71663fad16b7e3822b2f3e7c2faf70c8442f81",
  "1/greetings/audio/parts/bun.mp3": "a51d9194a6fa84c77ee1f8a6f0d2cadccb5a21b35b2a216b364a3610a9abde42",
  "1/greetings/audio/parts/buu.mp3": "0fd75c9fe4cb28a1b22cfc4f22dafb968e691ea1927bca9d714929403f85ea27",
  "1/greetings/audio/parts/doctor.mp3": "290def9adf59ac89ed383e5ba0e4dde34708331feb6f740db9e6f1aa1565a666",
  "1/greetings/audio/parts/hun.mp3": "7ffe187d6b7a7cebf158f24f25f8a65ae9eacfac681ef9d723627a4134c6c95f",
  "1/greetings/audio/parts/laa.mp3": "8780b315568c9def8adb50f5e31479cf1bfdee23d9bce326796ac0ff44e7b6e5",
  "1/greetings/audio/parts/lun.mp3": "6f4667bbcbdedfa9b4f81cf37ae851f0f9a35e319158ef39508c2953e7a4bb12",
  "1/greetings/audio/parts/ma.mp3": "dc86ab4b4a2a50143c15a6e14ef6a780c48fd00e73e667a657b45bc611516e95",
  "1/greetings/audio/parts/owl.mp3": "166b2f32d34fa9116e13a6339a3ec375587a039dc9d52a6e897a0c0279c8f253",
  "1/greetings/audio/parts/sa.mp3": "acf62975718de33cd3de9a7de91f4e6156634e6fbf6c09f5009f5d589d3b2e47",
  "1/greetings/audio/parts/ta.mp3": "ad2802ed54892560c038752e8e029c6e00ab1861ef8491ea23a13db6f87cae7c",
  "1/greetings/audio/parts/tun.mp3": "d4347941137af8575750c631df2d55185c7944d33a51f31bc75295b75d65261c"
});

export function withBaaClips(assets) {
  const inventory = { ...assets };
  for (const [path, id] of Object.entries(baaClips)) {
    if (!Object.hasOwn(inventory, path)) inventory[path] = [id, id];
  }
  return inventory;
}
