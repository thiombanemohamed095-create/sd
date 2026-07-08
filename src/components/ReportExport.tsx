import React, { useState } from "react";
import { Agent, Shift, WorkRules } from "../types";
import { 
  calculateWeeklySummaries, 
  calculateMonthlySummaries, 
  MonthlyAgentSummary, 
  getFrenchHolidayName,
  isFrenchHoliday
} from "../utils/calculations";
import { 
  FileSpreadsheet, 
  Printer, 
  ChevronRight, 
  RefreshCw, 
  Calendar, 
  FileText, 
  CheckCircle2, 
  ShieldAlert, 
  Euro, 
  Clock, 
  Moon, 
  Sun, 
  User, 
  Briefcase,
  Building2,
  UploadCloud,
  AlertTriangle,
  Check,
  Trash2,
  ArrowRight,
  FileDown
} from "lucide-react";

interface ReportExportProps {
  agents: Agent[];
  shifts: Shift[];
  rules: WorkRules;
  onImportShiftsAndAgents?: (newShifts: Shift[], newAgents: Agent[]) => void;
}

export default function ReportExport({ agents, shifts, rules, onImportShiftsAndAgents }: ReportExportProps) {
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");
  const [reportType, setReportType] = useState<"weekly" | "monthly">("weekly");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>("");
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportMessage, setExportMessage] = useState<string>("");

  // CSV Pointages Import States
  const [parsedShifts, setParsedShifts] = useState<Shift[]>([]);
  const [parsedAgents, setParsedAgents] = useState<Agent[]>([]);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [showImportSection, setShowImportSection] = useState<boolean>(false);
  const [importedFilename, setImportedFilename] = useState<string>("");
  const [defaultNewAgentRate, setDefaultNewAgentRate] = useState<number>(12.50);

  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportedFilename(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;
      parseCSVData(text);
    };
    reader.readAsText(file, "UTF-8");
  };

  const parseCSVData = (text: string) => {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length < 2) {
      setImportWarnings(["Le fichier CSV est vide ou ne contient pas assez de lignes."]);
      return;
    }

    // Delimiter detection
    const firstLine = lines[0];
    const delimiters = [";", ",", "\t"];
    let delimiter = ";";
    let maxCols = 0;
    delimiters.forEach(d => {
      const cols = firstLine.split(d).length;
      if (cols > maxCols) {
        maxCols = cols;
        delimiter = d;
      }
    });

    const parseCSVLine = (line: string, delim: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === delim && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result.map(cell => {
        if (cell.startsWith('"') && cell.endsWith('"')) {
          return cell.substring(1, cell.length - 1).trim();
        }
        return cell;
      });
    };

    const headers = parseCSVLine(lines[0], delimiter).map(h => h.toLowerCase().trim());
    
    const getIndex = (aliases: string[]) => {
      return headers.findIndex(h => aliases.some(alias => h.includes(alias)));
    };

    const agentIdx = getIndex(["agent", "nom", "name", "id", "identifiant", "email", "salarié", "employé"]);
    const dateIdx = getIndex(["date", "jour", "day"]);
    const startIdx = getIndex(["start", "début", "debut", "entrée", "entree", "arrivée", "arrivee", "heure deb"]);
    const endIdx = getIndex(["end", "fin", "sortie", "départ", "depart", "heure fin"]);
    const breakIdx = getIndex(["break", "pause", "repas", "coupure"]);
    const notesIdx = getIndex(["notes", "note", "commentaire", "obs", "observation", "sujet"]);
    const holidayIdx = getIndex(["holiday", "férié", "ferie"]);

    if (agentIdx === -1 || dateIdx === -1 || startIdx === -1 || endIdx === -1) {
      setImportWarnings([
        "Impossible d'identifier les colonnes obligatoires. Assurez-vous d'avoir des colonnes comme: 'Agent', 'Date', 'Début', 'Fin'."
      ]);
      return;
    }

    const warnings: string[] = [];
    const parsedShiftsList: Shift[] = [];
    const parsedAgentsList: Agent[] = [];
    const tempAgentNameMap = new Map<string, Agent>();

    for (let i = 1; i < lines.length; i++) {
      const row = parseCSVLine(lines[i], delimiter);
      if (row.length < Math.max(agentIdx, dateIdx, startIdx, endIdx) + 1) {
        continue;
      }

      const rawAgent = row[agentIdx]?.trim();
      const rawDate = row[dateIdx]?.trim();
      const rawStart = row[startIdx]?.trim();
      const rawEnd = row[endIdx]?.trim();
      const rawBreak = breakIdx !== -1 ? row[breakIdx]?.trim() : "";
      const rawNotes = notesIdx !== -1 ? row[notesIdx]?.trim() : "";
      const rawHoliday = holidayIdx !== -1 ? row[holidayIdx]?.trim() : "";

      if (!rawAgent || !rawDate || !rawStart || !rawEnd) {
        continue;
      }

      // Date parsing
      let dateVal = rawDate;
      const partsDMY = rawDate.split(/[\/\-]/);
      if (partsDMY.length === 3) {
        if (partsDMY[0].length === 4) {
          dateVal = `${partsDMY[0]}-${partsDMY[1].padStart(2, '0')}-${partsDMY[2].padStart(2, '0')}`;
        } else {
          dateVal = `${partsDMY[2]}-${partsDMY[1].padStart(2, '0')}-${partsDMY[0].padStart(2, '0')}`;
        }
      }

      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
        warnings.push(`Ligne ${i + 1}: Format de date "${rawDate}" invalide. Attendu: AAAA-MM-JJ ou JJ/MM/AAAA.`);
        continue;
      }

      // Time parsing
      const normalizeTime = (t: string) => {
        const match = t.trim().match(/^(\d{1,2})[h:](\d{2})$/);
        if (match) return `${match[1].padStart(2, '0')}:${match[2]}`;
        if (/^\d{1,2}$/.test(t.trim())) return `${t.trim().padStart(2, '0')}:00`;
        return t.trim();
      };

      const startTimeVal = normalizeTime(rawStart);
      const endTimeVal = normalizeTime(rawEnd);

      if (!/^\d{2}:\d{2}$/.test(startTimeVal) || !/^\d{2}:\d{2}$/.test(endTimeVal)) {
        warnings.push(`Ligne ${i + 1}: Horaires "${rawStart}" - "${rawEnd}" invalides. Attendu: HH:MM.`);
        continue;
      }

      // Break parsing
      let breakMin = 0;
      if (rawBreak) {
        const cleanBreak = rawBreak.toLowerCase().trim();
        if (cleanBreak.includes('m') || cleanBreak.includes('min')) {
          breakMin = parseInt(cleanBreak) || 0;
        } else if (cleanBreak.match(/^(\d{1,2})[h:](\d{2})$/)) {
          const m = cleanBreak.match(/^(\d{1,2})[h:](\d{2})$/);
          breakMin = (parseInt(m![1]) * 60) + parseInt(m![2]);
        } else if (cleanBreak.includes('h')) {
          const val = parseFloat(cleanBreak.replace('h', '.'));
          breakMin = isNaN(val) ? 0 : Math.round(val * 60);
        } else {
          const val = parseFloat(cleanBreak);
          if (!isNaN(val)) {
            if (val <= 5) {
              breakMin = Math.round(val * 60);
            } else {
              breakMin = Math.round(val);
            }
          }
        }
      }

      // Match agent
      let agentId = "";
      const matchingAgent = agents.find(a => 
        a.id === rawAgent || 
        a.name.toLowerCase() === rawAgent.toLowerCase() || 
        a.email.toLowerCase() === rawAgent.toLowerCase()
      );

      if (matchingAgent) {
        agentId = matchingAgent.id;
      } else {
        let tempAgent = Array.from(tempAgentNameMap.values()).find(a => 
          a.name.toLowerCase() === rawAgent.toLowerCase()
        );

        if (!tempAgent) {
          const id = `agent-imported-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
          tempAgent = {
            id,
            name: rawAgent,
            email: `${rawAgent.toLowerCase().replace(/\s+/g, ".")}@commune.fr`,
            role: "Agent Importé (CSV)",
            baseRate: defaultNewAgentRate,
            overtimeRateMultiplier: 1.25,
            nightRateMultiplier: 1.10,
            sundayMultiplier: 2.00
          };
          tempAgentNameMap.set(rawAgent, tempAgent);
          parsedAgentsList.push(tempAgent);
        }
        agentId = tempAgent.id;
      }

      const isHoliday = rawHoliday 
        ? (rawHoliday.toLowerCase() === "true" || rawHoliday.toLowerCase() === "oui" || rawHoliday === "1")
        : isFrenchHoliday(dateVal);

      parsedShiftsList.push({
        id: `shift-imported-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        agentId,
        date: dateVal,
        startTime: startTimeVal,
        endTime: endTimeVal,
        breakMinutes: breakMin,
        isHoliday,
        notes: rawNotes || "Importé via CSV"
      });
    }

    setParsedShifts(parsedShiftsList);
    setParsedAgents(parsedAgentsList);
    setImportWarnings(warnings);
  };

  const handleConfirmImport = () => {
    if (!onImportShiftsAndAgents || parsedShifts.length === 0) return;
    
    // Apply default base rate chosen by user to any newly auto-created agents
    const agentsWithSelectedRate = parsedAgents.map(a => ({
      ...a,
      baseRate: defaultNewAgentRate
    }));

    onImportShiftsAndAgents(parsedShifts, agentsWithSelectedRate);
    
    setExportMessage(`Importation réussie : ${parsedShifts.length} vacation(s) et ${parsedAgents.length} nouvel agent(s) ajoutés !`);
    
    // Auto-select the first imported agent so they can see their personal sheet immediately!
    if (parsedShifts.length > 0) {
      const firstAgentId = parsedShifts[0].agentId;
      setSelectedAgentId(firstAgentId);
    }
    
    // Reset states
    setParsedShifts([]);
    setParsedAgents([]);
    setImportWarnings([]);
    setImportedFilename("");
    setShowImportSection(false);

    setTimeout(() => {
      setExportMessage("");
    }, 5000);
  };

  const handleDownloadSampleTemplate = () => {
    const csvContent = "\uFEFF" + [
      "Agent;Date;Début;Fin;Pause;Commentaire",
      "Jean Dupont;2026-07-06;08:00;17:00;60;Accueil Mairie",
      "Alice Martin;2026-07-06;09:00;18:00;60;Supervision QG",
      "Nouveau Salarié;2026-07-07;08:30;17:30;1.0;Création Auto",
      "Jean Dupont;2026-07-07;21:00;06:00;60;Ronde de Nuit"
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "modele_pointages_agents.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Select first agent by default
  React.useEffect(() => {
    if (agents.length > 0 && !selectedAgentId) {
      setSelectedAgentId(agents[0].id);
    }
  }, [agents, selectedAgentId]);

  const activeAgent = agents.find((a) => a.id === selectedAgentId);

  // Weekly calculations
  const weeklySummaries = activeAgent 
    ? calculateWeeklySummaries(shifts, activeAgent, rules) 
    : [];

  const totalAgentHours = weeklySummaries.reduce((sum, item) => sum + item.totalNetHours, 0);
  const totalAgentRegular = weeklySummaries.reduce((sum, item) => sum + item.regularHours, 0);
  const totalAgentOvertime = weeklySummaries.reduce((sum, item) => sum + item.overtimeHours, 0);
  const totalAgentNight = weeklySummaries.reduce((sum, item) => sum + item.nightHours, 0);
  const totalAgentSunday = weeklySummaries.reduce((sum, item) => sum + item.sundayHours, 0);
  const totalAgentHoliday = weeklySummaries.reduce((sum, item) => sum + item.holidayHours, 0);

  // Monthly calculations
  const monthlySummaries = activeAgent
    ? calculateMonthlySummaries(shifts, activeAgent, rules)
    : [];

  // Auto-select first month when switching to monthly or agent changing
  React.useEffect(() => {
    if (activeAgent && monthlySummaries.length > 0) {
      const exists = monthlySummaries.some((m) => m.monthKey === selectedMonthKey);
      if (!exists) {
        setSelectedMonthKey(monthlySummaries[0].monthKey);
      }
    } else {
      setSelectedMonthKey("");
    }
  }, [activeAgent, monthlySummaries, selectedMonthKey]);

  const activeMonthlySummary = monthlySummaries.find((m) => m.monthKey === selectedMonthKey);

  const formatMonthKey = (key: string) => {
    if (!key) return "";
    const [year, month] = key.split("-");
    const months = [
      "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
      "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
    ];
    const idx = parseInt(month, 10) - 1;
    return `${months[idx]} ${year}`;
  };

  const handleExportCSV = () => {
    if (!activeAgent) return;
    setIsExporting(true);
    setExportMessage("Mise en forme du tableur Excel...");

    setTimeout(() => {
      const headers = [
        "Semaine",
        "Vacations",
        "Heures Nettes",
        "Heures Normales",
        "Heures Sup",
        "Heures Nuit",
        "Heures Dimanche",
        "Heures Ferie"
      ];

      const rows = weeklySummaries.map((s) => [
        s.weekKey,
        s.shiftsCount,
        s.totalNetHours.toFixed(2),
        s.regularHours.toFixed(2),
        s.overtimeHours.toFixed(2),
        s.nightHours.toFixed(2),
        s.sundayHours.toFixed(2),
        s.holidayHours.toFixed(2)
      ]);

      const csvContent = "\uFEFF" + [
        `Rapport Individuel de Temps de Travail - ${activeAgent.name}`,
        `Role: ${activeAgent.role}`,
        `Heures de nuit: ${rules.nightStart} a ${rules.nightEnd}`,
        "",
        headers.join(";"),
        ...rows.map(row => row.join(";")),
        "",
        `TOTAL;${weeklySummaries.length};${totalAgentHours.toFixed(2)};${totalAgentRegular.toFixed(2)};${totalAgentOvertime.toFixed(2)};${totalAgentNight.toFixed(2)};${totalAgentSunday.toFixed(2)}`
      ].join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `rapport_heures_${activeAgent.name.toLowerCase().replace(/\s+/g, "_")}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setExportMessage("Rapport CSV / Excel généré et téléchargé avec succès !");
      setTimeout(() => {
        setIsExporting(false);
        setExportMessage("");
      }, 3000);
    }, 1200);
  };

  const handleExportMonthlyCSV = () => {
    if (!activeAgent || !activeMonthlySummary) return;
    setIsExporting(true);
    setExportMessage("Mise en forme du relevé mensuel...");

    setTimeout(() => {
      const headers = [
        "Date",
        "Horaire",
        "Pause (h)",
        "Heures Nettes",
        "Heures Normales",
        "Heures Sup",
        "Heures Nuit",
        "Heures Dimanche",
        "Heures Férié",
        "Type Férié",
        "Salaire Brut Simulé (EUR)"
      ];

      const rows = activeMonthlySummary.shiftsDetail.map((d) => [
        d.date,
        `${d.startTime} - ${d.endTime}`,
        d.breakHours.toFixed(2),
        d.netHours.toFixed(2),
        d.regularHours.toFixed(2),
        d.overtimeHours.toFixed(2),
        d.nightHours.toFixed(2),
        d.sundayHours.toFixed(2),
        d.holidayHours.toFixed(2),
        d.holidayName || "-",
        d.grossPay.toFixed(2)
      ]);

      const csvContent = "\uFEFF" + [
        `Rapport Mensuel d'Activité et Majorations - ${activeAgent.name}`,
        `Mois: ${formatMonthKey(selectedMonthKey)}`,
        `Role: ${activeAgent.role}`,
        `Taux Horaire de Base: ${activeAgent.baseRate} EUR/h`,
        `Majoration Jours Feriés: ${(rules.holidayMultiplier ?? 2.00).toFixed(2)}x`,
        "",
        headers.join(";"),
        ...rows.map(row => row.join(";")),
        "",
        `TOTAL;${activeMonthlySummary.shiftsCount} vacations;${activeMonthlySummary.shiftsDetail.reduce((sum, d) => sum + d.breakHours, 0).toFixed(2)};${activeMonthlySummary.totalNetHours.toFixed(2)};${activeMonthlySummary.regularHours.toFixed(2)};${activeMonthlySummary.overtimeHours.toFixed(2)};${activeMonthlySummary.nightHours.toFixed(2)};${activeMonthlySummary.sundayHours.toFixed(2)};${activeMonthlySummary.holidayHours.toFixed(2)};;${activeMonthlySummary.grossPay.toFixed(2)}`
      ].join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `rapport_mensuel_${selectedMonthKey}_${activeAgent.name.toLowerCase().replace(/\s+/g, "_")}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setExportMessage("Rapport CSV mensuel généré avec succès !");
      setTimeout(() => {
        setIsExporting(false);
        setExportMessage("");
      }, 3000);
    }, 1200);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6" id="exports-panel">
      
      {/* CSV Import Wizard Banner - Collapsible */}
      <div className="lg:col-span-4 bg-[#0b0f19] rounded-2xl border border-slate-800 shadow-xl overflow-hidden print:hidden">
        <div className="p-5 sm:p-6 border-b border-slate-800/80 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gradient-to-r from-indigo-950/25 via-[#0b0f19] to-amber-950/15">
          <div className="flex items-start gap-3.5">
            <div className="bg-amber-500/10 text-amber-400 p-2.5 rounded-xl border border-amber-500/30">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-display font-bold text-white flex items-center gap-2">
                Importation Automatique de Pointages (Pointeuse CSV)
                <span className="text-[10px] uppercase bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded font-mono border border-emerald-500/20">
                  Calculateur auto activé
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Importez les horaires bruts de vos agents pour calculer automatiquement les majorations et générer leurs fiches individuelles de paie simulée.
              </p>
            </div>
          </div>
          
          <button
            onClick={() => setShowImportSection(!showImportSection)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border shrink-0 cursor-pointer ${
              showImportSection 
                ? "bg-slate-800 text-white border-slate-700" 
                : "bg-amber-600/15 hover:bg-amber-600/25 text-amber-400 border-amber-500/30"
            }`}
          >
            {showImportSection ? "Masquer l'outil d'import" : "Ouvrir l'outil d'import"}
          </button>
        </div>

        {showImportSection && (
          <div className="p-6 space-y-6 animate-fade-in border-b border-slate-800/40">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Left Column: File Drop & Basic Config */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                  Charger le Fichier de Pointage
                </h4>

                {/* Drag and Drop Box */}
                <label className="border-2 border-dashed border-slate-800 hover:border-indigo-500/50 bg-[#030712] hover:bg-indigo-950/5 p-6 rounded-2xl flex flex-col items-center justify-center text-center cursor-pointer transition-all group h-40">
                  <input 
                    type="file" 
                    accept=".csv" 
                    onChange={handleCSVUpload} 
                    className="hidden" 
                  />
                  <UploadCloud className="w-10 h-10 text-slate-500 group-hover:text-indigo-400 transition-colors mb-2.5" />
                  <p className="text-sm font-semibold text-slate-200 group-hover:text-white transition-colors">
                    {importedFilename ? `Sélectionné : ${importedFilename}` : "Cliquez pour choisir ou glisser-déposer votre fichier CSV"}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 font-mono">
                    Délimiteurs acceptés : Point-virgule (;) ou Virgule (,)
                  </p>
                </label>

                {/* New Agent Config */}
                <div className="bg-[#030712] p-4 rounded-xl border border-slate-800/80 space-y-3">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-semibold text-slate-400 block">
                      Taux Horaire par défaut (Nouveaux Agents)
                    </label>
                    <span className="text-[10px] font-mono text-indigo-400 bg-indigo-950/30 px-1.5 py-0.5 rounded">
                      Modifiable
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.10"
                      min="5"
                      max="100"
                      value={defaultNewAgentRate}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 12.50;
                        setDefaultNewAgentRate(val);
                        setParsedAgents(prev => prev.map(a => ({ ...a, baseRate: val })));
                      }}
                      className="w-full bg-[#070b15] border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                    <span className="absolute right-3 top-2 text-xs text-slate-500">€ / heure</span>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Si le CSV contient des agents non référencés, ils seront automatiquement créés avec ce taux horaire de base.
                  </p>
                </div>
              </div>

              {/* Right Column: Instructions & Results */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                    Instructions & Modèle de Remplissage
                  </h4>
                  <button
                    onClick={handleDownloadSampleTemplate}
                    className="flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-amber-400 hover:text-amber-300 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-800 transition-all cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Télécharger un modèle CSV
                  </button>
                </div>

                <div className="bg-[#030712] p-4 rounded-xl border border-slate-800/80 text-xs text-slate-400 space-y-2.5 leading-relaxed font-sans">
                  <p className="font-semibold text-slate-300">💡 Comment structurer votre fichier CSV ?</p>
                  <p>
                    Le fichier doit contenir au minimum les colonnes suivantes en en-tête (la casse et les accents sont gérés de manière adaptative) :
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-slate-400">
                    <li><strong className="text-indigo-400">Agent</strong> : Le nom complet, l'email ou l'identifiant de l'agent.</li>
                    <li><strong className="text-indigo-400">Date</strong> : Au format français <code className="bg-slate-900 px-1 rounded font-mono">JJ/MM/AAAA</code> ou standard ISO <code className="bg-slate-900 px-1 rounded font-mono">AAAA-MM-JJ</code>.</li>
                    <li><strong className="text-indigo-400">Début & Fin</strong> : Heures d'arrivée et de départ, par exemple <code className="bg-slate-900 px-1 rounded font-mono">08:00</code> et <code className="bg-slate-900 px-1 rounded font-mono">17:00</code>.</li>
                    <li><strong className="text-slate-300">Pause (Optionnel)</strong> : Durée en minutes (ex: <code className="bg-slate-900 px-1 rounded font-mono">60</code>) ou en heures décimales (ex: <code className="bg-slate-900 px-1 rounded font-mono">1.0</code>).</li>
                  </ul>
                  <p className="text-[10px] text-indigo-300 bg-indigo-950/25 p-2 rounded-lg border border-indigo-950/50">
                    ℹ️ Les jours fériés sont détectés automatiquement selon le calendrier républicain français ! De même, les heures de nuit et les heures supplémentaires sont recalculées instantanément.
                  </p>
                </div>

                {/* Import Statistics & Warnings */}
                {parsedShifts.length > 0 && (
                  <div className="bg-[#030712] p-4 rounded-xl border border-slate-800/80 space-y-3 animate-fade-in">
                    <h5 className="font-bold text-xs uppercase tracking-wider text-slate-300">Résultats du décodage :</h5>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="bg-indigo-950/25 border border-indigo-950/50 p-2.5 rounded-lg flex flex-col justify-between">
                        <span className="text-slate-400 font-medium">Vacations lues</span>
                        <span className="text-lg font-black font-mono text-white mt-0.5">{parsedShifts.length}</span>
                      </div>
                      <div className="bg-amber-950/25 border border-amber-950/50 p-2.5 rounded-lg flex flex-col justify-between">
                        <span className="text-slate-400 font-medium">Nouveaux agents</span>
                        <span className="text-lg font-black font-mono text-white mt-0.5">{parsedAgents.length}</span>
                      </div>
                    </div>

                    {importWarnings.length > 0 && (
                      <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                        <p className="text-[10px] font-bold text-amber-400 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Avertissements ({importWarnings.length}) :
                        </p>
                        {importWarnings.map((warn, wIdx) => (
                          <p key={wIdx} className="text-[10px] font-mono text-slate-500 bg-[#070b15] p-1 rounded border border-slate-900 truncate" title={warn}>
                            • {warn}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Preview Table of Parsed Shifts */}
            {parsedShifts.length > 0 && (
              <div className="space-y-3 border-t border-slate-800/80 pt-6 animate-fade-in">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Aperçu avant importation définitive
                </h4>

                <div className="overflow-x-auto max-h-60 rounded-xl border border-slate-800 bg-[#030712]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 font-semibold font-mono">
                        <th className="py-2.5 px-4">Agent</th>
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4 text-center">Horaires</th>
                        <th className="py-2.5 px-4 text-center">Pause</th>
                        <th className="py-2.5 px-4 text-center">Férié / Dim.</th>
                        <th className="py-2.5 px-4 text-center">Statut Agent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/40 font-mono text-slate-300">
                      {parsedShifts.map((sh, sIdx) => {
                        const isNewAgent = parsedAgents.some(a => a.id === sh.agentId);
                        const agentName = isNewAgent 
                          ? parsedAgents.find(a => a.id === sh.agentId)?.name 
                          : agents.find(a => a.id === sh.agentId)?.name || "Agent Inconnu";
                        
                        const isSun = new Date(sh.date).getDay() === 0;

                        return (
                          <tr key={sIdx} className="hover:bg-slate-900/50">
                            <td className="py-2 px-4 font-sans font-bold text-slate-100">{agentName}</td>
                            <td className="py-2 px-4">{new Date(sh.date).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</td>
                            <td className="py-2 px-4 text-center text-slate-400">{sh.startTime} - {sh.endTime}</td>
                            <td className="py-2 px-4 text-center">{sh.breakMinutes} min</td>
                            <td className="py-2 px-4 text-center">
                              {sh.isHoliday && <span className="text-[10px] bg-sky-500/10 text-sky-400 px-1.5 py-0.5 rounded font-bold border border-sky-500/20 mr-1">Férié</span>}
                              {isSun && <span className="text-[10px] bg-rose-500/10 text-rose-400 px-1.5 py-0.5 rounded font-bold border border-rose-500/20">Dim</span>}
                              {!sh.isHoliday && !isSun && <span className="text-slate-600">-</span>}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isNewAgent ? (
                                <span className="inline-flex items-center gap-1 text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-full font-sans font-semibold border border-amber-500/20">
                                  Nouveau ({defaultNewAgentRate.toFixed(2)}€/h)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full font-sans font-semibold border border-emerald-500/20">
                                  Existant
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Import Confirmation Button panel */}
                <div className="flex flex-col sm:flex-row justify-end items-center gap-3 bg-[#030712] p-4 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-400">
                    Prêt à injecter ces données ? Toutes les fiches personnelles de paie seront générées automatiquement pour chacun des agents ci-dessus.
                  </span>
                  <div className="flex gap-2.5 shrink-0">
                    <button
                      onClick={() => {
                        setParsedShifts([]);
                        setParsedAgents([]);
                        setImportWarnings([]);
                        setImportedFilename("");
                      }}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      onClick={handleConfirmImport}
                      className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-950/20 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      Confirmer l'importation &amp; Générer les fiches
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Side agent selector */}
      <div className="lg:col-span-1 space-y-4 print:hidden">
        <div className="bg-[#0b0f19] p-5 rounded-2xl border border-slate-800 shadow-lg space-y-3">
          <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider">Choisir un Agent</h3>
          <div className="space-y-1.5">
            {agents.map((agent) => {
              const isSelected = agent.id === selectedAgentId;
              
              return (
                <button
                  key={agent.id}
                  onClick={() => setSelectedAgentId(agent.id)}
                  className={`w-full text-left p-3.5 rounded-xl border text-sm font-medium transition-all flex items-center justify-between cursor-pointer ${
                    isSelected
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-md"
                      : "bg-[#030712] hover:bg-[#0e1424] text-slate-300 border-slate-800/80"
                  }`}
                >
                  <div className="truncate">
                    <p className="font-bold truncate">{agent.name}</p>
                    <p className={`text-[11px] truncate mt-0.5 ${isSelected ? "text-indigo-200" : "text-slate-500"}`}>
                      {agent.role}
                    </p>
                  </div>
                  <ChevronRight className={`w-4 h-4 shrink-0 transition-transform ${isSelected ? "translate-x-0.5 text-white" : "text-slate-500"}`} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Month Selector for Monthly report type */}
        {reportType === "monthly" && activeAgent && monthlySummaries.length > 0 && (
          <div className="bg-[#0b0f19] p-5 rounded-2xl border border-slate-800 shadow-lg space-y-3 animate-fade-in">
            <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-400" />
              Sélectionner le Mois
            </h3>
            <div className="space-y-1.5">
              {monthlySummaries.map((summary) => {
                const isSelected = summary.monthKey === selectedMonthKey;
                return (
                  <button
                    key={summary.monthKey}
                    onClick={() => setSelectedMonthKey(summary.monthKey)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-mono transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? "bg-amber-600 text-white border-amber-600 shadow-md"
                        : "bg-[#030712] hover:bg-[#0e1424] text-slate-300 border-slate-800/80"
                    }`}
                  >
                    <span>{formatMonthKey(summary.monthKey)}</span>
                    <span className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-400">
                      {summary.shiftsCount} vac.
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Preview Container */}
      <div className="lg:col-span-3 space-y-4 print:col-span-4">
        
        {/* Navigation Tabs (print hidden) */}
        {activeAgent && (
          <div className="flex bg-[#0b0f19] p-1 rounded-xl border border-slate-800 print:hidden shadow-md">
            <button
              onClick={() => setReportType("weekly")}
              className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                reportType === "weekly"
                  ? "bg-indigo-600/15 text-indigo-400 border border-indigo-500/30"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Rapport Hebdomadaire
            </button>
            <button
              onClick={() => setReportType("monthly")}
              className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                reportType === "monthly"
                  ? "bg-amber-600/15 text-amber-400 border border-amber-500/30"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
              }`}
            >
              <FileText className="w-4 h-4" />
              Récapitulatif Mensuel (PDF)
            </button>
          </div>
        )}

        {/* Actions panel */}
        {activeAgent && (
          <div className="bg-[#0b0f19] p-5 rounded-2xl border border-slate-800 shadow-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:hidden">
            <div>
              <h3 className="text-lg font-display font-bold text-white">
                {reportType === "weekly" ? "Rapport d'activité" : "Récapitulatif mensuel"} de {activeAgent.name}
              </h3>
              <p className="text-sm text-slate-400 font-mono">
                {reportType === "weekly" 
                  ? `${weeklySummaries.length} semaine(s) d'activité enregistrée(s)`
                  : `${monthlySummaries.length} mois d'activité enregistré(s)`
                }
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={reportType === "weekly" ? handleExportCSV : handleExportMonthlyCSV}
                disabled={isExporting}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-md cursor-pointer"
              >
                {isExporting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <FileSpreadsheet className="w-4 h-4" />
                )}
                Exporter Excel (CSV)
              </button>

              <button
                onClick={handlePrint}
                className={`flex items-center gap-2 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-md cursor-pointer ${
                  reportType === "weekly" ? "bg-indigo-600 hover:bg-indigo-700" : "bg-amber-600 hover:bg-amber-700"
                }`}
              >
                <Printer className="w-4 h-4" />
                {reportType === "weekly" ? "Imprimer / PDF" : "Générer PDF officiel"}
              </button>
            </div>
          </div>
        )}

        {/* Feedback Messages */}
        {exportMessage && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-sm font-medium flex items-center gap-2 animate-pulse print:hidden">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            <span>{exportMessage}</span>
          </div>
        )}

        {/* Payslip / Report Preview */}
        {!activeAgent ? (
          <div className="bg-[#0b0f19] p-12 text-center text-slate-500 rounded-2xl border border-slate-800 shadow-lg">
            <ShieldAlert className="w-12 h-12 mx-auto stroke-1 text-slate-600 mb-3" />
            <p className="text-base font-semibold text-slate-300">Aucun rapport disponible</p>
            <p className="text-sm text-slate-500 mt-1">Veuillez d'abord configurer des agents et des plannings.</p>
          </div>
        ) : reportType === "weekly" ? (
          /* WEEKLY PREVIEW */
          <div id="print-area" className="bg-[#0b0f19] p-8 rounded-2xl border border-slate-800 shadow-lg space-y-6 print:bg-white print:text-slate-900 print:border-none print:shadow-none print:p-0">
            {/* Report Header */}
            <div className="flex justify-between items-start border-b border-slate-800 pb-6 print:border-slate-200">
              <div className="space-y-1.5">
                <span className="text-xs uppercase font-extrabold tracking-wider bg-slate-800 text-slate-300 px-2.5 py-1 rounded print:bg-slate-100 print:text-slate-700">
                  Relevé d'Heures d'Activité (Hebdomadaire)
                </span>
                <h2 className="text-2xl font-display font-black text-white mt-2 print:text-slate-900">{activeAgent.name}</h2>
                <p className="text-sm text-slate-400 print:text-slate-600">{activeAgent.role}</p>
                <p className="text-xs text-slate-500 font-mono print:text-slate-400">{activeAgent.email}</p>
              </div>

              <div className="text-right space-y-1 text-xs">
                <p className="font-bold text-slate-200 print:text-slate-800">ADMINISTRATION &amp; COLLECTIVITÉ</p>
                <p className="text-slate-400 print:text-slate-500">Service Planification &amp; RH</p>
                <p className="text-[10px] text-slate-500 font-mono mt-1">Calculateur V1.0</p>
                <div className="inline-flex items-center gap-1.5 bg-slate-900 border border-slate-800 px-2.5 py-1 rounded text-[10px] text-slate-400 font-mono mt-2 print:bg-slate-50 print:border-slate-200 print:text-slate-600">
                  <Calendar className="w-3 h-3 text-slate-500 print:text-slate-400" />
                  Date d'édition: {new Date().toLocaleDateString("fr-FR")}
                </div>
              </div>
            </div>

            {/* Targets & Rules reminder */}
            <div className="bg-[#0e1424] rounded-xl p-4 border border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs print:bg-slate-50 print:border-slate-200">
              <div>
                <p className="text-slate-500 print:text-slate-400 font-medium">Cumul Hebdomadaire</p>
                <p className="font-mono font-bold text-slate-200 print:text-slate-800 text-sm mt-0.5">40 h / semaine</p>
              </div>
              <div>
                <p className="text-slate-500 print:text-slate-400 font-medium">Cible Mensuelle</p>
                <p className="font-mono font-bold text-slate-200 print:text-slate-800 text-sm mt-0.5">160 h / mois</p>
              </div>
              <div>
                <p className="text-slate-500 print:text-slate-400 font-medium">Horaire de Jour</p>
                <p className="font-mono font-bold text-slate-200 print:text-slate-800 text-sm mt-0.5">08:00 - 17:00</p>
              </div>
              <div>
                <p className="text-slate-500 print:text-slate-400 font-medium">Pause Fixe Obligatoire</p>
                <p className="font-mono font-bold text-amber-400 print:text-amber-800 text-sm mt-0.5">14:00 - 15:00 (1h)</p>
              </div>
            </div>

            {/* Table */}
            <div>
              <h4 className="font-display font-bold text-slate-400 print:text-slate-500 mb-3 text-sm uppercase tracking-wider">Détail du temps de travail (par semaine ISO)</h4>
              
              {weeklySummaries.length === 0 ? (
                <div className="py-8 text-center text-slate-500 border border-dashed border-slate-800 rounded-xl bg-[#030712] print:bg-slate-50/50 print:border-slate-200">
                  Aucune donnée d'activité trouvée pour cet agent.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse border border-slate-800 print:border-slate-200">
                    <thead>
                      <tr className="bg-slate-900 border-b border-slate-800 text-slate-300 text-xs font-bold font-mono print:bg-slate-100 print:border-slate-200 print:text-slate-700">
                        <th className="py-3 px-4">Semaine</th>
                        <th className="py-3 px-4 text-center">Vacations</th>
                        <th className="py-3 px-4 text-center">Heures Nettes</th>
                        <th className="py-3 px-4 text-center">Heures Normales</th>
                        <th className="py-3 px-4 text-center">Heures Sup.</th>
                        <th className="py-3 px-4 text-center">Dont Nuit</th>
                        <th className="py-3 px-4 text-center">Dont Dimanche</th>
                        <th className="py-3 px-4 text-center">Dont Férié</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 text-xs text-slate-300 font-mono print:divide-slate-100 print:text-slate-700">
                      {weeklySummaries.map((summary) => (
                        <tr key={summary.weekKey} className="hover:bg-[#0e1424] transition-colors print:hover:bg-slate-50/50">
                          <td className="py-3 px-4 font-bold text-slate-100 print:text-slate-800">{summary.weekKey}</td>
                          <td className="py-3 px-4 text-center">{summary.shiftsCount}</td>
                          <td className="py-3 px-4 text-center font-bold text-white print:text-slate-800">{summary.totalNetHours.toFixed(1)} h</td>
                          <td className="py-3 px-4 text-center">{summary.regularHours.toFixed(1)} h</td>
                          <td className="py-3 px-4 text-center text-amber-400 font-semibold print:text-amber-700">{summary.overtimeHours.toFixed(1)} h</td>
                          <td className="py-3 px-4 text-center text-violet-400 print:text-violet-700">{summary.nightHours.toFixed(1)} h</td>
                          <td className="py-3 px-4 text-center text-rose-400 print:text-rose-700">{summary.sundayHours.toFixed(1)} h</td>
                          <td className="py-3 px-4 text-center text-sky-400 print:text-sky-700">{summary.holidayHours.toFixed(1)} h</td>
                        </tr>
                      ))}
                      
                      {/* Total row */}
                      <tr className="bg-slate-950 font-bold border-t-2 border-slate-800 text-slate-200 print:bg-slate-50 print:border-slate-200 print:text-slate-800">
                        <td className="py-4 px-4 font-sans text-sm">TOTAL</td>
                        <td className="py-4 px-4 text-center">{weeklySummaries.reduce((sum, s) => sum + s.shiftsCount, 0)}</td>
                        <td className="py-4 px-4 text-center text-sm text-white print:text-slate-800">{totalAgentHours.toFixed(1)} h</td>
                        <td className="py-4 px-4 text-center">{totalAgentRegular.toFixed(1)} h</td>
                        <td className="py-4 px-4 text-center text-amber-400 print:text-amber-700">{totalAgentOvertime.toFixed(1)} h</td>
                        <td className="py-4 px-4 text-center text-violet-400 print:text-violet-700">{totalAgentNight.toFixed(1)} h</td>
                        <td className="py-4 px-4 text-center text-rose-400 print:text-rose-700">{totalAgentSunday.toFixed(1)} h</td>
                        <td className="py-4 px-4 text-center text-sky-400 print:text-sky-700">{totalAgentHoliday.toFixed(1)} h</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Verification Watermark & Signatures */}
            <div className="grid grid-cols-2 gap-8 pt-8 border-t border-dashed border-slate-800 mt-8 text-xs print:border-slate-200">
              <div className="space-y-4">
                <p className="font-bold text-slate-500 uppercase tracking-wide">Signature de l'Agent</p>
                <div className="h-20 border border-dashed border-slate-800 rounded-xl bg-[#030712] flex items-center justify-center text-slate-600 print:bg-slate-50 print:border-slate-200 print:text-slate-300">
                  [ Bon pour accord pour validation des heures ]
                </div>
              </div>
              <div className="space-y-4 text-right">
                <p className="font-bold text-slate-500 uppercase tracking-wide">Cachet & Signature RH</p>
                <div className="h-20 border border-dashed border-slate-800 rounded-xl bg-[#030712] flex items-center justify-center text-slate-600 print:bg-slate-50 print:border-slate-200 print:text-slate-300">
                  [ Visa du service RH ]
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* MONTHLY PREVIEW */
          <div id="print-area" className="bg-[#0b0f19] p-8 rounded-2xl border border-slate-800 shadow-lg space-y-6 print:bg-white print:text-slate-900 print:border-none print:shadow-none print:p-0">
            {/* Header */}
            <div className="flex justify-between items-start border-b border-slate-800 pb-6 print:border-slate-200">
              <div className="space-y-1.5">
                <span className="text-xs uppercase font-extrabold tracking-wider bg-amber-600/10 text-amber-400 border border-amber-500/20 px-2.5 py-1 rounded print:bg-slate-100 print:text-slate-700 print:border-none">
                  Fiche Récapitulative Mensuelle d'Activité
                </span>
                <h2 className="text-2xl font-display font-black text-white mt-2 print:text-slate-900">
                  {activeAgent.name}
                </h2>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400 print:text-slate-600">
                  <span className="flex items-center gap-1"><User className="w-3.5 h-3.5" /> {activeAgent.role}</span>
                  <span>•</span>
                  <span>{activeAgent.email}</span>
                </div>
                {selectedMonthKey && (
                  <p className="text-sm font-bold text-amber-400 print:text-amber-800 font-sans mt-1">
                    Mois de facturation : {formatMonthKey(selectedMonthKey)}
                  </p>
                )}
              </div>

              <div className="text-right space-y-1 text-xs">
                <p className="font-black text-slate-200 print:text-slate-800 flex items-center justify-end gap-1.5">
                  <Building2 className="w-4 h-4 text-indigo-400 print:text-indigo-700" />
                  ADMINISTRATION &amp; COLLECTIVITÉ
                </p>
                <p className="text-slate-400 print:text-slate-500">Service des Ressources Humaines</p>
                <p className="text-[10px] text-slate-500 font-mono">ID Agent: {activeAgent.id}</p>
                <div className="inline-flex items-center gap-1.5 bg-slate-900 border border-slate-800 px-2.5 py-1 rounded text-[10px] text-slate-400 font-mono mt-2 print:bg-slate-50 print:border-slate-200 print:text-slate-600">
                  <Calendar className="w-3 h-3 text-slate-500" />
                  Date d'édition: {new Date().toLocaleDateString("fr-FR")}
                </div>
              </div>
            </div>

            {/* Empty state monthly */}
            {!activeMonthlySummary ? (
              <div className="py-12 text-center text-slate-500 border border-dashed border-slate-800 rounded-xl bg-[#030712] print:bg-slate-50 print:border-slate-200">
                <ShieldAlert className="w-10 h-10 mx-auto text-slate-600 mb-2" />
                Aucun relevé mensuel généré. Veuillez d'abord ajouter des plannings pour cet agent.
              </div>
            ) : (
              <>
                {/* KPIs grid for Month */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5 text-xs print:grid-cols-5">
                  <div className="bg-[#030712] rounded-xl p-3 border border-slate-800/80 print:bg-slate-50 print:border-slate-200">
                    <p className="text-slate-500 font-medium">Heures Nettes</p>
                    <p className="font-mono font-black text-white print:text-slate-900 text-lg mt-0.5">
                      {activeMonthlySummary.totalNetHours.toFixed(1)} h
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">{activeMonthlySummary.shiftsCount} vacations</p>
                  </div>
                  <div className="bg-[#030712] rounded-xl p-3 border border-slate-800/80 print:bg-slate-50 print:border-slate-200">
                    <p className="text-slate-500 font-medium">Heures Sup.</p>
                    <p className="font-mono font-black text-amber-400 print:text-amber-800 text-lg mt-0.5">
                      {activeMonthlySummary.overtimeHours.toFixed(1)} h
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Seuil: {rules.weeklyThreshold}h/sem.</p>
                  </div>
                  <div className="bg-[#030712] rounded-xl p-3 border border-slate-800/80 print:bg-slate-50 print:border-slate-200">
                    <p className="text-slate-500 font-medium">Heures de Nuit</p>
                    <p className="font-mono font-black text-violet-400 print:text-violet-800 text-lg mt-0.5">
                      {activeMonthlySummary.nightHours.toFixed(1)} h
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">De {rules.nightStart} à {rules.nightEnd}</p>
                  </div>
                  <div className="bg-[#030712] rounded-xl p-3 border border-slate-800/80 print:bg-slate-50 print:border-slate-200">
                    <p className="text-slate-500 font-medium">Heures Dimanche</p>
                    <p className="font-mono font-black text-rose-400 print:text-rose-800 text-lg mt-0.5">
                      {activeMonthlySummary.sundayHours.toFixed(1)} h
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Maj.: {(activeAgent.sundayMultiplier).toFixed(2)}x</p>
                  </div>
                  <div className="bg-[#030712] rounded-xl p-3 border border-slate-800/80 print:bg-slate-50 print:border-slate-200">
                    <p className="text-slate-500 font-medium">Jours Fériés</p>
                    <p className="font-mono font-black text-sky-400 print:text-sky-800 text-lg mt-0.5">
                      {activeMonthlySummary.holidayHours.toFixed(1)} h
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Maj.: {(rules.holidayMultiplier ?? 2.00).toFixed(2)}x</p>
                  </div>
                </div>

                {/* Table details for Month */}
                <div>
                  <h4 className="font-display font-bold text-slate-400 print:text-slate-500 mb-2.5 text-xs uppercase tracking-wider">
                    Détail Chronologique des Jours Travaillés
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse border border-slate-800 print:border-slate-200 text-[11px]">
                      <thead>
                        <tr className="bg-slate-900 border-b border-slate-800 text-slate-300 font-bold font-mono print:bg-slate-100 print:border-slate-200 print:text-slate-700">
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Horaires</th>
                          <th className="py-2.5 px-2 text-center">Pause</th>
                          <th className="py-2.5 px-2 text-center">H. Nettes</th>
                          <th className="py-2.5 px-2 text-center text-slate-300 print:text-slate-700">H. Normales</th>
                          <th className="py-2.5 px-2 text-center text-amber-400 print:text-amber-800">H. Sup</th>
                          <th className="py-2.5 px-2 text-center text-violet-400 print:text-violet-800">Nuit</th>
                          <th className="py-2.5 px-2 text-center text-rose-400 print:text-rose-800">Dimanche</th>
                          <th className="py-2.5 px-3 text-center text-sky-400 print:text-sky-800">Férié</th>
                          <th className="py-2.5 px-3 text-right">Montant Brut</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300 print:divide-slate-200 print:text-slate-700">
                        {activeMonthlySummary.shiftsDetail.map((detail) => {
                          const dateObj = new Date(detail.date);
                          const formattedFrDate = dateObj.toLocaleDateString("fr-FR", {
                            weekday: "short",
                            day: "numeric",
                            month: "short"
                          });

                          return (
                            <tr key={detail.id} className="hover:bg-[#0e1424] transition-colors print:hover:bg-slate-50/50">
                              <td className="py-2 px-3 font-bold text-slate-200 print:text-slate-800 capitalize">
                                {formattedFrDate}
                              </td>
                              <td className="py-2 px-3 text-slate-400 print:text-slate-500">
                                {detail.startTime} - {detail.endTime}
                              </td>
                              <td className="py-2 px-2 text-center text-slate-500">
                                {detail.breakHours > 0 ? `${detail.breakHours.toFixed(1)}h` : "-"}
                              </td>
                              <td className="py-2 px-2 text-center font-bold text-slate-200 print:text-slate-800">
                                {detail.netHours.toFixed(1)} h
                              </td>
                              <td className="py-2 px-2 text-center">
                                {detail.regularHours.toFixed(1)} h
                              </td>
                              <td className="py-2 px-2 text-center text-amber-400 print:text-amber-700 font-semibold">
                                {detail.overtimeHours > 0 ? `${detail.overtimeHours.toFixed(1)} h` : "-"}
                              </td>
                              <td className="py-2 px-2 text-center text-violet-400 print:text-violet-700">
                                {detail.nightHours > 0 ? `${detail.nightHours.toFixed(1)} h` : "-"}
                              </td>
                              <td className="py-2 px-2 text-center text-rose-400 print:text-rose-700">
                                {detail.sundayHours > 0 ? `${detail.sundayHours.toFixed(1)} h` : "-"}
                              </td>
                              <td className="py-2 px-3 text-center">
                                {detail.isHoliday ? (
                                  <span className="inline-block px-1.5 py-0.5 bg-sky-500/10 border border-sky-500/20 text-sky-400 text-[10px] font-semibold rounded max-w-[100px] truncate" title={detail.holidayName}>
                                    {detail.holidayName || "Férié"}
                                  </span>
                                ) : (
                                  "-"
                                )}
                              </td>
                              <td className="py-2 px-3 text-right font-bold text-emerald-400 print:text-emerald-700">
                                {detail.grossPay.toFixed(2)} €
                              </td>
                            </tr>
                          );
                        })}

                        {/* Summary Total line */}
                        <tr className="bg-slate-950 font-bold border-t border-slate-800 text-slate-200 print:bg-slate-50 print:border-slate-200 print:text-slate-800">
                          <td className="py-3 px-3 font-sans text-xs uppercase" colSpan={2}>
                            Cumul mensuel
                          </td>
                          <td className="py-3 px-2 text-center text-slate-500">
                            {activeMonthlySummary.shiftsDetail.reduce((sum, d) => sum + d.breakHours, 0).toFixed(1)}h
                          </td>
                          <td className="py-3 px-2 text-center text-white print:text-slate-900 font-black">
                            {activeMonthlySummary.totalNetHours.toFixed(1)} h
                          </td>
                          <td className="py-3 px-2 text-center">
                            {activeMonthlySummary.regularHours.toFixed(1)} h
                          </td>
                          <td className="py-3 px-2 text-center text-amber-400 print:text-amber-800 font-bold">
                            {activeMonthlySummary.overtimeHours.toFixed(1)} h
                          </td>
                          <td className="py-3 px-2 text-center text-violet-400 print:text-violet-700 font-bold">
                            {activeMonthlySummary.nightHours.toFixed(1)} h
                          </td>
                          <td className="py-3 px-2 text-center text-rose-400 print:text-rose-700 font-bold">
                            {activeMonthlySummary.sundayHours.toFixed(1)} h
                          </td>
                          <td className="py-3 px-3 text-center text-sky-400 print:text-sky-800 font-bold">
                            {activeMonthlySummary.holidayHours.toFixed(1)} h
                          </td>
                          <td className="py-3 px-3 text-right text-emerald-400 print:text-emerald-700 text-sm font-black">
                            {activeMonthlySummary.grossPay.toFixed(2)} €
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Salary Simulation Breakdown */}
                <div className="bg-[#0e1424] rounded-2xl p-5 border border-slate-800/80 space-y-4 print:bg-slate-50 print:border-slate-200">
                  <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3 print:border-slate-300">
                    <Euro className="w-5 h-5 text-emerald-400 print:text-emerald-700" />
                    <h4 className="font-display font-bold text-white text-sm uppercase tracking-wider print:text-slate-950">
                      Calcul des Majorations &amp; Évaluation de la Rémunération Brute
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-slate-300 print:text-slate-800">
                    <div className="space-y-2">
                      <div className="flex justify-between items-center py-1 border-b border-slate-800/40 print:border-slate-200">
                        <span className="font-medium">Salaire de Base (Heures normales)</span>
                        <span className="font-mono text-slate-400 print:text-slate-600">
                          {activeMonthlySummary.regularHours.toFixed(1)}h × {activeAgent.baseRate.toFixed(2)}€ =
                        </span>
                        <span className="font-mono font-bold text-white print:text-slate-900">
                          {activeMonthlySummary.basePay.toFixed(2)} €
                        </span>
                      </div>

                      <div className="flex justify-between items-center py-1 border-b border-slate-800/40 print:border-slate-200">
                        <span className="font-medium flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                          Heures Supplémentaires ({activeAgent.overtimeRateMultiplier.toFixed(2)}x)
                        </span>
                        <span className="font-mono text-slate-400 print:text-slate-600">
                          {activeMonthlySummary.overtimeHours.toFixed(1)}h × {(activeAgent.baseRate * activeAgent.overtimeRateMultiplier).toFixed(2)}€ =
                        </span>
                        <span className="font-mono font-bold text-amber-400 print:text-amber-800">
                          {activeMonthlySummary.overtimePay.toFixed(2)} €
                        </span>
                      </div>

                      <div className="flex justify-between items-center py-1 border-b border-slate-800/40 print:border-slate-200">
                        <span className="font-medium flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-violet-400"></span>
                          Majoration Heures de Nuit (+{( (activeAgent.nightRateMultiplier - 1) * 100 ).toFixed(0)}%)
                        </span>
                        <span className="font-mono text-slate-400 print:text-slate-600">
                          {activeMonthlySummary.nightHours.toFixed(1)}h × {(activeAgent.baseRate * (activeAgent.nightRateMultiplier - 1)).toFixed(2)}€ =
                        </span>
                        <span className="font-mono font-bold text-violet-400 print:text-violet-800">
                          {activeMonthlySummary.nightPremium.toFixed(2)} €
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center py-1 border-b border-slate-800/40 print:border-slate-200">
                        <span className="font-medium flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                          Majoration Dimanches (+{( (activeAgent.sundayMultiplier - 1) * 100 ).toFixed(0)}%)
                        </span>
                        <span className="font-mono text-slate-400 print:text-slate-600">
                          {activeMonthlySummary.sundayHours.toFixed(1)}h × {(activeAgent.baseRate * (activeAgent.sundayMultiplier - 1)).toFixed(2)}€ =
                        </span>
                        <span className="font-mono font-bold text-rose-400 print:text-rose-800">
                          {activeMonthlySummary.sundayPremium.toFixed(2)} €
                        </span>
                      </div>

                      <div className="flex justify-between items-center py-1 border-b border-slate-800/40 print:border-slate-200">
                        <span className="font-medium flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
                          Majoration Jours Fériés (+{(((rules.holidayMultiplier ?? 2.00) - 1) * 100).toFixed(0)}%)
                        </span>
                        <span className="font-mono text-slate-400 print:text-slate-600">
                          {activeMonthlySummary.holidayHours.toFixed(1)}h × {(activeAgent.baseRate * ((rules.holidayMultiplier ?? 2.00) - 1)).toFixed(2)}€ =
                        </span>
                        <span className="font-mono font-bold text-sky-400 print:text-sky-800">
                          {activeMonthlySummary.holidayPremium.toFixed(2)} €
                        </span>
                      </div>

                      <div className="flex justify-between items-center py-2.5 bg-slate-950/60 rounded-xl px-3 mt-3 border border-slate-800 print:bg-slate-200/50 print:border-slate-300">
                        <span className="text-sm font-bold uppercase text-white print:text-slate-900">Total Évalué (Brut)</span>
                        <span className="font-mono text-lg font-black text-emerald-400 print:text-emerald-800">
                          {activeMonthlySummary.grossPay.toFixed(2)} €
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Informative text */}
                  <div className="p-3 bg-indigo-950/20 border border-indigo-950/50 rounded-xl text-[10px] text-indigo-300 print:bg-slate-50 print:border-slate-200 print:text-slate-500">
                    <span className="font-bold">Note de validation :</span> Cette simulation intègre de manière autoritative l'ensemble des modulations réglementaires du temps de travail (heures supplémentaires au-delà de {rules.weeklyThreshold}h hebdomadaires, heures de nuit définies de {rules.nightStart} à {rules.nightEnd}, majorations des dimanches propres à l'agent ({activeAgent.sundayMultiplier.toFixed(2)}x) et des jours fériés légaux ({rules.holidayMultiplier ?? 2.00}x).
                  </div>
                </div>

                {/* Signatures & Watermarks */}
                <div className="grid grid-cols-2 gap-8 pt-6 border-t border-dashed border-slate-800 mt-6 text-xs print:border-slate-300">
                  <div className="space-y-3.5">
                    <p className="font-bold text-slate-500 uppercase tracking-wide">Signature de l'Agent</p>
                    <div className="h-16 border border-dashed border-slate-800 rounded-xl bg-[#030712] flex items-center justify-center text-[10px] text-slate-600 font-mono print:bg-slate-50 print:border-slate-200 print:text-slate-400">
                      [ Bon pour accord des heures du mois ]
                    </div>
                  </div>
                  <div className="space-y-3.5 text-right">
                    <p className="font-bold text-slate-500 uppercase tracking-wide">Visa Direction des Ressources Humaines</p>
                    <div className="h-16 border border-dashed border-slate-800 rounded-xl bg-[#030712] flex items-center justify-center text-[10px] text-slate-600 font-mono print:bg-slate-50 print:border-slate-200 print:text-slate-400">
                      [ Certifié exact et transmis pour paie ]
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

    </div>
  );
}
