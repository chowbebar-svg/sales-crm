import React, { useState, useMemo } from 'react';
import {
  PenSquare,
  Mail,
  MessageSquare,
  Copy,
  Calendar,
  CheckSquare,
  Smile,
  Gift,
  Layers,
  FileSpreadsheet,
  FileText
} from 'lucide-react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { logActivity } from '../utils/firestoreData';
import { isSmtpConfigured, smtpMissingMessage } from '../utils/smtp';
import { sendEmailApiUrl } from '../utils/api';
import { generateMessage, resolveSenderName } from '../utils/messageGenerator';

const COMPOSE_HEADERS = ['Name', 'Email', 'Phone', 'Company', 'Status'];

const BUILTIN_TEMPLATE_BUTTONS = [
  { type: 'email', label: 'Email', icon: <Mail size={16} /> },
  { type: 'whatsapp', label: 'WhatsApp', icon: <MessageSquare size={16} /> },
  { type: 'follow-up', label: 'Follow-up', icon: <Layers size={16} /> },
  { type: 'meeting-reminder', label: 'Meeting', icon: <Calendar size={16} /> },
  { type: 'proposal-reminder', label: 'Proposal', icon: <CheckSquare size={16} /> },
  { type: 'thank-you', label: 'Thank You', icon: <Smile size={16} /> },
  { type: 'cold-outreach', label: 'Cold Pitch', icon: <Gift size={16} /> },
  { type: 're-engagement', label: 'Re-engage', icon: <Layers size={16} /> }
];

function buildVirtualCustomer({ recipientName, to, phone, company }) {
  return {
    id: 'compose-manual',
    Name: recipientName.trim() || '',
    Email: to.trim() || '',
    Phone: phone.trim() || '',
    Company: company.trim() || '',
    Status: 'New'
  };
}

function parseDraft(composedText) {
  let subject = 'Outreach Message';
  let body = composedText;
  if (composedText.startsWith('Subject:')) {
    const parts = composedText.split('\n\n');
    subject = parts[0].replace('Subject:', '').trim();
    body = parts.slice(1).join('\n\n');
  }
  return { subject, body };
}

