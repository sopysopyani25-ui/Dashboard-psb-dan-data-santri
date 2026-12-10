import { DEFAULT_ACADEMIC_YEAR } from '../types/psb';

export interface GenderTarget {
  putra: number;
  putri: number;
}

export interface PsbQuotaTargets {
  eksternalSmp: GenderTarget;
  internalSma: GenderTarget;
  eksternalSma: GenderTarget;
}

const QUOTA_BY_YEAR_KEY = 'psb_pesantren_quota_by_ta_v1';
const LEGACY_QUOTA_KEY = 'psb_pesantren_quota_targets_v1';

export const DEFAULT_QUOTA_TARGETS: PsbQuotaTargets = {
  eksternalSmp: { putra: 60, putri: 60 },
  internalSma: { putra: 45, putri: 45 },
  eksternalSma: { putra: 30, putri: 30 },
};

function sanitizeNum(val: unknown, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.min(Math.round(num), 9999);
}

function sanitizeTargetObj(raw?: Partial<PsbQuotaTargets>): PsbQuotaTargets {
  return {
    eksternalSmp: {
      putra: sanitizeNum(
        raw?.eksternalSmp?.putra,
        DEFAULT_QUOTA_TARGETS.eksternalSmp.putra
      ),
      putri: sanitizeNum(
        raw?.eksternalSmp?.putri,
        DEFAULT_QUOTA_TARGETS.eksternalSmp.putri
      ),
    },
    internalSma: {
      putra: sanitizeNum(
        raw?.internalSma?.putra,
        DEFAULT_QUOTA_TARGETS.internalSma.putra
      ),
      putri: sanitizeNum(
        raw?.internalSma?.putri,
        DEFAULT_QUOTA_TARGETS.internalSma.putri
      ),
    },
    eksternalSma: {
      putra: sanitizeNum(
        raw?.eksternalSma?.putra,
        DEFAULT_QUOTA_TARGETS.eksternalSma.putra
      ),
      putri: sanitizeNum(
        raw?.eksternalSma?.putri,
        DEFAULT_QUOTA_TARGETS.eksternalSma.putri
      ),
    },
  };
}

export function readAllTargetsMap(): Record<string, PsbQuotaTargets> {
  try {
    const raw = localStorage.getItem(QUOTA_BY_YEAR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, Partial<PsbQuotaTargets>>;
      const cleanMap: Record<string, PsbQuotaTargets> = {};
      for (const [yr, val] of Object.entries(parsed)) {
        cleanMap[yr] = sanitizeTargetObj(val);
      }
      return cleanMap;
    }

    // Migrate legacy single target into DEFAULT_ACADEMIC_YEAR if present
    const legacy = localStorage.getItem(LEGACY_QUOTA_KEY);
    if (legacy) {
      const parsedLegacy = JSON.parse(legacy) as Partial<PsbQuotaTargets>;
      return {
        [DEFAULT_ACADEMIC_YEAR]: sanitizeTargetObj(parsedLegacy),
      };
    }
    return {};
  } catch {
    return {};
  }
}

export function saveAllTargetsMap(
  rawMap: Record<string, Partial<PsbQuotaTargets>>
): Record<string, PsbQuotaTargets> {
  const cleanMap: Record<string, PsbQuotaTargets> = {};
  for (const [yr, val] of Object.entries(rawMap)) {
    cleanMap[yr] = sanitizeTargetObj(val);
  }
  localStorage.setItem(QUOTA_BY_YEAR_KEY, JSON.stringify(cleanMap));
  return cleanMap;
}

export function loadQuotaTargetsForYear(
  academicYear: string,
  allYears: string[]
): PsbQuotaTargets {
  const map = readAllTargetsMap();

  if (academicYear === 'ALL') {
    const yearsToSum = allYears.length > 0 ? allYears : [DEFAULT_ACADEMIC_YEAR];
    return yearsToSum.reduce<PsbQuotaTargets>(
      (acc, yr) => {
        const t = map[yr] || DEFAULT_QUOTA_TARGETS;
        return {
          eksternalSmp: {
            putra: acc.eksternalSmp.putra + t.eksternalSmp.putra,
            putri: acc.eksternalSmp.putri + t.eksternalSmp.putri,
          },
          internalSma: {
            putra: acc.internalSma.putra + t.internalSma.putra,
            putri: acc.internalSma.putri + t.internalSma.putri,
          },
          eksternalSma: {
            putra: acc.eksternalSma.putra + t.eksternalSma.putra,
            putri: acc.eksternalSma.putri + t.eksternalSma.putri,
          },
        };
      },
      {
        eksternalSmp: { putra: 0, putri: 0 },
        internalSma: { putra: 0, putri: 0 },
        eksternalSma: { putra: 0, putri: 0 },
      }
    );
  }

  return map[academicYear] || DEFAULT_QUOTA_TARGETS;
}

export function saveQuotaTargetsForYear(
  academicYear: string,
  targets: PsbQuotaTargets
): PsbQuotaTargets {
  const map = readAllTargetsMap();
  const clean = sanitizeTargetObj(targets);
  const targetKey = academicYear === 'ALL' ? DEFAULT_ACADEMIC_YEAR : academicYear;
  map[targetKey] = clean;
  localStorage.setItem(QUOTA_BY_YEAR_KEY, JSON.stringify(map));
  return clean;
}
