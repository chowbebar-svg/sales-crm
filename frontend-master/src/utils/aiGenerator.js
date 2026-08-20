// AI Sales Assistant Data Generator

export const getFullName = (customer, headers) => {
  if (!customer || !headers) return "Client";

  const firstH = headers.find(h => {
    const l = h.toLowerCase().replace(/\s+/g, '');
    return l === 'firstname' || l === 'first_name' || l === 'fname';
  });
  const lastH = headers.find(h => {
    const l = h.toLowerCase().replace(/\s+/g, '');
    return l === 'lastname' || l === 'last_name' || l === 'lname' || l === 'surname';
  });
  if (firstH || lastH) {
    const combined = `${customer[firstH] || ''} ${customer[lastH] || ''}`.trim();
    if (combined) return combined;
  }

  const nameHeader = headers.find(h => {
    const l = h.toLowerCase();
    return l === 'name' || l === 'full name' || l.includes('name') || l.includes('contact') || l.includes('person') || l.includes('representative');
  });
  return nameHeader ? String(customer[nameHeader]).trim() : "Client";
};

export const getCompany = (customer, headers) => {
  if (!customer || !headers) return "N/A";
  const companyHeader = headers.find(h => {
    const l = h.toLowerCase();
    return l === 'company' || l === 'organization' || l.includes('company') || l.includes('corporation') || l.includes('employer') || l.includes('firm');
  });
  return companyHeader ? String(customer[companyHeader]).trim() : "N/A";
};

export const getDealValue = (customer, headers) => {
  if (!customer || !headers) return 0;
  const valHeader = headers.find(h => {
    const l = h.toLowerCase();
    return l === 'value' || l === 'amount' || l === 'deal value' || l.includes('budget') || l.includes('deal') || l.includes('price') || l.includes('worth') || l.includes('revenue');
  });
  if (!valHeader) return 0;
  const rawVal = String(customer[valHeader]).replace(/[^0-9.]/g, '');
  const num = parseFloat(rawVal);
  return isNaN(num) ? 0 : num;
};

export const getStatus = (customer, headers) => {
  if (!customer || !headers) return "Active";
  const statusHeader = headers.find(h => {
    const l = h.toLowerCase();
    return l === 'status' || l === 'stage' || l.includes('status') || l.includes('stage') || l.includes('state') || l.includes('phase');
  });
  return statusHeader ? String(customer[statusHeader]).trim() : "Active";
};

