import React, { useState } from "react";
import { Agent } from "../types";
import { UserPlus, Edit2, Trash2, Shield, DollarSign, RefreshCw, X, Check } from "lucide-react";

interface AgentListProps {
  agents: Agent[];
  onAddAgent: (agent: Agent) => void;
  onUpdateAgent: (agent: Agent) => void;
  onDeleteAgent: (id: string) => void;
}

export default function AgentList({ agents, onAddAgent, onUpdateAgent, onDeleteAgent }: AgentListProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);

  // Form States
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("Agent Service Technique");
  const [baseRate, setBaseRate] = useState(12.5);
  const [overtimeRateMultiplier, setOvertimeRateMultiplier] = useState(1.25);
  const [nightRateMultiplier, setNightRateMultiplier] = useState(1.10);
  const [sundayMultiplier, setSundayMultiplier] = useState(2.00);

  const resetForm = () => {
    setName("");
    setEmail("");
    setRole("Agent Service Technique");
    setBaseRate(12.5);
    setOvertimeRateMultiplier(1.25);
    setNightRateMultiplier(1.10);
    setSundayMultiplier(2.00);
    setIsAdding(false);
    setEditingAgent(null);
  };

  const handleEdit = (agent: Agent) => {
    setEditingAgent(agent);
    setName(agent.name);
    setEmail(agent.email);
    setRole(agent.role);
    setBaseRate(agent.baseRate);
    setOvertimeRateMultiplier(agent.overtimeRateMultiplier);
    setNightRateMultiplier(agent.nightRateMultiplier);
    setSundayMultiplier(agent.sundayMultiplier);
    setIsAdding(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const agentData: Agent = {
      id: editingAgent ? editingAgent.id : Date.now().toString(),
      name: name.trim(),
      email: email.trim() || `${name.toLowerCase().replace(/\s+/g, "")}@entreprise.com`,
      role,
      baseRate,
      overtimeRateMultiplier,
      nightRateMultiplier,
      sundayMultiplier,
    };

    if (editingAgent) {
      onUpdateAgent(agentData);
    } else {
      onAddAgent(agentData);
    }
    resetForm();
  };

  return (
    <div className="space-y-6" id="agents-panel">
      {/* Panel Actions / Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-xl font-display font-bold text-white">Gestion des Agents</h3>
          <p className="text-slate-400 text-sm">Créez et configurez l'identité et les rôles de vos agents de sécurité.</p>
        </div>
        {!isAdding && (
          <button
            id="btn-add-agent"
            onClick={() => { resetForm(); setIsAdding(true); }}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-md transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Nouvel Agent
          </button>
        )}
      </div>

      {/* Adding / Editing Modal or Form */}
      {isAdding && (
        <form onSubmit={handleSubmit} className="bg-[#0b0f19] p-6 rounded-2xl border border-slate-800 shadow-xl space-y-4 animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800">
            <h4 className="font-display font-bold text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-indigo-400" />
              {editingAgent ? "Modifier l'Agent" : "Créer un Nouvel Agent"}
            </h4>
            <button type="button" onClick={resetForm} className="text-slate-400 hover:text-slate-200 p-1 rounded-lg hover:bg-slate-850 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Nom Complet</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Jean Dupont"
                className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm placeholder:text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Adresse Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jean.dupont@entreprise.com"
                className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm placeholder:text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Poste / Rôle</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full bg-[#030712] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm"
              >
                <option value="Agent Service Technique" className="bg-[#030712]">Agent Service Technique</option>
                <option value="Secrétariat" className="bg-[#030712]">Secrétariat</option>
                <option value="Secrétaire Municipal" className="bg-[#030712]">Secrétaire Municipal</option>
                <option value="État-Civil" className="bg-[#030712]">État-Civil</option>
                <option value="CSCS" className="bg-[#030712]">CSCS</option>
                <option value="Comptable Matière" className="bg-[#030712]">Comptable Matière</option>
                <option value="Planification & Compétences" className="bg-[#030712]">Planification & Compétences</option>
                <option value="Chauffeur" className="bg-[#030712]">Chauffeur</option>
                <option value="Comptables" className="bg-[#030712]">Comptables</option>
                <option value="Vigiles" className="bg-[#030712]">Vigiles</option>
                <option value="Femme de Ménage" className="bg-[#030712]">Femme de Ménage</option>
                <option value="Bureau Recette" className="bg-[#030712]">Bureau Recette</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-md transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {editingAgent ? "Mettre à jour" : "Ajouter l'Agent"}
            </button>
          </div>
        </form>
      )}

      {/* Agents Table */}
      <div className="bg-[#0b0f19] rounded-2xl border border-slate-800 shadow-lg overflow-hidden">
        {agents.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Shield className="w-12 h-12 mx-auto stroke-1 text-slate-600 mb-3" />
            <p className="text-base font-semibold text-slate-300">Aucun agent configuré</p>
            <p className="text-sm text-slate-500 mt-1">Cliquez sur "Nouvel Agent" pour commencer.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900/60 border-b border-slate-800 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  <th className="py-4 px-6">Identité / Rôle</th>
                  <th className="py-4 px-6">Email</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm text-slate-300">
                {agents.map((agent) => (
                  <tr key={agent.id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="py-4 px-6">
                      <div>
                        <span className="font-semibold text-slate-100">{agent.name}</span>
                        <span className="block text-xs text-slate-500 mt-0.5">{agent.role}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 font-mono text-xs text-slate-400">
                      {agent.email}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleEdit(agent)}
                          className="p-2 text-slate-400 hover:text-indigo-400 rounded-lg hover:bg-slate-800 transition-all cursor-pointer"
                          title="Modifier"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Êtes-vous sûr de vouloir supprimer l'agent ${agent.name} ?`)) {
                              onDeleteAgent(agent.id);
                            }
                          }}
                          className="p-2 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-rose-950/20 transition-all cursor-pointer"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
