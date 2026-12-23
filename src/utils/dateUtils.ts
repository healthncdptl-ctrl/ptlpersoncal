function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function dateToISO(date: Date): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

export function getTodayLocalISO(): string {
  return dateToISO(new Date());
}

export function getMinAllowedISO(daysBack = 7): string {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  now.setDate(now.getDate() - daysBack);
  return dateToISO(now);
}

/**
 * Formats YYYY-MM-DD (or ISO string) into dd/mm/yyyy
 */
export function formatISOToDisplay(isoDate: string): string {
  if (!isoDate) return '';
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return isoDate;
  const [yyyy, mm, dd] = parts;
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Validates that selected YYYY-MM-DD is within [today - 7 days, today]
 */
export function isDateWithinAllowedRange(isoDate: string): {
  valid: boolean;
  reason?: string;
} {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { valid: false, reason: 'รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น dd/mm/yyyy)' };
  }

  const todayISO = getTodayLocalISO();
  const minISO = getMinAllowedISO(7);

  if (isoDate > todayISO) {
    return { valid: false, reason: 'ไม่สามารถบันทึกข้อมูลล่วงหน้าได้' };
  }

  if (isoDate < minISO) {
    return { valid: false, reason: 'ไม่สามารถบันทึกย้อนหลังเกิน 7 วันได้' };
  }

  return { valid: true };
}

/**
 * Generates automatic primary key idexp in "YYMMDDHHmmss" format
 */
export function generateIdexp(date = new Date()): string {
  const yy = pad2(date.getFullYear() % 100);
  const mm = pad2(date.getMonth() + 1);
  const dd = pad2(date.getDate());
  const hh = pad2(date.getHours());
  const min = pad2(date.getMinutes());
  const ss = pad2(date.getSeconds());
  return `${yy}${mm}${dd}${hh}${min}${ss}`;
}

/**
 * Formats time in "HH:mm"
 */
export function getCurrentTimeHHmm(date = new Date()): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/**
 * Formats date in "YYMMDD"
 */
export function formatDateYYMMDD(date = new Date()): string {
  const yy = pad2(date.getFullYear() % 100);
  const mm = pad2(date.getMonth() + 1);
  const dd = pad2(date.getDate());
  return `${yy}${mm}${dd}`;
}

/**
 * Generates idfit as "[hn]-[YYMMDD]"
 */
export function generateIdfit(hn: string, date = new Date()): string {
  return `${hn}-${formatDateYYMMDD(date)}`;
}

export function formatNumber(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  return Number(value.toFixed(maxDecimals)).toLocaleString('th-TH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}
