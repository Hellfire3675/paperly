'use strict';
// One copier per template keeps each page widget and its canonical field
// pointing to the same PDF object. Unique root names prevent editing a
// schedule amount from changing an unrelated line on the main return.
async function importSchedule(dest,key){
 const {PDFDocument,PDFObjectCopier,PDFPage,PDFName,PDFHexString}=PDFLib;
 const original=await PDFDocument.load(scheduleTemplates[key],{updateMetadata:false});
 const copier=PDFObjectCopier.for(original.context,dest.context);
 const name=PDFName.of;
 const src=original.catalog.lookup(name('AcroForm')),target=dest.catalog.lookup(name('AcroForm'));
 const root=copier.copy(src.lookup(name('Fields')).get(0));
 dest.context.lookup(root).set(name('T'),PDFHexString.fromText(key));
 target.lookup(name('Fields')).push(root);
 const fonts=target.lookup(name('DR')).lookup(name('Font'));
 for(const [n,v] of src.lookup(name('DR')).lookup(name('Font')).entries())
   if(!fonts.has(n))fonts.set(n,copier.copy(v));
 for(const page of original.getPages()){
   const ref=copier.copy(page.ref);
   dest.addPage(PDFPage.of(dest.context.lookup(ref),ref,dest));
 }
 return dest.getForm().getFields().filter(f=>f.getName().startsWith(key+'.'));
}
async function attachSchedules(data,details,fill,check,open){
 const r=data.relief,c=calculate(worksheet(data)),j=data.status==='joint',sep=data.status==='separate';
 const v=k=>cents(r[k]||'')||0;
 const enter=(page,values)=>Object.entries(values).forEach(([key,amount])=>fill(page,key,amount));
 const page1=values=>enter(1,values),page2=values=>enter(2,values);
 if(r.home)check(1,5);
 if(r.claimable)check(2,1);
 if(r.noDigital)check(1,10,1);
 if(r.senior)check(2,5);
 if(r.blind)check(2,6);
 if(j&&r.senior2)check(2,7);
 if(j&&r.blind2)check(2,8);
 r.deps.forEach((d,i)=>{
   fill(1,31+i,d.first,'dependent first name');
   fill(1,35+i,d.last,'dependent last name');
   fill(1,43+i,d.relation,'relationship');
   if(+d.months>=7){check(1,12+2*i);check(1,13+2*i)}
   if(d.student)check(1,20+i*2);
   if(d.disabled)check(1,21+i*2);
   if(d.credit!=='none')check(1,28+i,d.credit==='child'?0:1);
 });
 if(c.adjustments){
   await open('f1040s1','Schedule 1');
   page2({1:c.teacher||null,8:c.penalty||null,12:c.ira||null,13:c.loan||null,30:c.adjustments});
 }
 if(c.additional){
   await open('f1040s1a','Schedule 1-A');
   page1({3:c.agi,8:0,9:c.agi});
   if(c.tips)page1({10:data.jobs.length>1?0:c.tips,11:0,12:c.tips,14:c.tips,15:Math.min(c.tips,2500000),
    16:c.agi,17:c.threshold,18:c.excess,19:String(c.steps),20:c.steps*10000,21:c.tipDed});
   if(c.ot)page1({22:c.ot,24:c.ot,25:Math.min(c.ot,c.otLimit),26:c.agi,27:c.threshold,28:c.excess,29:String(c.steps),30:c.steps*10000,31:c.otDed});
   if(c.vehicle)page2({1:r.vin.toUpperCase(),3:c.vehicle,7:c.vehicle,8:Math.min(c.vehicle,1000000),9:c.agi,10:c.carThreshold,
    11:Math.max(0,c.agi-c.carThreshold),12:String(c.carSteps),13:c.carSteps*20000,14:c.carDed});
   if(c.seniorDed)page2({15:c.agi,16:c.seniorThreshold,17:Math.max(0,c.agi-c.seniorThreshold),18:c.seniorCut,19:c.seniorEach,
    20:r.senior?c.seniorEach:null,21:j&&r.senior2?c.seniorEach:null,22:c.seniorDed});
   page2({23:c.additional});
 }
 if(c.care){
   await open('f1040s3','Schedule 3');
   page1({4:c.care,25:c.care});
 }
 if(data.method==='itemized'&&!r.manual){
   await open('f1040sa','Schedule A');
   if(v('medical'))page1({3:v('medical'),4:c.agi,5:c.medFloor,6:c.medical});
   if(r.sales)check(1,1);
   if(c.salt)page1({7:v('stateTax')||null,8:v('property')||null,9:v('personalTax')||null,10:c.salt,11:c.taxes,14:c.taxes});
   if(c.mortgage)page1({15:c.mortgage,20:c.mortgage,22:c.mortgage});
   if(c.gifts)page1({23:c.gifts,26:c.gifts});
   page1({30:c.itemized});
   if(c.itemized<c.standard)check(1,3);
 }
 if((c.interest>150000||r.bankForm)&&data.banks.length){
   await open('f1040sb','Schedule B');
   data.banks.forEach((bank,i)=>{
     fill(1,3+i*2,bank.name,'bank name');
     fill(1,4+i*2,cents(bank.interest));
   });
   page1({31:c.interest,33:c.interest});
   if(r.domestic){check(1,1,1);check(1,3,1)}
 }
 if(c.care){
   await open('f2441','Form 2441');
   page1({3:r.provider,4:r.providerAddress,6:c.careSum});
   check(1,4,1);
   c.carePeople.forEach((d,i)=>{
     fill(1,15+i*4,d.first);fill(1,16+i*4,d.last);fill(1,18+i*4,cents(d.careCost));
     if(d.disabled&&Number(d.born)<=2012)check(1,8+i);
   });
   page1({27:c.careLimit,28:c.wages1,29:c.wages2,30:c.careBase,31:c.agi,32:String(c.careRate),
    33:c.tentativeCare,34:0,35:c.tentativeCare,36:c.beforeCredits,37:c.care});
 }
 if(c.eic&&c.eicPeople.length){
   await open('f1040sei','Schedule EIC');
   c.eicPeople.slice(0,3).forEach((d,i)=>{
     fill(1,3+i,d.first+' '+d.last);
     [...d.born].forEach((digit,k)=>fill(1,9+4*i+k,digit));
     if(+d.born<=2006){
       const school=d.student&&+d.born>2001;
       check(1,1+i,school?0:1);
       if(!school)check(1,4+i,0);
     }
     fill(1,21+i,d.relation);fill(1,24+i,String(+d.months));
   });
 }
 if(c.potential){
   await open('f1040s8','Schedule 8812');
   page1({3:c.agi,7:0,8:c.agi,9:String(c.children),10:c.children*220000,11:String(c.others),12:c.others*50000,
     13:c.potential,14:c.phaseStart,15:c.phase,16:c.potential-c.allowed,17:c.allowed});
   check(1,1,c.allowed?1:0);
   if(c.allowed)page1({18:c.creditLimit,19:c.childCredit});
   if(c.left&&c.children){
     page2({2:c.left,3:String(c.children),4:c.children*170000,5:c.refundLimit,6:c.wages,8:c.earned||null,9:c.earnedPart,16:c.actc});
     check(2,1,c.earned?1:0);check(2,2,c.children>=3?1:0);
     if(c.alternative)page2({10:c.payroll,11:0,12:c.payroll,13:c.eic,14:Math.max(0,c.payroll-c.eic),15:Math.max(c.earnedPart,c.payroll-c.eic)});
   }
 }
}
