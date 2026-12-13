'use client';

import React, { useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import styles from './BaaMatch.module.css';

const labels = ['أوّل الكلمة', 'وسط الكلمة', 'آخر الكلمة'];
const wordText = item => item.label || item.text;
const inks = ['#6d4aba', '#117994', '#b3561b'];
const rowY = i => (i + .5) * 100 / 3;
const clamp = number => Math.max(0, Math.min(100, number));

// The centre lane has the same three equal rows as the cards on either side.
// Use percentages for paths, but keep the arrow tips and stroke widths in CSS pixels.
function Thread({ from, to, color, live = false }) {
  const path = 'M ' + from.x + ' ' + from.y + ' C 56 ' + from.y + ' 44 ' + to.y + ' ' + to.x + ' ' + to.y;
  return <g strokeLinecap="round" fill="none">
    <path d={path} vectorEffect="non-scaling-stroke" stroke="#fffdf7" strokeWidth="9"/>
    <path d={path} vectorEffect="non-scaling-stroke" stroke={color} strokeWidth="4" strokeDasharray={live ? '6 6' : undefined}/>
  </g>;
}

export default function BaaMatch({items, value, onChange, disabled, playWord, hint, correct, motion = true, onLoad, onError}) {
  const lane = useRef(null);
  const pointer = useRef(null);
  const suppressClick = useRef(false);
  const [selected, setSelected] = useState(null);
  const [drag, setDrag] = useState(null);
  const locked = disabled || hint || correct;
  const active = !locked && (drag?.start || selected);
  const ink = i => correct ? '#098259' : inks[i] || '#6d4aba';
  const wordRow = id => items.findIndex(item => item.id === id);

  function pair(word, slot) {
    const id = items[word].id;
    const next = labels.map((_, i) => i === slot ? id : value[i] === id ? null : value[i] ?? null);
    setSelected(null);
    if (value[slot] !== id) onChange(next);
  }
  function tap(side, row) {
    if (locked) return;
    if (selected && selected.side !== side) {
      if (side === 'word') pair(row, selected.row);
      else pair(selected.row, row);
      return;
    }
    // A tap on either linked end releases it. Leave that end selected for rewiring.
    const previous = side === 'word' ? value.indexOf(items[row].id) : row;
    if (previous >= 0 && value[previous] != null) onChange(value.map((id,i) => i === previous ? null : id));
    setSelected(selected?.row === row ? null : {side, row});
  }

  function dragTarget(event, origin) {
    const box = lane.current.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const board = lane.current.parentElement.getBoundingClientRect();
    const inside = event.clientX >= board.left && event.clientX <= board.right;
    const near = inside && (origin.side === 'word' ? x <= 8 : x >= box.width - 8);
    const slot = near && y >= 0 && y < box.height ? Math.floor(y * 3 / box.height) : null;
    return {start: origin, row: slot, x: clamp(100 * x / (box.width || 1)), y: clamp(100 * y / (box.height || 1))};
  }
  function cancel(event) {
    if (pointer.current?.id !== event.pointerId) return;
    pointer.current = null;
    setDrag(null);
  }
  function endpoint(side, row) {
    const picked = active?.side === side ? active.row === row : !!active && drag?.row === row;
    return {
      disabled: !!locked,
      'aria-pressed': !!picked,
      onClick(event) {
        if (suppressClick.current && event.detail > 0) { suppressClick.current = false; return; }
        tap(side,row);
      },
      onPointerDown(event) {
        if (locked || pointer.current || event.button !== 0 || event.isPrimary === false) return;
        suppressClick.current = false;
        pointer.current = {id:event.pointerId, side, row, x:event.clientX, y:event.clientY, moved:false};
        event.currentTarget.setPointerCapture?.(event.pointerId);
      },
      onPointerMove(event) {
        const start = pointer.current;
        if (!start || start.id !== event.pointerId || locked) return;
        if (!start.moved && Math.hypot(event.clientX-start.x, event.clientY-start.y) < 6) return;
        start.moved = true;
        setDrag(dragTarget(event,start));
      },
      onPointerUp(event) {
        const start = pointer.current;
        if (!start || start.id !== event.pointerId) return;
        cancel(event);
        if (locked || !start.moved) return;
        suppressClick.current = true;
        const target = dragTarget(event,start).row;
        if (target == null) return;
        if (side === 'word') pair(row,target);
        else pair(target,row);
      },
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
    };
  }

  const draggingWord = drag?.start.side === 'word';
  const cursor = drag?.row == null ? drag : {x: draggingWord ? 0 : 100, y: rowY(drag.row)};
  return <div className={styles.match} dir="ltr" data-motion={motion ? 'yes' : 'no'} data-ready={!locked && !active && !value.some(Boolean)} role="group" aria-label="صِلِ الكلمة بموضع الباء">
    <div className={styles.column} dir="rtl">
      {items.map((item,i) => {
        const slot = value.indexOf(item.id);
        return <div key={item.id} className={styles.wordCard} data-linked={slot >= 0} style={{'--ink':ink(i)}}>
          <button type="button" {...endpoint('word',i)} className={styles.word}
            aria-label={wordText(item) + (slot >= 0 ? '، متصل بموضع ' + labels[slot] : '')}>
            <img src={item.imageUrl} alt="" draggable={false} onLoad={()=>onLoad?.(item.id)} onError={onError}/>
            <span>{wordText(item)}</span>
          </button>
          {item.audioUrl && playWord && <button type="button" className={styles.listen} aria-label={'اسمع ' + wordText(item)}
            disabled={!!disabled} onClick={() => playWord(item.audioUrl)}><Volume2 aria-hidden="true"/></button>}
        </div>;
      })}
    </div>
    <div ref={lane} className={styles.lane} aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {value.map((id,i) => {
          const word = wordRow(id);
          return word < 0 || (drag && (draggingWord ? drag.start.row === word : drag.start.row === i)) ? null :
            <Thread key={id} from={{x:100,y:rowY(word)}} to={{x:0,y:rowY(i)}} color={ink(word)}/>;
        })}
        {!locked && drag && <Thread live from={draggingWord ? {x:100,y:rowY(drag.start.row)} : cursor}
          to={draggingWord ? cursor : {x:0,y:rowY(drag.start.row)}} color={ink(draggingWord ? drag.start.row : drag.row)}/>}
      </svg>
      {value.map((id,i) => id != null && <i key={i} className={styles.tip} style={{top:rowY(i)+'%',color:ink(wordRow(id))}}/>)}
    </div>
    <div className={styles.column} dir="rtl">
      {labels.map((text,i) => {
        const word = wordRow(value[i]);
        return <button key={text} type="button" {...endpoint('slot',i)} className={styles.slot} data-linked={word >= 0}
          aria-label={text + (word >= 0 ? '، ' + wordText(items[word]) : '')} style={{'--ink':ink(word)}}>
          {labels.map((name,j) => <span key={name} aria-hidden="true" data-mark={j === i}/>)}
        </button>;
      })}
    </div>
  </div>;
}
