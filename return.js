'use strict';
// IRS AcroForm IDs differ by revision. Field numbers here are the suffixes
// of f1_NN and f2_NN, NOT the numbers printed on the return.
const FederalReturn=(()=>{
 const pages={
  2025:{'11b':1,'12e':2,'13b':4,14:5,15:6,16:8,18:10,19:11,20:12,21:13,22:14,24:16,'27a':23,28:24,32:28,
    '25a':17,'25b':18,'25d':20,26:21,33:29,34:30,'35a':31,37:35,occupation:40,partnerJob:42},
  2026:{'11b':1,'12e':2,'12f':3,'13a':4,14:6,15:7,16:9,17:10,18:11,19:12,20:13,21:14,22:15,23:16,
    '25c':22,'27a':26,28:27,29:28,30:29,31:30,'32a':31,'32b':32,'32c':33,'24a':17,'24c':19,
    '25a':20,'25b':21,'25d':23,26:24,33:34,34:35,'35a':36,37:40,occupation:45,partnerJob:47}
 };
 function lines(data){
   const c=calculate(worksheet(data));
   if(c.invalid||!data.status||!pages[annual[data.year]?.layout]||!irsTemplates[data.year])throw new Error('Check the interview.');
   const withheld=rows=>rows.reduce((n,row)=>n+cents(row.withheld||''),0);
   const tax=c.tax;
   if(String(data.year)==='2026'&&data.relief){
     const error=issue26(data,c);
     if(error)throw Error(error);
     const amounts={'1a':c.wages,'1z':c.wages,'2b':c.interest,9:c.total,'11a':c.agi,'11b':c.agi,
       '12e':c.deduction,14:c.deduction+c.additional,15:c.taxable,16:c.line16,18:c.beforeCredits,22:c.line22,
       '24a':tax,'24c':tax,'25a':withheld(data.jobs),'25b':withheld(data.banks),'25d':c.withheld,26:c.payments,33:c.paid};
     for(const [key,value] of Object.entries({8:c.other,10:c.adjustments,'12f':c.charity,'13a':c.addSchedule,17:c.tax17,
       19:c.childCredit,20:c.otherCredit,21:c.credits,23:c.tax23,'25c':c.extraWithheld,'27a':c.eic,28:c.actc,
       29:c.educ,30:c.adopt,31:c.payment31}))if(value)amounts[key]=value;
     if(c.grossRefundable)Object.assign(amounts,{'32a':c.grossRefundable,'32b':c.offset,'32c':c.refundable});
     if(c.balance>0)Object.assign(amounts,{34:c.balance,'35a':c.balance});
     if(c.balance<0)amounts[37]=-c.balance;
     return amounts;
   }
   return {
     '1a':c.wages,'1z':c.wages,'2b':c.interest,9:c.total,'11a':c.agi??c.total,'11b':c.agi??c.total,
     '12e':c.deduction,14:c.deduction+(c.additional||0),15:c.taxable,16:c.beforeCredits??tax,18:c.beforeCredits??tax,22:tax,
     ...(c.adjustments?{10:c.adjustments}:{}),...(c.additional?{'13b':c.additional}:{}),
     ...(c.childCredit?{19:c.childCredit}:{}),...(c.care?{20:c.care}:{}),...(c.credits?{21:c.credits}:{}),
     ...(c.eic?{'27a':c.eic}:{}),...(c.actc?{28:c.actc}:{}),...(c.refundable?{32:c.refundable}:{}),
     ...(annual[data.year].layout===2026?{'24a':tax,'24c':tax}:{24:tax}),
     '25a':withheld(data.jobs),'25b':withheld(data.banks),'25d':c.withheld,
     26:c.payments,33:c.paid,
     ...(c.balance>0?{34:c.balance,'35a':c.balance}:c.balance<0?{37:-c.balance}:{})
   };
 }
 async function create(data,details={},paper=false){
   if(paper){
     const issue=PaperFiling.validate(data,details);
     if(issue)throw new Error(issue.message);
     data={...data,relief:{...data.relief,home:details.home==='yes',noDigital:true,domestic:!!details.domestic}};
   }
   const amounts=lines(data),year=String(data.year),map=pages[annual[year].layout];
   const is26=year==='2026',finalCopy=paper&&PaperFiling.ready(data);
   const {PDFDocument,PDFName,StandardFonts,TextAlignment,rgb}=PDFLib;
   const pdf=await PDFDocument.load(irsTemplates[year],{updateMetadata:false});
   // Retain the editable AcroForm. The blank IRS template's Reader usage
   // rights and alternate XFA data do not apply to a rewritten document.
   pdf.catalog.delete(PDFName.of('Perms'));
   pdf.catalog.lookup(PDFName.of('AcroForm')).delete(PDFName.of('XFA'));
   let fields=pdf.getForm().getFields();
   const font=await pdf.embedFont(StandardFonts.HelveticaBold);
   if(paper)pdf.catalog.lookup(PDFName.of('AcroForm')).lookup(PDFName.of('DR')).lookup(PDFName.of('Font')).set(PDFName.of(font.name),font.ref);
   const skipped=[],forms=[];
   const fieldBy=(type,p,id)=>fields.filter(f=>new RegExp('[.]'+type+p+'_0?'+id+'\\[').test(f.getName()));
   function check(p,id,index=0){
    const box=fieldBy('c',p,id)[index];
    box.check();box.updateAppearances();
   }
   function fill(p,id,value,label){
     if(value==null||value==='')return;
     const amount=typeof value==='number';
     const text=amount?(value/100).toFixed(value%100?2:0):value.trim().normalize('NFC');
     if(!text)return;
     const field=fieldBy('f',p,id)[0];
     label=label||forms.at(-1)+' field '+id;
     const rect=field.acroField.getWidgets()[0].getRectangle();
     let size;
     try{size=Math.min(9,rect.height-2,(rect.width-5)/font.widthOfTextAtSize(text,1))}
     catch{if(amount)throw new Error('Amount encoding');skipped.push(label);return}
     if(size<6){if(amount)throw new Error('Amount width');skipped.push(label);return}
     if(paper)field.acroField.setDefaultAppearance('/Helv 9 Tf 0 g');
     field.setText(text);
     field.setAlignment(amount?TextAlignment.Right:TextAlignment.Left);
     field.setFontSize(Math.floor(size*10)/10);
     field.updateAppearances(font);
     // The printed SSN separators aren't aligned to nine equal cells.
     // Keep the field's actual nine-digit value and center each printed group.
     if(paper&&!forms.length&&p===1&&[16,19,39,40,41,42].includes(id)){
       const edges=id<39?[0,31.7,53.4,rect.width]:[0,35.3,59.6,rect.width];
       const groups=[text.slice(0,3),text.slice(3,5),text.slice(5)];
       const zero=PDFLib.degrees(0);
       field.updateAppearances(font,()=>groups.flatMap((s,i)=>PDFLib.drawText(font.encodeText(s),{
         x:(edges[i]+edges[i+1]-font.widthOfTextAtSize(s,9))/2,y:(rect.height-6)/2,
         font:font.name,size:9,color:rgb(0,0,0),rotate:zero,xSkew:zero,ySkew:zero
       })));
     }
   }
   const status=['single','joint','separate','head','survivor'].indexOf(data.status)+1;
   const checkbox=fields.find(f=>f.getName().includes('.c1_8[')&&
     f.acroField.getOnValue().toString()==='/'+status);
   checkbox.check();
   // Draw a vector check instead of relying on a local ZapfDingbats font.
   checkbox.updateAppearances();
   fill(1,14,data.first,'first name');
   fill(1,15,data.last,'last name');
   if(data.status==='joint'){
     fill(1,17,details.spouseFirst,'spouse’s first name');
     fill(1,18,details.spouseLast,'spouse’s last name');
     fill(2,map.partnerJob,details.partnerJob,'spouse’s occupation');
   }
   if(data.status==='separate')fill(1,28,details.partnerName,'spouse’s name');
   for(const [key,id] of Object.entries({street:20,unit:21,city:22,state:23,zip:24}))
     fill(1,id,details[key],key);
   fill(2,map.occupation,details.occupation,'occupation');
   if(paper){
     fill(1,16,details.ssn);
     fill(1,19,details.spouseId);
     fill(1,29,details.qualifier);
     data.relief.deps.forEach((d,i)=>fill(1,39+i,details['child'+i]));
     if(details.apart)check(1,is26?34:32);
     if(details.campaign)check(1,6);
     if(details.spouseCampaign)check(1,7);
     if(details.spouseItemizes)check(2,3);
     if(details.noEic)check(2,13);
     check(2,is26?16:17,1);
     if(is26){
       check(1,11,details.authorized==='yes'?0:1);
       if(data.status==='joint')check(1,12,details.spouseAuthorized==='yes'?0:1);
     }
     fill(2,is26?46:41,details.pin);
     fill(2,is26?48:43,details.spousePin);
     fill(2,is26?49:44,details.phone);
     fill(2,is26?50:45,details.email);
     if(details.deposit==='yes'){
       fill(2,is26?37:32,details.routing);fill(2,is26?38:33,details.account);
       check(2,is26?15:16,details.accountType==='checking'?0:1);
     }
   }
   const income={'1a':47,'1z':57,'2b':59,8:72,9:73,10:74,'11a':75};
   for(const [line,value] of Object.entries(amounts)){
     if(!value&&['1a','1z','2b','25a','25b','26'].includes(line))continue;
     if(income[line])fill(1,income[line],value);
     else fill(2,map[line],value);
   }
   if(is26&&data.relief){
     const r=data.relief,c=calculate(worksheet(data)),joint=data.status==='joint';
     if(r.home)check(1,5);
     if(r.noDigital)check(1,10,1);
     if(r.claimable)check(2,1);
     if(r.senior)check(2,5);
     if(r.blind)check(2,6);
     if(joint&&r.senior2)check(2,7);
     if(joint&&r.blind2)check(2,8);
     r.deps.forEach((d,i)=>{
       fill(1,31+i,d.first,'dependent first name');fill(1,35+i,d.last,'dependent last name');
       fill(1,43+i,d.relation,'relationship');
       if(+d.months>=7||d.abroad)check(1,14+2*i);
       if(+d.months>=7)check(1,15+2*i);
       if(d.student)check(1,22+i*2);
       if(d.disabled)check(1,23+i*2);
       if(d.credit!=='none')check(1,30+i,d.credit==='child'?0:1);
     });
     if(data.banks.length&&(c.interest>150000||r.bankForm)){
       forms.push('Schedule B');
       fields=await importSchedule(pdf,'b26');
       fill(1,1,[data.first,data.last,joint?details.spouseFirst:'',joint?details.spouseLast:''].filter(Boolean).join(' '),'names');
       if(paper)fill(1,2,details.ssn);
       data.banks.forEach((b,i)=>{fill(1,3+2*i,b.name,'bank name');fill(1,4+2*i,cents(b.interest))});
       fill(1,31,c.interest);fill(1,33,c.interest);
       if(r.domestic){check(1,1,1);check(1,3,1)}
     }
   }
   if(year==='2025'&&data.relief){
    await attachSchedules(data,details,fill,check,async (key,title)=>{
      forms.push(title);
      fields=await importSchedule(pdf,key);
      if(paper){
       fill(1,2,details.ssn);
       if(key==='f1040sei'){
         calculate(worksheet(data)).eicPeople.slice(0,3).forEach((d,i)=>fill(1,6+i,details['child'+data.relief.deps.indexOf(d)]));
         // The reverse page is instructions only.
         pdf.removePage(pdf.getPageCount()-1);
       }
       if(key==='f2441'){
         fill(1,5,details.providerId);
         calculate(worksheet(data)).carePeople.forEach((d,i)=>fill(1,17+4*i,details['child'+data.relief.deps.indexOf(d)]));
       }
      }
      fill(1,1,[data.first,data.last,data.status==='joint'?details.spouseFirst:'',data.status==='joint'?details.spouseLast:''].filter(Boolean).join(' '),'taxpayer names');
    });
   }
   if(paper&&skipped.length)throw Object.assign(new Error('A field did not fit.'),{skipped});
   pdf.setTitle(finalCopy?year+' Form 1040':year+' Form 1040 - Paperly '+(paper?'private review':'draft')+' - Do not file');
   if(!finalCopy)for(const sheet of pdf.getPages()){
     const message='PAPERLY    /    '+year+'    /    INCOMPLETE DRAFT     -     FOR REVIEW ONLY     -     DO NOT FILE';
     sheet.drawText(message,{x:(612-font.widthOfTextAtSize(message,9))/2,y:771,
       font,size:9,color:rgb(.62,.13,.08)});
   }
   return {bytes:await pdf.save({updateFieldAppearances:false}),skipped,forms,pages:pdf.getPageCount()};
 }
 return {create,lines};
})();
