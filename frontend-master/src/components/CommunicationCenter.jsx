import React, { useState, useEffect, useMemo } from 'react';
import { MessageSquare, Mail, Copy, Calendar, CheckSquare, Smile, Gift, Layers, FileText } from 'lucide-react';
import { generateMessage, detectEmail, detectPhone, resolveSenderName } from '../utils/messageGenerator';
import { getFullName } from '../utils/aiGenerator';
import { isSmtpConfigured, smtpMissingMessage } from '../utils/smtp';
import { sendEmailApiUrl } from '../utils/api';
import { db } from '../utils/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { logActivity } from '../utils/firestoreData';

const BUILTIN_ICONS = {
    email: <Mail size={16} />,
    whatsapp: <MessageSquare size={16} />,
    'follow-up': <Layers size={16} />,
    'meeting-reminder': <Calendar size={16} />,
    'proposal-reminder': <CheckSquare size={16} />,
    'thank-you': <Smile size={16} />,
    'cold-outreach': <Gift size={16} />,
    're-engagement': <Layers size={16} />
};

export default function CommunicationCenter({
    customer,
    headers,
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
    const [activeMsgType, setActiveMsgType] = useState('email');
    const [composedText, setComposedText] = useState('');

    const emailVal = detectEmail(customer, headers);
    const phoneVal = detectPhone(customer, headers);

    const senderName = resolveSenderName(currentUserProfile, currentUser);

    const resolvedTemplates = useMemo(() => {
        const fromProp = Array.isArray(customTemplates) ? customTemplates : [];
        if (fromProp.length) return fromProp;
        const fromProfile = currentUserProfile?.mailTemplates;
        return Array.isArray(fromProfile) ? fromProfile : [];
    }, [customTemplates, currentUserProfile?.mailTemplates]);

    const builtinButtons = useMemo(
        () =>
            [
                { type: 'email', label: 'Email' },
                { type: 'whatsapp', label: 'WhatsApp' },
                { type: 'follow-up', label: 'Follow-up' },
                { type: 'meeting-reminder', label: 'Meeting' },
                { type: 'proposal-reminder', label: 'Proposal' },
                { type: 'thank-you', label: 'Thank You' },
                { type: 'cold-outreach', label: 'Cold Pitch' },
                { type: 're-engagement', label: 'Re-engage' }
            ].map((b) => ({ ...b, icon: BUILTIN_ICONS[b.type] })),
        []
    );

    const customButtons = useMemo(
        () =>
            resolvedTemplates.map((t) => ({
                type: `custom:${t.id}`,
                label: t.label || 'Custom',
                icon: <FileText size={16} />,
                custom: true
            })),
        [resolvedTemplates]
    );

    const handleGenerate = (type) => {
        setActiveMsgType(type);
        const msg = generateMessage(type, customer, headers, role, senderName, resolvedTemplates);
        setComposedText(msg || '');
    };

    useEffect(() => {
        if (!customer || !headers?.length) {
            setComposedText('');
            return;
        }
        const msg = generateMessage(activeMsgType || 'email', customer, headers, role, senderName, resolvedTemplates);
        setComposedText(msg || '');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [customer, headers, role, senderName, resolvedTemplates]);

    const handleCopy = () => {
        if (!composedText) {
            onTriggerToast('Nothing to copy — pick a template first.', 'warning');
            return;
        }
        navigator.clipboard.writeText(composedText);
        onTriggerToast('Message copied to clipboard!', 'success');
    };

    const logToOutbox = async ({ to, channel, subject, body }) => {
        await addDoc(collection(db, 'mail'), {
            to,
            customerId: customer?.id ?? null,
            customerName: getFullName(customer, headers),
            channel,
            source: 'crm',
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
                customerId: customer?.id,
                source: 'crm',
                uploadId: activeUploadId || null,
                fileName: fileName || null
            }
        });
        if (typeof onOutboxUpdate === 'function') onOutboxUpdate();
    };

    const handleSend = async (overrideChannel) => {
        if (!composedText.trim()) {
            onTriggerToast('Draft is empty. Select a template to generate a message.', 'warning');
            return;
        }

        let subject = 'Outreach Message';
        let body = composedText;

        if (composedText.startsWith('Subject:')) {
            const parts = composedText.split('\n\n');
            subject = parts[0].replace('Subject:', '').trim();
            body = parts.slice(1).join('\n\n');
        }

                const channel = overrideChannel || (
            String(activeMsgType).startsWith('custom:')
                ? (resolvedTemplates.find((t) => `custom:${t.id}` === activeMsgType)?.channel || 'email')
                : activeMsgType
        );

        if (channel === 'whatsapp') {
            const cleanPhone = phoneVal || '';
            const waUrl = `https://wa.me/${cleanPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(body)}`;
            window.open(waUrl, '_blank');
            onTriggerToast(
                phoneVal ? 'Opening WhatsApp template...' : 'WhatsApp text copied (no phone number row detected)',
                'info'
            );
            if (onLogNote && customer) onLogNote(customer.id, `Sent WhatsApp: ${subject}`);
            try {
                await logToOutbox({ to: phoneVal || 'whatsapp', channel: 'whatsapp', subject, body });
            } catch (e) {
                console.error('Outbox log error', e);
            }
            return;
        }

        if (!emailVal) {
            onTriggerToast('Cannot send email: No valid email cell found on row.', 'danger');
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
                if (onLogNote && customer) onLogNote(customer.id, `Sent Email via Local Backend: ${subject}`);
                try {
                    await logToOutbox({ to: emailVal, channel: 'email', subject, body });
                } catch (e) {
                    console.error('Outbox log error', e);
                }
                if (data.previewUrl) window.open(data.previewUrl, '_blank');
            } else {
                onTriggerToast('Send failed: ' + (data.error || `HTTP ${res.status}`), 'danger');
            }
        } catch (error) {
            console.error('Local backend error:', error);
            onTriggerToast('Failed to connect to local backend (is it running on :3001?).', 'danger');
        }
    };

    return (
        <div className="drawer-container" style={{ height: 'auto', flexShrink: 0, gap: '20px' }}>
            <div className="group-card">
                <div className="group-card-header">
                    <MessageSquare size={14} className="text-muted" />
                    <span>Select Communication Action Template</span>
                </div>
                <div className="comm-grid">
                    {builtinButtons.map((btn) => (
                        <button
                            key={btn.type}
                            type="button"
                            className={`btn-comm ${activeMsgType === btn.type ? 'active' : ''}`}
                            onClick={() => handleGenerate(btn.type)}
                        >
                            {btn.icon}
                            <span style={{ marginTop: '2px' }}>{btn.label}</span>
                        </button>
                    ))}
                </div>

                <div
                    style={{
                        padding: '10px 12px 6px',
                        borderTop: '1px solid var(--border-light)',
                        fontSize: 12,
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                    }}
                >
                    Your templates ({customButtons.length})
                </div>
                {customButtons.length === 0 ? (
                    <div style={{ padding: '8px 12px 14px', fontSize: 13, color: 'var(--text-muted)' }}>
                        No custom templates yet. Add them in Settings → Mail Templates.
                    </div>
                ) : (
                    <div className="comm-grid" style={{ paddingTop: 4 }}>
                        {customButtons.map((btn) => (
                            <button
                                key={btn.type}
                                type="button"
                                className={`btn-comm ${activeMsgType === btn.type ? 'active' : ''}`}
                                onClick={() => handleGenerate(btn.type)}
                                title={btn.label}
                            >
                                {btn.icon}
                                <span style={{ marginTop: '2px' }}>{btn.label}</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div className="group-card" style={{ display: 'flex', flexDirection: 'column' }}>
                <div className="panel-header" style={{ flexShrink: 0 }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-main)' }}>
                            Draft Composer
                        </span>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            Edit freely. Choose dispatch method below whenever ready.
                        </span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', fontSize: '11px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <span>
                            Email:{' '}
                            {emailVal ? (
                                <strong style={{ color: 'var(--primary-color)' }}>{emailVal}</strong>
                            ) : (
                                <span style={{ color: 'var(--text-muted)' }}>No row</span>
                            )}
                        </span>
                        <span>•</span>
                        <span>
                            Phone:{' '}
                            {phoneVal ? (
                                <strong style={{ color: 'var(--success)' }}>{phoneVal}</strong>
                            ) : (
                                <span style={{ color: 'var(--text-muted)' }}>No row</span>
                            )}
                        </span>
                    </div>
                </div>

                <div className="message-composer" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <textarea
                        className="composer-textarea"
                        value={composedText}
                        onChange={(e) => setComposedText(e.target.value)}
                        placeholder="Click a template above to generate a personalized message..."
                        style={{
                            minHeight: '220px',
                            height: '220px',
                            resize: 'vertical',
                            width: '100%',
                            padding: '16px',
                            background: 'var(--bg-app)',
                            border: '1px solid var(--border-color)',
                            borderRadius: 'var(--radius-sm)',
                            color: 'var(--text-heading)',
                            lineHeight: 1.5,
                            fontSize: '13px'
                        }}
                    />

                    {!composedText && (
                        <p style={{ margin: 0, fontSize: '12px', color: 'var(--warning)' }}>
                            No draft yet — click Email (or another template) to generate the message body.
                        </p>
                    )}

                    <div
                        className="composer-toolbar"
                        style={{
                            borderTop: '1px solid var(--border-light)',
                            paddingTop: '16px',
                            display: 'flex',
                            gap: '12px',
                            flexWrap: 'wrap'
                        }}
                    >
                        <button
                            type="button"
                            className="btn-secondary"
                            onClick={handleCopy}
                            style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', padding: '10px 16px', fontSize: '13px', flex: 1 }}
                        >
                            <Copy size={14} />
                            <span>Copy Custom Text</span>
                        </button>

                        <button
                            type="button"
                            className="btn-primary"
                            onClick={() => handleSend('whatsapp')}
                            style={{
                                display: 'inline-flex',
                                gap: '6px',
                                alignItems: 'center',
                                backgroundColor: '#10b981',
                                padding: '10px 16px',
                                fontSize: '13px',
                                fontWeight: 'bold',
                                flex: 1.5,
                                justifyContent: 'center'
                            }}
                        >
                            <MessageSquare size={14} />
                            <span>Dispatch via WhatsApp</span>
                        </button>

                        <button
                            type="button"
                            className="btn-primary"
                            onClick={() => handleSend('email')}
                            style={{
                                display: 'inline-flex',
                                gap: '6px',
                                alignItems: 'center',
                                backgroundColor: 'var(--primary-color)',
                                padding: '10px 16px',
                                fontSize: '13px',
                                fontWeight: 'bold',
                                flex: 1.5,
                                justifyContent: 'center'
                            }}
                        >
                            <Mail size={14} />
                            <span>Dispatch via SMTP Email</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
