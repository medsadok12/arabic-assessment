// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BaaMatch from './BaaMatch';

const cards = ['كَلْبٌ','بَيْتٌ','جَبَلٌ'].map((label,i) => ({
  id:'w'+i, ...(i===1 ? {text: label} : {label}), imageUrl:i+'.webp', audioUrl:i+'.mp3',
}));
const playWord = vi.fn();
const changes = vi.fn();
let root, app;
function Scene(props) {
  const [value,setValue] = useState([null,null,null]);
  return <BaaMatch items={cards} value={value} playWord={playWord}
    onChange={next => {changes(next);setValue(next);}} {...props}/>;
}
const render = props => act(() => root.render(<Scene {...props}/>));
const button = label => app.querySelector('button[aria-label^="'+label+'"]');
const tap = label => act(() => button(label).click());
const drag = (node, x,y, end='pointerup') => {
  const id = 3;
  const fire = (name,clientX,clientY) => {
    const event = new MouseEvent(name,{bubbles:true,button:0,clientX,clientY});
    Object.defineProperty(event,'pointerId',{value:id});
    act(() => { node.dispatchEvent(event); });
  };
  fire('pointerdown',150,150); fire('pointermove',x,y);
  fire(end,x,y);
};

describe('BaaMatch',()=>{
  beforeEach(()=>{
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    app = document.createElement('div');document.body.appendChild(app);
    root = createRoot(app);playWord.mockClear();changes.mockClear();
    render();
  });
  afterEach(()=>{
    act(()=>root.unmount());app.remove();
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });
  it('connects either end first, preserving the logical position order even with shuffled words',()=>{
    tap('آخر');tap('كَلْبٌ');tap('جَبَلٌ');tap('وسط');tap('أوّل');tap('بَيْتٌ');
    expect(changes).toHaveBeenLastCalledWith(['w1','w2','w0']);
    expect(app.querySelectorAll('svg[viewBox="0 0 100 100"] g')).toHaveLength(3);
    expect(playWord).not.toHaveBeenCalled();
    tap('اسمع بَيْتٌ');expect(playWord).toHaveBeenCalledExactlyOnceWith('1.mp3');
  });
  it('allows undo and replacing a link without duplicate endpoints',()=>{
    tap('كَلْبٌ'); tap('وسط');
    tap('وسط');expect(changes).toHaveBeenLastCalledWith([null,null,null]);
    tap('جَبَلٌ');expect(changes).toHaveBeenLastCalledWith([null,'w2',null]);
    tap('كَلْبٌ');tap('وسط');expect(changes).toHaveBeenLastCalledWith([null,'w0',null]);
    tap('آخر');tap('كَلْبٌ');expect(changes).toHaveBeenLastCalledWith([null,null,'w0']);
  });
  it('draws in both directions, cancels out-of-board drops and ignores post-drag clicks',()=>{
    app.querySelector('[role=group]').getBoundingClientRect=()=>({left:0,right:380});
    app.querySelector('svg[viewBox="0 0 100 100"]').parentNode.getBoundingClientRect=()=>({left:100,top:0,width:100,height:300});
    const house=button('بَيْتٌ');
    drag(house,50,50,'pointercancel');drag(house,40,330);expect(changes).not.toHaveBeenCalled();
    drag(house,55,60);
    act(()=>{house.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));});
    expect(changes).toHaveBeenCalledTimes(1);
    expect(changes).toHaveBeenLastCalledWith(['w1',null,null]);
    drag(button('وسط'),260,250);expect(changes).toHaveBeenLastCalledWith(['w1','w2',null]);
  });
  it('never changes a locked, solved or hinted answer',()=>{
    for (const state of [{disabled:true},{hint:true},{correct:true}]) {
      render({...state,value:['w1','w2','w0']});
      tap('وسط');tap('بَيْتٌ');
      expect(button('أوّل').getAttribute('aria-label')).toContain('بَيْتٌ');
    }
    expect(changes).not.toHaveBeenCalled();
  });
});
