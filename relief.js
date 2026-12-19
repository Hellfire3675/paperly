'use strict';
const expanded=()=>['2025','2026'].includes(x.year);
const reliefText=(key,label,max=50,placeholder='')=>{
 const [i,k]=key.split('.');
 const v=k?x.relief.deps[i][k]:x.relief[key];
 return '<div class="field"><label for="r-'+key+'">'+label+'</label><div class="input"><input id="r-'+key+'" data-extra="'+key+'" maxlength="'+max+'" value="'+esc(v||'')+'" placeholder="'+placeholder+'"></div></div>';
};
function cash25(k,label){
 const [i,key]=k.split('.');
 const v=key?x.relief.deps[i][key]:x.relief[k];
 return '<div class="field"><label for="r-'+k+'">'+label+'</label><div class="input"><span>$</span><input data-money data-extra="'+k+'" id="r-'+k+'" inputmode="decimal" maxlength="24" value="'+esc(v||'')+'" placeholder="0.00"></div></div>';
}
function tick25(k,label){
 const [i,key]=k.split('.');
 return '<label class="switch25"><input id="r-'+k+'" type="checkbox" data-extra="'+k+'" '+((key?x.relief.deps[i][key]:x.relief[k])?'checked':'')+'><span>'+label+'</span></label>';
}
const group25=(id,title,content,open=false)=>'<details class="group25" id="'+id+'" '+(open?'open':'')+'><summary>'+title+'</summary><div>'+content+'</div></details>';
const grid25=(...items)=>'<div class="grid">'+items.join('')+'</div>';
const note25=s=>'<p class="explain25">'+s+'</p>';
const guidance25=(url,title)=>'<a target="_blank" rel="noopener noreferrer" href="https://www.irs.gov/'+url+'">'+title+'</a>';
function deductions25(){
 const r=x.relief,j=x.status==='joint',sep=x.status==='separate';
 return question('Which deductions apply to you?','Enter only eligible 2025 amounts. Open a section to add details. Leave unused fields blank.','How do I choose?')+
 tick25('claimable','Someone else can claim me as a dependent')+
 group25('adjust','Adjustments to income · Schedule 1',
 note25('Enter qualified educator expenses separately for each teacher. For a traditional IRA, use the deductible amount from the IRS worksheet, not your total deposits.')+
 grid25(cash25('teacher','Educator expenses'),j?cash25('teacher2','Spouse’s educator expenses'):'',
 cash25('penalty','Early savings withdrawal penalty'),cash25('ira','Deductible IRA amount'),!sep&&!r.claimable?cash25('student','Student loan interest paid'):'')+
 note25('Student loan interest is limited by income. Skip it if someone can claim you as a dependent. '+guidance25('pub/irs-pdf/i1040gi.pdf','See the 2025 worksheets.')))+
 group25('special','Age, blindness and Schedule 1-A',
 tick25('senior','I was born before January 2, 1961')+tick25('blind','I qualify as blind')+
 (j?tick25('senior2','My spouse was born before January 2, 1961')+tick25('blind2','My spouse qualifies as blind'):'')+
 (!sep?tick25('seniorEligible','Each senior selected above meets the SSN rules for the enhanced senior deduction')+
 note25('Enter only qualifying amounts already in your W-2 wages. Use the eligible overtime premium, not all overtime pay. For multiple employers, use the combined eligible tips from line 4c.')+
 grid25(cash25('tips','Qualified employee tips'),cash25('ot','Qualified overtime premium')):'')+
 note25('For one eligible personal vehicle, enter qualifying interest and its VIN. Check the '+guidance25('pub/irs-prior/f1040s1a--2025.pdf','Schedule 1-A requirements')+' before claiming these deductions.')+
 grid25(cash25('vehicle','Vehicle loan interest'),reliefText('vin','Vehicle identification number',17)))+
 '<h2 class="sub25">Standard or itemized?</h2><div class="choices">'+
 option('method','standard','Standard deduction','Includes age and blindness increases selected above.',tile('file'))+
 option('method','itemized','Itemize on Schedule A','Enter your expenses to compare both options.',tile('receipt'))+'</div>'+
 '<div id="itemizedBox" class="follow" '+(x.method==='standard'?'hidden':'')+'>'+
 tick25('manual','I already calculated my Schedule A total')+
 (r.manual?field('itemized','Eligible itemized total',x.itemized)+note25('Keep your own Schedule A. Paperly won’t generate one from a total alone.'):
 note25('Enter unreimbursed eligible medical expenses before the income threshold. Use deductible home mortgage interest from Form 1098 and cash gifts after applicable limits. Enter either income or general sales tax.')+
 grid25(cash25('medical','Medical and dental expenses'),cash25('stateTax','State and local income or sales tax'),cash25('property','Real estate taxes'),cash25('personalTax','Personal property taxes'),cash25('mortgage','Deductible mortgage interest'),cash25('gifts','Eligible cash gifts'))+
 tick25('sales','I used sales tax instead of income tax')+note25(guidance25('instructions/i1040sca','Check Schedule A limits')))+'</div>'+
 '<div class="summary" id="dedResult"></div>'+note25('Check eligibility if someone can claim you, you are a dual-status alien or your spouse files separately and itemizes.');
}
function person25(d,i){
 const key=i+'.';
 return '<section class="record"><div class="line"><h2>Dependent '+(i+1)+'</h2><button type="button" class="text" data-delete-person="'+i+'">Remove</button></div>'+
 grid25(reliefText(key+'first','First name',24),reliefText(key+'last','Last name',24),reliefText(key+'relation','Relationship',20,'Daughter'),reliefText(key+'born','Year of birth',4,'2017'),
 reliefText(key+'months','Months with you in the U.S.',2,'0 to 12'),
 '<div class="field"><label for="r-'+key+'credit">Dependent credit</label><select id="r-'+key+'credit" data-extra="'+key+'credit">'+
 [['none','No credit'],['child','Child tax credit'],['other','Other dependent credit']].map(([v,l])=>'<option value="'+v+'" '+(d.credit===v?'selected':'')+'>'+l+'</option>').join('')+'</select></div>')+
 tick25(key+'student','Full-time student')+tick25(key+'disabled','Permanently and totally disabled')+
 (x.year==='2026'?tick25(key+'abroad','Lived with me more than half the year but not more than half in the U.S.'):tick25(key+'eic','Qualifying child for earned income credit')+
 (x.status==='separate'?'':tick25(key+'care','Qualifying person for work-related care expenses')+
 (d.care?cash25(key+'careCost','Eligible care expenses for this person'):'')))+'</section>';
}
function family25(){
 const r=x.relief,c=totals(),j=x.status==='joint',sep=x.status==='separate';
 const care=r.deps.some(d=>d.care);
 return question('Who can you claim?','Add up to four qualifying dependents. You can continue without adding anyone.','Check eligibility')+
 note25('Check the '+guidance25('pub/irs-pdf/i1040s8.pdf','2025 dependent rules')+' first. Child tax credit requires a qualifying child under 17 with a valid SSN. Confirm relationship, support, residency, citizenship and identification rules for each credit you choose. Follow IRS month-counting rules for newborns and partial months. Leave all ID numbers out.')+
 r.deps.map(person25).join('')+
 (r.deps.length<4?'<button type="button" class="text add" data-action="person">'+icon('plus',18)+'Add a dependent</button>':'')+
 (r.deps.length?tick25('confirmed','I checked dependency and credit eligibility, including the required taxpayer and dependent IDs.'):'')+
 (c.alternative?cash25('payroll','Combined W-2 boxes 4 and 6 for Schedule 8812, line 21'):'')+
 (care&&!sep?group25('care','Child and dependent care · Form 2441',
 note25('One non-household provider, up to two qualifying people, no employer benefits or prior-year expenses. Include only eligible expenses paid for care while working or looking for work.')+
 grid25(reliefText('provider','Provider name'),reliefText('providerAddress','Provider address',70),j?cash25('spouseWages','Spouse’s wages included in W-2s'):'')+
 tick25('careOK','I meet these limits and checked Form 2441 eligibility. No dependent care benefits appear in W-2 box 10.'),true):'')+
 (!sep?group25('earned','Earned income credit',
 note25('Check the '+guidance25('credits-deductions/individuals/earned-income-tax-credit/use-the-eitc-assistant','IRS EITC Assistant')+' first. Mark qualifying children above separately. Without qualifying children, you or a joint spouse must be age 25 through 64. Only regular W-2 earned income is supported.')+
 tick25('claimEic','I verified that I qualify for EIC using Worksheet A, including age, SSNs, residency and child rules.')+
 '<div id="eicResult" class="explain25"></div>',true):note25('Separated spouses may qualify for EIC or care credits under special rules outside this interview.'))+
 group25('returnInfo','Other Form 1040 questions',
 tick25('home','My main home (and my spouse’s if filing jointly) was in the U.S. for over half of 2025.')+
 tick25('noDigital','I can answer No to the 2025 Form 1040 digital asset question.')+
 (x.banks.length?tick25('bankForm','Include Schedule B even if interest is $1,500 or less')+tick25('domestic','I had no foreign financial accounts or foreign trust involvement (Schedule B, lines 7a and 8).'):'')+
 note25('Unchecked answers stay blank. Foreign accounts, digital transactions and other sources of income may require more forms.'),true)+
 '<div class="summary" id="familyResult"></div>';
}
function reliefSummary(c){
 if(!expanded()||c.invalid)return;
 if($('#dedResult'))$('#dedResult').innerHTML='<dl>'+row('Income adjustments',money(c.adjustments))+row('Standard deduction',money(c.standard))+
  (x.method==='itemized'?row('Itemized deductions',money(c.itemized)):'')+row('Additional deductions',money(c.additional))+'</dl>'+
  (x.method==='itemized'?note25(c.itemized===c.standard?'The two options match.':'The '+(c.itemized>c.standard?'itemized':'standard')+' deduction is '+money(Math.abs(c.itemized-c.standard))+' larger. Check which you can use.'):'');
 if($('#familyResult'))$('#familyResult').innerHTML='<dl>'+creditRows(c)+'</dl>';
 if($('#eicResult'))$('#eicResult').textContent=x.relief.claimEic?(c.eligibleIncome?'Qualifying children selected for EIC — '+c.eicPeople.length+'.':'No EIC calculated at this income level.'):'';
}
function creditRows(c){
 if(x.year==='2026')return row('Child and dependent credits',money(c.childCredit))+row('Schedule 3 credits',money(c.otherCredit))+row('Refundable credits after Schedule 3-A',money(c.refundable))+row('Additional taxes',money(c.tax17+c.tax23));
 return row('Child and other dependent credits',money(c.childCredit))+row('Additional child tax credit',money(c.actc))+row('Earned income credit',money(c.eic))+row('Child and dependent care credit',money(c.care));
}
function reliefProblem(p){
 if(x.year==='2026')return issue26(x,totals(),p);
 if(!expanded())return '';
 const r=x.relief,c=totals(),sep=x.status==='separate';
 if(c.invalid)return 'Check the amounts in your income and deduction entries.';
 if(p==='deductions'){
  const keys=['teacher','penalty','ira','vehicle',...(x.status==='joint'?['teacher2']:[]),...(!sep?['student','ot','tips']:[]),...(x.method==='itemized'&&!r.manual?['medical','stateTax','property','personalTax','mortgage','gifts']:[])];
  if(keys.some(k=>cents(r[k]||'')===null))return 'Check your deduction amounts. Enter nonnegative dollars and up to two decimal places.';
  if(c.tips+c.ot>c.wages)return 'Qualified tips and overtime cannot exceed W-2 wages.';
  if(c.agi<0||c.ira>c.wages)return 'These adjustments exceed the supported income. Check IRA eligibility and your amounts.';
  if(c.vehicle&&!/^[A-HJ-NPR-Z0-9]{17}$/i.test(r.vin||''))return 'Enter the 17-character VIN for your eligible vehicle.';
  if(x.method==='itemized'&&!r.manual&&!c.detailed)return 'Enter eligible expenses or choose the standard deduction if available.';
  if(x.method==='itemized'&&!r.manual&&c.gifts>c.agi)return 'Enter only gifts deductible for 2025 after IRS limits.';
 }
 if(p!=='family')return '';
 if(r.claimable&&(r.deps.length||r.claimEic))return 'You marked yourself as a dependent. Paperly cannot combine that with dependents or EIC. Check Deductions and your credit selections.';
 for(const [i,d] of r.deps.entries()){
   const name='Dependent '+(i+1);
   if(!d.first?.trim()||!d.last?.trim()||!d.relation?.trim()||!/^\d{4}$/.test(d.born)||+d.born<1900||+d.born>2025||!/^\d{1,2}$/.test(d.months)||+d.months>12)return name+' needs a name, relationship, valid birth year and 0 to 12 months.';
   const age=2025-Number(d.born);
   if(d.credit==='child'&&age>=17)return name+' is too old for the child tax credit. Check the other dependent credit.';
   if(d.eic&&!sep&&(+d.months<7||age>=19&&!d.disabled&&!(age<24&&d.student)))return name+' does not meet the regular EIC age or U.S. residence rules. Count months under the IRS special rules where applicable.';
   if(d.care&&!sep&&age>13&&!d.disabled)return 'Check care eligibility for '+name+'. Paperly supports care before age 13 or care for someone unable to care for themselves due to disability.';
   if(d.care&&!sep&&(!validAmount(d.careCost)||!cents(d.careCost)||+d.months<7))return 'Check qualifying care expenses and residency for '+name+'.';
 }
 if(r.deps.length&&!r.confirmed)return 'Confirm dependency and credit eligibility before continuing.';
 if(!sep&&c.eicPeople.length&&!r.claimEic)return 'Check EIC eligibility below or clear the EIC selection on the dependent.';
 if(!sep&&r.claimEic&&!r.home)return 'Check U.S. residence under Other Form 1040 questions before claiming EIC.';
 if(c.alternative&&!validAmount(r.payroll))return 'Enter W-2 boxes 4 and 6 combined for the additional child credit comparison.';
 if(!sep&&c.carePeople.length&&(c.carePeople.length>2||!r.careOK||!r.provider?.trim()||!r.providerAddress?.trim()||
   (x.status==='joint'&&(!validAmount(r.spouseWages)||c.wages2>c.wages))))return 'Check the Form 2441 entries, including provider details, eligibility and joint wages. This interview supports up to two care recipients.';
 if((c.interest>150000||r.bankForm)&&x.banks.length&&(x.banks.length>14||x.banks.some(b=>!b.name.trim())))return 'Schedule B needs payer names for up to 14 banks. Use Income to review them.';
 return '';
}
function changeRelief(el){
 const [i,key]=el.dataset.extra.split('.'),r=x.relief;
 const target=key?r.deps[Number(i)]:r;
 target[key||i]=el.type==='checkbox'?el.checked:el.value;
 if(key)r.confirmed=false;
 if(i==='manual'&&!el.checked)x.itemized='';
 if(page==='family')x.familyConfirmed=false;else x.deductionConfirmed=false;
 changed();
 if(el.type==='checkbox'||el.tagName==='SELECT'){
  const open=[...document.querySelectorAll('.group25[open]')].map(t=>t.id);
  render(false);
  open.forEach(id=>{const group=document.getElementById(id);if(group)group.open=true});
  document.getElementById(el.id)?.focus({preventScroll:true});
 }else{
   if(key&&document.getElementById('r-confirmed'))document.getElementById('r-confirmed').checked=false;
   update();
 }
}

