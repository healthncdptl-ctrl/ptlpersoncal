import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Save,
  Scale,
  UserCheck,
} from 'lucide-react';
import Swal from 'sweetalert2';
import {
  BmiRecord,
  isPermissionError,
  PatientRecord,
  supabase,
} from '../lib/supabase';

interface WeightTrackingPageProps {
  patient: PatientRecord;
  onOpenSqlModal: () => void;
}

const FREQUENCY_OPTIONS = [
  '6-7วัน',
  '4-5วัน',
  '3วัน',
  '1-2วัน',
  'ไม่ปฏิบัติ',
] as const;

type FrequencyOption = (typeof FREQUENCY_OPTIONS)[number];
type ScoreDirection = 'desc' | 'asc'; // desc: 5,4,3,2,1 | asc: 1,2,3,4,5

interface BehaviorQuestion {
  key: keyof Pick<
    BmiRecord,
    | 'f01'
    | 'f02'
    | 'f03'
    | 'f04'
    | 'f05'
    | 'ex01'
    | 'ex02'
    | 'sf01'
    | 'sf02'
    | 'sf03'
    | 'sf04'
    | 'sf05'
    | 'sex01'
    | 'sex02'
  >;
  label: string;
  direction: ScoreDirection;
}

const PRE_QUESTIONS: BehaviorQuestion[] = [
  {
    key: 'f01',
    label: '1.ท่านกินผักและผลไม้สด ที่หลากหลาย อย่างน้อยวันละครึ่งกิโลกรัม',
    direction: 'desc',
  },
  {
    key: 'f02',
    label:
      '2.ท่านกินอาหารที่มีไขมันสูง เช่น อาหารทอด กะทิ เนื้อติดมัน มีไขมันผสม เป็นต้น',
    direction: 'asc',
  },
  {
    key: 'f03',
    label: '3.ท่านกินอาหารหวาน หรือผลไม้ที่มีน้ำตาลสูง',
    direction: 'asc',
  },
  {
    key: 'f04',
    label: '4.ท่านกินอาหารเค็ม หรือเติมน้ำปลาเพิ่มในอาหาร',
    direction: 'asc',
  },
  {
    key: 'f05',
    label: '5.ท่านกินอาหารปรุงสุก สะอาด',
    direction: 'desc',
  },
  {
    key: 'ex01',
    label:
      '6.ท่านออกกำลังกายอย่างต่อเนื่องประมาณ 30 นาที จนรู้สึกเหนื่อยหรือมีเหงื่อออก',
    direction: 'desc',
  },
  {
    key: 'ex02',
    label:
      '7.ท่านได้เคลื่อนไหวร่างกายต่อเนื่องจากการทำกิจวัตรประจำวันประมาณ 30 นาที เช่น เดินไปทำงาน ทำงานบ้าน ทำงานโดยใช้แรง เป็นต้น',
    direction: 'desc',
  },
];

const POST_QUESTIONS: BehaviorQuestion[] = [
  {
    key: 'sf01',
    label: '1.ท่านกินผักและผลไม้สด ที่หลากหลาย อย่างน้อยวันละครึ่งกิโลกรัม',
    direction: 'desc',
  },
  {
    key: 'sf02',
    label:
      '2.ท่านกินอาหารที่มีไขมันสูง เช่น อาหารทอด กะทิ เนื้อติดมัน มีไขมันผสม เป็นต้น',
    direction: 'asc',
  },
  {
    key: 'sf03',
    label: '3.ท่านกินอาหารหวาน หรือผลไม้ที่มีน้ำตาลสูง',
    direction: 'asc',
  },
  {
    key: 'sf04',
    label: '4.ท่านกินอาหารเค็ม หรือเติมน้ำปลาเพิ่มในอาหาร',
    direction: 'asc',
  },
  {
    key: 'sf05',
    label: '5.ท่านกินอาหารปรุงสุก สะอาด',
    direction: 'desc',
  },
  {
    key: 'sex01',
    label:
      '6.ท่านออกกำลังกายอย่างต่อเนื่องประมาณ 30 นาที จนรู้สึกเหนื่อยหรือมีเหงื่อออก',
    direction: 'desc',
  },
  {
    key: 'sex02',
    label:
      '7.ท่านได้เคลื่อนไหวร่างกายต่อเนื่องจากการทำกิจวัตรประจำวันประมาณ 30 นาที เช่น เดินไปทำงาน ทำงานบ้าน ทำงานโดยใช้แรง เป็นต้น',
    direction: 'desc',
  },
];

