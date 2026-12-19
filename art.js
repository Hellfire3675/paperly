'use strict';
// Small portraits for the filing status choices, drawn in the same space as the UI icons.
function portrait(kind) {
  const palette = {
    single:['#e2efff'], joint:['#fceadf'], separate:['#eee9ff'],
    head:['#d7f6f0'], survivor:['#ffeed2']
  };
  const people=[
    ['#f6ac7e','#152f57','#3072f9','wave'],
    ['#a65536','#31204b','#1d9b92','bun'],
    ['#ffbd8e','#66312d','#f36c41','part'],
    ['#d98058','#252252','#7257e2','wave'],
    ['#ffbd8e','#563030','#308ddc','long'],
    ['#d4814a','#1b3757','#009c96','long'],
    ['#ffb86f','#44334a','#ff8051','curls'],
    ['#ab5a3a','#202142','#5261c7','curls']
  ];
  const hair={
    wave:'M-10-2Q-15-11-10-16Q-12-19-6-19C-1-19-3-24 4-22Q11-22 10-16Q15-14 10-2L9-9Q5-8 2-13Q-2-8-9-10Z',
    part:'M-10-2Q-15-15-7-18Q0-25 10-17Q14-14 10-2L8-10Q0-10-2-15Q-4-11-9-10Z',
    bun:'M-10-1Q-17-18-1-20Q14-20 10-2L9-8Q2-9-4-15Q-4-10-9-8Z',
    long:'M-10 0Q-14-19 0-20Q15-19 10 0L9-7Q4-8-1-14Q-3-11-9-9Z',
    curls:'M-10-3Q-17-7-13-11Q-16-17-8-18Q-6-23 0-20Q5-24 9-18Q16-19 13-12Q17-7 10-3L9-9Q5-8 3-12Q-1-8-4-11Q-6-8-9-9Z'
  };
  function person(n,x,y,k){
    const [skin,h,shirt,style]=people[n];
    return `<g transform="translate(${x} ${y}) scale(${k})">
      ${style==='bun'?'<circle cy="-21" cx="3" r="7" fill="'+h+'"/>':''}
      ${style==='long'?'<path d="M-11-11Q-14 2-16 13Q0 19 17 14L11-10Z" fill="'+h+'"/>':''}
      <path d="M-22 30Q-22 14-12 11L-4 8H4L13 11Q21 14 22 30" fill="${shirt}"/>
      <path d="M-4 4H4V9L7 10Q0 19-7 10L-4 9Z" fill="${skin}"/>
      <path d="M-4 4H4V8Q-1 11-4 7Z" fill="#512021" opacity=".19"/>
      <g fill="${skin}"><circle cx="-9.8" cy="-2" r="2.6"/><circle cx="9.8" cy="-2" r="2.6"/>
        <path d="M-10-10Q-9-18 0-18Q11-18 10-6L9 0Q8 8 0 8Q-9 8-10-3Z"/></g>
      <path fill="${h}" d="${hair[style]}"/>
      <g fill="#202041"><ellipse cx="-4" cy="-4" rx=".97" ry="1.35"/><ellipse cx="4" cy="-4" rx=".97" ry="1.35"/></g>
      <path d="M-2 1Q0 3.5 2 1" stroke="#602e32" stroke-width="1.2" stroke-linecap="round" fill="none"/>
      ${n===0||n===7?'<path d="M-8-6h7v2a3.5 3 0 0 1-7 0ZM1-6h7v2a3.5 3 0 0 1-7 0ZM-1-5h2" fill="none" stroke="#142746" stroke-width="1.1"/>':''}
      ${n===0||n===2?'<path d="M-10 10Q0 25 10 10L7 9Q0 19-7 9Z" fill="#fff"/>':''}
    </g>`;
  }
  let body;
  if(kind==='single')body=person(0,32,35,1.18);
  if(kind==='joint')body=person(2,22,34,.92)+person(1,43,39,.87);
  if(kind==='separate')body=person(4,14,37,.85)+person(3,50,37,.85)+'<path d="M32 8V61" stroke="#fff" stroke-width="3" stroke-dasharray="4 3"/>';
  if(kind==='head')body=person(5,25,31,1.03)+person(6,44,48,.68);
  if(kind==='survivor')body=person(7,27,36,1.09)+'<path d="M49 18C40 9 34 21 49 29C64 20 57 9 49 18" fill="#f56968" stroke="white" stroke-width="1.8"/>';
  return `<svg aria-hidden="true" viewBox="0 0 64 64" width="52" height="52" class="portrait"><clipPath id="crop-${kind}"><circle cx="32" cy="32" r="32"/></clipPath><g clip-path="url(#crop-${kind})"><path d="M0 0H64V64H0Z" fill="${palette[kind][0]}"/>${body}</g></svg>`;
}
const paths={
 upload:'M12 16V3m-5 5 5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
 menu:'M3 6h18M3 12h18M3 18h18',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 2.83c-1 .5-1 1-1 2 M12 17h.01',
 reset:'M3 4v6h6 M3.4 10a9 9 0 1 1 2 8',
 eye:'M2 12S5 4.5 12 4.5 22 12 22 12s-3 7.5-10 7.5S2 12 2 12Z M15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0',
 receipt:'M5 2l2.4 1.6L9.7 2 12 3.6 14.3 2l2.3 1.6L19 2v20l-2.4-1.6-2.3 1.6-2.3-1.6L9.7 22l-2.3-1.6L5 22Z M9 8h6M9 12h6M9 16h3',
 lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2Z M7.5 10V7a4.5 4.5 0 0 1 9 0v3 M12 15v2',
 user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4.5 21v-1a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v1',
 down:'m6 9 6 6 6-6',check:'m5 12 4 4 10-10',close:'M6 6l12 12M18 6 6 18',
 done:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M7.5 12l3 3 6-6',
 spark:'M10 3c1.2 6.9 2.1 8 8 9-5.9 1-6.8 2.1-8 9-1.2-6.9-2.1-8-8-9 5.9-1 6.8-2.1 8-9ZM19 2v6m-3-3h6M19 17v4m-2-2h4',
 plus:'M4 12h16M12 4v16',
 dollar:'M12 2v20M17 6H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H6',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 print:'M6 8V3h12v5M6 17H4a2 2 0 0 1-2-2v-5q0-2 2-2h16q2 0 2 2v5q0 2-2 2h-2M6 14h12v7H6zM18 11h.1',
 file:'M13 2H6q-2 0-2 2v16q0 2 2 2h12q2 0 2-2V9Zm0 0v7h7M8 13h8M8 17h6',
 briefcase:'M3 7h18q1 0 1 1v11q0 1-1 1H3q-1 0-1-1V8q0-1 1-1ZM8 7V5q0-2 2-2h4q2 0 2 2v2M2 11q10 5 20 0M12 12v3',
 bank:'m2 8 10-6 10 6H2Zm3 3v7m5-7v7m4-7v7m5-7v7M2 21h20',
 card:'M4 5H20Q22 5 22 7V17Q22 19 20 19H4Q2 19 2 17V7Q2 5 4 5ZM2 10H22M6 15h4',
 review:'M8 5H6Q4 5 4 7V20Q4 22 6 22H18Q20 22 20 20V7Q20 5 18 5H16M9 3H15Q16 3 16 4V6Q16 7 15 7H9Q8 7 8 6V4Q8 3 9 3ZM8 14l3 3 5-6',
 flag:'M5 22V4q4-3 8 0t8 0v11q-4 3-8 0t-8 0',
 bulb:'M9 18v-2c0-2-4-3-4-7a7 7 0 1 1 14 0c0 4-4 5-4 7v2ZM10 21h4',
 trash:'M3 6h18m-13 0V3h8v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 edit:'m15 5 4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z'
};
function icon(name,size=20){
 return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
