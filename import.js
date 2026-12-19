'use strict';

function uploadPanel(){
 return '<button type="button" data-action="upload" class="dropZone">'+
   '<span class="uploadIcon">'+icon('upload',23)+'</span>'+
   '<span class="copy"><strong>Upload W-2</strong><span>Choose or drop a PDF, JPG or PNG up to 15 MB</span></span>'+
   '<span class="private">'+icon('lock',15)+'On this device</span></button>';
}

function importProblem(title,message){
 modal(title,'<p>'+esc(message)+'</p>',
  '<button type="button" class="text" id="manualW2">Enter manually</button>'+
  '<button type="button" class="primary" data-action="upload">Try another file</button>');
 $('#manualW2').onclick=()=>{
  dialog.close();
  if(!x.jobs.some(job=>!job.name&&!job.wages&&!job.withheld)){
   x.jobs.push(entry('jobs'));x.noIncome=false;changed();
  }
  go('jobs');
 };
}

function importReview(result){
 const {name,wages,withheld,year,scanned}=result;
 if(result.conflict){
  importProblem('More than one set of details','This file contains conflicting amounts, employers or years. Choose a single W-2 or enter each one manually.');
  return;
 }
 if(!result.recognized||(!wages&&!withheld)){
  importProblem('Couldn’t read a W-2','Try the original PDF or a sharper, upright photo with all four corners visible. You can also enter the amounts yourself.');
  return;
 }
 if(year&&year!==x.year){
  importProblem('Check the tax year','This looks like a '+year+' W-2. Your worksheet is for '+x.year+'. Check the year on the form and choose a matching file or change the tax year at the top of Paperly.');
  return;
 }
 const info=year?'Check these details against your '+year+' W-2.':'Paperly couldn’t verify the year. Check that your W-2 is for '+x.year+'.';
 modal('Review your W-2','<p>'+info+' Correct any misread amounts before adding them.</p>'+
   (scanned?'<p class="readHint">Read from an image. Check each digit and decimal point.</p>':'')+
   '<form id="checkForm" autocomplete="off" novalidate><div class="grid">'+
   field('name','Employer name',name,{cash:false,full:true,optional:true,placeholder:'Employer name'})+
   field('gross','Box 1 · Wages',wages,{placeholder:'Enter wages'})+
   field('federal','Box 2 · Federal tax withheld',withheld,{placeholder:'Enter amount'})+
   '</div><p class="smallNote">If Box 2 is blank on the original, enter 0.</p>'+
   '<div id="duplicate" role="status"></div>'+
   '<label class="approve"><input id="approve" type="checkbox">I checked the year and both amounts against my W-2.</label>'+
   '<div class="error" role="alert" id="importError"></div></form>',
   '<button type="button" data-action="close" class="text">Cancel</button>'+
   '<button type="submit" form="checkForm" class="primary" id="acceptW2">Add W-2</button>');
 dialog.classList.add('checkDialog');
 const form=$('#checkForm');
 const values=()=>({name:$('#name').value.trim(),wages:$('#gross').value.trim(),withheld:$('#federal').value.trim()});
 function duplicate(){
  const row=values();
  const hit=validAmount(row.wages)&&validAmount(row.withheld)&&x.jobs.some(j=>
    validAmount(j.wages)&&cents(j.wages)===cents(row.wages)&&cents(j.withheld)===cents(row.withheld));
  $('#duplicate').textContent=hit?'These amounts already appear on another W-2. Only add this one if it is a different form.':'';
  $('#acceptW2').textContent=hit?'Add separate W-2':'Add W-2';
  return hit;
 }
 duplicate();
 form.oninput=e=>{
   $('#importError').textContent='';
   if(e.target.type==='text'){
    $('#approve').checked=false;
    warnInput(e.target,false);
    duplicate();
   }
 };
 form.onsubmit=e=>{
  e.preventDefault();
  const row=values();
  const bad=[$('#gross'),$('#federal')].filter(el=>!warnInput(el,true));
  if(bad.length){bad[0].focus();return}
  if(!$('#approve').checked){
    $('#importError').textContent='Check the details against your W-2 and tick the box to confirm.';
    $('#approve').focus();return;
  }
  const index=x.jobs.findIndex(j=>!j.name.trim()&&!j.wages.trim()&&!j.withheld.trim());
  const next=[...x.jobs];
  if(index<0)next.push(row);else next[index]=row;
  if(!flat().invalid&&worksheet({...x,jobs:next,noIncome:false}).invalid){
    $('#importError').textContent='Check your amounts. Combined totals must be below $1 billion.';return;
  }
  x.jobs=next;x.noIncome=false;
  changed();dialog.close();
  if(page==='finish'||page==='review')go('review');
  else if(page==='sources')go('jobs');
  else render(false);
  const added=$('#added');
  added.innerHTML=icon('done',21)+'<span>W-2 added'+(row.name?' for '+esc(row.name):'')+'. '+money(cents(row.wages))+' in wages.</span>';
  added.hidden=false;
  added.scrollIntoView({block:'nearest'});
 };
}