const BMI_SELECT_COLUMNS =
  'hn,title,fname,lname,position,dept,team,sex,age,hight,beforeweight,beforebmi,f01,f02,f03,f04,f05,ex01,ex02,totalbev,perbev,sf01,sf02,sf03,sf04,sf05,sex01,sex02,totalfi,perfi';

function getOptionScore(
  value: string | null | undefined,
  direction: ScoreDirection
): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  const idx = FREQUENCY_OPTIONS.indexOf(trimmed as FrequencyOption);
  if (idx !== -1) {
    return direction === 'desc' ? 5 - idx : idx + 1;
  }
  // Support legacy numeric string values if already stored as "1".."5"
  const num = Number(trimmed);
  if (Number.isInteger(num) && num >= 1 && num <= 5) {
    return num;
  }
  return null;
}

function normalizeStoredOption(
  value: string | null | undefined,
  direction: ScoreDirection
): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (FREQUENCY_OPTIONS.includes(trimmed as FrequencyOption)) {
    return trimmed;
  }
  const num = Number(trimmed);
  if (Number.isInteger(num) && num >= 1 && num <= 5) {
    const idx = direction === 'desc' ? 5 - num : num - 1;
    return FREQUENCY_OPTIONS[idx] ?? '';
  }
  return '';
}

/**
 * แสดงผล "ข้อมูลพฤติกรรมหลังปรับเปลี่ยน" หลังเดือนพฤษภาคม 2570 (พ.ศ. 2570 = ค.ศ. 2027 -> มิถุนายน 2027 เป็นต้นไป)
 */
function isAfterMay2570(now = new Date()): boolean {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0 = Jan, 4 = May, 5 = June
  return year > 2027 || (year === 2027 && month >= 5);
}

type FormAnswers = Record<BehaviorQuestion['key'], string>;

const EMPTY_ANSWERS: FormAnswers = {
  f01: '',
  f02: '',
  f03: '',
  f04: '',
  f05: '',
  ex01: '',
  ex02: '',
  sf01: '',
  sf02: '',
  sf03: '',
  sf04: '',
  sf05: '',
  sex01: '',
  sex02: '',
};

