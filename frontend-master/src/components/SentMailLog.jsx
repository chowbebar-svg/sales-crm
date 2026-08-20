import React, { useState, useEffect, useMemo } from 'react';
import { Mail, Clock, CheckCircle, RefreshCcw, User, FileSpreadsheet, PenSquare } from 'lucide-react';
import { detectEmail, detectPhone } from '../utils/messageGenerator';
import { getFullName } from '../utils/aiGenerator';
import { fetchMail, isAdminRole } from '../utils/firestoreData';
import { ShimmerTable } from './Shimmer';

function sourceLabel(mail) {
    if (mail.source === 'compose') return 'Compose';
    if (mail.source === 'bulk') return 'Bulk Send';
    if (mail.source === 'crm') return 'CRM Contact';
    if (mail.customerId != null) return 'CRM Contact';
    return 'Compose';
}

export default function SentMailLog({
    records = [],
    headers = [],
    currentUserProfile,
    currentUser
}) {
    const [mails, setMails] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expandedId, setExpandedId] = useState(null);
    const isAdmin = isAdminRole(currentUserProfile?.role);

    const loadMails = async () => {
        setLoading(true);
        try {
            const onlyUid = isAdmin ? null : currentUser?.uid;
            const data = await fetchMail({ onlyUid });
            setMails(data);
        } catch (error) {
            console.error('Error fetching sent mail:', error);
        }
        setLoading(false);
    };

    useEffect(() => {
        loadMails();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentUser?.uid, currentUserProfile?.role]);

    const recordLookups = useMemo(() => {
        const byId = new Map();
        const byEmail = new Map();
        const byPhone = new Map();

        (records || []).forEach((r) => {
            byId.set(String(r.id), r);
            const email = detectEmail(r, headers);
            if (email) byEmail.set(email.trim().toLowerCase(), r);
            const phone = detectPhone(r, headers);
            if (phone) {
                const digits = phone.replace(/[^0-9]/g, '');
                if (digits) byPhone.set(digits, r);
            }
        });

        return { byId, byEmail, byPhone };
    }, [records, headers]);

    const resolveMatchedRecord = (mail) => {
        if (mail.customerId != null && recordLookups.byId.has(String(mail.customerId))) {
            return recordLookups.byId.get(String(mail.customerId));
        }
        if (mail.to) {
            const to = String(mail.to).trim().toLowerCase();
            if (recordLookups.byEmail.has(to)) return recordLookups.byEmail.get(to);
            const digits = to.replace(/[^0-9]/g, '');
            if (digits && recordLookups.byPhone.has(digits)) return recordLookups.byPhone.get(digits);
        }
        return null;
    };

    const renderDate = (timestamp) => {
        if (!timestamp) return 'N/A';
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        return new Intl.DateTimeFormat('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        }).format(date);
    };

    const colSpan = isAdmin ? 8 : 7;

    return (
        <div style={{ flex: 1, overflowY: 'auto', backgroundColor: 'var(--bg-app)', width: '100%' }}>
            <div style={{ padding: '24px', width: '100%', boxSizing: 'border-box' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', gap: '16px', flexWrap: 'wrap' }}>
                    <div>
                        <h2 style={{ fontSize: '26px', fontWeight: '800', color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: '12px', margin: 0 }}>
                            <Mail className="text-primary" size={24} />
                            Outbox & Sent Log
                        </h2>
                        <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginTop: '8px' }}>
                            {isAdmin
                                ? 'All team emails — sheet sends and Compose sends.'
                                : 'Your sent messages (CRM + Compose).'}
                        </p>
                    </div>
                    <button
                        onClick={loadMails}
                        className="btn-secondary"
                        style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px', borderRadius: '8px', fontWeight: '600' }}
                        disabled={loading}
                    >
                        <RefreshCcw size={16} className={loading ? 'spinning' : ''} />
                        Refresh Log
                    </button>
                </div>

                <div className="group-card" style={{ padding: '0', overflow: 'hidden' }}>
                    {loading ? (
                        <div style={{ padding: '8px' }}>
                            <ShimmerTable rows={6} cols={isAdmin ? 6 : 5} />
                        </div>
                    ) : (
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <thead>
                                <tr style={{ borderBottom: '1px solid var(--border-light)', backgroundColor: 'var(--bg-app)' }}>
                                    <th style={{ padding: '14px 16px', fontSize: '12px', fontWeight: '600', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Date</th>
                                    {isAdmin && (
                                        <th style={{ padding: '14px 16px', fontSize: '12px', fontWeight: '600', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Sent By</th>
                                    )}
                                    <th style={{ padding: '14px 16px', fontSize: '12px', fontWeight: '600', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Source</th>
                                    <th style={{ padding: '14px 16px', fontSize: '12px', fontWeight: '600', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Sheet</th>
                                    <th style={{ padding: '14px 16px', fontSize: '12px', fontWeight: '600', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Contact / Name</th>
                                    <th style={{ padding: '14px 16px', fontSize: '12px', fontWeight: '600', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Recipient</th>
                                    <th style={{ padding: '14px 16px', fontSize: '12px', fontWeight: '600', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Subject</th>
                                    <th style={{ padding: '14px 16px', fontSize: '12px', fontWeight: '600', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {mails.length === 0 ? (
                                    <tr>
                                        <td colSpan={colSpan} style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
                                            <p style={{ fontSize: '16px', fontWeight: '500' }}>No sent emails found.</p>
                                        </td>
                                    </tr>
                                ) : (
                                    mails.map((mail, index) => {
                                        const matched = resolveMatchedRecord(mail);
                                        const contactLabel = matched
                                            ? getFullName(matched, headers)
                                            : mail.customerName || null;
                                        const src = sourceLabel(mail);
                                        const isCompose = src === 'Compose';
                                        const open = expandedId === mail.id;

                                        return (
                                            <React.Fragment key={mail.id}>
                                                <tr
                                                    style={{
                                                        borderBottom: open || index === mails.length - 1 ? 'none' : '1px solid var(--border-light)',
                                                        cursor: 'pointer'
                                                    }}
                                                    onClick={() => setExpandedId(open ? null : mail.id)}
                                                >
                                                    <td style={{ padding: '14px 16px' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-muted)' }}>
                                                            <Clock size={14} />
                                                            {renderDate(mail.createdAt)}
                                                        </div>
                                                    </td>
                                                    {isAdmin && (
                                                        <td style={{ padding: '14px 16px', fontSize: '13px', color: 'var(--text-main)' }}>
                                                            {mail.sentByName || mail.sentByEmail || '—'}
                                                        </td>
                                                    )}
                                                    <td style={{ padding: '14px 16px' }}>
                                                        <span
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                fontSize: '12px',
                                                                fontWeight: 700,
                                                                padding: '4px 10px',
                                                                borderRadius: '6px',
                                                                background: isCompose ? 'rgba(29,78,216,0.1)' : 'rgba(100,116,139,0.12)',
                                                                color: isCompose ? 'var(--primary-color)' : 'var(--text-main)'
                                                            }}
                                                        >
                                                            {isCompose ? <PenSquare size={12} /> : <User size={12} />}
                                                            {src}
                                                        </span>
                                                    </td>
                                                    <td style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)', maxWidth: '160px' }}>
                                                        {mail.fileName ? (
                                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', wordBreak: 'break-all' }}>
                                                                <FileSpreadsheet size={12} />
                                                                {mail.fileName}
                                                            </span>
                                                        ) : (
                                                            <span>—</span>
                                                        )}
                                                    </td>
                                                    <td style={{ padding: '14px 16px' }}>
                                                        {contactLabel ? (
                                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'rgba(16, 185, 129, 0.12)', color: '#10b981', padding: '6px 12px', borderRadius: '20px', fontSize: '13px', fontWeight: '600', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                                                                <User size={14} />
                                                                {contactLabel}
                                                            </div>
                                                        ) : (
                                                            <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                                                                {isCompose ? 'Manual' : 'Unmatched'}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td style={{ padding: '14px 16px' }}>
                                                        <div style={{ fontWeight: '500', color: 'var(--text-main)', fontSize: '14px' }}>{mail.to}</div>
                                                        {mail.channel && (
                                                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px', textTransform: 'capitalize' }}>
                                                                {mail.channel}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td style={{ padding: '14px 16px' }}>
                                                        <div style={{ fontSize: '14px', color: 'var(--text-main)' }}>
                                                            {mail.message?.subject || 'No Subject'}
                                                        </div>
                                                    </td>
                                                    <td style={{ padding: '14px 16px' }}>
                                                        <div
                                                            style={{
                                                                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                                                                color: '#10b981',
                                                                fontSize: '12px',
                                                                fontWeight: '700',
                                                                padding: '6px 12px',
                                                                borderRadius: '20px',
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '6px'
                                                            }}
                                                        >
                                                            <CheckCircle size={14} />
                                                            {mail.status?.toUpperCase() || 'SENT'}
                                                        </div>
                                                    </td>
                                                </tr>
                                                {open && (
                                                    <tr style={{ borderBottom: '1px solid var(--border-light)', background: 'var(--bg-app)' }}>
                                                        <td colSpan={colSpan} style={{ padding: '12px 16px 20px' }}>
                                                            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px' }}>
                                                                Message body
                                                            </div>
                                                            <pre
                                                                style={{
                                                                    margin: 0,
                                                                    whiteSpace: 'pre-wrap',
                                                                    wordBreak: 'break-word',
                                                                    fontSize: '13px',
                                                                    lineHeight: 1.5,
                                                                    color: 'var(--text-heading)',
                                                                    fontFamily: 'inherit',
                                                                    background: 'var(--bg-card)',
                                                                    border: '1px solid var(--border-color)',
                                                                    borderRadius: '8px',
                                                                    padding: '12px'
                                                                }}
                                                            >
                                                                {mail.message?.text || '(empty)'}
                                                            </pre>
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                    )}
                </div>
            </div>
        </div>
    );
}
