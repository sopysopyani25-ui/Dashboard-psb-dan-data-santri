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
export const MIN_ACADEMIC_YEAR_START = 2025;

export function isValidYearFormat(yr: string): boolean {
  return /^\d{4}\/\d{4}$/.test(yr.trim());
}

export function shiftAcademicYear(yr: string, delta: number): string {
  if (!isValidYearFormat(yr)) return DEFAULT_ACADEMIC_YEAR;
  const start = Number(yr.trim().slice(0, 4)) + delta;
  return `${start}/${start + 1}`;
}

export function getPairedSantriYear(
  psbYear: string,
  existingStudents?: Array<{ academicYear: string }>
): string {
  if (psbYear === 'ALL') return 'ALL';
  if (!isValidYearFormat(psbYear)) return DEFAULT_ACADEMIC_YEAR;
  const minusOne = shiftAcademicYear(psbYear, -1);
  if (
    psbYear === DEFAULT_ACADEMIC_YEAR &&
    existingStudents &&
    existingStudents.length > 0
  ) {
    const hasMinusOne = existingStudents.some(
      (s) => s.academicYear === minusOne
    );
    const hasSameYear = existingStudents.some(
      (s) => s.academicYear === psbYear
    );
    if (!hasMinusOne && hasSameYear) {
      return psbYear;
    }
  }
  return minusOne;
}

export function isAllowedAcademicYear(yr: string): boolean {
  if (!isValidYearFormat(yr)) return false;
  const startYear = Number(yr.trim().slice(0, 4));
  return Number.isFinite(startYear) && startYear >= MIN_ACADEMIC_YEAR_START;
}

export function sortAcademicYears(years: string[]): string[] {
  return Array.from(new Set(years.filter(isAllowedAcademicYear))).sort((a, b) =>
    a.localeCompare(b)
  );
}

export function loadAcademicYearConfig(): AcademicYearConfig {
  try {
    const raw = localStorage.getItem(TA_CONFIG_KEY);
    if (!raw) {
      return {
        years: [...PRESET_ACADEMIC_YEARS],
        activeYear: DEFAULT_ACADEMIC_YEAR,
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
        : DEFAULT_ACADEMIC_YEAR;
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
      activeYear: DEFAULT_ACADEMIC_YEAR,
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
      : DEFAULT_ACADEMIC_YEAR;
  const clean: AcademicYearConfig = {
    years: cleanYears,
    activeYear: cleanActive,
    teamName: (config.teamName || 'Tim Panitia PSB').trim().slice(0, 80),
  };
  localStorage.setItem(TA_CONFIG_KEY, JSON.stringify(clean));
  return clean;
}
