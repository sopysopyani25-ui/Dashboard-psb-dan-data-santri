import { Timestamp } from 'firebase/firestore';
import { DEFAULT_ACADEMIC_YEAR } from '../types/psb';
import {
  ActiveStudent,
  ActiveStudentFormInput,
  Alumni,
  AlumniFormInput,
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
import { sanitizeAcademicYear } from '../utils/validation';

const SANTRI_KEY = 'santri_aktif_ummul_quro_v1';
const SANTRI_SEEDED_KEY = 'santri_aktif_ummul_quro_seeded_v2';
const ALUMNI_KEY = 'santri_alumni_ummul_quro_v1';

type StoredStudent = Omit<ActiveStudent, 'createdAt' | 'updatedAt'> & {
  createdAtMs: number;
  updatedAtMs: number;
};

type StoredAlumni = Omit<Alumni, 'createdAt' | 'updatedAt'> & {
  createdAtMs: number;
  updatedAtMs: number;
};

const SAMPLE_ENRICHMENT_BY_NIS: Record<
  string,
  Pick<
    ActiveStudentFormInput,
    'originSchool' | 'originSchoolAddress' | 'parentOccupation'
  >
> = {
  'UQ-SMP-2601': {
    originSchool: 'SDIT Ummul Quro Tasikmalaya',
    originSchoolAddress: 'Jl. Paseh No. 45, Kec. Cihideung, Kota Tasikmalaya',
    parentOccupation: 'Guru / Dosen / Tenaga Pendidik',
  },
  'UQ-SMP-2602': {
    originSchool: 'SDN 1 Nagarawangi Tasikmalaya',
    originSchoolAddress: 'Jl. Nagarawangi No. 18, Kec. Cihideung, Kota Tasikmalaya',
    parentOccupation: 'Wirausaha / Pedagang',
  },
  'UQ-SMP-2508': {
    originSchool: 'SDIT Al-Mukhlis Ciamis',
    originSchoolAddress: 'Jl. Jenderal Sudirman No. 102, Kec. Ciamis, Kab. Ciamis',
    parentOccupation: 'PNS / ASN / TNI / Polri',
  },
  'UQ-SMP-2514': {
    originSchool: 'MIN 1 Garut',
    originSchoolAddress: 'Jl. Pembangunan No. 64, Kec. Tarogong Kidul, Kab. Garut',
    parentOccupation: 'Karyawan Swasta',
  },
  'UQ-SMP-2403': {
    originSchool: 'SDIT Ibadurrohman Tasikmalaya',
    originSchoolAddress: 'Jl. Cisalak No. 22, Kec. Cipedes, Kota Tasikmalaya',
    parentOccupation: 'Wirausaha / Pedagang',
  },
  'UQ-SMP-2411': {
    originSchool: 'SDN 2 Banjar',
    originSchoolAddress: 'Jl. Letjen Suwarto No. 31, Kec. Banjar, Kota Banjar',
    parentOccupation: 'Guru / Dosen / Tenaga Pendidik',
  },
  'UQ-SMA-2601': {
    originSchool: 'SMP IT Ummul Quro Tasikmalaya',
    originSchoolAddress: 'Jl. Cieunteung Gede No. 12, Kota Tasikmalaya',
    parentOccupation: 'Dokter / Tenaga Kesehatan',
  },
  'UQ-SMA-2609': {
    originSchool: 'SMP IT Ummul Quro Tasikmalaya',
    originSchoolAddress: 'Jl. Cieunteung Gede No. 12, Kota Tasikmalaya',
    parentOccupation: 'PNS / ASN / TNI / Polri',
  },
  'UQ-SMA-2505': {
    originSchool: 'SMPN 1 Pangandaran',
    originSchoolAddress: 'Jl. Merdeka No. 88, Kec. Pangandaran, Kab. Pangandaran',
    parentOccupation: 'Petani / Pekebun / Peternak',
  },
  'UQ-SMA-2402': {
    originSchool: 'MTsN 1 Kota Tasikmalaya',
    originSchoolAddress: 'Jl. R.E. Martadinata No. 77, Kec. Cipedes, Kota Tasikmalaya',
    parentOccupation: 'Wirausaha / Pedagang',
  },
};

function makeId(): string {
  return `st_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function toStudent(raw: Partial<StoredStudent>): ActiveStudent {
  const enrichment = raw.nis ? SAMPLE_ENRICHMENT_BY_NIS[raw.nis] : undefined;
  return {
    id: raw.id || makeId(),
    academicYear: raw.academicYear || DEFAULT_ACADEMIC_YEAR,
    nis: raw.nis || 'UQ-0000',
    fullName: raw.fullName || '-',
    gender: raw.gender === 'Putri' ? 'Putri' : 'Putra',
    unitLevel: raw.unitLevel === 'SMA IT' ? 'SMA IT' : 'SMP IT',
    gradeLevel: raw.gradeLevel || 'Kelas 7',
    className: raw.className || '7A',
    dormitoryRoom: raw.dormitoryRoom || '',
    originRegion: raw.originRegion || 'Kota Tasikmalaya',
    originSchool:
      raw.originSchool || enrichment?.originSchool || 'Sekolah Asal Belum Diisi',
    originSchoolAddress:
      raw.originSchoolAddress || enrichment?.originSchoolAddress || '-',
    guardianName: raw.guardianName || '-',
    guardianPhone: raw.guardianPhone || '0812000000',
    parentOccupation:
      raw.parentOccupation ||
      enrichment?.parentOccupation ||
      'Wirausaha / Pedagang',
    siblingFollowUpStatus: raw.siblingFollowUpStatus || 'tidak_ada',
    siblingName: raw.siblingName || '',
    siblingEducationLevel: raw.siblingEducationLevel || '',
    siblingTargetYear: raw.siblingTargetYear || '',
    siblingNotes: raw.siblingNotes || '',
    createdBy: raw.createdBy || 'local_tu',
    createdByEmail: raw.createdByEmail || 'Tim Tata Usaha Santri',
    createdAt: Timestamp.fromMillis(raw.createdAtMs || Date.now()),
    updatedAt: Timestamp.fromMillis(raw.updatedAtMs || Date.now()),
  };
}

function readStored(): Partial<StoredStudent>[] {
  try {
    const raw = localStorage.getItem(SANTRI_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStored(items: Partial<StoredStudent>[]) {
  localStorage.setItem(SANTRI_KEY, JSON.stringify(items));
}

export function ensureInitialSantriSeed(): void {
  if (localStorage.getItem(SANTRI_SEEDED_KEY) === 'true') {
    return;
  }
  const existing = readStored();
  if (existing.length === 0) {
    seedLocalSantriSample(DEFAULT_ACADEMIC_YEAR);
  } else {
    // Migrate earlier local records seamlessly to include originSchool, originSchoolAddress, and parentOccupation
    const migrated = existing.map((item) => {
      const enrichment = item.nis ? SAMPLE_ENRICHMENT_BY_NIS[item.nis] : undefined;
      return {
        ...item,
        originSchool:
          item.originSchool || enrichment?.originSchool || 'SD/SMP Asal Terdata',
        originSchoolAddress:
          item.originSchoolAddress ||
          enrichment?.originSchoolAddress ||
          item.originRegion ||
          'Tasikmalaya',
        parentOccupation:
          item.parentOccupation ||
          enrichment?.parentOccupation ||
          'Wirausaha / Pedagang',
      };
    });
    writeStored(migrated);
    localStorage.setItem(SANTRI_SEEDED_KEY, 'true');
  }
}

export function loadLocalActiveStudents(): ActiveStudent[] {
  return readStored()
    .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0))
    .map(toStudent);
}

export function createLocalActiveStudent(
  rawInput: ActiveStudentFormInput,
  teamName = 'Tim Tata Usaha Santri'
): string {
  const err = validateActiveStudentInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeActiveStudentPayload(rawInput);
  const now = Date.now();
  const id = makeId();
  const next: StoredStudent = {
    id,
    ...clean,
    createdBy: 'local_tu',
    createdByEmail: teamName.slice(0, 80),
    createdAtMs: now,
    updatedAtMs: now,
  };
  writeStored([next, ...readStored()]);
  return id;
}

export function updateLocalActiveStudent(
  studentId: string,
  rawInput: ActiveStudentFormInput
): void {
  const err = validateActiveStudentInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeActiveStudentPayload(rawInput);
  const now = Date.now();
  writeStored(
    readStored().map((item) =>
      item.id === studentId ? { ...item, ...clean, updatedAtMs: now } : item
    )
  );
}

export function deleteLocalActiveStudent(studentId: string): void {
  writeStored(readStored().filter((item) => item.id !== studentId));
}

export function batchUpdateLocalStudentClasses(
  updates: Array<{ id: string; className: string }>
): number {
  if (updates.length === 0) return 0;
  const map = new Map<string, string>();
  for (const u of updates) {
    map.set(u.id, (u.className || '').trim().slice(0, 40) || 'Belum Pembagian Rombel');
  }
  const now = Date.now();
  let updatedCount = 0;
  const next = readStored().map((item) => {
    if (item.id && map.has(item.id)) {
      updatedCount += 1;
      return { ...item, className: map.get(item.id)!, updatedAtMs: now };
    }
    return item;
  });
  if (updatedCount > 0) writeStored(next);
  return updatedCount;
}

export function seedLocalSantriSample(
  academicYear = DEFAULT_ACADEMIC_YEAR
): void {
  const yr = sanitizeAcademicYear(academicYear);
  const now = Date.now();

  const samples: ActiveStudentFormInput[] = [
    {
      academicYear: yr,
      nis: 'UQ-SMP-2601',
      fullName: 'Muhammad Rayyan Al-Fatih',
      gender: 'Putra',
      unitLevel: 'SMP IT',
      gradeLevel: 'Kelas 7',
      className: '7A Ikhwan',
      dormitoryRoom: 'Asrama Abu Bakar · Kmr 02',
      originRegion: 'Kota Tasikmalaya',
      originSchool: 'SDIT Ummul Quro Tasikmalaya',
      originSchoolAddress: 'Jl. Paseh No. 45, Kec. Cihideung, Kota Tasikmalaya',
      guardianName: 'Ust. Dadan Ramdani',
      guardianPhone: '0813-2244-5501',
      parentOccupation: 'Guru / Dosen / Tenaga Pendidik',
      siblingFollowUpStatus: 'potensial_psb',
      siblingName: 'Zaydan Al-Fatih',
      siblingEducationLevel: 'SD / MI Kelas 6',
      siblingTargetYear: '2027/2028',
      siblingNotes: 'Adik kelas 6 SDIT, wali berencana mendaftarkan ke SMP IT tahun depan.',
    },
    {
      academicYear: yr,
      nis: 'UQ-SMP-2602',
      fullName: 'Fatimah Az-Zahra Salsabila',
      gender: 'Putri',
      unitLevel: 'SMP IT',
      gradeLevel: 'Kelas 7',
      className: '7B Akhwat',
      dormitoryRoom: 'Asrama Khadijah · Kmr 04',
      originRegion: 'Kab. Tasikmalaya',
      originSchool: 'SDN 1 Nagarawangi Tasikmalaya',
      originSchoolAddress: 'Jl. Nagarawangi No. 18, Kec. Cihideung, Kota Tasikmalaya',
      guardianName: 'Ibu Hj. Elis Nurjanah',
      guardianPhone: '0852-9090-1120',
      parentOccupation: 'Wirausaha / Pedagang',
      siblingFollowUpStatus: 'tidak_ada',
      siblingName: '',
      siblingEducationLevel: '',
      siblingTargetYear: '',
      siblingNotes: '',
    },
    {
      academicYear: yr,
      nis: 'UQ-SMP-2508',
      fullName: 'Fajar Ramadhan Hidayat',
      gender: 'Putra',
      unitLevel: 'SMP IT',
      gradeLevel: 'Kelas 8',
      className: '8A Ikhwan',
      dormitoryRoom: 'Asrama Umar · Kmr 05',
      originRegion: 'Kab. Ciamis',
      originSchool: 'SDIT Al-Mukhlis Ciamis',
      originSchoolAddress: 'Jl. Jenderal Sudirman No. 102, Kec. Ciamis, Kab. Ciamis',
      guardianName: 'Bapak Agus Hidayat',
      guardianPhone: '0812-7788-3321',
      parentOccupation: 'PNS / ASN / TNI / Polri',
      siblingFollowUpStatus: 'sudah_difollow_up',
      siblingName: 'Nadia Salma Hidayat',
      siblingEducationLevel: 'SD / MI Kelas 5',
      siblingTargetYear: '2028/2029',
      siblingNotes: 'Sudah dikirimi info awal PSB gelombang dini & diskon saudara kandung.',
    },
    {
      academicYear: yr,
      nis: 'UQ-SMP-2514',
      fullName: 'Nayla Syifaul Qolbi',
      gender: 'Putri',
      unitLevel: 'SMP IT',
      gradeLevel: 'Kelas 8',
      className: '8B Akhwat',
      dormitoryRoom: 'Asrama Aisyah · Kmr 01',
      originRegion: 'Kab. Garut',
      originSchool: 'MIN 1 Garut',
      originSchoolAddress: 'Jl. Pembangunan No. 64, Kec. Tarogong Kidul, Kab. Garut',
      guardianName: 'Bapak Hendra Kusuma',
      guardianPhone: '0856-4411-8890',
      parentOccupation: 'Karyawan Swasta',
      siblingFollowUpStatus: 'tidak_ada',
      siblingName: '',
      siblingEducationLevel: '',
      siblingTargetYear: '',
      siblingNotes: '',
    },
    {
      academicYear: yr,
      nis: 'UQ-SMP-2403',
      fullName: 'Ammar Yasir Muttaqin',
      gender: 'Putra',
      unitLevel: 'SMP IT',
      gradeLevel: 'Kelas 9',
      className: '9A Ikhwan',
      dormitoryRoom: 'Asrama Utsman · Kmr 03',
      originRegion: 'Kota Tasikmalaya',
      originSchool: 'SDIT Ibadurrohman Tasikmalaya',
      originSchoolAddress: 'Jl. Cisalak No. 22, Kec. Cipedes, Kota Tasikmalaya',
      guardianName: 'H. Asep Saepudin',
      guardianPhone: '0811-2200-4455',
      parentOccupation: 'Wirausaha / Pedagang',
      siblingFollowUpStatus: 'tidak_ada',
      siblingName: '',
      siblingEducationLevel: '',
      siblingTargetYear: '',
      siblingNotes: '',
    },
    {
      academicYear: yr,
      nis: 'UQ-SMP-2411',
      fullName: 'Khadijah Muthmainnah',
      gender: 'Putri',
      unitLevel: 'SMP IT',
      gradeLevel: 'Kelas 9',
      className: '9B Akhwat',
      dormitoryRoom: 'Asrama Hafshah · Kmr 06',
      originRegion: 'Kota Banjar',
      originSchool: 'SDN 2 Banjar',
      originSchoolAddress: 'Jl. Letjen Suwarto No. 31, Kec. Banjar, Kota Banjar',
      guardianName: 'Ibu Nina Marlina',
      guardianPhone: '0813-8877-6655',
      parentOccupation: 'Guru / Dosen / Tenaga Pendidik',
      siblingFollowUpStatus: 'potensial_psb',
      siblingName: 'Hanif Abdurrahman',
      siblingEducationLevel: 'SD / MI Kelas 6',
      siblingTargetYear: '2027/2028',
      siblingNotes: 'Adik laki-laki tertarik masuk SMP IT, follow up saat pengambilan rapor.',
    },
    {
      academicYear: yr,
      nis: 'UQ-SMA-2601',
      fullName: 'Hasan Al-Banna Putra',
      gender: 'Putra',
      unitLevel: 'SMA IT',
      gradeLevel: 'Kelas 10',
      className: '10 IPA Ikhwan',
      dormitoryRoom: 'Asrama Ali bin Abi Thalib · Kmr 01',
      originRegion: 'Kota Bandung',
      originSchool: 'SMP IT Ummul Quro Tasikmalaya',
      originSchoolAddress: 'Jl. Cieunteung Gede No. 12, Kota Tasikmalaya',
      guardianName: 'Drs. Wahyu Pratama',
      guardianPhone: '0812-9911-2233',
      parentOccupation: 'Dokter / Tenaga Kesehatan',
      siblingFollowUpStatus: 'sudah_daftar',
      siblingName: 'Safira Azzahra Putri',
      siblingEducationLevel: 'SD / MI Kelas 6',
      siblingTargetYear: '2026/2027',
      siblingNotes: 'Sudah mengisi formulir PSB SMP IT.',
    },
    {
      academicYear: yr,
      nis: 'UQ-SMA-2609',
      fullName: 'Siti Maryam Al-Husna',
      gender: 'Putri',
      unitLevel: 'SMA IT',
      gradeLevel: 'Kelas 10',
      className: '10 IPS Akhwat',
      dormitoryRoom: 'Asrama Fatimah · Kmr 03',
      originRegion: 'Kota Tasikmalaya',
      originSchool: 'SMP IT Ummul Quro Tasikmalaya',
      originSchoolAddress: 'Jl. Cieunteung Gede No. 12, Kota Tasikmalaya',
      guardianName: 'Bapak Ridwan Kamiluddin',
      guardianPhone: '0857-2345-6789',
      parentOccupation: 'PNS / ASN / TNI / Polri',
      siblingFollowUpStatus: 'tidak_ada',
      siblingName: '',
      siblingEducationLevel: '',
      siblingTargetYear: '',
      siblingNotes: '',
    },
    {
      academicYear: yr,
      nis: 'UQ-SMA-2505',
      fullName: 'Luqman Hakim Maulana',
      gender: 'Putra',
      unitLevel: 'SMA IT',
      gradeLevel: 'Kelas 11',
      className: '11 IPA Ikhwan',
      dormitoryRoom: 'Asrama Ali bin Abi Thalib · Kmr 04',
      originRegion: 'Kab. Pangandaran',
      originSchool: 'SMPN 1 Pangandaran',
      originSchoolAddress: 'Jl. Merdeka No. 88, Kec. Pangandaran, Kab. Pangandaran',
      guardianName: 'Bapak Suryana',
      guardianPhone: '0813-5566-7788',
      parentOccupation: 'Petani / Pekebun / Peternak',
      siblingFollowUpStatus: 'tidak_ada',
      siblingName: '',
      siblingEducationLevel: '',
      siblingTargetYear: '',
      siblingNotes: '',
    },
    {
      academicYear: yr,
      nis: 'UQ-SMA-2402',
      fullName: 'Aulia Rahmawati Putri',
      gender: 'Putri',
      unitLevel: 'SMA IT',
      gradeLevel: 'Kelas 12',
      className: '12 IPA Akhwat',
      dormitoryRoom: 'Asrama Fatimah · Kmr 07',
      originRegion: 'Kota Tasikmalaya',
      originSchool: 'MTsN 1 Kota Tasikmalaya',
      originSchoolAddress: 'Jl. R.E. Martadinata No. 77, Kec. Cipedes, Kota Tasikmalaya',
      guardianName: 'H. Yusuf Mansurudin',
      guardianPhone: '0812-6677-8899',
      parentOccupation: 'Wirausaha / Pedagang',
      siblingFollowUpStatus: 'tidak_ada',
      siblingName: '',
      siblingEducationLevel: '',
      siblingTargetYear: '',
      siblingNotes: '',
    },
  ];

  const mapped: StoredStudent[] = samples.map((s, idx) => ({
    id: makeId() + idx,
    ...s,
    createdBy: 'local_tu',
    createdByEmail: 'Tim Tata Usaha Santri',
    createdAtMs: now - idx * 5000,
    updatedAtMs: now - idx * 5000,
  }));

  writeStored([...mapped, ...readStored()]);
  localStorage.setItem(SANTRI_SEEDED_KEY, 'true');
}

function readStoredAlumni(): Partial<StoredAlumni>[] {
  try {
    const raw = localStorage.getItem(ALUMNI_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredAlumni(items: Partial<StoredAlumni>[]) {
  localStorage.setItem(ALUMNI_KEY, JSON.stringify(items));
}

function toAlumni(raw: Partial<StoredAlumni>): Alumni {
  return {
    id: raw.id || `al_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    graduationYear: raw.graduationYear || '2027',
    lastAcademicYear: raw.lastAcademicYear || DEFAULT_ACADEMIC_YEAR,
    nis: raw.nis || 'UQ-AL-000',
    fullName: raw.fullName || '-',
    gender: raw.gender === 'Putri' ? 'Putri' : 'Putra',
    unitLevel: raw.unitLevel === 'SMP IT' ? 'SMP IT' : 'SMA IT',
    lastClassName: raw.lastClassName || '12',
    originRegion: raw.originRegion || 'Kota Tasikmalaya',
    guardianName: raw.guardianName || '-',
    guardianPhone: raw.guardianPhone || '0812000000',
    nextDestination: raw.nextDestination || '',
    notes: raw.notes || '',
    sourceStudentId: raw.sourceStudentId || '',
    createdBy: raw.createdBy || 'local_tu',
    createdByEmail: raw.createdByEmail || 'Tim Tata Usaha Santri',
    createdAt: Timestamp.fromMillis(raw.createdAtMs || Date.now()),
    updatedAt: Timestamp.fromMillis(raw.updatedAtMs || Date.now()),
  };
}

