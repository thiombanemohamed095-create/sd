import React, { useState, useMemo } from "react";
import { Agent, Shift, WorkRules, Absence } from "../types";
import { calculateShift } from "../utils/calculations";
import { 
  Calendar, 
  ChevronLeft, 
  ChevronRight, 
  Info, 
  User, 
  Users, 
  Clock, 
  CalendarDays, 
  FileText,
  Briefcase,
  PlaneTakeoff,
  TrendingUp,
  AlertCircle,
  Sparkles,
  HelpCircle
} from "lucide-react";

interface AnnualCalendarProps {
  agents: Agent[];
  shifts: Shift[];
  rules: WorkRules;
  absences: Absence[];
}

// French months names
const MONTHS_FR = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];

// French days headers
const DAYS_HEADER_FR = ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"];

// Helper to calculate Easter and other French public holidays with their names
function getFrenchHolidaysWithNames(year: number): Record<string, string> {
  const holidays: Record<string, string> = {};
  
  // Fixed holidays in France
  holidays[`${year}-01-01`] = "Jour de l'An";
  holidays[`${year}-05-01`] = "Fête du Travail";
  holidays[`${year}-05-08`] = "Victoire 1945";
  holidays[`${year}-07-14`] = "Fête Nationale";
  holidays[`${year}-08-15`] = "Assomption";
  holidays[`${year}-11-01`] = "Toussaint";
  holidays[`${year}-11-11`] = "Armistice";
  holidays[`${year}-12-25`] = "Noël";

  // Dynamic holidays (Easter Sunday and its dependent holidays)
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
  holidays[formatDate(addDays(easterDate, 1))] = "Lundi de Pâques";

  // Ascension (Easter + 39 days)
  holidays[formatDate(addDays(easterDate, 39))] = "Ascension";

  // Lundi de Pentecôte (Pentecost Monday - Easter + 50 days)
  holidays[formatDate(addDays(easterDate, 50))] = "Lundi de Pentecôte";

  return holidays;
}

// Helper to calculate Senegal fixed, Christian, and Islamic public holidays with their names
function getSenegalHolidaysWithNames(year: number): Record<string, string> {
  const holidays: Record<string, string> = {};

  // Fixed holidays in Senegal
  holidays[`${year}-01-01`] = "Jour de l'An";
  holidays[`${year}-04-04`] = "Fête de l'Indépendance (Fête Nationale)";
  holidays[`${year}-05-01`] = "Fête du Travail";
  holidays[`${year}-08-15`] = "Assomption";
  holidays[`${year}-11-01`] = "Toussaint";
  holidays[`${year}-12-25`] = "Noël";

  // Christian moveable holidays in Senegal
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

  holidays[formatDate(addDays(easterDate, 1))] = "Lundi de Pâques";
  holidays[formatDate(addDays(easterDate, 39))] = "Ascension";
  holidays[formatDate(addDays(easterDate, 50))] = "Lundi de Pentecôte";

  // Islamic moveable holidays lookup table (highly accurate for 2025, 2026, 2027)
  if (year === 2025) {
    holidays["2025-03-31"] = "Korité (Aïd el-Fitr)";
    holidays["2025-06-07"] = "Tabaski (Aïd el-Adha)";
    holidays["2025-07-06"] = "Tamkharit (Achoura)";
    holidays["2025-08-13"] = "Grand Magal de Touba";
    holidays["2025-09-05"] = "Maouloud (Mawlid)";
  } else if (year === 2026) {
    holidays["2026-03-20"] = "Korité (Aïd el-Fitr)";
    holidays["2026-05-27"] = "Tabaski (Aïd el-Adha)";
    holidays["2026-07-25"] = "Tamkharit (Achoura)";
    holidays["2026-08-01"] = "Grand Magal de Touba";
    holidays["2026-08-25"] = "Maouloud (Mawlid)";
  } else if (year === 2027) {
    holidays["2027-03-10"] = "Korité (Aïd el-Fitr)";
    holidays["2027-05-17"] = "Tabaski (Aïd el-Adha)";
    holidays["2027-07-15"] = "Tamkharit (Achoura)";
    holidays["2027-07-22"] = "Grand Magal de Touba";
    holidays["2027-08-14"] = "Maouloud (Mawlid)";
  } else {
    // Basic dynamic projection to avoid blank states for other years (shifts backwards ~11 days per solar year relative to 2026)
    const diff = year - 2026;
    const shiftDays = Math.round(diff * -10.87);

    const shiftAndFormat = (baseDateStr: string, shift: number) => {
      const base = new Date(baseDateStr);
      base.setDate(base.getDate() + shift);
      const targetDate = new Date(year, base.getMonth(), base.getDate());
      return formatDate(targetDate);
    };

    holidays[shiftAndFormat("2026-03-20", shiftDays)] = "Korité (Aïd el-Fitr) [Estimé]";
    holidays[shiftAndFormat("2026-05-27", shiftDays)] = "Tabaski (Aïd el-Adha) [Estimé]";
    holidays[shiftAndFormat("2026-07-25", shiftDays)] = "Tamkharit (Achoura) [Estimé]";
    holidays[shiftAndFormat("2026-08-01", shiftDays)] = "Grand Magal de Touba [Estimé]";
    holidays[shiftAndFormat("2026-08-25", shiftDays)] = "Maouloud (Mawlid) [Estimé]";
  }

  return holidays;
}

