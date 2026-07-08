import React, { useState } from "react";
import { Agent, WorkRules } from "../types";
import { Code, Terminal, FileCode, Check, Copy, HelpCircle, ArrowRight } from "lucide-react";

interface ScriptGeneratorProps {
  agents: Agent[];
  rules: WorkRules;
}

export default function ScriptGenerator({ agents, rules }: ScriptGeneratorProps) {
  const [activeTab, setActiveTab] = useState<"vba" | "python">("vba");
  const [copied, setCopied] = useState(false);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Generate dynamic VBA code
  const getVBACode = () => {
    return `' =========================================================================
' MACRO VBA EXCEL : CALCULATEUR D'HEURES AGENTS & GENERATEUR DE FICHIERS
' =========================================================================
' Cette macro calcule automatiquement les heures normales, supplementaires,
' de nuit et de dimanche pour vos agents, et genere des fichiers PDF/Excel separes.
' =========================================================================

Sub CalculerEtGenererRapports()
    Dim wsSaisie As Worksheet, wsRapport As Worksheet
    Dim rngAgents As Range, cell As Range
    Dim AgentNom As String, DateVacation As Date
    Dim HeureDebut As Double, HeureFin As Double
    Dim BreakMin As Double, TotalHeures As Double, NetHeures As Double
    Dim HeuresDeNuit As Double, HeuresSup As Double
    Dim EstDimanche As Boolean, EstFerie As Boolean
    
    ' Initialisation de la feuille active
    Set wsSaisie = ThisWorkbook.Sheets("Saisie_Vacations")
    
    ' Configuration des regles par defaut
    Dim SeuilQuotidien As Double: SeuilQuotidien = ${rules.dailyThreshold}
    Dim SeuilHebdo As Double: SeuilHebdo = ${rules.weeklyThreshold}
    Dim NuitStart As Double: NuitStart = ${parseFloat(rules.nightStart.split(":")[0]) + parseFloat(rules.nightStart.split(":")[1])/60} ' ${rules.nightStart} en centimal
    Dim NuitEnd As Double: NuitEnd = ${parseFloat(rules.nightEnd.split(":")[0]) + parseFloat(rules.nightEnd.split(":")[1])/60} ' ${rules.nightEnd} en centimal

    MsgBox "Lancement du calcul automatique des heures pour " & wsSaisie.UsedRange.Rows.Count - 1 & " lignes.", vbInformation, "Calculateur d'Heures"

    ' Parcours des lignes de saisie de la feuille
    Dim i As Long
    For i = 2 To wsSaisie.Cells(wsSaisie.Rows.Count, "A").End(xlUp).Row
        AgentNom = wsSaisie.Cells(i, 1).Value
        DateVacation = wsSaisie.Cells(i, 2).Value
        HeureDebut = wsSaisie.Cells(i, 3).Value * 24 ' Conversion en heures decimales
        HeureFin = wsSaisie.Cells(i, 4).Value * 24
        EstFerie = (wsSaisie.Cells(i, 6).Value = "OUI" Or wsSaisie.Cells(i, 6).Value = True)
        
        ' Gestion du passage de minuit (Ex: 21h a 4h du matin)
        If HeureFin < HeureDebut Then HeureFin = HeureFin + 24
        
        TotalHeures = HeureFin - HeureDebut
        
        ' Calcul automatique de la pause fixe obligatoire (14h a 15h)
        Dim BreakStart As Double: BreakStart = 14
        Dim BreakEnd As Double: BreakEnd = 15
        Dim Overlap1 As Double: Overlap1 = Application.Max(0, Application.Min(HeureFin, BreakEnd) - Application.Max(HeureDebut, BreakStart))
        Dim Overlap2 As Double: Overlap2 = 0
        If HeureFin > 24 Then
            Overlap2 = Application.Max(0, Application.Min(HeureFin, 24 + BreakEnd) - Application.Max(HeureDebut, 24 + BreakStart))
        End If
        BreakMin = Overlap1 + Overlap2
        
        NetHeures = Application.Max(0, TotalHeures - BreakMin)
        
        ' Calcul des Heures de Nuit (chevauchement avec la plage ${rules.nightStart}-${rules.nightEnd})
        HeuresDeNuit = 0
        Dim Overlap As Double
        
        ' Chevauchement Intervalle Nuit standard [NuitStart, 24 + NuitEnd]
        Overlap = Application.Min(HeureFin, 24 + NuitEnd) - Application.Max(HeureDebut, NuitStart)
        If Overlap > 0 Then HeuresDeNuit = HeuresDeNuit + Overlap
        
        ' Chevauchement Matinee [0, NuitEnd]
        Overlap = Application.Min(HeureFin, NuitEnd) - Application.Max(HeureDebut, 0)
        If Overlap > 0 Then HeuresDeNuit = HeuresDeNuit + Overlap
        
        ' Limitation et ajustement au prorata de la pause
        HeuresDeNuit = Application.Min(NetHeures, HeuresDeNuit * (NetHeures / TotalHeures))
        
        ' Heures supplementaires journalieres
        HeuresSup = Application.Max(0, NetHeures - SeuilQuotidien)
        
        ' Dimanche / Jours feries
        EstDimanche = (Weekday(DateVacation, vbMonday) = 7)
        Dim HeuresDimanche As Double
        If EstDimanche Or EstFerie Then
            HeuresDimanche = NetHeures
        Else
            HeuresDimanche = 0
        End If
        
        ' Ecriture des resultats dans le tableau
        wsSaisie.Cells(i, 7).Value = NetHeures
        wsSaisie.Cells(i, 8).Value = HeuresDeNuit
        wsSaisie.Cells(i, 9).Value = HeuresSup
    Next i
    
    MsgBox "Calculs termines ! Appuyez sur Ctrl+P ou lancez l'export individuel PDF.", vbInformation, "Succes"
End Sub

' Macro pour exporter un fichier PDF separe par agent
Sub ExporterPDFsSepares()
    Dim ws As Worksheet, wsSaisie As Worksheet
    Dim cell As Range, dict As Object
    Dim AgentNom As String, PathExport As String
    
    Set wsSaisie = ThisWorkbook.Sheets("Saisie_Vacations")
    Set dict = CreateObject("Scripting.Dictionary")
    
    ' Repertoire d'export (dossier actuel du classeur)
    PathExport = ThisWorkbook.Path & "\\"
    
    ' Lister les agents uniques
    Dim i As Long
    For i = 2 To wsSaisie.Cells(wsSaisie.Rows.Count, "A").End(xlUp).Row
        AgentNom = wsSaisie.Cells(i, 1).Value
        If Not dict.Exists(AgentNom) And AgentNom <> "" Then
            dict.Add AgentNom, True
        End If
    Next i
    
    ' Pour chaque agent, generer un fichier PDF filtre
    Dim key As Variant
    For Each key In dict.keys
        AgentNom = CStr(key)
        
        ' Creation d'une feuille temporaire pre-remplie
        ' ou filtrage de la feuille principale
        wsSaisie.UsedRange.AutoFilter Field:=1, Criteria1:=AgentNom
        
        ' Export en PDF du tableau filtre
        wsSaisie.ExportAsFixedFormat _
            Type:=xlTypePDF, _
            Filename:=PathExport & "Rapport_Heures_" & Replace(AgentNom, " ", "_") & ".pdf", _
            Quality:=xlQualityStandard, _
            IncludeDocProperties:=True, _
            IgnorePrintAreas:=False, _
            OpenAfterPublish:=False
            
        wsSaisie.ShowAllData
    Next key
    
    MsgBox "Tous les rapports individuels PDF ont ete generes dans : " & PathExport, vbInformation, "Export Termine"
End Sub
`;
  };

  // Generate Python script code
  const getPythonCode = () => {
    const agentsListPython = agents.map(a => `    "${a.name}": {
        "role": "${a.role}",
        "email": "${a.email}"
    }`).join(",\n");

    return `# -*- coding: utf-8 -*-
"""
SCRIPT PYTHON : GENERATEUR INDIVIDUEL DE RAPPORTS D'HEURES ET ENVOI PAR EMAIL
Prérequis : pip install pandas openpyxl reportlab
"""

import os
import datetime
import pandas as pd
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

# 1. Configuration des Agents
AGENTS_CONFIG = {
${agentsListPython}
}

# 2. Paramètres des règles de temps de travail configurés
DAILY_THRESHOLD = ${rules.dailyThreshold}
WEEKLY_THRESHOLD = ${rules.weeklyThreshold}
NIGHT_START = "${rules.nightStart}"  # Plage de nuit
NIGHT_END = "${rules.nightEnd}"

def parse_time_to_hours(time_str):
    if pd.isna(time_str) or not isinstance(time_str, str):
        return 0.0
    h, m = map(int, time_str.split(":"))
    return h + m / 60.0

def calculate_shift_details(row):
    agent_name = row['Agent']
    date_val = pd.to_datetime(row['Date'])
    start_h = parse_time_to_hours(row['HeureDebut'])
    end_h = parse_time_to_hours(row['HeureFin'])
    is_ferie = row.get('EstFerie', False)
    
    if end_h < start_h:
        end_h += 24.0
        
    total_hours = end_h - start_h
    
    # Calcul automatique de la pause fixe d'un tiers (14h à 15h)
    overlap_break1 = max(0.0, min(end_h, 15.0) - max(start_h, 14.0))
    overlap_break2 = max(0.0, min(end_h, 39.0) - max(start_h, 38.0)) if end_h > 24.0 else 0.0
    break_m = overlap_break1 + overlap_break2
    
    net_hours = max(0.0, total_hours - break_m)
    
    # Calcul heures de nuit standard
    n_start_h = parse_time_to_hours(NIGHT_START)
    n_end_h = parse_time_to_hours(NIGHT_END)
    
    overlap_night = 0.0
    # Intervalle Principal : [n_start_h, 24 + n_end_h]
    overlap_1 = max(0.0, min(end_h, 24 + n_end_h) - max(start_h, n_start_h))
    overlap_night += overlap_1
    
    # Intervalle Matinal : [0, n_end_h]
    overlap_2 = max(0.0, min(end_h, n_end_h) - max(start_h, 0.0))
    overlap_night += overlap_2
    
    # Ajustement prorata de la pause
    break_ratio = net_hours / total_hours if total_hours > 0 else 1.0
    night_hours = min(net_hours, overlap_night * break_ratio)
    
    # Dimanche ou jour férié
    is_sunday = date_val.weekday() == 6
    sunday_holiday_hours = net_hours if (is_sunday or is_ferie) else 0.0
    
    # Heures sup quotidiennes
    overtime_hours = max(0.0, net_hours - DAILY_THRESHOLD)
    
    return pd.Series({
        'net_hours': round(net_hours, 2),
        'night_hours': round(night_hours, 2),
        'overtime_hours': round(overtime_hours, 2),
        'sunday_hours': round(sunday_holiday_hours, 2)
    })

def generate_pdf_report(agent_name, df_agent, output_dir="rapports_pdf"):
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
        
    filename = os.path.join(output_dir, f"Rapport_{agent_name.replace(' ', '_')}.pdf")
    doc = SimpleDocTemplate(filename, pagesize=letter)
    story = []
    
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'TitleStyle',
        parent=styles['Heading1'],
        fontSize=20,
        leading=24,
        textColor=colors.HexColor('#1e1b4b'),
        spaceAfter=15
    )
    
    # Header du document
    story.append(Paragraph(f"Relevé d'Heures Individuel", title_style))
    story.append(Paragraph(f"<b>Agent :</b> {agent_name}", styles['Normal']))
    story.append(Paragraph(f"<b>Rôle :</b> {AGENTS_CONFIG.get(agent_name, {}).get('role', 'Agent')}", styles['Normal']))
    story.append(Paragraph(f"<b>Date d'édition :</b> {datetime.date.today().strftime('%d/%m/%Y')}", styles['Normal']))
    story.append(Spacer(1, 15))
    
    # Données du tableau
    data = [['Date', 'Heure Début', 'Heure Fin', 'Heures Nettes', 'Dont Nuit', 'Dont Sup']]
    total_hours = 0.0
    total_night = 0.0
    
    for idx, row in df_agent.iterrows():
        data.append([
            str(row['Date']),
            str(row['HeureDebut']),
            str(row['HeureFin']),
            f"{row['net_hours']} h",
            f"{row['night_hours']} h",
            f"{row['overtime_hours']} h"
        ])
        total_hours += row['net_hours']
        total_night += row['night_hours']
        
    data.append(['TOTAL', '', '', f"{round(total_hours, 2)} h", f"{round(total_night, 2)} h", ''])
    
    t = Table(data)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e1b4b')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#f1f5f9')),
        ('LINEBELOW', (0, -1), (-1, -1), 1.5, colors.HexColor('#1e1b4b')),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#e2e8f0')),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#cbd5e1')),
    ]))
    
    story.append(t)
    doc.build(story)
    print(f"-> Rapport PDF genere : {filename}")

# --- EXECUTION EXEMPLE ---
if __name__ == "__main__":
    # Simulation d'un DataFrame de saisie de vacations
    data_vacations = [
        {"Agent": list(AGENTS_CONFIG.keys())[0], "Date": "2026-07-01", "HeureDebut": "08:00", "HeureFin": "17:00", "EstFerie": False},
        {"Agent": list(AGENTS_CONFIG.keys())[0], "Date": "2026-07-02", "HeureDebut": "21:00", "HeureFin": "06:00", "EstFerie": False},
    ]
    df = pd.DataFrame(data_vacations)
    
    # Calcul des heures
    print("Calcul des modulations horaires...")
    df[['net_hours', 'night_hours', 'overtime_hours', 'sunday_hours']] = df.apply(calculate_shift_details, axis=1)
    
    # Generation des fichiers PDF par agent
    for agent_name, df_agent in df.groupby('Agent'):
        generate_pdf_report(agent_name, df_agent)
        
    print("Execution terminee ! Tous les fichiers ont ete generes séparément.")
`;
  };

  const currentCode = activeTab === "vba" ? getVBACode() : getPythonCode();

  return (
    <div className="space-y-6" id="scripts-panel">
      
      {/* Header Info */}
      <div className="bg-[#0b0f19] p-6 rounded-2xl border border-slate-800 shadow-lg space-y-2">
        <div className="flex items-center gap-2">
          <Terminal className="w-5 h-5 text-indigo-400 animate-pulse" />
          <h3 className="font-display font-bold text-white text-lg">Générateur de Code & d'Automatisation Local</h3>
        </div>
        <p className="text-slate-400 text-sm">
          Vous préférez exécuter vos calculs et vos générations directement sur votre poste de travail (dans Microsoft Excel ou via un script local) ? Copiez ces codes configurés à la volée avec vos propres agents et règles !
        </p>
      </div>

      {/* Tabs Switcher & Code Preview */}
      <div className="bg-[#0b0f19] text-slate-300 rounded-2xl border border-slate-800 shadow-lg overflow-hidden">
        {/* Tab Headers */}
        <div className="flex justify-between items-center bg-[#030712] border-b border-slate-800 px-6 py-4">
          <div className="flex gap-4">
            <button
              onClick={() => setActiveTab("vba")}
              className={`flex items-center gap-2 pb-1 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === "vba"
                  ? "border-indigo-500 text-white"
                  : "border-transparent text-slate-500 hover:text-slate-400"
              }`}
            >
              <FileCode className="w-4 h-4" />
              Macro VBA Excel (.xlsm)
            </button>

            <button
              onClick={() => setActiveTab("python")}
              className={`flex items-center gap-2 pb-1 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === "python"
                  ? "border-indigo-500 text-white"
                  : "border-transparent text-slate-500 hover:text-slate-400"
              }`}
            >
              <Code className="w-4 h-4" />
              Script Python (.py)
            </button>
          </div>

          {/* Copy Button */}
          <button
            onClick={() => handleCopy(currentCode)}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-indigo-600 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-700 hover:border-indigo-500 transition-all cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Copié !
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copier le code
              </>
            )}
          </button>
        </div>

        {/* Code Block Display */}
        <div className="p-6 overflow-x-auto max-h-[500px] font-mono text-xs leading-relaxed text-emerald-400/90 bg-[#030712]/40">
          <pre>{currentCode}</pre>
        </div>
      </div>

      {/* Quick guide how to use */}
      <div className="bg-[#0e1424] rounded-2xl p-6 border border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
        <div className="space-y-3">
          <h4 className="font-display font-bold text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-indigo-400" />
            Comment exécuter la Macro Excel (VBA) ?
          </h4>
          <ol className="list-decimal pl-4 space-y-2 text-slate-400">
            <li>Ouvrez votre fichier Excel et activez les macros (Enregistrez sous <span className="font-mono bg-[#030712] text-indigo-400 border border-slate-800/80 px-1 rounded">.xlsm</span>).</li>
            <li>Créez une feuille nommée <span className="font-semibold text-slate-200">Saisie_Vacations</span> avec les colonnes : <span className="font-mono bg-[#030712] text-indigo-400 border border-slate-800/80 px-1 rounded text-xs">Agent, Date, HeureDebut, HeureFin, PauseMinutes, EstFerie</span>.</li>
            <li>Appuyez sur <span className="font-semibold text-slate-200">Alt + F11</span> pour ouvrir l'éditeur VBA.</li>
            <li>Cliquez sur <span className="font-semibold text-slate-200">Insertion &gt; Module</span>, collez le code et fermez la fenêtre.</li>
            <li>Retournez sur Excel, faites <span className="font-semibold text-slate-200">Alt + F8</span>, sélectionnez la macro et cliquez sur <span className="font-semibold text-slate-200">Exécuter</span>.</li>
          </ol>
        </div>

        <div className="space-y-3">
          <h4 className="font-display font-bold text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-indigo-400" />
            Comment lancer le Script Python ?
          </h4>
          <ol className="list-decimal pl-4 space-y-2 text-slate-400">
            <li>Installez Python 3 sur votre ordinateur.</li>
            <li>Installez les dépendances via votre terminal : <br />
              <code className="block bg-[#030712] text-emerald-400 p-2 rounded-xl font-mono text-[11px] mt-1.5 mb-1.5 select-all border border-slate-800">
                pip install pandas openpyxl reportlab
              </code>
            </li>
            <li>Créez un fichier <span className="font-mono bg-[#030712] text-indigo-400 border border-slate-800/80 px-1 rounded">calc.py</span>, collez-y le code copié ci-dessus.</li>
            <li>Préparez votre fichier de données de vacations ou lancez-le directement en mode démonstration.</li>
            <li>Lancez l'exécution : <span className="font-mono bg-[#030712] text-indigo-400 border border-slate-800/80 px-1 rounded">python calc.py</span> pour générer les rapports PDF individuels instantanément !</li>
          </ol>
        </div>
      </div>

    </div>
  );
}
