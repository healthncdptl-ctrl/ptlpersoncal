import React, { useRef, useState } from 'react';
import { Dumbbell, Upload, Users } from 'lucide-react';
import Swal from 'sweetalert2';
import {
  importCalorieExercisesFromExcel,
  importPatientsFromExcel,
  ImportPermissionError,
} from '../utils/excelImport';

interface ImportButtonsProps {
  onOpenSqlModal: () => void;
  onCalorieImported?: () => void;
  onPatientsImported?: () => void;
  variant?: 'panel' | 'inline';
}

export const ImportButtons: React.FC<ImportButtonsProps> = ({
  onOpenSqlModal,
  onCalorieImported,
  onPatientsImported,
  variant = 'panel',
}) => {
  const patInputRef = useRef<HTMLInputElement>(null);
  const calInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState<'pat' | 'cal' | null>(null);

  const showPermissionAlert = async () => {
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
  };

  const handleImportPatients = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsImporting('pat');
    Swal.fire({
      title: 'กำลังนำเข้าข้อมูลบุคลากร...',
      text: `กำลังอ่านไฟล์ ${file.name} และบันทึกลงตาราง tblpat`,
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      const { count } = await importPatientsFromExcel(file);
      await Swal.fire({
        icon: 'success',
        title: 'นำเข้าข้อมูลบุคลากรสำเร็จ',
        html: `<div class="text-sm mt-1">นำเข้าข้อมูลจาก <strong>${file.name}</strong> เข้าสู่ตาราง <strong>tblpat</strong> จำนวน <strong>${count.toLocaleString('th-TH')}</strong> รายการเรียบร้อยแล้ว</div>`,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
      onPatientsImported?.();
    } catch (err) {
      if (err instanceof ImportPermissionError) {
        await showPermissionAlert();
      } else {
        await Swal.fire({
          icon: 'error',
          title: 'นำเข้าข้อมูลบุคลากรไม่สำเร็จ',
          text: err instanceof Error ? err.message : 'ไม่สามารถนำเข้าไฟล์ได้',
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#1E6B4B',
        });
      }
    } finally {
      setIsImporting(null);
    }
  };

  const handleImportExercises = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsImporting('cal');
    Swal.fire({
      title: 'กำลังนำเข้าข้อมูลประเภทกีฬา...',
      text: `กำลังอ่านไฟล์ ${file.name} และบันทึกลงตาราง tblCal`,
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      const { count } = await importCalorieExercisesFromExcel(file);
      await Swal.fire({
        icon: 'success',
        title: 'นำเข้าข้อมูลประเภทกีฬาสำเร็จ',
        html: `<div class="text-sm mt-1">นำเข้าข้อมูลจาก <strong>${file.name}</strong> เข้าสู่ตาราง <strong>tblCal</strong> จำนวน <strong>${count.toLocaleString('th-TH')}</strong> รายการเรียบร้อยแล้ว</div>`,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
      onCalorieImported?.();
    } catch (err) {
      if (err instanceof ImportPermissionError) {
        await showPermissionAlert();
      } else {
        await Swal.fire({
          icon: 'error',
          title: 'นำเข้าข้อมูลประเภทกีฬาไม่สำเร็จ',
          text: err instanceof Error ? err.message : 'ไม่สามารถนำเข้าไฟล์ได้',
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#1E6B4B',
        });
      }
    } finally {
      setIsImporting(null);
    }
  };

  const hiddenInputs = (
    <>
      <input
        ref={patInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleImportPatients}
        className="hidden"
        aria-label="เลือกไฟล์ tblpat.xlsx"
      />
      <input
        ref={calInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleImportExercises}
        className="hidden"
        aria-label="เลือกไฟล์ tblCal.xlsx"
      />
    </>
  );

  if (variant === 'inline') {
    return (
      <div className="bg-white border border-[#CBE4D6] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        {hiddenInputs}
        <div className="flex items-center gap-2.5 text-sm text-[#3E5E4E]">
          <Upload className="w-4 h-4 text-[#1E6B4B] shrink-0" />
          <span className="font-medium text-[#133827]">นำเข้าข้อมูล Excel</span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline text-xs text-[#547564]">
            tblpat.xlsx และ tblCal.xlsx เข้าสู่ฐานข้อมูล Supabase
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isImporting !== null}
            onClick={() => patInputRef.current?.click()}
            className="min-h-[40px] px-4 py-2 text-sm font-medium text-[#1E6B4B] bg-[#EAF6EF] hover:bg-[#D8EFE2] border border-[#C3E4D2] rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Users className="w-4 h-4" />
            <span>
              {isImporting === 'pat' ? 'กำลังนำเข้า...' : 'นำเข้าบุคลากร'}
            </span>
          </button>

          <button
            type="button"
            disabled={isImporting !== null}
            onClick={() => calInputRef.current?.click()}
            className="min-h-[40px] px-4 py-2 text-sm font-medium text-[#1E6B4B] bg-[#EAF6EF] hover:bg-[#D8EFE2] border border-[#C3E4D2] rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Dumbbell className="w-4 h-4" />
            <span>
              {isImporting === 'cal' ? 'กำลังนำเข้า...' : 'นำเข้าประเภทกีฬา'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl bg-white border border-[#CBE4D6] rounded-2xl p-6 shadow-sm">
      {hiddenInputs}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-[#133827]">
            นำเข้าข้อมูลพื้นฐานจากไฟล์ Excel
          </h3>
          <p className="text-xs text-[#547564] mt-0.5">
            นำเข้าไฟล์ tblpat.xlsx เข้าตาราง tblpat และ tblCal.xlsx เข้าตาราง tblCal
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isImporting !== null}
            onClick={() => patInputRef.current?.click()}
            className="min-h-[44px] px-4 py-2.5 text-sm font-semibold text-[#1E6B4B] bg-[#EAF6EF] hover:bg-[#D8EFE2] border border-[#BEE2CE] rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Users className="w-4 h-4" />
            <span>
              {isImporting === 'pat' ? 'กำลังนำเข้า...' : 'นำเข้าบุคลากร'}
            </span>
          </button>

          <button
            type="button"
            disabled={isImporting !== null}
            onClick={() => calInputRef.current?.click()}
            className="min-h-[44px] px-4 py-2.5 text-sm font-semibold text-[#1E6B4B] bg-[#EAF6EF] hover:bg-[#D8EFE2] border border-[#BEE2CE] rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Dumbbell className="w-4 h-4" />
            <span>
              {isImporting === 'cal' ? 'กำลังนำเข้า...' : 'นำเข้าประเภทกีฬา'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
