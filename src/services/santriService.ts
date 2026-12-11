import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_ACADEMIC_YEAR } from '../types/psb';
import { ActiveStudent, ActiveStudentFormInput } from '../types/santri';
import {
  sanitizeActiveStudentPayload,
  validateActiveStudentInput,
} from '../utils/santriValidation';

function sortByUpdatedDesc(items: ActiveStudent[]): ActiveStudent[] {
  return [...items].sort((a, b) => {
    const tA = a.updatedAt ? (a.updatedAt as Timestamp).toMillis() : 0;
    const tB = b.updatedAt ? (b.updatedAt as Timestamp).toMillis() : 0;
    return tB - tA;
  });
}

export function subscribeActiveStudents(
  uid: string,
  isAdmin: boolean,
  onData: (items: ActiveStudent[]) => void,
  onError: (err: Error) => void
) {
  const path = 'activeStudents';
  const q = isAdmin
    ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(200))
    : query(collection(db, path), where('createdBy', '==', uid), limit(200));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: ActiveStudent[] = snapshot.docs.map((d) => {
        const data = d.data() as Partial<ActiveStudent>;
        return {
          id: d.id,
          ...(data as Omit<ActiveStudent, 'id'>),
          academicYear: data.academicYear || DEFAULT_ACADEMIC_YEAR,
          originSchool: data.originSchool || 'Sekolah Asal Belum Diisi',
          originSchoolAddress: data.originSchoolAddress || '-',
          parentOccupation: data.parentOccupation || 'Lainnya',
          siblingFollowUpStatus: data.siblingFollowUpStatus || 'tidak_ada',
          siblingName: data.siblingName || '',
          siblingEducationLevel: data.siblingEducationLevel || '',
          siblingTargetYear: data.siblingTargetYear || '',
          siblingNotes: data.siblingNotes || '',
        };
      });
      onData(isAdmin ? rows : sortByUpdatedDesc(rows));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export async function createActiveStudent(
  rawInput: ActiveStudentFormInput,
  uid: string,
  email: string
): Promise<string> {
  const err = validateActiveStudentInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeActiveStudentPayload(rawInput);
  const ref = doc(collection(db, 'activeStudents'));
  const path = `activeStudents/${ref.id}`;

  try {
    await setDoc(ref, {
      ...clean,
      createdBy: uid,
      createdByEmail: email.slice(0, 150),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateActiveStudent(
  studentId: string,
  rawInput: ActiveStudentFormInput
): Promise<void> {
  const err = validateActiveStudentInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeActiveStudentPayload(rawInput);
  const path = `activeStudents/${studentId}`;

  try {
    await updateDoc(doc(db, 'activeStudents', studentId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteActiveStudent(studentId: string): Promise<void> {
  const path = `activeStudents/${studentId}`;
  try {
    await deleteDoc(doc(db, 'activeStudents', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