function reviewNotes(c){
 if(x.year==='2026')return notes26(c);
 if(!expanded())return '';
 const r=x.relief,warnings=[];
 if(!r.noDigital)warnings.push('Answer the digital asset question before filing. Transactions may require additional forms.');
 if(!r.home)warnings.push('Review the main home checkbox next to your address.');
 if((c.interest>150000||r.bankForm)&&x.banks.length&&!r.domestic)warnings.push('Review Schedule B Part III for foreign accounts and trusts.');
 if(x.status==='joint'&&!x.details?.spouseFirst)warnings.push('Add your spouse’s name under Edit optional details at Finish.');
 if(x.status==='separate')warnings.push('Check separate filing rules, including spouse information and whether your spouse itemizes.');
 if(c.eligibleIncome&&!r.claimEic&&x.status!=='separate'&&!r.claimable)warnings.push('Check whether the earned income credit applies. It has not been included.');
 if(c.carePeople.length&&!c.care)warnings.push('No care credit was applied. Review earned income, care expenses and tax before credits.');
 if(r.claimable&&c.interest>270000)warnings.push('Review whether tax on a child’s unearned income applies. Paperly does not calculate it.');
 if(c.total>=(x.status==='joint'?25000000:x.status==='separate'?12500000:20000000))warnings.push('Additional Medicare tax or net investment income tax may apply. Neither is calculated here.');
 if(!warnings.length)return '';
 return '<details class="group25" open><summary>Items to check ('+warnings.length+')</summary><div><ul>'+warnings.map(w=>'<li>'+w+'</li>').join('')+'</ul></div></details>';
}
function deductions26(){
 const r=x.relief,j=x.status==='joint';
 return question('What goes on your 2026 return?','Use totals from your own supporting forms. Keep those forms to attach separately. Leave unused amounts blank.','See limits')+
 group25('income26','Other ordinary income and adjustments',
 note25('Only positive ordinary income taxed at regular rates. Don’t repeat wages or bank interest. No capital gains, dividends, business or rental income.')+
 grid25(cash25('other','Schedule 1 · Additional income, line 10'),cash25('adj26','Schedule 1 · Adjustments, line 26')),true)+
 group25('special','Age, blindness and other deductions',
 tick25('claimable','Someone can claim me as a dependent')+
 tick25('senior','I was born before January 2, 1962')+tick25('blind','I qualify as blind')+
 (j?tick25('senior2','My spouse was born before January 2, 1962')+tick25('blind2','My spouse qualifies as blind'):'')+
 cash25('ded26','Schedule 1-A · Additional deductions, line 44')+
 note25('Use the separate Schedule 1-A total for eligible tips, overtime, vehicle loan interest or the senior deduction.'))+
 '<h2 class="sub25">Choose a deduction</h2><div class="choices">'+
 option('method','standard','Standard deduction','Uses your filing status, age and blindness selections.',tile('file'))+
 option('method','itemized','Itemized deductions','Use your 2026 Schedule A after all limits.',tile('receipt'))+'</div>'+
 '<div id="itemizedBox" class="follow" '+(x.method==='standard'?'hidden':'')+'>'+
 field('itemized','Final allowable 2026 Schedule A total',x.itemized)+
 note25('Use the '+guidance25('forms-pubs/about-schedule-a-form-1040','2026 Schedule A and instructions')+' for medical costs, state and local taxes, mortgage interest and gifts. Verify the year before using them. Attach Schedule A separately.')+'</div>'+
 '<div id="standard26" class="follow" '+(x.method==='itemized'?'hidden':'')+'>'+cash25('cash26','Eligible cash gifts for non-itemizers')+
 note25('Maximum $1,000, or $2,000 for a joint return. '+guidance25('taxtopics/tc506','Check which gifts qualify.'))+'</div>'+
 '<div class="summary" id="dedResult"></div>';
}
function family26(){
 const r=x.relief;
 return question('Dependents, credits and other taxes','Use the final allowable amounts from your 2026 forms and worksheets. Paperly transfers these totals to Form 1040.','How it works')+
 note25('Add up to four dependents. Confirm each person meets the eligibility rules. Enter SSNs only at Finish.')+
 r.deps.map(person25).join('')+
 (r.deps.length<4?'<button type="button" class="text add" data-action="person">'+icon('plus',18)+'Add a dependent</button>':'')+
 (r.deps.length?tick25('confirmed','I checked dependency, residency and credit eligibility for each person.'):'')+
 group25('nonref26','Child and other dependent credits',
 note25('Complete Schedule 8812 separately to establish eligibility and limits. Attach it with your return.')+
 grid25(cash25('ctc26','Schedule 8812 · Line 14'),cash25('actc26','Additional child tax credit · Line 27')),!!r.deps.length)+
 group25('tax26','Other taxes, credits and withholding',
 grid25(cash25('tax17','Schedule 2 · Line 3'),cash25('tax23','Schedule 2 · Line 21'),cash25('otherCredit','Schedule 3 · Line 8'),cash25('payment31','Schedule 3 · Line 15'),cash25('extraWithheld','Other withholding · 1040 line 25c'))+
 note25('Exclude W-2 and bank withholding you entered under Income. Use only supported ordinary income.'))+
 group25('refund26','Refundable credits and Schedule 3-A',
 grid25(cash25('eic26','Earned income credit · Line 27a'),cash25('education26','Form 8863 · Line 8'),cash25('adopt26','Form 8839 · Line 13'),cash25('offset26','Schedule 3-A · Reduction for line 32b'))+
 tick25('eicChildren','I have a qualifying child for EIC and will attach Schedule EIC.')+
 note25('Complete Schedule 3-A separately for credits on lines 27a, 28, 29 or 30. Include zero explicitly when the reduction is zero.'))+
 (x.banks.length?tick25('bankForm','Include Schedule B even if my interest is $1,500 or less')+tick25('domestic','I can answer No to both foreign account and trust questions on Schedule B.'):'')+
 '<div class="summary" id="familyResult"></div>';
}
function notes26(c){
 const needed=required26(x,c);
 return '<section class="returnCard"><h2>2026 filing checklist</h2>'+
 (needed.length?'<p><strong>Prepare and attach separately</strong></p><p>'+needed.join(' · ')+'</p>':'')+
 '<p>Check your W-2s and supporting forms. Only Form 1040 and applicable bank interest Schedule B are generated. Include any additional required attachments.</p>'+
 (c.interest>150000&&!x.relief.domestic?'<p>Review the foreign account and trust questions on Schedule B.</p>':'')+
 (c.eic||c.actc||c.educ||c.adopt?'<p>Confirm the Schedule 3-A reduction on line 32b before using these results.</p>':'')+
 '<p>'+guidance25('forms-pubs/about-form-1040','IRS forms and instructions')+' · '+guidance25('filing/irs-free-file-do-your-taxes-for-free','IRS Free File')+'</p></section>';
}
