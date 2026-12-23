import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://qeurjcymgrolkakfgent.supabase.co';
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_bksYbYXILoUX0TtVwdEuMw_y78aDBRd';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export interface PatientRecord {
  hn: string;
  fname: string;
}

export interface CalorieExercise {
  exercise: string;
  typecal: number;
}

export interface NoteExerciseRecord {
  idexp: string;
  hn: string;
  exercise: string;
  typecal: number;
  timeexp: number;
  cal: number;
  registdate: string; // Stored in PostgreSQL date column as YYYY-MM-DD
  fname: string;
}

export interface BmiRecord {
  hn: string;
  title: string | null;
  fname: string | null;
  lname: string | null;
  position: string | null;
  dept: string | null;
  team: string | null;
  sex: string | null;
  age: number | null;
  hight: number | null;
  beforeweight: number | null;
  beforebmi: number | null;
  f01: string | null;
  f02: string | null;
  f03: string | null;
  f04: string | null;
  f05: string | null;
  ex01: string | null;
  ex02: string | null;
  totalbev: number | null;
  perbev: number | null;
  sf01: string | null;
  sf02: string | null;
  sf03: string | null;
  sf04: string | null;
  sf05: string | null;
  sex01: string | null;
  sex02: string | null;
  totalfi: number | null;
  perfi: number | null;
}

export interface WeightPatientInfo {
  hn: string;
  fname: string;
  lname: string;
  hight: number | null;
}

export interface WeightRecord {
  idweight: string;
  hn: string;
  fname: string;
  lname: string;
  weight: number;
  bmi: number;
  notedate: string; // Stored in PostgreSQL date column as YYYY-MM-DD
}

export interface FitnessRecord {
  idfit: string;
  hn: string;
  fname: string;
  notedate: string; // Stored in PostgreSQL date column as YYYY-MM-DD
  notetime: string; // "HH:mm"
}

export function isPermissionError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42501' ||
    (typeof error.message === 'string' &&
      error.message.toLowerCase().includes('permission denied'))
  );
}

export const SUPABASE_RLS_SQL = `-- 1. เปิดสิทธิ์เข้าถึง Schema public
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- 2. เปิดสิทธิ์เข้าถึงตาราง (เพิ่ม ลบ แก้ไข ค้นหา)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tblpat TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."tblMeet" TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."tblCal" TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tblnoteex TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tblbmi TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tblweight TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tblfit TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- 3. เปิดใช้งาน Row Level Security (RLS)
ALTER TABLE public.tblpat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tblMeet" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tblCal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tblnoteex ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tblbmi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tblweight ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tblfit ENABLE ROW LEVEL SECURITY;

-- 4. ตั้งค่า RLS Policies
DROP POLICY IF EXISTS "Allow full access on tblpat" ON public.tblpat;
CREATE POLICY "Allow full access on tblpat" ON public.tblpat FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access on tblMeet" ON public."tblMeet";
CREATE POLICY "Allow full access on tblMeet" ON public."tblMeet" FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access on tblCal" ON public."tblCal";
CREATE POLICY "Allow full access on tblCal" ON public."tblCal" FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access on tblnoteex" ON public.tblnoteex;
CREATE POLICY "Allow full access on tblnoteex" ON public.tblnoteex FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access on tblbmi" ON public.tblbmi;
CREATE POLICY "Allow full access on tblbmi" ON public.tblbmi FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access on tblweight" ON public.tblweight;
CREATE POLICY "Allow full access on tblweight" ON public.tblweight FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access on tblfit" ON public.tblfit;
CREATE POLICY "Allow full access on tblfit" ON public.tblfit FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);`;
