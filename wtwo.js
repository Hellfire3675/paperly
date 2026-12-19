'use strict';

// Read one page of positioned PDF text runs or OCR words. Coordinates increase
// down and to the right. The caller reviews the suggestions before using them.
function parseW2(tokens) {
  const empty={name:'',wages:'',withheld:'',year:'',conflict:false,recognized:false};
  if(!Array.isArray(tokens)||!tokens.length||tokens.length>20000)return empty;
  const words=[];
  for(const token of tokens){
    if(!token||typeof token.text!=='string'||token.text.length>8192)continue;
    const {x,y,w,h}=token;
    if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)continue;
    const lines=token.text.normalize('NFKC').replace(/[‐‑‒–—−]/g,'-').replace(/[‘’]/g,"'").split(/\r\n?|\n/);
    const lineH=h/lines.length;
    for(let n=0;n<lines.length;n++){
      const s=lines[n];
      for(const m of s.matchAll(/\S+/g)){
        if(words.length>24000)return empty;
        words.push({s:m[0],left:x+w*m.index/s.length,right:x+w*(m.index+m[0].length)/s.length,
          cy:y+lineH*(n+.5),h:lineH});
      }
    }
  }
  if(!words.length)return empty;
  // Group by vertical center rather than input order: widgets and OCR blocks
  // can arrive in an entirely different order from the printed form.
  words.sort((a,b)=>a.cy-b.cy||a.left-b.left);
  const rows=[];
  for(const v of words){
    let row=rows[rows.length-1];
    if(!row||v.cy-row.cy>.52*Math.max(row.h,v.h)){
      row={cy:v.cy,h:v.h,words:[],s:'',labels:[]};
      rows.push(row);
    }
    row.words.push(v);
    row.cy+=(v.cy-row.cy)/row.words.length;
    row.h+=(v.h-row.h)/row.words.length;
  }
  for(const row of rows){
    row.words.sort((a,b)=>a.left-b.left);
    let prev;
    row.words=row.words.filter(v=>{
      // A filled field may also have its own text appearance at this location.
      if(prev&&prev.s===v.s&&Math.abs(prev.left-v.left)<.4*v.h)return false;
      v.start=row.s.length+(row.s?1:0);
      row.s+=(row.s?' ':'')+v.s;
      v.end=row.s.length;
      prev=v;
      return true;
    });
  }
  const title=/\bw\s*-?\s*2\b(?!\s*[- ]\s*(?:c|g)\b)|\bwage\s+and\s+tax\s+statement\b/i;
  const hasTitle=rows.some(r=>title.test(r.s));
  const labels=[];
  const patterns=[
    ['wages',/\b(?:(?:box\s*)?1\s*[.):-]?\s*wages?\b(?:\s*[,;\/]?\s*tips?\b)?(?:\s*[,;\/]?\s*(?:and\s+)?other\s+comp(?:ensation)?\.?)?|wages?\s*,?\s*tips?\s*,?\s*other\s+comp(?:ensation)?\.?|box\s*0?1\b)/gi],
    ['withheld',/\b(?:(?:(?:box\s*)?2\s*[.):-]?\s*)?fed(?:eral)?\.?\s*(?:income\s*)?(?:tax\s*)?with(?:held|holding)\b|(?:box\s*)?2\s*fed(?:eral)?\s+income\s+tax\b|box\s*0?2\b)/gi],
    ['name',/\b(?:(?:box\s*)?c\s*[.):-]?\s*)?employer(?:'?s)?\s*(?:name\b(?:\s*,?\s*address\b(?:\s*,?\s*(?:and|&)\s*zip\s*code\b)?)?|(?=\s*[:=]))|\bbox\s*c\b/gi],
    // Stop at the next cell, even when the desired box is completely blank.
    ['stop',/\b(?:box\s*\d+(?:[a-z])?\b|[3-9]?\s*(?:social\s+security|medicare|allocated\s+tips)|(?:[abdef]\s*)?(?:employee(?:'s)?\b|control\s+(?:no\.?|number)|employer(?:'s)?\s+identification)|ein\b|ssn\b|(?:tax\s+)?year\b|form\s+w-?2\b)/gi]
  ];
  for(let i=0;i<rows.length;i++){
    const row=rows[i],hits=[];
    for(const [key,re] of patterns){
      for(const m of row.s.matchAll(re)){
        if(hits.length>256)return empty;
        hits.push({key,start:m.index,end:m.index+m[0].length,caption:m[0]});
      }
    }
    hits.sort((a,b)=>a.start-b.start||b.end-a.end);
    let pos=0;
    for(const hit of hits){
      if(hit.start<pos)continue;
      const a=row.words.find(v=>v.end>hit.start);
      const b=row.words.find(v=>v.end>=hit.end);
      if(!a||!b)continue;
      const label={...hit,i,left:a.left,right:b.right,cy:a.cy,h:a.h};
      row.labels.push(label);
      if(label.key!=='stop')labels.push(label);
      pos=hit.end;
    }
  }
  if(labels.length>180)return empty;
  const has=key=>labels.some(a=>a.key===key);
  const signature=labels.some(a=>a.key==='wages'&&/wages/i.test(a.caption))&&
    labels.some(a=>a.key==='withheld'&&/fed/i.test(a.caption));
  if(!(hasTitle&&(has('wages')||has('withheld'))||signature))return empty;
  const result={...empty,recognized:true};
  const years=new Set();
  for(const row of rows){
    const s=row.s;
    for(const m of s.matchAll(/\b(?:tax\s*year|calendar\s*year|year|form\s*w-?2|wage and tax statement)\s*[:=-]?\s*\(?(20\d{2})\b(?![.,]\d)/gi))years.add(m[1]);
    if(title.test(s)||/^2\s*0\s*\d\s*\d$/.test(s)){
      for(const m of s.matchAll(/(?:^|[ (])(2\s*0\s*\d\s*\d)(?=[ )]|$)/g))years.add(m[1].replaceAll(' ',''));
    }
  }
  if(years.size===1)result.year=[...years][0];
  else if(years.size>1)result.conflict=true;

  function value(key,raw){
    const s=raw.replace(/^[\s:|=]+|[\s|]+$/g,'').trim();
    if(key==='name'){
      if(!/[a-z]{2}/i.test(s)||s.length>100||/[<>@]|\d{3}|^\d+\s|[Xx*]{2}[- ]?[Xx*]{2}/.test(s))return '';
      if(/\b(?:ssn|ein|employee|employer|security|identification|address|control|payroll id|wages|withheld|medicare|zip|number|box\s*\d|p\.?\s*o\.?\s*box)\b/i.test(s))return '';
      return s;
    }
    // Never guess a decimal position or convert letters to numbers. Reject
    // account/ID-like strings, negative amounts and malformed group separators.
    const m=s.match(/^\$?\s*((?:\d{1,3}(?:,\d{3}){1,2}|\d{1,9}))(?:\.(\d{1,2}))?$/);
    if(!m||(!m[2]&&/^\d{9}$/.test(m[1])))return '';
    return Number(m[1].replaceAll(',',''))+'.'+(m[2]||'').padEnd(2,'0');
  }
  function read(label){
    const {key,left,cy,h}=label,row=rows[label.i];
    const next=row.labels.find(b=>b.start>=label.end);
    const tail=row.s.slice(label.end,next?.start);
    const rest=tail.replace(/^[\s:|=]+|[\s|]+$/g,'');
    if(rest){
      const bareBoxNumber=/^\s*[1-9]\s*$/.test(tail);
      const direct=bareBoxNumber?'':value(key,rest);
      if(direct)return direct;
      if(/\d/.test(rest)&&!bareBoxNumber&&!next)return '';
    }
    const counterpart=key==='withheld'?
      row.labels.filter(b=>b.key==='wages'&&b.left<left).at(-1):
      row.labels.find(b=>b.key==='withheld'&&b.left>left);
    let width=counterpart?Math.abs(counterpart.left-left):Math.max(11*h,(label.right-left)*1.15);
    if(key==='name')width=next?next.left-left:Math.max(24*h,width);
    const minX=left-h*.85;
    const maxX=Math.min(next?.left??Infinity,left+width)-h*.45;
    let continuation=false;
    for(let i=label.i+1;i<rows.length;i++){
      const r=rows[i];
      if(r.cy-cy>(continuation?3.6:2.5)*h+.5*r.h)break;
      const inCell=v=>(v.left+v.right)/2>=minX&&(v.left+v.right)/2<maxX;
      if(r.labels.some(l=>l.left>=minX&&l.left<maxX))break;
      const text=r.words.filter(inCell).map(v=>v.s).join(' ').replace(/[|]/g,'').trim();
      if(!text)continue;
      if(/^(?:other compensation|tax withheld|withheld|(?:and |& )?zip code)$/i.test(text)){
        continuation=true;
        continue;
      }
      return value(key,text);
    }
    return '';
  }
  for(const key of ['wages','withheld','name']){
    const found=new Map();
    for(const a of labels){
      if(a.key!==key)continue;
      const s=read(a);
      if(s)found.set(s.toLowerCase().replace(/\s+/g,' '),s);
    }
    if(found.size>1)result.conflict=true;
    else if(found.size===1)result[key]=[...found.values()][0];
  }
  if(result.conflict)Object.assign(result,{wages:'',withheld:'',name:''});
  return result;
}
if(typeof module!=='undefined')module.exports={parseW2};
