import React from 'react';
import {
  LayoutDashboard,
  Users,
  MessageSquare,
  LogOut,
  Settings,
  Inbox,
  UserCog,
  FileSpreadsheet,
  PenSquare
} from 'lucide-react';
import { isAdminRole } from '../utils/firestoreData';

export default function Sidebar({
  activeTab,
  setActiveTab,
  customerCount,
  fileName,
  onLogout,
  currentUserProfile
}) {
  const isAdmin = isAdminRole(currentUserProfile?.role);

  return (
    <aside className="sidebar">
      <div>
        <div className="logo-section">
          <h2>ApexFlow</h2>
          <span className="logo-badge">AI CRM</span>
        </div>

        <nav className="nav-links">
          <button
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'customers' ? 'active' : ''}`}
            onClick={() => setActiveTab('customers')}
          >
            <Users size={18} />
            <span>Directory</span>
            {customerCount > 0 && (
              <span style={{ marginLeft: 'auto', fontSize: '11px', opacity: 0.7 }}>{customerCount}</span>
            )}
          </button>

          <button
            className={`nav-item ${activeTab === 'compose' ? 'active' : ''}`}
            onClick={() => setActiveTab('compose')}
          >
            <PenSquare size={18} />
            <span>Compose</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'bulk' ? 'active' : ''}`}
            onClick={() => setActiveTab('bulk')}
          >
            <MessageSquare size={18} />
            <span>Bulk Send</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'outbox' ? 'active' : ''}`}
            onClick={() => setActiveTab('outbox')}
          >
            <Inbox size={18} />
            <span>Outbox</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'uploads' ? 'active' : ''}`}
            onClick={() => setActiveTab('uploads')}
          >
            <FileSpreadsheet size={18} />
            <span>Uploads History</span>
          </button>

          {isAdmin && (
            <button
              className={`nav-item ${activeTab === 'employees' ? 'active' : ''}`}
              onClick={() => setActiveTab('employees')}
            >
              <UserCog size={18} />
              <span>Employee Management</span>
            </button>
          )}

          <button
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={18} />
            <span>Settings & Mail</span>
          </button>
        </nav>
      </div>

      <div className="sidebar-footer">
        {currentUserProfile && (
          <div style={{ marginBottom: '12px', padding: '10px', borderRadius: '6px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ fontSize: '13px', fontWeight: '700', color: '#fff' }}>
              {currentUserProfile.displayName || currentUserProfile.email}
            </div>
            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px', textTransform: 'capitalize' }}>
              {currentUserProfile.role || 'employee'}
            </div>
          </div>
        )}

        <div className="db-status">
          <div className={`status-dot ${fileName ? 'active' : ''}`}></div>
          <span>{fileName ? 'Spreadsheet loaded' : 'No spreadsheet yet'}</span>
        </div>
        {fileName && (
          <div style={{ fontSize: '11px', color: '#64748b', wordBreak: 'break-all', marginTop: '4px' }}>
            {fileName}
          </div>
        )}

        <button
          className="nav-item"
          style={{
            marginTop: 'auto',
            paddingTop: '8px',
            paddingBottom: '8px',
            color: 'var(--text-main)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}
          onClick={onLogout}
        >
          <LogOut size={16} />
          <span style={{ fontSize: '13px', fontWeight: 'bold' }}>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