export default function ComposeMail({
  smtpSettings,
  currentUser,
  currentUserProfile,
  activeUploadId,
  fileName,
  role = 'account_executive',
  customTemplates = [],
  onTriggerToast,
  onOutboxUpdate
}) {
  const [to, setTo] = useState('');
  const [phone, setPhone] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [company, setCompany] = useState('');
  const [activeMsgType, setActiveMsgType] = useState('email');
  const [composedText, setComposedText] = useState('');
  const [sending, setSending] = useState(false);

  const resolvedTemplates = useMemo(() => {
    const fromProp = Array.isArray(customTemplates) ? customTemplates : [];
    if (fromProp.length) return fromProp;
    const fromProfile = currentUserProfile?.mailTemplates;
    return Array.isArray(fromProfile) ? fromProfile : [];
  }, [customTemplates, currentUserProfile?.mailTemplates]);

  const customButtons = useMemo(
    () =>
      resolvedTemplates.map((t) => ({
        type: `custom:${t.id}`,
        label: t.label || 'Custom',
        icon: <FileText size={16} />
      })),
    [resolvedTemplates]
  );

  const handleGenerate = (type) => {
    setActiveMsgType(type);
    const customer = buildVirtualCustomer({ recipientName, to, phone, company });
    const senderName = resolveSenderName(currentUserProfile, currentUser);
    const msg = generateMessage(type, customer, COMPOSE_HEADERS, role, senderName, resolvedTemplates);
    setComposedText(msg || '');
  };

  const resolveSmtp = () => {
    if (currentUserProfile?.smtp && isSmtpConfigured(currentUserProfile.smtp)) {
      return currentUserProfile.smtp;
    }
    if (isSmtpConfigured(smtpSettings)) return smtpSettings;
    return null;
  };

  const logToOutbox = async ({ toAddr, channel, subject, body }) => {
    await addDoc(collection(db, 'mail'), {
      to: toAddr,
      customerId: null,
      customerName: recipientName.trim() || null,
      channel,
      source: 'compose',
      templateType: activeMsgType,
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
        to: toAddr,
        channel,
        subject,
        source: 'compose',
        templateType: activeMsgType,
        uploadId: activeUploadId || null,
        fileName: fileName || null
      }
    });
    if (typeof onOutboxUpdate === 'function') onOutboxUpdate();
  };

  const handleCopy = () => {
    if (!composedText.trim()) {
      onTriggerToast?.('Nothing to copy — pick a template first.', 'warning');
      return;
    }
    navigator.clipboard.writeText(composedText);
    onTriggerToast?.('Message copied to clipboard!', 'success');
  };

  const handleSend = async (overrideChannel) => {
    if (!composedText.trim()) {
      onTriggerToast?.('Draft is empty. Select a template to generate a message.', 'warning');
      return;
    }

    const { subject, body } = parseDraft(composedText);
    const channel = overrideChannel || activeMsgType;

    if (channel === 'whatsapp') {
      const cleanPhone = phone.replace(/[^0-9]/g, '');
      if (!cleanPhone) {
        onTriggerToast?.('Enter a phone number for WhatsApp.', 'danger');
        return;
      }
      const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(body)}`;
      window.open(waUrl, '_blank');
      try {
        await logToOutbox({ to: phone || 'whatsapp', channel: 'whatsapp', subject, body });
        onTriggerToast?.('WhatsApp opened — logged to Outbox.', 'success');
      } catch (e) {
        console.error(e);
        onTriggerToast?.('WhatsApp opened, but outbox log failed.', 'warning');
      }
      return;
    }

    const toAddr = to.trim();
    if (!toAddr || !toAddr.includes('@')) {
      onTriggerToast?.('Enter a valid recipient email.', 'danger');
      return;
    }

    const smtp = resolveSmtp();
    if (!smtp) {
      onTriggerToast?.(smtpMissingMessage(), 'danger');
      return;
    }

    setSending(true);
    try {
      onTriggerToast?.('Sending email…', 'info');
      const res = await fetch(sendEmailApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: toAddr, subject, body, smtp })
      });
      const data = await res.json().catch(() => ({}));
      if (!data.success) {
        onTriggerToast?.('Send failed: ' + (data.error || `HTTP ${res.status}`), 'danger');
        return;
      }

      try {
        await logToOutbox({ toAddr, channel: 'email', subject, body });
      } catch (logErr) {
        console.error(logErr);
        onTriggerToast?.('Email sent, but outbox log failed: ' + logErr.message, 'warning');
        return;
      }

      onTriggerToast?.('Email sent and saved to Outbox.', 'success');
      if (data.previewUrl) window.open(data.previewUrl, '_blank');
    } catch (err) {
      console.error(err);
      onTriggerToast?.('Failed to connect to mail backend (is it running on :3001?).', 'danger');
    } finally {
      setSending(false);
    }
  };

  const fieldStyle = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid var(--border-color)',
    background: 'var(--bg-app)',
    color: 'var(--text-heading)',
    fontSize: '14px'
  };

  return (
    <div style={{ width: '100%', boxSizing: 'border-box', maxWidth: '860px' }}>
      <div style={{ marginBottom: '20px' }}>
        <h2
          style={{
            fontSize: '26px',
            fontWeight: 800,
            color: 'var(--text-heading)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            margin: 0
          }}
        >
          <PenSquare size={24} />
          Compose
        </h2>
        <p style={{ color: 'var(--text-muted)', marginTop: '6px', fontSize: '14px' }}>
          Same templates as CRM messaging — works without a spreadsheet. Every send is saved to Outbox.
        </p>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '16px',
          padding: '10px 12px',
          borderRadius: '8px',
          background: fileName ? 'rgba(16,185,129,0.1)' : 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          fontSize: '13px',
          color: 'var(--text-muted)'
        }}
      >
        <FileSpreadsheet size={16} />
        {fileName ? (
          <>
            Linked sheet: <strong style={{ color: 'var(--text-heading)' }}>{fileName}</strong> (recorded on send)
          </>
        ) : (
          'No sheet loaded — mail is still recorded as a Compose send.'
        )}
      </div>

      <div className="group-card" style={{ marginBottom: '16px', padding: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
              Recipient name
            </label>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Jane Doe"
              style={fieldStyle}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
              Email
            </label>
            <input
              type="email"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="recipient@company.com"
              style={fieldStyle}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
              Phone (WhatsApp)
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91…"
              style={fieldStyle}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
              Company (optional)
            </label>
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Acme Inc"
              style={fieldStyle}
            />
          </div>
        </div>
      </div>

      <div className="drawer-container" style={{ height: 'auto', flexShrink: 0, gap: '20px', display: 'flex', flexDirection: 'column' }}>
        <div className="group-card">
          <div className="group-card-header">
            <MessageSquare size={14} className="text-muted" />
            <span>Select Communication Action Template</span>
          </div>
          <div className="comm-grid">
            {BUILTIN_TEMPLATE_BUTTONS.map((btn) => (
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
                {to ? (
                  <strong style={{ color: 'var(--primary-color)' }}>{to}</strong>
                ) : (
                  <span style={{ color: 'var(--text-muted)' }}>Not set</span>
                )}
              </span>
              <span>•</span>
              <span>
                Phone:{' '}
                {phone ? (
                  <strong style={{ color: 'var(--success)' }}>{phone}</strong>
                ) : (
                  <span style={{ color: 'var(--text-muted)' }}>Not set</span>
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
                disabled={sending}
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
                disabled={sending}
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
                <span>{sending ? 'Sending…' : 'Dispatch via SMTP Email'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
