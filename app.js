'use strict';
const $=selector=>document.querySelector(selector);
const esc=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const dialog=$('#dialog');
const sections=[
  ['status','My info','user'], ['sources','Income','briefcase'],
  ['deductions','Deductions','receipt'], ['family','Family & credits','user'], ['payments','Payments','card'],
  ['review','Review','review'], ['finish','Finish','flag']
];
const sectionFor={status:0,name:0,sources:1,jobs:1,banks:1,deductions:2,family:3,payments:4,review:5,finish:6};
const descriptions={
 single:'You’re unmarried, divorced, or legally separated.',
 joint:'You and your spouse are filing one return together.',
 separate:'You’re married and filing your own return.',
 head:'You’re considered unmarried and keep a home for a qualifying person.',
 survivor:'Your spouse died in the prior two years and you have a qualifying child.'
};
function blank(){
  return {...newInterview(),noIncome:false,paid:'',deductionConfirmed:false,familyConfirmed:false,relief:{deps:[]}};
}
function setupYears(){
 const select=$('#year'), plans=document.createElement('optgroup');
 plans.label='Planning worksheets';
 select.replaceChildren();
 for(let y=2025;y<=lastYear;y++){
  (planningYear(y)?plans:select).append(new Option(String(y),String(y)));
 }
 if(plans.children.length)select.append(plans);
}
setupYears();
let x=blank(), page='status', editing=false, reviewed=false;
const flat=()=>worksheet(x);
const totals=()=>calculate(flat());
function yearNotice(year){
 if(!planningYear(year))return '';
 return (Number(year)===rateYear(year)?year+' estimate':'Projection for '+year)+
  ' · Uses '+rateYear(year)+' federal rates and standard deductions. Planning worksheet only.';
}
const baseDeduction=()=>calculate({...initial(),year:x.year,status:x.status||'single'}).standard;
const validAmount=v=>String(v).trim()!==''&&cents(v)!==null;
const chosen=()=>x.jobs.length||x.banks.length||x.noIncome;
const pages=()=>['status','name','sources',...(x.jobs.length?['jobs']:[]),...(x.banks.length?['banks']:[]),'deductions',...(expanded()?['family']:[]),'payments','review','finish'];
const amountKey=type=>type==='jobs'?'wages':'interest';
function entry(type){return {name:'',[amountKey(type)]:'',withheld:''}}
function complete(p){
 switch(p){
  case 'status':return !!x.status;
  case 'name':return !!(x.first.trim()&&x.last.trim());
  case 'sources':return !!chosen();
  case 'jobs':case 'banks':return x[p].every(v=>validAmount(v[amountKey(p)])&&cents(v.withheld)!==null);
  case 'deductions':return x.deductionConfirmed&&!reliefProblem(p)&&(x.method==='standard'||(x.year==='2025'&&!x.relief.manual)||validAmount(x.itemized));
  case 'family':return x.familyConfirmed&&!reliefProblem(p);
  case 'payments':return x.paid==='no'||(x.paid==='yes'&&validAmount(x.payments));
  case 'review':case 'finish':return reviewed;
 }
}
function missing(){return pages().find(p=>sectionFor[p]<5&&!complete(p))||(flat().invalid?'sources':'')}
function sectionDone(n){
  return pages().filter(p=>sectionFor[p]===n).every(complete);
}
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon,{lock:16,down:16,help:22,menu:24}[i.dataset.icon]));
function navigation(){
  $('#nav').innerHTML=sections.map(([p,title,pic],i)=>
    `<button type="button" data-go="${p}" ${i===sectionFor[page]?'aria-current="step"':''}>${icon(pic,22)}${title}<span class="tick" id="tick${i}">${icon('done',18)}</span></button>`
  ).join('');
  $('#nav [data-go=family]').hidden=!expanded();
}
function update(){
 const c=totals();
 $('#resultName').textContent=!x.status||c.invalid||!c.balance?'Federal estimate':planningYear(x.year)?
  (c.balance>0?'Est. refund':'Est. due'):c.balance>0?'Federal refund':'Federal due';
 $('#result').textContent=c.invalid?'Check entries':!x.status?'$0':money(Math.abs(c.balance));
 $('#result').classList.toggle('due',c.invalid||c.balance<0&&!!x.status);
 $('#preview').disabled=c.invalid;
 reliefSummary(c);
 const count=pages().filter(p=>sectionFor[p]<5);
 const progress=reviewed?100:Math.round(100*count.filter(complete).length/(count.length+1));
 $('#progress').value=progress;
 $('#percent').textContent=progress+'%';
 sections.forEach((_,i)=>$('#tick'+i).hidden=!sectionDone(i)||i===sectionFor[page]);
 if($('#comparison')){
   const a=cents(x.itemized),s=baseDeduction();
   $('#comparison').textContent=(!x.status||!validAmount(x.itemized))?'':a===s?'Both deductions are the same.':
     'The '+(a>s?'itemized':'standard')+' deduction is '+money(Math.abs(a-s))+' larger. Choose a method you qualify for.';
 }
}
function question(title,desc,tip=''){
 return `<h1 tabindex="-1">${title}</h1><p class="lead">${desc}${tip?' <button type="button" data-action="help" class="inline">'+tip+'</button>':''}</p>`;
}
function field(key,label,value,{prefix='',optional=false,full=false,placeholder='0.00',cash=true}={}){
 const id=(prefix+key).replaceAll('.','-');
 return `<div class="field ${full?'full':''}"><label for="${id}">${label}${optional?' <small>(optional)</small>':''}</label>
    <div class="input">${cash?'<span>$</span>':''}<input id="${id}" name="${prefix+key}" value="${esc(value)}" placeholder="${placeholder}" ${cash?'inputmode="decimal" data-cash maxlength="24"':key==='name'?'maxlength="100"':'maxlength="36"'} ${optional?'':'required'} aria-describedby="${id}-error"></div>
    <span class="error" id="${id}-error"></span></div>`;
}
function option(group,value,title,desc='',pic='',checked=x[group]===value,multi=false){
 return `<label class="choice">${pic}<span class="copy"><strong>${title}</strong>${desc?'<span>'+desc+'</span>':''}</span>
   <input type="${multi?'checkbox':'radio'}" name="${group}" value="${value}" ${checked?'checked':''}></label>`;
}
const tile=key=>'<span class="tile">'+icon(key,25)+'</span>';
function headingForStatus(){
 return question('What’s your filing status?',planningYear(x.year)?'Choose the filing status you expect to use in '+x.year+'.':expanded()?'Choose your status for '+x.year+'. You can add dependents and credits later.':x.year+' supports a basic estimate only. Family credits and detailed schedules are available for 2025.','Help me choose')+
 '<div class="choices portraits" role="radiogroup" aria-label="Filing status">'+Object.keys(statuses).map(s=>
 option('status',s,statuses[s],descriptions[s],portrait(s))).join('')+'</div>';
}
function names(){
 return question('What’s your name?',expanded()?'For a paper return, use your legal name as shown on your Social Security card. Enter your SSN only at Finish.':'Use your name or initials for the draft worksheet.')+
 '<div class="grid">'+field('first','First name',x.first,{cash:false,placeholder:'First name'})+
 field('last','Last name',x.last,{cash:false,placeholder:'Last name'})+'</div>'+
 '<p class="tip">'+icon('lock')+'Leave Social Security and bank numbers off this page.</p>';
}
function sources(){
 const joint=x.status==='joint';
 return question(planningYear(x.year)?'Which income do you expect?':'Which income did you receive?',(joint?'Select all that apply to you and your spouse':'Select all that apply')+' for '+x.year+'.','What’s covered?')+
 uploadPanel()+
 '<div class="choices">'+
 option('source','jobs','Wages and salaries','One or more W-2 forms from an employer.',tile('briefcase'),x.jobs.length>0,true)+
 option('source','banks','Bank interest','Taxable interest with or without a 1099-INT.',tile('bank'),x.banks.length>0,true)+
 option('source','none','Neither of these','Continue with zero income in this estimate.',tile('file'),x.noIncome,true)+'</div>'+
 (x.year==='2026'?'<p class="smallNote">Enter other ordinary Schedule 1 income under Deductions. Business income, capital gains and dividends are excluded.</p>':'<p class="smallNote">This estimate only covers wages and taxable bank interest. It excludes self-employment, capital gains and other income.</p>');
}
function forms(type){
 const job=type==='jobs',label=job?'W-2':'interest account';
 return question(job?'Let’s enter your W-2s':'Let’s add your bank interest',
  (job?'Enter each W-2 once.':expanded()?'Enter taxable interest from each bank once. Include payer names for Schedule B if interest totals more than $1,500.':'Enter taxable interest from each bank once.')+(x.status==='joint'?' Include both spouses.':''),'Where do I find these amounts?')+
 (job?uploadPanel():'')+
 x[type].map((v,i)=>{
 const prefix=type+'.'+i+'.';
 return `<section class="record"><div class="line"><h2>${job?'W-2 form':'Interest account'} ${i+1}</h2>
 <button type="button" class="text remove" data-remove="${i}" aria-label="Remove ${label} ${i+1}">${icon('trash',17)}Remove</button></div>
 <div class="grid">${field('name',job?'Employer name':'Bank name',v.name,{cash:false,full:true,prefix,optional:true,placeholder:job?'Employer':'Bank'})}
 ${field(amountKey(type),job?'Box 1 · Wages':'Box 1 · Taxable interest',v[amountKey(type)],{prefix})}
 ${field('withheld',(job?'Box 2':'Box 4')+' · Federal tax withheld',v.withheld,{prefix,optional:true})}</div></section>`;
 }).join('')+
 `<button type="button" class="text add" data-action="add">${icon('plus',18)}Add another ${label}</button>
 <p class="smallNote">Blank withholding counts as zero. ${job?'Exclude Social Security, Medicare and state withholding.':'Exclude tax-exempt interest.'}</p>`;
}
function deductions(){
 if(x.year==='2026')return deductions26();
 if(expanded())return deductions25();
 return question('Which deduction will you use?','Compare the basic standard deduction with your eligible itemized expenses.','How do I choose?')+
 (!x.status?'<p class="tip">Choose a filing status in My info to see your standard deduction.</p>':'')+
 '<div class="choices">'+
 option('method','standard','Standard deduction'+(x.status?' · '+money(baseDeduction()):''),'Use the basic amount for your filing status.',tile('file'))+
 option('method','itemized','Itemized deductions','Enter your allowable Schedule A total after limits.',tile('receipt'))+'</div>'+
 '<div class="follow" id="itemizedBox" '+(x.method==='standard'?'hidden':'')+'>'+field('itemized','Total eligible itemized deductions',x.itemized)+'</div>'+
 '<p id="comparison" class="tip"></p>'+
 '<p class="smallNote">'+(x.status==='separate'?'If your spouse itemizes, you can’t take the standard deduction. ':'')+
 'Age, blindness, dependent status or residency can change your deduction. Paperly doesn’t check eligibility.</p>';
}
function payments(){
 return question(planningYear(x.year)?'Do you expect to make estimated tax payments?':'Did you make estimated tax payments?',
 'Include federal payments for '+x.year+' and any prior-year refund applied to '+x.year+'. Leave out withholding from your income forms.','Learn more')+
 '<div class="choices">'+option('paid','no','No')+option('paid','yes','Yes')+'</div>'+
 '<div class="follow" id="paymentBox" '+(x.paid==='yes'?'':'hidden')+'>'+field('payments','Total federal estimated payments',x.payments)+'</div>';
}
function row(label,amount){return '<div class="line"><dt>'+esc(label)+'</dt><dd>'+esc(amount)+'</dd></div>'}
function summary(){
 const c=totals();
 if(!x.status)return '<p>Choose your filing status in My info to see your estimate.</p>';
 if(c.invalid)return '<p>Check the highlighted amounts in your worksheet before reviewing the estimate.</p>';
 return '<div class="summary"><div class="line balance"><span>'+outcome(c.balance)+'</span><b class="'+(c.balance<0?'due':'')+'">'+money(Math.abs(c.balance))+'</b></div><dl>'+
 (c.other?row('Schedule 1 income',money(c.other)):'')+row('Total income',money(c.total))+(c.adjustments?row('Income adjustments',money(c.adjustments))+row('Adjusted gross income',money(c.agi)):'')+
 row(x.method==='standard'?'Standard deduction':'Itemized deductions',money(c.deduction))+(c.additional?row('Additional deductions',money(c.additional)):'')+
 row('Taxable income',money(c.taxable))+(c.credits?row('Tax before credits',money(c.beforeCredits))+row('Nonrefundable credits',money(c.credits)):'')+row(c.credits?'Tax after credits':'Federal income tax',money(c.tax))+(c.tax23?row('Other taxes included',money(c.tax23)):'')+row('Tax withheld',money(c.withheld))+
 row('Estimated payments made',money(c.payments))+(c.refundable?row('Refundable credits',money(c.refundable)):'')+'</dl></div>'+
 '<p class="smallNote">Payments, withholding and refundable credits total '+money(c.paid)+'. '+(c.balance<0?'Your estimated tax exceeds that amount by ':c.balance>0?'That’s more than your estimated tax by ':'That matches your estimated tax.')+
 (c.balance?money(Math.abs(c.balance))+'.':'')+'</p>';
}
function review(){
 const d=flat(),c=calculate(d);
 function block(p,title,inside){
  return '<section class="reviewBlock"><div class="line"><h2>'+title+'</h2><button type="button" data-edit="'+p+'" class="text" aria-label="Edit '+title+'">'+icon('edit',16)+'Edit</button></div><dl>'+inside+'</dl></section>';
 }
 function formRows(type){
  return x[type].map((r,i)=>{
   const label=(type==='jobs'?'W-2 form ':'Interest account ')+(i+1)+(r.name.trim()?' · '+r.name.trim():'');
   return row(label,money(cents(r[amountKey(type)])))+row('Federal tax withheld',money(cents(r.withheld)));
  }).join('');
 }
 return question('Let’s double-check your numbers','Review your '+x.year+' details. You can edit any section before creating your paper.')+
 summary()+
 block('status','My info',row('Name',x.first.trim()+' '+x.last.trim())+row('Filing status',statuses[x.status]))+
 block('sources','Income',formRows('jobs')+formRows('banks')||(row('Wages and bank interest','$0')))+
 block('deductions','Deductions',row(x.method==='standard'?'Standard deduction':'Itemized deductions',money(c.deduction))+
 (expanded()?row('Income adjustments',money(c.adjustments))+row(x.year==='2026'?'Other deductions':'Schedule 1-A',money(c.additional)):''))+
 (expanded()?block('family','Family & credits',row('Dependents',x.relief.deps.map(d=>d.first+' '+d.last).join(', ')||'None')+row('Tax before credits',money(c.beforeCredits))+creditRows(c)):'')+
 block('payments','Payments',row('Estimated payments',money(c.payments)))+reviewNotes(c)+
 '<p class="smallNote">This estimate covers the entries above. Check missing information before relying on it. <button type="button" class="inline" data-action="help">See limits</button></p>';
}
function finish(){
 const c=totals();
 if(planningYear(x.year))return '<div class="success">'+icon('done',32)+'</div>'+
  question('Your '+x.year+' worksheet is ready','Save your estimate before closing this tab. Form 1040 is unavailable for this year.')+
  '<button type="button" class="text" data-action="preview">'+icon('eye',19)+'Preview and print</button>'+summary();
 return '<div class="success">'+icon('done',32)+'</div>'+question(x.year==='2026'?'Review your 2026 tax papers':'Your tax papers are ready',
  'Save your '+x.year+' documents before closing this tab. Nothing has been filed.')+
  (expanded()?PaperFiling.panel(x):'')+
  '<section class="returnCard"><div class="returnHead">'+tile('file')+
  '<div><h2>Preview Form 1040</h2><span id="formMeta">'+x.year+' · Editable PDF</span></div><b>Draft</b></div>'+
  '<p>We filled the IRS form with your name, filing status and estimated amounts. Check every page against your records.</p>'+
  '<div id="packetList"></div>'+reviewNotes(c)+
  '<button type="button" class="text" data-action="details">'+icon('edit',17)+'Edit optional details</button>'+
  '<p class="smallNote">Add a U.S. address and occupation'+(['joint','separate'].includes(x.status)?', plus your spouse’s name':'')+'.</p>'+
  '<div id="pdfActions" role="status">Preparing Form 1040…</div>'+
  '<p class="smallNote"><strong>For review only. Do not file.</strong> This draft leaves out tax IDs, bank details, signatures and taxes or credits outside the interview.'+
  (!expanded()?' See Help for supported credits and schedules.':'')+
  (x.method==='itemized'&&(x.year!=='2025'||x.relief.manual)?' Include your separately calculated Schedule A.':'')+
  (c.balance>0?' It shows the full overpayment as a refund.':'')+'</p></section>'+
  '<div class="worksheetHead"><h2>Estimate worksheet</h2><button type="button" class="text" data-action="preview">'+icon('eye',19)+'Preview and print</button></div>'+summary();
}
let formUrl;
function clearReturn(){
 if(formUrl){URL.revokeObjectURL(formUrl);formUrl=null}
}
async function prepareReturn(){
 const target=$('#pdfActions');
 try{
   const {bytes,skipped,forms,pages}=await FederalReturn.create(x,x.details);
   if(!target.isConnected)return;
   $('#formMeta').textContent=x.year+' · Editable PDF · '+pages+' pages';
   $('#packetList').textContent=forms.length?'Included with Form 1040 — '+forms.join(', '):'';
   formUrl=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
   target.innerHTML='<div class="returnLinks"><a class="border" download="Paperly-'+x.year+'-1040-draft.pdf">'+icon('download',19)+'Download draft</a>'+
     '<a class="border" target="_blank" rel="noopener noreferrer">'+icon('print',19)+'Print draft</a></div>'+
     (skipped.length?'<p class="error">These fields were too long or used unsupported characters and were left blank — '+esc(skipped.join(', '))+'. Edit them in the PDF.</p>':'');
   for(const link of target.querySelectorAll('a'))link.href=formUrl;
 }catch{
   if(target.isConnected)target.innerHTML='<p class="error">The form could not be prepared. Keep this tab open to save your worksheet.</p><button type="button" class="border" data-action="retryPDF">Try again</button>';
 }
}
function editDetails(){
 const input=(key,label,max,wide=false,extra='')=>
   '<div class="field '+(wide?'full':'')+'"><label for="detail-'+key+'">'+label+'</label><div class="input"><input id="detail-'+key+'" name="'+key+'" maxlength="'+max+'" value="'+esc(x.details?.[key]||'')+'" '+extra+'></div></div>';
 const spouse=x.status==='joint'?input('spouseFirst','Spouse’s first name',36)+input('spouseLast','Spouse’s last name',36)+input('partnerJob','Spouse’s occupation',32,true):
   x.status==='separate'?input('partnerName','Spouse’s full name',50,true):'';
 modal('Form 1040 details','<p>All fields are optional. These details stay in this tab and your downloaded form. Leave out SSNs and bank information.</p>'+
   '<form id="extra" class="grid" autocomplete="off">'+input('street','Street address',70,true)+input('unit','Apartment',10)+input('city','City',40)+
   input('state','State code',2,false,'pattern="[A-Za-z]{2}" title="Enter a two-letter state code"')+
   input('zip','ZIP code',10,false,'pattern="[0-9]{5}(-[0-9]{4})?" title="Enter a ZIP or ZIP+4 code"')+
   input('occupation','Your occupation',32,true)+spouse+'</form>',
   '<button type="button" class="text" data-action="close">Cancel</button><button class="primary" form="extra" type="submit">Update 1040</button>');
 $('#extra').onsubmit=e=>{
   e.preventDefault();
   x.details=Object.fromEntries(new FormData(e.target));
   x.details.state=x.details.state.toUpperCase();
   dialog.close();render(false);
   $('[data-action="details"]').focus({preventScroll:true});
 };
}
const views={status:headingForStatus,name:names,sources,jobs:()=>forms('jobs'),banks:()=>forms('banks'),deductions,family:()=>x.year==='2026'?family26():family25(),payments,review,finish};
function render(focus=true){
 clearReturn();
 $('#added').hidden=true;
 $('#year').value=x.year;
 $('#yearNote').textContent=yearNotice(x.year);
 $('#yearNote').hidden=!planningYear(x.year);
 navigation();
 $('#fields').innerHTML=views[page]();
 $('#warning').textContent='';
 $('#back').innerHTML=page==='status'?icon('spark')+'Try sample data':'Back';
 $('#next').innerHTML=page==='finish'?icon('download')+'Save worksheet':page==='review'?(planningYear(x.year)?'Create worksheet':'Create tax papers'):editing&&isEditEnd()?'Return to review':'Continue';
 if(page==='finish'&&!planningYear(x.year))prepareReturn();
 update();
 if(focus){
  window.scrollTo(0,0);
  $('h1').focus({preventScroll:true});
 }
}
function errorFor(el,strict){
 if(el.type!=='text')return '';
 if(strict&&el.required&&!el.value.trim())return el.dataset.cash!==undefined?'Enter an amount, even if it’s zero.':'Enter a name or initial.';
 if(el.hasAttribute('data-cash')&&cents(el.value)===null)return 'Enter $0 to $999,999,999.99 with up to two decimal places.';
 return '';
}
function warnInput(el,strict){
 const message=errorFor(el,strict);
 $('#'+el.id+'-error').textContent=message;
 el.setAttribute('aria-invalid',!!message);
 return !message;
}
function warn(message){
 $('#warning').textContent=message;
 $('#warning').scrollIntoView({block:'nearest'});
}
function valid(){
 if(page==='deductions'||page==='family'){
  const problem=reliefProblem(page);
  if(problem){warn(problem);return false}
 }
 const errors=[...document.querySelectorAll('#fields input')].filter(el=>el.type==='text'&&!el.hasAttribute('data-extra')&&!el.closest('[hidden]')&&!warnInput(el,true));
 if(errors.length){errors[0].focus();return false}
 if(page==='status'&&!x.status){warn('Choose a filing status to continue.');return false}
 if(page==='sources'&&!chosen()){warn('Select your income sources or choose “Neither of these”.');return false}
 if(page==='payments'&&!x.paid){warn('Select Yes or No to continue.');return false}
 if(['jobs','banks'].includes(page)&&flat().invalid&&complete('jobs')&&complete('banks')&&
    cents(x.payments)!==null&&(x.method==='standard'||cents(x.itemized)!==null)){
  warn('Keep each combined total for wages, interest and withholding below $1 billion.');return false;
 }
 return true;
}
function isEditEnd(){
 return sectionFor[page]!==sectionFor[pages()[pages().indexOf(page)+1]];
}
function menu(show){
 $('.shell').classList.toggle('open',show);
 $('.shade').hidden=!show;
 $('.mobile').setAttribute('aria-expanded',show);
 $('.mobile').setAttribute('aria-label',show?'Close sections':'Open sections');
 if(show)$('#nav button[aria-current]').focus();
}
function go(p){
 menu(false);
 if(p==='review'||p==='finish'){
   const miss=missing();
   if(miss){
     page=miss;editing=false;render();
     warn(flat().invalid?'Check your amounts and combined totals before review.':(['family','deductions'].includes(miss)&&reliefProblem(miss))||'Complete this step before reviewing your paper.');
     return;
   }
   if(!reviewed)p='review';
 }
 page=p;render();
}
function changed(){
 $('#added').hidden=true;
 reviewed=false;$('#warning').textContent='';
}
$('#interview').oninput=e=>{
 const el=e.target;
 if(el.type!=='text')return;
 if(el.hasAttribute('data-extra')){changeRelief(el);return}
 const parts=el.name.split('.');
 if(parts.length===3)x[parts[0]][Number(parts[1])][parts[2]]=el.value;
 else x[el.name]=el.value;
 changed();warnInput(el,el.getAttribute('aria-invalid')==='true');
 update();
};
function clearSource(el){
 const type=el.value;
 const affected=type==='none'?['jobs','banks']:[type];
 const filled=affected.some(key=>x[key].some(r=>Object.values(r).some(v=>!!v.trim())));
 const apply=()=>{
   for(const key of affected)x[key]=[];
   x.noIncome=type==='none';
   changed();render(false);
 };
 if(filled){
   el.checked=type!=='none';
   confirmAction('Remove income entries?','This choice will clear the amounts for the income sources you deselect.','Remove',apply);
 }else apply();
}
$('#interview').onchange=e=>{
 const el=e.target;
 if(el.type==='text')return;
 if(el.hasAttribute('data-extra')){changeRelief(el);return}
 if(el.name==='source'){
  if(el.value==='none'&&!el.checked)x.noIncome=false;
  else if(el.value==='none'||!el.checked){clearSource(el);return}
  else {x.noIncome=false;x[el.value]=[entry(el.value)]}
  document.querySelectorAll('[name=source]').forEach(i=>i.checked=i.value==='none'?x.noIncome:!!x[i.value].length);
 }else{
  x[el.name]=el.value;
  if(el.name==='status'){
   x.annualEntries={};
   x.deductionConfirmed=false;
   x.familyConfirmed=false;x.relief.confirmed=false;x.relief.claimEic=false;
   if(x.status==='separate')for(const d of x.relief.deps){d.eic=false;d.care=false}
   if(x.details)for(const key of ['spouseFirst','spouseLast','partnerJob','partnerName'])delete x.details[key];
  }
  if(el.name==='method'){
   x.deductionConfirmed=false;
   $('#itemizedBox').hidden=x.method==='standard';
   if($('#standard26'))$('#standard26').hidden=x.method!=='standard';
  }
  if(el.name==='paid'){
   if(el.value==='no'){x.payments='';$('[name=payments]').value=''}
   $('#paymentBox').hidden=x.paid!=='yes';
  }
 }
 changed();update();
};
$('#year').onchange=e=>{
 const y=e.target.value;
 if(y===x.year)return;
 const apply=()=>{
   x.annualEntries=x.annualEntries||{};
   x.annualEntries[x.year]={relief:x.relief,method:x.method,itemized:x.itemized};
   Object.assign(x,x.annualEntries[y]||{relief:{deps:[]},method:'standard',itemized:''});
   x.year=y;x.deductionConfirmed=false;x.familyConfirmed=false;changed();editing=false;go(sectionFor[page]>=2?'deductions':page)};
 if(chosen()||x.paid||x.itemized||Object.keys(x.relief).length>1||x.relief.deps.length){
   e.target.value=x.year;
   confirmAction('Switch to '+y+'?','Check that all income and payments apply to '+y+'. '+(yearNotice(y)||'Deductions and credit entries are kept separate for each year.'),'Switch year',apply);
 }else apply();
};
$('#interview').onsubmit=e=>{
 e.preventDefault();
 if(!valid())return;
 if(page==='finish'){download();return}
 if(page==='review'){reviewed=true;go('finish');return}
 if(page==='deductions')x.deductionConfirmed=true;
 if(page==='family')x.familyConfirmed=true;
 if(editing&&isEditEnd()){editing=false;go('review');return}
 go(pages()[pages().indexOf(page)+1]);
};
function start(sample){
 const year=x.year;
 x=blank();x.year=year;
 if(sample)Object.assign(x,{sample:true,year,first:'Alex',last:'Morgan',status:'single',jobs:[{name:'Maple Studio',wages:'72000',withheld:'8500'}],
 banks:[{name:'Lake Bank',interest:'250',withheld:''}],paid:'no',deductionConfirmed:true,familyConfirmed:true});
 editing=false;reviewed=false;
 go(sample?'review':'status');
}
$('#back').onclick=()=>{
 if(page==='status'){
  const fresh=JSON.stringify({...x,year:'2025'})===JSON.stringify(blank());
  if(fresh)start(true);
  else confirmAction('Try sample data?','This replaces your entries with fictional names and amounts.','Use sample',()=>start(true));
 }else{
   editing=false;go(pages()[pages().indexOf(page)-1]);
 }
};
function modal(title,body,buttons='',paper=false){
 if(dialog.open)dialog.close();
 dialog.className=paper?'paper':'';
 $('#modal').innerHTML=`<div class="modalHead"><h2 id="modalTitle">${title}</h2><button type="button" class="iconButton" data-action="close" aria-label="Close">${icon('close',22)}</button></div>
 <div class="modalBody">${body}</div>${buttons?'<div class="modalFoot">'+buttons+'</div>':''}`;
 dialog.showModal();dialog.scrollTop=0;
}
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
dialog.onclose=()=>{if(!dialog.open)$('#modal').replaceChildren()};
function confirmAction(title,body,label,fn){
 modal(title,'<p>'+body+'</p>','<button type="button" class="text" data-action="close">Cancel</button><button class="primary" id="confirm">'+label+'</button>');
 $('#confirm').onclick=()=>{dialog.close();fn()};
}
function makePage(draft){
 const canvas=document.createElement('canvas');
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Personal income tax worksheet. The details are also available in Review.');
 drawPaper(canvas,flat(),draft);
 return canvas;
}
function download(){
 const draft=!reviewed||!!missing();
 if(flat().invalid||!x.status)return;
 const url=URL.createObjectURL(makePdf($('canvas')||makePage(draft)));
 const a=document.createElement('a');a.href=url;
 a.download='Paperly-'+x.year+(draft?'-draft':'')+'.pdf';
 document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function preview(){
 if(!x.status){modal('Preview paper','<p>Select a filing status in My info to start a preview.</p>','<button class="primary" data-go="status">My info</button>');return}
 if(flat().invalid)return;
 const draft=!reviewed||!!missing();
 modal(draft?'Draft preview':'Your tax paper','','<button class="border" data-action="print">'+icon('print')+'Print</button><button class="primary" data-action="download">'+icon('download')+'Download PDF</button>',true);
 $('.modalBody').append(makePage(draft));
}
function showSummary(){
 const body=(planningYear(x.year)?'<p>'+yearNotice(x.year)+'</p>':'')+summary()+'<p>Updates as you type. Blank amounts count as zero. Check eligibility and review selected credits. State taxes are excluded.</p>';
 modal('Federal estimate · '+x.year,body,'<button class="primary" data-go="'+(x.status?'review':'status')+'">'+(x.status?'Review details':'My info')+'</button>');
}
function removeRecord(index){
 const type=page;
 const remove=()=>{
  x[type].splice(index,1);changed();
  if(!x[type].length)go('sources');else render(false);
 };
 if(Object.values(x[type][index]).some(s=>s.trim()))confirmAction('Remove this entry?','Its income and withholding will be removed from your estimate.','Remove',remove);
 else remove();
}
document.addEventListener('click',event=>{
 const b=event.target.closest('button');
 if(!b)return;
 const a=b.dataset.action;
 if(b.dataset.go||b.dataset.edit){
   if(dialog.open)dialog.close();
   editing=!!b.dataset.edit;go(b.dataset.go||b.dataset.edit);return;
 }
 if(b.dataset.remove!==undefined){removeRecord(Number(b.dataset.remove));return}
 if(b.dataset.deletePerson!==undefined){
   confirmAction('Remove dependent?','This removes their entries and recalculates your credits.','Remove',()=>{
     x.relief.deps.splice(Number(b.dataset.deletePerson),1);x.relief.confirmed=false;x.relief.claimEic=false;
     x.familyConfirmed=false;changed();render(false)
   });return;
 }
 if(a==='menu'){menu(!$('.shell').classList.contains('open'));return}
 if(!a)return;
 if($('.shell').classList.contains('open'))menu(false);
 switch(a){
  case 'filePaper':PaperFiling.open();break;
  case 'person':
   if(x.relief.deps.length<4){
    x.relief.deps.push({credit:'none'});x.relief.confirmed=false;x.familyConfirmed=false;changed();render(false);
    document.getElementById('r-'+(x.relief.deps.length-1)+'.first').focus();
   }
   break;
  case 'details':editDetails();break;
  case 'retryPDF':render(false);break;
  case 'upload':$('#w2file').click();break;
  case 'add':
   x[page].push(entry(page));changed();render(false);
   $('#'+page+'-'+(x[page].length-1)+'-name').focus();break;
  case 'help':{
   const info=helpContent(page,x.year);
   const rates=rateYear(x.year);
   info.html+='<p class="smallNote"><strong>'+x.year+'</strong> · <a href="https://www.irs.gov/'+annual[rates].source+'" target="_blank" rel="noopener noreferrer">'+rates+' IRS rates</a> · '+(planningYear(x.year)?'Planning worksheet only':x.year+' Form 1040')+'</p>';
   modal(info.title,info.html,'<button class="primary" data-action="close">Got it</button>');break;
  }
  case 'summary':showSummary();break;
  case 'reset':confirmAction('Start over?','This clears all your entries from this tab. Any PDFs you downloaded stay on your device.','Start over',()=>start(false));break;
  case 'preview':preview();break;
  case 'print':window.print();break;
  case 'download':download();break;
  case 'close':dialog.close();break;
 }
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('.shell').classList.contains('open')){menu(false);$('.mobile').focus()}});
window.matchMedia('(max-width: 800px)').addEventListener('change',()=>menu(false));
render(false);
