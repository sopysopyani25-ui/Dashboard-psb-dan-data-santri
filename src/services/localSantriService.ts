import { Timestamp } from 'firebase/firestore';
import { DEFAULT_ACADEMIC_YEAR } from '../types/psb';
import { ActiveStudent, ActiveStudentFormInput } from '../types/santri';
import {
  sanitizeActiveStudentPayload,
  validateActiveStudentInput,
} from '../utils/santriValidation';
import { sanitizeAcademicYear } from '../utils/validation';

const SANTRI_KEY = 'santri_aktif_ummul_quro_v1';
const SANTRI_SEEDED_KEY = 'santri_aktif_ummul_quro_seeded_v1';

type StoredStudent = Omit<ActiveStudent, 'createdAt' | 'updatedAt'> & {
  createdAtMs: number;
  updatedAtMs: number;
};

function makeId(): string {
  return `st_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function toStudent(raw: StoredStudent): ActiveStudent {
  return {
    ...raw,
    academicYear: raw.academicYear || DEFAULT_ACADEMIC_YEAR,
    createdAt: Timestamp.fromMillis(raw.createdAtMs),
    updatedAt: Timestamp.fromMillis(raw.updatedAtMs),
  };
}

function readStored(): StoredStudent[] {
  try {
    const raw = localStorage.getItem(SANTRI_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStored(items: StoredStudent[]) {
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
    localStorage.setItem(SANTRI_SEEDED_KEY, 'true');
  }
}

export function loadLocalActiveStudents(): ActiveStudent[] {
  return readStored()
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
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
      guardianName: 'Ust. Dadan Ramdani',
      guardianPhone: '0813-2244-5501',
      programTrack: 'Tahfidz Takhasus',
      studentStatus: 'aktif',
      notes: 'Hafalan berjalan 4 juz, aktif di ekstrakurikuler panahan.',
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
      guardianName: 'Ibu Hj. Elis Nurjanah',
      guardianPhone: '0852-9090-1120',
      programTrack: 'Reguler Boarding',
      studentStatus: 'aktif',
      notes: 'Adaptasi asrama sangat baik, prestasi akademik peringkat 3.',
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
      guardianName: 'Bapak Agus Hidayat',
      guardianPhone: '0812-7788-3321',
      programTrack: 'Sains & Riset',
      studentStatus: 'aktif',
      notes: 'Peserta Olimpiade Sains Nasional tingkat kabupaten.',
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
      guardianName: 'Bapak Hendra Kusuma',
      guardianPhone: '0856-4411-8890',
      programTrack: 'Tahfidz Takhasus',
      studentStatus: 'aktif',
      notes: 'Target setoran 10 juz di semester genap.',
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
      guardianName: 'H. Asep Saepudin',
      guardianPhone: '0811-2200-4455',
      programTrack: 'Reguler Boarding',
      studentStatus: 'aktif',
      notes: 'Calon pendaftar internal lanjut SMA IT Ummul Quro.',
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
      guardianName: 'Ibu Nina Marlina',
      guardianPhone: '0813-8877-6655',
      programTrack: 'Bahasa Arab & Inggris',
      studentStatus: 'aktif',
      notes: 'Ketua organisasi santri putri periode aktif.',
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
      guardianName: 'Drs. Wahyu Pratama',
      guardianPhone: '0812-9911-2233',
      programTrack: 'Sains & Riset',
      studentStatus: 'aktif',
      notes: 'Alumni SMP IT internal, penerima beasiswa tahfidz.',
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
      guardianName: 'Bapak Ridwan Kamiluddin',
      guardianPhone: '0857-2345-6789',
      programTrack: 'Bahasa Arab & Inggris',
      studentStatus: 'aktif',
      notes: 'Juara 1 pidato Bahasa Arab tingkat Priangan Timur.',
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
      guardianName: 'Bapak Suryana',
      guardianPhone: '0813-5566-7788',
      programTrack: 'Tahfidz Takhasus',
      studentStatus: 'cuti_izin',
      notes: 'Izin pemulihan kesehatan 1 minggu dengan pengawasan wali.',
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
      guardianName: 'H. Yusuf Mansurudin',
      guardianPhone: '0812-6677-8899',
      programTrack: 'Sains & Riset',
      studentStatus: 'aktif',
      notes: 'Persiapan UTBK-SNBT & seleksi Timur Tengah.',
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
