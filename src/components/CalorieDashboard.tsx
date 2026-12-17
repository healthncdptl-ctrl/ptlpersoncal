import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Flame,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import Swal from 'sweetalert2';
import {
  CalorieExercise,
  isPermissionError,
  NoteExerciseRecord,
  PatientRecord,
  supabase,
} from '../lib/supabase';
import {
  formatISOToDisplay,
  formatNumber,
  generateIdexp,
  getTodayLocalISO,
  isDateWithinAllowedRange,
} from '../utils/dateUtils';
import { DatePickerDDMMYYYY } from './DatePickerDDMMYYYY';

interface CalorieDashboardProps {
  patient: PatientRecord;
  onOpenSqlModal: () => void;
}

export const CalorieDashboard: React.FC<CalorieDashboardProps> = ({
  patient,
  onOpenSqlModal,
}) => {
  const [exercises, setExercises] = useState<CalorieExercise[]>([]);
  const [isLoadingExercises, setIsLoadingExercises] = useState(true);

  const [records, setRecords] = useState<NoteExerciseRecord[]>([]);
  const [isLoadingRecords, setIsLoadingRecords] = useState(true);

  // Form state
  const [editingIdexp, setEditingIdexp] = useState<string | null>(null);
  const [registDate, setRegistDate] = useState<string>(getTodayLocalISO());
  const [selectedExercise, setSelectedExercise] = useState<string>('');
  const [typecalValue, setTypecalValue] = useState<number>(0);
  const [timeexpInput, setTimeexpInput] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | 'today'>('all');

  const todayISO = getTodayLocalISO();

  const handlePermissionAlert = useCallback(async () => {
    const result = await Swal.fire({
      icon: 'error',
      title: 'ยังไม่ได้เปิดสิทธิ์เข้าถึงตาราง Supabase',
      text: 'กรุณารันคำสั่ง SQL เปิดสิทธิ์และ RLS Policy สำหรับตาราง tblpat, tblMeet, tblCal, tblnoteex',
      showCancelButton: true,
      confirmButtonText: 'ดูคำสั่ง SQL',
      cancelButtonText: 'ปิด',
      confirmButtonColor: '#1E6B4B',
    });
    if (result.isConfirmed) {
      onOpenSqlModal();
    }
  }, [onOpenSqlModal]);

  const fetchExercises = useCallback(async () => {
    setIsLoadingExercises(true);
    try {
      const { data, error } = await supabase
        .from('tblCal')
        .select('exercise, typecal')
        .order('exercise', { ascending: true });

      if (error) {
        if (isPermissionError(error)) {
          await handlePermissionAlert();
        }
        return;
      }

      const list: CalorieExercise[] = (data ?? []).map((item) => ({
        exercise: String(item.exercise ?? ''),
        typecal: Number(item.typecal ?? 0),
      }));
      setExercises(list);
    } finally {
      setIsLoadingExercises(false);
    }
  }, [handlePermissionAlert]);

  const fetchRecords = useCallback(async () => {
    setIsLoadingRecords(true);
    try {
      const { data, error } = await supabase
        .from('tblnoteex')
        .select('idexp, hn, exercise, typecal, timeexp, cal, registdate, fname')
        .eq('hn', patient.hn)
        .order('registdate', { ascending: false })
        .order('idexp', { ascending: false });

      if (error) {
        if (isPermissionError(error)) {
          await handlePermissionAlert();
        }
        return;
      }

      const list: NoteExerciseRecord[] = (data ?? []).map((row) => ({
        idexp: String(row.idexp),
        hn: String(row.hn),
        exercise: String(row.exercise ?? ''),
        typecal: Number(row.typecal ?? 0),
        timeexp: Number(row.timeexp ?? 0),
        cal: Number(row.cal ?? 0),
        registdate: String(row.registdate ?? '').slice(0, 10),
        fname: String(row.fname ?? patient.fname),
      }));
      setRecords(list);
    } finally {
      setIsLoadingRecords(false);
    }
  }, [patient.hn, patient.fname, handlePermissionAlert]);

  useEffect(() => {
    void fetchExercises();
    void fetchRecords();
  }, [fetchExercises, fetchRecords]);

  // Auto-populate typecal when exercise changes
  const handleExerciseChange = (exerciseName: string) => {
    setSelectedExercise(exerciseName);
    const matched = exercises.find((ex) => ex.exercise === exerciseName);
    setTypecalValue(matched ? matched.typecal : 0);
  };

  // Computed cal = typecal * timeexp
  const parsedTimeexp = Number(timeexpInput);
  const computedCal = useMemo(() => {
    if (!Number.isFinite(parsedTimeexp) || parsedTimeexp <= 0) return 0;
    return Number((typecalValue * parsedTimeexp).toFixed(2));
  }, [typecalValue, parsedTimeexp]);

  // Summary sums: today's sum & all-time sum for current hn
  const todayTotalCal = useMemo(() => {
    return records
      .filter((r) => r.hn === patient.hn && r.registdate === todayISO)
      .reduce((acc, r) => acc + (Number(r.cal) || 0), 0);
  }, [records, patient.hn, todayISO]);

  const todayRecordCount = useMemo(() => {
    return records.filter((r) => r.hn === patient.hn && r.registdate === todayISO)
      .length;
  }, [records, patient.hn, todayISO]);

  const allTimeTotalCal = useMemo(() => {
    return records
      .filter((r) => r.hn === patient.hn)
      .reduce((acc, r) => acc + (Number(r.cal) || 0), 0);
  }, [records, patient.hn]);

  const existingSelectedDateCal = useMemo(() => {
    return records
      .filter(
        (r) =>
          r.hn === patient.hn &&
          r.registdate === registDate &&
          r.idexp !== editingIdexp
      )
      .reduce((acc, r) => acc + (Number(r.cal) || 0), 0);
  }, [records, patient.hn, registDate, editingIdexp]);

  const projectedSelectedDateTotal = useMemo(() => {
    return Number((existingSelectedDateCal + computedCal).toFixed(2));
  }, [existingSelectedDateCal, computedCal]);

  // Filtered records for table
  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (dateFilter === 'today' && r.registdate !== todayISO) {
        return false;
      }
      if (!query) return true;
      const displayDate = formatISOToDisplay(r.registdate).toLowerCase();
      return (
        r.exercise.toLowerCase().includes(query) ||
        displayDate.includes(query) ||
        String(r.cal).includes(query)
      );
    });
  }, [records, dateFilter, searchQuery, todayISO]);

  const resetForm = () => {
    setEditingIdexp(null);
    setRegistDate(getTodayLocalISO());
    setSelectedExercise('');
    setTypecalValue(0);
    setTimeexpInput('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const dateCheck = isDateWithinAllowedRange(registDate);
    if (!dateCheck.valid) {
      await Swal.fire({
        icon: 'warning',
        title: 'วันที่บันทึกไม่ถูกต้อง',
        text: dateCheck.reason,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
      return;
    }

    if (!selectedExercise) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณาเลือกรายการออกกำลังกาย',
        text: 'โปรดเลือกประเภทการออกกำลังกายจากรายการ',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
      return;
    }

    if (!Number.isFinite(parsedTimeexp) || parsedTimeexp <= 0) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณาระบุระยะเวลาออกกำลังกาย',
        text: 'ระยะเวลาออกกำลังกาย (นาที) ต้องมากกว่า 0',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
      return;
    }

    if (parsedTimeexp > 200) {
      await Swal.fire({
        icon: 'warning',
        title: 'ระยะเวลาออกกำลังกายเกินกำหนด',
        text: 'ระยะเวลาออกกำลังกาย(นาที) บันทึกได้ครั้งละไม่เกิน 200 นาที',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
      return;
    }

    if (computedCal > 2000) {
      await Swal.fire({
        icon: 'warning',
        title: 'แคลลอรีเกินกำหนด',
        text: 'ตรวจสอบใหม่',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
      return;
    }

    if (projectedSelectedDateTotal > 2000) {
      await Swal.fire({
        icon: 'warning',
        title: 'แคลลอรีรวมต่อวันเกิน 2,000',
        html: `<div class="text-sm mt-1">วันที่ <strong>${formatISOToDisplay(registDate)}</strong> บันทึกไปแล้ว <strong>${formatNumber(existingSelectedDateCal)}</strong> แคลลอรี<br/>หากเพิ่มรายการนี้อีก <strong>${formatNumber(computedCal)}</strong> จะรวมเป็น <strong>${formatNumber(projectedSelectedDateTotal)}</strong> แคลลอรี (จำกัดไม่เกิน 2,000 แคลลอรีต่อวัน)</div>`,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
      return;
    }

    setIsSaving(true);
    Swal.fire({
      title: editingIdexp ? 'กำลังบันทึกการแก้ไข...' : 'กำลังบันทึกข้อมูล...',
      text: 'กรุณารอสักครู่ ระบบกำลังส่งข้อมูลไปยังฐานข้อมูล',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      if (editingIdexp) {
        const { error } = await supabase
          .from('tblnoteex')
          .update({
            exercise: selectedExercise,
            typecal: typecalValue,
            timeexp: parsedTimeexp,
            cal: computedCal,
            registdate: registDate,
            fname: patient.fname,
          })
          .eq('idexp', editingIdexp)
          .eq('hn', patient.hn);

        if (error) {
          if (isPermissionError(error)) {
            await handlePermissionAlert();
            return;
          }
          await Swal.fire({
            icon: 'error',
            title: 'บันทึกข้อมูลไม่สำเร็จ',
            text: error.message,
            confirmButtonText: 'ตกลง',
            confirmButtonColor: '#1E6B4B',
          });
          return;
        }

        await Swal.fire({
          icon: 'success',
          title: 'แก้ไขข้อมูลสำเร็จ',
          html: `<div class="text-sm mt-1">รายการ <strong>${selectedExercise}</strong> (${formatNumber(computedCal)} แคลอรี) ถูกอัปเดตแล้ว</div>`,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#1E6B4B',
        });
      } else {
        const newIdexp = generateIdexp(new Date());
        const { error } = await supabase.from('tblnoteex').insert({
          idexp: newIdexp,
          hn: patient.hn,
          exercise: selectedExercise,
          typecal: typecalValue,
          timeexp: parsedTimeexp,
          cal: computedCal,
          registdate: registDate,
          fname: patient.fname,
        });

        if (error) {
          if (isPermissionError(error)) {
            await handlePermissionAlert();
            return;
          }
          await Swal.fire({
            icon: 'error',
            title: 'บันทึกข้อมูลไม่สำเร็จ',
            text: error.message,
            confirmButtonText: 'ตกลง',
            confirmButtonColor: '#1E6B4B',
          });
          return;
        }

        await Swal.fire({
          icon: 'success',
          title: 'บันทึกข้อมูลสำเร็จ',
          html: `<div class="text-sm mt-1">บันทึก <strong>${selectedExercise}</strong> จำนวน <strong>${formatNumber(computedCal)}</strong> แคลอรี เรียบร้อยแล้ว</div>`,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#1E6B4B',
        });
      }

      resetForm();
      await fetchRecords();
    } catch (err) {
      await Swal.fire({
        icon: 'error',
        title: 'บันทึกข้อมูลไม่สำเร็จ',
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartEdit = (row: NoteExerciseRecord) => {
    setEditingIdexp(row.idexp);
    setRegistDate(row.registdate);
    setSelectedExercise(row.exercise);
    const matched = exercises.find((ex) => ex.exercise === row.exercise);
    setTypecalValue(matched ? matched.typecal : row.typecal);
    setTimeexpInput(String(row.timeexp));
  };

  const handleDelete = async (row: NoteExerciseRecord) => {
    const confirm = await Swal.fire({
      icon: 'warning',
      title: 'ยืนยันการลบข้อมูล?',
      html: `<div class="text-sm">ต้องการลบรายการ <strong>${row.exercise}</strong> วันที่ ${formatISOToDisplay(row.registdate)} (${formatNumber(row.cal)} แคลอรี) หรือไม่?</div>`,
      showCancelButton: true,
      confirmButtonText: 'ลบข้อมูล',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#DC2626',
      cancelButtonColor: '#64748B',
    });

    if (!confirm.isConfirmed) return;

    Swal.fire({
      title: 'กำลังลบข้อมูล...',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    const { error } = await supabase
      .from('tblnoteex')
      .delete()
      .eq('idexp', row.idexp)
      .eq('hn', patient.hn);

    if (error) {
      if (isPermissionError(error)) {
        await handlePermissionAlert();
        return;
      }
      await Swal.fire({
        icon: 'error',
        title: 'ลบข้อมูลไม่สำเร็จ',
        text: error.message,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
      return;
    }

    if (editingIdexp === row.idexp) {
      resetForm();
    }

    await Swal.fire({
      icon: 'success',
      title: 'ลบข้อมูลสำเร็จ',
      text: 'ลบรายการออกกำลังกายออกจากระบบเรียบร้อยแล้ว',
      confirmButtonText: 'ตกลง',
      confirmButtonColor: '#1E6B4B',
    });

    await fetchRecords();
  };

  return (
    <div className="space-y-6">
      <section
          aria-label="สรุปผลแคลอรี"
          className="grid grid-cols-1 md:grid-cols-2 gap-5"
        >
          <div className="bg-white border border-[#CBE4D6] rounded-2xl p-6 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#4C6D5C]">
                ผลรวมแคลอรีวันนี้ ({formatISOToDisplay(todayISO)})
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-[#1E6B4B] tabular-nums">
                  {formatNumber(todayTotalCal)}
                </span>
                <span className="text-sm font-medium text-[#4C6D5C]">แคลอรี</span>
              </div>
              <p className="text-xs text-[#547564] tabular-nums">
                HN {patient.hn} · บันทึกวันนี้ {todayRecordCount} รายการ
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#E7F6ED] text-[#1E6B4B] flex items-center justify-center shrink-0">
              <Flame className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-white border border-[#CBE4D6] rounded-2xl p-6 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#4C6D5C]">
                ผลรวมแคลอรีสะสมทั้งหมด (ทุก Record)
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-[#133827] tabular-nums">
                  {formatNumber(allTimeTotalCal)}
                </span>
                <span className="text-sm font-medium text-[#4C6D5C]">แคลอรี</span>
              </div>
              <p className="text-xs text-[#547564] tabular-nums">
                HN {patient.hn} · ทั้งหมด {records.length} รายการ
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#E7F6ED] text-[#1E6B4B] flex items-center justify-center shrink-0">
              <Activity className="w-6 h-6" />
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-white border border-[#CBE4D6] rounded-2xl p-6">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E7F3EC]">
              <div>
                <h1 className="text-lg font-bold text-[#133827]">
                  {editingIdexp ? 'แก้ไขผลออกกำลังกาย' : 'บันทึกผลออกกำลังกาย'}
                </h1>
                <p className="text-xs text-[#547564] mt-0.5">
                  กรอกข้อมูลกิจกรรมเพื่อคำนวณแคลอรีและบันทึกลงระบบ
                </p>
              </div>
              {editingIdexp && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-1.5 text-xs font-medium text-[#4C6D5C] bg-[#EFF8F3] hover:bg-[#DFF2E7] rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>ยกเลิกแก้ไข</span>
                </button>
              )}
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="form-hn"
                    className="block text-sm font-medium text-[#1F4A36]"
                  >
                    HN
                  </label>
                  <input
                    id="form-hn"
                    type="text"
                    readOnly
                    value={patient.hn}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F2F8F4] border border-[#D8ECE1] rounded-xl text-sm font-medium text-[#133827] tabular-nums cursor-not-allowed focus-visible:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="form-fname"
                    className="block text-sm font-medium text-[#1F4A36]"
                  >
                    ชื่อ-นามสกุล
                  </label>
                  <input
                    id="form-fname"
                    type="text"
                    readOnly
                    value={patient.fname}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F2F8F4] border border-[#D8ECE1] rounded-xl text-sm font-medium text-[#133827] cursor-not-allowed focus-visible:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="form-registdate"
                  className="block text-sm font-medium text-[#1F4A36]"
                >
                  วันที่บันทึก (dd/mm/yyyy)
                </label>
                <DatePickerDDMMYYYY
                  id="form-registdate"
                  value={registDate}
                  onChange={setRegistDate}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="form-exercise"
                  className="block text-sm font-medium text-[#1F4A36]"
                >
                  ออกกำลังกาย
                </label>
                <select
                  id="form-exercise"
                  value={selectedExercise}
                  onChange={(e) => handleExerciseChange(e.target.value)}
                  disabled={isLoadingExercises}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#B8DEC9] rounded-xl text-sm text-[#133827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E7D5B]/30 focus-visible:border-[#2E7D5B] transition-colors"
                >
                  <option value="">
                    {isLoadingExercises
                      ? 'กำลังโหลดรายการออกกำลังกาย...'
                      : exercises.length === 0
                        ? 'ไม่พบรายการในตาราง tblCal'
                        : '-- เลือกรายการออกกำลังกาย --'}
                  </option>
                  {exercises.map((item) => (
                    <option key={item.exercise} value={item.exercise}>
                      {item.exercise}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="form-typecal"
                    className="block text-sm font-medium text-[#1F4A36]"
                  >
                    แคลลอรีต่อนาที
                  </label>
                  <input
                    id="form-typecal"
                    type="text"
                    readOnly
                    value={selectedExercise ? String(typecalValue) : ''}
                    placeholder="0"
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F2F8F4] border border-[#D8ECE1] rounded-xl text-sm font-medium text-[#133827] tabular-nums cursor-not-allowed focus-visible:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="form-timeexp"
                    className="block text-sm font-medium text-[#1F4A36]"
                  >
                    ระยะเวลาออกกำลังกาย(นาที)
                  </label>
                  <input
                    id="form-timeexp"
                    type="number"
                    min="0.1"
                    max="200"
                    step="any"
                    value={timeexpInput}
                    onChange={(e) => setTimeexpInput(e.target.value)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 border rounded-xl text-sm text-[#133827] tabular-nums placeholder:text-[#89A998] focus-visible:outline-none focus-visible:ring-2 transition-colors ${
                      parsedTimeexp > 200
                        ? 'bg-[#FEF2F2] border-[#FECACA] focus-visible:ring-[#DC2626]/30 focus-visible:border-[#DC2626]'
                        : 'bg-white border-[#B8DEC9] focus-visible:ring-[#2E7D5B]/30 focus-visible:border-[#2E7D5B]'
                    }`}
                  />
                  {parsedTimeexp > 200 && (
                    <p className="text-xs font-medium text-[#B91C1C]">
                      บันทึกได้ครั้งละไม่เกิน 200 นาที
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="form-cal"
                  className="block text-sm font-medium text-[#1F4A36]"
                >
                  แคลลอรี
                </label>
                <div
                  className={`flex items-center justify-between min-h-[50px] px-4 py-2.5 border rounded-xl ${
                    computedCal > 2000 || projectedSelectedDateTotal > 2000
                      ? 'bg-[#FEF2F2] border-[#FECACA]'
                      : 'bg-[#E7F6ED] border-[#C2E3D0]'
                  }`}
                >
                  <span className="text-xs text-[#426352] tabular-nums">
                    {selectedExercise && parsedTimeexp > 0
                      ? `${formatNumber(typecalValue)} × ${formatNumber(parsedTimeexp)} นาที`
                      : 'คำนวณอัตโนมัติ (แคลลอรีต่อนาที × ระยะเวลา)'}
                  </span>
                  <input
                    id="form-cal"
                    type="text"
                    readOnly
                    value={`${formatNumber(computedCal)}`}
                    aria-label="แคลลอรี"
                    className={`w-28 text-right bg-transparent text-lg font-bold tabular-nums focus-visible:outline-none cursor-default ${
                      computedCal > 2000 || projectedSelectedDateTotal > 2000
                        ? 'text-[#B91C1C]'
                        : 'text-[#1E6B4B]'
                    }`}
                  />
                </div>
                <p
                  className={`text-xs tabular-nums ${
                    computedCal > 2000 || projectedSelectedDateTotal > 2000
                      ? 'text-[#B91C1C] font-medium'
                      : 'text-[#547564]'
                  }`}
                >
                  {computedCal > 2000
                    ? 'คำเตือน: แคลลอรีต่อรายการเกิน 2,000 แคลลอรี ไม่สามารถบันทึกได้'
                    : projectedSelectedDateTotal > 2000
                      ? `คำเตือน: ยอดรวมวันที่ ${formatISOToDisplay(registDate)} จะเป็น ${formatNumber(projectedSelectedDateTotal)} แคลลอรี (เกิน 2,000 ต่อวัน)`
                      : `ยอดสะสมวันที่ ${formatISOToDisplay(registDate)}: ${formatNumber(existingSelectedDateCal)} / 2,000 แคลลอรี`}
                </p>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full min-h-[46px] px-5 py-2.5 bg-[#1E6B4B] text-white font-semibold text-base rounded-xl hover:bg-[#17553B] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {isSaving
                    ? 'กำลังบันทึก...'
                    : editingIdexp
                      ? 'บันทึกการแก้ไข'
                      : 'บันทึกผลออกกำลังกาย'}
                </span>
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-white border border-[#CBE4D6] rounded-2xl overflow-hidden">
            <div className="p-6 border-b border-[#E7F3EC] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#133827]">
                    ประวัติการออกกำลังกาย
                  </h2>
                  <p className="text-xs text-[#547564] mt-0.5 tabular-nums">
                    แสดง {filteredRecords.length} จาก {records.length} รายการ
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#EFF8F3] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setDateFilter('all')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      dateFilter === 'all'
                        ? 'bg-white text-[#133827] shadow-sm'
                        : 'text-[#4C6D5C] hover:text-[#133827]'
                    }`}
                  >
                    ทั้งหมด
                  </button>
                  <button
                    type="button"
                    onClick={() => setDateFilter('today')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      dateFilter === 'today'
                        ? 'bg-white text-[#133827] shadow-sm'
                        : 'text-[#4C6D5C] hover:text-[#133827]'
                    }`}
                  >
                    วันนี้เท่านั้น
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#5A816D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อออกกำลังกาย หรือ วันที่ (dd/mm/yyyy)..."
                  className="w-full min-h-[42px] pl-10 pr-4 py-2 bg-[#FAFDFB] border border-[#D4EAE0] rounded-xl text-sm text-[#133827] placeholder:text-[#89A998] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E7D5B]/25 focus-visible:border-[#2E7D5B]"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F6FBF8] border-b border-[#E4F2EA] text-xs font-semibold text-[#4C6D5C]">
                    <th className="py-3 px-4 whitespace-nowrap">วันที่</th>
                    <th className="py-3 px-4">ออกกำลังกาย</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      แคลลอรี/นาที
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      เวลา (นาที)
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      แคลลอรี
                    </th>
                    <th className="py-3 px-4 text-center whitespace-nowrap">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF6F1] text-sm">
                  {isLoadingRecords ? (
                    Array.from({ length: 4 }).map((_, idx) => (
                      <tr key={`skeleton-${idx}`}>
                        <td className="py-3.5 px-4">
                          <div className="h-4 w-20 bg-[#EAF5EE] rounded animate-pulse" />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="h-4 w-32 bg-[#EAF5EE] rounded animate-pulse" />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="h-4 w-12 ml-auto bg-[#EAF5EE] rounded animate-pulse" />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="h-4 w-12 ml-auto bg-[#EAF5EE] rounded animate-pulse" />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="h-4 w-16 ml-auto bg-[#EAF5EE] rounded animate-pulse" />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="h-4 w-16 mx-auto bg-[#EAF5EE] rounded animate-pulse" />
                        </td>
                      </tr>
                    ))
                  ) : filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 px-6 text-center text-[#547564]">
                        <p className="font-medium text-[#133827]">
                          {records.length === 0
                            ? 'ยังไม่มีประวัติการบันทึกออกกำลังกาย'
                            : 'ไม่พบรายการที่ตรงกับคำค้นหา'}
                        </p>
                        <p className="text-xs mt-1">
                          {records.length === 0
                            ? 'เริ่มบันทึกรายการแรกของคุณได้จากแบบฟอร์มด้านซ้าย'
                            : 'ลองเปลี่ยนคำค้นหาหรือเลือกตัวกรอง "ทั้งหมด"'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((row) => (
                      <tr
                        key={row.idexp}
                        className={`hover:bg-[#F7FCF9] transition-colors ${
                          editingIdexp === row.idexp ? 'bg-[#E9F7EF]' : ''
                        }`}
                      >
                        <td className="py-3 px-4 text-[#3E5E4E] tabular-nums whitespace-nowrap">
                          {formatISOToDisplay(row.registdate)}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#133827]">
                          {row.exercise}
                        </td>
                        <td className="py-3 px-4 text-right text-[#4C6D5C] tabular-nums">
                          {formatNumber(row.typecal)}
                        </td>
                        <td className="py-3 px-4 text-right text-[#4C6D5C] tabular-nums">
                          {formatNumber(row.timeexp)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#1E6B4B] tabular-nums">
                          {formatNumber(row.cal)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(row)}
                              aria-label={`แก้ไข ${row.exercise}`}
                              title="แก้ไข"
                              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#2E7D5B] hover:bg-[#DFF2E7] transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(row)}
                              aria-label={`ลบ ${row.exercise}`}
                              title="ลบ"
                              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
    </div>
  );
};
