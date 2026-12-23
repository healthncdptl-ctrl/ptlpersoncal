import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  Dumbbell,
  MapPin,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import Swal from 'sweetalert2';
import {
  FitnessRecord,
  isPermissionError,
  PatientRecord,
  supabase,
} from '../lib/supabase';
import {
  dateToISO,
  formatISOToDisplay,
  generateIdfit,
  getCurrentTimeHHmm,
} from '../utils/dateUtils';

const TARGET_LAT = 7.605131;
const TARGET_LNG = 100.068851;
const MAX_DISTANCE_METERS = 40;

interface LocationCheckResult {
  lat: number;
  lng: number;
  accuracy: number;
  distanceMeters: number;
}

function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const earthRadiusMeters = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusMeters * c;
}

function mapGeolocationError(err: GeolocationPositionError): Error {
  if (err.code === err.PERMISSION_DENIED) {
    return new Error(
      'ไม่ได้รับอนุญาตให้เข้าถึงตำแหน่ง GPS กรุณากดอนุญาต (Allow) สิทธิ์ Location ในเบราว์เซอร์แล้วลองใหม่อีกครั้ง'
    );
  }
  if (err.code === err.POSITION_UNAVAILABLE) {
    return new Error(
      'ไม่สามารถตรวจจับสัญญาณตำแหน่ง GPS ได้ กรุณาเปิด GPS/Location บนอุปกรณ์'
    );
  }
  if (err.code === err.TIMEOUT) {
    return new Error('หมดเวลาในการค้นหาตำแหน่ง GPS กรุณาลองตรวจสอบอีกครั้ง');
  }
  return new Error('เกิดข้อผิดพลาดในการตรวจสอบพิกัด GPS');
}

function getCurrentPositionAsync(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('เบราว์เซอร์หรืออุปกรณ์นี้ไม่รองรับการระบุตำแหน่ง GPS'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => resolve(position),
      (err) => {
        if (
          err.code === err.POSITION_UNAVAILABLE ||
          err.code === err.TIMEOUT
        ) {
          navigator.geolocation.getCurrentPosition(
            (fallbackPos) => resolve(fallbackPos),
            (fallbackErr) => reject(mapGeolocationError(fallbackErr)),
            {
              enableHighAccuracy: false,
              timeout: 10000,
              maximumAge: 30000,
            }
          );
          return;
        }
        reject(mapGeolocationError(err));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  });
}

interface FitnessPageProps {
  patient: PatientRecord;
  onOpenSqlModal: () => void;
}

