import { patch10 } from './t10.mjs';
import { patch12 } from './t12.mjs';
import { withLamVoice } from './audio.mjs';
export const lamKeys=['1/content.js','1/activities.js','1/lam.js','1/lam.css'];
export function withLam172(name,s){
 if(!lamKeys.includes(name))return s;
 return withLamVoice(name,patch10(name,patch12(name,s)));
}
