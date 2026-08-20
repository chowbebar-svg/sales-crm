"use client";
import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../utils/firebase';
import {
  getUserProfile,
  waitForUserProfile,
  isAdminRole,
  saveUserSmtp,
  saveExcelUpload,
  loadActiveWorkspace,
  saveWorkspaceNotes,
  saveWorkspaceTasks,
  fetchMail,
  ROLES,
  logActivity,
  loadUserAiAnswers,
  saveUserAiAnswers,
  loadUserMailTemplates
} from '../utils/firestoreData';
import { signOutUser } from '../utils/auth';

import Sidebar from '../components/Sidebar';
import Topbar from '../components/Topbar';
import Analytics from '../components/Analytics';
import CustomerTable from '../components/CustomerTable';
import CustomerDetails from '../components/CustomerDetails';
import AIInsights from '../components/AIInsights';
import CommunicationCenter from '../components/CommunicationCenter';
import BulkMessaging from '../components/BulkMessaging';
import SentMailLog from '../components/SentMailLog';
import EmployeeManagement from '../components/EmployeeManagement';
import UploadsHistory from '../components/UploadsHistory';
import ComposeMail from '../components/ComposeMail';
import MailTemplatesSettings from '../components/MailTemplatesSettings';
import Login from '../components/Login';
import { ShimmerPage } from '../components/Shimmer';
import { isSmtpConfigured, smtpMissingMessage } from '../utils/smtp';
import { sendEmailApiUrl } from '../utils/api';
import { Sparkles, MessageSquare, FileText, Upload, CheckCircle, ArrowLeft, Plus, ChevronRight, ChevronDown } from 'lucide-react';
import { mergeTemplatesForEditor } from '../utils/messageGenerator';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<any>(null);

  const [records, setRecords] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [fileName, setFileName] = useState('');
  const [activeUploadId, setActiveUploadId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [activeTab, setActiveTab] = useState('customers');
  const [detailSubTab, setDetailSubTab] = useState('ai');
  const [selectedRole, setSelectedRole] = useState('account_executive');
  const [notes, setNotes] = useState({});
  const [tasks, setTasks] = useState({});
  const [customAIAnswers, setCustomAIAnswers] = useState({});
  const [mailTemplates, setMailTemplates] = useState([]);
  const [editTemplateId, setEditTemplateId] = useState(null);
  const [expandedTemplateId, setExpandedTemplateId] = useState(null);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [smtpSettings, setSmtpSettings] = useState({ host: '', port: '587', user: '', pass: '' });
  const [outboxMails, setOutboxMails] = useState([]);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  const isAdmin = isAdminRole(currentUserProfile?.role);
  const listedMailTemplates = mergeTemplatesForEditor(mailTemplates);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast((prev) => ({ ...prev, show: false })), 3500);
  };

  const applyWorkspace = (data) => {
    if (!data) return;
    setHeaders(data.headers || []);
    setRecords(data.records || []);
    setFileName(data.fileName || '');
    setActiveUploadId(data.uploadId || null);
    setNotes(data.notes || {});
    setTasks(data.tasks || {});
    setSelectedIds([]);
    if (data.records?.length) setActiveId(data.records[0].id);
    else setActiveId(null);
  };

  const loadWorkspace = async () => {
    try {
      const data = await loadActiveWorkspace();
      if (data) applyWorkspace(data);
    } catch (err) {
      console.error('Workspace load error', err);
    }
  };

  const fetchOutbox = async () => {
    try {
      const onlyUid = isAdminRole(currentUserProfile?.role) ? null : currentUser?.uid;
      const mails = await fetchMail({ onlyUid });
      setOutboxMails(mails);
    } catch (err) {
      console.error('Outbox fetch error', err);
    }
  };

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setCurrentUserProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        // Wait for users/{uid} — avoids treating brand-new admin as employee
        let profile = await waitForUserProfile(user.uid);
        if (!profile) {
          profile = await getUserProfile(user.uid);
        }
        if (!profile) {
          console.error('No Firestore users doc for', user.uid);
          showToast('User profile missing in Firestore. Sign out and sign in again.', 'danger');
          setCurrentUserProfile({
            uid: user.uid,
            email: user.email,
            displayName: user.displayName || user.email,
            role: ROLES.EMPLOYEE,
            active: true
          });
          setAuthReady(true);
          return;
        }
        if (profile.active === false) {
          showToast('Your account is disabled. Contact an admin.', 'danger');
          await signOutUser();
          setAuthReady(true);
          return;
        }
        setCurrentUserProfile(profile);
        if (Array.isArray(profile.mailTemplates)) {
          setMailTemplates(profile.mailTemplates);
        }
        if (profile.smtp && isSmtpConfigured(profile.smtp)) {
          setSmtpSettings(profile.smtp);
        } else {
          // Never inherit another user's SMTP — each employee has their own
          setSmtpSettings({ host: '', port: '587', user: '', pass: '' });
        }
        try {
          const answers = await loadUserAiAnswers(user.uid);
          setCustomAIAnswers(answers || {});
        } catch (_) {}
        try {
          const tpls = await loadUserMailTemplates(user.uid);
          setMailTemplates(tpls || []);
        } catch (_) {
          setMailTemplates([]);
        }
        await loadWorkspace();
      } catch (e) {
        console.error(e);
        showToast('Failed to load profile: ' + (e.message || e), 'danger');
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (currentUser && currentUserProfile) fetchOutbox();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.uid, currentUserProfile?.role]);

  const handleLogout = async () => {
    await signOutUser();
    setCurrentUser(null);
    setCurrentUserProfile(null);
    setMailTemplates([]);
    setActiveTab('customers');
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => processExcelArrayBuffer(evt.target.result, file.name);
    reader.readAsArrayBuffer(file);
  };

  const processExcelArrayBuffer = async (arrayBuffer, name) => {
    try {
      const data = new Uint8Array(arrayBuffer);
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

      if (rows.length === 0) {
        showToast('Uploaded Excel file is empty', 'danger');
        return;
      }

      const rawHeaders = rows[0].map((h) => String(h || '').trim());
      const cleanedHeaders = rawHeaders.filter((h) => h !== '');
      if (cleanedHeaders.length === 0) {
        showToast('No valid columns found in the sheet', 'danger');
        return;
      }

      const recordsList = [];
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (row.every((cell) => cell === undefined || String(cell).trim() === '')) continue;
        const record = { id: i };
        rawHeaders.forEach((header, colIndex) => {
          if (header !== '') {
            record[header] = row[colIndex] !== undefined ? String(row[colIndex]).trim() : '';
          }
        });
        recordsList.push(record);
      }

      const uploadId = await saveExcelUpload({
        fileName: name,
        headers: cleanedHeaders,
        records: recordsList,
        uploadedByUid: currentUser?.uid,
        uploadedByEmail: currentUser?.email,
        uploadedByName: currentUserProfile?.displayName || currentUser?.displayName
      });

      applyWorkspace({
        uploadId,
        fileName: name,
        headers: cleanedHeaders,
        records: recordsList,
        notes,
        tasks
      });

      showToast(`Imported ${recordsList.length} customers — saved to Firebase.`, 'success');
    } catch (error) {
      console.error(error);
      showToast('Excel parse/save error: ' + error.message, 'danger');
    }
  };

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  const saveCustomAnswer = (id, object) => {
    setCustomAIAnswers((prev) => {
      const active = prev[id] || [];
      const next = { ...prev, [id]: [...active, object] };
      if (currentUser?.uid) {
        saveUserAiAnswers(currentUser.uid, next).catch((e) => console.error(e));
      }
      return next;
    });
  };

  const getCustomerKeyById = (id) => {
    if (!id) return '';
    const customer = records.find((r) => r.id === id);
    if (!customer) return '';
    const nameVal = customer[headers.find((h) => h.toLowerCase().includes('name'))] || '';
    return `${nameVal}_${id}`;
  };

  const getActiveCustomerKey = () => getCustomerKeyById(activeId);

  const persistNotes = async (updated) => {
    setNotes(updated);
    try {
      await saveWorkspaceNotes(updated);
    } catch (e) {
      console.error(e);
    }
  };

  const persistTasks = async (updated) => {
    setTasks(updated);
    try {
      await saveWorkspaceTasks(updated);
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogNote = (id, text) => {
    const key = getCustomerKeyById(id);
    if (!key) return;
    const timestamp = new Date().toLocaleString();
    const note = {
      text,
      date: timestamp,
      authorUid: currentUser?.uid,
      authorEmail: currentUser?.email,
      authorName: currentUserProfile?.displayName
    };
    const updated = { ...notes, [key]: [...(notes[key] || []), note] };
    persistNotes(updated);
  };

  const handleSaveSmtp = async () => {
    if (!isSmtpConfigured(smtpSettings)) {
      showToast(smtpMissingMessage(), 'danger');
      return;
    }
    if (!currentUser) return;
    const normalized = {
      host: String(smtpSettings.host).trim(),
      port: smtpSettings.port || '587',
      user: String(smtpSettings.user).trim(),
      pass: String(smtpSettings.pass).trim()
    };
    setSmtpSettings(normalized);
    try {
      await saveUserSmtp(currentUser.uid, normalized);
      setCurrentUserProfile((prev) => ({ ...prev, smtp: normalized, smtpConfigured: true }));
      await logActivity({
        type: 'smtp_saved',
        uid: currentUser.uid,
        email: currentUser.email
      });
      showToast('Your personal SMTP saved. Only you will use these credentials when sending.', 'success');
    } catch (e) {
      showToast('Failed to save SMTP: ' + e.message, 'danger');
    }
  };

    const handleSmtpTest = async () => {
    // Prefer freshly saved form, else profile — still only this user
    const smtp = isSmtpConfigured(smtpSettings)
      ? smtpSettings
      : currentUserProfile?.smtp;
    if (!isSmtpConfigured(smtp)) {
      showToast(smtpMissingMessage(), 'danger');
      return;
    }
    showToast('Testing SMTP connection...', 'info');
    try {
      const res = await fetch(sendEmailApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: smtp.user,
          subject: 'ApexFlow SMTP Test',
          body: 'SMTP configuration is successful! Your CRM can send email.',
          smtp
        })
      });
      const data = await res.json().catch(() => ({}));
      if (data.success) showToast('Test email sent! Check inbox for ' + smtp.user, 'success');
      else showToast('Test failed: ' + (data.error || `HTTP ${res.status}`), 'danger');
    } catch (e) {
      showToast('Failed to connect to local backend on :3001', 'danger');
    }
  };

  const activeCustomer = records.find((r) => r.id === activeId);

  if (!authReady) {
    return <ShimmerPage />;
  }

  if (!currentUser) {
    return <Login onLogin={() => {}} />;
  }

  return (
    <div className="crm-layout">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        customerCount={records.length}
        fileName={fileName}
        onLogout={handleLogout}
        currentUserProfile={currentUserProfile}
      />

      <main className="main-area">
        <Topbar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          handleFileUpload={handleFileUpload}
          selectedRole={selectedRole}
          setSelectedRole={setSelectedRole}
        />

        <div className="canvas-content">
          {activeTab === 'employees' && isAdmin ? (
            <EmployeeManagement currentUser={currentUser} onTriggerToast={showToast} />
          ) : activeTab === 'uploads' ? (
            <UploadsHistory
              currentUser={currentUser}
              isAdmin={isAdmin}
              activeUploadId={activeUploadId}
              onTriggerToast={showToast}
              onActivated={async (data) => {
                await loadWorkspace();
                showToast(`Active dataset: ${data.fileName}`, 'success');
              }}
            />
          ) : activeTab === 'settings' ? (
            <div style={{ padding: '24px', backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)', width: '100%', boxSizing: 'border-box' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '20px',
                  marginBottom: '12px',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ flex: '1 1 280px', minWidth: 0 }}>
                  <h3 style={{ marginBottom: '8px', color: 'var(--text-heading)' }}>My SMTP Settings</h3>
                  <p style={{ marginBottom: 0, fontSize: '13px', color: 'var(--text-muted)', maxWidth: '640px', lineHeight: 1.5 }}>
                    Each employee configures <strong>their own</strong> outgoing email. Credentials are saved only on your user profile
                    (<code style={{ fontSize: '12px' }}>{currentUser?.email}</code>) in Firebase — not shared with other employees.
                  </p>
                </div>

                <div
                  style={{
                    flex: '0 1 320px',
                    minWidth: 260,
                    border: '1px solid var(--border-color)',
                    borderRadius: '10px',
                    background: 'var(--bg-app)',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 12px',
                      borderBottom: '1px solid var(--border-light)',
                      background: '#fff'
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>
                      Mail Templates
                      <span style={{ marginLeft: 6, color: 'var(--text-muted)', fontWeight: 600 }}>
                        ({listedMailTemplates.length})
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setEditTemplateId(null);
                        setActiveTab('mail-templates');
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '6px 10px',
                        fontSize: 12,
                        height: 32
                      }}
                    >
                      <Plus size={14} />
                      Manage
                    </button>
                  </div>
                  <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                    {listedMailTemplates.map((t, idx) => {
                      const expanded = expandedTemplateId === t.id;
                      return (
                        <div
                          key={t.id}
                          style={{
                            borderBottom:
                              idx === listedMailTemplates.length - 1 ? 'none' : '1px solid var(--border-light)',
                            background: expanded ? 'rgba(29,78,216,0.04)' : '#fff'
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              padding: '8px 10px',
                              cursor: 'pointer'
                            }}
                            onClick={() => setExpandedTemplateId(expanded ? null : t.id)}
                          >
                            <button
                              type="button"
                              aria-label={expanded ? 'Collapse' : 'Expand'}
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedTemplateId(expanded ? null : t.id);
                              }}
                              style={{
                                width: 28,
                                height: 28,
                                flexShrink: 0,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: '1px solid var(--border-color)',
                                borderRadius: 6,
                                background: 'var(--bg-app)',
                                color: 'var(--text-heading)',
                                cursor: 'pointer'
                              }}
                            >
                              {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                            </button>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-heading)' }}>
                                {t.label || 'Untitled'}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500, marginTop: 2 }}>
                                {t.isBuiltin ? 'Built-in' : 'Custom'} · {(t.channel || 'email').toUpperCase()}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditTemplateId(t.id);
                                setActiveTab('mail-templates');
                              }}
                              style={{
                                padding: '4px 10px',
                                fontSize: 12,
                                height: 28,
                                flexShrink: 0
                              }}
                            >
                              Edit
                            </button>
                          </div>

                          {expanded && (
                            <div
                              style={{
                                margin: '0 10px 10px 46px',
                                padding: '10px 12px',
                                borderRadius: 8,
                                border: '1px solid var(--border-color)',
                                background: 'var(--bg-app)'
                              }}
                            >
                              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                                Subject
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--text-heading)', marginBottom: 10 }}>
                                {t.subject || '—'}
                              </div>
                              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                                Preview
                              </div>
                              <div
                                style={{
                                  fontSize: 12,
                                  color: 'var(--text-main)',
                                  whiteSpace: 'pre-wrap',
                                  lineHeight: 1.45,
                                  maxHeight: 96,
                                  overflow: 'hidden'
                                }}
                              >
                                {t.body || '(empty)'}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div style={{
                marginBottom: '16px',
                padding: '10px 12px',
                borderRadius: '6px',
                background: 'var(--info-bg)',
                color: 'var(--primary-color)',
                fontSize: '12px',
                fontWeight: '600',
                border: '1px solid rgba(29, 78, 216, 0.2)'
              }}>
                Account: {currentUserProfile?.displayName || currentUser?.email} · Role: {currentUserProfile?.role || 'employee'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '520px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-main)' }}>SMTP Server (Host)</label>
                  <input type="text" value={smtpSettings.host} onChange={(e) => setSmtpSettings({ ...smtpSettings, host: e.target.value })} placeholder="smtp.gmail.com" style={{ padding: '8px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-heading)' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-main)' }}>SMTP Port</label>
                  <input type="number" value={smtpSettings.port} onChange={(e) => setSmtpSettings({ ...smtpSettings, port: e.target.value })} placeholder="587" style={{ padding: '8px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-heading)' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-main)' }}>Your outgoing email</label>
                  <input type="email" value={smtpSettings.user} onChange={(e) => setSmtpSettings({ ...smtpSettings, user: e.target.value })} placeholder="you@gmail.com" style={{ padding: '8px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-heading)' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-main)' }}>App Password</label>
                  <input type="password" value={smtpSettings.pass} onChange={(e) => setSmtpSettings({ ...smtpSettings, pass: e.target.value })} placeholder="16-character app password" style={{ padding: '8px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-heading)' }} />
                </div>
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    background: isSmtpConfigured(smtpSettings) ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                    color: isSmtpConfigured(smtpSettings) ? '#10b981' : '#ef4444',
                    border: `1px solid ${isSmtpConfigured(smtpSettings) ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.25)'}`
                  }}
                >
                  {isSmtpConfigured(smtpSettings)
                    ? `Your SMTP ready (${smtpSettings.user} @ ${smtpSettings.host})`
                    : 'SMTP incomplete — fill Host, Email, and App Password, then Save.'}
                </div>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button className="btn-primary" onClick={handleSaveSmtp}>
                    Save My Credentials
                  </button>
                  <button className="btn-secondary" onClick={handleSmtpTest}>
                    Send SMTP Test
                  </button>
                </div>
              </div>
            </div>
          ) : activeTab === 'mail-templates' ? (
            <MailTemplatesSettings
              currentUser={currentUser}
              templates={mailTemplates}
              initialEditId={editTemplateId}
              onTemplatesChange={(next) => {
                setMailTemplates(next);
                setCurrentUserProfile((prev) => (prev ? { ...prev, mailTemplates: next } : prev));
              }}
              onTriggerToast={showToast}
              onBack={() => {
                setEditTemplateId(null);
                setActiveTab('settings');
              }}
            />
          ) : activeTab === 'outbox' ? (
            <SentMailLog
              records={records}
              headers={headers}
              currentUser={currentUser}
              currentUserProfile={currentUserProfile}
            />
          ) : activeTab === 'compose' ? (
            <ComposeMail
              smtpSettings={smtpSettings}
              currentUser={currentUser}
              currentUserProfile={currentUserProfile}
              activeUploadId={activeUploadId}
              fileName={fileName}
              role={selectedRole}
              customTemplates={mailTemplates}
              onTriggerToast={showToast}
              onOutboxUpdate={fetchOutbox}
            />
          ) : activeTab === 'dashboard' ? (
            <div style={{ padding: '32px' }}>
              <h2 style={{ fontSize: '26px', fontWeight: '800', color: 'var(--text-heading)', marginBottom: '8px' }}>Dashboard</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>
                Signed in as {currentUserProfile?.displayName || currentUser.email} ({currentUserProfile?.role || 'employee'})
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
                <div className="group-card" style={{ padding: '20px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Contacts</div>
                  <div style={{ fontSize: '28px', fontWeight: '800', color: 'var(--text-heading)' }}>{records.length}</div>
                </div>
                <div className="group-card" style={{ padding: '20px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Emails in outbox view</div>
                  <div style={{ fontSize: '28px', fontWeight: '800', color: '#10b981' }}>{outboxMails.length}</div>
                </div>
                <div className="group-card" style={{ padding: '20px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Active file</div>
                  <div style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text-heading)', marginTop: '8px' }}>{fileName || 'None'}</div>
                </div>
              </div>
            </div>
          ) : records.length === 0 ? (
            <div className="landing-zone">
              <div className="upload-icon-container">
                <Upload size={36} />
              </div>
              <h2 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-heading)', margin: 0 }}>
                Upload your CRM spreadsheet
              </h2>
              <p style={{ maxWidth: '420px', margin: '0 auto', fontSize: '14px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Import an Excel or CSV for Directory and Bulk Send. You can still use <strong>Compose</strong> in the sidebar to send mail without a sheet — those sends are saved in Outbox.
              </p>
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '8px', flexWrap: 'wrap' }}>
                <input type="file" accept=".xlsx, .xls, .csv" className="file-input-hidden" id="dropzone-file" onChange={handleFileUpload} />
                <label htmlFor="dropzone-file" className="btn-primary" style={{ cursor: 'pointer' }}>
                  <span>Upload Spreadsheet</span>
                </label>
                <button type="button" className="btn-secondary" onClick={() => setActiveTab('compose')}>
                  Compose Email
                </button>
              </div>
            </div>
          ) : (
            <>
              {(activeTab === 'customers' || activeTab === 'bulk') && <Analytics records={records} headers={headers} />}

              {activeTab === 'customers' ? (
                <div className="table-only-layout" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 200px)' }}>
                  <div className="left-panel" style={{ flexGrow: 1, minHeight: 0 }}>
                    <div className="panel-header">
                      <span className="panel-title">Customer Contacts File Sheet</span>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Smart filtered: {records.length} clients</span>
                    </div>
                    <CustomerTable
                      records={records}
                      headers={headers}
                      selectedIds={selectedIds}
                      setSelectedIds={setSelectedIds}
                      activeId={activeId}
                      setActiveId={setActiveId}
                      sortConfig={sortConfig}
                      onSort={handleSort}
                      searchQuery={searchQuery}
                      notes={notes}
                      outboxMails={outboxMails}
                      getCustomerKeyById={getCustomerKeyById}
                      onRowClick={(id) => {
                        setActiveId(id);
                        setActiveTab('customer-profile');
                      }}
                    />
                  </div>
                </div>
              ) : activeTab === 'customer-profile' && activeCustomer ? (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-app)', overflow: 'hidden', minHeight: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', marginBottom: '24px', flexShrink: 0 }}>
                    <button
                      className="btn-secondary"
                      onClick={() => setActiveTab('customers')}
                      style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-heading)' }}
                    >
                      <ArrowLeft size={16} />
                      Back to Directory
                    </button>
                    <h2 style={{ marginLeft: '24px', fontSize: '22px', fontWeight: '800', color: 'var(--text-heading)' }}>
                      {activeCustomer[headers.find((h) => h.toLowerCase().includes('name'))] || `Customer #${activeCustomer.id}`}
                    </h2>
                  </div>

                  <div className="right-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', overflow: 'hidden', minHeight: 0 }}>
                    <div className="details-sub-nav" style={{ flexShrink: 0 }}>
                      <button className={`details-tab-btn ${detailSubTab === 'ai' ? 'active' : ''}`} onClick={() => setDetailSubTab('ai')}>
                        <Sparkles size={13} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                        <span>AI Perspective</span>
                      </button>
                      <button className={`details-tab-btn ${detailSubTab === 'comm' ? 'active' : ''}`} onClick={() => setDetailSubTab('comm')}>
                        <MessageSquare size={13} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                        <span>Messages</span>
                      </button>
                      <button className={`details-tab-btn ${detailSubTab === 'details' ? 'active' : ''}`} onClick={() => setDetailSubTab('details')}>
                        <FileText size={13} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                        <span>Notes & Fields</span>
                      </button>
                    </div>

                    <div className="modal-body" style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
                      {detailSubTab === 'details' && (
                        <CustomerDetails
                          customer={activeCustomer}
                          headers={headers}
                          notes={notes}
                          setNotes={(updater) => {
                            const next = typeof updater === 'function' ? updater(notes) : updater;
                            persistNotes(next);
                          }}
                          tasks={tasks}
                          setTasks={(updater) => {
                            const next = typeof updater === 'function' ? updater(tasks) : updater;
                            persistTasks(next);
                          }}
                          customerKey={getActiveCustomerKey()}
                        />
                      )}
                      {detailSubTab === 'ai' && (
                        <AIInsights
                          customer={activeCustomer}
                          headers={headers}
                          role={selectedRole}
                          customAnswers={customAIAnswers}
                          onSaveAnswer={saveCustomAnswer}
                        />
                      )}
                      {detailSubTab === 'comm' && (
                        <CommunicationCenter
                          customer={activeCustomer}
                          headers={headers}
                          role={selectedRole}
                          onTriggerToast={showToast}
                          onLogNote={handleLogNote}
                          smtpSettings={smtpSettings}
                          onOutboxUpdate={fetchOutbox}
                          currentUser={currentUser}
                          currentUserProfile={currentUserProfile}
                          activeUploadId={activeUploadId}
                          fileName={fileName}
                          customTemplates={mailTemplates}
                        />
                      )}
                    </div>
                  </div>
                </div>
              ) : activeTab === 'bulk' ? (
                <BulkMessaging
                  records={records}
                  headers={headers}
                  selectedIds={selectedIds}
                  role={selectedRole}
                  onTriggerToast={showToast}
                  onLogNote={handleLogNote}
                  smtpSettings={smtpSettings}
                  onOutboxUpdate={fetchOutbox}
                  currentUser={currentUser}
                  currentUserProfile={currentUserProfile}
                  activeUploadId={activeUploadId}
                  fileName={fileName}
                  customTemplates={mailTemplates}
                />
              ) : (
                <BulkMessaging
                  records={records}
                  headers={headers}
                  selectedIds={selectedIds}
                  role={selectedRole}
                  onTriggerToast={showToast}
                  onLogNote={handleLogNote}
                  smtpSettings={smtpSettings}
                  onOutboxUpdate={fetchOutbox}
                  currentUser={currentUser}
                  currentUserProfile={currentUserProfile}
                  activeUploadId={activeUploadId}
                  fileName={fileName}
                  customTemplates={mailTemplates}
                />
              )}
            </>
          )}
        </div>
      </main>

      {toast.show && (
        <div className="toast">
          <CheckCircle size={16} />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
