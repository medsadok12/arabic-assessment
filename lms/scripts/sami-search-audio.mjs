// Derive the two public story recordings in memory; audio is not stored in Git.
import {decodeReadAlongAudio} from '../lib/story-read-along-short.js';
export async function deriveSamiSearchAudio(original){
  const decoded=await decodeReadAlongAudio(original,'audio/mpeg');
  const {sampleRate,channelData}=decoded;
  if(sampleRate!==44100 || channelData.length<1 || channelData.length>2 || channelData[0].length!==288000)throw Error('Unexpected original Hamid waveform');
  const samples=channelData[0],pcm=Buffer.alloc(samples.length*2);
  for(let i=0;i<samples.length;i++){
    if(!Number.isFinite(samples[i]))throw Error('Invalid decoded sample');
    if(channelData.length===2 && samples[i]!==channelData[1][i])throw Error('Expected the original mono narration');
    const value=Math.max(-1,Math.min(1,samples[i]));
    pcm.writeInt16LE(Math.round(value*(value<0?32768:32767)),i*2);
  }
  const wav=data=>{
    const header=Buffer.alloc(44);header.write('RIFF',0);header.writeUInt32LE(36+data.length,4);header.write('WAVE',8);
    header.write('fmt ',12);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
    header.writeUInt32LE(44100,24);header.writeUInt32LE(88200,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);
    header.write('data',36);header.writeUInt32LE(data.length,40);return Buffer.concat([header,data]);
  };
  return {source:wav(pcm),parts:[wav(pcm.subarray(0,136710*2)),wav(pcm.subarray(136710*2))]};
}
