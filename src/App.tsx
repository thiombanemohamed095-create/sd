import React, { useState, useEffect } from "react";
import { Agent, Shift, WorkRules, Absence } from "./types";
import Dashboard from "./components/Dashboard";
import AgentList from "./components/AgentList";
import ShiftLogger from "./components/ShiftLogger";
import ReportExport from "./components/ReportExport";
import ScriptGenerator from "./components/ScriptGenerator";
import EmailSimulator from "./components/EmailSimulator";
import AbsenceManager from "./components/AbsenceManager";
import AnnualCalendar from "./components/AnnualCalendar";
import { 
  LayoutDashboard, 
  Users, 
  CalendarRange, 
  FileText, 
  Terminal, 
  Mail, 
  Settings, 
  ShieldCheck,
  Moon,
  Clock,
  HelpCircle,
  Sliders,
  ChevronRight,
  CalendarDays,
  Calendar,
  Download,
  Upload,
  Database,
  FileJson,
  AlertTriangle,
  Check,
  X
} from "lucide-react";

// Initial Mock Data
const INITIAL_AGENTS: Agent[] = [
  {
    id: "agent-1",
    name: "Jean Dupont",
    email: "jean.dupont@commune.fr",
    role: "Agent Service Technique",
    baseRate: 12.50,
    overtimeRateMultiplier: 1.25,
    nightRateMultiplier: 1.10,
    sundayMultiplier: 2.00
  },
  {
    id: "agent-2",
    name: "Alice Martin",
    email: "alice.martin@commune.fr",
    role: "Secrétaire Municipal",
    baseRate: 14.80,
    overtimeRateMultiplier: 1.25,
    nightRateMultiplier: 1.10,
    sundayMultiplier: 2.00
  },
  {
    id: "agent-3",
    name: "Thomas Leroy",
    email: "thomas.leroy@commune.fr",
    role: "Vigiles",
    baseRate: 13.20,
    overtimeRateMultiplier: 1.25,
    nightRateMultiplier: 1.20,
    sundayMultiplier: 2.00
  }
];

const INITIAL_SHIFTS: Shift[] = [
  // Jean Dupont
  {
    id: "shift-1",
    agentId: "agent-1",
    date: "2026-07-01",
    startTime: "08:00",
    endTime: "17:00",
    breakMinutes: 60,
    isHoliday: false,
    notes: "Site A - Accueil"
  },
  {
    id: "shift-2",
    agentId: "agent-1",
    date: "2026-07-02",
    startTime: "21:00",
    endTime: "06:00",
    breakMinutes: 60,
    isHoliday: false,
    notes: "Site A - Ronde Nuit"
  },
  {
    id: "shift-3",
    agentId: "agent-1",
    date: "2026-07-05", // Sunday
    startTime: "08:00",
    endTime: "16:00",
    breakMinutes: 60,
    isHoliday: false,
    notes: "Site B - Surveillance"
  },
  // Alice Martin
  {
    id: "shift-4",
    agentId: "agent-2",
    date: "2026-07-01",
    startTime: "07:00",
    endTime: "19:00",
    breakMinutes: 60,
    isHoliday: false,
    notes: "QG - Supervision"
  },
  {
    id: "shift-5",
    agentId: "agent-2",
    date: "2026-07-03",
    startTime: "19:00",
    endTime: "07:00",
    breakMinutes: 60,
    isHoliday: false,
    notes: "Gare Centrale - Nuit"
  },
  // Thomas Leroy
  {
    id: "shift-6",
    agentId: "agent-3",
    date: "2026-07-02",
    startTime: "08:00",
    endTime: "18:00",
    breakMinutes: 60,
    isHoliday: false,
    notes: "Entrepôt Fret"
  },
  {
    id: "shift-7",
    agentId: "agent-3",
    date: "2026-07-04", // Holiday / Férié
    startTime: "14:00",
    endTime: "22:00",
    breakMinutes: 60,
    isHoliday: true,
    notes: "Entrepôt Fret - Férié"
  }
];

