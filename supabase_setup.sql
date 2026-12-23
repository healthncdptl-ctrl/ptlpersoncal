-- ============================================================================
-- Supabase Schema Grants & Row Level Security (RLS) Setup
-- สำหรับตาราง: tblpat, tblMeet, tblCal, tblnoteex
-- เปิดสิทธิ์: เพิ่ม (INSERT), ลบ (DELETE), แก้ไข (UPDATE), ค้นหา (SELECT)
-- ============================================================================

-- 1. เปิดสิทธิ์เข้าถึง Schema public
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- 2. เปิดสิทธิ์เข้าถึงตารางทั้ง 4 ตาราง (เพิ่ม ลบ แก้ไข ค้นหา)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tblpat TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."tblMeet" TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."tblCal" TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tblnoteex TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tblbmi TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tblweight TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tblfit TO anon, authenticated;

-- เปิดสิทธิ์ใช้งาน Sequences (กรณีมีคอลัมน์ auto-increment)
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- 3. เปิดใช้งาน Row Level Security (RLS) ทั้ง 7 ตาราง
ALTER TABLE public.tblpat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tblMeet" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tblCal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tblnoteex ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tblbmi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tblweight ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tblfit ENABLE ROW LEVEL SECURITY;

-- 4. ตั้งค่า RLS Policies (CRUD: SELECT, INSERT, UPDATE, DELETE)

-- Policy สำหรับ tblpat
DROP POLICY IF EXISTS "Allow full access on tblpat" ON public.tblpat;
CREATE POLICY "Allow full access on tblpat"
  ON public.tblpat
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Policy สำหรับ tblMeet
DROP POLICY IF EXISTS "Allow full access on tblMeet" ON public."tblMeet";
CREATE POLICY "Allow full access on tblMeet"
  ON public."tblMeet"
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Policy สำหรับ tblCal
DROP POLICY IF EXISTS "Allow full access on tblCal" ON public."tblCal";
CREATE POLICY "Allow full access on tblCal"
  ON public."tblCal"
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Policy สำหรับ tblnoteex
DROP POLICY IF EXISTS "Allow full access on tblnoteex" ON public.tblnoteex;
CREATE POLICY "Allow full access on tblnoteex"
  ON public.tblnoteex
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Policy สำหรับ tblbmi
DROP POLICY IF EXISTS "Allow full access on tblbmi" ON public.tblbmi;
CREATE POLICY "Allow full access on tblbmi"
  ON public.tblbmi
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Policy สำหรับ tblweight
DROP POLICY IF EXISTS "Allow full access on tblweight" ON public.tblweight;
CREATE POLICY "Allow full access on tblweight"
  ON public.tblweight
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Policy สำหรับ tblfit
DROP POLICY IF EXISTS "Allow full access on tblfit" ON public.tblfit;
CREATE POLICY "Allow full access on tblfit"
  ON public.tblfit
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);
