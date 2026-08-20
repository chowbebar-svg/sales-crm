import React, { useState, useEffect, useRef, useMemo } from 'react';
import { FileText, Plus, Trash2, Save, Pencil, ArrowLeft, RotateCcw, X } from 'lucide-react';
import { saveUserMailTemplates } from '../utils/firestoreData';
import {
  mergeTemplatesForEditor,
  isBuiltinTemplateId,
  BUILTIN_MAIL_TEMPLATES
} from '../utils/messageGenerator';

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

const emptyForm = () => ({
  id: null,
  label: '',
  channel: 'email',
  subject: '',
  body: '',
  builtinKey: null,
  isBuiltin: false
});

export default function MailTemplatesSettings({
  currentUser,
  templates = [],
  initialEditId = null,
  onTemplatesChange,
  onTriggerToast,
  onBack
}) {
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const nameInputRef = useRef(null);

  const listedTemplates = useMemo(() => mergeTemplatesForEditor(templates), [templates]);
  const isEditMode = Boolean(form.id);

  useEffect(() => {
    if (!initialEditId) return;
    const tpl = listedTemplates.find((t) => t.id === initialEditId);
    if (tpl) startEdit(tpl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEditId]);

  useEffect(() => {
    if (!modalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setTimeout(() => nameInputRef.current?.focus(), 50);
    const onKey = (e) => {
      if (e.key === 'Escape') cancelForm();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen]);

  const persist = async (next, message) => {
    if (!currentUser?.uid) return;
    setSaving(true);
    try {
      await saveUserMailTemplates(currentUser.uid, next);
      onTemplatesChange?.(next);
      onTriggerToast?.(message || 'Templates saved.', 'success');
    } catch (e) {
      console.error(e);
      onTriggerToast?.('Failed to save templates: ' + e.message, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const openNew = () => {
    setForm(emptyForm());
    setModalOpen(true);
  };

  const startEdit = (tpl) => {
    setForm({
      id: tpl.id,
      label: tpl.label || '',
      channel: tpl.channel || 'email',
      subject: tpl.subject || '',
      body: tpl.body || '',
      builtinKey: tpl.builtinKey || null,
      isBuiltin: !!tpl.isBuiltin || isBuiltinTemplateId(tpl.id)
    });
    setModalOpen(true);
  };

  const cancelForm = () => {
    setForm(emptyForm());
    setModalOpen(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.label.trim()) {
      onTriggerToast?.('Template name is required.', 'danger');
      return;
    }
    if (!form.body.trim()) {
      onTriggerToast?.('Template body is required.', 'danger');
      return;
    }

    const entry = {
      id: form.id || `tpl_${Date.now()}`,
      label: form.label.trim(),
      channel: form.channel === 'whatsapp' ? 'whatsapp' : 'email',
      subject: form.subject.trim(),
      body: form.body.trim(),
      updatedAt: Date.now(),
      ...(form.builtinKey
        ? { builtinKey: form.builtinKey, isBuiltin: true }
        : isBuiltinTemplateId(form.id)
          ? { builtinKey: String(form.id).replace(/^builtin_/, ''), isBuiltin: true }
          : {})
    };

    const withoutSame = templates.filter((t) => t.id !== entry.id && t.builtinKey !== entry.builtinKey);
    const next = [...withoutSame, entry];

    await persist(next, `Saved “${entry.label}”.`);
    cancelForm();
  };

  const handleDelete = async (tpl) => {
    if (tpl.isBuiltin || isBuiltinTemplateId(tpl.id)) {
      const ok = window.confirm(`Reset “${tpl.label}” to the default template?`);
      if (!ok) return;
      const next = templates.filter((t) => t.id !== tpl.id && t.builtinKey !== tpl.builtinKey);
      await persist(next, `Reset “${tpl.label}” to default.`);
      if (form.id === tpl.id) cancelForm();
      return;
    }

    const ok = window.confirm(`Delete template “${tpl.label}”? This cannot be undone.`);
    if (!ok) return;
    const next = templates.filter((t) => t.id !== tpl.id);
    await persist(next, `Deleted “${tpl.label}”.`);
    if (form.id === tpl.id) cancelForm();
  };

  return (
    <div style={{ width: '100%', boxSizing: 'border-box' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 16,
          marginBottom: 20,
          flexWrap: 'wrap'
        }}
      >
        <div>
          {typeof onBack === 'function' && (
            <button
              type="button"
              className="btn-secondary"
              onClick={onBack}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 12, padding: '8px 12px' }}
            >
              <ArrowLeft size={16} />
              Back to Settings
            </button>
          )}
          <h2
            style={{
              margin: 0,
              fontSize: 26,
              fontWeight: 800,
              color: 'var(--text-heading)',
              display: 'flex',
              alignItems: 'center',
              gap: 10
            }}
          >
            <FileText size={24} />
            Mail Templates
          </h2>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.5, maxWidth: 560 }}>
            Built-in templates are listed below. Use <strong>Edit</strong> or <strong>Add Template</strong> to open a modal.
            Placeholders: <code style={{ fontSize: 12 }}>{'{{name}}'}</code>,{' '}
            <code style={{ fontSize: 12 }}>{'{{company}}'}</code>,{' '}
            <code style={{ fontSize: 12 }}>{'{{sender}}'}</code>,{' '}
            <code style={{ fontSize: 12 }}>{'{{email}}'}</code>
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={openNew}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}
        >
          <Plus size={16} />
          Add Template
        </button>
      </div>

      <div className="group-card" style={{ padding: 0, overflow: 'hidden', width: '100%' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-light)', background: 'var(--bg-app)' }}>
                <th style={{ padding: '14px 16px', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Template Name
                </th>
                <th style={{ padding: '14px 16px', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Type
                </th>
                <th style={{ padding: '14px 16px', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Channel
                </th>
                <th style={{ padding: '14px 16px', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Subject
                </th>
                <th style={{ padding: '14px 16px', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', width: 220 }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {listedTemplates.map((t, idx) => {
                const isBuiltin = t.isBuiltin || isBuiltinTemplateId(t.id);
                return (
                  <tr
                    key={t.id}
                    style={{
                      borderBottom: idx === listedTemplates.length - 1 ? 'none' : '1px solid var(--border-light)'
                    }}
                  >
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-heading)', fontSize: 14 }}>
                        {t.label || 'Untitled'}
                      </div>
                    </td>
                    <td style={{ padding: '14px 16px', fontSize: 12 }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '3px 8px',
                          borderRadius: 6,
                          fontWeight: 700,
                          background: isBuiltin ? 'rgba(29,78,216,0.1)' : 'rgba(100,116,139,0.12)',
                          color: isBuiltin ? 'var(--primary-color)' : 'var(--text-main)'
                        }}
                      >
                        {isBuiltin ? (t.isOverride ? 'Built-in · Edited' : 'Built-in') : 'Custom'}
                      </span>
                    </td>
                    <td style={{ padding: '14px 16px', fontSize: 13, color: 'var(--text-main)', textTransform: 'capitalize' }}>
                      {t.channel || 'email'}
                    </td>
                    <td style={{ padding: '14px 16px', fontSize: 13, color: 'var(--text-muted)', maxWidth: 280 }}>
                      <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.subject || '—'}
                      </span>
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => startEdit(t)}
                          style={{
                            padding: '8px 12px',
                            display: 'inline-flex',
                            gap: 6,
                            alignItems: 'center',
                            fontSize: 12,
                            height: 34
                          }}
                        >
                          <Pencil size={14} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => handleDelete(t)}
                          disabled={saving}
                          style={{
                            padding: '8px 12px',
                            display: 'inline-flex',
                            gap: 6,
                            alignItems: 'center',
                            fontSize: 12,
                            height: 34,
                            color: isBuiltin ? 'var(--text-main)' : '#dc2626',
                            borderColor: isBuiltin ? undefined : 'rgba(220,38,38,0.35)'
                          }}
                        >
                          {isBuiltin ? <RotateCcw size={14} /> : <Trash2 size={14} />}
                          {isBuiltin ? 'Reset' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>
        Showing {BUILTIN_MAIL_TEMPLATES.length} built-in templates
        {templates.filter((t) => !isBuiltinTemplateId(t.id) && !t.builtinKey).length > 0
          ? ` + ${templates.filter((t) => !isBuiltinTemplateId(t.id) && !t.builtinKey).length} custom`
          : ''}
        .
      </p>

      {modalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="template-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) cancelForm();
          }}
        >
          <div
            className="modal-content"
            style={{ width: 'min(560px, calc(100vw - 32px))', maxHeight: '90vh' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 id="template-modal-title" className="modal-title">
                {isEditMode
                  ? `Edit: ${form.label || 'Template'}${form.isBuiltin ? ' (built-in)' : ''}`
                  : 'Create template'}
              </h3>
              <button type="button" className="close-btn" onClick={cancelForm} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="modal-body" style={{ padding: 20, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                    Template name
                  </label>
                  <input
                    ref={nameInputRef}
                    value={form.label}
                    onChange={(e) => setForm({ ...form, label: e.target.value })}
                    placeholder="e.g. Demo invite"
                    style={fieldStyle}
                    disabled={form.isBuiltin}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                    Channel
                  </label>
                  <select
                    value={form.channel}
                    onChange={(e) => setForm({ ...form, channel: e.target.value })}
                    style={fieldStyle}
                  >
                    <option value="email">Email</option>
                    <option value="whatsapp">WhatsApp</option>
                  </select>
                </div>
              </div>

              {form.channel === 'email' && (
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                    Subject
                  </label>
                  <input
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="Meeting with {{company}}"
                    style={fieldStyle}
                  />
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                  Body
                </label>
                <textarea
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                  placeholder={`Hi {{name}},\n\n…\n\nBest,\n{{sender}}`}
                  rows={10}
                  style={{ ...fieldStyle, resize: 'vertical', lineHeight: 1.5, fontFamily: 'inherit', minHeight: 180 }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  justifyContent: 'flex-end',
                  paddingTop: 8,
                  borderTop: '1px solid var(--border-light)'
                }}
              >
                <button type="button" className="btn-secondary" onClick={cancelForm}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={saving}
                  style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}
                >
                  <Save size={14} />
                  {saving ? 'Saving…' : isEditMode ? 'Save Changes' : 'Create Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
