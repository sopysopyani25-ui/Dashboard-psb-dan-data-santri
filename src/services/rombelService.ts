import { Gender } from '../types/psb';
import {
  ActiveStudent,
  ALL_GRADES,
  GradeLevel,
  SMP_GRADES,
} from '../types/santri';

export const UNASSIGNED_ROMBEL = 'Belum Pembagian Rombel';
const ROMBEL_STORAGE_KEY = 'uq_rombel_config_v1';

export interface RombelDefinition {
  id: string;
  name: string; // contoh: "7A", "7B", "7C"
  gradeLevel: GradeLevel;
  gender: Gender;
}

export interface RombelConfig {
  /** Peta konfigurasi rombel per Tahun Ajaran -> per Tingkat Kelas */
  byYear: Record<string, Partial<Record<GradeLevel, RombelDefinition[]>>>;
}

export function genderToRombelLabel(gender: Gender): 'Ikhwan' | 'Akhwat' {
  return gender === 'Putra' ? 'Ikhwan' : 'Akhwat';
}

export function formatRombelLabel(def: Pick<RombelDefinition, 'name' | 'gender'>): string {
  const cleanName = def.name.trim();
  const gLabel = genderToRombelLabel(def.gender);
  if (!cleanName) return gLabel;
  // Hindari duplikasi label seperti "7A (Ikhwan) (Ikhwan)"
  const stripped = cleanName
    .replace(/\s*\((?:ikhwan|akhwat|putra|putri)\)\s*$/i, '')
    .replace(/\s+(?:ikhwan|akhwat|putra|putri)\s*$/i, '')
    .trim();
  return `${stripped || cleanName} (${gLabel})`;
}

export function extractRombelBaseName(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/\s*\((?:ikhwan|akhwat|putra|putri)\)\s*$/i, '')
    .replace(/\s+(?:ikhwan|akhwat|putra|putri|baru|pindahan)\s*$/i, '')
    .replace(/\s*\((?:baru|pindahan)\)\s*$/i, '')
    .trim()
    .toLowerCase();
}

export function isUnassignedRombel(className?: string | null): boolean {
  const trimmed = (className || '').trim();
  if (!trimmed || trimmed === '-') return true;
  const lower = trimmed.toLowerCase();
  return (
    lower === UNASSIGNED_ROMBEL.toLowerCase() ||
    lower === 'belum dibagi' ||
    lower === 'belum ada rombel' ||
    /\((?:baru|pindahan)\)$/i.test(trimmed)
  );
}

export function getGradeNumber(gradeLevel: GradeLevel): string {
  return gradeLevel.replace(/\D/g, '') || '7';
}

export function createDefaultRombelsForGrade(gradeLevel: GradeLevel): RombelDefinition[] {
  const num = getGradeNumber(gradeLevel);
  const isSmp = (SMP_GRADES as string[]).includes(gradeLevel);
  if (isSmp) {
    return [
      { id: `${num}A`, name: `${num}A`, gradeLevel, gender: 'Putra' },
      { id: `${num}B`, name: `${num}B`, gradeLevel, gender: 'Putra' },
      { id: `${num}C`, name: `${num}C`, gradeLevel, gender: 'Putri' },
    ];
  }
  return [
    { id: `${num}A`, name: `${num}A`, gradeLevel, gender: 'Putra' },
    { id: `${num}B`, name: `${num}B`, gradeLevel, gender: 'Putri' },
  ];
}

export function makeDefaultRombelMap(): Partial<Record<GradeLevel, RombelDefinition[]>> {
  const map: Partial<Record<GradeLevel, RombelDefinition[]>> = {};
  for (const grade of ALL_GRADES) {
    map[grade] = createDefaultRombelsForGrade(grade);
  }
  return map;
}

export function sanitizeRombelConfig(raw: unknown): RombelConfig {
  const result: RombelConfig = { byYear: {} };
  if (!raw || typeof raw !== 'object') return result;
  const rawByYear = (raw as { byYear?: unknown }).byYear;
  if (!rawByYear || typeof rawByYear !== 'object') return result;

  for (const [yr, yearVal] of Object.entries(rawByYear as Record<string, unknown>)) {
    if (!/^\d{4}\/\d{4}$/.test(yr)) continue;
    if (!yearVal || typeof yearVal !== 'object') continue;
    const gradeMap: Partial<Record<GradeLevel, RombelDefinition[]>> = {};
    for (const grade of ALL_GRADES) {
      const list = (yearVal as Record<string, unknown>)[grade];
      if (!Array.isArray(list)) continue;
      const cleaned: RombelDefinition[] = [];
      const seenLabels = new Set<string>();
      for (const entry of list.slice(0, 6)) {
        if (!entry || typeof entry !== 'object') continue;
        const item = entry as Partial<RombelDefinition>;
        const name = (item.name || '').trim().slice(0, 24);
        if (!name) continue;
        const gender: Gender = item.gender === 'Putri' ? 'Putri' : 'Putra';
        const formatted = formatRombelLabel({ name, gender }).toLowerCase();
        if (seenLabels.has(formatted)) continue;
        seenLabels.add(formatted);
        cleaned.push({
          id: (item.id || `${grade}_${cleaned.length + 1}`).toString().slice(0, 40),
          name,
          gradeLevel: grade,
          gender,
        });
      }
      if (cleaned.length > 0) {
        gradeMap[grade] = cleaned;
      }
    }
    if (Object.keys(gradeMap).length > 0) {
      result.byYear[yr] = gradeMap;
    }
  }
  return result;
}

