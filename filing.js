'use strict';
// Only the final dialog handles identifiers. Never copy these into x, URL
// parameters, storage, logs, draft previews, or the reusable worksheet.
const PaperFiling=(()=>{
 const irs='https://www.irs.gov/';
 const instructions=irs+'instructions/i1040gi';
 const where=irs+'filing/where-to-file-addresses-for-taxpayers-and-tax-professionals-filing-form-1040';
 const states='AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
 const normalize=s=>(s||'').replace(/[- ]/g,'');
 const validSSN=s=>/^(?!000|666|9)\d{3}(?!00)\d{2}(?!0000)\d{4}$/.test(s);
 function routing(s){
   return /^(?:0[1-9]|1[0-2]|2[1-9]|3[0-2])\d{7}$/.test(s)&&
    [...s].reduce((sum,n,i)=>sum+Number(n)*[3,7,1][i%3],0)%10===0;
 }
 function blocker(data){
   if(data.sample)return 'Sample data is for practice. Choose Start over and enter your own records to prepare a paper return.';
   if(String(data.year)!=='2025'||!data.relief)return 'The paper filing interview covers tax year 2025 only.';
   if(!data.first?.trim()||!data.last?.trim()||!data.status)return 'Complete My info first.';
   const c=calculate(worksheet(data)),r=data.relief;
   if(c.invalid)return 'Review the amounts in the interview.';
   if(data.method==='itemized'&&r.manual)return 'Enter your individual Schedule A expenses in Deductions so the schedule can be included.';
   if(r.claimable&&c.interest>270000)return 'Check Form 8615 for dependent investment income. Paperly does not calculate that tax.';
   if(r.claimEic&&!c.eic)return 'Review your EIC selection in Family & credits. The table calculation produced no credit.';
   if(c.interest>150000&&(!data.banks.length||data.banks.some(b=>!b.name.trim())))return 'Enter the payer name for each interest account.';
   return '';
 }
 function validate(data,d,through=3){
   const fail=(key,message)=>({key,message});
   const stop=blocker(data);
   if(stop)return fail('',stop);
   const j=data.status==='joint',sep=data.status==='separate',r=data.relief,c=calculate(worksheet(data));
   if(!d.scope)return fail('scope','Check that the 2025 interview covers your return.');
   if(!d.verified)return fail('verified','Review your names, income, tax and selected credits first.');
   if(!d.digital)return fail('digital','Answer the digital asset question.');
   if(d.digital!=='no')return fail('digital','Paperly does not handle digital asset transactions. Review the IRS instructions before filing.');
   if(!['yes','no'].includes(d.home))return fail('home','Answer the main home question.');
   if(d.home==='no'&&c.eic)return fail('home','Review your EIC claim and residence in Family & credits before continuing.');
   if((c.interest>150000||r.bankForm)&&data.banks.length&&!d.domestic)return fail('domestic','Review Schedule B. Foreign accounts or trusts need a separate review.');
   if(sep&&d.spouseItemizes&&data.method==='standard')return fail('spouseItemizes','Return to Deductions and itemize if your spouse itemizes.');
   if(!d.designee)return fail('designee','Confirm the third-party designee choice. To designate someone, complete that section separately on the IRS form.');
   if(through===1)return null;
   for(const key of ['street','city','state','zip','occupation',...(j?['spouseFirst','spouseLast','partnerJob']:sep?['partnerName']:[])]){
     if(!d[key]?.trim())return fail(key,'Complete this field for your paper return.');
   }
   if(!states.includes(d.state))return fail('state','Enter the two-letter abbreviation for a U.S. state or DC.');
   if(!/^\d{5}(-\d{4})?$/.test(d.zip)||d.zip.startsWith('00000'))return fail('zip','Check the five-digit ZIP code or ZIP+4.');
   if(d.phone&&!/^\d{10}$/.test(d.phone.replace(/[ ().-]/g,'')))return fail('phone','Enter a 10-digit U.S. phone number or leave it blank.');
   if(d.email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email))return fail('email','Check the email address or leave it blank.');
   const ids=new Set();
   for(const k of ['ssn',...(j||sep?['spouseId']:[]),...r.deps.map((_,i)=>'child'+i),...(c.care?['providerId']:[])]){
     const ein=k==='providerId'&&d.kind==='ein';
     if(ein?!/^(?!00)\d{9}$/.test(d[k]):!validSSN(d[k]||''))return fail(k,ein?'Enter the provider’s nine-digit EIN.':'Check this SSN. It must contain nine digits in valid groups.');
     if(d[k]!==d[k+'Again'])return fail(k+'Again','These numbers do not match. Re-enter the number from the original document.');
     if(!ein&&ids.has(d[k]))return fail(k,'This SSN is already used for another person.');
     if(!ein)ids.add(d[k]);
   }
   for(const key of j?['pin','spousePin']:['pin']){
     if(d[key]&&!/^\d{6}$/.test(d[key]))return fail(key,'Enter all six digits of the current IRS IP PIN.');
   }
   if(through===2)return null;
   if(c.balance>0){
     if(!['yes','no'].includes(d.deposit))return fail('deposit','Choose how to handle direct deposit.');
     if(d.deposit==='yes'){
       if(!routing(d.routing||''))return fail('routing','Check the nine-digit routing number with your bank.');
       if(d.routing!==d.routingAgain)return fail('routingAgain','The routing numbers do not match.');
       if(!/^(?=.*[a-z0-9])[a-z0-9-]{1,17}$/i.test(d.account||''))return fail('account','Use 1–17 letters, digits or hyphens, without spaces.');
       if(d.account!==d.accountAgain)return fail('accountAgain','The account numbers do not match.');
       if(!['checking','savings'].includes(d.accountType))return fail('accountType','Choose checking or savings.');
     }
   }else if(d.deposit==='yes')return fail('','No refund is available for direct deposit.');
   if(!d.finalCheck)return fail('finalCheck','Confirm your final checks before creating the printable copy.');
   return null;
 }
 function panel(data){
   const issue=blocker(data);
   return '<section class="fileCard"><div class="returnHead">'+tile('print')+'<div><h2>File by mail</h2><span>2025 federal return</span></div></div>'+
     (issue?'<p>'+esc(issue)+'</p>':'<p>Add SSNs, mailing details and any IRS IP PINs to a separate copy of your 1040 and schedules. Print, check and sign by hand.</p>'+
     '<button type="button" class="primary" data-action="filePaper">Prepare paper return</button>'+
     '<p class="smallNote">Use a private device. The downloaded PDF contains your full IDs. Paperly does not send a return to the IRS.</p>')+'</section>';
 }
 function open(){
   if(page!=='finish'||!reviewed||missing()||blocker(x))return;
   const r=x.relief,c=totals(),j=x.status==='joint',sep=x.status==='separate',details=x.details||{};
   const field=(key,label,max=45,secret=false,letters=false)=>{
     const mode=secret&&!letters?' inputmode="numeric"':'';
     return '<div class="field"><label for="pf-'+key+'">'+esc(label)+'</label><div class="input"><input id="pf-'+key+'" data-pf="'+key+
     '" type="'+(secret?'password':'text')+'" autocomplete="'+(secret?'new-password':'off')+'" spellcheck="false" autocorrect="off" data-1p-ignore data-lpignore="true" maxlength="'+max+'"'+mode+
     (secret?'':' value="'+esc(details[key]||'')+'"')+'></div></div>';
   };
   const box=(key,label,checked=false)=>'<label class="switch25"><input id="pf-'+key+'" data-pf="'+key+'" type="checkbox" '+(checked?'checked':'')+'><span>'+label+'</span></label>';
   const choose=(key,label,options,initial='')=>'<div class="field"><label for="pf-'+key+'">'+label+'</label><select id="pf-'+key+'" data-pf="'+key+'"><option value="">Choose an answer</option>'+
    options.map(([value,text])=>'<option value="'+value+'" '+(initial===value?'selected':'')+'>'+text+'</option>').join('')+'</select></div>';
   const pair=(key,title,max=11,letters=false)=>grid25(field(key,title,max,true,letters),field(key+'Again','Confirm '+title,max,true,letters));
   const yesNo=[['yes','Yes'],['no','No']];
   const intro='<section data-part="1"><h3>Check your return</h3><p>'+esc(x.first+' '+x.last)+' · '+esc(statuses[x.status])+' · '+r.deps.length+' dependents</p>'+
     '<div class="summary"><dl>'+row('Adjusted gross income',money(c.agi))+row('Tax after credits',money(c.tax))+row(outcome(c.balance),money(Math.abs(c.balance)))+'</dl></div>'+
     '<p>For an original 2025 U.S. resident return with ordinary W-2 wages and taxable bank interest. Check your actual forms and the <a target="_blank" rel="noopener noreferrer" href="'+instructions+'">IRS instructions</a>.</p>'+
     box('scope','All my income, deductions and credits are covered. I need no other forms or taxes, including tax on investments, extra Medicare tax, Marketplace insurance reconciliation, AMT or a penalty calculation.')+
     box('verified','I checked my legal name, filing status, dependents, W-2 and bank entries, eligibility, tax and payments against my records.')+
     choose('home','Was your main home (and your spouse’s if joint) in the U.S. for more than half of 2025?',yesNo,r.home?'yes':'')+
     choose('digital','In 2025, did you receive a digital asset as a reward or payment, or sell, exchange or otherwise dispose of one or a financial interest in one?',yesNo,r.noDigital?'no':'')+
     ((c.interest>150000||r.bankForm)&&x.banks.length?box('domestic','I can answer No to both Schedule B questions on foreign accounts and foreign trusts.',r.domestic):'')+
     (sep?box('spouseItemizes','My spouse itemizes deductions on a separate return.'):'')+
     (sep||x.status==='head'?box('apart','I meet the lived-apart or legal-separation test below Dependents on Form 1040.'): '')+
     (x.status==='head'||x.status==='survivor'?field('qualifier','Qualifying child’s name only if not your dependent (optional)',50):'')+
     (!c.eic?box('noEic','Check line 27c because I decline EIC or the IRS instructions tell me to check it.'):'')+
     box('campaign','Direct $3 to the Presidential Election Campaign Fund (optional).')+
     (j?box('spouseCampaign','My spouse also chooses the $3 campaign contribution.'):'')+
     box('designee','I am preparing my own return and choose No for third-party designee.')+'</section>';
   const person='<section data-part="2" hidden><h3>Address and identification</h3>'+
     '<p>Enter SSNs only here on a private device. Numbers are masked, kept out of the draft and cleared when this window closes. Don’t save them in a password manager.</p>'+
     field('street','Street address',70)+grid25(field('unit','Apartment (optional)',10),field('city','City',40),field('state','State code',2),field('zip','ZIP code',10))+
     '<h4>'+esc(x.first+' '+x.last)+'</h4>'+pair('ssn','Your SSN')+
     grid25(field('occupation','Occupation',32),field('pin','IP PIN if issued',6,true),field('phone','Phone (optional)',16),field('email','Email (optional)',48))+
     '<p>Use the six-digit IRS Identity Protection PIN valid this calendar year if issued. Leave it blank otherwise.</p>'+
     (j||sep?'<h4>Spouse</h4>'+(j?grid25(field('spouseFirst','First name and middle initial',36),field('spouseLast','Last name',36),field('partnerJob','Occupation',32),field('spousePin','Spouse’s IP PIN if issued',6,true)):field('partnerName','Spouse’s full name',50))+pair('spouseId','Spouse’s SSN'):'')+
     r.deps.map((d,i)=>'<h4>'+esc(d.first+' '+d.last)+'</h4>'+pair('child'+i,'Dependent SSN')).join('')+
     (c.care?'<h4>Care provider · '+esc(r.provider)+'</h4>'+choose('kind','Provider ID type',[['ein','EIN'],['ssn','SSN']],'ein')+pair('providerId','Provider ID'):'')+
     '</section>';
   const last='<section data-part="3" hidden><h3>'+outcome(c.balance)+' · '+money(Math.abs(c.balance))+'</h3>'+
     (c.balance>0?choose('deposit','Deposit the full refund into one U.S. account in your name?',[
       ['yes','Yes, enter bank details'],['no','Leave direct deposit blank']])+
       '<div id="pf-bank" hidden>'+choose('accountType','Account type',[['checking','Checking'],['savings','Savings']])+
       pair('routing','Routing number',9)+pair('account','Account number',17,true)+'</div>'+
       '<p>Verify the numbers with your bank. Leaving deposit details blank may delay your refund.</p>':
       '<p>Printing a return does not make a payment. Review any balance and the IRS payment instructions.</p>')+
     '<h4>Before you download</h4><p>The PDF is unencrypted. Keep it in a private folder. Paperly cannot verify identities or confirm that the IRS will accept a return.</p>'+
     box('finalCheck','I verified all entries, including any required IP PINs. I will check each page before signing and mailing.')+'</section>';
   modal('2025 paper return','<div id="paperWizard"><p id="pf-step"></p>'+intro+person+last+'<p role="alert" id="pf-error"></p></div>',
      '<button type="button" class="text" id="pf-back">Cancel</button><button type="button" id="pf-next" class="primary">Continue</button>');
   dialog.classList.add('filing');
   const root=$('#paperWizard'),back=$('#pf-back'),next=$('#pf-next'),error=$('#pf-error');
   let step=1,active=true,url='';
   const get=k=>root.querySelector('#pf-'+k);
   function wipe(){
     root.querySelectorAll('input').forEach(el=>el.value='');
     root.replaceChildren();
   }
   function clear(){
     active=false;wipe();
     if(url)URL.revokeObjectURL(url);
     window.removeEventListener('pagehide',leave);
   }
   function leave(){clear();if(dialog.open)dialog.close()}
   window.addEventListener('pagehide',leave);
   dialog.addEventListener('close',clear,{once:true});
   function show(n){
     step=n;
     root.querySelectorAll('[data-part]').forEach(s=>s.hidden=Number(s.dataset.part)!==n);
     get('step').textContent='Step '+n+' of 3';
     back.textContent=n===1?'Cancel':'Back';
     next.textContent=n===3?'Create PDF':'Continue';
     error.textContent='';dialog.scrollTop=0;
     const title=root.querySelector('section:not([hidden]) h3');
     title.tabIndex=-1;title.focus({preventScroll:true});
   }
   if(get('deposit'))get('deposit').onchange=()=>{
     const bank=get('bank');
     bank.hidden=get('deposit').value!=='yes';
     if(bank.hidden)bank.querySelectorAll('input,select').forEach(el=>el.value='');
   };
   root.oninput=e=>{e.target.removeAttribute('aria-invalid');error.textContent='';if(e.target!==get('finalCheck'))get('finalCheck').checked=false};
   back.onclick=()=>step===1?dialog.close():show(step-1);
   next.onclick=async()=>{
     if(!active||next.disabled)return;
     const d={};
     for(const el of root.querySelectorAll('[data-pf]')){
       const k=el.dataset.pf;
       d[k]=el.type==='checkbox'?el.checked:el.value.trim();
       if(/^(ssn|child\d|spouseId|providerId)(Again)?$/.test(k))d[k]=normalize(d[k]);
     }
     d.state=d.state.toUpperCase();
     const problem=validate(x,d,step);
     if(problem){
       error.textContent=problem.message;
       const el=problem.key&&get(problem.key);
       if(el){el.setAttribute('aria-invalid','true');el.focus()}
       error.scrollIntoView({block:'center'});return;
     }
     if(step<3){show(step+1);return}
     next.disabled=back.disabled=true;next.textContent='Preparing…';
     try{
       const {bytes,forms,pages}=await FederalReturn.create(x,d,true);
       if(!active||!dialog.open||!root.isConnected)return;
       url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
       wipe();
       root.innerHTML='<h3>Print and sign your return</h3><p>2025 Form 1040 · '+pages+' pages'+(forms.length?' · '+esc(forms.join(', ')):'')+'</p>'+
        '<div class="returnLinks"><a class="primary" download="2025-Form-1040.pdf">Download return</a><a class="border" target="_blank" rel="noopener noreferrer">Open to print</a></div>'+
        '<p>Save this private PDF before closing. Closing removes access here. Saved files and open PDF tabs remain on your device.</p>'+
        '<ol><li>Compare every entry with your records. Print all pages on U.S. Letter paper at actual size and check for clipping.</li>'+
        '<li>Sign and date page 2 by hand.'+(j?' Both spouses must sign.':'')+'</li>'+
        '<li>Attach applicable W-2 copies and any required supporting documents. Keep the schedules in order and retain a copy.</li>'+
        '<li>Check the <a href="'+instructions+'" target="_blank" rel="noopener noreferrer">IRS instructions</a> and <a href="'+where+'" target="_blank" rel="noopener noreferrer">mailing address for your state and payment choice</a>. Nothing has been sent.</li></ol>';
       root.querySelectorAll('.returnLinks a').forEach(a=>a.href=url);
       next.hidden=true;back.disabled=false;back.textContent='Close and clear';back.onclick=()=>dialog.close();
       dialog.scrollTop=0;root.querySelector('a').focus({preventScroll:true});
     }catch(err){
       if(!active||!root.isConnected)return;
       next.disabled=back.disabled=false;next.textContent='Try again';
       error.textContent='No filing copy created. Check for long entries or unsupported characters in '+(err.skipped?.join(', ')||'names and addresses')+'. Shorten them where appropriate and try again.';
     }finally{for(const k of Object.keys(d))delete d[k]}
   };
   show(1);
 }
 return {panel,open,validate,blocker};
})();
