import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

const MARKETPLACE_DATABASE_ID =
  process.env.FIREBASE_DATABASE_ID?.trim() ||
  'ai-studio-f2f56a67-4751-4b1b-b39b-1fcedb8d3f72';

function getAdminApp() {
  const existing = getApps()[0];
  if (existing) return existing;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not configured in Vercel.');
  const serviceAccount = JSON.parse(raw) as {
    project_id: string;
    client_email: string;
    private_key: string;
  };
  return initializeApp({
    credential: cert({
      projectId: serviceAccount.project_id,
      clientEmail: serviceAccount.client_email,
      privateKey: serviceAccount.private_key.replace(/\\n/g, '\n'),
    }),
    projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
  });
}

/** Main marketplace records live in the configured named Firestore database. */
export function adminDb() {
  return getFirestore(getAdminApp(), MARKETPLACE_DATABASE_ID);
}

/** Storage Rules can consult only the default database for authorization mirrors. */
export function adminDefaultDb() {
  return getFirestore(getAdminApp());
}

export function adminAuth() {
  return getAuth(getAdminApp());
}

export function adminBucket() {
  return getStorage(getAdminApp()).bucket(process.env.FIREBASE_STORAGE_BUCKET);
}

export async function verifyFirebaseRequest(req: any) {
  const header = String(req.headers?.authorization ?? '');
  const match = header.match(/^Bearer (.+)$/i);
  if (!match) throw new Error('Authentication required.');
  const decoded = await adminAuth().verifyIdToken(match[1], true);
  if (!decoded.email_verified) throw new Error('Verify your email address first.');
  return decoded;
}
