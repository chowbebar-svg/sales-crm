// Message Generator Utility
import { getFullName, getCompany, getDealValue, getStatus } from './aiGenerator';

export const detectEmail = (customer, headers) => {
    if (!customer || !headers) return "";
    const emailHeader = headers.find(h => {
        const l = h.toLowerCase();
        return l === 'email' || l.includes('e-mail') || l.includes('email') || l.includes('mail');
    });
    return emailHeader ? String(customer[emailHeader] || '').trim() : "";
};

export const detectPhone = (customer, headers) => {
    if (!customer || !headers) return "";
    const phoneHeader = headers.find(h => {
        const l = h.toLowerCase();
        return l === 'phone' || l.includes('tel') || l.includes('mobile') || l.includes('whatsapp') || l.includes('contact');
    });
    return phoneHeader ? String(customer[phoneHeader] || '').replace(/[^0-9+]/g, '') : "";
};

export const generateCustomerMessage = (type, customer, headers, role, senderName = '') => {
    if (!customer || !headers) return "";

    const nameVal = getFullName(customer, headers);
    const companyVal = getCompany(customer, headers);
    const dealValue = getDealValue(customer, headers);
    const status = getStatus(customer, headers);

    const name = nameVal !== "Client" ? nameVal : "";
    const company = companyVal !== "N/A" ? companyVal : "";
    const deal = dealValue > 0 ? `$${dealValue.toLocaleString()}` : "";
    const signer = String(senderName || '').trim() || '[Your Name]';

    // Custom non-empty headers lists
    const contextNotes = [];
    headers.forEach(h => {
        const val = String(customer[h] || '').trim();
        if (val && !['name', 'email', 'phone', 'company', 'id', 'status', 'stage'].some(k => h.toLowerCase().includes(k))) {
            contextNotes.push({ header: h, value: val });
        }
    });

    const mentionItems = contextNotes.slice(0, 2).map(item => `your specified ${item.header} (${item.value})`).join(" and ");

    let greeting = "Hello,";
    if (name) {
        greeting = `Dear ${name},`;
    }

    let signature = `\n\nBest regards,\n\n${signer}\nApexFlow CRM Team`;
    if (role === 'sales_rep') {
        signature = `\n\nBest,\n\n${signer}\nSales Development Representative`;
    } else if (role === 'account_executive') {
        signature = `\n\nBest regards,\n\n${signer}\nAccount Executive`;
    } else if (role === 'sales_director') {
        signature = `\n\nSincerely,\n\n${signer}\nDirector of Global Sales`;
    }

    switch (type) {
        case 'whatsapp': {
            const salutation = name ? `Hi ${name}` : "Hello";
            const coRef = company ? ` at ${company}` : "";
            const fact = contextNotes.length > 0 ? `Regarding the ${contextNotes[0].header}: ${contextNotes[0].value}.` : "";
            return `${salutation}, hope you're having a productive day. I wanted to touch base regarding your profile${coRef}. ${fact} Would you be open to a quick 5-minute call tomorrow afternoon to discuss how we can support you?\n\n— ${signer}`;
        }

        case 'email': {
            const subject = company ? `Tailored Solutions for new workflows at ${company}` : "A quick note from ApexFlow";
            const body = `${greeting}\n\nI hope this message finds you well. I'm reaching out from ApexFlow. I was reviewing the client records in our portal${company ? ` for ${company}` : ''} and noticed your active record status is listed as "${status}".\n\n` +
                (contextNotes.length > 0 ? `I noticed several specific points in your profile, notably ${mentionItems}. Based on this, our operations framework can directly integrate with your systems to yield high-efficiency outcomes.\n\n` : "") +
                (deal ? `Evaluating your potential contract value of ${deal}, we are keen to discuss custom corporate licensing schedules that align with your operational roadmap.\n\n` : "") +
                `Could we schedule a brief 10-minute introduction call next Wednesday morning to share how we work? Let me know if that scales for you.${signature}`;
            return `Subject: ${subject}\n\n${body}`;
        }

        case 'follow-up': {
            const subject = "Next steps - ApexFlow Check-in";
            const salutation = name ? `Hi ${name}` : "Hello";
            const coRef = company ? ` with the team at ${company}` : "";
            const dealRef = deal ? ` in regards to the ${deal} contract value` : "";
            const checkIn = contextNotes.length > 0 ? ` I wanted to check if there are any updates regarding ${contextNotes[0].header} (${contextNotes[0].value}).` : " I wanted to check if you had any questions on the workflow structures we shared.";

            const body = `${salutation},\n\nHope you're having a great week. Just checking in${coRef}${dealRef}.${checkIn}\n\nPlease let me know if there's any auxiliary documentation you need from our end to help with your review. Let us know when you would like to follow up.${signature}`;
            return `Subject: ${subject}\n\n${body}`;
        }

        case 'meeting-reminder': {
            const salutation = name ? `Hi ${name}` : "Hi there";
            const ref = company ? ` and ${company}` : "";
            const topic = contextNotes.length > 0 ? ` to walk through details concerning ${contextNotes[0].header}` : "";
            return `${salutation}, quick note to confirm our meeting scheduled for tomorrow. We are excited to sync with you${ref}${topic}. I will share the calendar link 15 minutes before the start time. See you then!\n\n— ${signer}`;
        }

        case 'proposal-reminder': {
            const subject = company ? `Proposal Review - ${company} & ApexFlow` : "Proposal Follow-up & Review";
            const checkDetails = deal ? ` regarding the pending contract val of ${deal}` : "";
            const body = `${greeting}\n\nI hope you are well. Just a quick reminder that we shared our comprehensive proposal${checkDetails}.\n\nIf you have any feedback or require structural adjustments to the pricing modules, we are more than happy to align. Are you open for a brief 10-minute sync this Friday morning to go over any questions?${signature}`;
            return `Subject: ${subject}\n\n${body}`;
        }

        case 'thank-you': {
            const salutation = name ? `Dear ${name}` : "Hello";
            const body = `${salutation},\n\nThank you so much for the opportunity to discuss your business requirements and review details${company ? ` for ${company}` : ""}. I enjoyed learning more about your setup.\n\nWe have updated our internal tracker with the context inputs you provided. We look forward to working closely on the next steps.${signature}`;
            return `Subject: Thank you for your time\n\n${body}`;
        }

        case 'cold-outreach': {
            const subject = company ? `Unlocking new processes at ${company}` : "Potential operations collaboration";
            const point = contextNotes.length > 0 ? ` I specifically noted your record entries regarding ${contextNotes[0].header} (${contextNotes[0].value}).` : "";
            const body = `${greeting}\n\nI was looking into leaders in your space and noticed your work. I wanted to reach out to see how your team handles scaling. \n\nWe build custom solutions for businesses, specializing in automation and data sync.${point}\n\nWould you be open to a 10-minute introductory call next Tuesday at 2 PM to explore potential synergies?${signature}`;
            return `Subject: ${subject}\n\n${body}`;
        }

        case 're-engagement': {
            const subject = "Reconnecting with ApexFlow";
            const coRef = company ? ` at ${company}` : "";
            const detailPoint = contextNotes.length > 0 ? `I'd love to share some of our recent product updates specifically addressing common challenges around ${contextNotes[0].header}.` : "I'd love to share some of our recent system enhancements and see if we can align on goals for this quarter.";
            const body = `${greeting}\n\nI hope your week is off to a great start. It has been a little while since we last synced regarding your profile${coRef}.\n\n${detailPoint}\n\nDo you have a few minutes for a brief call next Thursday to reconnect?${signature}`;
            return `Subject: ${subject}\n\n${body}`;
        }

        default:
            return "";
    }
};

