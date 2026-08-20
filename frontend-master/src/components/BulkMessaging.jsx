import React, { useState, useEffect } from 'react';
import { Mail, MessageSquare, Copy, Users, AlertCircle } from 'lucide-react';
import { generateMessage, detectEmail, detectPhone, resolveSenderName } from '../utils/messageGenerator';
import { getFullName, getCompany } from '../utils/aiGenerator';
import { isSmtpConfigured, smtpMissingMessage } from '../utils/smtp';
import { sendEmailApiUrl } from '../utils/api';
import { db } from '../utils/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { logActivity } from '../utils/firestoreData';

export default function BulkMessaging({
    records,
    headers,
    selectedIds,
    role,
    onTriggerToast,
    onLogNote,
    smtpSettings,
    onOutboxUpdate,
    currentUser,
    currentUserProfile,
    activeUploadId,
    fileName,
    customTemplates = []
}) {
    const [activeTemplate, setActiveTemplate] = useState('email');
    const [customDrafts, setCustomDrafts] = useState({});

    const selectedRecords = records.filter((r) => selectedIds.includes(r.id));

    const senderName = resolveSenderName(currentUserProfile, currentUser);

    useEffect(() => {
        const drafts = {};
        selectedRecords.forEach((r) => {
            drafts[r.id] = generateMessage(activeTemplate, r, headers, role, senderName, customTemplates);
        });
        setCustomDrafts(drafts);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedIds, activeTemplate, role, headers, senderName, customTemplates]);

    const handleTextChange = (id, val) => {
        setCustomDrafts((prev) => ({ ...prev, [id]: val }));
    };

    const handleCopySingle = (id) => {
        const txt = customDrafts[id] || '';
        navigator.clipboard.writeText(txt);
        onTriggerToast('Message copied to clipboard!', 'success');
    };

    const logToOutbox = async (r, { to, channel, subject, body }) => {
        await addDoc(collection(db, 'mail'), {
            to,
            customerId: r.id,
            customerName: getFullName(r, headers),
            channel,
            source: 'bulk',
            uploadId: activeUploadId || null,
            fileName: fileName || null,
            message: { subject, text: body },
            status: 'sent',
            sentByUid: currentUser?.uid || null,
            sentByEmail: currentUser?.email || currentUserProfile?.email || null,
            sentByName: currentUserProfile?.displayName || currentUser?.displayName || null,
            createdAt: serverTimestamp()
        });
        await logActivity({
            type: 'mail_sent',
            uid: currentUser?.uid,
            email: currentUser?.email,
            meta: {
                to,
                channel,
                subject,
                customerId: r.id,
                source: 'bulk',
                uploadId: activeUploadId || null,
                fileName: fileName || null
            }
        });
        if (typeof onOutboxUpdate === 'function') onOutboxUpdate();
    };

    const handleSendSingle = async (id, r) => {
        const emailVal = detectEmail(r, headers);
        const phoneVal = detectPhone(r, headers);
        const composedText = customDrafts[id] || '';

        let subject = 'Campaign Outreach';
        let body = composedText;

        if (composedText.startsWith('Subject:')) {
            const parts = composedText.split('\n\n');
            subject = parts[0].replace('Subject:', '').trim();
            body = parts.slice(1).join('\n\n');
        }

        if (
            activeTemplate === 'whatsapp' ||
            activeTemplate === 'meeting-reminder' ||
            (activeTemplate === 'thank-you' && !emailVal)
        ) {
            const cleanPhone = phoneVal || '';
            const waUrl = `https://wa.me/${cleanPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(body)}`;
            window.open(waUrl, '_blank');
            onTriggerToast(phoneVal ? 'Opening WhatsApp...' : 'WhatsApp text copied (no phone number row)', 'info');
            if (onLogNote) onLogNote(r.id, `Sent Bulk WhatsApp: ${subject}`);
            try {
                await logToOutbox(r, { to: phoneVal || 'whatsapp', channel: 'whatsapp', subject, body });
            } catch (e) {
                console.error('Outbox log error', e);
            }
            return;
        }

        if (!emailVal) {
            onTriggerToast('Cannot send email: No valid email cell found (marked as attempted for UI).', 'warning');
            if (onLogNote) onLogNote(r.id, `Sent Bulk Email (Simulation - No Email): ${subject}`);
            return;
        }

        // Always send with THIS logged-in employee's SMTP only
        const smtp =
            (currentUserProfile?.smtp && isSmtpConfigured(currentUserProfile.smtp)
                ? currentUserProfile.smtp
                : null) ||
            (isSmtpConfigured(smtpSettings) ? smtpSettings : null);

        if (!smtp || !isSmtpConfigured(smtp)) {
            onTriggerToast(smtpMissingMessage(), 'danger');
            return;
        }

        try {
            onTriggerToast('Sending email via local backend...', 'info');
            const res = await fetch(sendEmailApiUrl(), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ to: emailVal, subject, body, smtp })
            });

            const data = await res.json().catch(() => ({}));
            if (data.success) {
                onTriggerToast('Email dispatched successfully!', 'success');
                if (onLogNote) onLogNote(r.id, `Sent Bulk Email via Local Backend: ${subject}`);
                try {
                    await logToOutbox(r, { to: emailVal, channel: 'email', subject, body });
                } catch (e) {
                    console.error('Outbox log error', e);
                }
                if (data.previewUrl) window.open(data.previewUrl, '_blank');
            } else {
                onTriggerToast('Send failed: ' + (data.error || `HTTP ${res.status}`), 'warning');
                if (onLogNote) onLogNote(r.id, `Sent Bulk Email (Failed): ${subject}`);
            }
        } catch (error) {
            console.error('Local backend error:', error);
            onTriggerToast('Failed to connect to local backend (marked for UI).', 'warning');
            if (onLogNote) onLogNote(r.id, `Sent Bulk Email (Simulation): ${subject}`);
        }
    };

    const handleSendAll = () => {
        if (selectedRecords.length === 0) return;
        onTriggerToast(`Triggering bulk pipeline outreach for ${selectedRecords.length} items...`, 'info');
        selectedRecords.forEach((r, idx) => {
            setTimeout(() => handleSendSingle(r.id, r), idx * 400);
        });
    };

    if (selectedRecords.length === 0) {
        return (
            <div className="no-selection-state" style={{ maxWidth: '600px', margin: '40px auto' }}>
                <AlertCircle size={40} className="text-muted" style={{ marginBottom: '16px' }} />
                <h3>Bulk Communication Dashboard</h3>
                <p style={{ marginTop: '12px', fontSize: '14px', lineHeight: '1.45' }}>
                    No contacts are currently selected. Go back to the Directory tab, check the selectors beside the customer list names, and open this section to review tailored outreach letters.
                </p>
            </div>
        );
    }

    return (
        <div className="bulk-board">
            <div className="group-card">
                <div className="group-card-header" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Users size={16} className="text-muted" />
                        <span style={{ fontWeight: '700' }}>Bulk Outbox Manager ({selectedRecords.length} target customers)</span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <select
                            value={activeTemplate}
                            onChange={(e) => setActiveTemplate(e.target.value)}
                            style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-heading)' }}
                        >
                            <option value="email">Email Pitch</option>
                            <option value="whatsapp">WhatsApp</option>
                            <option value="follow-up">Follow-up</option>
                            <option value="cold-outreach">Cold Pitch</option>
                            <option value="re-engagement">Re-engage</option>
                            {(customTemplates || []).map((t) => (
                                <option key={t.id} value={`custom:${t.id}`}>
                                    {t.label} (custom)
                                </option>
                            ))}
                        </select>
                        <button className="btn-primary" onClick={handleSendAll} style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                            <Mail size={14} />
                            <span>Email to Selected</span>
                        </button>
                    </div>
                </div>
                <div style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--text-muted)' }}>
                    Each message below is dynamically compiled from the record row. Edit before dispatching.
                </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }}>
                {selectedRecords.map((r) => {
                    const email = detectEmail(r, headers);
                    const phone = detectPhone(r, headers);
                    return (
                        <div key={r.id} className="group-card">
                            <div className="group-card-header" style={{ justifyContent: 'space-between' }}>
                                <div>
                                    <strong>{getFullName(r, headers)}</strong>
                                    <span style={{ marginLeft: '8px', color: 'var(--text-muted)', fontSize: '12px' }}>
                                        {getCompany(r, headers)}
                                    </span>
                                </div>
                                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                    <span>{email || 'No Email'}</span>
                                    {phone ? <span> · {phone}</span> : null}
                                </div>
                            </div>
                            <div style={{ padding: '16px' }}>
                                <textarea
                                    value={customDrafts[r.id] || ''}
                                    onChange={(e) => handleTextChange(r.id, e.target.value)}
                                    style={{
                                        width: '100%',
                                        minHeight: '140px',
                                        padding: '12px',
                                        borderRadius: '8px',
                                        border: '1px solid var(--border-color)',
                                        background: 'var(--bg-app)',
                                        color: 'var(--text-heading)',
                                        fontSize: '13px',
                                        lineHeight: 1.45
                                    }}
                                />
                                <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                                    <button className="btn-secondary" onClick={() => handleCopySingle(r.id)} style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                                        <Copy size={14} /> Copy
                                    </button>
                                    <button
                                        className="btn-primary"
                                        onClick={() => handleSendSingle(r.id, r)}
                                        style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', backgroundColor: '#10b981' }}
                                    >
                                        <MessageSquare size={14} /> Send
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