export function loadLocalAlumni(): Alumni[] {
  return readStoredAlumni()
    .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0))
    .map(toAlumni);
}

export function createLocalAlumni(
  rawInput: AlumniFormInput,
  teamName = 'Tim Tata Usaha Santri'
): string {
  const err = validateAlumniInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeAlumniPayload(rawInput);
  const now = Date.now();
  const id = `al_${now}_${Math.random().toString(36).slice(2, 8)}`;
  const next: StoredAlumni = {
    id,
    ...clean,
    createdBy: 'local_tu',
    createdByEmail: teamName.slice(0, 80),
    createdAtMs: now,
    updatedAtMs: now,
  };
  writeStoredAlumni([next, ...readStoredAlumni()]);
  return id;
}

export function updateLocalAlumni(
  alumniId: string,
  rawInput: AlumniFormInput
): void {
  const err = validateAlumniInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeAlumniPayload(rawInput);
  const now = Date.now();
  writeStoredAlumni(
    readStoredAlumni().map((item) =>
      item.id === alumniId ? { ...item, ...clean, updatedAtMs: now } : item
    )
  );
}

export function deleteLocalAlumni(alumniId: string): void {
  writeStoredAlumni(readStoredAlumni().filter((item) => item.id !== alumniId));
}

export function executeLocalPromotionAndImport(
  plan: PromotionPlan,
  teamName = 'Tim Tata Usaha Santri'
): {
  promotedCount: number;
  graduatedCount: number;
  importedPsbCount: number;
  createdStudentIds: string[];
  createdAlumniIds: string[];
} {
  const now = Date.now();
  const newStudents: StoredStudent[] = [
    ...plan.promotedStudents.map((item, idx) => ({
      id: `st_${now}_p_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      ...item.payload,
      createdBy: 'local_tu',
      createdByEmail: teamName.slice(0, 80),
      createdAtMs: now - idx,
      updatedAtMs: now - idx,
    })),
    ...plan.importedFromPsb.map((item, idx) => ({
      id: `st_${now}_i_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      ...item.payload,
      createdBy: 'local_tu',
      createdByEmail: teamName.slice(0, 80),
      createdAtMs: now - 1000 - idx,
      updatedAtMs: now - 1000 - idx,
    })),
  ];

  const newAlumni: StoredAlumni[] = plan.graduatedAlumni.map((item, idx) => ({
    id: `al_${now}_g_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    ...item.payload,
    createdBy: 'local_tu',
    createdByEmail: teamName.slice(0, 80),
    createdAtMs: now - idx,
    updatedAtMs: now - idx,
  }));

  if (newStudents.length > 0) {
    writeStored([...newStudents, ...readStored()]);
  }
  if (newAlumni.length > 0) {
    writeStoredAlumni([...newAlumni, ...readStoredAlumni()]);
  }

  return {
    promotedCount: plan.promotedStudents.length,
    graduatedCount: plan.graduatedAlumni.length,
    importedPsbCount: plan.importedFromPsb.length,
    createdStudentIds: newStudents.map((s) => s.id),
    createdAlumniIds: newAlumni.map((a) => a.id),
  };
}

export function rollbackLocalPromotionAndImport(
  studentIds: string[],
  alumniIds: string[]
): { deletedStudents: number; deletedAlumni: number } {
  const studentSet = new Set(studentIds);
  const alumniSet = new Set(alumniIds);
  let deletedStudents = 0;
  let deletedAlumni = 0;

  if (studentSet.size > 0) {
    const existingStudents = readStored();
    const remainingStudents = existingStudents.filter(
      (item) => !(item.id && studentSet.has(item.id))
    );
    deletedStudents = existingStudents.length - remainingStudents.length;
    writeStored(remainingStudents);
  }
  if (alumniSet.size > 0) {
    const existingAlumni = readStoredAlumni();
    const remainingAlumni = existingAlumni.filter(
      (item) => !(item.id && alumniSet.has(item.id))
    );
    deletedAlumni = existingAlumni.length - remainingAlumni.length;
    writeStoredAlumni(remainingAlumni);
  }
  return {
    deletedStudents,
    deletedAlumni,
  };
}

export function syncLocalAcceptedLegacyPsbItems(
  items: Array<{
    applicantId: string;
    targetAcademicYear: string;
    payload: ActiveStudentFormInput;
  }>,
  teamName = 'Tim Tata Usaha Santri'
): { importedPsbCount: number; createdStudentIds: string[] } {
  if (items.length === 0) {
    return { importedPsbCount: 0, createdStudentIds: [] };
  }
  const existing = readStored();
  const existingIds = new Set(existing.map((s) => s.id));
  const now = Date.now();
  const created: StoredStudent[] = [];

  items.forEach((item, idx) => {
    const id = buildLegacyPsbStudentDocId(
      item.applicantId,
      item.targetAcademicYear
    );
    if (existingIds.has(id)) return;
    existingIds.add(id);
    created.push({
      id,
      ...item.payload,
      createdBy: 'local_tu',
      createdByEmail: teamName.slice(0, 80),
      createdAtMs: now - idx,
      updatedAtMs: now - idx,
    });
  });

  if (created.length > 0) {
    writeStored([...created, ...existing]);
  }
  return {
    importedPsbCount: created.length,
    createdStudentIds: created.map((s) => s.id),
  };
}
