'use strict';
// Render the same US Letter page for preview, print and PDF. All names stay local.
function drawPaper(canvas,d,draft){
  const c=calculate(d), ink='#142342', blue='#225cef', gray='#4c607c';
  canvas.width=1836; canvas.height=2376;
  const ctx=canvas.getContext('2d');
  ctx.scale(3,3);
  const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
  function label(text,x,y,size=11,weight=400,color=ink,align='left',width=524){
    ctx.font=weight+' '+size+'px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle=color;ctx.textAlign=align;
    ctx.fillText(text,x,y,width);
  }
  box(0,0,612,792,'white');
  box(0,0,612,7,blue);
  label('Paperly',44,52,20,750,blue);
  label(d.year+'   /   U.S. FEDERAL',568,49,11,650,gray,'right');
  label('Income tax worksheet',44,99,27,700);
  label(planningYear(d.year)?'PLANNING   /   '+rateYear(d.year)+' RATES':draft?'DRAFT   /   PERSONAL ESTIMATE':'PERSONAL ESTIMATE',568,98,10,700,blue,'right',200);
  box(44,117,524,1,ink);
  label('PREPARED FOR',44,141,9,650,gray);
  label('FILING STATUS',339,141,9,650,gray);
  label([d.first.trim(),d.last.trim()].filter(Boolean).join(' ')||'Personal copy',44,162,13,600,ink,'left',278);
  label(statuses[d.status],339,162,13,600,ink,'left',225);
  function group(y,name){
    box(44,y,524,25,'#edf4ff');label(name,54,y+17,10,700,'#1749bb');
  }
  function line(y,name,value,bold=false){
    label(name,54,y,11.5,bold?650:400);
    label(money(value,true),558,y,11.5,bold?650:450,ink,'right');
    box(54,y+8,504,.55,'#d9e2ef');
  }
  group(187,'INCOME');
  line(232,'Wages and salaries',c.wages);line(260,'Taxable interest',c.interest);line(288,c.other?'Total income including Schedule 1':'Total income',c.total,true);
  group(311,'DEDUCTIONS AND TAX');
  line(355,'Income adjustments',c.adjustments||0);
  line(378,d.method==='standard'?'Standard deduction':'Itemized deductions',c.deduction);
  line(401,'Additional deductions',c.additional||0);
  line(424,'Taxable income',c.taxable);
  line(447,'Income tax before credits',c.beforeCredits??c.tax);
  line(470,'Nonrefundable credits',c.credits||0);
  line(493,c.tax23?'Total tax including additional taxes':'Estimated federal tax after credits',c.tax,true);
  line(516,'Withholding and estimated payments',c.withheld+c.payments);
  line(539,'Refundable credits',c.refundable||0);
  box(44,566,524,64,'#edf4ff');
  label(outcome(c.balance),60,603,15,700);
  label(money(Math.abs(c.balance),true),552,605,21,700,blue,'right',255);
  label('For planning only. This worksheet cannot be filed with the IRS.',44,657,11.5,650);
  label(planningYear(d.year)?'This estimate uses '+rateYear(d.year)+' federal brackets and standard deductions with no inflation adjustment.':
    'Uses the '+d.year+' federal tax table below $100,000 of taxable income and tax rates above it.',44,678,10.5,400,gray);
  label('Only includes items selected and supported for this year. Excludes additional taxes,',44,694,10.5,400,gray);
  label('state taxes and penalties. Check your eligibility and figures before relying on this estimate.',44,710,10.5,400,gray);
  box(44,735,524,1,'#d9e2ef');
  label('Prepared '+new Date().toLocaleDateString('en-US',{month:'long',year:'numeric',day:'numeric'}),44,757,10,450,gray);
  label('1 / 1',568,757,10,500,gray,'right');
}
// A single image stream preserves the printed layout and system font glyphs.
function makePdf(canvas){
  const jpeg=Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.97).split(',')[1]),x=>x.charCodeAt(0));
  const parts=[],offsets=[0];
  let length=0;
  function put(data){
    const bytes=typeof data==='string'?new TextEncoder().encode(data):data;
    parts.push(bytes);length+=bytes.length;
  }
  function object(id,body){
    offsets.push(length);
    put(id+' 0 obj\n'+body+'\n');
  }
  put('%PDF-1.4\n');
  object(1,'<< /Type /Catalog /Pages 2 0 R >>\nendobj');
  object(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj');
  object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /PageImage 4 0 R >> >> /Contents 5 0 R >>\nendobj');
  object(4,'<< /Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream');
  put(jpeg);put('\nendstream\nendobj\n');
  const paint='q 612 0 0 792 0 0 cm /PageImage Do Q\n';
  object(5,'<< /Length '+paint.length+' >>\nstream\n'+paint+'endstream\nendobj');
  const start=length;
  put('xref\n0 6\n0000000000 65535 f \n');
  for(const offset of offsets.slice(1))put(String(offset).padStart(10,'0')+' 00000 n \n');
  put('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
  return new Blob(parts,{type:'application/pdf'});
}
