import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  addDoc,
  writeBatch
} from 'firebase/firestore';
import { db } from './firebase';

export const ROLES = {
  ADMIN: 'admin',
  EMPLOYEE: 'employee'
};

export async function getUserProfile(uid) {
  if (!uid) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return { uid, ...snap.data() };
}

/** Retry until Firestore user doc exists (fixes signup race with onAuthStateChanged) */
export async function waitForUserProfile(uid, { attempts = 8, delayMs = 250 } = {}) {
  for (let i = 0; i < attempts; i++) {
    try {
      const profile = await getUserProfile(uid);
      if (profile?.role) return profile;
    } catch (e) {
      console.warn('waitForUserProfile attempt', i + 1, e?.message || e);
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return getUserProfile(uid);
}

export function normalizeRole(role) {
  return String(role || '').trim().toLowerCase();
}

export function isAdminRole(role) {
  return normalizeRole(role) === ROLES.ADMIN;
}

export async function upsertUserProfile(uid, data) {
  await setDoc(
    doc(db, 'users', uid),
    {
      ...data,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function listEmployees() {
  try {
    const snap = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc')));
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  } catch (e) {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  }
}

export async function hasAnyAdmin() {
  try {
    const q = query(collection(db, 'users'), where('role', '==', ROLES.ADMIN), limit(1));
    const snap = await getDocs(q);
    return !snap.empty;
  } catch (e) {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.some((d) => d.data().role === ROLES.ADMIN);
  }
}

export async function setEmployeeActive(uid, active) {
  await updateDoc(doc(db, 'users', uid), {
    active: Boolean(active),
    updatedAt: serverTimestamp()
  });
}

export async function saveUserSmtp(uid, smtp) {
  await setDoc(
    doc(db, 'users', uid),
    {
      smtp,
      smtpConfigured: true,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function logActivity({ type, uid, email, meta = {} }) {
  try {
    await addDoc(collection(db, 'activityLog'), {
      type,
      uid: uid || null,
      email: email || null,
      meta,
      createdAt: serverTimestamp()
    });
  } catch (e) {
    console.error('activityLog error', e);
  }
}

/** Save immutable Excel upload + set as active workspace */
export async function saveExcelUpload({
  fileName,
  headers,
  records,
  uploadedByUid,
  uploadedByEmail,
  uploadedByName
}) {
  const uploadRef = doc(collection(db, 'excelUploads'));
  const uploadId = uploadRef.id;

  const meta = {
    fileName,
    headers,
    recordCount: records.length,
    uploadedByUid: uploadedByUid || null,
    uploadedByEmail: uploadedByEmail || null,
    uploadedByName: uploadedByName || null,
    archived: false,
    createdAt: serverTimestamp()
  };

  // Store records on upload doc (typical CRM sheets fit; history stays immutable)
  await setDoc(uploadRef, {
    ...meta,
    records
  });

  // Also chunk into subcollection for large-sheet safety / querying
  const batchSize = 400;
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = writeBatch(db);
    const slice = records.slice(i, i + batchSize);
    slice.forEach((r) => {
      const recRef = doc(collection(db, 'excelUploads', uploadId, 'records'));
      batch.set(recRef, r);
    });
    await batch.commit();
  }

  await setDoc(
    doc(db, 'workspace', 'active'),
    {
      uploadId,
      fileName,
      headers,
      records,
      recordCount: records.length,
      updatedAt: serverTimestamp(),
      updatedByUid: uploadedByUid || null
    },
    { merge: true }
  );

  await logActivity({
    type: 'excel_upload',
    uid: uploadedByUid,
    email: uploadedByEmail,
    meta: { uploadId, fileName, recordCount: records.length }
  });

  return uploadId;
}

export async function loadActiveWorkspace() {
  const snap = await getDoc(doc(db, 'workspace', 'active'));
  if (!snap.exists()) return null;
  return snap.data();
}

export async function loadWorkspaceNotesTasks() {
  const snap = await getDoc(doc(db, 'workspace', 'active'));
  if (!snap.exists()) return { notes: {}, tasks: {} };
  const data = snap.data();
  return {
    notes: data.notes || {},
    tasks: data.tasks || {}
  };
}

export async function saveWorkspaceNotes(notes) {
  await setDoc(doc(db, 'workspace', 'active'), { notes, updatedAt: serverTimestamp() }, { merge: true });
}

export async function saveWorkspaceTasks(tasks) {
  await setDoc(doc(db, 'workspace', 'active'), { tasks, updatedAt: serverTimestamp() }, { merge: true });
}

export async function listExcelUploads() {
  try {
    const snap = await getDocs(query(collection(db, 'excelUploads'), orderBy('createdAt', 'desc')));
    return snap.docs.map((d) => {
      const data = d.data();
      const { records, ...rest } = data;
      return { id: d.id, ...rest };
    });
  } catch (e) {
    const snap = await getDocs(collection(db, 'excelUploads'));
    return snap.docs.map((d) => {
      const data = d.data();
      const { records, ...rest } = data;
      return { id: d.id, ...rest };
    });
  }
}

export async function activateExcelUpload(uploadId, activatedByUid) {
  const snap = await getDoc(doc(db, 'excelUploads', uploadId));
  if (!snap.exists()) throw new Error('Upload not found');
  const data = snap.data();
  if (data.archived) throw new Error('Upload is archived');

  let records = data.records;
  if (!records || !records.length) {
    const recSnap = await getDocs(collection(db, 'excelUploads', uploadId, 'records'));
    records = recSnap.docs.map((d) => d.data());
  }

  await setDoc(
    doc(db, 'workspace', 'active'),
    {
      uploadId,
      fileName: data.fileName,
      headers: data.headers,
      records,
      recordCount: records.length,
      updatedAt: serverTimestamp(),
      updatedByUid: activatedByUid || null
    },
    { merge: true }
  );

  return { fileName: data.fileName, headers: data.headers, records };
}

export async function softArchiveUpload(uploadId) {
  await updateDoc(doc(db, 'excelUploads', uploadId), {
    archived: true,
    archivedAt: serverTimestamp()
  });
}

export async function fetchMail({ onlyUid = null } = {}) {
  let q;
  if (onlyUid) {
    q = query(collection(db, 'mail'), where('sentByUid', '==', onlyUid), orderBy('createdAt', 'desc'));
  } else {
    q = query(collection(db, 'mail'), orderBy('createdAt', 'desc'));
  }
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    // Fallback if composite index missing: fetch all and filter client-side
    const snap = await getDocs(query(collection(db, 'mail'), orderBy('createdAt', 'desc')));
    let rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (onlyUid) rows = rows.filter((m) => m.sentByUid === onlyUid);
    return rows;
  }
}

export async function countMailsByUser() {
  const snap = await getDocs(collection(db, 'mail'));
  const counts = {};
  snap.docs.forEach((d) => {
    const uid = d.data().sentByUid || 'unknown';
    counts[uid] = (counts[uid] || 0) + 1;
  });
  return counts;
}

export async function loadUserAiAnswers(uid) {
  if (!uid) return {};
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return {};
  return snap.data().aiAnswers || {};
}

export async function saveUserAiAnswers(uid, aiAnswers) {
  if (!uid) return;
  await setDoc(
    doc(db, 'users', uid),
    { aiAnswers, updatedAt: serverTimestamp() },
    { merge: true }
  );
}

/** Custom mail templates on users/{uid}.mailTemplates */
export async function loadUserMailTemplates(uid) {
  if (!uid) return [];
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return [];
  const list = snap.data().mailTemplates;
  return Array.isArray(list) ? list : [];
}

export async function saveUserMailTemplates(uid, mailTemplates) {
  if (!uid) return;
  await setDoc(
    doc(db, 'users', uid),
    { mailTemplates: Array.isArray(mailTemplates) ? mailTemplates : [], updatedAt: serverTimestamp() },
    { merge: true }
  );
}
