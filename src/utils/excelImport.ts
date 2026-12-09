import * as XLSX from 'xlsx';
import {
  CalorieExercise,
  isPermissionError,
  PatientRecord,
  supabase,
} from '../lib/supabase';

export class ImportPermissionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportPermissionError';
  }
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, '');
}

function findFieldValue(
  row: Record<string, unknown>,
  aliases: string[]
): string {
  const normalizedAliases = aliases.map(normalizeHeader);
  for (const [key, val] of Object.entries(row)) {
    if (normalizedAliases.includes(normalizeHeader(key))) {
      return String(val ?? '').trim();
    }
  }
  return '';
}

async function readFirstSheetRows(
  file: File
): Promise<Array<Record<string, unknown>>> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('ไม่พบ Sheet ในไฟล์ Excel นี้');
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });
  if (rows.length === 0) {
    throw new Error('ไม่พบข้อมูลในไฟล์ Excel');
  }
  return rows;
}

export async function importPatientsFromExcel(
  file: File
): Promise<{ count: number }> {
  const rawRows = await readFirstSheetRows(file);

  const dedupedMap = new Map<string, PatientRecord>();
  for (const row of rawRows) {
    const hn = findFieldValue(row, ['hn', 'รหัสhn', 'รหัสผู้ป่วย']);
    const fname = findFieldValue(row, [
      'fname',
      'ชื่อ-นามสกุล',
      'ชื่อนามสกุล',
      'ชื่อ',
      'name',
      'fullname',
    ]);

    if (!hn) continue;
    dedupedMap.set(hn, { hn, fname });
  }

  const records = Array.from(dedupedMap.values());
  if (records.length === 0) {
    throw new Error(
      'ไม่พบคอลัมน์ hn และ fname ที่มีข้อมูลในไฟล์ (ตรวจสอบชื่อคอลัมน์ในแถวแรกของ Excel)'
    );
  }

  const batchSize = 500;
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    const { error } = await supabase
      .from('tblpat')
      .upsert(batch, { onConflict: 'hn' });

    if (error) {
      if (isPermissionError(error)) {
        throw new ImportPermissionError(error.message);
      }

      // Fallback if tblpat has no unique constraint on hn (SQLSTATE 42P10)
      if (error.code === '42P10') {
        const { data: existingData, error: selectErr } = await supabase
          .from('tblpat')
          .select('hn');
        if (selectErr) {
          if (isPermissionError(selectErr)) {
            throw new ImportPermissionError(selectErr.message);
          }
          throw new Error(selectErr.message);
        }

        const existingHns = new Set(
          (existingData ?? []).map((item) => String(item.hn))
        );
        const toInsert = batch.filter((r) => !existingHns.has(r.hn));
        const toUpdate = batch.filter((r) => existingHns.has(r.hn));

        if (toInsert.length > 0) {
          const { error: insertErr } = await supabase
            .from('tblpat')
            .insert(toInsert);
          if (insertErr) throw new Error(insertErr.message);
        }
        for (const item of toUpdate) {
          const { error: updateErr } = await supabase
            .from('tblpat')
            .update({ fname: item.fname })
            .eq('hn', item.hn);
          if (updateErr) throw new Error(updateErr.message);
        }
      } else {
        throw new Error(error.message);
      }
    }
  }

  return { count: records.length };
}

export async function importCalorieExercisesFromExcel(
  file: File
): Promise<{ count: number }> {
  const rawRows = await readFirstSheetRows(file);

  const dedupedMap = new Map<string, CalorieExercise>();
  for (const row of rawRows) {
    const exercise = findFieldValue(row, [
      'exercise',
      'exericse',
      'ออกกำลังกาย',
      'ประเภทกีฬา',
      'กิจกรรม',
    ]);
    const rawTypecal = findFieldValue(row, [
      'typecal',
      'แคลลอรีต่อนาที',
      'แคลอรีต่อนาที',
      'calpermin',
    ]);
    const numericTypecal = Number(rawTypecal.replace(/,/g, '').trim());

    if (!exercise || !Number.isFinite(numericTypecal)) continue;
    dedupedMap.set(exercise, {
      exercise,
      typecal: numericTypecal,
    });
  }

  const records = Array.from(dedupedMap.values());
  if (records.length === 0) {
    throw new Error(
      'ไม่พบคอลัมน์ exercise และ typecal ที่มีข้อมูลถูกต้องในไฟล์ (ตรวจสอบชื่อคอลัมน์ในแถวแรกของ Excel)'
    );
  }

  const batchSize = 500;
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    const { error } = await supabase
      .from('tblCal')
      .upsert(batch, { onConflict: 'exercise' });

    if (error) {
      if (isPermissionError(error)) {
        throw new ImportPermissionError(error.message);
      }

      // Fallback if tblCal has no unique constraint on exercise (SQLSTATE 42P10)
      if (error.code === '42P10') {
        const { data: existingData, error: selectErr } = await supabase
          .from('tblCal')
          .select('exercise');
        if (selectErr) {
          if (isPermissionError(selectErr)) {
            throw new ImportPermissionError(selectErr.message);
          }
          throw new Error(selectErr.message);
        }

        const existingNames = new Set(
          (existingData ?? []).map((item) => String(item.exercise))
        );
        const toInsert = batch.filter((r) => !existingNames.has(r.exercise));
        const toUpdate = batch.filter((r) => existingNames.has(r.exercise));

        if (toInsert.length > 0) {
          const { error: insertErr } = await supabase
            .from('tblCal')
            .insert(toInsert);
          if (insertErr) throw new Error(insertErr.message);
        }
        for (const item of toUpdate) {
          const { error: updateErr } = await supabase
            .from('tblCal')
            .update({ typecal: item.typecal })
            .eq('exercise', item.exercise);
          if (updateErr) throw new Error(updateErr.message);
        }
      } else {
        throw new Error(error.message);
      }
    }
  }

  return { count: records.length };
}
