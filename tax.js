'use strict';
const statuses = {single:'Single', joint:'Married filing jointly', separate:'Married filing separately', head:'Head of household', survivor:'Qualifying surviving spouse'};
// Basic standard deduction, followed by upper bounds for 10%, 12%, 22%, 24%, 32%, 35%.
// IRS data maintained by maintenance/irs.py. Only validated PDFs have a layout.
const annual = {
  "2025": {
    "source": "filing/federal-income-tax-rates-and-brackets",
    "rates": {
      "single": [
        15750,
        11925,
        48475,
        103350,
        197300,
        250525,
        626350
      ],
      "joint": [
        31500,
        23850,
        96950,
        206700,
        394600,
        501050,
        751600
      ],
      "separate": [
        15750,
        11925,
        48475,
        103350,
        197300,
        250525,
        375800
      ],
      "head": [
        23625,
        17000,
        64850,
        103350,
        197300,
        250500,
        626350
      ]
    },
    "layout": 2025,
    "sha256": "3d31c226df0d189ced80e039d01cf0f8820c1019681a0f0ca6264de277b7e982"
  },
  "2026": {
    "source": "irb/2025-45_IRB",
    "rates": {
      "single": [
        16100,
        12400,
        50400,
        105700,
        201775,
        256225,
        640600
      ],
      "joint": [
        32200,
        24800,
        100800,
        211400,
        403550,
        512450,
        768700
      ],
      "separate": [
        16100,
        12400,
        50400,
        105700,
        201775,
        256225,
        384350
      ],
      "head": [
        24150,
        17700,
        67450,
        105700,
        201750,
        256200,
        640600
      ]
    },
    "layout": 2026,
    "sha256": "b9c7d6f6027374fdd5dc4688bd9c8b1098084fabe719910aa2607c8e897ee2ef"
  },
  "2027": {
    "source": "pub/irs-drop/rp-26-35.pdf",
    "rates": {
      "single": [
        16600,
        12800,
        52025,
        109125,
        208325,
        264550,
        661375
      ],
      "joint": [
        33200,
        25600,
        104050,
        218250,
        416650,
        529100,
        793650
      ],
      "separate": [
        16600,
        12800,
        52025,
        109125,
        208325,
        264550,
        396825
      ],
      "head": [
        24925,
        18250,
        69650,
        109100,
        208300,
        264550,
        661350
      ]
    }
  }
};
const schedules=Object.fromEntries(Object.entries(annual).map(([y,v])=>[y,v.rates]));
const rateYears=Object.keys(annual).map(Number).sort((a,b)=>b-a);
const lastYear=Math.max(2035,...rateYears);
const supportedYear=y=>/^20[0-9]{2}$/.test(String(y))&&Number(y)>=2025&&Number(y)<=lastYear;
const rateYear=y=>supportedYear(y)?rateYears.find(r=>r<=Number(y)):undefined;
const planningYear=y=>supportedYear(y)&&!annual[y]?.layout;
const initial = () => ({first:'',last:'',status:'single',year:'2025',wages:'',interest:'',withheld:'',payments:'',method:'standard',itemized:''});
function newInterview(){
  return {first:'',last:'',status:'',year:'2025',jobs:[],banks:[],payments:'',method:'standard',itemized:''};
}
const MAX_CENTS=99999999999;
function cents(raw){
  if(typeof raw!=='string')return null;
  const value=raw.trim().replace(/^\$\s*(?=\d|\.)/,'');
  if(!value)return 0;
  if(!/^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?|\.\d{1,2})$/.test(value))return null;
  const [d,f='']=value.replaceAll(',','').split('.');
  const result=Number(d)*100+Number(f.padEnd(2,'0'));
  return result<=MAX_CENTS?result:null;
}
// Combine like boxes as integer cents, then pass decimal strings to the worksheet.
function worksheet(x){
  const {first,last,year,method,jobs,banks}=x;
  const status=x.status||'single';
  const result={first,last,year,status,method,invalid:false};
  if(String(year)==='2025'&&x.relief)result.relief=x.relief;
  if(!Object.hasOwn(schedules,rateYear(year))||!Object.hasOwn(statuses,status)||
     !['standard','itemized'].includes(method))result.invalid=true;
  function sum(rows,key){
    let total=0;
    for(const row of rows){
      const amount=cents(row[key]===undefined?'':row[key]);
      if(amount===null||total+amount>MAX_CENTS){
        result.invalid=true;
        return '';
      }
      total+=amount;
    }
    return Math.floor(total/100)+'.'+String(total%100).padStart(2,'0');
  }
  result.wages=sum(jobs,'wages');
  result.interest=sum(banks,'interest');
  result.withheld=sum([...jobs,...banks],'withheld');
  result.payments=sum([x],'payments');
  result.itemized=method==='itemized'&&(!result.relief||result.relief.manual)?sum([x],'itemized'):'';
  return result;
}
function calculate(data){
  if(data.invalid||!Object.hasOwn(schedules,rateYear(data.year)))return {invalid:true};
  const [basic,...limits]=schedules[rateYear(data.year)][data.status==='survivor'?'joint':data.status];
  const standard=basic*100;
  const amounts={};
  for(const key of ['wages','interest','withheld','payments','itemized']){
    amounts[key]=key==='itemized'&&data.method==='standard'?0:cents(data[key]);
    if(amounts[key]===null)return {standard,invalid:true};
  }
  const total=amounts.wages+amounts.interest;
  const deduction=data.method==='standard'?standard:amounts.itemized;
  const taxable=Math.max(0,total-deduction);
  if(data.relief&&String(data.year)==='2025')return expanded25(data,amounts,standard,total,limits);
  const tax=regularTax(taxable,limits,!planningYear(data.year)),paid=amounts.withheld+amounts.payments;
  return {...amounts,standard,total,deduction,taxable,tax,paid,balance:paid-tax};
}
// The ordinary-income Tax Table uses the midpoint of each income interval,
// rounded to the nearest dollar. Checked against every 2025 and 2026 row.
// Above the table, use the Tax Computation Worksheet rates and keep cents.
function regularTax(taxable,limits,useTable=true){
  const table=useTable&&taxable<10000000;
  if(table){
    const width=taxable<300000?2500:5000;
    taxable=taxable<500?250:taxable<1500?1000:taxable<2500?2000:
      Math.floor(taxable/width)*width+width/2;
  }
  let previous=0, hundredths=0;
  const rates=[10,12,22,24,32,35,37];
  for(const [i,upper] of [...limits,Infinity].entries()){
    const top=Math.min(upper*100,taxable);
    hundredths+=(top-previous)*rates[i];
    previous=top;
    if(top===taxable)break;
  }
  return table?Math.round(hundredths/10000)*100:Math.round(hundredths/100);
}
const money=(value,decimals=false)=> (value<0?'−':'')+'$'+(Math.abs(value)/100).toLocaleString('en-US',{minimumFractionDigits:decimals||value%100?2:0,maximumFractionDigits:2});
const outcome=balance=>balance<0?'Estimated amount due':balance>0?'Estimated refund':'Estimated balance';
if(typeof module!=='undefined')module.exports={annual,rateYear,planningYear,lastYear,initial,newInterview,worksheet,calculate,cents,schedules,statuses,money,outcome};

