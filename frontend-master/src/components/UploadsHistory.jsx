import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, RefreshCcw, Archive, Play } from 'lucide-react';
import { listExcelUploads, activateExcelUpload, softArchiveUpload } from '../utils/firestoreData';
import { ShimmerTable } from './Shimmer';

export default function UploadsHistory({
  currentUser,
  isAdmin,
  activeUploadId,
  onActivated,
  onTriggerToast
}) {
  const [uploads, setUploads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const rows = await listExcelUploads();
      setUploads(rows);
    } catch (e) {
      console.error(e);
      onTriggerToast?.('Failed to load uploads: ' + e.message, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const activate = async (id) => {
    setBusyId(id);
    try {
      const data = await activateExcelUpload(id, currentUser?.uid);
      onTriggerToast?.(`Activated: ${data.fileName}`, 'success');
      onActivated?.(data);
      await load();
    } catch (e) {
      onTriggerToast?.(e.message, 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const archive = async (id) => {
    if (!isAdmin) return;
    if (!confirm('Archive this upload? Data is kept; it will not show as active. Employees cannot delete uploads.')) return;
    setBusyId(id);
    try {
      await softArchiveUpload(id);
      onTriggerToast?.('Upload archived (data retained).', 'success');
      await load();
    } catch (e) {
      onTriggerToast?.(e.message, 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const renderDate = (ts) => {
    if (!ts) return '—';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString();
  };

  return (
    <div style={{ padding: '24px', width: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '26px', fontWeight: '800', color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileSpreadsheet size={26} /> Uploads History
          </h2>
          <p style={{ color: 'var(--text-muted)', marginTop: '6px', fontSize: '14px' }}>
            Every Excel is stored in Firebase and cannot be deleted by employees.
            {isAdmin ? ' Admins can activate or soft-archive uploads.' : ' Ask an admin to activate an older file.'}
          </p>
        </div>
        <button className="btn-secondary" onClick={load} style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
          <RefreshCcw size={14} /> Refresh
        </button>
      </div>

      <div className="group-card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 8 }}>
            <ShimmerTable rows={5} cols={5} />
          </div>
        ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-light)', background: 'var(--bg-app)' }}>
              <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>FILE</th>
              <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>RECORDS</th>
              <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>UPLOADED BY</th>
              <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>DATE</th>
              <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>STATUS</th>
              <th style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {uploads.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>No uploads yet.</td>
              </tr>
            ) : (
              uploads.map((u) => {
                const isActive = activeUploadId && u.id === activeUploadId;
                return (
                  <tr key={u.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                    <td style={{ padding: '14px 16px', fontWeight: '600', color: 'var(--text-heading)' }}>{u.fileName}</td>
                    <td style={{ padding: '14px 16px', color: 'var(--text-main)' }}>{u.recordCount ?? '—'}</td>
                    <td style={{ padding: '14px 16px', fontSize: '13px', color: 'var(--text-muted)' }}>
                      {u.uploadedByName || u.uploadedByEmail || '—'}
                    </td>
                    <td style={{ padding: '14px 16px', fontSize: '13px', color: 'var(--text-muted)' }}>{renderDate(u.createdAt)}</td>
                    <td style={{ padding: '14px 16px', fontSize: '12px', fontWeight: '700' }}>
                      {u.archived ? (
                        <span style={{ color: '#f59e0b' }}>Archived</span>
                      ) : isActive ? (
                        <span style={{ color: '#10b981' }}>Active</span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>Stored</span>
                      )}
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {!u.archived && !isActive && isAdmin && (
                          <button
                            className="btn-primary"
                            disabled={busyId === u.id}
                            onClick={() => activate(u.id)}
                            style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', fontSize: '12px', padding: '6px 10px' }}
                          >
                            <Play size={14} /> Activate
                          </button>
                        )}
                        {isAdmin && !u.archived && (
                          <button
                            className="btn-secondary"
                            disabled={busyId === u.id}
                            onClick={() => archive(u.id)}
                            style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', fontSize: '12px', padding: '6px 10px' }}
                          >
                            <Archive size={14} /> Archive
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        )}
      </div>
    </div>
  );
}
