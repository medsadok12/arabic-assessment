'use client';
import { useState } from 'react';
import Link from 'next/link';

export default function JourneyPreview() {
  const [size,setSize]=useState('390x844'),[rotate,setRotate]=useState(false);
  let [width,height]=size.split('x').map(Number); if(rotate) [width,height]=[height,width];
  return <main style={{minHeight:'100vh',background:'#e6e1d9',padding:'20px',color:'#1a2b4a'}} dir="rtl">
    <header style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'center',gap:16,marginBottom:20}}><Link href="/journey/manage">إدارة الرحلة</Link><label>عرض التجربة <select aria-label="مقاس المعاينة" value={size} onChange={event=>setSize(event.target.value)} style={{padding:10,borderRadius:12,background:'#fffdf7',font:'inherit'}}><option value="390x844">هاتف 390 × 844</option><option value="360x640">هاتف صغير 360 × 640</option><option value="820x1180">جهاز لوحي 820 × 1180</option><option value="1280x800">حاسوب 1280 × 800</option></select></label><button onClick={()=>setRotate(value=>!value)} style={{minHeight:44,padding:'8px 16px',border:0,borderRadius:12,background:'#f4d78f',color:'#1a2b4a',font:'inherit'}}>تدوير الشاشة</button><Link href="/journey">فتح بملء الصفحة</Link></header>
    <div style={{display:'flex',justifyContent:width<1280?'center':'flex-start',overflow:'auto',padding:'0 0 20px'}}><iframe title="معاينة رحلة الطفل" src="/journey" allow="autoplay" style={{width,height,minWidth:width,border:'8px solid #1a2b4a',borderRadius:28,background:'#fffdf7',boxSizing:'content-box',boxShadow:'0 16px 50px #1a2b4a22'}}/></div>
  </main>;
}
