'use strict';

function helpContent(page, year) {
  const y = Number(year);
  const irs = (path, label) =>
    `<a href="https://www.irs.gov/${path}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  const answers = {
    status: {
      title: 'Which filing status fits?',
      html: `<p>Start with your marital status on December 31, ${y}. Paperly uses your choice to estimate your deduction and tax.</p>
        <ul>
          <li><strong>Single.</strong> You’re considered unmarried and don’t qualify for another status.</li>
          <li><strong>Married filing jointly.</strong> You and your spouse combine your income on one return. If your spouse died in ${y}, you may still qualify.</li>
          <li><strong>Married filing separately.</strong> You’re married and file your own return.</li>
          <li><strong>Head of household.</strong> You generally must be considered unmarried and pay over half the cost of keeping up a home for a qualifying person.</li>
          <li><strong>Qualifying surviving spouse.</strong> If your spouse died in ${y - 2} or ${y - 1}, you haven’t remarried and you support a child or stepchild, check the additional rules.</li>
        </ul>
        <p>${irs('help/ita/what-is-my-filing-status', 'Check your status with the IRS')} or read ${irs('publications/p501', 'the full eligibility rules')}.</p>`
    },
    name: {
      title: 'What name should I use?',
      html: `<p>Your name appears on your worksheet and forms. Use your full legal name for a paper return. Initials are fine for a practice draft.</p>
        <p>Keep Social Security numbers, bank account numbers and other private identifiers out of these fields.</p>`
    },
    sources: {
      title: 'Which income should I include?',
      html: `<p>Use Upload W-2 for one employer at a time. Review the suggested amounts against the original. Enter bank interest separately. For a joint estimate, include both spouses’ forms.</p>
        <p>Paperly leaves out other income, including freelance earnings, dividends and capital gains. If you have other sources, your estimate will be incomplete.</p>
        <p>${irs('how-to-file-your-taxes-step-by-step', 'See the IRS guide to gathering tax records')}</p>`
    },
    jobs: {
      title: 'Where are the amounts on my W-2?',
      html: `<p>Upload a PDF or a clear, upright JPG or PNG up to 15 MB. Your browser reads it on this device. Scans can contain recognition errors, so compare the amounts with the original before adding them.</p>
        <p>Enter each ${y} W-2 once, even if you received multiple copies.</p>
        <ul><li><strong>Box 1</strong> shows wages, tips and other compensation.</li>
        <li><strong>Box 2</strong> shows federal income tax your employer withheld. Enter zero if it’s blank.</li></ul>
        <p>Leave out Social Security, Medicare, state and local taxes.</p>
        <p>${planningYear(y)?irs('forms-pubs/about-form-w-2','About Form W-2'):irs('pub/irs-prior/fw2--' + y + '.pdf', 'View the ' + y + ' IRS W-2 (PDF)')}</p>`
    },
    banks: {
      title: 'Where do I find bank interest?',
      html: `<p>Use box 1 of your 1099-INT for ordinary bank interest. Enter any federal withholding from box 4. Leave tax-exempt interest in box 8 out of this estimate.</p>
        <p>If you didn’t get a form, check your bank statements for taxable interest earned in ${y}. Count each amount only once.</p>
        <p>${irs('pub/irs-pdf/f1099int.pdf', 'See Form 1099-INT (PDF)')} or ${irs('taxtopics/tc403', 'check which interest is taxable')}.</p>`
    },
    deductions: {
      title: 'How do I compare deductions?',
      html: `<p>Compare your basic standard deduction with your allowable Schedule A total after limits. If you qualify for both methods, the larger amount usually reduces taxable income more.</p>
        <p>If you file separately and your spouse itemizes, you can’t take the standard deduction. Check dependent status and residency rules. Age and blindness adjustments are supported for 2025.</p>
        <p>${irs('taxtopics/tc501', 'Review IRS itemizing guidance')} and ${irs('taxtopics/tc551', 'standard deduction rules')}.</p>`
    },
    payments: {
      title: 'Which payments count here?',
      html: `<p>Add estimated federal income tax payments you made for ${y}. Include any overpayment from ${y - 1} that you applied to ${y}.</p>
        <p>Paperly already counts withholding from your W-2s and 1099-INTs. Leave out state payments and amounts you only plan to pay.</p>
        <p>${irs('businesses/small-businesses-self-employed/estimated-taxes', 'Learn about IRS estimated tax payments')}</p>`
    },
    review: {
      title: 'How did Paperly get this result?',
      html: `<p>Paperly subtracts your deduction from wages and taxable interest. It uses the federal tax table for taxable income below $100,000 and the ordinary tax rates at $100,000 or more.</p>
        <p>If your federal withholding and estimated payments exceed the estimated tax, the difference is your estimated refund. Otherwise, any shortfall is the estimated amount due.</p>
        <p>The 2025 estimate includes the deductions and family credits you selected. Later years use the basic deduction or your itemized total. These estimates exclude additional taxes, penalties or state returns.</p>
        <p>${irs(annual[rateYear(y)].source, 'Check the ' + y + ' federal rates')} and ${irs('newsroom/working-families-tax-cuts-individuals-and-workers', 'basic standard deductions')}.</p>`
    },
    family: {
      title:'Which credits apply?',
      html:`<p>Decide whether each person qualifies as a dependent before adding them. The child tax credit and credit for other dependents are alternatives. Earned income and care credits have separate tests.</p>
        <p>Use the ${irs('pub/irs-pdf/i1040gi.pdf','Form 1040 instructions')} for residency, support, relationship, age, income and ID tests. For EIC, use the IRS month counting rules, including exceptions for newborns and temporary absences.</p>
        <p>Paperly assumes regular W-2 earned income, up to four dependents and only ordinary interest. It cannot decide disputed claims, custody exceptions, prior credit disallowances, special tax residency, combat pay or eligibility for married people living apart.</p>`
    },
    finish: {
      title: 'How do I print my tax papers?',
      html: `<p>For supported 2025 returns, choose <strong>Prepare paper return</strong> after checking the draft. Enter private details only in that window. Download the return, verify all pages and sign and date by hand. Both spouses sign a joint return. Nothing is filed automatically.</p>
        <p>The draft includes only the information covered by this interview. It leaves unanswered questions and sensitive identifiers blank. Editing the downloaded PDF won’t recalculate its totals. Make changes in Review and download a fresh copy.</p>
        <p>Use <strong>Save worksheet</strong> for a one-page estimate. Keep private files safe. Never mail the draft or worksheet.</p>
        <p>${irs('how-to-file-your-taxes-step-by-step', 'See how to file a federal return')}</p>`
    }
  };
  if(y===2026){
    const scope='<p>Paperly supports ordinary W-2 wages, bank interest and selected totals from separately completed schedules. It does not calculate capital gains, business income, self-employment, alternative minimum tax or special tax methods. You must independently check eligibility and attach your additional forms.</p>';
    answers.sources.html+='<p>Enter other positive ordinary Schedule 1 income under Deductions.</p>';
    answers.deductions={title:'Using your 2026 deductions',html:'<p>Compare your standard deduction with the total from your completed 2026 Schedule A. Enter the eligible amount after limits. Use Schedule 1 for income adjustments and Schedule 1-A for additional deductions. Attach those schedules separately.</p>'+scope};
    answers.family={title:'Using 2026 credits',html:'<p>Enter the allowed amounts from your credit worksheets and forms. Paperly checks some limits and transfers your entries to the 1040. A qualifying child for EIC may require Schedule EIC. Enter the Schedule 3-A reduction when claiming credits on lines 27a, 28, 29 or 30.</p>'+scope};
    answers.review={title:'Check your 2026 estimate',html:'<p>Paperly applies the 2026 ordinary income tax table below $100,000 of taxable income and regular rates above it. Verify every amount and any missing forms before relying on it.</p>'+scope};
    answers.finish={title:'Preparing your private 1040',html:'<p>Use your own entries to add SSNs, IP PINs and optional refund bank details in the private window. The saved PDF is unencrypted. Keep it private. Never mail a copy marked for review or a draft. Paperly does not e-file.</p>'+scope};
  }
  if(planningYear(y)){
    answers.review={title:'How does planning work?',html:`<p>Paperly subtracts your chosen deduction from wages and taxable interest, then applies the ${irs(annual[rateYear(y)].source,rateYear(y)+' IRS rate schedules')} directly. Projections hold those brackets and basic standard deductions fixed until newer rates are verified.</p>
      <p>Actual rates and deductions may change. Credits, other taxes and penalties are excluded. Use the worksheet for planning only.</p>`};
    answers.finish={title:'How do I save my estimate?',html:'<p>Choose <strong>Save worksheet</strong> to download a one-page PDF or <strong>Preview and print</strong> to print it. This worksheet cannot be filed.</p>'+answers.review.html};
  }
  return Object.hasOwn(answers, page) ? answers[page] : answers.review;
}