// 2025 W-2 and ordinary interest cases only. Integer cents except counts,
// percentages and phaseout steps. The PDF and review use the same results.
function expanded25(data,a,basic,total,limits){
 const r=data.relief,people=r.deps||[],joint=data.status==='joint',sep=data.status==='separate';
 const min=Math.min,max=Math.max,pos=v=>max(0,v),pct=(v,p)=>Math.round(v*p/100);
 const value=k=>cents(r[k]||'')||0;
 const wages=a.wages;
 const teacher=min(value('teacher'),30000)+(joint?min(value('teacher2'),30000):0);
 const penalty=value('penalty'),ira=value('ira');
 const base=total-teacher-penalty-ira;
 const student=min(250000,value('student'));
 const loan=sep||r.claimable?0:student-Math.round(student*min(1,pos(base-(joint?17000000:8500000))/(joint?3000000:1500000)));
 const adjustments=teacher+penalty+ira+loan,agi=total-adjustments;
 const ageCount=Number(!!r.senior)+Number(joint&&!!r.senior2);
 const extra=ageCount+Number(!!r.blind)+Number(joint&&!!r.blind2);
 const standard=(r.claimable?min(basic,max(135000,wages+45000)):basic)+extra*(['single','head'].includes(data.status)?200000:160000);
 const medFloor=pct(pos(agi),7.5),medical=pos(value('medical')-medFloor);
 const salt=value('stateTax')+value('property')+value('personalTax');
 const saltCap=Math.round(max(1000000,4000000-pct(pos(agi-(sep?25000000:50000000)),30))/(sep?2:1));
 const taxes=min(salt,saltCap),mortgage=value('mortgage'),gifts=value('gifts');
 const detailed=medical+taxes+mortgage+gifts;
 const itemized=r.manual?a.itemized:detailed;
 const deduction=data.method==='standard'?standard:itemized;
 const threshold=joint?30000000:15000000,excess=pos(agi-threshold),steps=Math.floor(excess/100000);
 const tips=sep?0:value('tips'),ot=sep?0:value('ot'),otLimit=joint?2500000:1250000;
 const tipDed=pos(min(tips,2500000)-steps*10000),otDed=pos(min(ot,otLimit)-steps*10000);
 const seniorThreshold=joint?15000000:7500000,seniorCut=pct(pos(agi-seniorThreshold),6);
 const seniorEach=pos(600000-seniorCut),seniorDed=sep||!r.seniorEligible?0:ageCount*seniorEach;
 const vehicle=value('vehicle'),carThreshold=joint?20000000:10000000,carSteps=Math.ceil(pos(agi-carThreshold)/100000);
 const carDed=pos(min(vehicle,1000000)-carSteps*20000);
 const additional=seniorDed+otDed+tipDed+carDed;
 const taxable=pos(agi-deduction-additional),beforeCredits=regularTax(taxable,limits);
 // Form 2441, one non-household provider, no employer benefits or prior-year expenses.
 const carePeople=people.filter(d=>d.care),careSum=carePeople.reduce((n,d)=>n+(cents(d.careCost||'')||0),0);
 const careLimit=min(careSum,carePeople.length>1?600000:300000);
 const wages2=joint?value('spouseWages'):wages,wages1=joint?pos(wages-wages2):wages;
 const careBase=min(careLimit,wages1,wages2),careRate=max(20,35-Math.ceil(pos(agi-1500000)/200000));
 const tentativeCare=pct(careBase,careRate),care=sep?0:min(tentativeCare,beforeCredits);
 // Worksheet A, Form 1040 line 27a. Do not infer EIC from dependency.
 const eicPeople=people.filter(d=>d.eic),n=min(3,eicPeople.length);
 const ceiling=(joint?[26214,57554,64430,68675]:[19104,50434,57310,61555])[n]*100;
 const secondCheck=(n?(joint?30470:23350):(joint?17730:10620))*100;
 const lookup=v=>{
   if(v<100||v>=ceiling)return 0;
   const table=typeof earnedTable!=='undefined'?earnedTable:require('./earnings.js');
   return table[Math.floor(v/5000)][(joint?4:0)+n]*100;
 };
 const eligibleIncome=wages>0&&max(agi,wages)<ceiling&&a.interest<=1195000;
 const eic=r.claimEic&&eligibleIncome&&!sep&&!r.claimable?min(lookup(wages),agi>=secondCheck?lookup(agi):Infinity):0;
 // Schedule 8812, including the three-child payroll tax comparison.
 const children=people.filter(d=>d.credit==='child').length,others=people.filter(d=>d.credit==='other').length;
 const potential=children*220000+others*50000,phaseStart=joint?40000000:20000000;
 const phase=Math.ceil(pos(agi-phaseStart)/100000)*100000,allowed=pos(potential-pct(phase,5));
 const creditLimit=beforeCredits-care,childCredit=min(allowed,creditLimit);
 const left=allowed-childCredit,refundLimit=min(left,children*170000);
 const earned=pos(wages-250000),earnedPart=pct(earned,15);
 const payroll=value('payroll'),alternative=children>=3&&earnedPart<refundLimit;
 const actc=min(refundLimit,max(earnedPart,alternative?pos(payroll-eic):0));
 const credits=care+childCredit,refundable=eic+actc;
 const tax=beforeCredits-credits,paid=a.withheld+a.payments+refundable;
 return {...a,total,standard,deduction,teacher,penalty,ira,loan,adjustments,agi,medFloor,medical,salt,saltCap,taxes,mortgage,gifts,
   detailed,itemized,threshold,excess,steps,tips,ot,otLimit,tipDed,otDed,seniorThreshold,seniorCut,seniorEach,seniorDed,
   vehicle,carThreshold,carSteps,carDed,additional,taxable,beforeCredits,carePeople,careSum,careLimit,wages1,wages2,careBase,
   careRate,tentativeCare,care,eicPeople,eligibleIncome,eic,children,others,potential,phaseStart,phase,allowed,creditLimit,
   childCredit,left,refundLimit,earned,earnedPart,payroll,alternative,actc,credits,refundable,tax,paid,balance:paid-tax};
}
