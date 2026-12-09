import { beforeEach, describe, expect, it, vi } from 'vitest';
const state=vi.hoisted(()=>({tables:{},failures:new Set(),queries:[],quest:{enabled:false},sentences:{enabled:false},scrabble:{enabled:false},discover:{enabled:false}}));
vi.mock('./picture-quest-bank-server',()=>({loadQuestBank:async()=>({config:state.quest})}));
vi.mock('./sentence-builder-server',()=>({loadSentences:async()=>({config:state.sentences})}));
vi.mock('./scrabble-server',()=>({loadScrabble:async()=>({config:state.scrabble})}));
vi.mock('./discover-objects-server',()=>({loadDiscover:async()=>({config:state.discover})}));
vi.mock('./huroof-server',()=>({loadHuroofLetters:async()=>[{idx:0,word:'أَسَدٌ'}]}));
import { loadJourneyCatalog, loadLearningJourneySources } from './learning-journey-sources';

class Query {
  constructor(table){this.table=table;this.filters=[];this.bounds=null;this.one=false;}
  select(columns){this.columns=columns;return this;}
  eq(key,value){this.filters.push([key,value]);return this;}
  order(){return this;}
  range(from,to){this.bounds=[from,to+1];return this;}
  maybeSingle(){this.one=true;return this;}
  then(resolve,reject){return Promise.resolve().then(()=>{
    state.queries.push({table:this.table,columns:this.columns,filters:this.filters});
    if(state.failures.has(this.table))return{data:null,error:{message:'read failed'}};
    let rows=(state.tables[this.table]||[]).filter(row=>this.filters.every(([key,value])=>row[key]===value));
    if(this.bounds)rows=rows.slice(...this.bounds);
    return{data:this.one?rows[0]||null:rows,error:null};
  }).then(resolve,reject);}
}
const admin={from:table=>new Query(table)};
beforeEach(()=>{state.tables={};state.failures=new Set();state.queries=[];});
describe('Journey source loader: content-only reads',()=>{
  it('paginates content and never queries learners, results, progress, or private game-settings keys',async()=>{
    state.tables.word_scramble_words=Array.from({length:1001},(_,i)=>({id:String(i),word:'كتاب'}));
    const bundle=await loadLearningJourneySources(admin);
    expect(bundle.content.scrambleItems).toHaveLength(1001);
    expect(bundle.sources.every(source=>source.status==='ready')).toBe(true);
    expect(state.queries.every(query=>!/(progress|results|students|points|responses|reads)/.test(query.table))).toBe(true);
    const settings=state.queries.filter(query=>query.table==='game_settings');
    expect(settings.every(query=>query.filters.some(([key,value])=>key==='game_id'&&['huroof','word-wheel'].includes(value)))).toBe(true);
  });
  it('does not expose unpublished stories or restricted scenes',async()=>{
    state.tables.stories=[{id:'draft',status:'draft',title:'PRIVATE_DRAFT',slug:'draft'},{id:'live',status:'published',title:'منشورة',slug:'live'}];
    state.tables.scenes=[{id:'mine',is_active:true,audience:'mine',title:'PRIVATE_SCENE'},{id:'all',is_active:true,audience:'all',title:'عامة',modes:['speak']}];
    const catalog=await loadJourneyCatalog(admin,'a-learner-id');
    expect(JSON.stringify(catalog)).not.toMatch(/PRIVATE_DRAFT|PRIVATE_SCENE|a-learner-id/);
    expect(catalog.activities.filter(activity=>activity.source.app==='stories')).toHaveLength(1);
    expect(catalog.activities.filter(activity=>activity.source.app==='scenes')).toHaveLength(1);
  });
  it('fails a source closed and changes its content fingerprint on teacher edits',async()=>{
    state.tables.word_scramble_words=[{id:'w',word:'كتاب',image_url:'/first.webp'}];
    const first=await loadLearningJourneySources(admin);
    state.tables.word_scramble_words[0].image_url='/teacher.webp';
    const second=await loadLearningJourneySources(admin);
    expect(second.versions['word-scramble']).not.toBe(first.versions['word-scramble']);
    state.failures.add('word_scramble_words');state.failures.add('game_settings');
    const third=await loadJourneyCatalog(admin,'ignored');
    expect(third.sources.find(source=>source.id==='word-scramble').status).toBe('error');
    expect(third.activities.some(activity=>activity.source.app==='word-scramble')).toBe(false);
    expect(third.activities.some(activity=>activity.source.app==='huroof')).toBe(false);
    expect(third.activities.some(activity=>activity.source.app==='word-wheel')).toBe(false);
  });
});
