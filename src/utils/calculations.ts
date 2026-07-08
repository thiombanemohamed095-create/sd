import { Agent, Shift, WorkRules, ShiftCalculations } from "../types";

// Helper to convert HH:MM string to hours decimal (e.g., "08:30" -> 8.5)
export function timeToHours(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  if (isNaN(h) || isNaN(m)) return 0;
  return h + m / 60;
}

// Helper to convert hours decimal back to HH:MM format (e.g., 8.5 -> "08:30")
export function hoursToTimeStr(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// Helper to check if a date string is a Sunday
export function isSunday(dateStr: string): boolean {
  const date = new Date(dateStr);
  return date.getDay() === 0; // 0 is Sunday
}

// Function to calculate all French public holidays for a given year
export function getFrenchHolidays(year: number): Set<string> {
  const holidays = new Set<string>();
  
  // Fixed holidays in France
  holidays.add(`${year}-01-01`); // Jour de l'An
  holidays.add(`${year}-05-01`); // Fête du Travail
  holidays.add(`${year}-05-08`); // Victoire 1945
  holidays.add(`${year}-07-14`); // Fête Nationale
  holidays.add(`${year}-08-15`); // Assomption
  holidays.add(`${year}-11-01`); // Toussaint
  holidays.add(`${year}-11-11`); // Armistice
  holidays.add(`${year}-12-25`); // Noël

  // Dynamic holidays (Easter Sunday and its dependent holidays)
  // Meeus/Jones/Butcher Gregorian algorithm for Easter Sunday
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const L = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * L) / 451);
  const month = Math.floor((h + L - 7 * m + 114) / 31); // 3 = March, 4 = April
  const day = ((h + L - 7 * m + 114) % 31) + 1;

  const easterDate = new Date(year, month - 1, day);
  
  const formatDate = (d: Date) => {
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const dy = String(d.getDate()).padStart(2, "0");
    return `${y}-${mo}-${dy}`;
  };

  const addDays = (baseDate: Date, days: number) => {
    const res = new Date(baseDate.getTime());
    res.setDate(res.getDate() + days);
    return res;
  };

  // Lundi de Pâques (Easter Monday - Easter + 1 day)
  holidays.add(formatDate(addDays(easterDate, 1)));

  // Ascension (Easter + 39 days)
  holidays.add(formatDate(addDays(easterDate, 39)));

  // Lundi de Pentecôte (Pentecost Monday - Easter + 50 days)
  holidays.add(formatDate(addDays(easterDate, 50)));

  return holidays;
}

// Helper to check if a date string is a French public holiday
export function isFrenchHoliday(dateStr: string): boolean {
  if (!dateStr) return false;
  try {
    const parts = dateStr.split("-").map(Number);
    if (parts.length < 3 || isNaN(parts[0])) return false;
    const year = parts[0];
    const holidays = getFrenchHolidays(year);
    return holidays.has(dateStr);
  } catch (e) {
    return false;
  }
}

