import React, { useState } from 'react';
import {
  Activity,
  ClipboardCheck,
  Dumbbell,
  KeyRound,
  Leaf,
  Scale,
} from 'lucide-react';
import Swal from 'sweetalert2';
import {
  isPermissionError,
  PatientRecord,
  supabase,
  WeightPatientInfo,
} from '../lib/supabase';

interface HnLoginScreenProps {
  onLoginSuccess: (
    patient: PatientRecord,
    targetMenu: 'calorie' | 'weight'
  ) => void;
  onWeightLoginSuccess: (weightPatient: WeightPatientInfo) => void;
  onFitnessLoginSuccess: (patient: PatientRecord) => void;
  onOpenSqlModal: () => void;
}

export const HnLoginScreen: React.FC<HnLoginScreenProps> = ({
  onLoginSuccess,
  onWeightLoginSuccess,
  onFitnessLoginSuccess,
  onOpenSqlModal,
}) => {
  const [hnInput, setHnInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedHn = hnInput.trim();

    if (!trimmedHn) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณาป้อนรหัส HN',
        text: 'โปรดระบุรหัส HN ในช่องกรอกข้อมูลก่อนเข้าสู่ระบบ',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
      return;
    }

    setIsSubmitting(true);
    Swal.fire({
      title: 'กำลังตรวจสอบข้อมูลในระบบ...',
      text: `กำลังค้นหารหัส HN: ${trimmedHn}`,
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      const { data, error } = await supabase
        .from('tblpat')
        .select('hn, fname')
        .eq('hn', trimmedHn)
        .maybeSingle();

      if (error) {
        if (isPermissionError(error)) {
          const result = await Swal.fire({
            icon: 'error',
            title: 'ยังไม่ได้เปิดสิทธิ์เข้าถึงตาราง Supabase',
            text: 'กรุณารันคำสั่ง SQL เปิดสิทธิ์และ RLS Policy ใน Supabase SQL Editor',
            showCancelButton: true,
            confirmButtonText: 'ดูคำสั่ง SQL ตั้งค่าสิทธิ์',
            cancelButtonText: 'ปิด',
            confirmButtonColor: '#1E6B4B',
          });
          if (result.isConfirmed) {
            onOpenSqlModal();
          }
          return;
        }

        await Swal.fire({
          icon: 'error',
          title: 'เกิดข้อผิดพลาดในการเชื่อมต่อ',
          text: error.message,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#1E6B4B',
        });
        return;
      }

      if (!data) {
        await Swal.fire({
          icon: 'error',
          title: 'ไม่พบข้อมูลในระบบ',
          text: `ไม่พบรหัส HN "${trimmedHn}" ในตาราง tblpat กรุณาตรวจสอบอีกครั้ง`,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#1E6B4B',
        });
        return;
      }

      const patient: PatientRecord = {
        hn: String(data.hn),
        fname: String(data.fname ?? ''),
      };

      await Swal.fire({
        icon: 'success',
        title: 'พบข้อมูลในระบบ',
        html: `<div class="text-base mt-1"><strong>ชื่อ-นามสกุล:</strong> ${patient.fname}<br/><span class="text-sm text-[#4C6D5C]">มีชื่ออยู่ในระบบ สามารถเข้าบันทึกผลออกกำลังกายได้</span></div>`,
        confirmButtonText: 'เข้าสู่หน้าส่งผลออกกำลังกาย',
        confirmButtonColor: '#1E6B4B',
      });

      onLoginSuccess(patient, 'calorie');
    } catch (err) {
      await Swal.fire({
        icon: 'error',
        title: 'เข้าสู่ระบบไม่สำเร็จ',
        text: err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBehaviorLogin = async () => {
    const trimmedHn = hnInput.trim();

    if (!trimmedHn) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณาป้อนรหัส HN',
        text: 'โปรดระบุรหัส HN ในช่องกรอกข้อมูลก่อนบันทึกพฤติกรรม',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
      return;
    }

    setIsSubmitting(true);
    Swal.fire({
      title: 'กำลังตรวจสอบข้อมูลในตาราง tblbmi...',
      text: `กำลังค้นหารหัส HN: ${trimmedHn}`,
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      const { data, error } = await supabase
        .from('tblbmi')
        .select('hn, fname, lname')
        .eq('hn', trimmedHn)
        .maybeSingle();

      if (error) {
        if (isPermissionError(error)) {
          const result = await Swal.fire({
            icon: 'error',
            title: 'ยังไม่ได้เปิดสิทธิ์เข้าถึงตาราง Supabase',
            text: 'กรุณารันคำสั่ง SQL เปิดสิทธิ์และ RLS Policy สำหรับตาราง tblbmi ใน Supabase SQL Editor',
            showCancelButton: true,
            confirmButtonText: 'ดูคำสั่ง SQL ตั้งค่าสิทธิ์',
            cancelButtonText: 'ปิด',
            confirmButtonColor: '#BE185D',
          });
          if (result.isConfirmed) {
            onOpenSqlModal();
          }
          return;
        }

        await Swal.fire({
          icon: 'error',
          title: 'เกิดข้อผิดพลาดในการเชื่อมต่อ',
          text: error.message,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#BE185D',
        });
        return;
      }

      if (!data) {
        await Swal.fire({
          icon: 'error',
          title: 'ไม่พบข้อมูลในระบบ',
          text: `ไม่พบรหัส HN "${trimmedHn}" ในตาราง tblbmi กรุณาตรวจสอบอีกครั้ง`,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#BE185D',
        });
        return;
      }

      const fullName = [data.fname, data.lname].filter(Boolean).join(' ');
      const patient: PatientRecord = {
        hn: String(data.hn),
        fname: fullName,
      };

      await Swal.fire({
        icon: 'success',
        title: 'พบข้อมูลในระบบ',
        html: `<div class="text-base mt-1"><strong>ชื่อ-นามสกุล:</strong> ${fullName}<br/><span class="text-sm text-[#7D4B63]">มีชื่ออยู่ในระบบ สามารถเข้าบันทึกพฤติกรรมได้</span></div>`,
        confirmButtonText: 'เข้าสู่หน้าพฤติกรรม',
        confirmButtonColor: '#BE185D',
      });

      onLoginSuccess(patient, 'weight');
    } catch (err) {
      await Swal.fire({
        icon: 'error',
        title: 'เข้าสู่ระบบไม่สำเร็จ',
        text: err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWeightSubmitLogin = async () => {
    const trimmedHn = hnInput.trim();

    if (!trimmedHn) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณาป้อนรหัส HN',
        text: 'โปรดระบุรหัส HN ในช่องกรอกข้อมูลก่อนส่งผลน้ำหนัก',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
      return;
    }

    setIsSubmitting(true);
    Swal.fire({
      title: 'กำลังตรวจสอบข้อมูลในตาราง tblbmi...',
      text: `กำลังค้นหารหัส HN: ${trimmedHn}`,
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      const { data, error } = await supabase
        .from('tblbmi')
        .select('hn, fname, lname, hight')
        .eq('hn', trimmedHn)
        .maybeSingle();

      if (error) {
        if (isPermissionError(error)) {
          const result = await Swal.fire({
            icon: 'error',
            title: 'ยังไม่ได้เปิดสิทธิ์เข้าถึงตาราง Supabase',
            text: 'กรุณารันคำสั่ง SQL เปิดสิทธิ์และ RLS Policy สำหรับตาราง tblbmi และ tblweight',
            showCancelButton: true,
            confirmButtonText: 'ดูคำสั่ง SQL ตั้งค่าสิทธิ์',
            cancelButtonText: 'ปิด',
            confirmButtonColor: '#BE185D',
          });
          if (result.isConfirmed) {
            onOpenSqlModal();
          }
          return;
        }

        await Swal.fire({
          icon: 'error',
          title: 'เกิดข้อผิดพลาดในการเชื่อมต่อ',
          text: error.message,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#BE185D',
        });
        return;
      }

      if (!data) {
        await Swal.fire({
          icon: 'error',
          title: 'ไม่พบข้อมูลในระบบ',
          text: `ไม่พบรหัส HN "${trimmedHn}" ในตาราง tblbmi กรุณาตรวจสอบอีกครั้ง`,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#BE185D',
        });
        return;
      }

      const weightPatient: WeightPatientInfo = {
        hn: String(data.hn),
        fname: String(data.fname ?? ''),
        lname: String(data.lname ?? ''),
        hight:
          data.hight !== null && data.hight !== undefined
            ? Number(data.hight)
            : null,
      };

      await Swal.fire({
        icon: 'success',
        title: 'พบข้อมูลในระบบ',
        html: `<div class="text-base mt-1"><strong>ชื่อ-นามสกุล:</strong> ${weightPatient.fname} ${weightPatient.lname}<br/><span class="text-sm text-[#7D4B63]">สามารถเข้าบันทึกส่งผลน้ำหนักได้</span></div>`,
        confirmButtonText: 'เข้าสู่หน้าส่งผลน้ำหนัก',
        confirmButtonColor: '#BE185D',
      });

      onWeightLoginSuccess(weightPatient);
    } catch (err) {
      await Swal.fire({
        icon: 'error',
        title: 'เข้าสู่ระบบไม่สำเร็จ',
        text: err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFitnessLogin = async () => {
    const trimmedHn = hnInput.trim();

    if (!trimmedHn) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณาป้อนรหัส HN',
        text: 'โปรดระบุรหัส HN ในช่องกรอกข้อมูลก่อนเข้าใช้งานฟิตเนส',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#0F766E',
      });
      return;
    }

    setIsSubmitting(true);
    Swal.fire({
      title: 'กำลังตรวจสอบข้อมูลในตาราง tblpat...',
      text: `กำลังค้นหารหัส HN: ${trimmedHn}`,
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      const { data, error } = await supabase
        .from('tblpat')
        .select('hn, fname')
        .eq('hn', trimmedHn)
        .maybeSingle();

      if (error) {
        if (isPermissionError(error)) {
          const result = await Swal.fire({
            icon: 'error',
            title: 'ยังไม่ได้เปิดสิทธิ์เข้าถึงตาราง Supabase',
            text: 'กรุณารันคำสั่ง SQL เปิดสิทธิ์และ RLS Policy สำหรับตาราง tblpat และ tblfit ใน Supabase SQL Editor',
            showCancelButton: true,
            confirmButtonText: 'ดูคำสั่ง SQL ตั้งค่าสิทธิ์',
            cancelButtonText: 'ปิด',
            confirmButtonColor: '#0F766E',
          });
          if (result.isConfirmed) {
            onOpenSqlModal();
          }
          return;
        }

        await Swal.fire({
          icon: 'error',
          title: 'เกิดข้อผิดพลาดในการเชื่อมต่อ',
          text: error.message,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#0F766E',
        });
        return;
      }

      if (!data) {
        await Swal.fire({
          icon: 'error',
          title: 'ไม่พบข้อมูลในระบบ',
          text: `ไม่พบรหัส HN "${trimmedHn}" ในตาราง tblpat กรุณาตรวจสอบอีกครั้ง`,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#0F766E',
        });
        return;
      }

      const patient: PatientRecord = {
        hn: String(data.hn),
        fname: String(data.fname ?? ''),
      };

      await Swal.fire({
        icon: 'success',
        title: 'พบข้อมูลในระบบ',
        html: `<div class="text-base mt-1"><strong>ชื่อ-นามสกุล:</strong> ${patient.fname}<br/><span class="text-sm text-[#4C6D5C]">สามารถเข้าบันทึกการใช้ฟิตเนสได้</span></div>`,
        confirmButtonText: 'เข้าสู่หน้าการใช้ฟิตเนส',
        confirmButtonColor: '#0F766E',
      });

      onFitnessLoginSuccess(patient);
    } catch (err) {
      await Swal.fire({
        icon: 'error',
        title: 'เข้าสู่ระบบไม่สำเร็จ',
        text: err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#0F766E',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3FAF6] flex flex-col">
      <header className="w-full border-b border-[#D5EBDF] bg-white/85 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-9 h-9 rounded-xl bg-[#DFF3E7] text-[#1E6B4B] flex items-center justify-center shrink-0">
              <Leaf className="w-5 h-5" />
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenSqlModal}
            className="text-sm font-medium text-[#2E7D5B] hover:text-[#133827] hover:underline whitespace-nowrap shrink-0"
          >
            ตั้งค่าสิทธิ์ SQL
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#CBE4D6] rounded-3xl overflow-hidden shadow-sm">
          <div className="lg:col-span-5 bg-[#E7F6ED] p-8 lg:p-10 flex flex-col justify-center border-b lg:border-b-0 lg:border-r border-[#D5EBDF]">
            <div className="space-y-4">
              <span className="w-12 h-12 rounded-2xl bg-white/80 border border-[#CBE4D6] text-[#1E6B4B] flex items-center justify-center">
                <Leaf className="w-6 h-6" />
              </span>
              <div className="space-y-2">
                <h1
                  className="text-xl lg:text-2xl font-bold text-[#133827] leading-snug"
                  style={{ textWrap: 'balance' }}
                >
                  ระบบบันทึกสุขภาพและพลังงาน
                </h1>
                <p className="text-base lg:text-lg font-semibold text-[#1E6B4B]">
                  โรงพยาบาลพัทลุง ปี2570
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-center">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-[#133827]">
                  เข้าสู่ระบบด้วยรหัส HN
                </h2>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="hn-input"
                  className="block text-sm font-medium text-[#1F4A36]"
                >
                  รหัสผ่านเข้าใช้งาน (HN)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#4E7A63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="hn-input"
                    type="text"
                    value={hnInput}
                    onChange={(e) => setHnInput(e.target.value)}
                    placeholder="กรอกรหัส HN เช่น 00001"
                    autoFocus
                    disabled={isSubmitting}
                    className="w-full min-h-[46px] pl-10 pr-4 py-2.5 bg-[#FAFDFB] border border-[#B8DEC9] rounded-xl text-base text-[#133827] placeholder:text-[#89A998] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E7D5B]/30 focus-visible:border-[#2E7D5B] transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="fname-preview"
                  className="block text-sm font-medium text-[#1F4A36]"
                >
                  ชื่อ-นามสกุล
                </label>
                <input
                  id="fname-preview"
                  type="text"
                  readOnly
                  value=""
                  placeholder="จะแสดงชื่อ-นามสกุลอัตโนมัติเมื่อตรวจสอบรหัส HN สำเร็จ"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F2F8F4] border border-[#D8ECE1] rounded-xl text-sm text-[#4C6D5C] placeholder:text-[#89A998] cursor-default focus-visible:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[46px] px-5 py-2.5 bg-[#1E6B4B] text-white font-semibold text-base rounded-xl hover:bg-[#17553B] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Activity className="w-4 h-4" />
                  <span>
                    {isSubmitting ? 'กำลังตรวจสอบ...' : 'ส่งผล 50000Kcal'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleFitnessLogin()}
                  className="w-full min-h-[46px] px-5 py-2.5 bg-[#0F766E] text-white font-semibold text-base rounded-xl hover:bg-[#115E59] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Dumbbell className="w-4 h-4" />
                  <span>การใช้ฟิตเนส</span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleBehaviorLogin()}
                  className="w-full min-h-[46px] px-5 py-2.5 bg-[#BE185D] text-white font-semibold text-base rounded-xl hover:bg-[#9D174D] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>บันทึกพฤติกรรม</span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleWeightSubmitLogin}
                  className="w-full min-h-[46px] px-3 py-2.5 bg-[#9D174D] text-white font-semibold text-sm sm:text-[15px] rounded-xl hover:bg-[#831843] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Scale className="w-4 h-4 shrink-0" />
                  <span>แจ้งผลน้ำหนักรายสัปดาห์</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};