/** Resolve display name for message signatures from the logged-in user */
export function resolveSenderName(currentUserProfile, currentUser) {
    return (
        currentUserProfile?.displayName ||
        currentUser?.displayName ||
        currentUserProfile?.email ||
        currentUser?.email ||
        ''
    );
}

/**
 * Apply a user-defined template with placeholders:
 * {{name}} {{company}} {{email}} {{phone}} {{sender}} {{status}} {{deal}}
 */
export function applyCustomMailTemplate(template, customer, headers, senderName = '') {
    if (!template) return '';

    const nameVal = customer && headers ? getFullName(customer, headers) : '';
    const companyVal = customer && headers ? getCompany(customer, headers) : '';
    const dealValue = customer && headers ? getDealValue(customer, headers) : 0;
    const status = customer && headers ? getStatus(customer, headers) : '';
    const email = customer && headers ? detectEmail(customer, headers) : '';
    const phone = customer && headers ? detectPhone(customer, headers) : '';

    const name = nameVal && nameVal !== 'Client' ? nameVal : '';
    const company = companyVal && companyVal !== 'N/A' ? companyVal : '';
    const deal = dealValue > 0 ? `$${dealValue.toLocaleString()}` : '';
    const signer = String(senderName || '').trim() || '[Your Name]';

    const vars = {
        name,
        company,
        email,
        phone,
        sender: signer,
        status: status || '',
        deal,
        'your name': signer,
        'Your Name': signer
    };

    const replaceVars = (text) =>
        String(text || '').replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, key) => {
            const k = String(key).trim();
            if (vars[k] != null) return vars[k];
            const lower = k.toLowerCase();
            if (vars[lower] != null) return vars[lower];
            return '';
        });

    const subject = replaceVars(template.subject || '').trim();
    const body = replaceVars(template.body || '').trim();

    if (template.channel === 'whatsapp') {
        return body;
    }

    if (subject) {
        return `Subject: ${subject}\n\n${body}`;
    }
    return body;
}