async function importW2(file){
 if(!file)return;
 const controller=new AbortController();
 const stop=()=>controller.abort();
 modal('Reading your W-2','<div class="loading"><span class="spin"></span><span id="readStatus" role="status">Opening your document…</span></div><p class="smallNote">Your file stays on this device. Large scans may take a minute.</p>',
       '<button type="button" class="text" data-action="close">Cancel</button>');
 const current=$('#readStatus');
 const closed=()=>{if(!current.isConnected||!dialog.open)stop()};
 dialog.addEventListener('close',closed);
 const timer=setTimeout(()=>{
   if(!current.isConnected||!dialog.open)return;
   stop();importProblem('This file took too long','Try a single page, a smaller image or a PDF with selectable text.');
 },90000);
 const valid=()=>!controller.signal.aborted&&current.isConnected&&dialog.open;
 try{
   const result=await W2Reader.read(file,controller.signal,text=>{if(valid())current.textContent=text});
   if(valid())importReview(result);
 }catch(error){
   if(!valid())return;
   const advice={
    size:'Choose a nonempty file no larger than 15 MB.',
    type:'Choose a PDF, JPG or PNG file. For a phone photo, export it as JPG or PNG first.',
    pixels:'Choose an image smaller than 36 megapixels.',
    pages:'Choose a PDF with 12 pages or fewer, containing just one W-2.',
    scans:'Choose a smaller PDF with four or fewer scanned pages.',
    libraries:'The reader could not load. Open the complete offline copy or reload the site and try again.'
   };
   const msg=error.name==='PasswordException'?'This PDF is locked. Open it on your device and choose an unlocked copy.':advice[error.message];
   importProblem('Couldn’t open the file',msg||'Choose an unlocked PDF or a clear, upright image. If the reader is unavailable, use a current browser or enter the figures manually.');
 }finally{
   clearTimeout(timer);
   dialog.removeEventListener('close',closed);
 }
}

document.getElementById('w2file').onchange=e=>{
 const file=e.target.files[0];
 e.target.value='';
 if(file)importW2(file);
};
document.addEventListener('dragover',e=>{
 if(!e.dataTransfer.types.includes('Files'))return;
 e.preventDefault();
 const zone=e.target.closest('.dropZone');
 if(zone)zone.classList.add('dragging');
});
document.addEventListener('dragleave',e=>{
 const zone=e.target.closest('.dropZone');
 if(zone&&!zone.contains(e.relatedTarget))zone.classList.remove('dragging');
});
document.addEventListener('drop',e=>{
 if(!e.dataTransfer.types.includes('Files'))return;
 e.preventDefault();
 const zone=e.target.closest('.dropZone');
 if(!zone||dialog.open)return;
 zone.classList.remove('dragging');
 if(e.dataTransfer.files.length!==1)importProblem('Choose one file at a time','Import one W-2 at a time so you can check its amounts.');
 else importW2(e.dataTransfer.files[0]);
});
