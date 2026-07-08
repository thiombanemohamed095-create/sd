import React from "react";
import { Agent, Shift, WorkRules, Absence } from "../types";
import { calculateShift, calculateWeeklySummaries, getWeekKey } from "../utils/calculations";
import { 
  Users, 
  Clock, 
  Moon, 
  TrendingUp, 
  DollarSign, 
  CalendarDays,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Bell,
  ShieldAlert,
  Info,
  TrendingDown,
  LineChart as LineIcon
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from "recharts";

interface DashboardProps {
  agents: Agent[];
  shifts: Shift[];
  rules: WorkRules;
  absences?: Absence[];
}

export default function Dashboard({ agents, shifts, rules, absences = [] }: DashboardProps) {
  // Aggregate stats
  const totalAgents = agents.length;
  const totalShifts = shifts.length;

  let totalNetHours = 0;
  let totalNightHours = 0;
  let totalOvertimeHours = 0;
  let totalSundayHours = 0;
  let totalHolidayHours = 0;

  shifts.forEach((shift) => {
    const agent = agents.find((a) => a.id === shift.agentId);
    if (agent) {
      const calc = calculateShift(shift, agent, rules);
      totalNetHours += calc.netHours;
      totalNightHours += calc.nightHours;
      totalOvertimeHours += calc.overtimeHours;
      totalSundayHours += calc.sundayHours;
      totalHolidayHours += calc.holidayHours;
    }
  });

  // Group shifts by agent and calculate cumulative 160h monthly progress statistics
  const agentMonthlyProgress = agents.map((agent) => {
    const agentShifts = shifts.filter((s) => s.agentId === agent.id);
    let totalOvertimeHours = 0;
    const totalHours = agentShifts.reduce((sum, s) => {
      const calc = calculateShift(s, agent, rules);
      totalOvertimeHours += calc.overtimeHours;
      return sum + calc.netHours;
    }, 0);

    const targetQuota = 160; // 160h monthly target
    const percent = Math.min((totalHours / targetQuota) * 100, 100);
    const isCompleted = totalHours >= targetQuota;
    const remainingHours = Math.max(0, targetQuota - totalHours);
    const surplusHours = Math.max(0, totalHours - targetQuota);

    return {
      agent,
      totalHours,
      totalOvertimeHours,
      percent,
      isCompleted,
      remainingHours,
      surplusHours,
    };
  }).sort((a, b) => b.totalHours - a.totalHours);

  // Aggregate workload trend data by ISO week
  const weeklyWorkloadData = React.useMemo(() => {
    const dataMap: Record<string, { week: string; hours: number; shiftsCount: number; nightHours: number; overtimeHours: number }> = {};
    
    shifts.forEach((shift) => {
      const agent = agents.find((a) => a.id === shift.agentId);
      if (!agent) return;
      
      const calc = calculateShift(shift, agent, rules);
      const weekKey = getWeekKey(shift.date);
      
      if (!dataMap[weekKey]) {
        dataMap[weekKey] = {
          week: weekKey,
          hours: 0,
          shiftsCount: 0,
          nightHours: 0,
          overtimeHours: 0
        };
      }
      
      dataMap[weekKey].hours += calc.netHours;
      dataMap[weekKey].shiftsCount += 1;
      dataMap[weekKey].nightHours += calc.nightHours;
      dataMap[weekKey].overtimeHours += calc.overtimeHours;
    });
    
    return Object.values(dataMap)
      .sort((a, b) => a.week.localeCompare(b.week))
      .map(item => ({
        ...item,
        hours: Math.round(item.hours * 10) / 10,
        nightHours: Math.round(item.nightHours * 10) / 10,
        overtimeHours: Math.round(item.overtimeHours * 10) / 10,
        avgHoursPerShift: item.shiftsCount > 0 ? Math.round((item.hours / item.shiftsCount) * 10) / 10 : 0
      }));
  }, [shifts, agents, rules]);

  // Staffing forecasting and requirements calculations
  const forecastingMetrics = React.useMemo(() => {
    if (weeklyWorkloadData.length === 0) return null;
    
    const totalWeeks = weeklyWorkloadData.length;
    const allHours = weeklyWorkloadData.map(d => d.hours);
    const avgWeeklyHours = allHours.reduce((sum, h) => sum + h, 0) / totalWeeks;
    
    const allShifts = weeklyWorkloadData.map(d => d.shiftsCount);
    const avgWeeklyShifts = allShifts.reduce((sum, s) => sum + s, 0) / totalWeeks;
    
    // FTE capacity matches standard weekly threshold (e.g., 35h)
    const fteCapacity = rules.weeklyThreshold || 35;
    const recommendedFTE = Math.ceil(avgWeeklyHours / fteCapacity) || 1;
    
    // Compare last week to historic average
    const lastWeek = weeklyWorkloadData[weeklyWorkloadData.length - 1];
    const trendPercent = avgWeeklyHours > 0 
      ? ((lastWeek.hours - avgWeeklyHours) / avgWeeklyHours) * 100 
      : 0;
      
    return {
      avgWeeklyHours: Math.round(avgWeeklyHours * 10) / 10,
      avgWeeklyShifts: Math.round(avgWeeklyShifts * 10) / 10,
      recommendedFTE,
      trendPercent: Math.round(trendPercent),
      lastWeekHours: lastWeek.hours,
      lastWeekKey: lastWeek.week
    };
  }, [weeklyWorkloadData, rules]);

  // Collect all alerts regarding monthly/weekly thresholds
  const alertsList: {
    id: string;
    type: "danger" | "warning";
    title: string;
    description: string;
    agentName: string;
    agentRole: string;
    metric: string;
    period: string;
  }[] = [];

  agents.forEach((agent) => {
    // 1. Monthly hours check
    const agentShifts = shifts.filter((s) => s.agentId === agent.id);
    const totalMonthlyHours = agentShifts.reduce((sum, s) => {
      const calc = calculateShift(s, agent, rules);
      return sum + calc.netHours;
    }, 0);

    if (totalMonthlyHours > 160) {
      alertsList.push({
        id: `monthly-danger-${agent.id}`,
        type: "danger",
        title: "Dépassement du Quota Mensuel (160h)",
        description: `L'agent a accumulé un total de ${totalMonthlyHours.toFixed(1)} heures ce mois-ci, franchissant la limite maximale réglementaire de 160h de +${(totalMonthlyHours - 160).toFixed(1)}h.`,
        agentName: agent.name,
        agentRole: agent.role,
        metric: `${totalMonthlyHours.toFixed(1)} h / 160 h`,
        period: "Mensuel",
      });
    } else if (totalMonthlyHours >= 145 && totalMonthlyHours <= 160) {
      alertsList.push({
        id: `monthly-warning-${agent.id}`,
        type: "warning",
        title: "Vigilance : Seuil Mensuel Proche (160h)",
        description: `L'agent a planifié ${totalMonthlyHours.toFixed(1)} heures ce mois-ci. Il ne reste que ${(160 - totalMonthlyHours).toFixed(1)} heures avant d'atteindre le quota de 160h.`,
        agentName: agent.name,
        agentRole: agent.role,
        metric: `${totalMonthlyHours.toFixed(1)} h / 160 h`,
        period: "Mensuel",
      });
    }

    // 2. Weekly hours check (exceeding or risk of exceeding 40h)
    const weeklySummaries = calculateWeeklySummaries(shifts, agent, rules);
    weeklySummaries.forEach((ws) => {
      if (ws.totalNetHours > 40) {
        alertsList.push({
          id: `weekly-danger-${agent.id}-${ws.weekKey}`,
          type: "danger",
          title: `Dépassement de la Limite Hebdomadaire (${ws.weekKey})`,
          description: `Planification de ${ws.totalNetHours.toFixed(1)} heures sur la semaine ${ws.weekKey}, dépassant le plafond de 40h de +${(ws.totalNetHours - 40).toFixed(1)}h.`,
          agentName: agent.name,
          agentRole: agent.role,
          metric: `${ws.totalNetHours.toFixed(1)} h / 40 h`,
          period: `${ws.weekKey}`,
        });
      } else if (ws.totalNetHours >= 35 && ws.totalNetHours <= 40) {
        alertsList.push({
          id: `weekly-warning-${agent.id}-${ws.weekKey}`,
          type: "warning",
          title: `Vigilance : Risque de Dépassement Hebdomadaire (${ws.weekKey})`,
          description: `L'agent est à ${ws.totalNetHours.toFixed(1)} heures planifiées pour la semaine ${ws.weekKey}. Risque élevé de franchir la limite réglementaire de 40h.`,
          agentName: agent.name,
          agentRole: agent.role,
          metric: `${ws.totalNetHours.toFixed(1)} h / 40 h`,
          period: `${ws.weekKey}`,
        });
      }
    });
  });

  return (
    <div id="dashboard-panel" className="space-y-6">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-[#0b0f19] border border-slate-800 p-6 rounded-2xl shadow-lg">
        <div>
          <h2 className="text-2xl font-display font-bold tracking-tight text-white">Tableau de Bord de l'Activité</h2>
          <p className="text-slate-400 text-sm mt-1">
            Suivi en temps réel de la modulation du temps de travail, des majorations de nuit et des heures supplémentaires.
          </p>
        </div>
        <div className="flex items-center gap-3 bg-slate-900 px-4 py-2 rounded-xl border border-slate-800 text-xs font-mono text-slate-300">
          <Calendar className="w-4 h-4 text-indigo-400" />
          <span>Régime hebdomadaire: {rules.weeklyThreshold}h | Seuil quotidien: {rules.dailyThreshold}h</span>
        </div>
      </div>

      {/* Grid KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Card 1: Agents */}
        <div className="bg-[#0b0f19] p-5 rounded-2xl border border-slate-800 shadow-md flex items-center justify-between hover:border-indigo-500/30 hover:bg-[#111827] transition-all duration-300">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Agents Actifs</p>
            <p className="text-3xl font-display font-bold text-white">{totalAgents}</p>
            <p className="text-xs text-slate-500">Configurés dans l'outil</p>
          </div>
          <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20 shadow-inner">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Total Hours */}
        <div className="bg-[#0b0f19] p-5 rounded-2xl border border-slate-800 shadow-md flex items-center justify-between hover:border-emerald-500/30 hover:bg-[#111827] transition-all duration-300">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Heures Effectuées</p>
            <p className="text-3xl font-display font-bold text-white">
              {totalNetHours.toFixed(1)} <span className="text-sm font-normal text-slate-400">h</span>
            </p>
            <p className="text-xs text-emerald-400 font-medium">Nettes de pause</p>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20 shadow-inner">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Night Hours */}
        <div className="bg-[#0b0f19] p-5 rounded-2xl border border-slate-800 shadow-md flex items-center justify-between hover:border-violet-500/30 hover:bg-[#111827] transition-all duration-300">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Heures de Nuit</p>
            <p className="text-3xl font-display font-bold text-white">
              {totalNightHours.toFixed(1)} <span className="text-sm font-normal text-slate-400">h</span>
            </p>
            <p className="text-xs text-slate-500">{rules.nightStart} à {rules.nightEnd}</p>
          </div>
          <div className="p-3 bg-violet-500/10 text-violet-400 rounded-xl border border-violet-500/20 shadow-inner">
            <Moon className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Overtime */}
        <div className="bg-[#0b0f19] p-5 rounded-2xl border border-slate-800 shadow-md flex items-center justify-between hover:border-amber-500/30 hover:bg-[#111827] transition-all duration-300">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Heures Sup.</p>
            <p className="text-3xl font-display font-bold text-white">
              {totalOvertimeHours.toFixed(1)} <span className="text-sm font-normal text-slate-400">h</span>
            </p>
            <p className="text-xs text-amber-500 font-medium">Heures majorées</p>
          </div>
          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20 shadow-inner">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        {/* Card 5: Sundays */}
        <div className="bg-[#0b0f19] p-5 rounded-2xl border border-slate-800 shadow-md flex items-center justify-between hover:border-rose-500/30 hover:bg-[#111827] transition-all duration-300">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Dimanches</p>
            <p className="text-3xl font-display font-bold text-white">
              {totalSundayHours.toFixed(1)} <span className="text-sm font-normal text-slate-400">h</span>
            </p>
            <p className="text-xs text-rose-400/80 font-medium">Majoré selon agent</p>
          </div>
          <div className="p-3 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20 shadow-inner">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        {/* Card 6: Public Holidays */}
        <div className="bg-[#0b0f19] p-5 rounded-2xl border border-slate-800 shadow-md flex items-center justify-between hover:border-sky-500/30 hover:bg-[#111827] transition-all duration-300">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Jours Fériés</p>
            <p className="text-3xl font-display font-bold text-white">
              {totalHolidayHours.toFixed(1)} <span className="text-sm font-normal text-slate-400">h</span>
            </p>
            <p className="text-xs text-sky-400/80 font-medium">Majoration: {(rules.holidayMultiplier !== undefined ? rules.holidayMultiplier : 2.00).toFixed(2)}x</p>
          </div>
          <div className="p-3 bg-sky-500/10 text-sky-400 rounded-xl border border-sky-500/20 shadow-inner">
            <CalendarDays className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Centre d'Alertes et de Vigilance des Temps de Travail */}
      <div className="bg-[#0b0f19] border border-slate-800 p-6 rounded-2xl shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500/10 text-amber-400 rounded-lg border border-amber-500/20">
              <Bell className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg font-display font-bold text-white">Centre de Vigilance Réglementaire</h3>
              <p className="text-slate-500 text-xs mt-0.5">Suivi en direct des limites de modulation mensuelles (160h) et hebdomadaires (40h)</p>
            </div>
          </div>
          <span className="text-xs bg-slate-900 text-slate-400 border border-slate-800 px-3 py-1 rounded-full font-mono font-medium">
            {alertsList.length} alertes actives
          </span>
        </div>

        {alertsList.length === 0 ? (
          <div className="flex items-center gap-4 bg-emerald-500/5 border border-emerald-500/20 p-4 rounded-xl">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-lg border border-emerald-500/20 animate-pulse">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-emerald-400">Aucun dépassement ou risque détecté</h4>
              <p className="text-slate-400 text-xs mt-0.5">Tous les collaborateurs respectent scrupuleusement les plafonds de 160h mensuelles et de 40h hebdomadaires dans le planning actuel.</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[300px] overflow-y-auto pr-1">
            {alertsList.map((alert) => {
              const isDanger = alert.type === "danger";
              return (
                <div 
                  key={alert.id} 
                  className={`flex gap-3.5 p-4 rounded-xl border transition-all duration-300 hover:scale-[1.01] ${
                    isDanger 
                      ? "bg-rose-500/5 border-rose-500/20 hover:border-rose-500/40 text-rose-200" 
                      : "bg-amber-500/5 border-amber-500/20 hover:border-amber-500/40 text-amber-200"
                  }`}
                >
                  <div className={`p-2 rounded-lg border h-fit shrink-0 ${
                    isDanger 
                      ? "bg-rose-500/10 text-rose-400 border-rose-500/20" 
                      : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                  }`}>
                    {isDanger ? <ShieldAlert className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  </div>
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h4 className={`text-sm font-bold truncate ${isDanger ? "text-rose-400" : "text-amber-400"}`}>
                          {alert.title}
                        </h4>
                        <p className="text-xs font-semibold text-slate-200 mt-0.5">
                          {alert.agentName} <span className="text-slate-500 font-normal">({alert.agentRole})</span>
                        </p>
                      </div>
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded shrink-0 border uppercase tracking-wider ${
                        isDanger 
                          ? "bg-rose-500/10 text-rose-400 border-rose-500/20" 
                          : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                      }`}>
                        {alert.metric}
                      </span>
                    </div>
                    <p className="text-slate-400 text-xs leading-relaxed">
                      {alert.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Custom Tooltip for Workload Trend Recharts */}
      {(() => {
        // Define CustomTooltip inline or as a helper.
        // It's clean to just write it in the code as a separate utility component inside the file.
        return null;
      })()}

      {/* Analyse de la Charge & Prévisions d'Effectifs */}
      <div className="bg-[#0b0f19] border border-slate-800 p-6 rounded-2xl shadow-lg space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/60 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg border border-indigo-500/20">
              <LineIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-display font-bold text-white">Analyse de Charge & Prévisions des Besoins</h3>
              <p className="text-slate-500 text-xs mt-0.5">
                Tendance de la charge de travail hebdomadaire globale et estimation automatique de l'Équivalent Temps Plein (ETP) requis.
              </p>
            </div>
          </div>
          {forecastingMetrics && (
            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl text-xs">
              <span className="text-slate-400 font-medium">Capacité cible standard :</span>
              <span className="text-indigo-400 font-bold font-mono">{rules.weeklyThreshold}h / agent / sem</span>
            </div>
          )}
        </div>

        {weeklyWorkloadData.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-slate-500 border border-dashed border-slate-800 rounded-xl bg-[#030712]/40">
            <LineIcon className="w-10 h-10 mb-3 stroke-1 text-slate-600 animate-pulse" />
            <p className="text-sm font-semibold text-slate-400">Pas de données de shifts suffisantes</p>
            <p className="text-xs text-slate-500 mt-1">Créez des plannings (shifts) dans le logger pour voir la tendance s'afficher.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Chart Area */}
            <div className="xl:col-span-2 space-y-2">
              <div className="h-[280px] w-full bg-[#030712]/50 rounded-xl border border-slate-800/80 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={weeklyWorkloadData} margin={{ top: 10, right: 5, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25}/>
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                    <XAxis 
                      dataKey="week" 
                      stroke="#64748b" 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false}
                      dy={10}
                    />
                    <YAxis 
                      yAxisId="left"
                      stroke="#64748b" 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false}
                      label={{ value: 'Heures totales (h)', angle: -90, position: 'insideLeft', style: { fill: '#64748b', fontSize: 10, textAnchor: 'middle' }, dx: -10 }}
                    />
                    <YAxis 
                      yAxisId="right"
                      orientation="right"
                      stroke="#64748b" 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false}
                      label={{ value: 'Shifts planifiés', angle: 90, position: 'insideRight', style: { fill: '#64748b', fontSize: 10, textAnchor: 'middle' }, dx: 10 }}
                    />
                    <Tooltip 
                      content={({ active, payload, label }: any) => {
                        if (active && payload && payload.length) {
                          return (
                            <div className="bg-[#0f172a] border border-slate-800 p-3 rounded-xl shadow-xl text-xs space-y-1.5 z-50">
                              <p className="font-bold text-slate-200">Semaine : {label}</p>
                              <div className="h-px bg-slate-800 my-1" />
                              <p className="text-indigo-400 font-semibold">
                                Heures Totales : <span className="font-mono text-slate-100">{payload[0].value} h</span>
                              </p>
                              {payload[1] && (
                                <p className="text-emerald-400 font-semibold">
                                  Heures Supplémentaires : <span className="font-mono text-slate-100">{payload[1].value} h</span>
                                </p>
                              )}
                              {payload[2] && (
                                <p className="text-amber-400 font-semibold">
                                  Vacations (Shifts) : <span className="font-mono text-slate-100">{payload[2].value}</span>
                                </p>
                              )}
                            </div>
                          );
                        }
                        return null;
                      }}
                      cursor={{ stroke: '#334155', strokeWidth: 1 }} 
                    />
                    <Legend 
                      verticalAlign="top" 
                      height={36} 
                      iconType="circle" 
                      iconSize={8}
                      wrapperStyle={{ fontSize: 11, color: '#94a3b8' }}
                    />
                    <Area 
                      yAxisId="left"
                      type="monotone" 
                      name="Volume d'Heures Planifiées" 
                      dataKey="hours" 
                      stroke="#6366f1" 
                      strokeWidth={2.5}
                      fillOpacity={1} 
                      fill="url(#colorHours)" 
                    />
                    <Bar 
                      yAxisId="left"
                      name="Dont Heures Sup. Majorées" 
                      dataKey="overtimeHours" 
                      barSize={12} 
                      fill="#f59e0b" 
                      radius={[4, 4, 0, 0]} 
                    />
                    <Line 
                      yAxisId="right"
                      type="monotone" 
                      name="Nombre de Vacations (Shifts)" 
                      dataKey="shiftsCount" 
                      stroke="#10b981" 
                      strokeWidth={2}
                      dot={{ r: 4, strokeWidth: 1.5, fill: '#0b0f19' }}
                      activeDot={{ r: 6 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center justify-between px-1 text-[10px] text-slate-500 font-mono">
                <span>← Semaines antérieures</span>
                <span>Projections de charge de travail basées sur les shifts enregistrés</span>
                <span>Semaines ultérieures →</span>
              </div>
            </div>

            {/* Forecast Panel Widget */}
            {forecastingMetrics && (
              <div className="bg-[#030712]/40 border border-slate-800/80 p-5 rounded-xl flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-display flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    Centre de Projections d'Effectifs
                  </h4>

                  {/* Main KPI */}
                  <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 space-y-1.5">
                    <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                      Équivalents Temps Plein (ETP) Requis
                    </p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-display font-extrabold text-indigo-400">
                        {forecastingMetrics.recommendedFTE}
                      </span>
                      <span className="text-xs font-semibold text-slate-400">agents requis</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                      Nombre estimatif de collaborateurs requis pour couvrir la charge hebdomadaire moyenne de <strong className="text-slate-300 font-mono">{forecastingMetrics.avgWeeklyHours}h</strong> (sur une base légale de {rules.weeklyThreshold}h nettes / agent).
                    </p>
                  </div>

                  {/* Secondary Metrics */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-900/80 text-center">
                      <p className="text-[9px] text-slate-500 uppercase tracking-wider font-semibold">Vacations / Semaine</p>
                      <p className="text-lg font-bold text-slate-200 mt-1">{forecastingMetrics.avgWeeklyShifts}</p>
                      <p className="text-[9px] text-slate-500 mt-0.5">en moyenne</p>
                    </div>

                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-900/80 text-center flex flex-col justify-between">
                      <p className="text-[9px] text-slate-500 uppercase tracking-wider font-semibold">Tendance de Charge</p>
                      <div className="flex items-center justify-center gap-1 mt-1">
                        {forecastingMetrics.trendPercent >= 0 ? (
                          <>
                            <TrendingUp className="w-4 h-4 text-rose-400 animate-bounce" />
                            <span className="text-xs font-bold text-rose-400">+{forecastingMetrics.trendPercent}%</span>
                          </>
                        ) : (
                          <>
                            <TrendingDown className="w-4 h-4 text-emerald-400" />
                            <span className="text-xs font-bold text-emerald-400">{forecastingMetrics.trendPercent}%</span>
                          </>
                        )}
                      </div>
                      <p className="text-[9px] text-slate-500 mt-0.5">dernière sem. vs moy.</p>
                    </div>
                  </div>
                </div>

                {/* Status Callout */}
                {(() => {
                  const combinedCapacity = agents.length * (rules.weeklyThreshold || 35);
                  const isUnderstaffed = forecastingMetrics.avgWeeklyHours > combinedCapacity;
                  return (
                    <div className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                      isUnderstaffed
                        ? "bg-rose-500/10 border-rose-500/20 text-rose-300"
                        : "bg-emerald-500/5 border-emerald-500/10 text-emerald-300"
                    }`}>
                      <Info className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        {isUnderstaffed ? (
                          <>
                            <h5 className="font-bold text-rose-400">⚠️ Risque de sous-effectif</h5>
                            <p className="text-[10px] opacity-90 mt-0.5 leading-relaxed">
                              La charge hebdomadaire moyenne ({forecastingMetrics.avgWeeklyHours}h) excède la capacité normale combinée de votre équipe ({combinedCapacity}h). Recrutement ou heures sup. à prévoir.
                            </p>
                          </>
                        ) : (
                          <>
                            <h5 className="font-bold text-emerald-400">✅ Couverture d'effectif adéquate</h5>
                            <p className="text-[10px] opacity-90 mt-0.5 leading-relaxed">
                              La charge moyenne est parfaitement couverte par vos {agents.length} agents actifs. La répartition de travail est optimale.
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Agent Metrics Table */}
      <div className="bg-[#0b0f19] p-6 rounded-2xl border border-slate-800 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/60 pb-4">
          <div>
            <h3 className="text-lg font-display font-bold text-white">Analyse Individuelle & Gestion des Heures Sup.</h3>
            <p className="text-slate-500 text-xs mt-0.5 font-sans">
              Suivi en temps réel des heures mensuelles versus base contractuelle (160h) et projection des besoins d'heures supplémentaires.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-900 border border-slate-800/80 px-2.5 py-1 rounded-xl">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Sous le Quota
            </span>
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-900 border border-slate-800/80 px-2.5 py-1 rounded-xl">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Seuil Proche (145h+)
            </span>
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-900 border border-slate-800/80 px-2.5 py-1 rounded-xl">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
              Heures Sup. Actives (160h+)
            </span>
          </div>
        </div>

        {agentMonthlyProgress.length === 0 ? (
          <div className="h-32 flex flex-col items-center justify-center text-slate-500 border border-dashed border-slate-800/80 rounded-xl bg-slate-900/20">
            <Users className="w-8 h-8 mb-2 stroke-1 text-slate-600" />
            <p className="text-xs">Aucun agent configuré pour afficher les statistiques de contrat.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800/60 text-slate-400 font-medium uppercase tracking-wider text-[10px] bg-slate-900/45">
                  <th className="py-3 px-4 font-semibold font-display">Collaborateur</th>
                  <th className="py-3 px-4 font-semibold font-display text-center">Heures Effectuées (Mois)</th>
                  <th className="py-3 px-4 font-semibold font-display text-center">Contrat de Base</th>
                  <th className="py-3 px-4 font-semibold font-display text-center">Écart de Modulation</th>
                  <th className="py-3 px-4 font-semibold font-display text-center">Heures Sup. Majeures</th>
                  <th className="py-3 px-4 font-semibold font-display text-right">Statut & Vigilance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {agentMonthlyProgress.map(({ agent, totalHours, totalOvertimeHours, percent, isCompleted, remainingHours, surplusHours }) => {
                  const diff = totalHours - 160;
                  const isNearOvertime = totalHours >= 145 && totalHours < 160;
                  const isExceeded = totalHours >= 160;

                  let statusLabel = "Sous le quota";
                  let statusBadgeColor = "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
                  let statusDotColor = "bg-emerald-500";

                  if (isExceeded) {
                    statusLabel = "Heures Sup. Actives";
                    statusBadgeColor = "text-rose-400 bg-rose-500/10 border-rose-500/25";
                    statusDotColor = "bg-rose-500";
                  } else if (isNearOvertime) {
                    statusLabel = "Seuil Proche";
                    statusBadgeColor = "text-amber-400 bg-amber-500/10 border-amber-500/25";
                    statusDotColor = "bg-amber-500";
                  } else if (totalHours === 0) {
                    statusLabel = "Aucune Heure";
                    statusBadgeColor = "text-slate-500 bg-slate-500/5 border-slate-800/80";
                    statusDotColor = "bg-slate-500";
                  }

                  return (
                    <tr key={agent.id} className="hover:bg-slate-900/30 transition-all group">
                      {/* Agent profile */}
                      <td className="py-3.5 px-4 font-medium text-white">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 font-display font-extrabold uppercase text-xs">
                            {agent.name.charAt(0)}
                          </div>
                          <div>
                            <span className="font-bold text-slate-200 block group-hover:text-indigo-400 transition-colors">{agent.name}</span>
                            <span className="text-slate-500 text-[10px] block font-mono">{agent.role}</span>
                          </div>
                        </div>
                      </td>

                      {/* Hours Worked */}
                      <td className="py-3.5 px-4 text-center font-mono">
                        <div className="inline-flex flex-col items-center">
                          <span className="font-bold text-slate-200 text-sm">{totalHours.toFixed(1)} h</span>
                          <div className="w-20 bg-slate-950 h-1 rounded-full overflow-hidden mt-1 border border-slate-900">
                            <div 
                              className={`h-full rounded-full ${
                                isExceeded 
                                  ? 'bg-rose-500' 
                                  : isNearOvertime 
                                    ? 'bg-amber-500' 
                                    : 'bg-indigo-500'
                              }`} 
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Base Contract Hours */}
                      <td className="py-3.5 px-4 text-center font-mono text-slate-400 font-medium">
                        160.0 h
                      </td>

                      {/* Écart / Modulation */}
                      <td className="py-3.5 px-4 text-center font-mono">
                        {diff === 0 ? (
                          <span className="text-slate-600">-</span>
                        ) : diff > 0 ? (
                          <span className="text-rose-400 font-bold bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-lg text-[11px]">+{diff.toFixed(1)} h</span>
                        ) : (
                          <span className="text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-lg text-[11px]">{diff.toFixed(1)} h</span>
                        )}
                      </td>

                      {/* Majorated Overtime Hours */}
                      <td className="py-3.5 px-4 text-center font-mono">
                        {totalOvertimeHours > 0 ? (
                          <span className="text-amber-400 font-bold bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-lg text-[11px]">{totalOvertimeHours.toFixed(1)} h</span>
                        ) : (
                          <span className="text-slate-600">-</span>
                        )}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4 text-right">
                        <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-xl border ${statusBadgeColor}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusDotColor} ${isExceeded || isNearOvertime ? "animate-pulse" : ""}`} />
                          {statusLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bento Grid layout with Charts & Quick Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Column 1: Active Agents chart */}
        <div className="bg-[#0b0f19] p-6 rounded-2xl border border-slate-800 shadow-lg lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800/60 pb-3">
            <div>
              <h3 className="text-lg font-display font-bold text-white">Suivi de la Modulation Mensuelle</h3>
              <p className="text-slate-500 text-xs mt-0.5">Cumul individuel par rapport à l'objectif de 160h</p>
            </div>
            <span className="text-xs bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2.5 py-1 rounded-full font-mono font-semibold">
              Quota: 160 h / mois
            </span>
          </div>
          
          {agentMonthlyProgress.length === 0 ? (
            <div className="h-48 flex flex-col items-center justify-center text-slate-500 border border-dashed border-slate-800 rounded-xl bg-slate-900/20">
              <CalendarDays className="w-8 h-8 mb-2 stroke-1 text-slate-600" />
              <p className="text-sm">Aucun agent configuré pour le moment.</p>
            </div>
          ) : (
            <div className="space-y-6 py-2 max-h-[420px] overflow-y-auto pr-1">
              {agentMonthlyProgress.map(({ agent, totalHours, percent, isCompleted, remainingHours, surplusHours }) => {
                // Determine status colors and text
                let badgeClass = "text-indigo-400 bg-indigo-500/10 border-indigo-500/20";
                let badgeText = `En cours (-${remainingHours.toFixed(1)}h)`;
                let progressColor = "from-indigo-500 to-blue-500";

                if (totalHours === 0) {
                  badgeClass = "text-slate-500 bg-slate-500/5 border-slate-800";
                  badgeText = "Aucune heure";
                  progressColor = "from-slate-800 to-slate-700";
                } else if (isCompleted) {
                  badgeClass = "text-emerald-400 bg-emerald-500/10 border-emerald-500/25";
                  badgeText = `Objectif atteint (+${surplusHours.toFixed(1)}h)`;
                  progressColor = "from-emerald-500 to-teal-500";
                } else if (totalHours >= 120) {
                  badgeClass = "text-amber-400 bg-amber-500/10 border-amber-500/25";
                  badgeText = `Proche de la cible (-${remainingHours.toFixed(1)}h)`;
                  progressColor = "from-amber-500 to-orange-500";
                }

                return (
                  <div key={agent.id} className="space-y-2 pb-4 border-b border-slate-800/40 last:border-0 last:pb-0">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-200 block text-sm">{agent.name}</span>
                        <span className="text-slate-500 text-xs font-sans">{agent.role}</span>
                      </div>
                      
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-mono font-bold text-slate-300 bg-slate-900 border border-slate-800 px-2.5 py-1 rounded-lg">
                          {totalHours.toFixed(1)} / 160 h
                        </span>
                        <span className={`text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded border ${badgeClass}`}>
                          {badgeText}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="w-full bg-[#030712] h-3 rounded-full overflow-hidden border border-slate-800/80 p-0.5 relative">
                        <div 
                          className={`bg-gradient-to-r ${progressColor} h-full rounded-full transition-all duration-700`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                        <span>0%</span>
                        <span>{percent.toFixed(1)}% de l'objectif</span>
                        <span>100% (160h)</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Column 2: Quick Metrics / Details */}
        <div className="bg-[#0b0f19] p-6 rounded-2xl border border-slate-800 shadow-lg space-y-4">
          <h3 className="text-lg font-display font-bold text-white">Objectifs & Modulation des Heures</h3>
          
          <div className="space-y-3 pt-2">
            <div className="flex justify-between items-center py-2 border-b border-slate-800/60">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-400" />
                <span className="text-sm text-slate-400">Total Plannings</span>
              </div>
              <span className="font-mono text-sm font-semibold text-slate-200">{totalShifts} vacations</span>
            </div>

            <div className="flex justify-between items-center py-2 border-b border-slate-800/60">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="text-sm text-slate-400">Heures de Jour</span>
              </div>
              <span className="font-mono text-sm font-semibold text-slate-200">
                {(totalNetHours - totalNightHours).toFixed(1)} h
              </span>
            </div>

            <div className="flex justify-between items-center py-2 border-b border-slate-800/60">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-violet-400" />
                <span className="text-sm text-slate-400">Heures de Nuit</span>
              </div>
              <span className="font-mono text-sm font-semibold text-slate-200">
                {totalNightHours.toFixed(1)} h
              </span>
            </div>

            <div className="flex justify-between items-center py-2 border-b border-slate-800/60">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="text-sm text-slate-400">Heures Dimanche/Férié</span>
              </div>
              <span className="font-mono text-sm font-semibold text-slate-200">
                {totalSundayHours.toFixed(1)} h
              </span>
            </div>

            <div className="pt-2 space-y-1.5 text-xs text-slate-400">
              <p className="font-display font-semibold text-slate-300 uppercase tracking-wider text-[10px]">Règles de modulation & Horaires</p>
              <ul className="list-disc pl-4 space-y-1">
                <li>Horaire normal de <span className="text-indigo-400 font-semibold">08:00 à 17:00</span></li>
                <li>Pause fixe obligatoire d'un tiers de <span className="text-indigo-400 font-semibold">1h (14:00 à 15:00)</span></li>
                <li>Cumul hebdomadaire légal : <span className="text-emerald-400 font-semibold">40h / semaine</span></li>
                <li>Modulation mensuelle cible : <span className="text-emerald-400 font-semibold">160h / mois</span></li>
              </ul>
            </div>

            <div className="border-t border-slate-800/60 pt-4 space-y-2">
              <p className="font-display font-semibold text-slate-300 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-amber-400" />
                Planning des Absences Validées
              </p>
              {absences.filter(a => a.status === "Approuvé").length === 0 ? (
                <p className="text-xs text-slate-500 italic">Aucune absence approuvée pour le moment.</p>
              ) : (
                <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                  {absences.filter(a => a.status === "Approuvé").slice(0, 5).map((abs) => {
                    const agent = agents.find(a => a.id === abs.agentId);
                    return (
                      <div key={abs.id} className="bg-slate-900/45 p-2.5 rounded-xl border border-slate-800/80 text-[11px] flex justify-between items-center transition-all hover:bg-slate-900/80">
                        <div>
                          <span className="font-bold text-slate-200 block">{agent?.name || "Agent"}</span>
                          <span className="text-[10px] text-indigo-400 font-medium">{abs.type}</span>
                        </div>
                        <div className="text-right font-mono text-slate-400 text-[9px] leading-tight">
                          <span>Du {new Date(abs.startDate).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>
                          <span className="block">au {new Date(abs.endDate).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>
                        </div>
                      </div>
                    );
                  })}
                  {absences.filter(a => a.status === "Approuvé").length > 5 && (
                    <p className="text-[10px] text-center text-indigo-400 font-semibold mt-1">
                      + {absences.filter(a => a.status === "Approuvé").length - 5} autres absences
                    </p>
                  )}
                </div>
              )}
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