export function loadRombelConfig(): RombelConfig {
  if (typeof window === 'undefined') return { byYear: {} };
  try {
    const raw = window.localStorage.getItem(ROMBEL_STORAGE_KEY);
    if (!raw) return { byYear: {} };
    return sanitizeRombelConfig(JSON.parse(raw));
  } catch {
    return { byYear: {} };
  }
}

export function saveRombelConfig(config: RombelConfig): RombelConfig {
  const clean = sanitizeRombelConfig(config);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ROMBEL_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore quota error
    }
  }
  return clean;
}

export function getRombelsForGrade(
  config: RombelConfig,
  academicYear: string,
  gradeLevel: GradeLevel
): RombelDefinition[] {
  const yearMap = config.byYear[academicYear];
  if (yearMap && yearMap[gradeLevel] && yearMap[gradeLevel]!.length > 0) {
    return yearMap[gradeLevel]!;
  }
  // Fallback ke konfigurasi TA terdekat yang pernah disimpan jika ada
  const configuredYears = Object.keys(config.byYear).sort((a, b) =>
    b.localeCompare(a)
  );
  for (const yr of configuredYears) {
    const list = config.byYear[yr]?.[gradeLevel];
    if (list && list.length > 0) return list;
  }
  return createDefaultRombelsForGrade(gradeLevel);
}

export function getRombelsForGradeAndGender(
  config: RombelConfig,
  academicYear: string,
  gradeLevel: GradeLevel,
  gender: Gender
): RombelDefinition[] {
  return getRombelsForGrade(config, academicYear, gradeLevel).filter(
    (r) => r.gender === gender
  );
}

export function doesStudentMatchRombel(
  student: Pick<ActiveStudent, 'className' | 'gradeLevel' | 'gender'>,
  rombel: RombelDefinition
): boolean {
  if (student.gradeLevel !== rombel.gradeLevel) return false;
  if (student.gender !== rombel.gender) return false;
  if (isUnassignedRombel(student.className)) return false;

  const studentRaw = (student.className || '').trim().toLowerCase();
  const rombelFormatted = formatRombelLabel(rombel).toLowerCase();
  if (studentRaw === rombelFormatted) return true;

  const studentBase = extractRombelBaseName(student.className);
  const rombelBase = extractRombelBaseName(rombel.name);
  return Boolean(studentBase && rombelBase && studentBase === rombelBase);
}

export function resolveStudentDisplayRombel(
  student: Pick<ActiveStudent, 'className' | 'gradeLevel' | 'gender'>,
  config: RombelConfig,
  academicYear: string
): { label: string; value: string; assigned: boolean } {
  if (isUnassignedRombel(student.className)) {
    return { label: UNASSIGNED_ROMBEL, value: UNASSIGNED_ROMBEL, assigned: false };
  }
  const rombels = getRombelsForGrade(config, academicYear, student.gradeLevel);
  const matched = rombels.find((r) => doesStudentMatchRombel(student, r));
  if (matched) {
    const label = formatRombelLabel(matched);
    return { label, value: label, assigned: true };
  }
  return {
    label: student.className.trim(),
    value: student.className.trim(),
    assigned: true,
  };
}

export function getNextRombelLetter(existing: RombelDefinition[]): string {
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const used = new Set(
    existing.map((r) => {
      const m = r.name.trim().toUpperCase().match(/[A-Z]$/);
      return m ? m[0] : '';
    })
  );
  for (const ch of letters) {
    if (!used.has(ch)) return ch;
  }
  return String(existing.length + 1);
}

export function computeAutoDistributeUpdates(
  students: ActiveStudent[],
  targetRombels: RombelDefinition[],
  order: 'alphabetical' | 'random'
): Array<{ id: string; className: string }> {
  if (students.length === 0 || targetRombels.length === 0) return [];
  const pool = [...students];
  if (order === 'alphabetical') {
    pool.sort((a, b) => a.fullName.localeCompare(b.fullName));
  } else {
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
  }
  return pool.map((student, idx) => {
    const rombel = targetRombels[idx % targetRombels.length];
    return {
      id: student.id,
      className: formatRombelLabel(rombel),
    };
  });
}
