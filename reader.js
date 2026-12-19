'use strict';
// Document decoding stays in memory. Only the public library bundle is loaded from disk.
const W2Reader=(()=>{
  let libraries;
  function getLibraries(){
    if(globalThis.paperlyReaders)return Promise.resolve(globalThis.paperlyReaders);
    if(!libraries)libraries=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='readers.js';
      script.onload=()=>resolve(globalThis.paperlyReaders);
      script.onerror=()=>{libraries=null;reject(new Error('libraries'))};
      document.head.append(script);
    });
    return libraries;
  }
  function bytes(str){
    const data=atob(str),out=new Uint8Array(data.length);
    for(let i=0;i<data.length;i++)out[i]=data.charCodeAt(i);
    return out;
  }
  async function unpack(key){
    const lib=await getLibraries();
    const source=new Blob([bytes(lib[key])]).stream();
    const stream=source.pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const url=parts=>URL.createObjectURL(new Blob(parts,{type:'text/javascript'}));
  async function load(key){
    const path=url([await unpack(key)]);
    try{return await import(path)}finally{URL.revokeObjectURL(path)}
  }
  const cleanCanvas=c=>{c.width=c.height=1};
  function canvasFor(w,h){
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));
    return c;
  }
  // Clear long table rules. Otherwise OCR can join an amount with its box border.
  function cleanRules(canvas){
    const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d',{willReadFrequently:true});
    const image=ctx.getImageData(0,0,w,h),pixels=image.data;
    function clearRuns(outer,inner,step,offset,min){
      for(let i=0;i<outer;i++){
        let start=0;
        for(let j=0;j<=inner;j++){
          const at=(i*offset+j*step)*4;
          if(j<inner&&pixels[at+1]<175)continue;
          if(j-start>=min)for(let k=start;k<j;k++){
            const n=(i*offset+k*step)*4;
            pixels[n]=pixels[n+1]=pixels[n+2]=255;
          }
          start=j+1;
        }
      }
    }
    clearRuns(h,w,1,w,Math.max(50,w*.04));
    clearRuns(w,h,w,1,Math.max(60,h*.035));
    ctx.putImageData(image,0,0);
  }
  function readText(items,view,lib){
    const out=[];
    for(const t of items){
      if(!t.str?.trim())continue;
      const [a,b,c,d,x,y]=lib.Util.transform(view.transform,t.transform);
      const h=Math.hypot(c,d)||Math.hypot(a,b)||9;
      if(Math.abs(b)>Math.abs(a))continue;
      out.push({text:t.str,x,y:y-.83*h,w:t.width*view.scale,h});
    }
    return out;
  }
  function widgets(fields,view){
    const out=[];
    for(const field of fields){
      if(field.subtype!=='Widget'||field.fieldType!=='Tx'||!field.fieldValue||field.hidden||!field.rect)continue;
      const [l,t,r,b]=view.convertToViewportRectangle(field.rect);
      const lines=String(field.fieldValue).trim().split(/\r\n?|\n/);
      const h=Math.min(12,Math.abs(t-b)/lines.length);
      const top=Math.min(t,b)+Math.min(4,Math.max(0,(Math.abs(b-t)-h*lines.length)/2));
      lines.forEach((text,i)=>out.push({text,x:Math.min(l,r)+2,y:top+i*h,h,w:Math.min(Math.abs(l-r),Math.max(4,text.length*h*.53))}));
    }
    return out;
  }
  function combine(pages){
    const output={recognized:false,conflict:false,name:'',wages:'',withheld:'',year:'',scanned:false};
    // Do not mix fields from different employers if each page is only partly legible.
    const amounts=pages.filter(p=>p.recognized&&(p.wages||p.withheld));
    if(amounts.length>1&&!amounts.some(p=>p.wages&&p.withheld)&&
      amounts.some(p=>p.wages)&&amounts.some(p=>p.withheld))output.conflict=true;
    for(const p of pages){
      if(!p.recognized)continue;
      output.recognized=true;
      output.scanned||=!!p.scanned;
      output.conflict||=p.conflict;
      for(const k of ['wages','withheld','year','name']){
        if(!p[k])continue;
        if(output[k]&&output[k].toLowerCase()!==p[k].toLowerCase())output.conflict=true;
        if(!output[k])output[k]=p[k];
      }
    }
    if(output.conflict)Object.assign(output,{wages:'',withheld:'',name:''});
    return output;
  }
  async function read(file,signal,status){
    if(!file.size||file.size>15*1024*1024)throw new Error('size');
    const header=new Uint8Array(await file.slice(0,8).arrayBuffer());
    const pdf=String.fromCharCode(...header).startsWith('%PDF-');
    if(!pdf&&!(header[0]===255&&header[1]===216&&header[2]===255)&&!(header[0]===137&&header[1]===80&&header[2]===78&&header[3]===71))throw new Error('type');
    const urls=[],results=[];
    let ocr,worker,task,stopped=false;
    function dispose(){
      if(stopped)return;
      stopped=true;
      ocr?.terminate();
      worker?.terminate();
      task?.destroy()?.catch(()=>{});
      urls.forEach(href=>URL.revokeObjectURL(href));
    }
    signal.addEventListener('abort',dispose,{once:true});
    const check=()=>{if(stopped||signal.aborted)throw new Error('aborted')};
    async function scan(canvas){
      check();
      status('Reading the image on this device…');
      if(!ocr){
        const [api,core,wasm,workerCode,lang]=await Promise.all([
          load('reader'),unpack('core'),unpack('wasm'),unpack('worker'),unpack('english')
        ]);
        check();
        // Preload both the WebAssembly runtime and language model. No CDN or document storage.
        const coreSrc=new TextDecoder().decode(core);
        const boot=coreSrc+'\nconst makeEngine=TesseractCore;self.TesseractCore=o=>makeEngine({...o,wasmBinary:Uint8Array.from(atob("'+
          await toBase64(wasm)+'"),c=>c.charCodeAt(0))});\n';
        check();
        // Version 7 expects model bytes at load time but the language code at init.
        const initLanguage="self.addEventListener('message',({data})=>{if(data.action==='initialize')data.payload.langs='eng'});\n";
        const path=url([boot,initLanguage,workerCode]);urls.push(path);
        ocr=await api.default.createWorker([{code:'eng',data:lang}],1,{
          workerPath:path,workerBlobURL:false,cacheMethod:'none',gzip:false,
          errorHandler:()=>{},
          logger:e=>{if(!stopped&&e.status==='recognizing text')status('Reading the image · '+Math.round(e.progress*100)+'%')}
        });
        if(stopped){ocr.terminate();check()}
      }
      cleanRules(canvas);
      let best;
      for(const mode of ['3','11']){
        check();
        await ocr.setParameters({tessedit_pageseg_mode:mode,user_defined_dpi:'240'});
        const {data}=await ocr.recognize(canvas,{},{blocks:true,text:false});
        const words=[];
        for(const block of data.blocks||[])for(const p of block.paragraphs)for(const l of p.lines)for(const word of l.words){
          const {x0,y0,x1,y1}=word.bbox;
          if(word.confidence<45&&/\d{3}/.test(word.text))continue;
          words.push({text:word.text,x:x0,y:y0,w:x1-x0,h:y1-y0});
        }
        const found=parseW2(words);found.scanned=true;
        if(found.conflict)return found;
        if(found.wages&&found.withheld)return found;
        if(!best||(!best.wages&&found.wages)||(!best.recognized&&found.recognized))best=found;
      }
      return best;
    }
    try{
      check();
      if(pdf){
        status('Reading your PDF…');
        const [api,code,raw]=await Promise.all([load('pdf'),unpack('pdfWorker'),file.arrayBuffer()]);
        check();
        const path=url([code]);urls.push(path);
        worker=new Worker(path,{type:'module'});
        const pdfWorker=api.PDFWorker.create({port:worker});
        task=api.getDocument({data:new Uint8Array(raw),worker:pdfWorker,isEvalSupported:false,enableXfa:false,
          useWorkerFetch:false,useWasm:false,disableFontFace:true,verbosity:0,maxImageSize:24000000});
        const doc=await task.promise;
        if(doc.numPages>12)throw new Error('pages');
        let scans=0;
        for(let i=1;i<=doc.numPages;i++){
          check();
          status('Checking page '+i+' of '+doc.numPages+'…');
          const page=await doc.getPage(i),view=page.getViewport({scale:1});
          const text=await page.getTextContent(),fields=await page.getAnnotations({intent:'display'});
          const tokens=readText(text.items,view,api);
          tokens.push(...widgets(fields,view));
          let found=parseW2(tokens);
          if(!found.conflict&&(!found.recognized||(!found.wages&&!found.withheld))&&tokens.length<30){
            if(++scans>4)throw new Error('scans');
            const scaled=page.getViewport({scale:Math.min(3.6,2750/Math.max(view.width,view.height))});
            const c=canvasFor(scaled.width,scaled.height);
            try{
              await page.render({canvas:c,viewport:scaled}).promise;
              const recognized=await scan(c);
              if(recognized.recognized)found=recognized;
            }finally{cleanCanvas(c)}
          }
          results.push(found);page.cleanup();
        }
      }else{
        const bitmap=await createImageBitmap(file);
        try{
          if(bitmap.width*bitmap.height>36000000)throw new Error('pixels');
          const scale=Math.min(2,2750/Math.max(bitmap.width,bitmap.height));
          const c=canvasFor(bitmap.width*scale,bitmap.height*scale);
          try{
            const ctx=c.getContext('2d',{willReadFrequently:true});
            ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
            ctx.drawImage(bitmap,0,0,c.width,c.height);
            results.push(await scan(c));
          }finally{cleanCanvas(c)}
        }finally{bitmap.close()}
      }
      check();
      return combine(results);
    }finally{
      signal.removeEventListener('abort',dispose);
      dispose();
    }
  }
  function toBase64(buffer){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result.split(',')[1]);
      reader.onerror=reject;
      reader.readAsDataURL(new Blob([buffer]));
    });
  }
  return {read};
})();