/** Built-in templates shown in Mail Templates manager (editable overrides saved per user) */
export const BUILTIN_MAIL_TEMPLATES = [
    {
        id: 'builtin_email',
        builtinKey: 'email',
        label: 'Email',
        channel: 'email',
        subject: 'A quick note from ApexFlow',
        body: `Dear {{name}},\n\nI hope this message finds you well. I'm reaching out from ApexFlow regarding {{company}}.\n\nCould we schedule a brief introduction call to share how we work?\n\nBest regards,\n\n{{sender}}`,
        isBuiltin: true
    },
    {
        id: 'builtin_whatsapp',
        builtinKey: 'whatsapp',
        label: 'WhatsApp',
        channel: 'whatsapp',
        subject: '',
        body: `Hi {{name}}, hope you're having a productive day. I wanted to touch base regarding {{company}}. Would you be open to a quick call?\n\n— {{sender}}`,
        isBuiltin: true
    },
    {
        id: 'builtin_follow-up',
        builtinKey: 'follow-up',
        label: 'Follow-up',
        channel: 'email',
        subject: 'Next steps - ApexFlow Check-in',
        body: `Hi {{name}},\n\nHope you're having a great week. Just checking in with the team at {{company}}.\n\nPlease let me know if you have any questions.\n\nBest regards,\n\n{{sender}}`,
        isBuiltin: true
    },
    {
        id: 'builtin_meeting-reminder',
        builtinKey: 'meeting-reminder',
        label: 'Meeting',
        channel: 'whatsapp',
        subject: '',
        body: `Hi {{name}}, quick note to confirm our meeting. We are excited to sync with you{{company}}. See you then!\n\n— {{sender}}`,
        isBuiltin: true
    },
    {
        id: 'builtin_proposal-reminder',
        builtinKey: 'proposal-reminder',
        label: 'Proposal',
        channel: 'email',
        subject: 'Proposal Follow-up & Review',
        body: `Dear {{name}},\n\nJust a quick reminder that we shared our proposal for {{company}}.\n\nAre you open for a brief sync to go over any questions?\n\nBest regards,\n\n{{sender}}`,
        isBuiltin: true
    },
    {
        id: 'builtin_thank-you',
        builtinKey: 'thank-you',
        label: 'Thank You',
        channel: 'email',
        subject: 'Thank you for your time',
        body: `Dear {{name}},\n\nThank you for the opportunity to discuss your requirements{{company}}.\n\nWe look forward to the next steps.\n\nBest regards,\n\n{{sender}}`,
        isBuiltin: true
    },
    {
        id: 'builtin_cold-outreach',
        builtinKey: 'cold-outreach',
        label: 'Cold Pitch',
        channel: 'email',
        subject: 'Potential operations collaboration',
        body: `Dear {{name}},\n\nI was looking into leaders in your space and noticed your work at {{company}}.\n\nWould you be open to a short introductory call?\n\nBest regards,\n\n{{sender}}`,
        isBuiltin: true
    },
    {
        id: 'builtin_re-engagement',
        builtinKey: 're-engagement',
        label: 'Re-engage',
        channel: 'email',
        subject: 'Reconnecting with ApexFlow',
        body: `Dear {{name}},\n\nIt has been a little while since we last synced regarding {{company}}.\n\nDo you have a few minutes to reconnect?\n\nBest regards,\n\n{{sender}}`,
        isBuiltin: true
    }
];

