import React, { useEffect, useState } from 'react';
import { Users, UserPlus, Mail, Shield, Ban, CheckCircle, RefreshCcw } from 'lucide-react';
import {
  listEmployees,
  setEmployeeActive,
  countMailsByUser,
  ROLES,
  fetchMail
} from '../utils/firestoreData';
import { createEmployeeAccount } from '../utils/auth';
import { isSmtpConfigured } from '../utils/smtp';
import { ShimmerTable } from './Shimmer';

export default function EmployeeManagement({ currentUser, onTriggerToast }) {
  const [employees, setEmployees] = useState([]);
  const [mailCounts, setMailCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [selectedUid, setSelectedUid] = useState(null);
  const [selectedMails, setSelectedMails] = useState([]);
  const [form, setForm] = useState({
    displayName: '',
    email: '',
    password: '',
    role: ROLES.EMPLOYEE
  });

  const load = async () => {
    setLoading(true);
    try {
      const [users, counts] = await Promise.all([listEmployees(), countMailsByUser()]);
      setEmployees(users);
      setMailCounts(counts);
    } catch (e) {
      console.error(e);
      onTriggerToast?.('Failed to load employees: ' + e.message, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createEmployee = async (e) => {
    e.preventDefault();
    if (!form.email.trim() || !form.password || form.password.length < 6) {
      onTriggerToast?.('Email and password (min 6 chars) required.', 'danger');
      return;
    }
    setCreating(true);
    try {
      await createEmployeeAccount({
        email: form.email,
        password: form.password,
        displayName: form.displayName,
        role: ROLES.EMPLOYEE,
        createdByUid: currentUser?.uid
      });
      setForm({ displayName: '', email: '', password: '', role: ROLES.EMPLOYEE });
      onTriggerToast?.('Employee account created. They can sign in now.', 'success');
      await load();
    } catch (err) {
      console.error(err);
      onTriggerToast?.(err.message || 'Failed to create employee', 'danger');
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (emp) => {
    try {
      await setEmployeeActive(emp.uid, emp.active === false);
      onTriggerToast?.(emp.active === false ? 'Employee enabled' : 'Employee disabled', 'success');
      await load();
    } catch (e) {
      onTriggerToast?.(e.message, 'danger');
    }
  };

  const viewMails = async (uid) => {
    setSelectedUid(uid);
    try {
      const mails = await fetchMail({ onlyUid: uid });
      setSelectedMails(mails);
    } catch (e) {
      onTriggerToast?.(e.message, 'danger');
    }
  };

  return (
    <div style={{ padding: '24px', width: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', gap: '16px', flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: '26px', fontWeight: '800', color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Users size={26} /> Employee Management
          </h2>
          <p style={{ color: 'var(--text-muted)', marginTop: '6px', fontSize: '14px' }}>
            Create employees, track emails sent, and enable/disable access. Admin sees everything.
          </p>
        </div>
        <button className="btn-secondary" onClick={load} style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
          <RefreshCcw size={14} /> Refresh
        </button>
      </div>

      <div className="group-card" style={{ marginBottom: '24px' }}>
        <div className="group-card-header">
          <UserPlus size={14} />
          <span>Create Employee</span>
        </div>
        <form onSubmit={createEmployee} style={{ padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <input
            placeholder="Full name"
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-heading)' }}
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-heading)' }}
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Temp password (min 6)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-heading)' }}
          />
          <button type="submit" className="btn-primary" disabled={creating} style={{ fontWeight: '700' }}>
            {creating ? 'Creating…' : 'Create Employee'}
          </button>
        </form>
      </div>

      <div className="group-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-light)', background: 'var(--bg-app)' }}>
                <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>EMPLOYEE</th>
                <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>ROLE</th>
                <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>EMAILS SENT</th>
                <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>SMTP</th>
                <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>STATUS</th>
                <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ padding: '8px' }}>
                    <ShimmerTable rows={4} cols={5} />
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>No users yet.</td>
                </tr>
              ) : (
                employees.map((emp) => {
                  const smtpOk = emp.smtpConfigured || isSmtpConfigured(emp.smtp);
                  return (
                    <tr key={emp.uid} style={{ borderBottom: '1px solid var(--border-light)' }}>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: '600', color: 'var(--text-heading)' }}>{emp.displayName || '—'}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{emp.email}</div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '700', color: emp.role === ROLES.ADMIN ? 'var(--primary-color)' : 'var(--text-main)' }}>
                          <Shield size={14} />
                          {(emp.role || 'employee').toUpperCase()}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <button
                          onClick={() => viewMails(emp.uid)}
                          style={{ background: 'transparent', border: 'none', color: '#10b981', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        >
                          <Mail size={14} />
                          {mailCounts[emp.uid] || 0}
                        </button>
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '13px', color: smtpOk ? '#10b981' : 'var(--text-muted)' }}>
                        {smtpOk ? 'Configured' : 'Not set'}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {emp.active === false ? (
                          <span style={{ color: '#ef4444', fontWeight: '600', fontSize: '12px' }}>Disabled</span>
                        ) : (
                          <span style={{ color: '#10b981', fontWeight: '600', fontSize: '12px' }}>Active</span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {emp.uid !== currentUser?.uid && (
                          <button
                            className="btn-secondary"
                            onClick={() => toggleActive(emp)}
                            style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', fontSize: '12px', padding: '6px 10px' }}
                          >
                            {emp.active === false ? <CheckCircle size={14} /> : <Ban size={14} />}
                            {emp.active === false ? 'Enable' : 'Disable'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedUid && (
        <div className="group-card" style={{ marginTop: '24px' }}>
          <div className="group-card-header" style={{ justifyContent: 'space-between' }}>
            <span>Sent mail for selected employee ({selectedMails.length})</span>
            <button onClick={() => setSelectedUid(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
              Close
            </button>
          </div>
          <div style={{ padding: '12px 16px', maxHeight: '320px', overflowY: 'auto' }}>
            {selectedMails.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No emails sent by this user yet.</p>
            ) : (
              selectedMails.map((m) => (
                <div key={m.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border-light)', fontSize: '13px' }}>
                  <div style={{ color: 'var(--text-heading)', fontWeight: '600' }}>{m.to}</div>
                  <div style={{ color: 'var(--text-muted)' }}>
                    {m.message?.subject || 'No subject'} · {m.channel || 'email'}
                    {m.source === 'compose' ? ' · Compose' : m.source === 'bulk' ? ' · Bulk' : m.customerId != null ? ' · CRM' : ''}
                    {m.fileName ? ` · Sheet: ${m.fileName}` : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
