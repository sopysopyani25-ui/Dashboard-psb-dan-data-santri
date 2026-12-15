import {
  DEFAULT_ACADEMIC_YEAR,
  PRESET_ACADEMIC_YEARS,
} from '../types/psb';

export interface AcademicYearConfig {
  years: string[];
  activeYear: string;
  teamName: string;
}

const TA_CONFIG_KEY = 'psb_pesantren_ta_config_v1';
export const MIN_ACADEMIC_YEAR_START = 2024;
export const PAIRED_CYCLE_SANTRI_MIN_START = 2026;
export const PAIRED_CYCLE_PSB_MIN_START = 2027;
export const DEFAULT_PAIRED_PSB_YEAR = '2027/2028';

export function isValidYearFormat(yr: string): boolean {
  return /^\d{4}\/\d{4}$/.test(yr.trim());
}

export function getAcademicYearStart(yr: string): number | null {
  if (!isValidYearFormat(yr)) return null;
  const start = Number(yr.trim().slice(0, 4));
  return Number.isFinite(start) ? start : null;
}

export function shiftAcademicYear(yr: string, delta: number): string {
  if (!isValidYearFormat(yr)) return DEFAULT_ACADEMIC_YEAR;
  const start = Number(yr.trim().slice(0, 4)) + delta;
  return `${start}/${start + 1}`;
}

/**
 * Siklus beriringan (+1 TA PSB) berlaku mulai:
 * - Data Santri Aktif TA 2026/2027 ke atas
 * - Data PSB TA 2027/2028 ke atas
 * Sedangkan PSB TA 2025/2026 & 2026/2027 dan Santri TA 2024/2025 & 2025/2026
 * bersifat pendataan basis data mandiri dan tidak saling memengaruhi.
 */
export function isPairedCyclePsbYear(psbYear: string): boolean {
  const start = getAcademicYearStart(psbYear);
  return start !== null && start >= PAIRED_CYCLE_PSB_MIN_START;
}

export function isPairedCycleSantriYear(santriYear: string): boolean {
  const start = getAcademicYearStart(santriYear);
  return start !== null && start >= PAIRED_CYCLE_SANTRI_MIN_START;
}

export function getPairedPsbYear(santriYear: string): string | null {
  if (!isPairedCycleSantriYear(santriYear)) return null;
  return shiftAcademicYear(santriYear, 1);
}

export function getPairedSantriYear(psbYear: string): string {
  if (psbYear === 'ALL') return 'ALL';
  if (!isValidYearFormat(psbYear)) return DEFAULT_ACADEMIC_YEAR;
  if (isPairedCyclePsbYear(psbYear)) {
    return shiftAcademicYear(psbYear, -1);
  }
  // Untuk PSB basis data (2025/2026 & 2026/2027), jangan geser ke Santri 2024/2025 atau 2025/2026.
  return DEFAULT_ACADEMIC_YEAR;
}

export function isAllowedAcademicYear(yr: string): boolean {
  const startYear = getAcademicYearStart(yr);
  return startYear !== null && startYear >= MIN_ACADEMIC_YEAR_START;
}

export function sortAcademicYears(years: string[]): string[] {
  return Array.from(new Set(years.filter(isAllowedAcademicYear))).sort((a, b) =>
    a.localeCompare(b)
  );
}

export function hasSavedAcademicYearConfig(): boolean {
  try {
    return Boolean(localStorage.getItem(TA_CONFIG_KEY));
  } catch {
    return false;
  }
}

export function loadAcademicYearConfig(): AcademicYearConfig {
  try {
    const raw = localStorage.getItem(TA_CONFIG_KEY);
    if (!raw) {
      return {
        years: [...PRESET_ACADEMIC_YEARS],
        activeYear: DEFAULT_PAIRED_PSB_YEAR,
        teamName: 'Tim Panitia PSB',
      };
    }
    const parsed = JSON.parse(raw) as Partial<AcademicYearConfig>;
    const years = sortAcademicYears([
      ...PRESET_ACADEMIC_YEARS,
      ...(Array.isArray(parsed.years) ? parsed.years : []),
    ]);
    const activeYear =
      parsed.activeYear &&
      (parsed.activeYear === 'ALL' || years.includes(parsed.activeYear))
        ? parsed.activeYear
        : DEFAULT_PAIRED_PSB_YEAR;
    return {
      years,
      activeYear,
      teamName:
        typeof parsed.teamName === 'string' && parsed.teamName.trim()
          ? parsed.teamName.trim().slice(0, 80)
          : 'Tim Panitia PSB',
    };
  } catch {
    return {
      years: [...PRESET_ACADEMIC_YEARS],
      activeYear: DEFAULT_PAIRED_PSB_YEAR,
      teamName: 'Tim Panitia PSB',
    };
  }
}

export function saveAcademicYearConfig(
  config: AcademicYearConfig
): AcademicYearConfig {
  const cleanYears = sortAcademicYears([
    ...PRESET_ACADEMIC_YEARS,
    ...config.years,
  ]);
  const cleanActive =
    config.activeYear === 'ALL' || cleanYears.includes(config.activeYear)
      ? config.activeYear
      : DEFAULT_PAIRED_PSB_YEAR;
  const clean: AcademicYearConfig = {
    years: cleanYears,
    activeYear: cleanActive,
    teamName: (config.teamName || 'Tim Panitia PSB').trim().slice(0, 80),
  };
  localStorage.setItem(TA_CONFIG_KEY, JSON.stringify(clean));
  return clean;
}
