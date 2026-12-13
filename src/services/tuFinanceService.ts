import {
  Applicant,
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_UANG_BANGUNAN_BASE,
  normalizeAnnualFeeAmount,
} from '../types/psb';

export interface UnitTariffs {
  internalPutra: number;
  internalPutri: number;
  eksternalPutra: number;
  eksternalPutri: number;
  uangBangunanBase: number;
}

export interface TuTariffConfig {
  internalPutra: number;
  internalPutri: number;
  eksternalPutra: number;
  eksternalPutri: number;
  uangBangunanBase: number;
  byYear: Record<string, UnitTariffs>;
}

interface LegacyUnitTariffs {
  smpIt?: number;
  smaIt?: number;
}

const TU_TARIFFS_STORAGE_KEY = 'psb_tu_base_tariffs_v1';

export const DEFAULT_TU_TARIFFS: TuTariffConfig = {
  internalPutra: 0,
  internalPutri: 0,
  eksternalPutra: 0,
  eksternalPutri: 0,
  uangBangunanBase: DEFAULT_UANG_BANGUNAN_BASE,
  byYear: {},
};

function sanitizeUnitTariffs(
  raw?: (Partial<UnitTariffs> & LegacyUnitTariffs) | null
): UnitTariffs {
  const internalPutra = normalizeAnnualFeeAmount(
    raw?.internalPutra ?? raw?.smaIt
  );
  const internalPutri = normalizeAnnualFeeAmount(
    raw?.internalPutri ?? raw?.smaIt
  );
  const eksternalPutra = normalizeAnnualFeeAmount(
    raw?.eksternalPutra ?? raw?.smpIt
  );
  const eksternalPutri = normalizeAnnualFeeAmount(
    raw?.eksternalPutri ?? raw?.smpIt
  );
  const uangBangunanBase =
    raw && raw.uangBangunanBase !== undefined
      ? normalizeAnnualFeeAmount(raw.uangBangunanBase)
      : DEFAULT_UANG_BANGUNAN_BASE;

  return {
    internalPutra,
    internalPutri,
    eksternalPutra,
    eksternalPutri,
    uangBangunanBase,
  };
}

export function sanitizeTuTariffConfig(
  raw?: (Partial<TuTariffConfig> & LegacyUnitTariffs) | null
): TuTariffConfig {
  const top = sanitizeUnitTariffs(raw);
  const byYear: Record<string, UnitTariffs> = {};
  if (raw?.byYear && typeof raw.byYear === 'object') {
    const entries = Object.entries(raw.byYear).slice(0, 20);
    for (const [yr, val] of entries) {
      if (/^\d{4}\/\d{4}$/.test(yr) && val && typeof val === 'object') {
        byYear[yr] = sanitizeUnitTariffs(
          val as Partial<UnitTariffs> & LegacyUnitTariffs
        );
      }
    }
  }
  return {
    ...top,
    byYear,
  };
}

export function loadTuTariffs(): TuTariffConfig {
  try {
    const raw = localStorage.getItem(TU_TARIFFS_STORAGE_KEY);
    if (!raw) return DEFAULT_TU_TARIFFS;
    const parsed = JSON.parse(raw) as Partial<TuTariffConfig> &
      LegacyUnitTariffs;
    return sanitizeTuTariffConfig(parsed);
  } catch {
    return DEFAULT_TU_TARIFFS;
  }
}

export function saveTuTariffs(
  config: Partial<TuTariffConfig> & LegacyUnitTariffs
): TuTariffConfig {
  const clean = sanitizeTuTariffConfig(config);
  try {
    localStorage.setItem(TU_TARIFFS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage errors silently
  }
  return clean;
}

export function getUnitTariffsForYear(
  config: TuTariffConfig,
  academicYear: string
): UnitTariffs {
  if (
    academicYear &&
    academicYear !== 'ALL' &&
    config.byYear[academicYear]
  ) {
    return config.byYear[academicYear];
  }
  return {
    internalPutra: config.internalPutra,
    internalPutri: config.internalPutri,
    eksternalPutra: config.eksternalPutra,
    eksternalPutri: config.eksternalPutri,
    uangBangunanBase: config.uangBangunanBase,
  };
}

export function getApplicantAnnualFeeBasis(
  config: TuTariffConfig,
  applicant: Pick<Applicant, 'track' | 'gender' | 'academicYear'>
): {
  baseTariff: number;
  uangBangunanBase: number;
  tariffLabel: string;
} {
  const unitTariffs = getUnitTariffsForYear(
    config,
    applicant.academicYear || DEFAULT_ACADEMIC_YEAR
  );
  const isInternal = applicant.track === 'internal_sma';
  const isPutri = applicant.gender === 'Putri';

  const baseTariff = isInternal
    ? isPutri
      ? unitTariffs.internalPutri
      : unitTariffs.internalPutra
    : isPutri
      ? unitTariffs.eksternalPutri
      : unitTariffs.eksternalPutra;

  const tariffLabel = `${isInternal ? 'Internal' : 'Eksternal'} · ${isPutri ? 'Akhwat' : 'Ikhwan'}`;

  return {
    baseTariff,
    uangBangunanBase: unitTariffs.uangBangunanBase,
    tariffLabel,
  };
}

export function updateTuTariffsForYear(
  current: TuTariffConfig,
  academicYear: string,
  nextUnitTariffs: UnitTariffs
): TuTariffConfig {
  const cleanUnit = sanitizeUnitTariffs(nextUnitTariffs);
  const nextByYear = { ...current.byYear };

  if (academicYear && academicYear !== 'ALL') {
    nextByYear[academicYear] = cleanUnit;
  }

  return saveTuTariffs({
    internalPutra:
      academicYear === 'ALL' || current.internalPutra === 0
        ? cleanUnit.internalPutra
        : current.internalPutra,
    internalPutri:
      academicYear === 'ALL' || current.internalPutri === 0
        ? cleanUnit.internalPutri
        : current.internalPutri,
    eksternalPutra:
      academicYear === 'ALL' || current.eksternalPutra === 0
        ? cleanUnit.eksternalPutra
        : current.eksternalPutra,
    eksternalPutri:
      academicYear === 'ALL' || current.eksternalPutri === 0
        ? cleanUnit.eksternalPutri
        : current.eksternalPutri,
    uangBangunanBase:
      academicYear === 'ALL'
        ? cleanUnit.uangBangunanBase
        : current.uangBangunanBase || cleanUnit.uangBangunanBase,
    byYear: nextByYear,
  });
}
