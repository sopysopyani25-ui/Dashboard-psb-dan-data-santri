import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_ACADEMIC_YEAR } from '../types/psb';
import {
  ActiveStudent,
  ActiveStudentFormInput,
  Alumni,
  AlumniFormInput,
  cleanParentOccupation,
} from '../types/santri';
import {
  buildLegacyPsbStudentDocId,
  PromotionPlan,
} from '../utils/promotionPlanner';
import {
  sanitizeActiveStudentPayload,
  sanitizeAlumniPayload,
  validateActiveStudentInput,
  validateAlumniInput,
} from '../utils/santriValidation';

function sortByUpdatedDesc<T extends { updatedAt: Timestamp | null }>(
  items: T[]
): T[] {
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
    ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(500))
    : query(collection(db, path), where('createdBy', '==', uid), limit(500));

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
          parentOccupation: cleanParentOccupation(data.parentOccupation),
          siblingFollowUpStatus: data.siblingFollowUpStatus || 'tidak_ada',
          siblingName: data.siblingName || '',
          siblingEducationLevel: data.siblingEducationLevel || '',
          siblingTargetYear: data.siblingTargetYear || '',
          siblingNotes: data.siblingNotes || '',
          sourceApplicantId: data.sourceApplicantId || '',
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

export async function batchUpdateCloudStudentClasses(
  updates: Array<{ id: string; className: string }>
): Promise<number> {
  if (updates.length === 0) return 0;
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < updates.length; i += CHUNK_SIZE) {
      const chunk = updates.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const cleanClass = (item.className || '').trim().slice(0, 40) || 'Belum Pembagian Rombel';
        batch.update(doc(db, 'activeStudents', item.id), {
          className: cleanClass,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return updates.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'activeStudents');
  }
}

export function subscribeAlumni(
  uid: string,
  isAdmin: boolean,
  onData: (items: Alumni[]) => void,
  onError: (err: Error) => void
) {
  const path = 'alumni';
  const q = isAdmin
    ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(500))
    : query(collection(db, path), where('createdBy', '==', uid), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: Alumni[] = snapshot.docs.map((d) => {
        const data = d.data() as Partial<Alumni>;
        return {
          id: d.id,
          ...(data as Omit<Alumni, 'id'>),
          graduationYear: data.graduationYear || '2027',
          lastAcademicYear: data.lastAcademicYear || DEFAULT_ACADEMIC_YEAR,
          nextDestination: data.nextDestination || '',
          notes: data.notes || '',
          sourceStudentId: data.sourceStudentId || '',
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

export async function createAlumni(
  rawInput: AlumniFormInput,
  uid: string,
  email: string
): Promise<string> {
  const err = validateAlumniInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeAlumniPayload(rawInput);
  const ref = doc(collection(db, 'alumni'));
  const path = `alumni/${ref.id}`;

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

export async function updateAlumni(
  alumniId: string,
  rawInput: AlumniFormInput
): Promise<void> {
  const err = validateAlumniInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeAlumniPayload(rawInput);
  const path = `alumni/${alumniId}`;

  try {
    await updateDoc(doc(db, 'alumni', alumniId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAlumni(alumniId: string): Promise<void> {
  const path = `alumni/${alumniId}`;
  try {
    await deleteDoc(doc(db, 'alumni', alumniId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function executeCloudPromotionAndImport(
  plan: PromotionPlan,
  uid: string,
  email: string
): Promise<{
  promotedCount: number;
  graduatedCount: number;
  importedPsbCount: number;
  createdStudentIds: string[];
  createdAlumniIds: string[];
}> {
  const ops: Array<{
    collectionName: 'activeStudents' | 'alumni';
    payload: ActiveStudentFormInput | AlumniFormInput;
  }> = [
    ...plan.promotedStudents.map((item) => ({
      collectionName: 'activeStudents' as const,
      payload: item.payload,
    })),
    ...plan.importedFromPsb.map((item) => ({
      collectionName: 'activeStudents' as const,
      payload: item.payload,
    })),
    ...plan.graduatedAlumni.map((item) => ({
      collectionName: 'alumni' as const,
      payload: item.payload,
    })),
  ];

  const createdStudentIds: string[] = [];
  const createdAlumniIds: string[] = [];
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const ref = doc(collection(db, op.collectionName));
        if (op.collectionName === 'activeStudents') {
          createdStudentIds.push(ref.id);
        } else {
          createdAlumniIds.push(ref.id);
        }
        batch.set(ref, {
          ...op.payload,
          createdBy: uid,
          createdByEmail: email.slice(0, 150),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return {
      promotedCount: plan.promotedStudents.length,
      graduatedCount: plan.graduatedAlumni.length,
      importedPsbCount: plan.importedFromPsb.length,
      createdStudentIds,
      createdAlumniIds,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'activeStudents|alumni');
  }
}

export async function rollbackCloudPromotionAndImport(
  studentIds: string[],
  alumniIds: string[]
): Promise<{ deletedStudents: number; deletedAlumni: number }> {
  const ops: Array<{ collectionName: 'activeStudents' | 'alumni'; id: string }> = [
    ...studentIds.map((id) => ({ collectionName: 'activeStudents' as const, id })),
    ...alumniIds.map((id) => ({ collectionName: 'alumni' as const, id })),
  ];

  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        batch.delete(doc(db, op.collectionName, op.id));
      }
      await batch.commit();
    }
    return {
      deletedStudents: studentIds.length,
      deletedAlumni: alumniIds.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'activeStudents|alumni');
  }
}

export async function syncCloudAcceptedLegacyPsbItems(
  items: Array<{
    applicantId: string;
    targetAcademicYear: string;
    payload: ActiveStudentFormInput;
  }>,
  uid: string,
  email: string
): Promise<{ importedPsbCount: number; createdStudentIds: string[] }> {
  if (items.length === 0) {
    return { importedPsbCount: 0, createdStudentIds: [] };
  }
  const createdStudentIds: string[] = [];
  const CHUNK_SIZE = 400;
  try {
    const newItems: Array<{
      docId: string;
      payload: ActiveStudentFormInput;
    }> = [];
    for (const item of items) {
      const docId = buildLegacyPsbStudentDocId(
        item.applicantId,
        item.targetAcademicYear
      );
      const ref = doc(db, 'activeStudents', docId);
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) continue;
      newItems.push({ docId, payload: item.payload });
    }

    for (let i = 0; i < newItems.length; i += CHUNK_SIZE) {
      const chunk = newItems.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const entry of chunk) {
        const ref = doc(db, 'activeStudents', entry.docId);
        createdStudentIds.push(ref.id);
        batch.set(ref, {
          ...entry.payload,
          createdBy: uid,
          createdByEmail: email.slice(0, 150),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return {
      importedPsbCount: createdStudentIds.length,
      createdStudentIds,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'activeStudents');
  }
}