export const WeightTrackingPage: React.FC<WeightTrackingPageProps> = ({
  patient,
  onOpenSqlModal,
}) => {
  const showPostBehavior = useMemo(() => isAfterMay2570(), []);

  const [activeRecord, setActiveRecord] = useState<BmiRecord | null>(null);
  const [answers, setAnswers] = useState<FormAnswers>(EMPTY_ANSWERS);
  const [beforeWeightInput, setBeforeWeightInput] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [missingKeys, setMissingKeys] = useState<Set<string>>(new Set());

  const handlePermissionAlert = useCallback(async () => {
    const result = await Swal.fire({
      icon: 'error',
      title: 'ยังไม่ได้เปิดสิทธิ์เข้าถึงตาราง tblbmi',
      text: 'กรุณารันคำสั่ง SQL เปิดสิทธิ์และ RLS Policy สำหรับตาราง tblbmi ใน Supabase SQL Editor',
      showCancelButton: true,
      confirmButtonText: 'ดูคำสั่ง SQL',
      cancelButtonText: 'ปิด',
      confirmButtonColor: '#BE185D',
    });
    if (result.isConfirmed) {
      onOpenSqlModal();
    }
  }, [onOpenSqlModal]);

  const applyRecordToForm = useCallback((rec: BmiRecord) => {
    setActiveRecord(rec);
    setBeforeWeightInput(
      rec.beforeweight !== null && rec.beforeweight !== undefined
        ? String(rec.beforeweight)
        : ''
    );
    setIsDirty(false);
    setMissingKeys(new Set());
    setAnswers({
      f01: normalizeStoredOption(rec.f01, 'desc'),
      f02: normalizeStoredOption(rec.f02, 'asc'),
      f03: normalizeStoredOption(rec.f03, 'asc'),
      f04: normalizeStoredOption(rec.f04, 'asc'),
      f05: normalizeStoredOption(rec.f05, 'desc'),
      ex01: normalizeStoredOption(rec.ex01, 'desc'),
      ex02: normalizeStoredOption(rec.ex02, 'desc'),
      sf01: normalizeStoredOption(rec.sf01, 'desc'),
      sf02: normalizeStoredOption(rec.sf02, 'asc'),
      sf03: normalizeStoredOption(rec.sf03, 'asc'),
      sf04: normalizeStoredOption(rec.sf04, 'asc'),
      sf05: normalizeStoredOption(rec.sf05, 'desc'),
      sex01: normalizeStoredOption(rec.sex01, 'desc'),
      sex02: normalizeStoredOption(rec.sex02, 'desc'),
    });
  }, []);

  const loadRecordByHn = useCallback(
    async (targetHn: string) => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from('tblbmi')
          .select(BMI_SELECT_COLUMNS)
          .eq('hn', targetHn)
          .maybeSingle();

        if (error) {
          if (isPermissionError(error)) {
            await handlePermissionAlert();
          }
          return;
        }

        if (!data) {
          setActiveRecord(null);
          setBeforeWeightInput('');
          setAnswers(EMPTY_ANSWERS);
          return;
        }

        applyRecordToForm(data as BmiRecord);
      } finally {
        setIsLoading(false);
      }
    },
    [applyRecordToForm, handlePermissionAlert]
  );

  useEffect(() => {
    void loadRecordByHn(patient.hn);
  }, [patient.hn, loadRecordByHn]);

  const handleAnswerChange = (
    key: BehaviorQuestion['key'],
    value: FrequencyOption
  ) => {
    setIsDirty(true);
    setAnswers((prev) => ({ ...prev, [key]: value }));
    setMissingKeys((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  };

  const preScoreSummary = useMemo(() => {
    let sum = 0;
    let answeredCount = 0;
    for (const q of PRE_QUESTIONS) {
      const score = getOptionScore(answers[q.key], q.direction);
      if (score !== null) {
        sum += score;
        answeredCount += 1;
      }
    }
    const percent = Number(((sum * 100) / 35).toFixed(2));
    return { sum, percent, answeredCount };
  }, [answers]);

  const postScoreSummary = useMemo(() => {
    let sum = 0;
    let answeredCount = 0;
    for (const q of POST_QUESTIONS) {
      const score = getOptionScore(answers[q.key], q.direction);
      if (score !== null) {
        sum += score;
        answeredCount += 1;
      }
    }
    const percent = Number(((sum * 100) / 35).toFixed(2));
    return { sum, percent, answeredCount };
  }, [answers]);

  const parsedBeforeWeight = Number(beforeWeightInput);
  const computedBeforeBmi = useMemo(() => {
    const h = Number(activeRecord?.hight);
    if (
      !Number.isFinite(parsedBeforeWeight) ||
      parsedBeforeWeight <= 0 ||
      !Number.isFinite(h) ||
      h <= 0
    ) {
      return null;
    }
    return Number(((parsedBeforeWeight * 100 * 100) / h / h).toFixed(2));
  }, [parsedBeforeWeight, activeRecord?.hight]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!activeRecord) {
      await Swal.fire({
        icon: 'warning',
        title: 'ไม่พบข้อมูลบุคลากรในตาราง tblbmi',
        text: `ไม่พบข้อมูลรหัส HN "${patient.hn}" ในตาราง tblbmi`,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
      return;
    }

    const isMissingWeight =
      !beforeWeightInput.trim() ||
      !Number.isFinite(parsedBeforeWeight) ||
      parsedBeforeWeight <= 0;

    if (isMissingWeight) {
      setMissingKeys((prev) => new Set([...prev, 'beforeweight']));
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณากรอกน้ำหนัก ธค.',
        text: 'โปรดระบุน้ำหนัก ธค. (มากกว่า 0 กิโลกรัม) ให้ครบถ้วนก่อนบันทึก',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
      return;
    }

    if (computedBeforeBmi === null) {
      await Swal.fire({
        icon: 'warning',
        title: 'ไม่พบข้อมูลส่วนสูง (hight)',
        text: 'ไม่สามารถคำนวณค่า bmi ธค. ได้เนื่องจากไม่พบข้อมูลส่วนสูงในระบบ',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
      return;
    }

    const requiredQuestions = showPostBehavior
      ? [...PRE_QUESTIONS, ...POST_QUESTIONS]
      : PRE_QUESTIONS;

    const missing = requiredQuestions.filter((q) => !answers[q.key].trim());
    if (missing.length > 0) {
      setMissingKeys(new Set(missing.map((q) => q.key)));
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณาบันทึกข้อมูลให้ครบทุกช่อง',
        text: `ยังไม่ได้เลือกคำตอบอีก ${missing.length} ข้อ กรุณาตอบให้ครบทุกข้อก่อนบันทึก`,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });
      return;
    }

    setIsSaving(true);
    Swal.fire({
      title: 'กำลังบันทึกข้อมูล...',
      text: 'กรุณารอสักครู่ ระบบกำลังอัปเดตข้อมูลลงตาราง tblbmi',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      const payload: Partial<BmiRecord> = {
        beforeweight: parsedBeforeWeight,
        beforebmi: computedBeforeBmi,
        f01: answers.f01,
        f02: answers.f02,
        f03: answers.f03,
        f04: answers.f04,
        f05: answers.f05,
        ex01: answers.ex01,
        ex02: answers.ex02,
        totalbev: preScoreSummary.sum,
        perbev: preScoreSummary.percent,
      };

      if (showPostBehavior) {
        payload.sf01 = answers.sf01;
        payload.sf02 = answers.sf02;
        payload.sf03 = answers.sf03;
        payload.sf04 = answers.sf04;
        payload.sf05 = answers.sf05;
        payload.sex01 = answers.sex01;
        payload.sex02 = answers.sex02;
        payload.totalfi = postScoreSummary.sum;
        payload.perfi = postScoreSummary.percent;
      }

      const { error } = await supabase
        .from('tblbmi')
        .update(payload)
        .eq('hn', activeRecord.hn);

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
          confirmButtonColor: '#BE185D',
        });
        return;
      }

      await Swal.fire({
        icon: 'success',
        title: 'บันทึกข้อมูลสำเร็จ',
        html: `<div class="text-sm mt-1">บันทึกข้อมูล HN <strong>${activeRecord.hn}</strong> เรียบร้อยแล้ว<br/>คะแนนรอบแรก <strong>${preScoreSummary.sum}</strong> คะแนน (${preScoreSummary.percent.toFixed(2)}%)</div>`,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#BE185D',
      });

      await loadRecordByHn(activeRecord.hn);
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

  const showPreScores =
    !isDirty &&
    activeRecord?.totalbev !== null &&
    activeRecord?.totalbev !== undefined &&
    activeRecord?.perbev !== null &&
    activeRecord?.perbev !== undefined;

  const showPostScores =
    !isDirty &&
    activeRecord?.totalfi !== null &&
    activeRecord?.totalfi !== undefined &&
    activeRecord?.perfi !== null &&
    activeRecord?.perfi !== undefined;

  const renderQuestionList = (
    questions: BehaviorQuestion[],
    revealScores: boolean
  ) => (
    <div className="divide-y divide-[#F7E0EA]">
      {questions.map((q) => {
        const selected = answers[q.key];
        const score = getOptionScore(selected, q.direction);
        const isMissing = missingKeys.has(q.key);

        return (
          <div
            key={q.key}
            className={`py-4 px-4 sm:px-5 transition-colors ${
              isMissing ? 'bg-[#FFF0F3]' : 'bg-white'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
              <p className="text-sm font-medium text-[#3D1528] leading-relaxed">
                {q.label}
              </p>
              <span className="text-xs font-medium text-[#8B4D69] tabular-nums whitespace-nowrap shrink-0">
                {revealScores && score !== null
                  ? `ได้ ${score} คะแนน`
                  : selected
                    ? 'เลือกแล้ว'
                    : 'ยังไม่เลือก'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {FREQUENCY_OPTIONS.map((opt) => {
                const isSelected = selected === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleAnswerChange(q.key, opt)}
                    className={`min-h-[40px] px-3 py-2 rounded-xl text-sm font-medium border transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#BE185D] text-white border-[#BE185D]'
                        : 'bg-[#FFF8FB] text-[#5B2940] border-[#F0CDDC] hover:bg-[#FCE8F1] hover:border-[#E2A5C0]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#F2CADB] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#3D1528]">
            พฤติกรรมสุขภาพ
          </h1>
          <p className="text-xs text-[#7D4B63] mt-0.5 tabular-nums">
            ข้อมูลประจำตัวรหัส HN {patient.hn} · คะแนนจะแสดงหลังกดปุ่มบันทึกข้อมูล
          </p>
        </div>
      </section>

      {isLoading ? (
        <div className="bg-white border border-[#F2CADB] rounded-2xl p-8 space-y-4">
          <div className="h-5 w-48 bg-[#FCE8F1] rounded animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="h-11 bg-[#FDF2F7] rounded-xl animate-pulse" />
            <div className="h-11 bg-[#FDF2F7] rounded-xl animate-pulse" />
            <div className="h-11 bg-[#FDF2F7] rounded-xl animate-pulse" />
          </div>
        </div>
      ) : !activeRecord ? (
        <div className="bg-white border border-[#F2CADB] rounded-2xl p-10 text-center space-y-2">
          <p className="text-base font-semibold text-[#3D1528]">
            ไม่พบข้อมูลรหัส HN &ldquo;{patient.hn}&rdquo; ในตาราง tblbmi
          </p>
          <p className="text-sm text-[#7D4B63]">
            ไม่พบรายชื่อสำหรับรหัส HN ที่เข้าสู่ระบบ จึงไม่แสดงหน้าต่างบันทึกข้อมูล
          </p>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {showPreScores && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white border border-[#F2CADB] rounded-2xl p-6 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[#7D4B63]">
                    คะแนนรอบแรก
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-[#BE185D] tabular-nums">
                      {activeRecord.totalbev}
                    </span>
                    <span className="text-sm font-medium text-[#7D4B63]">
                      / 35 คะแนน
                    </span>
                  </div>
                  <p className="text-xs text-[#8B5C72] tabular-nums">
                    บันทึกข้อมูลครบ {PRE_QUESTIONS.length} ข้อแล้ว
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[#FCE8F1] text-[#BE185D] flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white border border-[#F2CADB] rounded-2xl p-6 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[#7D4B63]">
                    ร้อยละพฤติกรรมรอบแรก
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-[#3D1528] tabular-nums">
                      {Number(activeRecord.perbev).toFixed(2)}
                    </span>
                    <span className="text-sm font-medium text-[#7D4B63]">%</span>
                  </div>
                  <p className="text-xs text-[#8B5C72] tabular-nums">
                    คำนวณ (คะแนนรอบแรก × 100) ÷ 35
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[#FCE8F1] text-[#BE185D] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              </div>
            </section>
          )}

          <section className="bg-white border border-[#F2CADB] rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#F7E0EA]">
              <UserCheck className="w-5 h-5 text-[#BE185D] shrink-0" />
              <div>
                <h2 className="text-base font-bold text-[#3D1528]">ข้อมูลทั่วไป</h2>
                <p className="text-xs text-[#7D4B63]">
                  ข้อมูลส่วนบุคคลจากระบบ (ไม่อนุญาตให้แก้ไข)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E4357]">
                  HN
                </label>
                <input
                  type="text"
                  readOnly
                  value={activeRecord.hn}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-medium text-[#3D1528] tabular-nums cursor-not-allowed focus-visible:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E4357]">
                  ชื่อ
                </label>
                <input
                  type="text"
                  readOnly
                  value={activeRecord.fname ?? ''}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-medium text-[#3D1528] cursor-not-allowed focus-visible:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E4357]">
                  นามสกุล
                </label>
                <input
                  type="text"
                  readOnly
                  value={activeRecord.lname ?? ''}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-medium text-[#3D1528] cursor-not-allowed focus-visible:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E4357]">
                  หน่วยงาน
                </label>
                <input
                  type="text"
                  readOnly
                  value={activeRecord.dept ?? ''}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-medium text-[#3D1528] cursor-not-allowed focus-visible:outline-none"
                />
              </div>
            </div>
          </section>

          <section className="bg-white border border-[#F2CADB] rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#F7E0EA]">
              <Scale className="w-5 h-5 text-[#BE185D] shrink-0" />
              <div>
                <h2 className="text-base font-bold text-[#3D1528]">
                  ข้อมูลน้ำหนักและ BMI
                </h2>
                <p className="text-xs text-[#7D4B63]">
                  กรอกน้ำหนัก ธค. เพื่อคำนวณค่า bmi ธค. อัตโนมัติจากส่วนสูง
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E4357]">
                  ส่วนสูง (ซม.)
                </label>
                <input
                  type="text"
                  readOnly
                  value={
                    activeRecord.hight !== null && activeRecord.hight !== undefined
                      ? String(activeRecord.hight)
                      : ''
                  }
                  className="w-full min-h-[42px] px-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-medium text-[#3D1528] tabular-nums cursor-not-allowed focus-visible:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="beforeweight-input"
                  className="block text-xs font-medium text-[#6E4357]"
                >
                  น้ำหนัก ธค.
                </label>
                <input
                  id="beforeweight-input"
                  type="number"
                  min="0.1"
                  step="any"
                  value={beforeWeightInput}
                  onChange={(e) => {
                    setBeforeWeightInput(e.target.value);
                    setMissingKeys((prev) => {
                      if (!prev.has('beforeweight')) return prev;
                      const next = new Set(prev);
                      next.delete('beforeweight');
                      return next;
                    });
                  }}
                  placeholder="กรอกน้ำหนัก (กก.)"
                  className={`w-full min-h-[42px] px-3.5 py-2 bg-white border rounded-xl text-sm font-medium text-[#3D1528] tabular-nums placeholder:text-[#A97B91] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D]/25 focus-visible:border-[#BE185D] ${
                    missingKeys.has('beforeweight')
                      ? 'border-[#DC2626] bg-[#FFF0F3]'
                      : 'border-[#ECC6D6]'
                  }`}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="beforebmi-input"
                  className="block text-xs font-medium text-[#6E4357]"
                >
                  bmi ธค.
                </label>
                <input
                  id="beforebmi-input"
                  type="text"
                  readOnly
                  value={
                    computedBeforeBmi !== null
                      ? computedBeforeBmi.toFixed(2)
                      : ''
                  }
                  placeholder="คำนวณอัตโนมัติ"
                  className="w-full min-h-[42px] px-3.5 py-2 bg-[#FDF3F7] border border-[#F2D3E0] rounded-xl text-sm font-bold text-[#BE185D] tabular-nums cursor-default focus-visible:outline-none"
                />
              </div>
            </div>
          </section>

          <section className="bg-white border border-[#F2CADB] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#FDF2F7] border-b border-[#F5DCE6] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#3D1528]">
                  ข้อมูลพฤติกรรมก่อนปรับเปลี่ยน
                </h2>
                <p className="text-xs text-[#7D4B63]">
                  กรุณาเลือกคำตอบให้ครบทั้ง 7 ข้อก่อนบันทึกข้อมูล
                </p>
              </div>
              {showPreScores && (
                <div className="text-xs font-medium text-[#6E4357] tabular-nums">
                  คะแนนรอบแรก: <strong className="text-[#BE185D]">{activeRecord.totalbev}</strong> · ร้อยละ{' '}
                  <strong className="text-[#BE185D]">{Number(activeRecord.perbev).toFixed(2)}%</strong>
                </div>
              )}
            </div>

            {renderQuestionList(PRE_QUESTIONS, showPreScores)}

            {showPreScores && (
              <div className="p-5 bg-[#FDF5F9] border-t border-[#F5DCE6] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#6E4357]">
                    คะแนนรอบแรก
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={String(activeRecord.totalbev)}
                    className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-[#ECC6D6] rounded-xl text-base font-bold text-[#BE185D] tabular-nums cursor-default focus-visible:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#6E4357]">
                    ร้อยละพฤติกรรมรอบแรก
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={`${Number(activeRecord.perbev).toFixed(2)}%`}
                    className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-[#ECC6D6] rounded-xl text-base font-bold text-[#3D1528] tabular-nums cursor-default focus-visible:outline-none"
                  />
                </div>
              </div>
            )}
          </section>

          {showPostBehavior && (
            <section className="bg-white border border-[#F2CADB] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 bg-[#FDF2F7] border-b border-[#F5DCE6] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#3D1528]">
                    ข้อมูลพฤติกรรมหลังปรับเปลี่ยน
                  </h2>
                  <p className="text-xs text-[#7D4B63]">
                    กรุณาเลือกคำตอบให้ครบทั้ง 7 ข้อก่อนบันทึกข้อมูล
                  </p>
                </div>
                {showPostScores && (
                  <div className="text-xs font-medium text-[#6E4357] tabular-nums">
                    คะแนนรอบสุดท้าย: <strong className="text-[#BE185D]">{activeRecord.totalfi}</strong> · ร้อยละ{' '}
                    <strong className="text-[#BE185D]">{Number(activeRecord.perfi).toFixed(2)}%</strong>
                  </div>
                )}
              </div>

              {renderQuestionList(POST_QUESTIONS, showPostScores)}

              {showPostScores && (
                <div className="p-5 bg-[#FDF5F9] border-t border-[#F5DCE6] grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[#6E4357]">
                      คะแนนรอบสุดท้าย
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={String(activeRecord.totalfi)}
                      className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-[#ECC6D6] rounded-xl text-base font-bold text-[#BE185D] tabular-nums cursor-default focus-visible:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[#6E4357]">
                      ร้อยละพฤติกรรมรอบสุดท้าย
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={`${Number(activeRecord.perfi).toFixed(2)}%`}
                      className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-[#ECC6D6] rounded-xl text-base font-bold text-[#3D1528] tabular-nums cursor-default focus-visible:outline-none"
                    />
                  </div>
                </div>
              )}
            </section>
          )}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="w-full sm:w-auto min-h-[48px] px-8 py-3 bg-[#BE185D] hover:bg-[#9D174D] text-white font-semibold text-base rounded-xl transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'กำลังบันทึกข้อมูล...' : 'บันทึกข้อมูล'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