const INITIAL_ABSENCES: Absence[] = [
  {
    id: "abs-1",
    agentId: "agent-1",
    type: "Congé Payé",
    startDate: "2026-07-10",
    endDate: "2026-07-15",
    status: "Approuvé",
    notes: "Vacances d'été annuelles"
  },
  {
    id: "abs-2",
    agentId: "agent-2",
    type: "RTT",
    startDate: "2026-07-06",
    endDate: "2026-07-06",
    status: "Approuvé",
    notes: "Récupération lundi"
  },
  {
    id: "abs-3",
    agentId: "agent-3",
    type: "Maladie",
    startDate: "2026-07-20",
    endDate: "2026-07-22",
    status: "En attente",
    notes: "Visite médicale"
  }
];

const DEFAULT_RULES: WorkRules = {
  dailyThreshold: 8,
  weeklyThreshold: 40,
  nightStart: "21:00",
  nightEnd: "06:00",
  holidayMultiplier: 2.00
};

export default function App() {
  // Load initial states from LocalStorage or use defaults
  const [agents, setAgents] = useState<Agent[]>(() => {
    const saved = localStorage.getItem("hr_agents");
    return saved ? JSON.parse(saved) : INITIAL_AGENTS;
  });

  const [shifts, setShifts] = useState<Shift[]>(() => {
    const saved = localStorage.getItem("hr_shifts");
    return saved ? JSON.parse(saved) : INITIAL_SHIFTS;
  });

  const [absences, setAbsences] = useState<Absence[]>(() => {
    const saved = localStorage.getItem("hr_absences");
    return saved ? JSON.parse(saved) : INITIAL_ABSENCES;
  });

  const [rules, setRules] = useState<WorkRules>(() => {
    const saved = localStorage.getItem("hr_rules");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.holidayMultiplier === undefined) {
          parsed.holidayMultiplier = 2.00;
        }
        return parsed;
      } catch (e) {
        return DEFAULT_RULES;
      }
    }
    return DEFAULT_RULES;
  });

  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [showSettings, setShowSettings] = useState<boolean>(false);

  // Backup & Import States
  const [importError, setImportError] = useState<string>("");
  const [importSuccess, setImportSuccess] = useState<string>("");
  const [importPreview, setImportPreview] = useState<{
    agents?: Agent[];
    shifts?: Shift[];
    rules?: WorkRules;
    absences?: Absence[];
    fileName: string;
  } | null>(null);

  // Sync with LocalStorage
  useEffect(() => {
    localStorage.setItem("hr_agents", JSON.stringify(agents));
  }, [agents]);

  useEffect(() => {
    localStorage.setItem("hr_shifts", JSON.stringify(shifts));
  }, [shifts]);

  useEffect(() => {
    localStorage.setItem("hr_rules", JSON.stringify(rules));
  }, [rules]);

  useEffect(() => {
    localStorage.setItem("hr_absences", JSON.stringify(absences));
  }, [absences]);

  // Actions
  const handleAddAbsence = (newAbsence: Absence) => {
    setAbsences([...absences, newAbsence]);
  };

  const handleUpdateAbsence = (updatedAbsence: Absence) => {
    setAbsences(absences.map((a) => (a.id === updatedAbsence.id ? updatedAbsence : a)));
  };

  const handleDeleteAbsence = (id: string) => {
    setAbsences(absences.filter((a) => a.id !== id));
  };
  const handleAddAgent = (newAgent: Agent) => {
    setAgents([...agents, newAgent]);
  };

  const handleUpdateAgent = (updatedAgent: Agent) => {
    setAgents(agents.map((a) => (a.id === updatedAgent.id ? updatedAgent : a)));
  };

  const handleDeleteAgent = (id: string) => {
    setAgents(agents.filter((a) => a.id !== id));
    // Cascade delete shifts associated with deleted agent
    setShifts(shifts.filter((s) => s.agentId !== id));
  };

  const handleAddShift = (newShift: Shift) => {
    setShifts([...shifts, newShift]);
  };

  const handleDeleteShift = (id: string) => {
    setShifts(shifts.filter((s) => s.id !== id));
  };

  const handleImportShiftsAndAgents = (newShifts: Shift[], newAgents: Agent[]) => {
    if (newAgents.length > 0) {
      setAgents(prev => {
        const filteredNewAgents = newAgents.filter(newA => 
          !prev.some(existingA => 
            existingA.name.toLowerCase() === newA.name.toLowerCase() || 
            existingA.email.toLowerCase() === newA.email.toLowerCase()
          )
        );
        return [...prev, ...filteredNewAgents];
      });
    }
    
    setShifts(prev => {
      const shiftMap = new Map<string, Shift>();
      prev.forEach(s => {
        shiftMap.set(`${s.agentId}_${s.date}_${s.startTime}`, s);
      });
      newShifts.forEach(s => {
        shiftMap.set(`${s.agentId}_${s.date}_${s.startTime}`, s);
      });
      return Array.from(shiftMap.values());
    });
  };

  const handleExportConfig = () => {
    const configData = {
      version: "1.1",
      exportedAt: new Date().toISOString(),
      agents,
      shifts,
      rules,
      absences
    };
    
    const jsonString = JSON.stringify(configData, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    
    const dateStr = new Date().toISOString().split("T")[0];
    const link = document.createElement("a");
    link.href = url;
    link.download = `backup_configuration_complete_${dateStr}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError("");
    setImportSuccess("");
    setImportPreview(null);
    
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        
        const hasAgents = Array.isArray(parsed.agents);
        const hasShifts = Array.isArray(parsed.shifts);
        const hasRules = parsed.rules && typeof parsed.rules === 'object';
        const hasAbsences = Array.isArray(parsed.absences);
        
        if (!hasAgents && !hasShifts && !hasRules && !hasAbsences) {
          setImportError("Format de fichier invalide. Le fichier JSON doit contenir au moins les agents, les plannings ou les règles.");
          return;
        }
        
        setImportPreview({
          agents: hasAgents ? parsed.agents : undefined,
          shifts: hasShifts ? parsed.shifts : undefined,
          rules: hasRules ? parsed.rules : undefined,
          absences: hasAbsences ? parsed.absences : undefined,
          fileName: file.name
        });
      } catch (err) {
        setImportError("Erreur lors de la lecture du fichier JSON. Assurez-vous qu'il s'agit d'un fichier JSON valide.");
      }
    };
    
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleConfirmImport = (mode: "replace" | "merge") => {
    if (!importPreview) return;
    
    const { agents: parsedAgents, shifts: parsedShifts, rules: parsedRules, absences: parsedAbsences } = importPreview;
    
    let importedAgentsCount = 0;
    let importedShiftsCount = 0;
    let importedAbsencesCount = 0;
    let rulesImported = false;
    
    if (mode === "replace") {
      if (parsedAgents) {
        setAgents(parsedAgents);
        importedAgentsCount = parsedAgents.length;
      }
      if (parsedShifts) {
        setShifts(parsedShifts);
        importedShiftsCount = parsedShifts.length;
      }
      if (parsedRules) {
        setRules(parsedRules);
        rulesImported = true;
      }
      if (parsedAbsences) {
        setAbsences(parsedAbsences);
        importedAbsencesCount = parsedAbsences.length;
      } else {
        setAbsences([]);
      }
    } else {
      // MERGE mode
      if (parsedAgents) {
        setAgents(prev => {
          const merged = [...prev];
          parsedAgents.forEach(newA => {
            if (!merged.some(existingA => existingA.id === newA.id || existingA.email.toLowerCase() === newA.email.toLowerCase())) {
              merged.push(newA);
              importedAgentsCount++;
            }
          });
          return merged;
        });
      }
      if (parsedShifts) {
        setShifts(prev => {
          const merged = [...prev];
          parsedShifts.forEach(newS => {
            if (!merged.some(existingS => existingS.id === newS.id || (existingS.agentId === newS.agentId && existingS.date === newS.date && existingS.startTime === newS.startTime))) {
              merged.push(newS);
              importedShiftsCount++;
            }
          });
          return merged;
        });
      }
      if (parsedAbsences) {
        setAbsences(prev => {
          const merged = [...prev];
          parsedAbsences.forEach(newAb => {
            if (!merged.some(existingAb => existingAb.id === newAb.id || (existingAb.agentId === newAb.agentId && existingAb.startDate === newAb.startDate && existingAb.endDate === newAb.endDate))) {
              merged.push(newAb);
              importedAbsencesCount++;
            }
          });
          return merged;
        });
      }
      if (parsedRules) {
        setRules(parsedRules);
        rulesImported = true;
      }
    }
    
    const parts = [];
    if (parsedAgents) parts.push(`${mode === "replace" ? parsedAgents.length : importedAgentsCount} agent(s)`);
    if (parsedShifts) parts.push(`${mode === "replace" ? parsedShifts.length : importedShiftsCount} shift(s)`);
    if (parsedAbsences) parts.push(`${mode === "replace" ? parsedAbsences.length : importedAbsencesCount} absence(s)`);
    if (rulesImported) parts.push("règles de calcul");
    
    setImportSuccess(`Configuration importée avec succès (${mode === "replace" ? "Remplacement" : "Fusion"}) : ${parts.join(', ')}.`);
    setImportPreview(null);
    
    setTimeout(() => {
      setImportSuccess("");
    }, 6000);
  };

  return (
    <div className="min-h-screen bg-[#070b15] text-slate-100 flex flex-col antialiased font-sans">
      {/* Top Main Navigation Header */}
      <header className="bg-[#0b0f19] border-b border-slate-800/80 sticky top-0 z-40 shadow-lg print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo Brand */}
          <div className="flex items-center gap-2.5">
            <div className="bg-indigo-600/10 text-indigo-400 p-2.5 rounded-xl border border-indigo-500/30 shadow-inner">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display font-bold text-white tracking-tight text-base sm:text-lg flex items-center gap-2">
                Heures & Rapports d'Agents
                <span className="text-[10px] font-mono tracking-wider bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-md uppercase border border-indigo-500/25">
                  VBA & Python Ready
                </span>
              </h1>
              <p className="text-[10px] text-slate-400 font-medium">Gestion intelligente de la modulation et des majorations</p>
            </div>
          </div>

          {/* Quick config toggle */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${
                showSettings 
                  ? "bg-indigo-600 border-indigo-500 text-white shadow-inner" 
                  : "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800"
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Règles Générales</span>
            </button>
          </div>
        </div>
      </header>

      {/* Rules & Configurations Bar / Settings drawer simulation */}
      {showSettings && (
        <div className="bg-[#0b0f19] border-b border-slate-800/80 p-6 print:hidden animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="max-w-7xl mx-auto space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
              <Sliders className="w-4 h-4 text-indigo-400" />
              <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider">Configuration Légale & Conventionnelle</h3>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Seuil Heures Sup Quotidien</label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={rules.dailyThreshold}
                    onChange={(e) => setRules({ ...rules, dailyThreshold: parseInt(e.target.value) || 8 })}
                    className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-1.5 text-sm text-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  <span className="absolute right-3 top-2 text-xs text-slate-500">heures</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Régime Hebdomadaire (Seuil Sup)</label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={rules.weeklyThreshold}
                    onChange={(e) => setRules({ ...rules, weeklyThreshold: parseInt(e.target.value) || 35 })}
                    className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-1.5 text-sm text-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  <span className="absolute right-3 top-2 text-xs text-slate-500">heures</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Début de la Nuit majorée</label>
                <input
                  type="time"
                  value={rules.nightStart}
                  onChange={(e) => setRules({ ...rules, nightStart: e.target.value })}
                  className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-1.5 text-sm text-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Fin de la Nuit majorée</label>
                <input
                  type="time"
                  value={rules.nightEnd}
                  onChange={(e) => setRules({ ...rules, nightEnd: e.target.value })}
                  className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-1.5 text-sm text-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Majoration Jours Fériés</label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max="5"
                    step="0.05"
                    value={rules.holidayMultiplier !== undefined ? rules.holidayMultiplier : 2.00}
                    onChange={(e) => setRules({ ...rules, holidayMultiplier: parseFloat(e.target.value) || 2.00 })}
                    className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-1.5 text-sm text-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  <span className="absolute right-3 top-2 text-xs text-slate-500">ratio</span>
                </div>
              </div>
            </div>

            {/* Backup & Restore Section */}
            <div className="pt-5 border-t border-slate-800/80 space-y-4">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-400" />
                <h4 className="font-display font-bold text-white text-xs uppercase tracking-wider">Sauvegarde & Restauration de l'application</h4>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Export Card */}
                <div className="bg-[#030712]/50 border border-slate-800/80 p-4 rounded-xl flex flex-col justify-between space-y-3">
                  <div>
                    <h5 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5 text-indigo-400" />
                      Exporter la configuration
                    </h5>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      Téléchargez un fichier de sauvegarde au format JSON contenant l'intégralité de vos données : la liste des agents, les règles de calcul de modulation, l'historique complet des plannings (shifts) et les congés/absences enregistrés.
                    </p>
                  </div>
                  <div>
                    <button
                      onClick={handleExportConfig}
                      className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2 px-3 rounded-xl transition-all cursor-pointer shadow-md"
                    >
                      <FileJson className="w-4 h-4" />
                      Exporter au format JSON (.json)
                    </button>
                  </div>
                </div>

                {/* Import Card */}
                <div className="bg-[#030712]/50 border border-slate-800/80 p-4 rounded-xl flex flex-col justify-between space-y-3">
                  <div>
                    <h5 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5 text-emerald-400" />
                      Importer une configuration
                    </h5>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      Chargez un fichier JSON précédemment exporté pour restaurer votre environnement de travail. Vous pourrez choisir de fusionner les données ou de remplacer intégralement vos données locales courantes.
                    </p>
                  </div>
                  
                  <div className="space-y-3">
                    {!importPreview ? (
                      <div className="relative">
                        <input
                          type="file"
                          accept=".json"
                          onChange={handleFileChange}
                          className="hidden"
                          id="backup-file-input"
                        />
                        <label
                          htmlFor="backup-file-input"
                          className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white text-xs font-bold py-2 px-3 rounded-xl transition-all cursor-pointer shadow-md text-center"
                        >
                          <Upload className="w-4 h-4 text-emerald-400" />
                          Sélectionner un fichier JSON
                        </label>
                      </div>
                    ) : (
                      <div className="bg-slate-900 p-3 rounded-xl border border-indigo-500/25 space-y-2.5">
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-2">
                            <FileJson className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                            <div>
                              <p className="text-[11px] font-bold text-slate-200 truncate max-w-[200px]" title={importPreview.fileName}>
                                {importPreview.fileName}
                              </p>
                              <p className="text-[10px] text-indigo-300 font-medium">
                                Fichier prêt à l'importation
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => setImportPreview(null)}
                            className="text-slate-400 hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* File Content Preview Counts */}
                        <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono text-slate-400 bg-[#030712] p-2 rounded-lg border border-slate-800">
                          <div>👥 Agents : <span className="text-slate-200 font-bold">{importPreview.agents?.length || 0}</span></div>
                          <div>📅 Shifts : <span className="text-slate-200 font-bold">{importPreview.shifts?.length || 0}</span></div>
                          <div>🌴 Absences : <span className="text-slate-200 font-bold">{importPreview.absences?.length || 0}</span></div>
                          <div>⚙️ Règles : <span className={importPreview.rules ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>{importPreview.rules ? "Présentes" : "Absentes"}</span></div>
                        </div>

                        {/* Choose Import Mode Buttons */}
                        <div className="grid grid-cols-2 gap-2 text-[10px]">
                          <button
                            type="button"
                            onClick={() => handleConfirmImport("merge")}
                            className="py-1.5 px-2 bg-indigo-600/25 hover:bg-indigo-600/35 border border-indigo-500/35 hover:border-indigo-500 text-indigo-300 hover:text-indigo-200 font-bold rounded-lg transition-all cursor-pointer"
                            title="Ajoute les nouveaux agents, plannings et congés sans supprimer les vôtres"
                          >
                            Fusionner (Sûr)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmImport("replace")}
                            className="py-1.5 px-2 bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/35 hover:border-rose-500 text-rose-400 hover:text-rose-300 font-bold rounded-lg transition-all cursor-pointer"
                            title="Supprime toutes vos données actuelles et les remplace par celles du fichier"
                          >
                            Écraser (Remplacer tout)
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Success and Error messages */}
              {importError && (
                <div className="bg-rose-500/10 border border-rose-500/20 p-3 rounded-xl flex items-start gap-2.5 text-xs text-rose-400 animate-in fade-in slide-in-from-top-1">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{importError}</span>
                </div>
              )}

              {importSuccess && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-xl flex items-start gap-2.5 text-xs text-emerald-400 animate-in fade-in slide-in-from-top-1">
                  <Check className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{importSuccess}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-indigo-300 bg-indigo-950/20 border border-indigo-800/40 p-3 rounded-xl">
              <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>
                <strong>Modulation active :</strong> Heures de nuit de <strong>{rules.nightStart}</strong> à <strong>{rules.nightEnd}</strong>, majoration des jours fériés de <strong>{(rules.holidayMultiplier !== undefined ? rules.holidayMultiplier : 2.00).toFixed(2)}x</strong>. Les calculs d'heures normales, supplémentaires et de majorations fériées de toute l'application s'adaptent instantanément !
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <nav className="bg-[#0b0f19] border-b border-slate-800/80 print:hidden shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-1 sm:space-x-4 overflow-x-auto py-2.5 scrollbar-none">
            
            <button
              id="tab-dashboard"
              onClick={() => setActiveTab("dashboard")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer border ${
                activeTab === "dashboard"
                  ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30 shadow-inner"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent"
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              Tableau de Bord
            </button>

            <button
              id="tab-agents"
              onClick={() => setActiveTab("agents")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer border ${
                activeTab === "agents"
                  ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30 shadow-inner"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent"
              }`}
            >
              <Users className="w-4 h-4" />
              Liste des Agents
            </button>

            <button
              id="tab-shifts"
              onClick={() => setActiveTab("shifts")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer border ${
                activeTab === "shifts"
                  ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30 shadow-inner"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent"
              }`}
            >
              <CalendarRange className="w-4 h-4" />
              Plannings & Horaires
            </button>

            <button
              id="tab-absences"
              onClick={() => setActiveTab("absences")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer border ${
                activeTab === "absences"
                  ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30 shadow-inner"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent"
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              Congés & Absences
            </button>

            <button
              id="tab-calendar"
              onClick={() => setActiveTab("calendar")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer border ${
                activeTab === "calendar"
                  ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30 shadow-inner"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent"
              }`}
            >
              <Calendar className="w-4 h-4" />
              Calendrier Annuel
            </button>

            <button
              id="tab-reports"
              onClick={() => setActiveTab("reports")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer border ${
                activeTab === "reports"
                  ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30 shadow-inner"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent"
              }`}
            >
              <FileText className="w-4 h-4" />
              Exports & Rapports
            </button>

            <button
              id="tab-scripts"
              onClick={() => setActiveTab("scripts")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer border ${
                activeTab === "scripts"
                  ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30 shadow-inner"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent"
              }`}
            >
              <Terminal className="w-4 h-4" />
              Générateur VBA / Python
            </button>

            <button
              id="tab-emails"
              onClick={() => setActiveTab("emails")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer border ${
                activeTab === "emails"
                  ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30 shadow-inner"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent"
              }`}
            >
              <Mail className="w-4 h-4" />
              Notification Emails
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        
        {/* Render Active Tab */}
        {activeTab === "dashboard" && (
          <Dashboard 
            agents={agents} 
            shifts={shifts} 
            rules={rules} 
            absences={absences}
          />
        )}

        {activeTab === "agents" && (
          <AgentList 
            agents={agents}
            onAddAgent={handleAddAgent}
            onUpdateAgent={handleUpdateAgent}
            onDeleteAgent={handleDeleteAgent}
          />
        )}

        {activeTab === "shifts" && (
          <ShiftLogger 
            shifts={shifts}
            agents={agents}
            rules={rules}
            absences={absences}
            onAddShift={handleAddShift}
            onDeleteShift={handleDeleteShift}
          />
        )}

        {activeTab === "absences" && (
          <AbsenceManager 
            agents={agents}
            absences={absences}
            onAddAbsence={handleAddAbsence}
            onUpdateAbsence={handleUpdateAbsence}
            onDeleteAbsence={handleDeleteAbsence}
          />
        )}

        {activeTab === "calendar" && (
          <AnnualCalendar 
            agents={agents}
            shifts={shifts}
            rules={rules}
            absences={absences}
          />
        )}

        {activeTab === "reports" && (
          <ReportExport 
            agents={agents}
            shifts={shifts}
            rules={rules}
            onImportShiftsAndAgents={handleImportShiftsAndAgents}
          />
        )}

        {activeTab === "scripts" && (
          <ScriptGenerator 
            agents={agents}
            rules={rules}
          />
        )}

        {activeTab === "emails" && (
          <EmailSimulator 
            agents={agents}
            shifts={shifts}
            rules={rules}
          />
        )}

      </main>

      {/* Simple Footer */}
      <footer className="bg-[#0b0f19] border-t border-slate-800/80 py-6 text-center text-xs text-slate-500 print:hidden">
        <p>© 2026 Heures & Rapports d'Agents - Solution de Gestion de Modulation d'Équipe.</p>
        <p className="mt-1">Modèles de codes VBA & Python adaptatifs générés dynamiquement.</p>
      </footer>
    </div>
  );
}
