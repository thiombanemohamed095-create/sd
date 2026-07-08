import React, { useState, useMemo } from "react";
import { Agent, Absence } from "../types";
import { 
  Calendar, 
  Plus, 
  Trash2, 
  Edit2, 
  Check, 
  X, 
  Clock, 
  User, 
  FileText, 
  Filter, 
  ChevronLeft, 
  ChevronRight, 
  Info, 
  CalendarDays, 
  AlertCircle,
  Briefcase,
  Sliders,
  CheckCircle2,
  XCircle,
  FileSpreadsheet
} from "lucide-react";

interface AbsenceManagerProps {
  agents: Agent[];
  absences: Absence[];
  onAddAbsence: (newAbsence: Absence) => void;
  onUpdateAbsence: (updatedAbsence: Absence) => void;
  onDeleteAbsence: (id: string) => void;
}

export default function AbsenceManager({
  agents,
  absences,
  onAddAbsence,
  onUpdateAbsence,
  onDeleteAbsence
}: AbsenceManagerProps) {
  // Navigation states for the visual calendar
  const [currentDate, setCurrentDate] = useState<Date>(new Date(2026, 6, 1)); // Default to July 2026 to match shifts
  
  // Form states
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");
  const [absenceType, setAbsenceType] = useState<Absence["type"]>("Congé Payé");
  const [startDate, setStartDate] = useState<string>("2026-07-01");
  const [endDate, setEndDate] = useState<string>("2026-07-01");
  const [absenceStatus, setAbsenceStatus] = useState<Absence["status"]>("En attente");
  const [notes, setNotes] = useState<string>("");
  const [formError, setFormError] = useState<string>("");
  const [formSuccess, setFormSuccess] = useState<string>("");

  // Filter states
  const [filterAgentId, setFilterAgentId] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Get days in a month helper
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed

  const monthNames = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
  ];

  const daysInMonth = useMemo(() => {
    return new Date(year, month + 1, 0).getDate();
  }, [year, month]);

  const firstDayIndex = useMemo(() => {
    // Get the day index of the first of the month (0 for Sunday, 1 for Monday...)
    // Let's normalize it to 0 for Monday, 6 for Sunday
    const day = new Date(year, month, 1).getDay();
    return day === 0 ? 6 : day - 1;
  }, [year, month]);

  // Handle month changes
  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const setTodayMonth = () => {
    const today = new Date();
    setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1));
  };

  // Helper: check if a specific date (YYYY-MM-DD) falls within an absence range
  const getAbsencesForDate = (dateStr: string) => {
    return absences.filter(abs => {
      return dateStr >= abs.startDate && dateStr <= abs.endDate;
    });
  };

  // Helper: color configuration for absence types
  const getTypeStyles = (type: Absence["type"]) => {
    switch (type) {
      case "Congé Payé":
        return {
          bg: "bg-emerald-500/10 hover:bg-emerald-500/15",
          text: "text-emerald-400",
          border: "border-emerald-500/20",
          pillBg: "bg-emerald-500",
          textColor: "emerald"
        };
      case "Maladie":
        return {
          bg: "bg-rose-500/10 hover:bg-rose-500/15",
          text: "text-rose-400",
          border: "border-rose-500/20",
          pillBg: "bg-rose-500",
          textColor: "rose"
        };
      case "RTT":
        return {
          bg: "bg-amber-500/10 hover:bg-amber-500/15",
          text: "text-amber-400",
          border: "border-amber-500/20",
          pillBg: "bg-amber-500",
          textColor: "amber"
        };
      case "Formation":
        return {
          bg: "bg-sky-500/10 hover:bg-sky-500/15",
          text: "text-sky-400",
          border: "border-sky-500/20",
          pillBg: "bg-sky-500",
          textColor: "sky"
        };
      case "Absence Exceptionnelle":
        return {
          bg: "bg-purple-500/10 hover:bg-purple-500/15",
          text: "text-purple-400",
          border: "border-purple-500/20",
          pillBg: "bg-purple-500",
          textColor: "purple"
        };
      default:
        return {
          bg: "bg-slate-500/10 hover:bg-slate-500/15",
          text: "text-slate-400",
          border: "border-slate-800",
          pillBg: "bg-slate-500",
          textColor: "slate"
        };
    }
  };

  const getStatusStyles = (status: Absence["status"]) => {
    switch (status) {
      case "Approuvé":
        return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
      case "Refusé":
        return "bg-rose-500/20 text-rose-400 border-rose-500/30";
      default:
        return "bg-amber-500/20 text-amber-400 border-amber-500/30";
    }
  };

  // Submit Handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!selectedAgentId) {
      setFormError("Veuillez sélectionner un agent.");
      return;
    }

    if (!startDate || !endDate) {
      setFormError("Veuillez saisir une date de début et de fin.");
      return;
    }

    if (new Date(startDate) > new Date(endDate)) {
      setFormError("La date de début doit être antérieure ou égale à la date de fin.");
      return;
    }

    const absenceData: Absence = {
      id: isEditing && editingId ? editingId : `absence-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      agentId: selectedAgentId,
      type: absenceType,
      startDate,
      endDate,
      status: absenceStatus,
      notes: notes.trim()
    };

    if (isEditing) {
      onUpdateAbsence(absenceData);
      setFormSuccess("L'absence a bien été modifiée.");
    } else {
      onAddAbsence(absenceData);
      setFormSuccess("L'absence a été enregistrée avec succès.");
    }

    // Reset Form
    resetForm();

    setTimeout(() => {
      setFormSuccess("");
    }, 4000);
  };

  const handleEditClick = (abs: Absence) => {
    setIsEditing(true);
    setEditingId(abs.id);
    setSelectedAgentId(abs.agentId);
    setAbsenceType(abs.type);
    setStartDate(abs.startDate);
    setEndDate(abs.endDate);
    setAbsenceStatus(abs.status);
    setNotes(abs.notes || "");
    setFormError("");
    
    // Smooth scroll to form
    const element = document.getElementById("absence-form-panel");
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  const resetForm = () => {
    setIsEditing(false);
    setEditingId(null);
    setAbsenceType("Congé Payé");
    setAbsenceStatus("En attente");
    setNotes("");
    setFormError("");
  };

  // Quick action: quick status update
  const handleQuickStatus = (abs: Absence, newStatus: Absence["status"]) => {
    onUpdateAbsence({
      ...abs,
      status: newStatus
    });
  };

  // Filter & Search absences
  const filteredAbsences = useMemo(() => {
    return absences.filter(abs => {
      // Agent filter
      if (filterAgentId !== "all" && abs.agentId !== filterAgentId) return false;
      // Type filter
      if (filterType !== "all" && abs.type !== filterType) return false;
      // Status filter
      if (filterStatus !== "all" && abs.status !== filterStatus) return false;
      
      // Search text filter
      if (searchQuery) {
        const agentName = agents.find(a => a.id === abs.agentId)?.name || "";
        const query = searchQuery.toLowerCase();
        const typeMatch = abs.type.toLowerCase().includes(query);
        const agentMatch = agentName.toLowerCase().includes(query);
        const noteMatch = abs.notes?.toLowerCase().includes(query) || false;
        return typeMatch || agentMatch || noteMatch;
      }

      return true;
    });
  }, [absences, filterAgentId, filterType, filterStatus, searchQuery, agents]);

  // Render Calendar Grid Days
  const calendarCells = useMemo(() => {
    const cells = [];
    
    // Previous month empty/padded days
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push({
        day: null,
        dateString: "",
        isWeekend: false
      });
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const dayStr = day.toString().padStart(2, "0");
      const monthStr = (month + 1).toString().padStart(2, "0");
      const dateString = `${year}-${monthStr}-${dayStr}`;
      
      const dayOfWeek = new Date(year, month, day).getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // Sunday or Saturday

      cells.push({
        day,
        dateString,
        isWeekend
      });
    }

    return cells;
  }, [year, month, daysInMonth, firstDayIndex]);

  // Click on a calendar day to pre-fill start and end date
  const handleDayClick = (dateStr: string) => {
    if (!dateStr) return;
    setStartDate(dateStr);
    setEndDate(dateStr);
    setFormError("");
    setFormSuccess("");
    
    // If agent is not chosen, auto select the first agent if available
    if (!selectedAgentId && agents.length > 0) {
      setSelectedAgentId(agents[0].id);
    }

    const element = document.getElementById("absence-form-panel");
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Helper: Download Absences Report as CSV
  const handleDownloadCSV = () => {
    const headers = ["Agent", "Type d'absence", "Date Début", "Date Fin", "Statut", "Commentaire"];
    const rows = filteredAbsences.map(abs => {
      const agentName = agents.find(a => a.id === abs.agentId)?.name || "Inconnu";
      return [
        agentName,
        abs.type,
        abs.startDate,
        abs.endDate,
        abs.status,
        abs.notes || ""
      ];
    });

    const csvContent = "\uFEFF" + [
      headers.join(";"),
      ...rows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(";"))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `planning_conges_absences_${year}_${month + 1}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      
      {/* Title section with quick numbers */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-[#0b0f19] p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div className="flex items-start gap-3.5">
          <div className="bg-amber-500/10 text-amber-400 p-2.5 rounded-xl border border-amber-500/30">
            <CalendarDays className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-display font-bold text-white tracking-tight">
              Gestion des Congés & Absences
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Pilotez les périodes d'indisponibilité, visualisez le calendrier d'équipe et validez les demandes d'absences.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 self-stretch sm:self-auto">
          <div className="bg-[#030712] border border-slate-800/80 px-4 py-2.5 rounded-xl flex flex-col justify-between min-w-[100px]">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">En attente</span>
            <span className="text-lg font-bold font-mono text-amber-400 mt-0.5">
              {absences.filter(a => a.status === "En attente").length}
            </span>
          </div>
          <div className="bg-[#030712] border border-slate-800/80 px-4 py-2.5 rounded-xl flex flex-col justify-between min-w-[100px]">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">Approuvés</span>
            <span className="text-lg font-bold font-mono text-emerald-400 mt-0.5">
              {absences.filter(a => a.status === "Approuvé").length}
            </span>
          </div>
          <button
            onClick={handleDownloadCSV}
            className="flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-white px-4 py-2.5 rounded-xl border border-slate-800 text-xs font-bold transition-all cursor-pointer shadow-md self-center"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Exporter CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left column: Visual Calendar of Unavailability */}
        <div className="lg:col-span-2 space-y-4">
          
          <div className="bg-[#0b0f19] p-5 rounded-2xl border border-slate-800 shadow-xl space-y-4">
            
            {/* Calendar Controls */}
            <div className="flex justify-between items-center bg-[#030712] p-3 rounded-xl border border-slate-800/60">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={prevMonth}
                  className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-all cursor-pointer"
                  title="Mois précédent"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold text-slate-100 min-w-[110px] text-center font-display">
                  {monthNames[month]} {year}
                </span>
                <button
                  onClick={nextMonth}
                  className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-all cursor-pointer"
                  title="Mois suivant"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={setTodayMonth}
                  className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-slate-300 hover:text-white border border-slate-800 rounded-lg transition-all cursor-pointer"
                >
                  Mois Actuel
                </button>
              </div>
            </div>

            {/* Quick Filter Bar for Calendar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="relative">
                <select
                  value={filterAgentId}
                  onChange={(e) => setFilterAgentId(e.target.value)}
                  className="w-full bg-[#030712] border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="all">👥 Tous les agents</option>
                  {agents.map(a => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>

              <div className="relative">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="w-full bg-[#030712] border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="all">🎨 Tous les motifs</option>
                  <option value="Congé Payé">🌴 Congé Payé</option>
                  <option value="Maladie">🩹 Maladie</option>
                  <option value="RTT">⏰ RTT</option>
                  <option value="Formation">📚 Formation</option>
                  <option value="Absence Exceptionnelle">⚠️ Exceptionnelle</option>
                  <option value="Autre">✏️ Autre</option>
                </select>
              </div>

              <div className="relative">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full bg-[#030712] border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="all">📋 Tous les statuts</option>
                  <option value="En attente">⏳ En attente</option>
                  <option value="Approuvé">✅ Approuvé</option>
                  <option value="Refusé">❌ Refusé</option>
                </select>
              </div>
            </div>

            {/* Calendar Main Grid */}
            <div className="space-y-1">
              {/* Day Headers */}
              <div className="grid grid-cols-7 gap-1 text-center font-mono text-[10px] font-bold text-slate-500 uppercase tracking-wider py-1">
                <div>Lun</div>
                <div>Mar</div>
                <div>Mer</div>
                <div>Jeu</div>
                <div>Ven</div>
                <div className="text-rose-400/80">Sam</div>
                <div className="text-rose-400">Dim</div>
              </div>

              {/* Day Cells Grid */}
              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell, idx) => {
                  const dayAbsences = cell.dateString ? getAbsencesForDate(cell.dateString) : [];
                  
                  // Filter daily list based on selected filters
                  const displayedAbsences = dayAbsences.filter(abs => {
                    if (filterAgentId !== "all" && abs.agentId !== filterAgentId) return false;
                    if (filterType !== "all" && abs.type !== filterType) return false;
                    if (filterStatus !== "all" && abs.status !== filterStatus) return false;
                    return true;
                  });

                  return (
                    <div
                      key={idx}
                      onClick={() => cell.day && handleDayClick(cell.dateString)}
                      className={`min-h-[75px] sm:min-h-[90px] p-1.5 rounded-xl border flex flex-col justify-between transition-all group ${
                        !cell.day
                          ? "bg-transparent border-transparent cursor-default pointer-events-none"
                          : `cursor-pointer ${
                              cell.isWeekend
                                ? "bg-rose-950/5 border-slate-900/60 hover:border-slate-800 hover:bg-[#030712]"
                                : "bg-[#030712]/50 border-slate-900/60 hover:border-indigo-900/50 hover:bg-indigo-950/5"
                            }`
                      }`}
                    >
                      {cell.day ? (
                        <>
                          <div className="flex justify-between items-center">
                            <span
                              className={`text-xs font-bold font-mono ${
                                cell.isWeekend ? "text-rose-400" : "text-slate-400"
                              }`}
                            >
                              {cell.day}
                            </span>
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity text-[9px] text-indigo-400 font-semibold font-mono bg-indigo-950/45 px-1 py-0.5 rounded">
                              + Congé
                            </span>
                          </div>

                          {/* Absences for this day */}
                          <div className="mt-1.5 space-y-1 overflow-hidden">
                            {displayedAbsences.slice(0, 3).map((abs, aIdx) => {
                              const agent = agents.find(a => a.id === abs.agentId);
                              const styles = getTypeStyles(abs.type);
                              const initials = agent ? agent.name.split(" ").map(n => n[0]).join("").toUpperCase().substring(0, 2) : "??";
                              
                              return (
                                <div
                                  key={aIdx}
                                  title={`${agent?.name || "Inconnu"} : ${abs.type} (${abs.status})`}
                                  className={`text-[9px] px-1 py-0.5 rounded flex items-center gap-1 border truncate font-medium ${styles.bg} ${styles.text} ${styles.border}`}
                                >
                                  <span className={`w-1 h-1 rounded-full shrink-0 ${
                                    abs.status === "Approuvé" ? "bg-emerald-400" : abs.status === "Refusé" ? "bg-rose-400" : "bg-amber-400"
                                  }`} />
                                  <span className="font-mono font-bold shrink-0 text-[8px] bg-slate-900/40 px-0.5 rounded">
                                    {initials}
                                  </span>
                                  <span className="truncate hidden sm:inline">{abs.type}</span>
                                </div>
                              );
                            })}
                            
                            {displayedAbsences.length > 3 && (
                              <div className="text-[8px] text-slate-500 font-mono text-center bg-slate-900/30 rounded py-0.5 font-bold">
                                + {displayedAbsences.length - 3} autres
                              </div>
                            )}
                          </div>
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Calendar Legend and Tips */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-800/80 pt-4 text-[11px] text-slate-400">
              <div className="space-y-1.5">
                <p className="font-bold text-slate-300">💡 Astuces calendrier :</p>
                <p className="leading-relaxed">
                  Cliquez sur n'importe quel jour du calendrier pour initier instantanément une nouvelle demande d'absence pré-remplie à cette date pour l'agent de votre choix.
                </p>
              </div>
              
              <div className="space-y-1.5">
                <p className="font-bold text-slate-300">Légende des couleurs de motifs :</p>
                <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                  <span className="flex items-center gap-1.5 text-emerald-400"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Congés payés</span>
                  <span className="flex items-center gap-1.5 text-rose-400"><span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Maladie</span>
                  <span className="flex items-center gap-1.5 text-amber-400"><span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> RTT</span>
                  <span className="flex items-center gap-1.5 text-sky-400"><span className="w-1.5 h-1.5 rounded-full bg-sky-500" /> Formation</span>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* Right column: Form to add / edit absences */}
        <div className="space-y-4" id="absence-form-panel">
          
          <div className="bg-[#0b0f19] p-5 rounded-2xl border border-slate-800 shadow-xl space-y-4">
            
            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
              <h3 className="font-display font-bold text-white text-sm flex items-center gap-2">
                {isEditing ? (
                  <>
                    <Edit2 className="w-4 h-4 text-indigo-400" />
                    Modifier l'Indisponibilité
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 text-emerald-400" />
                    Nouvelle Période d'Absence
                  </>
                )}
              </h3>
              {isEditing && (
                <button
                  onClick={resetForm}
                  className="text-xs text-slate-500 hover:text-slate-300 font-medium cursor-pointer"
                >
                  Annuler
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              
              {/* Agent selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Agent concerné <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedAgentId}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                  className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  required
                >
                  <option value="">-- Choisir un agent --</option>
                  {agents.map(a => (
                    <option key={a.id} value={a.id}>{a.name} ({a.role})</option>
                  ))}
                </select>
              </div>

              {/* Leave Type */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Motif d'absence <span className="text-rose-500">*</span>
                </label>
                <select
                  value={absenceType}
                  onChange={(e) => setAbsenceType(e.target.value as Absence["type"])}
                  className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  <option value="Congé Payé">🌴 Congé Payé</option>
                  <option value="Maladie">🩹 Congé Maladie</option>
                  <option value="RTT">⏰ RTT (Récupération Temps Travail)</option>
                  <option value="Formation">📚 Formation Professionnelle</option>
                  <option value="Absence Exceptionnelle">⚠️ Absence Exceptionnelle / Évènement familial</option>
                  <option value="Autre">✏️ Autre motif</option>
                </select>
              </div>

              {/* Date pickers */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Date Début <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Date Fin <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    required
                  />
                </div>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Statut de validation
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["En attente", "Approuvé", "Refusé"] as Absence["status"][]).map((statusOption) => {
                    const isSelected = absenceStatus === statusOption;
                    let optionColors = "border-slate-800 bg-[#030712] text-slate-400 hover:text-slate-300";
                    if (isSelected) {
                      if (statusOption === "Approuvé") optionColors = "bg-emerald-600/15 text-emerald-400 border-emerald-500/40 shadow-inner";
                      else if (statusOption === "Refusé") optionColors = "bg-rose-600/15 text-rose-400 border-rose-500/40 shadow-inner";
                      else optionColors = "bg-amber-600/15 text-amber-400 border-amber-500/40 shadow-inner";
                    }

                    return (
                      <button
                        key={statusOption}
                        type="button"
                        onClick={() => setAbsenceStatus(statusOption)}
                        className={`py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${optionColors}`}
                      >
                        {statusOption}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Notes & Commentaires
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={250}
                  placeholder="Justification, détails sur le remplacement..."
                  className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none"
                />
              </div>

              {/* Message Banner alerts inside Form */}
              {formError && (
                <div className="bg-rose-500/10 border border-rose-500/20 p-3 rounded-xl flex items-start gap-2 text-xs text-rose-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {formSuccess && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-xl flex items-start gap-2 text-xs text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formSuccess}</span>
                </div>
              )}

              {/* Submit Buttons */}
              <div className="flex gap-2">
                <button
                  type="submit"
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer ${
                    isEditing 
                      ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-950/20" 
                      : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-950/20"
                  }`}
                >
                  {isEditing ? "Enregistrer les modifications" : "Créer la période d'absence"}
                </button>
              </div>

            </form>
          </div>

          {/* Quick Stats Widget */}
          <div className="bg-[#0b0f19] p-4.5 rounded-2xl border border-slate-800 text-xs text-slate-400 space-y-2.5 leading-relaxed">
            <h4 className="font-bold text-slate-300 flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
              <Info className="w-3.5 h-3.5 text-indigo-400" />
              Politique de gestion de modulation
            </h4>
            <p>
              Les absences approuvées (<strong>Approuvé</strong>) neutralisent le besoin de planifier des horaires de modulation pour ces périodes. En cas de planification accidentelle durant un congé, l'application affichera un avertissement.
            </p>
          </div>

        </div>

      </div>

      {/* Bottom Panel: Searchable and Filterable List of Leaves */}
      <div className="bg-[#0b0f19] p-5 sm:p-6 rounded-2xl border border-slate-800 shadow-xl space-y-4">
        
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h3 className="text-base font-display font-bold text-white">
              Historique & Suivi des Demandes d'Absences
            </h3>
            <p className="text-xs text-slate-400">
              Visualisez et gérez l'ensemble des périodes d'unavailability saisies dans le système.
            </p>
          </div>

          {/* Search box */}
          <div className="w-full sm:w-64 relative">
            <input
              type="text"
              placeholder="Rechercher par agent ou motif..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#030712] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <Filter className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-600" />
          </div>
        </div>

        {/* List Table / Card layout for Mobile */}
        {filteredAbsences.length === 0 ? (
          <div className="bg-[#030712] rounded-xl border border-slate-800/80 p-8 text-center text-slate-500 text-xs">
            Aucun historique de congé ou d'absence ne correspond aux filtres appliqués.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#030712]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 font-semibold font-mono">
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Type d'absence</th>
                  <th className="py-3 px-4 text-center">Date Début</th>
                  <th className="py-3 px-4 text-center">Date Fin</th>
                  <th className="py-3 px-4 text-center font-sans">Durée (jours)</th>
                  <th className="py-3 px-4 text-center">Statut</th>
                  <th className="py-3 px-4">Commentaires / Notes</th>
                  <th className="py-3 px-4 text-right">Actions de Validation / Gestion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 text-slate-300">
                {filteredAbsences.map((abs) => {
                  const agent = agents.find(a => a.id === abs.agentId);
                  const styles = getTypeStyles(abs.type);
                  
                  // Calculate duration in days
                  const start = new Date(abs.startDate);
                  const end = new Date(abs.endDate);
                  const diffTime = Math.abs(end.getTime() - start.getTime());
                  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                  return (
                    <tr key={abs.id} className="hover:bg-slate-900/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="bg-slate-800 p-1.5 rounded-lg border border-slate-700/60 text-slate-300">
                            <User className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <span className="font-bold text-slate-100 block">{agent?.name || "Agent Supprimé"}</span>
                            <span className="text-[10px] text-slate-500">{agent?.role}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-semibold ${styles.bg} ${styles.text} ${styles.border}`}>
                          {abs.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-mono">
                        {new Date(abs.startDate).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" })}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">
                        {new Date(abs.endDate).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" })}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-200">
                        {diffDays} j
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${getStatusStyles(abs.status)}`}>
                          {abs.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-[200px] truncate text-slate-400 text-xs italic" title={abs.notes}>
                        {abs.notes || <span className="text-slate-600">Aucun commentaire</span>}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {abs.status === "En attente" && (
                            <>
                              <button
                                onClick={() => handleQuickStatus(abs, "Approuvé")}
                                className="p-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 border border-emerald-500/20 rounded-lg transition-all cursor-pointer"
                                title="Approuver la demande"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleQuickStatus(abs, "Refusé")}
                                className="p-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 border border-rose-500/20 rounded-lg transition-all cursor-pointer"
                                title="Refuser la demande"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          
                          <button
                            onClick={() => handleEditClick(abs)}
                            className="p-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-all cursor-pointer border border-slate-700/50"
                            title="Modifier"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          
                          <button
                            onClick={() => onDeleteAbsence(abs.id)}
                            className="p-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 rounded-lg transition-all cursor-pointer border border-rose-500/10"
                            title="Supprimer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

      </div>

    </div>
  );
}
