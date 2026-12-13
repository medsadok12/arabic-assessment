'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Eraser, Eye, RotateCcw } from 'lucide-react';
import styles from './BaaWriting.module.css';

const INK = '#b00020';
const PALETTE = [[INK, 'أحمر'], ['#1b61b9', 'أزرق'], ['#027659', 'أخضر'], ['#733aba', 'بنفسجي']];
const BODY = 'M259 16 Q232 28 231 42 Q231 48 241 67 Q254 92 259 109 C217 131 163 144 119 144 C68 144 51 127 56 81 Q57 76 53 76 L41 76 Q36 76 35 81 C16 158 54 184 119 184 C179 184 238 168 275 142 Q286 124 286 106 Q286 87 264 20 Q263 15 259 16 Z';
const DOT = 'M154 204 Q157 201 160 204 L186 228 Q189 231 186 234 L161 260 Q158 263 155 260 L129 236 Q126 233 129 230 Z';
// The centre line also supplies the ordered checkpoints for a finger or pen.
const POINTS = [
  [248, 37], [256, 56], [265, 79], [271, 100], [271, 119], [252, 132],
  [230, 142], [206, 151], [181, 157], [155, 162], [129, 164], [104, 163],
  [82, 159], [64, 151], [51, 138], [44, 121], [43, 104], [46, 85],
];
const LINE = 'M' + POINTS.join(' L');
const near = ([x, y], [x2, y2], r) => Math.hypot(x - x2, y - y2) <= r;

function localPoint(event) {
  // Invert SVG xMidYMid meet, including the bands on either side in landscape.
  const rect = event.currentTarget.getBoundingClientRect();
  const scale = Math.min(rect.width / 320, rect.height / 280);
  return [160 + (event.clientX - rect.left - rect.width / 2) / scale,
    140 + (event.clientY - rect.top - rect.height / 2) / scale].map(Math.round);
}

function keyPress(event, action) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    action();
  }
}

function TapCue({ x, y }) {
  return <g transform={`translate(${x} ${y})`} pointerEvents="none" aria-hidden="true">
    <circle r="14" className={styles.pulse} fill="none" stroke="#ba7907" strokeWidth="3"/>
    <circle r="9" fill="#ffd257" stroke="#1a2b4a" strokeWidth="2.5"/>
  </g>;
}

