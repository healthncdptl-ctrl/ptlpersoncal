import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, Plus, Scale, Trash2 } from 'lucide-react';
import Swal from 'sweetalert2';
import {
  isPermissionError,
  supabase,
  WeightPatientInfo,
  WeightRecord,
} from '../lib/supabase';
import {
  formatISOToDisplay,
  formatNumber,
  getTodayLocalISO,
} from '../utils/dateUtils';

interface WeightSubmitPageProps {
  patient: WeightPatientInfo;
  onOpenSqlModal: () => void;
}

export const WeightSubmitPage: React.FC<WeightSubmitPageProps> = ({
  patient,
  onOpenSqlModal,
}) => {
  const [records, setRecords] = useState<WeightRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [weightInput, setWeightInput] = useState<string>('');
  const todayISO = getTodayLocalISO();
  const expectedTodayIdweight = `${patient.hn}-${todayISO}`;

  const handlePermissionAlert = useCallback(async () => {
    const result = await Swal.fire({
      icon: 'error',
      title: 'ยังไม่ได้เปิดสิทธิ์เข้าถึงตาราง tblweight',
      text: 'กรุณารันคำสั่ง SQL เปิดสิทธิ์และ RLS Policy สำหรับตาราง tblweight ใน Supabase SQL Editor',
      showCancelButton: true,
      confirmButtonText: 'ดูคำสั่ง SQL',
      cancelButtonText: 'ปิด',
      confirmButtonColor: '#BE185D',
    });
    if (result.isConfirmed) {
      onOpenSqlModal();
    }
  }, [onOpenSqlModal]);

  const fetchRecords = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('tblweight')
        .select('idweight, hn, fname, lname, weight, bmi, notedate')
        .eq('hn', patient.hn)
        .order('notedate', { ascending: false });

      if (error) {
        if (isPermissionError(error)) {
          await handlePermissionAlert();
        }
        return;
      }

      const list: WeightRecord[] = (data ?? []).map((row) => ({
        idweight: String(row.idweight),
        hn: String(row.hn),
        fname: String(row.fname ?? ''),
        lname: String(row.lname ?? ''),
        weight: Number(row.weight ?? 0),
        bmi: Number(row.bmi ?? 0),
        notedate: String(row.notedate ?? '').slice(0, 10),
      }));
      setRecords(list);
    } finally {
      setIsLoading(false);
    }
  }, [patient.hn, handlePermissionAlert]);

  useEffect(() => {
    void fetchRecords();
  }, [fetchRecords]);

  const hasSubmittedToday = useMemo(() => {
    return records.some(
      (r) => r.idweight === expectedTodayIdweight || r.notedate === todayISO
    );
  }, [records, expectedTodayIdweight, todayISO]);

  const parsedWeight = Number(weightInput);
  const computedBmi = useMemo(() => {
    const h = Number(patient.hight);
    if (
      !Number.isFinite(parsedWeight) ||
      parsedWeight <= 0 ||
      !Number.isFinite(h) ||
      h <= 0
    ) {
      return null;
    }
    return Number(((parsedWeight * 100 * 100) / h / h).toFixed(2));
  }, [parsedWeight, patient.hight]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (hasSubmittedToday) {
      await Swal.fire({
        icon: 'warning',
        title: 'วันนี้ส่งผลน้ำหนักแล้ว',
        text: `สามารถส่งผลน้ำหนักได้วันละ 1 ครั้ง (${formatISOToDisplay(todayISO)}) หากต้องการแก้ไขให้ลบรายการของวันนี้แล้วบันทึกใหม่`,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
      return;
    }

    if (
      !patient.hn ||
      !patient.fname ||
      !patient.lname ||
      !weightInput.trim() ||
      !Number.isFinite(parsedWeight) ||
      parsedWeight <= 0
    ) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณากรอกข้อมูลให้ครบทุกช่อง',
        text: 'โปรดระบุน้ำหนัก (มากกว่า 0 กิโลกรัม) ให้ครบถ้วนก่อนบันทึก',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
      return;
    }

    if (computedBmi === null) {
      await Swal.fire({
        icon: 'warning',
        title: 'ไม่พบข้อมูลส่วนสูง (hight)',
        text: 'ไม่สามารถคำนวณดัชนีมวลกายได้เนื่องจากไม่พบข้อมูลส่วนสูงในตาราง tblbmi',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
      return;
    }

    setIsSaving(true);
    Swal.fire({
      title: 'กำลังบันทึกข้อมูล...',
      text: 'กรุณารอสักครู่ ระบบกำลังบันทึกผลน้ำหนักลงฐานข้อมูล',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      const payload: WeightRecord = {
        idweight: expectedTodayIdweight,
        hn: patient.hn,
        fname: patient.fname,
        lname: patient.lname,
        weight: parsedWeight,
        bmi: computedBmi,
        notedate: todayISO,
      };

      const { error } = await supabase.from('tblweight').insert(payload);

      if (error) {
        if (isPermissionError(error)) {
          await handlePermissionAlert();
          return;
        }
        if (error.code === '23505') {
          await Swal.fire({
            icon: 'warning',
            title: 'วันนี้ส่งผลน้ำหนักแล้ว',
            text: `รหัส ${expectedTodayIdweight} ถูกบันทึกในวันนี้แล้ว (ส่งผลได้วันละ 1 ครั้ง)`,
            confirmButtonText: 'ตกลง',
            confirmButtonColor: '#BE185D',
          });
          await fetchRecords();
          return;
        }
        await Swal.fire({
          icon: 'error',
          title: 'บันทึกข้อมูลไม่สำเร็จ',
          text: error.message,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#BE185D',
        });
        return;
      }

      await Swal.fire({
        icon: 'success',
        title: 'บันทึกข้อมูลสำเร็จ',
        html: `<div class="text-sm mt-1">บันทึกน้ำหนัก <strong>${formatNumber(parsedWeight)}</strong> กก. · ดัชนีมวลกาย <strong>${computedBmi.toFixed(2)}</strong><br/>วันที่ ${formatISOToDisplay(todayISO)} เรียบร้อยแล้ว</div>`,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });

      setWeightInput('');
      await fetchRecords();
    } catch (err) {
      await Swal.fire({
        icon: 'error',
        title: 'บันทึกข้อมูลไม่สำเร็จ',
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (row: WeightRecord) => {
    const confirm = await Swal.fire({
      icon: 'warning',
      title: 'ยืนยันการลบข้อมูล?',
      html: `<div class="text-sm">ต้องการลบรายการวันที่ <strong>${formatISOToDisplay(row.notedate)}</strong> (น้ำหนัก ${formatNumber(row.weight)} กก. / BMI ${Number(row.bmi).toFixed(2)}) หรือไม่?</div>`,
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
      .from('tblweight')
      .delete()
      .eq('idweight', row.idweight)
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
        confirmButtonColor: '#BE185D',
      });
      return;
    }

    await Swal.fire({
      icon: 'success',
      title: 'ลบข้อมูลสำเร็จ',
      text: 'ลบรายการส่งผลน้ำหนักออกจากระบบเรียบร้อยแล้ว',
      confirmButtonText: 'ตกลง',
      confirmButtonColor: '#BE185D',
    });

    await fetchRecords();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white border border-[#F2CADB] rounded-2xl p-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-[#F7E0EA]">
            <Scale className="w-5 h-5 text-[#BE185D] shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[#3D1528]">
                บันทึกส่งผลน้ำหนัก
              </h1>
              <p className="text-xs text-[#7D4B63] mt-0.5">
                ส่งผลได้วันละ 1 ครั้ง · รหัสอ้างอิง {expectedTodayIdweight}
              </p>
            </div>
          </div>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#5B2940]">
                HN
              </label>
              <input
                type="text"
                readOnly
                value={patient.hn}
                className="w-full min-h-[42px] px-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-medium text-[#3D1528] tabular-nums cursor-not-allowed focus-visible:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#5B2940]">
                  ชื่อ
                </label>
                <input
                  type="text"
                  readOnly
                  value={patient.fname}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-medium text-[#3D1528] cursor-not-allowed focus-visible:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#5B2940]">
                  นามสกุล
                </label>
                <input
                  type="text"
                  readOnly
                  value={patient.lname}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-medium text-[#3D1528] cursor-not-allowed focus-visible:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#5B2940]">
                  วันที่บันทึก
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#9B5E7B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    readOnly
                    value={formatISOToDisplay(todayISO)}
                    className="w-full min-h-[42px] pl-10 pr-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-medium text-[#3D1528] tabular-nums cursor-not-allowed focus-visible:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#5B2940]">
                  ส่วนสูง (ซม.)
                </label>
                <input
                  type="text"
                  readOnly
                  value={patient.hight !== null ? String(patient.hight) : ''}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-medium text-[#3D1528] tabular-nums cursor-not-allowed focus-visible:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="weight-input"
                  className="block text-sm font-medium text-[#5B2940]"
                >
                  น้ำหนัก
                </label>
                <input
                  id="weight-input"
                  type="number"
                  min="0.1"
                  step="any"
                  disabled={hasSubmittedToday || isSaving}
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  placeholder="กรอกน้ำหนัก (กก.)"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#ECC6D6] rounded-xl text-sm font-medium text-[#3D1528] tabular-nums placeholder:text-[#A97B91] disabled:bg-[#FDF3F7] disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D]/25 focus-visible:border-[#BE185D]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="bmi-input"
                  className="block text-sm font-medium text-[#5B2940]"
                >
                  ดัชนีมวลกาย
                </label>
                <input
                  id="bmi-input"
                  type="text"
                  readOnly
                  value={computedBmi !== null ? computedBmi.toFixed(2) : ''}
                  placeholder="คำนวณอัตโนมัติ"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-bold text-[#BE185D] tabular-nums cursor-default focus-visible:outline-none"
                />
              </div>
            </div>

            {hasSubmittedToday && (
              <p className="text-xs font-medium text-[#9D174D] bg-[#FDF2F7] border border-[#F5DCE6] rounded-xl px-3.5 py-2.5">
                วันนี้ ({formatISOToDisplay(todayISO)}) มีการบันทึกผลน้ำหนักแล้ว สามารถส่งได้วันละ 1 ครั้ง
              </p>
            )}

            <button
              type="submit"
              disabled={isSaving || hasSubmittedToday}
              className="w-full min-h-[46px] px-5 py-2.5 bg-[#BE185D] hover:bg-[#9D174D] text-white font-semibold text-base rounded-xl transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>
                {isSaving
                  ? 'กำลังบันทึก...'
                  : hasSubmittedToday
                    ? 'ส่งผลวันนี้ครบแล้ว'
                    : 'บันทึกส่งผลน้ำหนัก'}
              </span>
            </button>
          </form>
        </section>

        <section className="lg:col-span-7 bg-white border border-[#F2CADB] rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-[#F7E0EA]">
            <h2 className="text-lg font-bold text-[#3D1528]">
              ประวัติการส่งผลน้ำหนัก
            </h2>
            <p className="text-xs text-[#7D4B63] mt-0.5 tabular-nums">
              HN {patient.hn} · ทั้งหมด {records.length} รายการ
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FDF2F7] border-b border-[#F5DCE6] text-xs font-semibold text-[#6E4357]">
                  <th className="py-3 px-4 whitespace-nowrap">วันที่</th>
                  <th className="py-3 px-4 whitespace-nowrap">รหัสบันทึก</th>
                  <th className="py-3 px-4">ชื่อ-นามสกุล</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    น้ำหนัก (กก.)
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    ดัชนีมวลกาย
                  </th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FAECF2] text-sm">
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, idx) => (
                    <tr key={`skeleton-${idx}`}>
                      <td className="py-3.5 px-4">
                        <div className="h-4 w-20 bg-[#FCE8F1] rounded animate-pulse" />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 w-28 bg-[#FCE8F1] rounded animate-pulse" />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 w-28 bg-[#FCE8F1] rounded animate-pulse" />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 w-14 ml-auto bg-[#FCE8F1] rounded animate-pulse" />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 w-14 ml-auto bg-[#FCE8F1] rounded animate-pulse" />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 w-8 mx-auto bg-[#FCE8F1] rounded animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 px-6 text-center text-[#7D4B63]">
                      <p className="font-medium text-[#3D1528]">
                        ยังไม่มีประวัติการส่งผลน้ำหนัก
                      </p>
                      <p className="text-xs mt-1">
                        กรอกน้ำหนักในแบบฟอร์มด้านซ้ายเพื่อบันทึกผลครั้งแรกของคุณ
                      </p>
                    </td>
                  </tr>
                ) : (
                  records.map((row) => (
                    <tr key={row.idweight} className="hover:bg-[#FFF7FA]">
                      <td className="py-3 px-4 text-[#5B2940] tabular-nums whitespace-nowrap">
                        {formatISOToDisplay(row.notedate)}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#7D4B63] font-mono tabular-nums whitespace-nowrap">
                        {row.idweight}
                      </td>
                      <td className="py-3 px-4 text-[#3D1528] whitespace-nowrap">
                        {row.fname} {row.lname}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-[#3D1528] tabular-nums">
                        {formatNumber(row.weight)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-[#BE185D] tabular-nums">
                        {Number(row.bmi).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleDelete(row)}
                          aria-label={`ลบรายการ ${row.idweight}`}
                          title="ลบ"
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
