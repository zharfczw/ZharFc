import { initializeApp } from 'firebase/app';
import {
  doc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { sanitizeIdSegment, VALIDATION_LIMITS, type Position } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: false,
      isAnonymous: null,
      tenantId: null,
      providerInfo: [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function getReadableErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return String(error || 'Something went wrong. Please try again.');
}

export async function saveTrialRegistrationToFirebase(input: {
  id?: string;
  fullName: string;
  age: number;
  preferredPosition: Position;
  availabilityNotes: string;
}): Promise<string> {
  const docId = input.id && VALIDATION_LIMITS.idRegex.test(input.id)
    ? input.id
    : sanitizeIdSegment('trial');
  const path = `trialists/${docId}`;

  const fullName = input.fullName.trim().slice(0, VALIDATION_LIMITS.fullNameMax);
  const age = Math.min(70, Math.max(8, Math.round(Number(input.age))));
  const availabilityNotes = input.availabilityNotes
    .trim()
    .slice(0, VALIDATION_LIMITS.shortNotesMax);

  if (fullName.length < 2) {
    throw new Error('Please enter your full name (at least 2 characters).');
  }
  if (!Number.isFinite(age) || age < 8 || age > 70) {
    throw new Error('Please enter a valid age between 8 and 70.');
  }

  try {
    await setDoc(doc(db, 'trialists', docId), {
      fullName,
      age,
      email: '',
      phone: '',
      preferredPosition: input.preferredPosition,
      availabilityNotes,
      source: 'whatsapp',
      status: 'new',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
