import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  onAuthStateChanged
} from 'firebase/auth';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { serverTimestamp } from 'firebase/firestore';
import { auth, firebaseConfig } from './firebase';
import {
  upsertUserProfile,
  getUserProfile,
  hasAnyAdmin,
  ROLES,
  logActivity
} from './firestoreData';

export { ROLES };

export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function signIn(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  await logActivity({ type: 'login', uid: cred.user.uid, email: cred.user.email });
  return cred.user;
}

/** One-time first admin bootstrap */
export async function bootstrapAdmin({ email, password, displayName }) {
  const exists = await hasAnyAdmin();
  if (exists) throw new Error('An admin already exists. Sign in instead.');

  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const name = (displayName || '').trim() || 'Admin';
  await updateProfile(cred.user, { displayName: name });
  await upsertUserProfile(cred.user.uid, {
    email: email.trim().toLowerCase(),
    displayName: name,
    role: ROLES.ADMIN,
    active: true,
    smtpConfigured: false,
    createdAt: serverTimestamp()
  });
  await logActivity({
    type: 'admin_bootstrap',
    uid: cred.user.uid,
    email: email.trim().toLowerCase()
  });
  return cred.user;
}

/**
 * Create employee without signing out the current admin.
 * Uses a secondary Firebase Auth app instance.
 */
export async function createEmployeeAccount({
  email,
  password,
  displayName,
  role = ROLES.EMPLOYEE,
  createdByUid
}) {
  const appName = `SecondaryAuth_${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, appName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      email.trim().toLowerCase(),
      password
    );
    const name = (displayName || '').trim() || email.split('@')[0];
    await updateProfile(cred.user, { displayName: name });
    await upsertUserProfile(cred.user.uid, {
      email: email.trim().toLowerCase(),
      displayName: name,
      role: role === ROLES.ADMIN ? ROLES.ADMIN : ROLES.EMPLOYEE,
      active: true,
      smtpConfigured: false,
      createdAt: serverTimestamp(),
      createdBy: createdByUid || null
    });
    await signOut(secondaryAuth);
    await logActivity({
      type: 'employee_created',
      uid: createdByUid || null,
      email: null,
      meta: { newUid: cred.user.uid, newEmail: email.trim().toLowerCase() }
    });
    return cred.user.uid;
  } finally {
    try {
      await deleteApp(secondaryApp);
    } catch (_) {}
  }
}

export async function signOutUser() {
  await signOut(auth);
}

export async function loadCurrentProfile(uid) {
  return getUserProfile(uid);
}
