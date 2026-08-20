import React, { useState, useMemo } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { getStatus } from '../utils/aiGenerator';
import { detectEmail, detectPhone } from '../utils/messageGenerator';

export default function CustomerTable({
    records,
    headers,
    selectedIds,
    setSelectedIds,
    activeId,
    setActiveId,
    sortConfig,
    onSort,
    searchQuery,
    onRowClick,
    notes = {},
    outboxMails = [],
    getCustomerKeyById
}) {
    const [currentPage, setCurrentPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [activeFilters, setActiveFilters] = useState({});

    // Reset pagination if search queries modify
    React.useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, activeFilters]);

    // Identify categorical headers that can be filtered on
    const filterableHeaders = useMemo(() => {
        return headers.filter(header => {
            // Don't filter fields containing unique names/emails/phones
            const hl = header.toLowerCase();
            if (hl.includes('name') || hl.includes('email') || hl.includes('phone') || hl.includes('mobile')) return false;

            const values = records.map(r => String(r[header] || '').trim()).filter(Boolean);
            const unique = new Set(values);
            return unique.size >= 2 && unique.size <= 8;
        });
    }, [headers, records]);

    // Options list for categorical filter headers
    const filterOptions = useMemo(() => {
        const opts = {};
        filterableHeaders.forEach(h => {
            const vals = new Set(records.map(r => String(r[h] || '').trim()).filter(Boolean));
            opts[h] = Array.from(vals);
        });
        return opts;
    }, [filterableHeaders, records]);

    // Apply smart search and category dropdown filters
    const filteredRecords = useMemo(() => {
        let result = [...records];

        // 1. Text Search across all columns
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            result = result.filter(r => {
                return headers.some(h => {
                    const val = String(r[h] || '').toLowerCase();
                    return val.includes(query);
                });
            });
        }

        // 2. Dropdown Header Filters
        Object.entries(activeFilters).forEach(([header, filterVal]) => {
            if (filterVal) {
                result = result.filter(r => String(r[header] || '').trim() === filterVal);
            }
        });

        return result;
    }, [records, headers, searchQuery, activeFilters]);

    // Apply Sorting
    const sortedRecords = useMemo(() => {
        if (!sortConfig.key) return filteredRecords;

        return [...filteredRecords].sort((a, b) => {
            let aVal = a[sortConfig.key] || '';
            let bVal = b[sortConfig.key] || '';

            const aNum = Number(aVal);
            const bNum = Number(bVal);

            if (!isNaN(aNum) && !isNaN(bNum) && aVal !== '' && bVal !== '') {
                return sortConfig.direction === 'asc' ? aNum - bNum : bNum - aNum;
            }

            aVal = String(aVal).toLowerCase();
            bVal = String(bVal).toLowerCase();
            if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
            if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [filteredRecords, sortConfig]);

    // Pagination bounds
    const paginatedRecords = useMemo(() => {
        const start = (currentPage - 1) * rowsPerPage;
        return sortedRecords.slice(start, start + rowsPerPage);
    }, [sortedRecords, currentPage, rowsPerPage]);

    const totalPages = Math.ceil(sortedRecords.length / rowsPerPage) || 1;

    // Header select master checkbox toggle
    const isAllSelected = paginatedRecords.length > 0 && paginatedRecords.every(r => selectedIds.includes(r.id));
    const isSomeSelected = paginatedRecords.some(r => selectedIds.includes(r.id)) && !isAllSelected;

    const handleSelectAllToggle = () => {
        if (isAllSelected) {
            // Remove all elements on current page from selected lists
            const pageIds = paginatedRecords.map(r => r.id);
            setSelectedIds(prev => prev.filter(id => !pageIds.includes(id)));
        } else {
            // Add all elements on current page to selected list
            const pageIds = paginatedRecords.map(r => r.id);
            setSelectedIds(prev => Array.from(new Set([...prev, ...pageIds])));
        }
    };

    const handleSelectRow = (id, e) => {
        e.stopPropagation();
        if (selectedIds.includes(id)) {
            setSelectedIds(prev => prev.filter(item => item !== id));
        } else {
            setSelectedIds(prev => [...prev, id]);
        }
    };

    const getBadgeClass = (val, header) => {
        const h = header.toLowerCase();
        // Only apply status colors if header matches status keywords or if the value is typical status string
        if (!h.includes('status') && !h.includes('stage') && !h.includes('phase')) return 'badge-default';

        const l = String(val || '').toLowerCase();
        if (l.includes('active') && !l.includes('inactive')) return 'badge-active';
        if (l.includes('inactive')) return 'badge-inactive';
        if (l.includes('new')) return 'badge-new';
        if (l.includes('qualif')) return 'badge-qualified';
        if (l.includes('interest')) return 'badge-interested';
        if (l.includes('pending') || l.includes('follow')) return 'badge-pending';
        if (l.includes('won') || l.includes('success')) return 'badge-won';
        if (l.includes('lost') || l.includes('fail')) return 'badge-lost';
        return 'badge-default';
    };

    const handleFilterChange = (header, val) => {
        setActiveFilters(prev => ({
            ...prev,
            [header]: val
        }));
    };

    const clearAllFilters = () => {
        setActiveFilters({});
    };

    const outboxIndex = useMemo(() => {
        const byId = new Set();
        const byRecipient = new Set();
        (outboxMails || []).forEach((m) => {
            if (m.customerId != null) byId.add(String(m.customerId));
            if (m.to) byRecipient.add(String(m.to).trim().toLowerCase());
        });
        return { byId, byRecipient };
    }, [outboxMails]);

    const isMatchedInOutbox = (record) => {
        if (outboxIndex.byId.has(String(record.id))) return true;
        const email = detectEmail(record, headers);
        if (email && outboxIndex.byRecipient.has(email.toLowerCase())) return true;
        const phone = detectPhone(record, headers);
        if (phone) {
            const digits = phone.replace(/[^0-9]/g, '');
            if (digits && [...outboxIndex.byRecipient].some((to) => to.replace(/[^0-9]/g, '') === digits)) {
                return true;
            }
        }
        return false;
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            {/* Search Result Dashboard Filter Bar */}
            {filterableHeaders.length > 0 && (
                <div className="filter-strip">
                    <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)' }}>
                        Categorical Filters:
                    </span>
                    {filterableHeaders.map((h, idx) => (
                        <div key={idx} className="filter-badge active">
                            <span>{h}:</span>
                            <select
                                style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '11px', fontWeight: 'inherit', color: 'inherit', padding: '0 4px', cursor: 'pointer' }}
                                value={activeFilters[h] || ''}
                                onChange={(e) => handleFilterChange(h, e.target.value)}
                            >
                                <option value="">All</option>
                                {filterOptions[h]?.map((opt, oIdx) => (
                                    <option key={oIdx} value={opt}>{opt}</option>
                                ))}
                            </select>
                        </div>
                    ))}
                    {Object.keys(activeFilters).some(k => activeFilters[k]) && (
                        <button
                            onClick={clearAllFilters}
                            style={{ background: 'transparent', border: 'none', color: 'var(--danger)', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}
                        >
                            Clear Filters
                        </button>
                    )}
                </div>
            )}

            {/* Main Table Screen */}
            <div className="table-container">
                {paginatedRecords.length === 0 ? (
                    <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                        No records match the active search or filters.
                    </div>
                ) : (
                    <table className="crm-table">
                        <thead>
                            <tr>
                                <th className="checkbox-cell">
                                    <input
                                        type="checkbox"
                                        className="checkbox-custom"
                                        checked={isAllSelected}
                                        ref={el => {
                                            if (el) el.indeterminate = isSomeSelected;
                                        }}
                                        onChange={handleSelectAllToggle}
                                    />
                                </th>
                                <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--text-muted)', fontSize: '13px' }}>Delivery</th>
                                {headers.map((h, idx) => (
                                    <th
                                        key={idx}
                                        onClick={() => onSort(h)}
                                        style={{ cursor: 'pointer', userSelect: 'none' }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <span>{h}</span>
                                            <ArrowUpDown size={12} className="text-muted" />
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedRecords.map((r) => {
                                const customerKey = getCustomerKeyById ? getCustomerKeyById(r.id) : null;
                                const customerNotes = customerKey && notes ? notes[customerKey] : [];
                                const notedAsSent = customerNotes && customerNotes.some((n) => {
                                    const t = String(n.text || '');
                                    return (
                                        t.includes('Sent Bulk') ||
                                        t.includes('Sent SMTP') ||
                                        t.includes('Sent Email') ||
                                        t.includes('Sent WhatsApp')
                                    );
                                });
                                const hasBeenSent = isMatchedInOutbox(r) || notedAsSent;

                                return (
                                <tr
                                    key={r.id}
                                    className={`${activeId === r.id ? 'selected' : ''}`}
                                    style={{
                                        backgroundColor: hasBeenSent && activeId !== r.id ? 'rgba(16, 185, 129, 0.2)' : undefined,
                                        borderLeft: hasBeenSent ? '4px solid #10b981' : '4px solid transparent'
                                    }}
                                    onClick={() => onRowClick ? onRowClick(r.id) : setActiveId(r.id)}
                                >
                                    <td className="checkbox-cell" onClick={(e) => e.stopPropagation()}>
                                        <input
                                            type="checkbox"
                                            className="checkbox-custom"
                                            checked={selectedIds.includes(r.id)}
                                            onChange={(e) => handleSelectRow(r.id, e)}
                                        />
                                    </td>
                                    <td>
                                        {hasBeenSent ? (
                                            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#10b981', padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                                                SENT
                                            </div>
                                        ) : (
                                            <span style={{ color: 'var(--border-color)', paddingLeft: '12px' }}>—</span>
                                        )}
                                    </td>
                                    {headers.map((h, hIdx) => {
                                        const cellVal = r[h];
                                        const isStatus = h.toLowerCase().includes('status') || h.toLowerCase().includes('stage');
                                        return (
                                            <td key={hIdx}>
                                                {isStatus && cellVal ? (
                                                    <span className={`badge ${getBadgeClass(cellVal, h)}`}>
                                                        {cellVal}
                                                    </span>
                                                ) : (
                                                    cellVal || <span style={{ color: 'var(--border-color)' }}>—</span>
                                                )}
                                            </td>
                                        );
                                    })}
                                </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Pagination Foot bar */}
            <div className="pagination" style={{ flexShrink: 0, borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--bg-app)' }}>
                <div style={{ fontSize: '13px' }}>
                    Showing {filteredRecords.length > 0 ? (currentPage - 1) * rowsPerPage + 1 : 0} to{' '}
                    {Math.min(currentPage * rowsPerPage, filteredRecords.length)} of {filteredRecords.length} records
                    {selectedIds.length > 0 && ` (${selectedIds.length} items checked)`}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>Rows:</span>
                        <select
                            value={rowsPerPage}
                            onChange={(e) => {
                                setRowsPerPage(Number(e.target.value));
                                setCurrentPage(1);
                            }}
                            style={{ padding: '4px', borderRadius: '4px', borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-card)', outline: 'none' }}
                        >
                            <option value={5}>5</option>
                            <option value={10}>10</option>
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                        </select>
                    </div>

                    <div className="pagination-controls">
                        <button
                            className="page-btn"
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <span>Page {currentPage} of {totalPages}</span>
                        <button
                            className="page-btn"
                            disabled={currentPage === totalPages}
                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
