/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useState } from 'react';
import { Dumbbell, HeartPulse, Leaf, LogOut, Scale } from 'lucide-react';
import Swal from 'sweetalert2';
import { CalorieDashboard } from './components/CalorieDashboard';
import { FitnessPage } from './components/FitnessPage';
import { HnLoginScreen } from './components/HnLoginScreen';
import { SupabaseSqlModal } from './components/SupabaseSqlModal';
import { WeightSubmitPage } from './components/WeightSubmitPage';
import { WeightTrackingPage } from './components/WeightTrackingPage';
import { PatientRecord, WeightPatientInfo } from './lib/supabase';

type ActiveMenu = 'calorie' | 'weight';

export default function App() {
  const [patient, setPatient] = useState<PatientRecord | null>(null);
  const [weightPatient, setWeightPatient] = useState<WeightPatientInfo | null>(
    null
  );
  const [fitnessPatient, setFitnessPatient] = useState<PatientRecord | null>(
    null
  );
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>('calorie');
  const [isSqlModalOpen, setIsSqlModalOpen] = useState(false);

  const isPinkTheme = activeMenu === 'weight';

  const handleOpenSqlModal = useCallback(async () => {
    const result = await Swal.fire({
      title: 'กรุณาใส่รหัสผ่าน',
      text: 'ป้อนรหัสผ่านเพื่อเข้าถึงหน้าตั้งค่าสิทธิ์ SQL',
      input: 'password',
      inputPlaceholder: 'กรอกรหัสผ่าน',
      inputAttributes: {
        autocapitalize: 'off',
        autocorrect: 'off',
        autocomplete: 'off',
      },
      showCancelButton: true,
      confirmButtonText: 'ยืนยัน',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#1E6B4B',
      cancelButtonColor: '#64748B',
      inputValidator: (value) => {
        if (!value) {
          return 'กรุณากรอกรหัสผ่าน';
        }
        if (value !== 'health') {
          return 'รหัสผ่านไม่ถูกต้อง';
        }
        return null;
      },
    });

    if (result.isConfirmed && result.value === 'health') {
      setIsSqlModalOpen(true);
    }
  }, []);

  return (
    <>
      {fitnessPatient ? (
        <div className="min-h-screen flex flex-col bg-[#F3FAF6]">
          <header className="w-full bg-white border-b border-[#D5EBDF]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-8">
              <div className="flex items-center gap-3 shrink-0">
                <span className="w-9 h-9 rounded-xl bg-[#DFF3E7] text-[#1E6B4B] flex items-center justify-center shrink-0">
                  <Dumbbell className="w-5 h-5" />
                </span>
                <span className="text-base font-bold text-[#133827] whitespace-nowrap">
                  การใช้ฟิตเนส
                </span>
              </div>

              <div className="hidden md:flex items-center gap-3 text-sm text-[#3E5E4E] truncate">
                <span>
                  HN:{' '}
                  <strong className="font-semibold text-[#133827] tabular-nums">
                    {fitnessPatient.hn}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">
                  ชื่อ - นามสกุล:{' '}
                  <strong className="font-semibold text-[#133827]">
                    {fitnessPatient.fname}
                  </strong>
                </span>
              </div>

              <button
                type="button"
                onClick={() => setFitnessPatient(null)}
                className="px-4 py-2 text-sm font-medium text-[#1E6B4B] bg-[#EAF6EF] hover:bg-[#D8EFE2] rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4" />
                <span>เปลี่ยนรหัส HN</span>
              </button>
            </div>
          </header>

          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
            <div className="md:hidden bg-white border border-[#CBE4D6] rounded-2xl px-4 py-3 text-sm text-[#3E5E4E] flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                HN:{' '}
                <strong className="text-[#133827] tabular-nums">
                  {fitnessPatient.hn}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ชื่อ - นามสกุล:{' '}
                <strong className="text-[#133827]">
                  {fitnessPatient.fname}
                </strong>
              </span>
            </div>

            <FitnessPage
              patient={fitnessPatient}
              onOpenSqlModal={handleOpenSqlModal}
            />
          </main>
        </div>
      ) : weightPatient ? (
        <div className="min-h-screen flex flex-col bg-[#FFF6F9]">
          <header className="w-full bg-white border-b border-[#F4D2E0]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-8">
              <div className="flex items-center gap-3 shrink-0">
                <span className="w-9 h-9 rounded-xl bg-[#FCE8F1] text-[#BE185D] flex items-center justify-center shrink-0">
                  <Scale className="w-5 h-5" />
                </span>
                <span className="text-base font-bold text-[#3D1528] whitespace-nowrap">
                  ส่งผลน้ำหนัก
                </span>
              </div>

              <div className="hidden md:flex items-center gap-3 text-sm text-[#6E4357] truncate">
                <span>
                  HN:{' '}
                  <strong className="font-semibold text-[#3D1528] tabular-nums">
                    {weightPatient.hn}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">
                  ชื่อ-นามสกุล:{' '}
                  <strong className="font-semibold text-[#3D1528]">
                    {weightPatient.fname} {weightPatient.lname}
                  </strong>
                </span>
              </div>

              <button
                type="button"
                onClick={() => setWeightPatient(null)}
                className="px-4 py-2 text-sm font-medium text-[#BE185D] bg-[#FCE8F1] hover:bg-[#F9D5E5] rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4" />
                <span>เปลี่ยนรหัส HN</span>
              </button>
            </div>
          </header>

          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
            <div className="md:hidden bg-white border border-[#F2CADB] rounded-2xl px-4 py-3 text-sm text-[#6E4357] flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                HN:{' '}
                <strong className="text-[#3D1528] tabular-nums">
                  {weightPatient.hn}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ชื่อ-นามสกุล:{' '}
                <strong className="text-[#3D1528]">
                  {weightPatient.fname} {weightPatient.lname}
                </strong>
              </span>
            </div>

            <WeightSubmitPage
              patient={weightPatient}
              onOpenSqlModal={handleOpenSqlModal}
            />
          </main>
        </div>
      ) : patient ? (
        <div
          className={`min-h-screen flex flex-col transition-colors ${
            isPinkTheme ? 'bg-[#FFF6F9]' : 'bg-[#F3FAF6]'
          }`}
        >
          <header
            className={`w-full bg-white border-b transition-colors ${
              isPinkTheme ? 'border-[#F4D2E0]' : 'border-[#D5EBDF]'
            }`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-8">
              <div className="flex items-center gap-6 shrink-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isPinkTheme
                      ? 'bg-[#FCE8F1] text-[#BE185D]'
                      : 'bg-[#DFF3E7] text-[#1E6B4B]'
                  }`}
                >
                  {isPinkTheme ? (
                    <HeartPulse className="w-5 h-5" />
                  ) : (
                    <Leaf className="w-5 h-5" />
                  )}
                </span>

                <nav
                  aria-label="เมนูหลัก"
                  className="hidden sm:flex items-center gap-6 text-sm font-medium"
                >
                  <button
                    type="button"
                    onClick={() => setActiveMenu('calorie')}
                    className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      activeMenu === 'calorie'
                        ? 'border-[#1E6B4B] text-[#133827] font-semibold'
                        : 'border-transparent text-[#547564] hover:text-[#133827]'
                    }`}
                  >
                    บันทึกแคลอรี
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMenu('weight')}
                    className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      activeMenu === 'weight'
                        ? 'border-[#BE185D] text-[#3D1528] font-semibold'
                        : isPinkTheme
                          ? 'border-transparent text-[#7D4B63] hover:text-[#3D1528]'
                          : 'border-transparent text-[#547564] hover:text-[#BE185D]'
                    }`}
                  >
                    พฤติกรรม
                  </button>
                </nav>
              </div>

              <div
                className={`hidden md:flex items-center gap-3 text-sm truncate ${
                  isPinkTheme ? 'text-[#6E4357]' : 'text-[#3E5E4E]'
                }`}
              >
                <span>
                  HN:{' '}
                  <strong
                    className={`font-semibold tabular-nums ${
                      isPinkTheme ? 'text-[#3D1528]' : 'text-[#133827]'
                    }`}
                  >
                    {patient.hn}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">
                  ชื่อ-นามสกุล:{' '}
                  <strong
                    className={`font-semibold ${
                      isPinkTheme ? 'text-[#3D1528]' : 'text-[#133827]'
                    }`}
                  >
                    {patient.fname}
                  </strong>
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPatient(null);
                  setActiveMenu('calorie');
                }}
                className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                  isPinkTheme
                    ? 'text-[#BE185D] bg-[#FCE8F1] hover:bg-[#F9D5E5]'
                    : 'text-[#1E6B4B] bg-[#EAF6EF] hover:bg-[#D8EFE2]'
                }`}
              >
                <LogOut className="w-4 h-4" />
                <span>เปลี่ยนรหัส HN</span>
              </button>
            </div>
          </header>

          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
            <div className="sm:hidden flex items-center gap-2 p-1 bg-white border rounded-xl border-[#E4E7EB]">
              <button
                type="button"
                onClick={() => setActiveMenu('calorie')}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  activeMenu === 'calorie'
                    ? 'bg-[#1E6B4B] text-white'
                    : 'text-[#4C6D5C]'
                }`}
              >
                บันทึกแคลอรี
              </button>
              <button
                type="button"
                onClick={() => setActiveMenu('weight')}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  activeMenu === 'weight'
                    ? 'bg-[#BE185D] text-white'
                    : 'text-[#7D4B63]'
                }`}
              >
                พฤติกรรม
              </button>
            </div>

            <div
              className={`md:hidden bg-white border rounded-2xl px-4 py-3 text-sm flex flex-wrap items-center gap-x-3 gap-y-1 ${
                isPinkTheme
                  ? 'border-[#F2CADB] text-[#6E4357]'
                  : 'border-[#CBE4D6] text-[#3E5E4E]'
              }`}
            >
              <span>
                HN:{' '}
                <strong
                  className={`tabular-nums ${
                    isPinkTheme ? 'text-[#3D1528]' : 'text-[#133827]'
                  }`}
                >
                  {patient.hn}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ชื่อ-นามสกุล:{' '}
                <strong
                  className={isPinkTheme ? 'text-[#3D1528]' : 'text-[#133827]'}
                >
                  {patient.fname}
                </strong>
              </span>
            </div>

            {activeMenu === 'calorie' ? (
              <CalorieDashboard
                patient={patient}
                onOpenSqlModal={handleOpenSqlModal}
              />
            ) : (
              <WeightTrackingPage
                patient={patient}
                onOpenSqlModal={handleOpenSqlModal}
              />
            )}
          </main>
        </div>
      ) : (
        <HnLoginScreen
          onLoginSuccess={(loggedInPatient, targetMenu) => {
            setPatient(loggedInPatient);
            setActiveMenu(targetMenu);
          }}
          onWeightLoginSuccess={(loggedInWeightPatient) =>
            setWeightPatient(loggedInWeightPatient)
          }
          onFitnessLoginSuccess={(loggedInFitnessPatient) =>
            setFitnessPatient(loggedInFitnessPatient)
          }
          onOpenSqlModal={handleOpenSqlModal}
        />
      )}

      <SupabaseSqlModal
        isOpen={isSqlModalOpen}
        onClose={() => setIsSqlModalOpen(false)}
      />
    </>
  );
}
