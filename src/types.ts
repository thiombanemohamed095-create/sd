export interface Agent {
  id: string;
  name: string;
  email: string;
  role: string;
  baseRate: number; // hourly rate in €
  overtimeRateMultiplier: number; // e.g. 1.25 for +25%
  nightRateMultiplier: number; // e.g. 1.10 for +10%
  sundayMultiplier: number; // e.g. 2.00 for double pay on Sunday/Holiday
}

export interface Shift {
  id: string;
  agentId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  breakMinutes: number;
  isHoliday: boolean;
  notes?: string;
}

export interface WorkRules {
  dailyThreshold: number; // hours per day before overtime, e.g. 8
  weeklyThreshold: number; // hours per week before overtime, e.g. 35
  nightStart: string; // HH:MM, e.g. "21:00"
  nightEnd: string; // HH:MM, e.g. "06:00"
  holidayMultiplier: number; // e.g. 2.00 for double pay on public holidays
}

export interface ShiftCalculations {
  totalHours: number;
  breakHours: number;
  netHours: number;
  nightHours: number;
  sundayHolidayHours: number; // Keep for backward compatibility
  sundayHours: number; // Split Sunday
  holidayHours: number; // Split Holiday
  regularHours: number;
  overtimeHours: number;
  grossPay: number;
}

export interface EmailTemplate {
  subject: string;
  body: string;
}

export interface Absence {
  id: string;
  agentId: string;
  type: "Congé Payé" | "Maladie" | "RTT" | "Formation" | "Absence Exceptionnelle" | "Autre";
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: "En attente" | "Approuvé" | "Refusé";
  notes?: string;
}