// Helper to get ISO Week Number and Year
export function getWeekKey(dateStr: string): string {
  const date = new Date(dateStr);
  const tempDate = new Date(date.valueOf());
  tempDate.setDate(tempDate.getDate() + 4 - (tempDate.getDay() || 7));
  const yearStart = new Date(tempDate.getFullYear(), 0, 1);
  const weekNo = Math.ceil((((tempDate.valueOf() - yearStart.valueOf()) / 86400000) + 1) / 7);
  return `${tempDate.getFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

// Calculate details for a single shift
export function calculateShift(
  shift: Shift,
  agent: Agent,
  rules: WorkRules
): ShiftCalculations {
  const start = timeToHours(shift.startTime);
  let end = timeToHours(shift.endTime);

  // If end time is earlier than start time, it crossed midnight (e.g. 21:00 to 04:00)
  if (end < start) {
    end += 24;
  }

  const totalHours = end - start;

  // Fixed pause calculation: 1 hour from 14:00 to 15:00 always fixed
  const breakStart = 14;
  const breakEnd = 15;
  const overlap1 = Math.max(0, Math.min(end, breakEnd) - Math.max(start, breakStart));
  let overlap2 = 0;
  if (end > 24) {
    overlap2 = Math.max(0, Math.min(end, 24 + breakEnd) - Math.max(start, 24 + breakStart));
  }
  const breakHours = overlap1 + overlap2;

  const netHours = Math.max(0, totalHours - breakHours);

  // Night hours calculation overlapping night window:
  // Convert night rules to decimal hours
  const nightStart = timeToHours(rules.nightStart);
  const nightEnd = timeToHours(rules.nightEnd);

  // Possible night intervals relative to start day midnight:
  // Interval 1: [0, nightEnd]
  // Interval 2: [nightStart, 24 + nightEnd]
  // Interval 3: [24 + nightStart, 48 + nightEnd]
  const nightIntervals = [
    { start: 0, end: nightEnd },
    { start: nightStart, end: 24 + nightEnd },
    { start: 24 + nightStart, end: 48 + nightEnd },
  ];

  let nightHours = 0;
  if (netHours > 0) {
    // We scale down night hours proportionally to the break if there is a break.
    // However, usually breaks are at specific times. Let's calculate overlap of the active shift first.
    let overlapSum = 0;
    nightIntervals.forEach((interval) => {
      const overlap = Math.max(0, Math.min(end, interval.end) - Math.max(start, interval.start));
      overlapSum += overlap;
    });

    // Limit overlap to total hours
    overlapSum = Math.min(totalHours, overlapSum);

    // Apply proportional break deduction to night hours (standard approximation or full night hours)
    const breakRatio = totalHours > 0 ? netHours / totalHours : 1;
    nightHours = overlapSum * breakRatio;
  }

  // Round to 2 decimal places
  nightHours = Math.round(nightHours * 100) / 100;

  // Sunday or Holiday calculations
  const isSun = isSunday(shift.date);
  const isHol = shift.isHoliday || isFrenchHoliday(shift.date);
  
  const sundayHours = isSun ? netHours : 0;
  const holidayHours = isHol ? netHours : 0;
  const sundayHolidayHours = (isSun || isHol) ? netHours : 0;

  // Note: Daily overtime calculation
  const overtimeHours = Math.max(0, netHours - rules.dailyThreshold);
  const regularHours = netHours - overtimeHours;

  // Initial gross pay calculations for this shift (without weekly aggregation)
  // Daily overtime pay, night hours premium, and Sunday premium are computed here.
  // We'll compute the default hourly rate first:
  let hourlyRate = agent.baseRate;
  
  // Calculate pay for this shift (combining rates)
  // Shift pay = Regular Hours * Base Rate 
  //             + Overtime Hours * Base Rate * Overtime multiplier
  //             + Night Hours * Base Rate * (Night multiplier - 1)
  //             + Sunday/Holiday Hours * Base Rate * (Sunday multiplier - 1)
  const grossPay = 0;

  return {
    totalHours: Math.round(totalHours * 100) / 100,
    breakHours: Math.round(breakHours * 100) / 100,
    netHours: Math.round(netHours * 100) / 100,
    nightHours,
    sundayHolidayHours: Math.round(sundayHolidayHours * 100) / 100,
    sundayHours: Math.round(sundayHours * 100) / 100,
    holidayHours: Math.round(holidayHours * 100) / 100,
    regularHours: Math.round(regularHours * 100) / 100,
    overtimeHours: Math.round(overtimeHours * 100) / 100,
    grossPay,
  };
}

// Compile weekly reports with proper weekly overtime (French standard threshold, e.g., 35h/week)
export interface WeeklyAgentSummary {
  weekKey: string;
  totalNetHours: number;
  regularHours: number;
  overtimeHours: number;
  nightHours: number;
  sundayHolidayHours: number; // Keep for backward compatibility
  sundayHours: number;
  holidayHours: number;
  grossPay: number;
  shiftsCount: number;
}

export function calculateWeeklySummaries(
  shifts: Shift[],
  agent: Agent,
  rules: WorkRules
): WeeklyAgentSummary[] {
  // Filter shifts for this agent
  const agentShifts = shifts.filter((s) => s.agentId === agent.id);

  // Group shifts by week
  const shiftsByWeek: Record<string, Shift[]> = {};
  agentShifts.forEach((shift) => {
    const weekKey = getWeekKey(shift.date);
    if (!shiftsByWeek[weekKey]) {
      shiftsByWeek[weekKey] = [];
    }
    shiftsByWeek[weekKey].push(shift);
  });

  const summaries: WeeklyAgentSummary[] = [];

  Object.entries(shiftsByWeek).forEach(([weekKey, weekShifts]) => {
    // Sort shifts by date for chronological calculation
    weekShifts.sort((a, b) => a.date.localeCompare(b.date));

    let weekNetHours = 0;
    let weekNightHours = 0;
    let weekSundayHolidayHours = 0;
    let weekSundayHours = 0;
    let weekHolidayHours = 0;
    let weekShiftsCount = weekShifts.length;

    // Calculate individual shift details
    const shiftCalcs = weekShifts.map((s) => {
      const calc = calculateShift(s, agent, rules);
      weekNetHours += calc.netHours;
      weekNightHours += calc.nightHours;
      weekSundayHolidayHours += calc.sundayHolidayHours;
      weekSundayHours += calc.sundayHours;
      weekHolidayHours += calc.holidayHours;
      return calc;
    });

    // Overtime calculated at the weekly level (standard French system)
    // Any hours above weeklyThreshold are overtime
    const overtimeHours = Math.max(0, weekNetHours - rules.weeklyThreshold);
    const regularHours = weekNetHours - overtimeHours;

    // Compute weekly pay:
    // 1. Base rate pay for regular hours
    // 2. Overtime rate pay for overtime hours
    // 3. Night premiums: we apply night multiplier premium to all night hours
    // 4. Sunday/Holiday premiums: we apply sunday multiplier premium to all Sunday hours
    const grossPay = 0;

    summaries.push({
      weekKey,
      totalNetHours: Math.round(weekNetHours * 100) / 100,
      regularHours: Math.round(regularHours * 100) / 100,
      overtimeHours: Math.round(overtimeHours * 100) / 100,
      nightHours: Math.round(weekNightHours * 100) / 100,
      sundayHolidayHours: Math.round(weekSundayHolidayHours * 100) / 100,
      sundayHours: Math.round(weekSundayHours * 100) / 100,
      holidayHours: Math.round(weekHolidayHours * 100) / 100,
      grossPay,
      shiftsCount: weekShiftsCount,
    });
  });

  // Sort summaries chronologically by week key
  return summaries.sort((a, b) => a.weekKey.localeCompare(b.weekKey));
}

export interface MonthlyShiftDetail {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  breakHours: number;
  netHours: number;
  regularHours: number;
  overtimeHours: number;
  nightHours: number;
  sundayHours: number;
  holidayHours: number;
  isHoliday: boolean;
  holidayName: string;
  basePay: number;
  overtimePay: number;
  nightPremium: number;
  sundayPremium: number;
  holidayPremium: number;
  grossPay: number;
  notes?: string;
}

export interface MonthlyAgentSummary {
  monthKey: string; // e.g. "2026-07"
  totalNetHours: number;
  regularHours: number;
  overtimeHours: number;
  nightHours: number;
  sundayHours: number;
  holidayHours: number;
  
  // Salary simulation
  basePay: number;
  overtimePay: number;
  nightPremium: number;
  sundayPremium: number;
  holidayPremium: number;
  grossPay: number;
  
  shiftsCount: number;
  shiftsDetail: MonthlyShiftDetail[];
}

export function getFrenchHolidayName(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-").map(Number);
  if (parts.length < 3 || isNaN(parts[0])) return "";
  const year = parts[0];
  const monthDay = `${String(parts[1]).padStart(2, "0")}-${String(parts[2]).padStart(2, "0")}`;
  
  // Fixed holidays
  const fixed: Record<string, string> = {
    "01-01": "Jour de l'An",
    "05-01": "Fête du Travail",
    "05-08": "Victoire 1945",
    "07-14": "Fête Nationale",
    "08-15": "Assomption",
    "11-01": "Toussaint",
    "11-11": "Armistice",
    "12-25": "Noël"
  };
  
  if (fixed[monthDay]) return fixed[monthDay];

  // Dynamic holidays (Easter and dependents)
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const L = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * L) / 451);
  const month = Math.floor((h + L - 7 * m + 114) / 31);
  const day = ((h + L - 7 * m + 114) % 31) + 1;

  const easterDate = new Date(year, month - 1, day);
  
  const formatDate = (d: Date) => {
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const dy = String(d.getDate()).padStart(2, "0");
    return `${y}-${mo}-${dy}`;
  };

  const addDays = (baseDate: Date, days: number) => {
    const res = new Date(baseDate.getTime());
    res.setDate(res.getDate() + days);
    return res;
  };

  const easterMonday = formatDate(addDays(easterDate, 1));
  const ascension = formatDate(addDays(easterDate, 39));
  const pentecostMonday = formatDate(addDays(easterDate, 50));

  if (dateStr === easterMonday) return "Lundi de Pâques";
  if (dateStr === ascension) return "Jeudi de l'Ascension";
  if (dateStr === pentecostMonday) return "Lundi de Pentecôte";

  return "";
}

export function calculateMonthlySummaries(
  shifts: Shift[],
  agent: Agent,
  rules: WorkRules
): MonthlyAgentSummary[] {
  // Filter shifts for this agent
  const agentShifts = shifts.filter((s) => s.agentId === agent.id);

  // Group shifts by month (YYYY-MM)
  const shiftsByMonth: Record<string, Shift[]> = {};
  agentShifts.forEach((shift) => {
    if (shift.date) {
      const monthKey = shift.date.substring(0, 7); // "YYYY-MM"
      if (!shiftsByMonth[monthKey]) {
        shiftsByMonth[monthKey] = [];
      }
      shiftsByMonth[monthKey].push(shift);
    }
  });

  const summaries: MonthlyAgentSummary[] = [];
  const holMult = rules.holidayMultiplier ?? 2.00;

  Object.entries(shiftsByMonth).forEach(([monthKey, monthShifts]) => {
    // Sort shifts chronologically
    monthShifts.sort((a, b) => a.date.localeCompare(b.date));

    let totalNetHours = 0;
    let totalRegularHours = 0;
    let totalOvertimeHours = 0;
    let totalNightHours = 0;
    let totalSundayHours = 0;
    let totalHolidayHours = 0;

    let basePay = 0;
    let overtimePay = 0;
    let nightPremium = 0;
    let sundayPremium = 0;
    let holidayPremium = 0;
    let grossPay = 0;

    const shiftsDetail: MonthlyShiftDetail[] = monthShifts.map((s) => {
      const calc = calculateShift(s, agent, rules);
      const isHol = s.isHoliday || isFrenchHoliday(s.date);
      const holName = isHol ? (getFrenchHolidayName(s.date) || "Jour Férié") : "";

      // Calculate shift-level simulated salary with premiums
      const baseRate = agent.baseRate;
      const shBasePay = calc.regularHours * baseRate;
      const shOvertimePay = calc.overtimeHours * baseRate * agent.overtimeRateMultiplier;
      const shNightPremium = calc.nightHours * baseRate * (agent.nightRateMultiplier - 1);
      const shSundayPremium = calc.sundayHours * baseRate * (agent.sundayMultiplier - 1);
      const shHolidayPremium = calc.holidayHours * baseRate * (holMult - 1);
      const shGrossPay = shBasePay + shOvertimePay + shNightPremium + shSundayPremium + shHolidayPremium;

      // Accumulate totals
      totalNetHours += calc.netHours;
      totalRegularHours += calc.regularHours;
      totalOvertimeHours += calc.overtimeHours;
      totalNightHours += calc.nightHours;
      totalSundayHours += calc.sundayHours;
      totalHolidayHours += calc.holidayHours;

      basePay += shBasePay;
      overtimePay += shOvertimePay;
      nightPremium += shNightPremium;
      sundayPremium += shSundayPremium;
      holidayPremium += shHolidayPremium;
      grossPay += shGrossPay;

      return {
        id: s.id,
        date: s.date,
        startTime: s.startTime,
        endTime: s.endTime,
        breakHours: calc.breakHours,
        netHours: calc.netHours,
        regularHours: calc.regularHours,
        overtimeHours: calc.overtimeHours,
        nightHours: calc.nightHours,
        sundayHours: calc.sundayHours,
        holidayHours: calc.holidayHours,
        isHoliday: isHol,
        holidayName: holName,
        basePay: Math.round(shBasePay * 100) / 100,
        overtimePay: Math.round(shOvertimePay * 100) / 100,
        nightPremium: Math.round(shNightPremium * 100) / 100,
        sundayPremium: Math.round(shSundayPremium * 100) / 100,
        holidayPremium: Math.round(shHolidayPremium * 100) / 100,
        grossPay: Math.round(shGrossPay * 100) / 100,
        notes: s.notes
      };
    });

    summaries.push({
      monthKey,
      totalNetHours: Math.round(totalNetHours * 100) / 100,
      regularHours: Math.round(totalRegularHours * 100) / 100,
      overtimeHours: Math.round(totalOvertimeHours * 100) / 100,
      nightHours: Math.round(totalNightHours * 100) / 100,
      sundayHours: Math.round(totalSundayHours * 100) / 100,
      holidayHours: Math.round(totalHolidayHours * 100) / 100,
      
      basePay: Math.round(basePay * 100) / 100,
      overtimePay: Math.round(overtimePay * 100) / 100,
      nightPremium: Math.round(nightPremium * 100) / 100,
      sundayPremium: Math.round(sundayPremium * 100) / 100,
      holidayPremium: Math.round(holidayPremium * 100) / 100,
      grossPay: Math.round(grossPay * 100) / 100,
      
      shiftsCount: monthShifts.length,
      shiftsDetail
    });
  });

  // Sort chronologically by monthKey
  return summaries.sort((a, b) => a.monthKey.localeCompare(b.monthKey));
}

