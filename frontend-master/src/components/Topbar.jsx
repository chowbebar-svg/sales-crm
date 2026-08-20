import React, { useRef } from 'react';
import { Search, Upload } from 'lucide-react';

export default function Topbar({
    searchQuery,
    setSearchQuery,
    handleFileUpload,
    selectedRole,
    setSelectedRole
}) {
    const fileInputRef = useRef(null);

    return (
        <header className="topbar">
            <div className="topbar-inner">
                <div className="search-container">
                    <Search size={16} className="text-muted" style={{ flexShrink: 0 }} />
                    <input
                        type="text"
                        placeholder="Search contacts…"
                        className="search-input"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        aria-label="Search contacts"
                    />
                </div>

                <div className="topbar-actions">
                    <select
                        className="role-selector"
                        value={selectedRole}
                        onChange={(e) => setSelectedRole(e.target.value)}
                        title="Select sales role for AI pitches"
                    >
                        <option value="sales_rep">SDR (Meeting Booking)</option>
                        <option value="account_executive">AE (Closing & Value)</option>
                        <option value="sales_director">Sales Director (Strategy)</option>
                    </select>

                    <input
                        type="file"
                        accept=".xlsx, .xls, .csv"
                        className="file-input-hidden"
                        ref={fileInputRef}
                        onChange={handleFileUpload}
                    />

                    <button
                        type="button"
                        className="btn-primary topbar-upload-btn"
                        onClick={() => fileInputRef.current?.click()}
                        title="Upload Excel spreadsheet"
                    >
                        <Upload size={15} />
                        <span>Upload Excel</span>
                    </button>
                </div>
            </div>
        </header>
    );
}
