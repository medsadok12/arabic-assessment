// Prepare a reviewable configuration; never writes student progress or publishes.
import fs from 'node:fs';
import {buildSentenceFoundation} from '../lib/sentence-foundation-content.js';
const args=process.argv.slice(2),value=flag=>args[args.indexOf(flag)+1];
for(const flag of ['--before','--words','--output'])if(!args.includes(flag)||!value(flag))throw Error('Required: --before saved-row.json --words live-picture-words.json --output config.json');
const before=JSON.parse(fs.readFileSync(value('--before'),'utf8')),words=JSON.parse(fs.readFileSync(value('--words'),'utf8'));
const config=buildSentenceFoundation(before.settings||before,words);
fs.writeFileSync(value('--output'),JSON.stringify(config,null,2)+'\n');
console.log(JSON.stringify({active:config.lessons.filter(item=>item.enabled).length,retained:config.lessons.filter(item=>!item.enabled).length,epoch:config.epoch}));
