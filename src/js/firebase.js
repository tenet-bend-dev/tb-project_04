import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence
} from 'firebase/auth';
import {
  initializeFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'thedarkknight4564@gmail.com';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId || '';

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
});

const isConfigured = Boolean(
  firebaseConfig &&
    firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id'
);

let app = null;
let auth = null;
let db = null;

if (isConfigured) {
  app = initializeApp(firebaseConfig);
  db = initializeFirestore(
    app,
    { experimentalAutoDetectLongPolling: true },
    firebaseConfig.firestoreDatabaseId
  );
  auth = getAuth(app);
}

export { app, auth, db, isConfigured };

/**
 * Structured Firestore error handler matching security diagnostics contract.
 */
export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid ?? null,
      email: auth?.currentUser?.email ?? null,
      emailVerified: auth?.currentUser?.emailVerified ?? null,
      isAnonymous: auth?.currentUser?.isAnonymous ?? null,
      tenantId: auth?.currentUser?.tenantId ?? null,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Startup connectivity check against Firestore server.
 */
export async function testConnection() {
  if (!db) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore backend unreachable right now; running in offline/local mode until reconnected.');
      return false;
    }
    // Permission denied on nonexistent test/connection doc means server responded normally
    return true;
  }
}

export function subscribeAuth(callback) {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function checkIsAdmin(user) {
  if (!user || !user.emailVerified) return false;
  if (user.email && user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
    return true;
  }
  if (!db) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function signInWithGoogle(sessionOnly = false) {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  await setPersistence(auth, sessionOnly ? browserSessionPersistence : browserLocalPersistence);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signInWithGithub() {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  await setPersistence(auth, browserLocalPersistence);
  const provider = new GithubAuthProvider();
  provider.addScope('read:user');
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signInAsAdminWithPassword(email, password, rememberDevice = false) {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  // On a new device, default to session persistence so credentials are requested fresh unless opted in.
  await setPersistence(auth, rememberDevice ? browserLocalPersistence : browserSessionPersistence);
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function sendAdminVerificationEmail() {
  if (!auth?.currentUser) throw new Error('No signed-in user.');
  await sendEmailVerification(auth.currentUser);
}

export async function signOutUser() {
  if (!auth) return;
  await signOut(auth);
}

// --- User Profile & Synced Bookmarks ---
function resolveProviderId(user) {
  const first = user.providerData?.[0]?.providerId;
  if (first === 'github.com' || first === 'google.com' || first === 'password') {
    return first;
  }
  return 'google.com';
}

export async function loadOrCreateUserProfile(user, localBookmarks = []) {
  if (!db || !user) return null;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const merged = [...new Set([...(Array.isArray(data.bookmarks) ? data.bookmarks : []), ...localBookmarks])].slice(0, 100);
      return { ...data, bookmarks: merged };
    }
    const payload = {
      uid: user.uid,
      displayName: String(user.displayName || user.email?.split('@')[0] || 'Developer').slice(0, 100),
      email: String(user.email || '').slice(0, 200),
      provider: resolveProviderId(user),
      bookmarks: localBookmarks.filter((id) => typeof id === 'string').slice(0, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    await setDoc(ref, payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncUserBookmarks(user, bookmarksArray) {
  if (!db || !user) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const clean = bookmarksArray.filter((id) => typeof id === 'string').slice(0, 100);
  try {
    await updateDoc(ref, {
      bookmarks: clean,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Cloud Tools Catalog (/tools/{toolId}) ---
export function sanitizeToolPayload(raw, authorId, isUpdate = false, existingCreatedAt = null) {
  const slug = String(raw.id || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  const safeUrl = (u) => {
    const trimmed = String(u || '').trim().slice(0, 500);
    if (!trimmed) return '';
    if (trimmed.startsWith('https://') || /^\/[a-zA-Z0-9_./\-]+$/.test(trimmed)) return trimmed;
    return '';
  };

  const languages = (Array.isArray(raw.languages) ? raw.languages : ['CLI'])
    .map((l) => String(l).trim())
    .filter(Boolean)
    .slice(0, 8);
  if (languages.length === 0) languages.push('CLI');

  const tags = (Array.isArray(raw.tags) ? raw.tags : [])
    .map((t) => String(t).trim())
    .filter(Boolean)
    .slice(0, 10);

  const platforms = (Array.isArray(raw.platforms) ? raw.platforms : ['Windows', 'Linux'])
    .map((p) => String(p).trim())
    .filter(Boolean)
    .slice(0, 5);

  const reviewerTakeaways = (Array.isArray(raw.reviewerTakeaways) ? raw.reviewerTakeaways : [])
    .map((s) => String(s).trim())
    .filter(Boolean)
    .slice(0, 6);

  const architectureSteps = (Array.isArray(raw.architectureSteps) ? raw.architectureSteps : [])
    .map((s) => String(s).trim())
    .filter(Boolean)
    .slice(0, 8);

  const flags = (Array.isArray(raw.flags) ? raw.flags : [])
    .filter((f) => f && f.flag)
    .slice(0, 16)
    .map((f) => ({
      flag: String(f.flag).trim().slice(0, 60),
      type: String(f.type || 'string').trim().slice(0, 30),
      default: String(f.default ?? '').trim().slice(0, 100),
      controlType: ['select', 'boolean', 'number', 'text'].includes(f.controlType) ? f.controlType : 'text',
      ...(Array.isArray(f.options) && f.options.length > 0
        ? { options: f.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 12) }
        : {}),
      desc: String(f.desc || '').trim().slice(0, 300)
    }));

  const benchmarks = (Array.isArray(raw.benchmarks) ? raw.benchmarks : [])
    .filter((b) => b && b.metric)
    .slice(0, 6)
    .map((b) => ({
      metric: String(b.metric).trim().slice(0, 100),
      toolLabel: String(b.toolLabel || raw.title || slug).trim().slice(0, 60),
      toolValue: String(b.toolValue || '').trim().slice(0, 40),
      baseLabel: String(b.baseLabel || 'Baseline').trim().slice(0, 60),
      baseValue: String(b.baseValue || '').trim().slice(0, 40),
      delta: String(b.delta || '').trim().slice(0, 40),
      toolPct: Math.max(4, Math.min(100, Number(b.toolPct) || 20)),
      basePct: Math.max(4, Math.min(100, Number(b.basePct) || 85))
    }));

  const snippetsObj = {};
  if (raw.snippets && typeof raw.snippets === 'object') {
    Object.entries(raw.snippets)
      .slice(0, 8)
      .forEach(([lang, code]) => {
        const cleanCode = String(code || '').trim();
        if (cleanCode) snippetsObj[String(lang).trim().slice(0, 30)] = cleanCode.slice(0, 12000);
      });
  }
  if (Object.keys(snippetsObj).length === 0) {
    snippetsObj.CLI = `# Run ${slug}\n${raw.cliCommand || raw.baseCommand || slug}`;
  }

  const simLogs = (Array.isArray(raw.simLogs) ? raw.simLogs : [])
    .filter((l) => l && l.text)
    .slice(0, 12)
    .map((l) => ({
      level: ['info', 'warn', 'success', 'err', 'muted'].includes(l.level) ? l.level : 'info',
      text: String(l.text).trim().slice(0, 300)
    }));

  const payload = {
    id: slug,
    title: String(raw.title || '').trim().slice(0, 80),
    version: String(raw.version || 'v1.0.0').trim().slice(0, 32),
    tagline: String(raw.tagline || '').trim().slice(0, 240),
    category: String(raw.category || 'Fixing & Repair').trim().slice(0, 60),
    utilityType: String(raw.utilityType || 'CLI Utility').trim().slice(0, 60),
    languages,
    tags,
    platforms,
    runtime: String(raw.runtime || 'Cross-Platform Binary').trim().slice(0, 120),
    downloadUrl: safeUrl(raw.downloadUrl),
    repoUrl: safeUrl(raw.repoUrl),
    fileSize: String(raw.fileSize || '').trim().slice(0, 40),
    sha256: String(raw.sha256 || '').trim().slice(0, 128),
    plainSummary: String(raw.plainSummary || '').trim().slice(0, 2000),
    technicalSummary: String(raw.technicalSummary || '').trim().slice(0, 3000),
    reviewerTakeaways,
    architectureSteps,
    baseCommand: String(raw.baseCommand || slug).trim().slice(0, 120),
    cliCommand: String(raw.cliCommand || raw.baseCommand || slug).trim().slice(0, 400),
    flags,
    benchmarks,
    snippets: snippetsObj,
    simPresetLabel: String(raw.simPresetLabel || `${raw.title || slug} Run`).trim().slice(0, 60),
    simCommand: String(raw.simCommand || raw.cliCommand || slug).trim().slice(0, 400),
    simLogs:
      simLogs.length > 0
        ? simLogs
        : [
            { level: 'info', text: `[INIT] Starting ${slug}...` },
            { level: 'success', text: `[DONE] ${slug} finished cleanly (EXIT 0).` }
          ],
    published: raw.published !== false,
    authorId,
    createdAt: isUpdate && existingCreatedAt ? existingCreatedAt : serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  return payload;
}

export async function fetchCloudTools(isAdminUser = false) {
  if (!db) return [];
  const path = 'tools';
  try {
    const q = isAdminUser
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('published', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...d.data(),
      id: d.id,
      _source: 'cloud'
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudTool(rawTool) {
  if (!db || !auth?.currentUser) throw new Error('Admin sign-in required to publish to cloud.');
  const slug = String(rawTool.id || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  if (slug.length < 2) throw new Error('Tool slug ID must be at least 2 characters (a-z, 0-9, hyphens).');

  const path = `tools/${slug}`;
  const ref = doc(db, 'tools', slug);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      const fullPayload = sanitizeToolPayload(rawTool, existingData.authorId, true, existingData.createdAt);
      const { id: _id, authorId: _author, createdAt: _created, ...updatable } = fullPayload;
      await updateDoc(ref, updatable);
      return { ...fullPayload, _source: 'cloud', _updated: true };
    }
    const payload = sanitizeToolPayload(rawTool, auth.currentUser.uid, false, null);
    await setDoc(ref, payload);
    return { ...payload, _source: 'cloud', _updated: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudTool(toolId) {
  if (!db || !auth?.currentUser) throw new Error('Admin sign-in required.');
  const path = `tools/${toolId}`;
  try {
    await deleteDoc(doc(db, 'tools', toolId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Cloud Inquiries (/inquiries/{inquiryId}) ---
export async function fetchCloudInquiries(user, isAdminUser = false) {
  if (!db || !user) return [];
  const path = 'inquiries';
  try {
    const q = isAdminUser
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('authorId', '==', user.uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id, _source: 'cloud' }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudInquiry(entry, user) {
  if (!db || !user) return null;
  const path = `inquiries/${entry.id}`;
  const payload = {
    id: String(entry.id).slice(0, 64),
    authorId: user.uid,
    name: String(entry.name).trim().slice(0, 100),
    email: String(entry.email).trim().slice(0, 200),
    inquiryType: entry.inquiryType,
    utility: String(entry.utility || 'General Platform').trim().slice(0, 100),
    language: entry.language || 'CLI / Bash',
    message: String(entry.message).trim().slice(0, 600),
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  try {
    await setDoc(doc(db, 'inquiries', payload.id), payload);
    return { ...payload, timestamp: new Date().toLocaleString(), _source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudInquiryStatus(inquiryId, status) {
  if (!db || !auth?.currentUser) throw new Error('Admin sign-in required.');
  const path = `inquiries/${inquiryId}`;
  try {
    await updateDoc(doc(db, 'inquiries', inquiryId), {
      status,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudInquiry(inquiryId) {
  if (!db || !auth?.currentUser) throw new Error('Sign-in required.');
  const path = `inquiries/${inquiryId}`;
  try {
    await deleteDoc(doc(db, 'inquiries', inquiryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
