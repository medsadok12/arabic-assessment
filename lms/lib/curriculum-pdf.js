import { displayNumber } from './display-number';
import { parseDocument, plainText, wrapText } from './curriculum-format';

export async function downloadCurriculumPdf(documents) {
  const { PDFDocument }=await import('pdf-lib');
  if(document.fonts) await document.fonts.ready;
  const source=document.getElementById('curriculum-document');
  const family=source?getComputedStyle(source).fontFamily:'Arial, sans-serif';
  if(document.fonts) await document.fonts.load('16px '+family,'المرجعية التربوية');
  const pdf=await PDFDocument.create();
  pdf.setTitle('المرجعية التربوية لأكاديمية عارم');
  pdf.setAuthor('Arem Academy');
  const W=595.28,H=841.89,M=42,S=2;
  let canvas,ctx,y,pageNo=0;
  function newPage(){
    canvas=document.createElement('canvas');
    canvas.width=Math.ceil(W*S);canvas.height=Math.ceil(H*S);
    ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Canvas unavailable');
    ctx.scale(S,S);ctx.fillStyle='#ffffff';ctx.fillRect(0,0,W,H);
    ctx.direction='rtl';ctx.textAlign='right';ctx.textBaseline='top';
    ctx.fillStyle='#586779';ctx.font='600 10px '+family;
    ctx.fillText('أكاديمية عارم | المرجعية التربوية',W-M,22);
    ctx.fillStyle='#dfe5e9';ctx.fillRect(M,38,W-2*M,1);
    y=53;
  }
  async function finishPage(){
    pageNo++;
    ctx.fillStyle='#586779';ctx.font='400 10px '+family;
    ctx.fillText(String(pageNo),W-M,H-25);
    const image=await pdf.embedPng(canvas.toDataURL('image/png'));
    const page=pdf.addPage([W,H]);page.drawImage(image,{x:0,y:0,width:W,height:H});
    canvas.width=1;canvas.height=1;
  }
  for(const doc of documents){
    newPage();
    for(const block of parseDocument(doc.markdown)){
      const heading=block.kind==='heading';
      const font=(heading?'700 19px ':'400 14px ')+family;
      const lineHeight=heading?34:27;
      const color=heading?'#1a2b4a':'#202a38';
      ctx.font=font;
      const text=(block.kind==='bullet'?'• ':'')+displayNumber(plainText(block.text));
      const lines=wrapText(text,s=>ctx.measureText(s).width,W-2*M);
      if(heading && y+lineHeight*(lines.length+2)>H-52){await finishPage();newPage();}
      for(const line of lines){
        if(y+lineHeight>H-52){await finishPage();newPage();}
        ctx.font=font;ctx.fillStyle=color;
        ctx.fillText(line,W-M,y);y+=lineHeight;
      }
      y+=heading?10:7;
    }
    await finishPage();
  }
  const bytes=await pdf.save();
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  const a=document.createElement('a');a.href=url;a.download='arem-curriculum-reference.pdf';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