export const generateAISalesAssistantData = (customer, headers, role) => {
  if (!customer || !headers) return null;

  const name = getFullName(customer, headers);
  const company = getCompany(customer, headers);
  const dealValue = getDealValue(customer, headers);
  const status = getStatus(customer, headers);

  // Analyze missing information
  const missingInformation = headers.filter(h => !customer[h] || String(customer[h]).trim() === "");

  // Assess Buying Intent (0 - 100)
  let intentScore = 45; // base
  const statusLower = status.toLowerCase();
  
  if (statusLower.includes('won') || statusLower.includes('closed won') || statusLower.includes('success')) {
    intentScore = 100;
  } else if (statusLower.includes('interested') || statusLower.includes('meeting') || statusLower.includes('demo') || statusLower.includes('warm')) {
    intentScore = 85;
  } else if (statusLower.includes('qualified') || statusLower.includes('mql') || statusLower.includes('prospect')) {
    intentScore = 70;
  } else if (statusLower.includes('lost') || statusLower.includes('closed lost') || statusLower.includes('fail') || statusLower.includes('trash')) {
    intentScore = 5;
  } else if (statusLower.includes('follow') || statusLower.includes('pending')) {
    intentScore = 60;
  }
  
  if (dealValue > 100000) intentScore += 10;
  if (dealValue > 50000) intentScore += 5;
  if (missingInformation.length === 0) intentScore += 5;
  intentScore = Math.min(Math.max(intentScore, 0), 100);

  // Assess Lead Quality (A, B, C, D)
  let qualityScore = 50;
  if (customer[headers.find(h => h.toLowerCase().includes('email'))]) qualityScore += 20;
  if (customer[headers.find(h => h.toLowerCase().includes('phone'))]) qualityScore += 15;
  if (company !== 'N/A') qualityScore += 15;
  if (missingInformation.length / headers.length < 0.2) qualityScore += 15;
  
  let leadQuality = "B";
  if (qualityScore >= 80) leadQuality = "A (Highly Qualified)";
  else if (qualityScore >= 60) leadQuality = "B (Qualified)";
  else if (qualityScore >= 40) leadQuality = "C (Unverified)";
  else leadQuality = "D (Low Engagement)";

  // Persona adjustments based on role
  let roleTitle = "Sales Executive";
  let focusMessage = "closing timeline and security parameters.";
  if (role === 'sales_rep') {
    roleTitle = "Sales Development Rep (SDR)";
    focusMessage = "securing a 15-minute briefing session.";
  } else if (role === 'sales_director') {
    roleTitle = "Sales Director";
    focusMessage = "long-term strategic partnership and multi-year renewals.";
  }

  // Generate dynamic custom cards fields grouping
  const customFieldsCount = headers.length - 4;

  // AI-generated summary
  const summary = `${name} is currently a lead listed under "${status}" stage, representing ${company !== 'N/A' ? company : 'an independent provider'}. ` +
    (dealValue > 0 ? `The deal size is estimated at $${dealValue.toLocaleString()}, representing a high-priority account. ` : '') +
    (customer[headers.find(h => h.toLowerCase().includes('source'))] ? `Acquired through ${customer[headers.find(h => h.toLowerCase().includes('source'))]}. ` : '') +
    `Analyzing all ${headers.length} spreadsheet attributes shows stable communication signals. As a ${roleTitle}, the primary goal is aligned on ${focusMessage}`;

  // Next Best Action
  const nextBestAction = `Initiate cold sync targeting ${name}'s specific profile. ` + 
    `Focus discussion around resolving the empty ${missingInformation[0] || 'details'} gap while pitching core benefits.`;

  // Objection Prediction
  let objectionPrediction = `Given their status categorized as "${status}", they may raise onboarding resources questions. `;
  if (dealValue > 80000) {
    objectionPrediction += `With a deal value of $${dealValue.toLocaleString()}, budget validation barriers and complex multi-stakeholder procurement reviews are expected.`;
  } else {
    objectionPrediction += `They may raise objections regarding ROI guarantees and product ease-of-use relative to their current legacy software configurations.`;
  }

  // Recommended Pitch
  const recommendedPitch = `"We've helped similar businesses streamline their operational processes. I saw you were exploring solutions, and wanted to lay out how we can specifically help ${company || 'your team'} target gaps in ${missingInformation[1] || 'billing & logistics'}."`;

  // AI Insights Custom Array
  const aiInsights = [
    `Context check: ${headers.length} attributes detected dynamically from source spreadsheet.`,
    `Business scale: ${company !== 'N/A' ? `Affiliated with ${company}` : 'Independent company client profile'}.`,
    dealValue > 0 ? `Significant market revenue scale: current pipeline contract size stands at $${dealValue.toLocaleString()}.` : 'Potential pipeline expansion candidate: No numerical contract size listed in Excel database yet.',
    `Data Health: ${missingInformation.length} fields are blank out of total ${headers.length} schema headers.`
  ];

  // Follow-up Suggestions
  const followUpSuggestions = [
    `Send direct calendar link via email detailing specific alignment points.`,
    `Schedule check-in for next Tuesday highlighting recent platform upgrades.`
  ];

  return {
    summary,
    buyingIntent: intentScore,
    leadQuality,
    aiInsights,
    nextBestAction,
    followUpSuggestions,
    missingInformation,
    objectionPrediction,
    recommendedPitch
  };
};
