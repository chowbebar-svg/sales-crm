import React, { useState } from 'react';
import { User, Briefcase, TrendingUp, History, ClipboardList, CheckSquare, Plus, FileText, Trash, Calendar, PieChart } from 'lucide-react';
import { getCompany, getFullName } from '../utils/aiGenerator';

export default function CustomerDetails({
    customer,
    headers,
    notes,
    setNotes,
    tasks,
    setTasks,
    customerKey
}) {
    const [newNote, setNewNote] = useState("");
    const [taskText, setTaskText] = useState("");
    const [taskDate, setTaskDate] = useState("");

    if (!customer) {
        return (
            <div className="no-selection-state">
                <User size={32} />
                <p style={{ marginTop: '12px' }}>Select a customer from the directory to review their detailed file sheets.</p>
            </div>
        );
    }

    // Get category routing classifier
    const getFieldCategory = (header) => {
        const h = header.toLowerCase();

        if (h.includes('name') || h.includes('phone') || h.includes('mobile') || h.includes('email') ||
            h.includes('address') || h.includes('city') || h.includes('country') || h.includes('contact') ||
            h.includes('title') || h.includes('role') || h.includes('gender') || h.includes('age') || h.includes('profile')) {
            return 'Customer Information';
        }

        if (h.includes('company') || h.includes('organization') || h.includes('org') || h.includes('corporation') ||
            h.includes('industry') || h.includes('website') || h.includes('url') || h.includes('domain') ||
            h.includes('employee') || h.includes('size') || h.includes('revenue') || h.includes('business') || h.includes('sector')) {
            return 'Business Details';
        }

        if (h.includes('amount') || h.includes('price') || h.includes('budget') || h.includes('deal') ||
            h.includes('pipeline') || h.includes('status') || h.includes('stage') || h.includes('source') ||
            h.includes('owner') || h.includes('assignee') || h.includes('rep') || h.includes('value') || h.includes('sale') || h.includes('worth')) {
            return 'Sales Information';
        }

        if (h.includes('history') || h.includes('activity') || h.includes('log') || h.includes('touchpoint') || h.includes('last contact') || h.includes('date') || h.includes('time')) {
            return 'Communication History';
        }

        return 'Custom Fields';
    };

    // Group columns by category and ensure we only display non-empty fields
    const groupedFields = {
        'Customer Information': [],
        'Business Details': [],
        'Sales Information': [],
        'Communication History': [],
        'Custom Fields': []
    };

    headers.forEach(h => {
        const val = String(customer[h] || '').trim();
        if (val !== undefined && val !== "") {
            const cat = getFieldCategory(h);
            groupedFields[cat].push({ header: h, value: val });
        }
    });

    // Category Icon helper
    const getCategoryIcon = (cat) => {
        switch (cat) {
            case 'Customer Information': return <User size={15} className="text-muted" />;
            case 'Business Details': return <Briefcase size={15} className="text-muted" />;
            case 'Sales Information': return <TrendingUp size={15} className="text-muted" />;
            case 'Communication History': return <History size={15} className="text-muted" />;
            default: return <ClipboardList size={15} className="text-muted" />;
        }
    };

    // Notes interactions
    const customerNotes = notes[customerKey] || [];

    const handleAddNote = (e) => {
        e.preventDefault();
        if (!newNote.trim()) return;

        const timestamp = new Date().toLocaleString();
        const updatedNotes = [...customerNotes, { text: newNote, date: timestamp }];

        setNotes(prev => {
            const next = { ...prev, [customerKey]: updatedNotes };
            return next;
        });
        setNewNote("");
    };

    const handleDeleteNote = (idx) => {
        const updatedNotes = customerNotes.filter((_, i) => i !== idx);
        setNotes(prev => {
            const next = { ...prev, [customerKey]: updatedNotes };
            return next;
        });
    };

    // Tasks interactions
    const customerTasks = tasks[customerKey] || [];

    const handleAddTask = (e) => {
        e.preventDefault();
        if (!taskText.trim()) return;

        const newTask = {
            id: Date.now(),
            text: taskText,
            dueDate: taskDate || 'No Due Date',
            completed: false
        };

        const updatedTasks = [...customerTasks, newTask];

        setTasks(prev => {
            const next = { ...prev, [customerKey]: updatedTasks };
            return next;
        });
        setTaskText("");
        setTaskDate("");
    };

    const handleToggleTask = (id) => {
        const updatedTasks = customerTasks.map(t =>
            t.id === id ? { ...t, completed: !t.completed } : t
        );

        setTasks(prev => {
            const next = { ...prev, [customerKey]: updatedTasks };
            return next;
        });
    };

    const handleDeleteTask = (id) => {
        const updatedTasks = customerTasks.filter(t => t.id !== id);
        setTasks(prev => {
            const next = { ...prev, [customerKey]: updatedTasks };
            return next;
        });
    };

    // Calculate quantitative metrics for the user graphs
    const numericFields = [];
    headers.forEach(h => {
        const hLow = h.toLowerCase();
        // Skip keys that are numeric but represent identifiers, dates, blocks, etc.
        if (hLow.includes('id') || hLow.includes('date') || hLow.includes('time') ||
            hLow.includes('zip') || hLow.includes('phone') || hLow.includes('code') ||
            hLow.includes('year') || hLow.includes('score')) return;

        const rawVal = customer[h];
        if (!rawVal) return;

        // Strip common currency markings and commas
        let cleanedVal = String(rawVal).replace(/[$€£,]/g, '').trim();

        const num = parseFloat(cleanedVal);
        if (!isNaN(num) && isFinite(cleanedVal) && cleanedVal !== "") {
            numericFields.push({ header: h, value: num, raw: rawVal });
        }
    });

    const maxNumericValue = numericFields.length > 0 ? Math.max(...numericFields.map(f => Math.abs(f.value))) : 1;

    return (
        <div className="drawer-container">
            {/* File Header Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingBottom: '12px', borderBottom: '1px solid var(--border-light)' }}>
                <h3 style={{ fontSize: '20px', fontWeight: '800' }}>
                    {getFullName(customer, headers)}
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                    {getCompany(customer, headers) !== 'N/A' ? `Company: ${getCompany(customer, headers)}` : 'Independent Client Account'}
                </p>
            </div>

            {/* Categories Content Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {Object.entries(groupedFields).map(([cat, fields]) => {
                    if (fields.length === 0) return null;
                    return (
                        <div key={cat} className="group-card">
                            <div className="group-card-header">
                                {getCategoryIcon(cat)}
                                <span>{cat}</span>
                            </div>
                            <div className="group-card-content">
                                {fields.map((f, idx) => (
                                    <div key={idx} className="detail-row">
                                        <span className="detail-label">{f.header}</span>
                                        <span className="detail-value">{f.value}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Quantitative Metrics Chart */}
            {numericFields.length > 0 && (
                <div className="group-card">
                    <div className="group-card-header">
                        <PieChart size={15} className="text-muted" />
                        <span>Interactive Field Graph Metrics</span>
                    </div>
                    <div className="group-card-content">
                        <div className="chart-bars-container" style={{ marginTop: '0' }}>
                            {numericFields.map((f, i) => {
                                const fillPercentage = (Math.abs(f.value) / maxNumericValue) * 100;
                                return (
                                    <div key={i} className="chart-bar-row">
                                        <div className="chart-bar-label" title={f.header}>{f.header}</div>
                                        <div className="chart-bar-track">
                                            <div
                                                className="chart-bar-fill"
                                                style={{ width: `${Math.max(fillPercentage, 1)}%` }}
                                            />
                                        </div>
                                        <div className="chart-bar-value" style={{ width: 'auto', minWidth: '40px' }}>
                                            {f.raw}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Internal Notes card */}
            <div className="group-card">
                <div className="group-card-header">
                    <FileText size={15} className="text-muted" />
                    <span>Internal CRM Notes ({customerNotes.length})</span>
                </div>
                <div className="group-card-content">
                    <div className="notes-list">
                        {customerNotes.length === 0 ? (
                            <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', fontSize: '12px' }}>
                                No notes logged for this customer.
                            </p>
                        ) : (
                            customerNotes.map((n, idx) => (
                                <div key={idx} className="note-item">
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <p style={{ fontWeight: '500', color: 'var(--text-heading)', wordBreak: 'break-all' }}>{n.text}</p>
                                        <button
                                            onClick={() => handleDeleteNote(idx)}
                                            style={{ border: 'none', background: 'transparent', color: 'var(--danger)', cursor: 'pointer', padding: '0 4px' }}
                                        >
                                            <Trash size={12} />
                                        </button>
                                    </div>
                                    <div className="note-meta">
                                        <span>Account Manager</span>
                                        <span>{n.date}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <form onSubmit={handleAddNote} className="note-input-grid">
                        <input
                            type="text"
                            placeholder="Type note (press enter)..."
                            className="note-input"
                            value={newNote}
                            onChange={(e) => setNewNote(e.target.value)}
                        />
                        <button type="submit" className="btn-primary" style={{ padding: '6px 12px', borderRadius: '4px' }}>
                            <Plus size={14} />
                        </button>
                    </form>
                </div>
            </div>

            {/* Tasks card list */}
            <div className="group-card">
                <div className="group-card-header">
                    <CheckSquare size={15} className="text-muted" />
                    <span>Follow-up Action Tasks ({customerTasks.length})</span>
                </div>
                <div className="group-card-content">
                    <div className="notes-list">
                        {customerTasks.length === 0 ? (
                            <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', fontSize: '12px' }}>
                                No active tasks. Create one below to stay productive!
                            </p>
                        ) : (
                            customerTasks.map((t) => (
                                <div key={t.id} className="task-item">
                                    <div className="task-checker">
                                        <input
                                            type="checkbox"
                                            checked={t.completed}
                                            className="checkbox-custom"
                                            onChange={() => handleToggleTask(t.id)}
                                        />
                                        <span className={t.completed ? 'completed' : ''} style={{ fontWeight: '600' }}>
                                            {t.text}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        {t.dueDate !== 'No Due Date' && (
                                            <span className="task-due-badge">
                                                Due: {t.dueDate}
                                            </span>
                                        )}
                                        <button
                                            onClick={() => handleDeleteTask(t.id)}
                                            style={{ border: 'none', background: 'transparent', color: 'var(--danger)', cursor: 'pointer' }}
                                        >
                                            <Trash size={12} />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <form onSubmit={handleAddTask} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                        <input
                            type="text"
                            placeholder="Task description (e.g. Schedule Call)"
                            className="note-input"
                            value={taskText}
                            onChange={(e) => setTaskText(e.target.value)}
                            required
                        />
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <input
                                type="date"
                                className="note-input"
                                value={taskDate}
                                onChange={(e) => setTaskDate(e.target.value)}
                                style={{ fontSize: '11px' }}
                            />
                            <button type="submit" className="btn-primary" style={{ padding: '6px 12px', flexShrink: 0, borderRadius: '4px' }}>
                                Create Task
                            </button>
                        </div>
                    </form>
                </div>
            </div>

        </div>
    );
}
