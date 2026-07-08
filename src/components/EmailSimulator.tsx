import React, { useState } from "react";
import { Agent, Shift, WorkRules, EmailTemplate } from "../types";
import { calculateWeeklySummaries } from "../utils/calculations";
import { Send, Mail, CheckCircle, RefreshCw, Paperclip, AlertCircle, Trash2 } from "lucide-react";

interface EmailSimulatorProps {
  agents: Agent[];
  shifts: Shift[];
  rules: WorkRules;
}

interface SentLog {
  id: string;
  agentName: string;
  email: string;
  subject: string;
  body: string;
  attachment: string;
  sentAt: string;
  status: "success" | "failed";
}

export default function EmailSimulator({ agents, shifts, rules }: EmailSimulatorProps) {
  const [template, setTemplate] = useState<EmailTemplate>({
    subject: "Votre récapitulatif d'heures d'activité - {agent_name}",
    body: `Bonjour {agent_name},

Voici votre relevé d'activité détaillé pour la période :

- Rôle : {agent_role}
- Total Heures Travaillées : {total_hours} h (nettes de pause)
- Dont Heures de Nuit : {hours_night} h
- Dont Heures Supplémentaires : {hours_overtime} h

Vous trouverez ci-joint votre rapport individuel au format PDF ({attachment_name}).

Merci de vérifier ces informations et de nous signaler toute anomalie sous 48h.

Cordialement,
Le Service des Ressources Humaines & Planification`
  });

  const [isSending, setIsSending] = useState(false);
  const [sendProgress, setSendProgress] = useState(0);
  const [currentlySendingTo, setCurrentlySendingTo] = useState("");
  const [logs, setLogs] = useState<SentLog[]>([]);

  // Function to replace template placeholders with real agent details
  const fillTemplate = (agent: Agent, templateText: string) => {
    const weeklySummaries = calculateWeeklySummaries(shifts, agent, rules);
    
    const totalHours = weeklySummaries.reduce((sum, item) => sum + item.totalNetHours, 0);
    const hoursNight = weeklySummaries.reduce((sum, item) => sum + item.nightHours, 0);
    const hoursOvertime = weeklySummaries.reduce((sum, item) => sum + item.overtimeHours, 0);
    const hoursDay = totalHours - hoursNight;

    const attachmentName = `Rapport_Heures_${agent.name.replace(/\s+/g, "_")}.pdf`;

    return templateText
      .replace(/{agent_name}/g, agent.name)
      .replace(/{agent_role}/g, agent.role)
      .replace(/{total_hours}/g, totalHours.toFixed(1))
      .replace(/{hours_night}/g, hoursNight.toFixed(1))
      .replace(/{hours_overtime}/g, hoursOvertime.toFixed(1))
      .replace(/{hours_day}/g, hoursDay.toFixed(1))
      .replace(/{attachment_name}/g, attachmentName);
  };

  const handleBulkSend = async () => {
    if (agents.length === 0) return;
    setIsSending(true);
    setSendProgress(0);

    const tempLogs: SentLog[] = [];

    for (let i = 0; i < agents.length; i++) {
      const agent = agents[i];
      setCurrentlySendingTo(agent.name);
      
      // Compute progress percentage
      setSendProgress(Math.round(((i) / agents.length) * 100));

      // Simulate network sending delay
      await new Promise((resolve) => setTimeout(resolve, 1500));

      const filledSubject = fillTemplate(agent, template.subject);
      const filledBody = fillTemplate(agent, template.body);
      const attachmentName = `Rapport_Heures_${agent.name.replace(/\s+/g, "_")}.pdf`;

      const newLog: SentLog = {
        id: Date.now().toString() + "-" + i,
        agentName: agent.name,
        email: agent.email,
        subject: filledSubject,
        body: filledBody,
        attachment: attachmentName,
        sentAt: new Date().toLocaleTimeString("fr-FR"),
        status: "success"
      };

      tempLogs.push(newLog);
      setLogs((prev) => [newLog, ...prev]);
    }

    setSendProgress(100);
    setCurrentlySendingTo("");
    setIsSending(false);
  };

  const clearLogs = () => {
    setLogs([]);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6" id="emails-panel">
      
      {/* Template Editor */}
      <div className="lg:col-span-2 space-y-4">
        <div className="bg-[#0b0f19] p-6 rounded-2xl border border-slate-800 shadow-lg space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <Mail className="w-5 h-5 text-indigo-400" />
            <h3 className="font-display font-bold text-white">Modèle de Mail Individuel</h3>
          </div>

          <div className="space-y-4 text-xs">
            {/* Subject */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Objet du Mail</label>
              <input
                type="text"
                value={template.subject}
                onChange={(e) => setTemplate({ ...template, subject: e.target.value })}
                className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2.5 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm"
              />
            </div>

            {/* Body */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Corps du Message</label>
              <textarea
                rows={12}
                value={template.body}
                onChange={(e) => setTemplate({ ...template, body: e.target.value })}
                className="w-full bg-[#030712] border border-slate-800 rounded-xl p-3 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm font-sans resize-none"
              />
            </div>

            {/* Template Variables Helper */}
            <div className="p-3 bg-[#030712] border border-slate-800 rounded-xl space-y-1 text-[11px] text-slate-400">
              <span className="font-display font-bold text-white uppercase tracking-wider block text-[10px]">Variables Dynamiques</span>
              <p>Vous pouvez insérer les balises suivantes :</p>
              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[10px] text-indigo-400 mt-1">
                <span>{"{agent_name}"} : Nom de l'agent</span>
                <span>{"{agent_role}"} : Rôle de l'agent</span>
                <span>{"{total_hours}"} : Heures nettes</span>
                <span>{"{hours_night}"} : Heures de nuit</span>
                <span>{"{hours_overtime}"} : Heures sup</span>
                <span className="col-span-2">{"{attachment_name}"} : Nom du PDF</span>
              </div>
            </div>

            {/* Trigger Button */}
            <button
              onClick={handleBulkSend}
              disabled={isSending || agents.length === 0}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-800/80 disabled:text-slate-500 text-white font-bold py-3 px-4 rounded-xl text-sm shadow-md transition-colors cursor-pointer"
            >
              {isSending ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {isSending ? "Envoi groupé en cours..." : "Lancer l'envoi groupé d'Emails"}
            </button>
          </div>
        </div>
      </div>

      {/* Sending Queue & Logs Panel */}
      <div className="lg:col-span-3 space-y-4">
        
        {/* Progress monitor */}
        {isSending && (
          <div className="bg-[#0b0f19] p-6 rounded-2xl border border-indigo-500/20 shadow-lg space-y-3">
            <div className="flex justify-between items-center text-sm font-semibold text-white">
              <span className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin" />
                Envoi de l'email de : <span className="text-indigo-400 font-display">{currentlySendingTo}</span>
              </span>
              <span className="font-mono text-xs text-indigo-400">{sendProgress}%</span>
            </div>
            <div className="w-full bg-[#030712] h-2 rounded-full overflow-hidden border border-slate-800">
              <div 
                className="bg-indigo-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${sendProgress}%` }}
              />
            </div>
            <p className="text-xs text-slate-400">Génération du PDF associé, empaquetage et expédition virtuelle par SMTP sécurisé.</p>
          </div>
        )}

        {/* Sent Mail Logs */}
        <div className="bg-[#0b0f19] p-6 rounded-2xl border border-slate-800 shadow-lg space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800">
            <h3 className="font-display font-bold text-white flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
              Journal des Envois Réussis ({logs.length})
            </h3>
            {logs.length > 0 && (
              <button 
                onClick={clearLogs}
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-300 transition-colors p-1.5 rounded-md hover:bg-slate-900 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Effacer l'historique
              </button>
            )}
          </div>

          {logs.length === 0 ? (
            <div className="py-20 text-center text-slate-500">
              <Mail className="w-12 h-12 mx-auto stroke-1 text-slate-600 mb-3" />
              <p className="text-base font-semibold text-slate-300">Aucun e-mail envoyé dans cette session</p>
              <p className="text-sm text-slate-500 mt-1 font-sans">Configurez vos agents, puis cliquez sur "Lancer l'envoi groupé" pour simuler l'envoi.</p>
            </div>
          ) : (
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
              {logs.map((log) => (
                <div key={log.id} className="p-4 bg-[#0e1424] border border-slate-800/80 rounded-xl space-y-3">
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-200 text-sm">{log.agentName}</span>
                        <span className="text-[10px] font-mono text-slate-400 bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded">
                          {log.email}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-300 mt-1">{log.subject}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] text-slate-500 font-mono block">{log.sentAt}</span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 mt-1">
                        <CheckCircle className="w-3 h-3" /> Envoyé
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-slate-300 bg-[#030712] p-3 rounded-lg border border-slate-800/80 whitespace-pre-wrap font-mono text-[11px] leading-relaxed max-h-[140px] overflow-y-auto">
                    {log.body}
                  </div>

                  <div className="flex items-center gap-2 text-xs font-mono text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-3 py-1.5 rounded-lg w-fit">
                    <Paperclip className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{log.attachment}</span>
                    <span className="text-slate-500 text-[10px] font-normal">(Rapport PDF généré)</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