export default function AnnualCalendar({ agents, shifts, rules, absences = [] }: AnnualCalendarProps) {
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedAgentId, setSelectedAgentId] = useState<string>("all");
  const [selectedDateDetails, setSelectedDateDetails] = useState<string | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<"senegal" | "france">("senegal");

  // Get holidays mapping for current year and country
  const holidaysMap = useMemo(() => {
    if (selectedCountry === "senegal") {
      return getSenegalHolidaysWithNames(selectedYear);
    }
    return getFrenchHolidaysWithNames(selectedYear);
  }, [selectedYear, selectedCountry]);

  // Aggregate stats & search lookup maps
  const { shiftsByDate, absencesByDate, stats } = useMemo(() => {
    const shiftsMap: Record<string, Shift[]> = {};
    const absencesMap: Record<string, { absence: Absence; agent: Agent }[]> = {};
    
    // Process shifts
    shifts.forEach((shift) => {
      if (shift.date.startsWith(selectedYear.toString())) {
        if (!shiftsMap[shift.date]) {
          shiftsMap[shift.date] = [];
        }
        shiftsMap[shift.date].push(shift);
      }
    });

    // Process absences
    absences.forEach((abs) => {
      const agent = agents.find(a => a.id === abs.agentId);
      if (!agent) return;
      
      // Map every date in range
      let current = new Date(abs.startDate);
      const end = new Date(abs.endDate);
      
      // Limit to max safety loop to avoid infinite execution on bad date inputs
      let iterations = 0;
      while (current <= end && iterations < 366) {
        iterations++;
        const dateStr = current.toISOString().split("T")[0];
        if (dateStr.startsWith(selectedYear.toString())) {
          if (!absencesMap[dateStr]) {
            absencesMap[dateStr] = [];
          }
          absencesMap[dateStr].push({ absence: abs, agent });
        }
        current.setDate(current.getDate() + 1);
      }
    });

    // Calculate Summary Stats
    let totalWorkedDays = 0;
    let totalWorkedHours = 0;
    let totalHolidaysWorked = 0;
    let totalAbsenceDays = 0;
    const absenceBreakdown: Record<string, number> = {
      "Congé Payé": 0,
      "RTT": 0,
      "Maladie": 0,
      "Formation": 0,
      "Absence Exceptionnelle": 0,
      "Autre": 0
    };

    if (selectedAgentId === "all") {
      // Calculate general aggregate metrics
      shifts.forEach(s => {
        if (s.date.startsWith(selectedYear.toString())) {
          totalWorkedDays++;
          const agent = agents.find(a => a.id === s.agentId);
          if (agent) {
            totalWorkedHours += calculateShift(s, agent, rules).netHours;
            if (holidaysMap[s.date]) {
              totalHolidaysWorked++;
            }
          }
        }
      });

      // Calculate total approved absence days
      absences.forEach(abs => {
        if (abs.status === "Approuvé") {
          let current = new Date(abs.startDate);
          const end = new Date(abs.endDate);
          let count = 0;
          while (current <= end) {
            const dateStr = current.toISOString().split("T")[0];
            if (dateStr.startsWith(selectedYear.toString())) {
              count++;
            }
            current.setDate(current.getDate() + 1);
          }
          totalAbsenceDays += count;
          absenceBreakdown[abs.type] = (absenceBreakdown[abs.type] || 0) + count;
        }
      });
    } else {
      // Specific agent stats
      shifts.forEach(s => {
        if (s.agentId === selectedAgentId && s.date.startsWith(selectedYear.toString())) {
          totalWorkedDays++;
          const agent = agents.find(a => a.id === s.agentId);
          if (agent) {
            totalWorkedHours += calculateShift(s, agent, rules).netHours;
            if (holidaysMap[s.date]) {
              totalHolidaysWorked++;
            }
          }
        }
      });

      absences.forEach(abs => {
        if (abs.agentId === selectedAgentId && abs.status === "Approuvé") {
          let current = new Date(abs.startDate);
          const end = new Date(abs.endDate);
          let count = 0;
          while (current <= end) {
            const dateStr = current.toISOString().split("T")[0];
            if (dateStr.startsWith(selectedYear.toString())) {
              count++;
            }
            current.setDate(current.getDate() + 1);
          }
          totalAbsenceDays += count;
          absenceBreakdown[abs.type] = (absenceBreakdown[abs.type] || 0) + count;
        }
      });
    }

    return {
      shiftsByDate: shiftsMap,
      absencesByDate: absencesMap,
      stats: {
        totalWorkedDays,
        totalWorkedHours: Math.round(totalWorkedHours * 10) / 10,
        totalHolidaysWorked,
        totalAbsenceDays,
        absenceBreakdown
      }
    };
  }, [shifts, absences, agents, selectedYear, selectedAgentId, rules, holidaysMap]);

  // Determine if today is current date
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);

  // Helper to generate calendar days matrix for a month
  const getMonthDays = (monthIndex: number) => {
    const daysInMonth = new Date(selectedYear, monthIndex + 1, 0).getDate();
    const firstDayIndex = new Date(selectedYear, monthIndex, 1).getDay(); // 0 is Sunday, 1 is Monday
    
    // Shift index so Monday is 0, Sunday is 6
    const frenchFirstDayIndex = (firstDayIndex + 6) % 7;
    
    const days: { dateStr: string; dayNum: number; isPadding: boolean }[] = [];
    
    // Add padding days for previous month
    for (let i = 0; i < frenchFirstDayIndex; i++) {
      days.push({ dateStr: "", dayNum: 0, isPadding: true });
    }
    
    // Add real days of month
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${selectedYear}-${String(monthIndex + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({ dateStr, dayNum: d, isPadding: false });
    }
    
    return days;
  };

  // Check details of the currently selected day
  const activeDayDetails = useMemo(() => {
    if (!selectedDateDetails) return null;
    const dateStr = selectedDateDetails;
    
    const dayShifts = (shiftsByDate[dateStr] || []).filter(
      s => selectedAgentId === "all" || s.agentId === selectedAgentId
    );
    const dayAbsences = (absencesByDate[dateStr] || []).filter(
      item => selectedAgentId === "all" || item.absence.agentId === selectedAgentId
    );
    const dayHoliday = holidaysMap[dateStr] || null;
    const isSundayDay = new Date(dateStr).getDay() === 0;

    return {
      dateStr,
      formattedDate: new Date(dateStr).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
      shifts: dayShifts.map(s => {
        const agent = agents.find(a => a.id === s.agentId);
        const calc = agent ? calculateShift(s, agent, rules) : null;
        return { shift: s, agent, calc };
      }),
      absences: dayAbsences,
      holiday: dayHoliday,
      isSunday: isSundayDay
    };
  }, [selectedDateDetails, shiftsByDate, absencesByDate, holidaysMap, selectedAgentId, agents, rules]);

  // Specific cell styling and analysis depending on filters
  const getCellClassesAndMeta = (dateStr: string) => {
    if (!dateStr) return { classes: "opacity-0 pointer-events-none", badge: null, tooltip: "" };
    
    const isHoliday = !!holidaysMap[dateStr];
    const isToday = dateStr === todayStr;
    const isWeekend = new Date(dateStr).getDay() === 0 || new Date(dateStr).getDay() === 6;
    
    // Filter shifts of this date for the selected agent
    const dateShifts = (shiftsByDate[dateStr] || []).filter(
      s => selectedAgentId === "all" || s.agentId === selectedAgentId
    );
    
    // Filter absences of this date for the selected agent
    const dateAbs = (absencesByDate[dateStr] || []).filter(
      item => selectedAgentId === "all" || item.absence.agentId === selectedAgentId
    );

    const worked = dateShifts.length > 0;
    const hasApprovedAbsence = dateAbs.some(a => a.absence.status === "Approuvé");
    const hasPendingAbsence = dateAbs.some(a => a.absence.status === "En attente");

    let classes = "transition-all relative group cursor-pointer border rounded-md h-8 w-8 flex flex-col items-center justify-center text-xs font-semibold ";
    let tooltip = "";
    let indicatorColor = "";

    if (isToday) {
      classes += "ring-2 ring-indigo-500 font-bold ";
    }

    if (worked) {
      classes += "bg-indigo-600/35 border-indigo-500 text-indigo-200 hover:bg-indigo-600/50 ";
      if (selectedAgentId === "all") {
        tooltip += `${dateShifts.length} agent(s) planifié(s). `;
      } else {
        const s = dateShifts[0];
        tooltip += `Travail : ${s.startTime} - ${s.endTime}. `;
      }
    } else if (hasApprovedAbsence) {
      const type = dateAbs.find(a => a.absence.status === "Approuvé")?.absence.type || "Absence";
      classes += "bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20 ";
      tooltip += `${type} (Approuvé). `;
    } else if (hasPendingAbsence) {
      classes += "bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20 ";
      tooltip += `Absence en attente de validation. `;
    } else if (isHoliday) {
      classes += "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 ";
      tooltip += `${holidaysMap[dateStr]} (Férié). `;
    } else if (isWeekend) {
      classes += "bg-[#161d30]/30 border-[#1e293b]/50 text-slate-400 hover:bg-[#161d30]/50 ";
    } else {
      classes += "bg-[#0b0f19] border-slate-800/60 text-slate-300 hover:bg-slate-800/40 hover:border-slate-700 ";
    }

    // Small dot indicator color
    if (worked && isHoliday) {
      indicatorColor = "bg-rose-400"; // holiday worked
    } else if (worked) {
      indicatorColor = "bg-indigo-400";
    } else if (hasApprovedAbsence) {
      indicatorColor = "bg-rose-500";
    } else if (hasPendingAbsence) {
      indicatorColor = "bg-amber-400";
    } else if (isHoliday) {
      indicatorColor = "bg-emerald-400";
    }

    return {
      classes,
      tooltip: tooltip || (isHoliday ? holidaysMap[dateStr] : isWeekend ? "Week-end" : "Jour régulier"),
      indicatorColor,
      isHoliday,
      isWeekend,
      worked,
      hasApprovedAbsence,
      hasPendingAbsence
    };
  };

  return (
    <div className="space-y-6">
      
      {/* Filters & Control bar */}
      <div className="bg-[#0b0f19] border border-slate-800 p-6 rounded-2xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20 shadow-inner">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
              Calendrier Annuel Global
              <span className="text-[10px] font-mono bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-full uppercase border border-indigo-500/20">
                Vue 360°
              </span>
            </h3>
            <p className="text-slate-400 text-xs mt-0.5">
              Suivi unifié de la charge de travail, des jours fériés légaux et des congés approuvés ou en attente.
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Country selector */}
          <div className="relative">
            <select
              value={selectedCountry}
              onChange={(e) => {
                setSelectedCountry(e.target.value as "senegal" | "france");
                setSelectedDateDetails(null);
              }}
              className="appearance-none bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 pr-10 text-xs text-slate-300 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer font-semibold"
            >
              <option value="senegal">🇸🇳 Sénégal (Fériés Locaux)</option>
              <option value="france">🇫🇷 France (Fériés Métropole)</option>
            </select>
            <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none text-slate-500">
              <ChevronRight className="w-4 h-4 rotate-90" />
            </div>
          </div>

          {/* Year selector */}
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <button 
              onClick={() => setSelectedYear(prev => prev - 1)}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800/60 transition-all cursor-pointer"
              title="Année précédente"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-sm font-bold text-slate-200 font-mono tracking-widest bg-[#030712] py-1">
              {selectedYear}
            </span>
            <button 
              onClick={() => setSelectedYear(prev => prev + 1)}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800/60 transition-all cursor-pointer"
              title="Année suivante"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Agent selector */}
          <div className="relative">
            <select
              value={selectedAgentId}
              onChange={(e) => {
                setSelectedAgentId(e.target.value);
                setSelectedDateDetails(null);
              }}
              className="appearance-none bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 pr-10 text-xs text-slate-300 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
            >
              <option value="all">👥 Tous les agents réunis</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  👤 {agent.name} ({agent.role})
                </option>
              ))}
            </select>
            <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none text-slate-500">
              <ChevronRight className="w-4 h-4 rotate-90" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid + Stats Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        
        {/* Calendar Grid (3 columns in xl) */}
        <div className="xl:col-span-3 space-y-6">
          
          {/* Color-Coding Legend */}
          <div className="bg-[#0b0f19] border border-slate-800/80 p-4 rounded-xl flex flex-wrap gap-4 items-center justify-between text-xs">
            <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">Légende :</span>
            <div className="flex flex-wrap gap-4">
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-indigo-600/40 border border-indigo-500" />
                <span className="text-slate-300">Shift / Jour travaillé</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-rose-500/15 border border-rose-500/30" />
                <span className="text-slate-300">Congé Validé</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-amber-500/10 border border-amber-500/30" />
                <span className="text-slate-300">Absence en attente</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-emerald-500/10 border border-emerald-500/30" />
                <span className="text-slate-300">Jour Férié ({selectedCountry === "senegal" ? "Sénégal" : "France"})</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-[#161d30]/45 border border-[#1e293b]/50" />
                <span className="text-slate-400">Week-end (Sa / Di)</span>
              </span>
            </div>
          </div>

          {/* 12 Months layout (Bento Grid) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {MONTHS_FR.map((monthName, mIndex) => {
              const monthDays = getMonthDays(mIndex);
              return (
                <div key={monthName} className="bg-[#0b0f19] border border-slate-800 p-4 rounded-xl shadow-md flex flex-col justify-between">
                  {/* Month header */}
                  <div className="border-b border-slate-800 pb-2 mb-3 flex justify-between items-center">
                    <h4 className="font-display font-bold text-sm text-slate-200">
                      {monthName}
                    </h4>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {String(mIndex + 1).padStart(2, "0")}/{selectedYear}
                    </span>
                  </div>

                  {/* Month Grid */}
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {/* Days Header */}
                    {DAYS_HEADER_FR.map(dHeader => (
                      <span key={dHeader} className="text-[10px] text-slate-500 font-semibold py-1">
                        {dHeader}
                      </span>
                    ))}

                    {/* Month Cells */}
                    {monthDays.map((cell, cIndex) => {
                      const { classes, tooltip, indicatorColor } = getCellClassesAndMeta(cell.dateStr);
                      return (
                        <div
                          key={cIndex}
                          className={classes}
                          onClick={() => cell.dateStr && setSelectedDateDetails(cell.dateStr)}
                          title={tooltip}
                        >
                          {!cell.isPadding && (
                            <>
                              {/* Day number */}
                              <span className="z-10 font-mono text-[11px]">{cell.dayNum}</span>
                              
                              {/* Tiny dot indicator */}
                              {indicatorColor && (
                                <span className={`absolute bottom-1 w-1 h-1 rounded-full ${indicatorColor}`} />
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar Panel for Stats & Day details */}
        <div className="space-y-6">
          
          {/* Quick Metrics Widget */}
          <div className="bg-[#0b0f19] border border-slate-800 p-5 rounded-2xl shadow-lg space-y-4">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-display flex items-center gap-1.5 pb-2.5 border-b border-slate-800/80">
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              Statistiques Annuelles ({selectedYear})
            </h4>

            {/* Target Header */}
            <div className="bg-[#030712]/50 p-3 rounded-xl border border-slate-800/80 text-xs">
              <span className="text-slate-400 font-semibold block">Cible d'analyse :</span>
              <span className="text-indigo-400 font-bold text-sm mt-0.5 block truncate">
                {selectedAgentId === "all" ? "👥 Tous les agents cumulés" : `👤 ${agents.find(a => a.id === selectedAgentId)?.name}`}
              </span>
            </div>

            {/* Shift hours Worked */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-900/60 p-3 rounded-xl border border-slate-800">
                <span className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block">Jours travaillés</span>
                <span className="text-xl font-display font-bold text-slate-200 mt-1 block font-mono">
                  {stats.totalWorkedDays} j
                </span>
              </div>
              <div className="bg-slate-900/60 p-3 rounded-xl border border-slate-800">
                <span className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block">Heures nettes</span>
                <span className="text-xl font-display font-bold text-indigo-400 mt-1 block font-mono">
                  {stats.totalWorkedHours}h
                </span>
              </div>
            </div>

            {/* Holiday worked count */}
            <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800 flex justify-between items-center text-xs">
              <div>
                <span className="text-slate-400 block font-semibold">Fériés travaillés :</span>
                <span className="text-[10px] text-slate-500 block">Majorations adaptées</span>
              </div>
              <span className="font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20 text-sm">
                {stats.totalHolidaysWorked}
              </span>
            </div>

            {/* Total Absences Widget */}
            <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 space-y-3">
              <div className="flex justify-between items-center text-xs">
                <div>
                  <span className="text-slate-400 font-semibold block">Congés approuvés :</span>
                  <span className="text-[10px] text-slate-500 block">Jours calendaires</span>
                </div>
                <span className="font-mono font-bold text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-lg border border-rose-500/20 text-sm">
                  {stats.totalAbsenceDays} j
                </span>
              </div>

              {stats.totalAbsenceDays > 0 && (
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  <p className="text-[9px] text-slate-500 uppercase tracking-wider font-semibold">Répartition des congés :</p>
                  <div className="grid grid-cols-2 gap-1 text-[10px] font-mono text-slate-400">
                    {Object.entries(stats.absenceBreakdown).map(([type, count]) => {
                      if (count === 0) return null;
                      return (
                        <div key={type} className="flex justify-between p-1 bg-[#030712]/40 rounded border border-slate-900">
                          <span className="truncate max-w-[80px]" title={type}>{type}</span>
                          <span className="text-slate-200 font-bold">{count}j</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Day Detail Widget */}
          <div className="bg-[#0b0f19] border border-slate-800 p-5 rounded-2xl shadow-lg space-y-4">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-display flex items-center gap-1.5 pb-2.5 border-b border-slate-800/80">
              <Info className="w-4 h-4 text-indigo-400" />
              Détails du Jour Sélectionné
            </h4>

            {!activeDayDetails ? (
              <div className="p-4 text-center text-slate-500 border border-dashed border-slate-800 rounded-xl bg-[#030712]/20">
                <HelpCircle className="w-8 h-8 mx-auto stroke-1 mb-2 text-slate-600" />
                <p className="text-xs">Cliquez sur un jour de la grille pour afficher les plannings et détails d'absences.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Date stamp */}
                <div>
                  <p className="text-xs font-bold text-indigo-400 capitalize">{activeDayDetails.formattedDate}</p>
                  <p className="text-[10px] text-slate-500 font-mono mt-0.5">{activeDayDetails.dateStr}</p>
                </div>

                {/* French public holiday highlight */}
                {activeDayDetails.holiday && (
                  <div className="bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-xl flex items-start gap-2.5 text-xs text-emerald-400">
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">🎉 Jour Férié Officiel</p>
                      <p className="text-[11px] opacity-90 mt-0.5">{activeDayDetails.holiday}</p>
                    </div>
                  </div>
                )}

                {/* Sunday indicator */}
                {activeDayDetails.isSunday && (
                  <div className="bg-indigo-500/5 border border-indigo-500/10 p-2.5 rounded-xl flex items-start gap-2 text-xs text-indigo-400">
                    <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">📅 Dimanche chômé/majoré</p>
                    </div>
                  </div>
                )}

                {/* Day Shifts */}
                <div className="space-y-2">
                  <p className="text-[9px] text-slate-500 uppercase tracking-wider font-bold">⏱️ Plannings enregistrés :</p>
                  
                  {activeDayDetails.shifts.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">Aucun shift planifié.</p>
                  ) : (
                    <div className="space-y-2">
                      {activeDayDetails.shifts.map(({ shift, agent, calc }) => (
                        <div key={shift.id} className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 text-xs">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-slate-200">{agent?.name || "Agent inconnu"}</span>
                            <span className="text-[10px] text-indigo-400 font-mono">{shift.startTime} - {shift.endTime}</span>
                          </div>
                          {calc && (
                            <div className="mt-1.5 pt-1.5 border-t border-slate-800/60 flex justify-between text-[10px] text-slate-400">
                              <span>Total : <strong className="text-slate-300 font-mono">{calc.netHours}h</strong></span>
                              {calc.nightHours > 0 && <span className="text-amber-400">Nuit : {calc.nightHours}h</span>}
                              {calc.overtimeHours > 0 && <span className="text-orange-400">Sup : {calc.overtimeHours}h</span>}
                            </div>
                          )}
                          {shift.notes && (
                            <p className="text-[9px] text-slate-500 mt-1 italic border-l border-slate-700 pl-1.5">
                              "{shift.notes}"
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Day Absences */}
                <div className="space-y-2 pt-2 border-t border-slate-800/60">
                  <p className="text-[9px] text-slate-500 uppercase tracking-wider font-bold">🌴 Absences de l'équipe :</p>
                  
                  {activeDayDetails.absences.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">Aucune absence ce jour.</p>
                  ) : (
                    <div className="space-y-2">
                      {activeDayDetails.absences.map(({ absence, agent }) => (
                        <div key={absence.id} className={`p-2.5 rounded-xl border text-xs ${
                          absence.status === "Approuvé"
                            ? "bg-rose-500/10 border-rose-500/20 text-rose-300"
                            : "bg-amber-500/10 border-amber-500/20 text-amber-300"
                        }`}>
                          <div className="flex justify-between items-center">
                            <span className="font-bold">{agent?.name}</span>
                            <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-[#030712] border border-slate-800">
                              {absence.type}
                            </span>
                          </div>
                          <div className="mt-1 flex justify-between items-center text-[10px] opacity-90">
                            <span>Statut : <strong>{absence.status}</strong></span>
                            <span>Du {new Date(absence.startDate).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} au {new Date(absence.endDate).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>
                          </div>
                          {absence.notes && (
                            <p className="text-[9px] mt-1 italic opacity-75">
                              "{absence.notes}"
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