export const FitnessPage: React.FC<FitnessPageProps> = ({
  patient,
  onOpenSqlModal,
}) => {
  const [records, setRecords] = useState<FitnessRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [now, setNow] = useState<Date>(() => new Date());
  const [locationInfo, setLocationInfo] = useState<LocationCheckResult | null>(
    null
  );
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isCheckingLocation, setIsCheckingLocation] = useState(false);
  const [permissionState, setPermissionState] = useState<
    PermissionState | 'unknown'
  >('unknown');

  // Keep notedate & notetime automatically updated
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const currentDateISO = dateToISO(now);
  const currentTimeHHmm = getCurrentTimeHHmm(now);
  const currentIdfit = generateIdfit(patient.hn, now);

  const handlePermissionAlert = useCallback(async () => {
    const result = await Swal.fire({
      icon: 'error',
      title: 'ยังไม่ได้เปิดสิทธิ์เข้าถึงตาราง tblfit',
      text: 'กรุณารันคำสั่ง SQL เปิดสิทธิ์และ RLS Policy สำหรับตาราง tblfit ใน Supabase SQL Editor',
      showCancelButton: true,
      confirmButtonText: 'ดูคำสั่ง SQL',
      cancelButtonText: 'ปิด',
      confirmButtonColor: '#1E6B4B',
    });
    if (result.isConfirmed) {
      onOpenSqlModal();
    }
  }, [onOpenSqlModal]);

  const fetchRecords = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('tblfit')
        .select('idfit, hn, fname, notedate, notetime')
        .eq('hn', patient.hn)
        .order('notedate', { ascending: false })
        .order('notetime', { ascending: false });

      if (error) {
        if (isPermissionError(error)) {
          await handlePermissionAlert();
        }
        return;
      }

      const list: FitnessRecord[] = (data ?? []).map((row) => ({
        idfit: String(row.idfit ?? ''),
        hn: String(row.hn ?? ''),
        fname: String(row.fname ?? ''),
        notedate: String(row.notedate ?? '').slice(0, 10),
        notetime: String(row.notetime ?? ''),
      }));
      setRecords(list);
    } finally {
      setIsLoading(false);
    }
  }, [patient.hn, handlePermissionAlert]);

  const checkCurrentLocation =
    useCallback(async (): Promise<LocationCheckResult | null> => {
      setIsCheckingLocation(true);
      setLocationError(null);
      try {
        const position = await getCurrentPositionAsync();
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const accuracy = position.coords.accuracy;
        const distanceMeters = calculateDistanceMeters(
          lat,
          lng,
          TARGET_LAT,
          TARGET_LNG
        );
        const result: LocationCheckResult = {
          lat,
          lng,
          accuracy,
          distanceMeters,
        };
        setLocationInfo(result);
        setPermissionState('granted');
        return result;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'ไม่สามารถตรวจสอบตำแหน่ง GPS ได้';
        setLocationError(msg);
        if (msg.includes('ไม่ได้รับอนุญาต')) {
          setPermissionState('denied');
        }
        return null;
      } finally {
        setIsCheckingLocation(false);
      }
    }, []);

  useEffect(() => {
    void fetchRecords();
    void checkCurrentLocation();

    let permStatus: PermissionStatus | null = null;
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          permStatus = status;
          setPermissionState(status.state);
          status.onchange = () => {
            setPermissionState(status.state);
            if (status.state === 'granted') {
              void checkCurrentLocation();
            }
          };
        })
        .catch(() => {
          // Permissions API may be unavailable in some browsers
        });
    }

    return () => {
      if (permStatus) {
        permStatus.onchange = null;
      }
    };
  }, [fetchRecords, checkCurrentLocation]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    setIsSaving(true);
    Swal.fire({
      title: 'กำลังตรวจสอบพิกัดและบันทึกข้อมูล...',
      text: 'กรุณารอสักครู่ ระบบกำลังคำนวณระยะห่างจากจุดใช้งานฟิตเนส',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      // 1. Always calculate GPS distance before allowing save
      let measured: LocationCheckResult;
      try {
        const position = await getCurrentPositionAsync();
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const accuracy = position.coords.accuracy;
        const distanceMeters = calculateDistanceMeters(
          lat,
          lng,
          TARGET_LAT,
          TARGET_LNG
        );
        measured = { lat, lng, accuracy, distanceMeters };
        setLocationInfo(measured);
        setLocationError(null);
      } catch (gpsErr) {
        const msg =
          gpsErr instanceof Error
            ? gpsErr.message
            : 'ไม่สามารถตรวจสอบตำแหน่ง GPS ได้';
        setLocationError(msg);
        await Swal.fire({
          icon: 'error',
          title: 'บันทึกข้อมูลไม่สำเร็จ',
          text: msg,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#1E6B4B',
        });
        return;
      }

      if (measured.distanceMeters > MAX_DISTANCE_METERS) {
        await Swal.fire({
          icon: 'warning',
          title: 'บันทึกข้อมูลไม่สำเร็จ (อยู่นอกระยะที่กำหนด)',
          html: `<div class="text-sm mt-1 space-y-1">
            <div>พิกัดปัจจุบันของคุณอยู่ห่างจากจุดที่กำหนด <strong>${measured.distanceMeters.toFixed(1)} เมตร</strong></div>
            <div>อนุญาตให้บันทึกได้เมื่ออยู่ห่างไม่เกิน <strong>${MAX_DISTANCE_METERS} เมตร</strong> จากพิกัด ${TARGET_LAT.toFixed(6)}, ${TARGET_LNG.toFixed(6)}</div>
          </div>`,
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#1E6B4B',
        });
        return;
      }

      // 2. Capture exact date/time at save moment
      const saveNow = new Date();
      const saveDateISO = dateToISO(saveNow);
      const saveTimeHHmm = getCurrentTimeHHmm(saveNow);
      const saveIdfit = generateIdfit(patient.hn, saveNow);

      const payload: FitnessRecord = {
        idfit: saveIdfit,
        hn: patient.hn,
        fname: patient.fname,
        notedate: saveDateISO,
        notetime: saveTimeHHmm,
      };

      const { error } = await supabase.from('tblfit').insert(payload);

      if (error) {
        if (isPermissionError(error)) {
          await handlePermissionAlert();
          return;
        }
        if (error.code === '23505') {
          await Swal.fire({
            icon: 'warning',
            title: 'บันทึกข้อมูลไม่สำเร็จ',
            text: `รหัส ${saveIdfit} ถูกบันทึกในระบบแล้ว`,
            confirmButtonText: 'ตกลง',
            confirmButtonColor: '#1E6B4B',
          });
          await fetchRecords();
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
        html: `<div class="text-sm mt-1 space-y-1">
          <div>รหัสบันทึก: <strong>${saveIdfit}</strong></div>
          <div>วันที่ <strong>${formatISOToDisplay(saveDateISO)}</strong> เวลา <strong>${saveTimeHHmm}</strong> น.</div>
          <div class="text-[#4C6D5C]">ระยะห่างจากจุดพิกัด ${measured.distanceMeters.toFixed(1)} เมตร</div>
        </div>`,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });

      await fetchRecords();
    } catch (err) {
      await Swal.fire({
        icon: 'error',
        title: 'บันทึกข้อมูลไม่สำเร็จ',
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#1E6B4B',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (row: FitnessRecord) => {
    const confirm = await Swal.fire({
      icon: 'warning',
      title: 'ยืนยันการลบข้อมูล?',
      html: `<div class="text-sm">ต้องการลบรายการ <strong>${row.idfit}</strong> วันที่ ${formatISOToDisplay(row.notedate)} เวลา ${row.notetime.slice(0, 5)} น. หรือไม่?</div>`,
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
      .from('tblfit')
      .delete()
      .eq('idfit', row.idfit)
      .eq('hn', patient.hn)
      .eq('notedate', row.notedate)
      .eq('notetime', row.notetime);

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

    await Swal.fire({
      icon: 'success',
      title: 'ลบข้อมูลสำเร็จ',
      text: 'ลบรายการการใช้ฟิตเนสออกจากระบบเรียบร้อยแล้ว',
      confirmButtonText: 'ตกลง',
      confirmButtonColor: '#1E6B4B',
    });

    await fetchRecords();
  };

  const isWithinRange =
    locationInfo !== null && locationInfo.distanceMeters <= MAX_DISTANCE_METERS;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white border border-[#CBE4D6] rounded-2xl p-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-[#E7F3EC]">
            <Dumbbell className="w-5 h-5 text-[#1E6B4B] shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[#133827]">
                บันทึกการใช้ฟิตเนส
              </h1>
              <p className="text-xs text-[#547564] mt-0.5 tabular-nums">
                รหัสอ้างอิง {currentIdfit}
              </p>
            </div>
          </div>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="fit-idfit"
                  className="block text-sm font-medium text-[#1F4A36]"
                >
                  รหัสบันทึก (idfit)
                </label>
                <input
                  id="fit-idfit"
                  type="text"
                  readOnly
                  value={currentIdfit}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-[#F2F8F4] border border-[#D8ECE1] rounded-xl text-sm font-mono font-medium text-[#133827] tabular-nums cursor-not-allowed focus-visible:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="fit-hn"
                  className="block text-sm font-medium text-[#1F4A36]"
                >
                  HN
                </label>
                <input
                  id="fit-hn"
                  type="text"
                  readOnly
                  value={patient.hn}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-[#F2F8F4] border border-[#D8ECE1] rounded-xl text-sm font-medium text-[#133827] tabular-nums cursor-not-allowed focus-visible:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="fit-fname"
                className="block text-sm font-medium text-[#1F4A36]"
              >
                ชื่อ - นามสกุล
              </label>
              <input
                id="fit-fname"
                type="text"
                readOnly
                value={patient.fname}
                className="w-full min-h-[42px] px-3.5 py-2 bg-[#F2F8F4] border border-[#D8ECE1] rounded-xl text-sm font-medium text-[#133827] cursor-not-allowed focus-visible:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="fit-notedate"
                  className="block text-sm font-medium text-[#1F4A36]"
                >
                  วันที่บันทึก
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#5A816D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="fit-notedate"
                    type="text"
                    readOnly
                    value={formatISOToDisplay(currentDateISO)}
                    className="w-full min-h-[42px] pl-10 pr-3.5 py-2 bg-[#F2F8F4] border border-[#D8ECE1] rounded-xl text-sm font-medium text-[#133827] tabular-nums cursor-not-allowed focus-visible:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="fit-notetime"
                  className="block text-sm font-medium text-[#1F4A36]"
                >
                  เวลาบันทึก
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-[#5A816D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="fit-notetime"
                    type="text"
                    readOnly
                    value={currentTimeHHmm}
                    className="w-full min-h-[42px] pl-10 pr-3.5 py-2 bg-[#F2F8F4] border border-[#D8ECE1] rounded-xl text-sm font-medium text-[#133827] tabular-nums cursor-not-allowed focus-visible:outline-none"
                  />
                </div>
              </div>
            </div>

            <div
              className={`rounded-xl border p-4 space-y-2.5 ${
                locationError
                  ? 'bg-[#FEF2F2] border-[#FECACA]'
                  : locationInfo === null
                    ? 'bg-[#F8FCFA] border-[#D8ECE1]'
                    : isWithinRange
                      ? 'bg-[#E7F6ED] border-[#B8DEC9]'
                      : 'bg-[#FFFBEB] border-[#FDE68A]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#133827]">
                  <MapPin className="w-4 h-4 text-[#1E6B4B] shrink-0" />
                  <span>ตรวจสอบพิกัดการใช้งาน</span>
                </div>
                <button
                  type="button"
                  disabled={isCheckingLocation || isSaving}
                  onClick={() => void checkCurrentLocation()}
                  className="px-3 py-1.5 text-xs font-medium text-[#1E6B4B] bg-white border border-[#CBE4D6] hover:bg-[#EFF8F3] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      isCheckingLocation ? 'animate-spin' : ''
                    }`}
                  />
                  <span>
                    {isCheckingLocation
                      ? 'กำลังตรวจสอบ...'
                      : permissionState === 'prompt' || locationError
                        ? 'เปิดสิทธิ์ / ตรวจสอบ GPS'
                        : 'ตรวจสอบพิกัด GPS'}
                  </span>
                </button>
              </div>

              <div className="text-xs text-[#4C6D5C] space-y-1 tabular-nums">
                <p>
                  พิกัดเป้าหมาย: {TARGET_LAT.toFixed(6)},{' '}
                  {TARGET_LNG.toFixed(6)} (รัศมีไม่เกิน {MAX_DISTANCE_METERS}{' '}
                  เมตร)
                </p>
                {locationError ? (
                  <div className="space-y-1">
                    <p className="font-medium text-[#B91C1C]">
                      {locationError}
                    </p>
                    {permissionState === 'denied' && (
                      <p className="text-[#7F1D1D]">
                        วิธีเปิดสิทธิ์: กดไอคอนรูปแม่กุญแจหรือการตั้งค่าข้างแถบ URL ด้านบนเบราว์เซอร์ &rarr; เลือก Location เป็น &ldquo;อนุญาต (Allow)&rdquo; แล้วกดปุ่มตรวจสอบอีกครั้ง
                      </p>
                    )}
                  </div>
                ) : locationInfo ? (
                  <>
                    <p>
                      พิกัดปัจจุบัน: {locationInfo.lat.toFixed(6)},{' '}
                      {locationInfo.lng.toFixed(6)}
                    </p>
                    <p
                      className={`font-semibold ${
                        isWithinRange ? 'text-[#1E6B4B]' : 'text-[#B45309]'
                      }`}
                    >
                      ระยะห่าง: {locationInfo.distanceMeters.toFixed(1)} เมตร{' '}
                      {isWithinRange
                        ? '(อยู่ในระยะที่อนุญาต)'
                        : `(เกินระยะ ${MAX_DISTANCE_METERS} เมตร ยังไม่สามารถบันทึกได้)`}
                    </p>
                  </>
                ) : (
                  <p>กำลังรอตรวจสอบพิกัด GPS จากอุปกรณ์ของคุณ...</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full min-h-[46px] px-5 py-2.5 bg-[#1E6B4B] hover:bg-[#17553B] text-white font-semibold text-base rounded-xl transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>
                {isSaving ? 'กำลังบันทึก...' : 'บันทึกการใช้ฟิตเนส'}
              </span>
            </button>
          </form>
        </section>

        <section className="lg:col-span-7 bg-white border border-[#CBE4D6] rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-[#E7F3EC]">
            <h2 className="text-lg font-bold text-[#133827]">
              ประวัติการใช้ฟิตเนส
            </h2>
            <p className="text-xs text-[#547564] mt-0.5 tabular-nums">
              HN {patient.hn} · ทั้งหมด {records.length} รายการ
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F6FBF8] border-b border-[#E4F2EA] text-xs font-semibold text-[#4C6D5C]">
                  <th className="py-3 px-4 whitespace-nowrap">วันที่</th>
                  <th className="py-3 px-4 whitespace-nowrap">เวลาบันทึก</th>
                  <th className="py-3 px-4 whitespace-nowrap">รหัส (idfit)</th>
                  <th className="py-3 px-4">ชื่อ - นามสกุล</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">
                    จัดการ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF6F1] text-sm">
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, idx) => (
                    <tr key={`skeleton-${idx}`}>
                      <td className="py-3.5 px-4">
                        <div className="h-4 w-20 bg-[#EAF5EE] rounded animate-pulse" />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 w-14 bg-[#EAF5EE] rounded animate-pulse" />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 w-24 bg-[#EAF5EE] rounded animate-pulse" />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 w-28 bg-[#EAF5EE] rounded animate-pulse" />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 w-8 mx-auto bg-[#EAF5EE] rounded animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : records.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-12 px-6 text-center text-[#547564]"
                    >
                      <p className="font-medium text-[#133827]">
                        ยังไม่มีประวัติการใช้ฟิตเนส
                      </p>
                      <p className="text-xs mt-1">
                        ตรวจสอบพิกัดให้อยู่ในรัศมีไม่เกิน {MAX_DISTANCE_METERS}{' '}
                        เมตรแล้วกดบันทึกการใช้ฟิตเนส
                      </p>
                    </td>
                  </tr>
                ) : (
                  records.map((row, idx) => (
                    <tr
                      key={`${row.idfit}-${row.notedate}-${row.notetime}-${idx}`}
                      className="hover:bg-[#F7FCF9] transition-colors"
                    >
                      <td className="py-3 px-4 text-[#3E5E4E] tabular-nums whitespace-nowrap">
                        {formatISOToDisplay(row.notedate)}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#1E6B4B] tabular-nums whitespace-nowrap">
                        {row.notetime.slice(0, 5)}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4C6D5C] font-mono tabular-nums whitespace-nowrap">
                        {row.idfit}
                      </td>
                      <td className="py-3 px-4 text-[#133827] whitespace-nowrap">
                        {row.fname}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleDelete(row)}
                          aria-label={`ลบรายการ ${row.idfit}`}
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
