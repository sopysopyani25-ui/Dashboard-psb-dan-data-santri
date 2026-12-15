import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TargetLevel } from '../types/psb';
import {
  SIBLING_PROSPECT_STATUS_OPTIONS,
  SiblingFollowUpRecord,
  SiblingProspectStatus,
} from '../utils/siblingProspects';

const LOCAL_SIBLING_FOLLOWUPS_KEY = 'psb_sibling_followups_v1';

function isValidStatus(value: unknown): value is SiblingProspectStatus {
  return (
    typeof value === 'string' &&
    SIBLING_PROSPECT_STATUS_OPTIONS.includes(value as SiblingProspectStatus)
  );
}

export function loadLocalSiblingFollowUps(): Record<
  string,
  SiblingFollowUpRecord
> {
  try {
    const raw = localStorage.getItem(LOCAL_SIBLING_FOLLOWUPS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, SiblingFollowUpRecord>;
    if (!parsed || typeof parsed !== 'object') return {};
    const res: Record<string, SiblingFollowUpRecord> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && isValidStatus(v.status)) {
        res[k] = {
          prospectKey: k,
          targetYear: v.targetYear || '',
          targetLevel: v.targetLevel === 'SMA IT' ? 'SMA IT' : 'SMP IT',
          siblingName: v.siblingName || '',
          status: v.status,
          actualGrade: typeof v.actualGrade === 'string' ? v.actualGrade : '',
          updatedBy: v.updatedBy || 'Admin',
        };
      }
    }
    return res;
  } catch {
    return {};
  }
}

export function saveLocalSiblingFollowUpStatus(
  input: SiblingFollowUpRecord
): Record<string, SiblingFollowUpRecord> {
  const current = loadLocalSiblingFollowUps();
  const next = {
    ...current,
    [input.prospectKey]: input,
  };
  try {
    localStorage.setItem(LOCAL_SIBLING_FOLLOWUPS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function subscribeSiblingFollowUps(
  onData: (records: Record<string, SiblingFollowUpRecord>) => void,
  onError?: (err: Error) => void
) {
  const path = 'siblingFollowUps';
  const q = query(collection(db, path), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, SiblingFollowUpRecord> = {};
      snap.docs.forEach((d) => {
        const data = d.data() as Partial<SiblingFollowUpRecord>;
        if (!isValidStatus(data.status)) return;
        map[d.id] = {
          prospectKey: d.id,
          targetYear: typeof data.targetYear === 'string' ? data.targetYear : '',
          targetLevel: data.targetLevel === 'SMA IT' ? 'SMA IT' : 'SMP IT',
          siblingName:
            typeof data.siblingName === 'string' ? data.siblingName : '',
          status: data.status,
          actualGrade:
            typeof data.actualGrade === 'string' ? data.actualGrade : '',
          updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : 'Admin',
        };
      });
      onData(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError?.(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export async function saveCloudSiblingFollowUpStatus(input: {
  prospectKey: string;
  targetYear: string;
  targetLevel: TargetLevel;
  siblingName: string;
  status: SiblingProspectStatus;
  actualGrade?: string;
  updatedBy: string;
}): Promise<void> {
  const cleanKey = input.prospectKey
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 100);
  if (!cleanKey) {
    throw new Error('Identitas prospek adik santri tidak valid.');
  }
  if (!isValidStatus(input.status)) {
    throw new Error('Status follow-up prospek tidak valid.');
  }

  const path = `siblingFollowUps/${cleanKey}`;
  try {
    await setDoc(
      doc(db, 'siblingFollowUps', cleanKey),
      {
        prospectKey: cleanKey,
        targetYear: input.targetYear.trim().slice(0, 16),
        targetLevel: input.targetLevel,
        siblingName: input.siblingName.trim().slice(0, 120),
        status: input.status,
        actualGrade: (input.actualGrade || '').trim().slice(0, 50),
        updatedBy: (input.updatedBy || 'Admin').trim().slice(0, 150),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