export function isBuiltinTemplateId(id) {
    return String(id || '').startsWith('builtin_');
}

/** Merge built-in defaults with user saved overrides + extra custom templates */
export function mergeTemplatesForEditor(userTemplates = []) {
    const user = Array.isArray(userTemplates) ? userTemplates : [];
    const builtins = BUILTIN_MAIL_TEMPLATES.map((b) => {
        const override = user.find((t) => t.id === b.id || t.builtinKey === b.builtinKey);
        if (!override) return { ...b };
        return {
            ...b,
            ...override,
            id: b.id,
            builtinKey: b.builtinKey,
            label: override.label || b.label,
            isBuiltin: true,
            isOverride: true
        };
    });
    const customOnly = user.filter(
        (t) => !isBuiltinTemplateId(t.id) && !t.builtinKey && !BUILTIN_MAIL_TEMPLATES.some((b) => b.id === t.id)
    );
    return [...builtins, ...customOnly];
}

/** Built-in or custom (type = custom:{id}) */
export function generateMessage(type, customer, headers, role, senderName, customTemplates = []) {
    if (String(type || '').startsWith('custom:')) {
        const id = String(type).slice(7);
        const tpl = (customTemplates || []).find((t) => t.id === id);
        if (!tpl) return '';
        return applyCustomMailTemplate(tpl, customer, headers, senderName);
    }

    // Prefer user-edited built-in override when present
    const override = (customTemplates || []).find(
        (t) => t.id === `builtin_${type}` || t.builtinKey === type
    );
    if (override && (String(override.body || '').trim() || String(override.subject || '').trim())) {
        return applyCustomMailTemplate(override, customer, headers, senderName);
    }

    return generateCustomerMessage(type, customer, headers, role, senderName);
}

export const BUILTIN_TEMPLATE_BUTTONS = [
    { type: 'email', label: 'Email', kind: 'builtin' },
    { type: 'whatsapp', label: 'WhatsApp', kind: 'builtin' },
    { type: 'follow-up', label: 'Follow-up', kind: 'builtin' },
    { type: 'meeting-reminder', label: 'Meeting', kind: 'builtin' },
    { type: 'proposal-reminder', label: 'Proposal', kind: 'builtin' },
    { type: 'thank-you', label: 'Thank You', kind: 'builtin' },
    { type: 'cold-outreach', label: 'Cold Pitch', kind: 'builtin' },
    { type: 're-engagement', label: 'Re-engage', kind: 'builtin' }
];

