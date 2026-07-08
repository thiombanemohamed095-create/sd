import React, { useState } from "react";
import { Agent, Shift, WorkRules, Absence } from "../types";
import { calculateShift, isFrenchHoliday } from "../utils/calculations";
import { Calendar, Clock, Plus, Trash2, Tag, CalendarDays, Filter, RefreshCw, Moon, Sun, AlertTriangle } from "lucide-react";

interface ShiftLoggerProps {
  shifts: Shift[];
  agents: Agent[];
  rules: WorkRules;
  absences?: Absence[];
  onAddShift: (shift: Shift) => void;
  onDeleteShift: (id: string) => void;
}

export default function ShiftLogger({ shifts, agents, rules, absences = [], onAddShift, onDeleteShift }: ShiftLoggerProps) {
  const [agentId, setAgentId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");
  const [breakMinutes, setBreakMinutes] = useState(60);
  const [isHoliday, setIsHoliday] = useState(false);
  const [notes, setNotes] = useState("");

  // Automatically check/uncheck isHoliday based on the date
  React.useEffect(() => {
    setIsHoliday(isFrenchHoliday(date));
  }, [date]);

  // Filtering states
  const [filterAgentId, setFilterAgentId] = useState("all");

  // Presets
  const applyPreset = (start: string, end: string, brk: number) => {
    setStartTime(start);
    setEndTime(end);
    setBreakMinutes(brk);
  };

  // Check if agent has registered absence/leave on the selected date
  const dateAbsence = React.useMemo(() => {
    if (!agentId || !date || !absences) return null;
    return absences.find(
      (abs) =>
        abs.agentId === agentId &&
        date >= abs.startDate &&
        date <= abs.endDate
    );
  }, [agentId, date, absences]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentId) {
      alert("Veuillez sélectionner un agent.");
      return;
    }

    const newShift: Shift = {
      id: Date.now().toString(),
      agentId,
      date,
      startTime,
      endTime,
      breakMinutes,
      isHoliday,
      notes: notes.trim() || undefined,
    };

    onAddShift(newShift);
    setNotes("");
  };

  // Pre-select first agent if available
  React.useEffect(() => {
    if (agents.length > 0 && !agentId) {
      setAgentId(agents[0].id);
    }
  }, [agents, agentId]);

  // Filter & Sort shifts
  const filteredShifts = shifts
    .filter((s) => filterAgentId === "all" || s.agentId === filterAgentId)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="shifts-panel">
      
      {/* Logger Form */}
      <div className="lg:col-span-1 space-y-4">
        <div className="bg-[#0b0f19] p-6 rounded-2xl border border-slate-800 shadow-lg space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <Calendar className="w-5 h-5 text-indigo-400" />
            <h3 className="font-display font-bold text-white">Planifier une Vacation</h3>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Agent / Collaborateur</label>
              <select
                required
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2.5 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm"
              >
                <option value="" disabled className="bg-[#030712]">-- Sélectionner un Agent --</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id} className="bg-[#030712]">{a.name} ({a.role})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Date de la Vacation</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm"
              />
              {isFrenchHoliday(date) && (
                <div className="mt-1.5 flex items-center gap-1.5 px-2 py-1 bg-amber-500/10 border border-amber-500/20 rounded-lg text-[11px] text-amber-400 font-medium">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                  Jour férié officiel détecté automatiquement !
                </div>
              )}
            </div>

            {/* Presets buttons */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Presets Rapides</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => applyPreset("08:00", "17:00", 60)}
                  className="flex items-center gap-1 text-[11px] font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 px-2.5 py-1.5 rounded-lg border border-indigo-500/25 transition-colors cursor-pointer"
                >
                  <Sun className="w-3 h-3" />
                  Jour (8h-17h)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("21:00", "06:00", 60)}
                  className="flex items-center gap-1 text-[11px] font-semibold bg-violet-500/10 hover:bg-violet-500/20 text-violet-300 px-2.5 py-1.5 rounded-lg border border-violet-500/25 transition-colors cursor-pointer"
                >
                  <Moon className="w-3 h-3" />
                  Nuit (21h-6h)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("07:00", "19:00", 60)}
                  className="flex items-center gap-1 text-[11px] font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 px-2.5 py-1.5 rounded-lg border border-emerald-500/25 transition-colors cursor-pointer"
                >
                  12h Jour
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("19:00", "07:00", 60)}
                  className="flex items-center gap-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg border border-slate-700 transition-colors cursor-pointer"
                >
                  12h Nuit
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Heure Début</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Heure Fin</label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Pause Fixe</label>
                <div className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-slate-400 text-xs h-[38px] flex items-center gap-1.5 font-sans">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  <span>14h - 15h (1h auto)</span>
                </div>
              </div>

              <div className="flex items-center pt-6">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isHoliday}
                    onChange={(e) => setIsHoliday(e.target.checked)}
                    className="w-4 h-4 rounded-md border-slate-800 bg-[#030712] text-indigo-600 focus:ring-indigo-500/20"
                  />
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Jour Férié</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Notes ou Site (Optionnel)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Site B - Entrepôt"
                className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm placeholder:text-slate-600"
              />
            </div>

            {dateAbsence && (
              <div className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                dateAbsence.status === "Approuvé"
                  ? "bg-rose-500/10 border-rose-500/30 text-rose-400 animate-pulse"
                  : "bg-amber-500/10 border-amber-500/30 text-amber-400"
              }`}>
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {dateAbsence.status === "Approuvé"
                      ? "⚠️ Agent absent ce jour !"
                      : "⏳ Absence en attente détectée !"}
                  </p>
                  <p className="mt-0.5 opacity-90 text-[11px]">
                    Cet agent a un motif de type <strong className="underline">{dateAbsence.type}</strong> ({dateAbsence.status.toLowerCase()}) du {new Date(dateAbsence.startDate).toLocaleDateString("fr-FR")} au {new Date(dateAbsence.endDate).toLocaleDateString("fr-FR")}.
                  </p>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-4 rounded-xl text-sm shadow-md transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ajouter au planning
            </button>
          </form>
        </div>
      </div>

      {/* Shifts History / Table */}
      <div className="lg:col-span-2 space-y-4">
        <div className="bg-[#0b0f19] p-6 rounded-2xl border border-slate-800 shadow-lg space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-indigo-400" />
              <h3 className="font-display font-bold text-white">Historique des Plannings</h3>
            </div>
            {/* Filter controls */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Filter className="w-4 h-4 text-slate-500" />
              <select
                value={filterAgentId}
                onChange={(e) => setFilterAgentId(e.target.value)}
                className="bg-[#030712] border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="all" className="bg-[#030712]">Tous les agents</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id} className="bg-[#030712]">{a.name}</option>
                ))}
              </select>
            </div>
          </div>

          {filteredShifts.length === 0 ? (
            <div className="py-16 text-center text-slate-500">
              <Calendar className="w-12 h-12 mx-auto stroke-1 text-slate-600 mb-3" />
              <p className="text-base font-semibold text-slate-300">Aucune vacation enregistrée</p>
              <p className="text-sm text-slate-500 mt-1">Remplissez le formulaire de gauche pour ajouter un horaire.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredShifts.map((shift) => {
                const agent = agents.find((a) => a.id === shift.agentId);
                if (!agent) return null;

                const calc = calculateShift(shift, agent, rules);

                return (
                  <div key={shift.id} className="p-4 bg-[#0e1424] border border-slate-800/80 rounded-xl hover:border-slate-700 transition-colors flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    {/* Shift core details */}
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-200 text-sm">{agent.name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-900 text-slate-400 border border-slate-800">
                          {agent.role}
                        </span>
                        {shift.isHoliday && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
                            Jour Férié
                          </span>
                        )}
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                          {new Date(shift.date).toLocaleDateString("fr-FR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
                        </span>
                        <span className="flex items-center gap-1 font-mono">
                          <Clock className="w-3.5 h-3.5 text-emerald-400" />
                          {shift.startTime} - {shift.endTime} (Pause {calc.breakHours.toFixed(1)}h)
                        </span>
                        {shift.notes && (
                          <span className="flex items-center gap-1 font-sans text-slate-300 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                            <Tag className="w-3 h-3 text-slate-500" />
                            {shift.notes}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Calculated Metrics */}
                    <div className="flex items-center justify-between w-full md:w-auto gap-4 border-t border-slate-800/60 pt-2.5 md:pt-0 md:border-t-0">
                      <div className="flex gap-4">
                        <div className="text-center md:text-right">
                          <span className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider">Heures Nettes</span>
                          <span className="text-sm font-mono font-bold text-slate-200">{calc.netHours.toFixed(1)} h</span>
                        </div>
                        {calc.nightHours > 0 && (
                          <div className="text-center md:text-right">
                            <span className="block text-[10px] uppercase font-bold text-indigo-400 tracking-wider">Dont Nuit</span>
                            <span className="text-sm font-mono font-bold text-indigo-300">{calc.nightHours.toFixed(1)} h</span>
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => onDeleteShift(shift.id)}
                        className="p-2 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-rose-950/20 transition-colors cursor-pointer"
                        title="Supprimer la vacation"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
