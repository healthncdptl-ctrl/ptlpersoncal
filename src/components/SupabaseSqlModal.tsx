import React from 'react';
import { Copy, X } from 'lucide-react';
import Swal from 'sweetalert2';
import { SUPABASE_RLS_SQL } from '../lib/supabase';

interface SupabaseSqlModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SupabaseSqlModal: React.FC<SupabaseSqlModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_RLS_SQL);
      await Swal.fire({
        icon: 'success',
        title: 'คัดลอกคำสั่ง SQL แล้ว',
        text: 'นำไปวางและกด Run ใน Supabase SQL Editor เพื่อเปิดสิทธิ์ตารางและ RLS',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
    } catch {
      await Swal.fire({
        icon: 'error',
        title: 'ไม่สามารถคัดลอกอัตโนมัติได้',
        text: 'กรุณาคัดลอกคำสั่ง SQL จากหน้าต่างนี้ด้วยตนเอง',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F291E]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sql-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-[#CBE4D6] rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4F2EA] bg-[#F4FBF7]">
          <h2 id="sql-modal-title" className="text-lg font-semibold text-[#133827]">
            คำสั่ง SQL เปิดสิทธิ์และ RLS Policy บน Supabase
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#4A6B5A] hover:bg-[#E4F2EA] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-[#3E5E4E] leading-relaxed">
            ฐานข้อมูล Supabase ยังไม่ได้เปิดสิทธิ์ให้ role{' '}
            <code className="font-mono text-xs bg-[#EFF8F3] px-1.5 py-0.5 rounded">
              anon
            </code>{' '}
            เข้าถึงตาราง{' '}
            <code className="font-mono text-xs bg-[#EFF8F3] px-1.5 py-0.5 rounded">
              tblpat, tblMeet, tblCal, tblnoteex, tblbmi, tblweight, tblfit
            </code>{' '}
            กรุณานำคำสั่ง SQL ด้านล่างไปวางและกด Run ใน Supabase SQL Editor
          </p>

          <pre className="w-full max-h-72 overflow-auto p-4 bg-[#12291F] text-[#D9F4E5] text-xs font-mono rounded-xl leading-relaxed">
            {SUPABASE_RLS_SQL}
          </pre>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-[#3E5E4E] bg-[#EFF8F3] rounded-xl hover:bg-[#DFF2E7] transition-colors whitespace-nowrap shrink-0"
            >
              ปิดหน้าต่าง
            </button>
            <button
              type="button"
              onClick={handleCopySql}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1E6B4B] rounded-xl hover:bg-[#17553B] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Copy className="w-4 h-4" />
              คัดลอก SQL
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