function FreeDraw({ disabled, hint, finish }) {
  const [lines, setLines] = useState([]);
  const [compare, setCompare] = useState(false);
  const [cursor, setCursor] = useState({ x: 248, y: 37, down: false });
  const pen = useRef(null);
  const blocked = disabled || compare;
  const show = () => { setCompare(true); finish(); };

  function drawKey(event) {
    if (blocked || pen.current !== null) return;
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (event.repeat) return;
      if (!cursor.down) setLines(prev => [...prev, `M${cursor.x} ${cursor.y} l.01 0`]);
      setCursor({ ...cursor, down: !cursor.down });
      return;
    }
    const delta = { ArrowUp: [0, -8], ArrowDown: [0, 8], ArrowRight: [8, 0], ArrowLeft: [-8, 0] }[event.key];
    if (!delta) return;
    event.preventDefault();
    const x = Math.min(310, Math.max(10, cursor.x + delta[0]));
    const y = Math.min(270, Math.max(10, cursor.y + delta[1]));
    if (cursor.down) setLines(prev => [...prev.slice(0, -1), prev.at(-1) + ` L${x} ${y}`]);
    setCursor({ ...cursor, x, y });
  }
  function draw(event) {
    if (blocked) return;
    const [x, y] = localPoint(event);
    if (event.type === 'pointerdown') {
      if (pen.current != null || event.button !== 0) return;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      pen.current = event.pointerId;
      setCursor(cur => ({ ...cur, down: false }));
      // Even a tap must leave a visible dot.
      setLines(prev => [...prev, `M${x} ${y} l.01 0`]);
    } else if (pen.current === event.pointerId) {
      setLines(prev => [...prev.slice(0, -1), prev.at(-1) + ` L${x} ${y}`]);
    }
  }
  function lift(event) { if (pen.current === event.pointerId) pen.current = null; }
  return <>
    <svg viewBox="0 0 320 280" className={styles.pad} tabIndex={blocked ? -1 : 0}
      role="group" aria-label="ارسم الباء ثم قارنها بالمثال. استخدم الأسهم للتحرك والمسافة لوضع القلم أو رفعه"
      onKeyDown={drawKey} onBlur={() => setCursor(cur => ({ ...cur, down: false }))}
      onPointerDown={draw} onPointerMove={draw} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift}>
      <path d="M-500 83H820 M-500 230H820" stroke="#e3e8ef" strokeWidth="2" strokeDasharray="4 7"/>
      <path d="M-500 180H820" stroke="#ced8e3" strokeWidth="2"/>
      {(hint || compare) && <path d={BODY + DOT} fill={INK} opacity=".24" stroke={INK} strokeWidth="3"/>}
      {lines.map((d, i) => <path key={i} d={d} stroke="#1a2b4a" fill="none" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round"/>)}
      {!lines.length && !blocked && <TapCue x={248} y={37}/>}
      {!blocked && <circle className={styles.keyboard} cx={cursor.x} cy={cursor.y} r="10"
        fill={cursor.down ? '#ffcf59' : 'white'} stroke="#1a2b4a" strokeWidth="3"/>}
    </svg>
    <div className={styles.tools}>
      <button type="button" disabled={blocked || !lines.length} aria-label="امسح وحاول مجددًا" onClick={() => setLines([])}><Eraser/></button>
      <button type="button" disabled={blocked || !lines.length} aria-label="قارن رسمك بالمثال" onClick={show}><Eye/></button>
    </div>
  </>;
}

function Trace({ disabled, hint, guided, finish }) {
  const [index, setIndex] = useState(0);
  const reached = index === POINTS.length;
  const pointer = useRef(null);
  const clip = useId().replace(/:/g, '');
  const locked = disabled || reached;
  function advance(event) {
    if (locked) return;
    const p = localPoint(event);
    if (event.type === 'pointerdown') {
      if (event.button !== 0 || pointer.current !== null || !near(p, POINTS[index], 35)) return;
      pointer.current = { id: event.pointerId, point: p };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    if (pointer.current?.id !== event.pointerId) return;
    const [x, y] = pointer.current.point;
    pointer.current.point = p;
    const dx = p[0] - x, dy = p[1] - y;
    // Sample the actual stroke segment on devices with sparse pointer events.
    const samples = Math.min(80, Math.max(1, Math.ceil(Math.hypot(dx, dy) / 7)));
    // One pass must cover the curve in order. An off-track finger can return
    // to the marker, even after lifting, without losing the earlier stroke.
    setIndex(i => {
      for (let j = 1; j <= samples; j++) {
        const point = [x + j * dx / samples, y + j * dy / samples];
        while (i < POINTS.length && near(point, POINTS[i], i === POINTS.length - 1 ? 16 : 23)) i++;
      }
      return i;
    });
  }
  function release(e) { if (pointer.current?.id === e.pointerId) pointer.current = null; }

  return <svg viewBox="0 0 320 280" className={styles.pad} role="button" aria-disabled={disabled}
    aria-label={reached ? 'ضع النقطة أسفل الحرف' : 'تتبّع الباء بدءًا من اليمين. اضغط مفتاح الإدخال للتقدم على المسار'}
    tabIndex={disabled ? -1 : 0}
    onKeyDown={e => !disabled && keyPress(e, () => reached ? finish() : setIndex(i => Math.min(i + 1, POINTS.length)))}
    onPointerDown={advance} onPointerMove={advance} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
    <clipPath id={clip}><path d={BODY}/></clipPath>
    <path d={BODY} fill={reached ? INK : '#f4f6fb'} stroke={reached ? INK : '#8899b0'} strokeWidth="1.8"/>
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" clipPath={`url(#${clip})`}>
      {!reached && <path d={LINE} stroke="#4a617f" strokeWidth="5" strokeDasharray={guided || hint ? undefined : '1 11'}/>}
      {index > 0 && <path d={'M' + POINTS.slice(0, index).join(' L') + ' l.01 0'} stroke={INK} strokeWidth="65"/>}
    </g>
    {reached ? <g onClick={() => !disabled && finish()}>
      <circle cx="157" cy="232" r="45" fill="transparent"/>
      <path d={DOT} stroke="#526987" strokeDasharray="4 4" strokeWidth="2.5" fill="#fff9e7"/>
      <TapCue x={157} y={232}/>
    </g> : <TapCue x={POINTS[index][0]} y={POINTS[index][1]}/>}
  </svg>;
}

function BaaAttempt({ mode, onComplete, disabled, hint, guided }) {
  const [color, setColor] = useState(INK);
  const [bodyColor, setBodyColor] = useState('');
  const [complete, setComplete] = useState(false);
  const [replay, setReplay] = useState(0);
  const [miss, setMiss] = useState(0);
  const reported = useRef(false);
  const notify = useRef(onComplete);
  const clip = useId().replace(/:/g, '');
  const demo = mode === 'demo';
  const paint = mode === 'paint';
  const blocked = complete || disabled;
  useEffect(() => { notify.current = onComplete; }, [onComplete]);
  function finish() {
    setComplete(true);
    if (reported.current) return;
    reported.current = true;
    notify.current?.();
  }
  useEffect(() => {
    if (!demo) return;
    const timer = setTimeout(finish, 2350);
    return () => clearTimeout(timer);
  }, [demo, replay]);

  function action(label, fn, inactive) {
    if (inactive) return {};
    return { role: 'button', 'aria-label': label, 'aria-disabled': blocked, tabIndex: blocked ? -1 : 0,
      onClick: () => !blocked && fn(), onKeyDown: e => !blocked && keyPress(e, fn) };
  }

  return <div className={styles.root} dir="rtl">
    <div className={styles.layout}>
      {mode === 'write' ? <FreeDraw disabled={disabled} hint={hint} finish={finish}/>
        : mode === 'trace' && !complete ? <Trace disabled={disabled} guided={guided} hint={hint} finish={finish}/>
        : <svg key={replay} className={styles.letter} viewBox="0 0 320 280" role={demo || complete ? 'img' : 'group'}
          aria-label={demo || complete ? 'باء' : paint ? 'لوّن جسم الباء ونقطتها' : 'أين نقطة الباء؟'}>
          {demo && !complete ? <>
            <clipPath id={clip}><path d={BODY}/></clipPath>
            <path d={BODY + DOT} fill="#f6edf1"/>
            <path d={LINE} className={styles.demo} pathLength="1" fill="none" stroke={INK} strokeWidth="76"
              strokeLinecap="round" strokeLinejoin="round" clipPath={`url(#${clip})`}/>
            <path d={DOT} className={styles.drop} fill={INK}/>
          </> : <>
            <path d={BODY} fill={paint ? bodyColor || '#f6f8fd' : INK} stroke={paint && !bodyColor ? '#4a617f' : 'none'}
              strokeWidth="2.5" {...action('لوّن جسم الباء', () => setBodyColor(color), !paint || complete)}/>
            {paint && !bodyColor && <TapCue x={160} y={160}/>}
            {mode === 'dot' && !complete && <g key={miss} className={miss ? styles.retry : undefined}
              {...action('فوق الحرف', () => setMiss(n => n + 1))}>
              <circle cx="157" cy="45" r="42" fill="transparent"/>
              <circle cx="157" cy="45" r="31" fill="#fbfcff" stroke="#526987" strokeDasharray="5 5" strokeWidth="2.5"/>
            </g>}
            {complete ? <path d={DOT} fill={paint ? color : INK}/> :
              <g {...action(paint ? 'لوّن نقطة الباء' : 'تحت الحرف', finish, paint && !bodyColor)}>
                <circle cx="157" cy="232" r="44" fill="transparent"/>
                {paint ? <path d={DOT} fill="#f6f8fd" stroke="#4a617f" strokeWidth="2.5"/> :
                  <circle cx="157" cy="232" r="31" fill="#fbfcff" stroke="#526987" strokeDasharray="5 5" strokeWidth="2.5"/>}
                {(bodyColor || !paint && (hint || miss > 0)) && <TapCue x={157} y={232}/>}
              </g>}
          </>}
        </svg>}
      {paint && <div className={styles.tools} role="group" aria-label="اختر لونًا">
        {PALETTE.map(([value, name]) => <button key={value} type="button" className={styles.swatch}
          style={{ backgroundColor: value }} aria-label={name} aria-pressed={color === value}
          disabled={blocked} onClick={() => setColor(value)}>{value === color && <Check strokeWidth={3.5}/>}</button>)}
      </div>}
      {demo && <button type="button" className={styles.replay} disabled={!complete || disabled}
        onClick={() => { setComplete(false); setReplay(n => n + 1); }} aria-label="شاهد كتابة الباء مجددًا"><RotateCcw/></button>}
    </div>
  </div>;
}

export default function BaaWriting(props) {
  const mode = props.mode === 'guided' ? 'trace' : props.mode;
  const guided = props.mode === 'guided' || props.guided;
  return <BaaAttempt key={mode + (guided ? '-guided' : '')} {...props} mode={mode} guided={guided}/>;
}
