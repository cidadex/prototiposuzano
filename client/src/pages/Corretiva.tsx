import { useState, useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Plus, Wrench, ClipboardList, CheckCircle2, CheckCircle, Clock, AlertTriangle, Home, User, Building2, Truck, FileText, ChevronRight, Zap, Wind, Cog, CircleDot, Layers, X, Search, Eye, Play, Timer, Clipboard, Send, Lock, Edit2, Trash2, MessageSquare, Package, ThumbsUp, XCircle, Camera, FileCheck, Loader2, Printer, Check, ShieldCheck, Download, RefreshCw, FileSpreadsheet, Circle } from "lucide-react";
import { QuintaRodaIcon } from "@/components/QuintaRodaIcon";
import { CatracaIcon } from "@/components/CatracaIcon";
import { fetchAllOS, createOS, updateOS, createOSItem, updateOSItem, deleteOSItem, fetchEmpresas, fetchTransportadoras, createOSItemHistorico, fetchOSHistorico, type OS, type OSItem, type OSItemHistorico } from "@/lib/osApi";
import { queryClient } from "@/lib/queryClient";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

import TruckCatracasMap, { getCatracaLabel } from "@/components/TruckCatracasMap";
import TruckQuintaRodaMap from "@/components/TruckQuintaRodaMap";
import TruckEletricaMap from "@/components/TruckEletricaMap";
import TruckEstruturalMap from "@/components/TruckEstruturalMap";
import TruckPneumaticaMap from "@/components/TruckPneumaticaMap";
import TruckBorrachariaMap, { getBorrachariaWheelLabel } from "@/components/TruckBorrachariaMap";
import TruckMecanicaMap from "@/components/TruckMecanicaMap";
import ZoomableMap from "@/components/ZoomableMap";

// Helpers: IDs do mapa
const isWheelId = (id: string) => /-e\d+-/i.test(id) || id.endsWith("-estepe");

// Extrai o ID do ponto do mapa de uma descricao de OSItem para deduplicação.
// Formato abertura:  "[est-sr1-mesa5roda] texto"  → "est-sr1-mesa5roda"
// Formato antigo:    "Label est-sr1-mesa5roda: texto" → "est-sr1-mesa5roda"
const extractPointKey = (descricao: string): string | null => {
  const bracket = descricao.match(/^\[([^\]]+)\]/);
  if (bracket) return bracket[1];
  const colon = descricao.indexOf(":");
  if (colon > 0) {
    const parts = descricao.substring(0, colon).trim().split(/\s+/);
    for (let i = parts.length - 1; i >= 0; i--) {
      if (parts[i].includes("-") && parts[i].length > 3) return parts[i];
    }
  }
  return null;
};

// Retorna true se o item é uma duplicata de outro já executado/ok
const isSupersededItem = (item: { id: number; descricao?: string | null; executado?: boolean; acao?: string | null }, allItems: typeof item[]): boolean => {
  if (item.executado || item.acao === "ok") return false;
  const key = extractPointKey(item.descricao || "");
  if (!key) return false;
  return allItems.some(other => other.id !== item.id && (other.executado || other.acao === "ok") && extractPointKey(other.descricao || "") === key);
};

// Remove duplicatas de itens com mesmo ponto do mapa, mantendo o melhor exemplar:
// 1ª prioridade: novo formato [key]; 2ª: executado; 3ª: menor id (mais antigo)
const deduplicateItemsByPoint = <T extends { id: number; descricao?: string | null; executado?: boolean; acao?: string | null }>(itens: T[]): T[] => {
  const byKey = new Map<string, T>();
  const noKey: T[] = [];
  for (const item of itens) {
    const key = extractPointKey(item.descricao || "");
    // OUTROS e sem-chave são sempre únicos — não deduplicar
    if (!key || key === "OUTROS") { noKey.push(item); continue; }
    const existing = byKey.get(key);
    if (!existing) { byKey.set(key, item); continue; }
    const isNew = (item.descricao || "").startsWith("[");
    const existingIsNew = (existing.descricao || "").startsWith("[");
    const itemDone = item.executado || item.acao === "ok";
    const existingDone = existing.executado || existing.acao === "ok";
    if ((isNew && !existingIsNew) || (isNew === existingIsNew && itemDone && !existingDone))
      byKey.set(key, item);
  }
  return [...byKey.values(), ...noKey];
};

const isQuintaRodaId = (id: string) => id.startsWith("qr-");
const isEletricaId = (id: string) => id.startsWith("ele-");
const isEstruturalId = (id: string) => id.startsWith("est-");
const isPneumaticaId = (id: string) => id.startsWith("pneu-");
// Componentes específicos de cada ponto do mapa estrutural
const getEstruturalComponents = (id: string): string[] => {
  if (id.includes("mesa5roda")) return ["Mesa 5ª roda", "Outros"];
  if (id.includes("protetor")) return ["Protetor", "Braço do protetor", "Outros"];
  if (id.includes("base-fueiro")) return ["Base de fueiro", "Algema", "Coluna", "Outros"];
  if (id.includes("assoalho")) return ["Assoalho", "Outros"];
  if (id.includes("paralama")) return ["Paralama", "Parabarro", "Suporte paralama", "Suporte parabarro", "Outros"];
  if (id.includes("chassi")) return ["Chassi", "Travessa do chassi", "Outros"];
  if (id.includes("parachoque")) return ["Parachoque", "Acabamento frontal", "Outros"];
  if (id.includes("malhal")) return ["Malhal", "Braço do malhal", "Outros"];
  if (id.includes("placa")) return ["Placa veículo longo", "Outros"];
  return ["Acabamento frontal", "Protetor", "Braço do protetor", "Base de fueiro", "Algema", "Paralama", "Parabarro", "Suporte paralama", "Suporte parabarro", "Parachoque", "Assoalho", "Chassi", "Travessa do chassi", "Mesa 5ª roda", "Malhal", "Placa veículo longo", "Coluna", "Braço do malhal", "Outros"];
};
const getMapLabel = (id: string) => {
  if (isWheelId(id)) return "Roda";
  if (id.startsWith("catr-")) return "Catraca";
  if (isQuintaRodaId(id)) return "5ª Roda";
  if (isEletricaId(id)) return "Elétrica";
  if (isEstruturalId(id)) return "Estrutural";
  if (isPneumaticaId(id)) return "Pneumática";
  return "Ponto";
};

const ELE_SUFFIX_LABEL: Record<string, string> = {
  "vigsup-le": "Viga Sup. L/E",
  "vigsup-ld": "Viga Sup. L/D",
  "vigam-le": "Viga Amarelo L/E",
  "vigam-ld": "Viga Amarelo L/D",
  "chicote": "Chicote",
  "luzplaca": "Luz de Placa",
  "lanterna-le": "Lanterna L/E",
  "lanterna-ld": "Lanterna L/D",
  "vigvermelho-le": "Viga Vermelho L/E",
  "vigvermelho-ld": "Viga Vermelho L/D",
  "sirene": "Sirene do Ré",
  "delimitadora-le": "Delimitadora L/E",
  "delimitadora-ld": "Delimitadora L/D",
};

const EST_SUFFIX_LABEL: Record<string, string> = {
  "mesa5roda": "Mesa 5ª Roda",
  "protetor-le": "Protetor L/E",
  "protetor-ld": "Protetor L/D",
  "base-fueiro": "Base e Fueiro",
  "assoalho": "Assoalho",
  "paralama-le": "Para-lama L/E",
  "paralama-ld": "Para-lama L/D",
  "chassi": "Chassi",
  "parachoque": "Para-choque",
  "placa": "Placa de Veículo Longo",
};

const getPointHumanLabel = (id: string, tipoConjunto?: string): string => {
  // Quinta Roda: qr-sr1-frente / qr-sr1-tras
  if (isQuintaRodaId(id)) {
    const m = id.match(/^qr-(sr\d+)-(frente|tras)$/);
    if (m) {
      const sr = m[1].toUpperCase();
      return m[2] === "frente" ? `Pino-Rei (${sr})` : `5ª Roda (${sr})`;
    }
    return "5ª Roda";
  }
  // Elétrica: ele-sr1-vigsup-le / ele-conexao-cav-sr1
  if (isEletricaId(id)) {
    if (id === "ele-conexao-cav-sr1") return "Conexão Cavalo p/ SR1";
    const m = id.match(/^ele-(sr\d+)-(.+)$/);
    if (m) {
      const sr = m[1].toUpperCase();
      const suffix = m[2];
      const label = ELE_SUFFIX_LABEL[suffix] || suffix;
      return `${label} (${sr})`;
    }
    return "Elétrica";
  }
  // Estrutural: est-sr1-mesa5roda / est-malhal-dianteiro / est-placa-veiculo
  if (isEstruturalId(id)) {
    if (id === "est-malhal-dianteiro") return "Malhal Dianteiro";
    if (id === "est-malhal-traseiro") return "Malhal Traseiro";
    if (id === "est-placa-veiculo") return "Placa do Veículo Conj.";
    const m = id.match(/^est-(sr\d+)-(.+)$/);
    if (m) {
      const sr = m[1].toUpperCase();
      const suffix = m[2];
      const label = EST_SUFFIX_LABEL[suffix] || suffix;
      return `${label} (${sr})`;
    }
    return "Estrutural";
  }
  // Pneumática: pneu-sr1-dreno1 / pneu-sr1-dreno2 / pneu-rodado-N
  if (isPneumaticaId(id)) {
    const dr = id.match(/^pneu-(sr\d+)-dreno(\d+)$/);
    if (dr) return `Dreno ${dr[2]} (${dr[1].toUpperCase()})`;
    const rod = id.match(/^pneu-rodado-(\d+)$/);
    if (rod) return `Rodado ${rod[1]}`;
    return "Pneumática";
  }
  // Catracas: catr-sr1-l1 / catr-sr1-r4
  if (id.startsWith("catr-")) {
    return getCatracaLabel(id);
  }
  // Mecânica: sr1-p1-esq / sr1-p1-dir
  const mec = id.match(/^(sr(\d+))-p(\d+)-(esq|dir)$/);
  if (mec) {
    const srNum = parseInt(mec[2]);
    const axleNum = parseInt(mec[3]);
    const lado = mec[4] === "esq" ? "L/E" : "L/D";
    if (tipoConjunto) {
      const isBitrem = tipoConjunto === "bitrem";
      const axlePerSR = isBitrem ? 3 : 2;
      const srCount = isBitrem ? 2 : 3;
      const totalLeft = 6;
      const srIdx = srNum - 1;
      const axleI = axleNum - 1;
      if (mec[4] === "esq") {
        const num = srIdx * axlePerSR + axleI + 1;
        return `Pneu ${num} ${lado} (SR${srNum})`;
      } else {
        const num = totalLeft + (srCount - 1 - srIdx) * axlePerSR + (axlePerSR - axleI);
        return `Pneu ${num} ${lado} (SR${srNum})`;
      }
    }
    return `SR${srNum} Eixo ${axleNum} ${lado}`;
  }
  // Borracharia: handled by getBorrachariaWheelLabel; fallback here
  if (isWheelId(id)) return "Roda";
  return getMapLabel(id);
};

const resolvePointIdsInText = (text: string, tipoConjunto?: string): string => {
  if (!text) return text;
  return text
    .replace(/\b(qr-sr\d+-(?:frente|tras)|ele-conexao-cav-sr\d+|ele-sr\d+-[\w-]+|est-malhal-dianteiro|est-malhal-traseiro|est-placa-veiculo|est-sr\d+-[\w-]+|pneu-sr\d+-dreno\d+|pneu-rodado-\d+|catr-sr\d+-[lr]\d+)\b/g, (id) => getPointHumanLabel(id, tipoConjunto))
    .replace(/\bsr\d+-p\d+-(?:esq|dir)\b/g, (id) => getPointHumanLabel(id, tipoConjunto))
    .replace(/\bsr\d+-e\d+-(?:esq|dir)\b|\bsr\d+-estepe\b/g, (id) => {
      try { return getBorrachariaWheelLabel(id, (tipoConjunto || "bitrem") as "bitrem" | "tritrem"); } catch { return id; }
    });
};

const CONJUNTOS = ["CM", "SR1", "SR2", "SR3"];

const CATEGORIAS_ITENS = {
  estrutural: {
    id: "estrutural",
    label: "Estrutural",
    icon: Layers,
    color: "from-emerald-500 to-green-700",
    itens: ["Acabamento frontal", "Protetor", "Braço do protetor", "Base de fueiro", "Algema", "Paralama", "Parabarro", "Suporte paralama", "Suporte parabarro", "Parachoque", "Assoalho", "Chassi", "Travessa do chassi", "Mesa 5ª roda", "Malhal", "Placa veículo longo", "Coluna", "Braço do malhal", "Outros"]
  },
  eletrica: {
    id: "eletrica",
    label: "Elétrica",
    icon: Zap,
    color: "from-yellow-500 to-amber-600",
    itens: ["Espiral catraca", "Espiral ABS", "Espiral sistema", "Chicote", "Conector 2 vias", "Conector 5 vias", "Conector 7 vias", "Tomada catraca", "Tomada ABS", "Tomada serviço", "Luz de placa", "Sirene de ré", "Vigia", "Outros"]
  },
  borracharia: {
    id: "borracharia",
    label: "Borracharia",
    icon: CircleDot,
    color: "from-neutral-600 to-neutral-800",
    itens: ["Estepe", "Roda", "Pneu", "Suporte de estepe", "Outros"]
  },
  catracas: {
    id: "catracas",
    label: "Sistema de Catracas",
    icon: CatracaIcon,
    color: "from-purple-500 to-purple-700",
    itens: ["Catraca", "Spider", "Pistão", "Gancho", "Outros"]
  },
  quinta_roda: {
    id: "quinta_roda",
    label: "5ª Roda",
    icon: QuintaRodaIcon,
    color: "from-orange-500 to-red-600",
    itens: ["Pino-rei", "5ª Roda", "Parafuso de fixação", "Gavião", "Ferradura", "Bala", "Mola", "Gancho", "Outros"]
  },
  mecanica: {
    id: "mecanica",
    label: "Mecânica",
    icon: Cog,
    color: "from-slate-500 to-slate-700",
    itens: ["Rodado", "Cubo", "Tambor", "Conjunto do eixo S", "Prisioneiro de roda", "Junta do cubo", "Outros"]
  },
  pneumatica: {
    id: "pneumatica",
    label: "Pneumática",
    icon: Wind,
    color: "from-sky-500 to-blue-600",
    itens: ["Dreno", "Cuica", "Válvulas", "Bexigão", "Bexiguinha", "Espiral pneumático", "Mangueira de ar", "Outros"]
  }
};

const CATEGORIAS = Object.values(CATEGORIAS_ITENS);

type CatStatus = "vazio" | "neutro" | "pendente" | "diagnosticado" | "concluido";

function getCatBg(status: CatStatus): string {
  if (status === "vazio") return "bg-slate-200 text-slate-400 cursor-not-allowed";
  if (status === "neutro") return "bg-slate-100 text-slate-600 hover:bg-slate-200";
  if (status === "pendente") return "bg-red-500 text-white hover:bg-red-600";
  if (status === "diagnosticado") return "bg-yellow-400 text-slate-900 hover:bg-yellow-500";
  return "bg-emerald-500 text-white hover:bg-emerald-600";
}

const CAT_NEUTRAL_STYLES: Record<string, string> = {
  borracharia: "bg-orange-100 text-orange-600 hover:bg-orange-200",
  mecanica: "bg-blue-100 text-blue-600 hover:bg-blue-200",
  catracas: "bg-purple-100 text-purple-600 hover:bg-purple-200",
  quinta_roda: "bg-teal-100 text-teal-600 hover:bg-teal-200",
  eletrica: "bg-amber-100 text-amber-600 hover:bg-amber-200",
  estrutural: "bg-red-100 text-red-600 hover:bg-red-200",
  pneumatica: "bg-cyan-100 text-cyan-600 hover:bg-cyan-200",
};
const CAT_RING_STYLES: Record<string, string> = {
  borracharia: "ring-orange-500",
  mecanica: "ring-blue-500",
  catracas: "ring-purple-500",
  quinta_roda: "ring-teal-500",
  eletrica: "ring-amber-500",
  estrutural: "ring-red-500",
  pneumatica: "ring-cyan-500",
};
function getCatIconStyle(catId: string, status: CatStatus, isActive: boolean): string {
  const ring = isActive ? `ring-2 ring-offset-2 ${CAT_RING_STYLES[catId] || "ring-slate-400"}` : "";
  if (status === "vazio") return `bg-slate-100 text-slate-400 hover:bg-slate-200 ${ring}`;
  if (status === "pendente") return `bg-red-500 text-white hover:bg-red-600 ${ring}`;
  if (status === "diagnosticado") return `bg-yellow-400 text-slate-900 hover:bg-yellow-500 ${ring}`;
  if (status === "concluido") return `bg-emerald-500 text-white hover:bg-emerald-600 ${ring}`;
  return `${CAT_NEUTRAL_STYLES[catId] || "bg-slate-100 text-slate-500 hover:bg-slate-200"} ${ring}`;
}

// Helper compartilhado: localiza o item da OS correspondente a um ponto/roda,
// usando a mesma heurística que monta `manutStatusMap`. Garante determinismo
// entre o mapa e os pickers/modais de manutenção.
function findManutItemForWheel<T extends { descricao?: string }>(
  itens: T[],
  wheelId: string,
  diagDesc: string
): T | undefined {
  return itens.find(item => {
    const itemDesc = item.descricao?.trim();
    return itemDesc === diagDesc
      || itemDesc === `Roda ${wheelId}: ${diagDesc}`
      || item.descricao?.includes(wheelId);
  });
}

// Derivação unificada de stage de categoria a partir de campos do OS
// (acao, executado, aguardandoPeca, aguardandoAprovacao) + slots do mapa.
// Tanto Diagnóstico quanto Manutenção usam esta função para evitar drift.
function deriveCatStatus(opts: {
  hasItensOrPoints: boolean;
  totalSlots: number;       // diag: rodas keys da categoria | manut: itens reais da categoria
  diagnosed: number;        // diag: rodas com ação registrada | manut: itens com ação registrada (acao !== "")
  pendingExecution: number; // itens não executados (em qualquer flow)
}): CatStatus {
  if (!opts.hasItensOrPoints) return "vazio";
  if (opts.totalSlots === 0) return "neutro";
  if (opts.diagnosed < opts.totalSlots) return "pendente"; // sem diagnóstico = vermelho
  if (opts.pendingExecution === 0) return "concluido";
  return "diagnosticado";
}

interface WheelActionData {
  tipo: "troca" | "ferramenta" | "ok";
  descricao: string;
  tempo: string;
  observacao: string;
}

interface ManutWheelStatus {
  itemId: number;
  aguardandoPeca?: boolean;
  pecaSolicitada?: string;
  aguardandoAprovacao?: boolean;
  executado?: boolean;
  descricao: string;
  tempo?: string;
  tipo?: string;
  inicioTimer?: number | null;
  tempoEstimado?: number | null;
}

const ACOES_MANUTENCAO = [
  { id: "ajustar", label: "Ajustar", color: "bg-blue-500" },
  { id: "soldar", label: "Soldar", color: "bg-orange-500" },
  { id: "trocar", label: "Trocar", color: "bg-red-500" }
];

const TEMPOS_PRESET = [15, 30, 45, 60, 90, 120];


type Step = "home" | "acompanhar" | "nome" | "empresa" | "transportadora" | "conjunto" | "placa" | "categoria" | "itens" | "resumo" | "sucesso" | "diagnostico_login" | "diagnostico_lista" | "diagnostico_detalhe" | "manutencao_login" | "manutencao_lista" | "manutencao_detalhe" | "motorista_login" | "motorista_painel" | "qualidade_login" | "qualidade_lista" | "qualidade_detalhe" | "laudo_login" | "laudo_lista" | "laudo_detalhe" | "empresa_lista" | "empresa_detalhe" | "editar_os_login" | "editar_os_lista" | "editar_os_detalhe";

function OSTimer({ os }: { os: OS }) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const itensPendentes = os.itens.filter(i => !i.executado && i.acao !== "ok" && !isSupersededItem(i, os.itens));
  const itensAtivos = itensPendentes.filter(i => !i.aguardandoPeca && !i.aguardandoAprovacao && i.inicioTimer);
  const itensAguardandoPeca = itensPendentes.filter(i => i.aguardandoPeca);
  const itensAguardandoAprovacao = itensPendentes.filter(i => i.aguardandoAprovacao);

  const tempoRetrabalhoAcumulado = os.tempoRetrabalho || 0;

  const tempoAtivoEstimadoSeg = itensAtivos.reduce((acc, item) => acc + (item.tempoEstimado || 0) * 60, 0);
  // Usa wall-clock time a partir do item mais antigo para que o contador diminua
  // 1 segundo por segundo real, independente de quantos itens estão em execução.
  // A pausa do item de referência (mais antigo) é subtraída para parar o timer
  // enquanto o trabalho estiver pausado.
  let earliestItem: OSItem | null = null;
  for (const item of itensAtivos) {
    if (!item.inicioTimer) continue;
    if (!earliestItem || !earliestItem.inicioTimer || item.inicioTimer < earliestItem.inicioTimer) {
      earliestItem = item;
    }
  }
  const tempoAtivoDecorridoSeg = earliestItem?.inicioTimer
    ? Math.max(0, Math.floor((Date.now() - earliestItem.inicioTimer - (earliestItem.totalPausa || 0) * 1000) / 1000))
    : 0;
  const tempoAtivoRestanteSeg = Math.max(0, tempoAtivoEstimadoSeg - tempoAtivoDecorridoSeg);
  const tempoAtivoExcedeu = tempoAtivoDecorridoSeg > tempoAtivoEstimadoSeg && tempoAtivoEstimadoSeg > 0;
  const tempoAtivoExcedidoSeg = tempoAtivoExcedeu ? tempoAtivoDecorridoSeg - tempoAtivoEstimadoSeg : 0;

  const tempoCongeladoPecaMin = itensAguardandoPeca.reduce((acc, item) => {
    const jaExec = item.tempoExecutadoAntesAguardarPeca || 0;
    return acc + Math.max(0, (item.tempoEstimado || 0) - jaExec);
  }, 0);

  const tempoCongeladoAprovacaoMin = itensAguardandoAprovacao.reduce((acc, item) => {
    const jaExec = item.tempoExecutadoAntesAguardarAprovacao || 0;
    return acc + Math.max(0, (item.tempoEstimado || 0) - jaExec);
  }, 0);

  const totalPendenteMin = itensPendentes.reduce((acc, i) => acc + (i.tempoEstimado || 0), 0) + tempoRetrabalhoAcumulado;

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const formatMin = (min: number) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return h > 0 ? `${h}h ${m}min` : `${m}min`;
  };

  const tempoDiagMin = os.inicioDiagnostico && os.fimDiagnostico
    ? Math.floor((new Date(os.fimDiagnostico).getTime() - new Date(os.inicioDiagnostico).getTime()) / 60000)
    : null;

  const inicioManutStr = os.inicioManutencao
    ? new Date(os.inicioManutencao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : null;

  if (totalPendenteMin === 0 && !tempoDiagMin && !inicioManutStr) return null;

  return (
    <div className="space-y-2">
      {/* Bloco info diagnóstico + início manutenção */}
      {(tempoDiagMin !== null || inicioManutStr) && (
        <div className="flex gap-2 flex-wrap">
          {tempoDiagMin !== null && (
            <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1.5 text-xs">
              <ClipboardList className="w-3 h-3 text-blue-500" />
              <span className="text-blue-600 font-bold">Diagnóstico:</span>
              <span className="text-blue-700 font-black">{formatMin(tempoDiagMin)}</span>
            </div>
          )}
          {inicioManutStr && (
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs">
              <Wrench className="w-3 h-3 text-slate-500" />
              <span className="text-slate-500 font-bold">Manutenção iniciou às</span>
              <span className="text-slate-700 font-black">{inicioManutStr}</span>
            </div>
          )}
        </div>
      )}

      {totalPendenteMin > 0 && (
        <>
          {/* Countdown global proeminente */}
          <div className={`rounded-xl border-2 p-3 ${tempoAtivoExcedeu ? 'bg-red-50 border-red-300' : 'bg-emerald-50 border-emerald-300'}`}>
            <div className="flex items-center justify-between mb-1">
              <span className={`text-[9px] font-black uppercase tracking-widest ${tempoAtivoExcedeu ? 'text-red-500' : 'text-emerald-600'}`}>
                {tempoAtivoExcedeu ? 'TEMPO EXCEDIDO' : 'TEMPO FALTANDO'}
              </span>
              <span className="text-[9px] text-slate-400 font-bold">{formatMin(totalPendenteMin)} estimado</span>
            </div>
            <div className={`flex items-center gap-2 ${tempoAtivoExcedeu ? 'text-red-700' : 'text-emerald-700'}`}>
              <Timer className="w-5 h-5" />
              <span className={`text-2xl font-black tabular-nums ${tempoAtivoExcedeu ? 'text-red-700' : 'text-emerald-700'}`}>
                {tempoAtivoExcedeu ? `+${formatTime(tempoAtivoExcedidoSeg)}` : formatTime(tempoAtivoRestanteSeg)}
              </span>
              {tempoRetrabalhoAcumulado > 0 && (
                <span className="text-[10px] text-orange-600 font-bold ml-auto">+{tempoRetrabalhoAcumulado}min retrabalho</span>
              )}
            </div>
          </div>

          {/* Sub-blocos: Em Execução / Peça / Aprovação */}
          <div className="flex gap-2 flex-wrap">
            {itensAtivos.length > 0 && (
              <div className={`flex flex-col p-2 rounded-lg border flex-1 min-w-[90px] ${tempoAtivoExcedeu ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'}`}>
                <span className={`text-[9px] font-bold uppercase ${tempoAtivoExcedeu ? 'text-red-600' : 'text-emerald-600'}`}>
                  Em Execução ({itensAtivos.length})
                </span>
                <div className={`flex items-center gap-1 text-sm font-black ${tempoAtivoExcedeu ? 'text-red-700' : 'text-emerald-700'}`}>
                  <Timer className="w-3 h-3" />
                  <span className="tabular-nums">
                    {tempoAtivoExcedeu ? `+${formatTime(tempoAtivoExcedidoSeg)}` : formatTime(tempoAtivoRestanteSeg)}
                  </span>
                </div>
              </div>
            )}
            {itensAguardandoPeca.length > 0 && (
              <div className="flex flex-col p-2 rounded-lg bg-amber-50 border border-amber-200 flex-1 min-w-[90px]">
                <span className="text-[9px] font-bold text-amber-600 uppercase flex items-center gap-1">
                  <Lock className="w-2 h-2" /> Peça ({itensAguardandoPeca.length})
                </span>
                <div className="flex items-center gap-1 text-sm font-black text-amber-700">
                  <Package className="w-3 h-3" />
                  <span>{formatMin(tempoCongeladoPecaMin)}</span>
                </div>
              </div>
            )}
            {itensAguardandoAprovacao.length > 0 && (
              <div className="flex flex-col p-2 rounded-lg bg-purple-50 border border-purple-200 flex-1 min-w-[90px]">
                <span className="text-[9px] font-bold text-purple-600 uppercase flex items-center gap-1">
                  <Lock className="w-2 h-2" /> Aprov. ({itensAguardandoAprovacao.length})
                </span>
                <div className="flex items-center gap-1 text-sm font-black text-purple-700">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{formatMin(tempoCongeladoAprovacaoMin)}</span>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function ItemMapTimer({ item }: { item: { id: number; descricao?: string | null; inicioTimer?: number | null; totalPausa?: number | null; timerPausado?: boolean | null; tempoEstimado?: number | null; aguardandoPeca?: boolean | null; aguardandoAprovacao?: boolean | null; executado?: boolean | null; observacaoQualidade?: string | null } }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const formatSec = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const estimadoSeg = (item.tempoEstimado || 0) * 60;
  const pausaMs = (item.totalPausa || 0) * 1000;
  const decorrido = item.inicioTimer && !item.timerPausado
    ? Math.max(0, Math.floor((Date.now() - item.inicioTimer - pausaMs) / 1000))
    : item.inicioTimer
      ? Math.max(0, Math.floor((item.inicioTimer + pausaMs - item.inicioTimer) / 1000))
      : 0;
  const excedeu = estimadoSeg > 0 && decorrido > estimadoSeg;
  const restante = Math.max(0, estimadoSeg - decorrido);

  const shortDesc = (() => {
    const d = item.descricao || "";
    const clean = d.replace(/^\[[^\]]+\]\s*/, "").replace(/\s*\|.*$/, "");
    return clean.length > 28 ? clean.substring(0, 28) + "…" : clean;
  })();

  const statusColor = item.aguardandoPeca
    ? "bg-amber-50 border-amber-200 text-amber-700"
    : item.aguardandoAprovacao
      ? "bg-purple-50 border-purple-200 text-purple-700"
      : excedeu
        ? "bg-red-50 border-red-300 text-red-700"
        : item.inicioTimer
          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
          : "bg-slate-50 border-slate-200 text-slate-500";

  const statusIcon = item.aguardandoPeca ? "📦" : item.aguardandoAprovacao ? "🔒" : item.inicioTimer ? "⏱" : "⏸";
  const timerLabel = item.aguardandoPeca
    ? "Aguard. peça"
    : item.aguardandoAprovacao
      ? "Aguard. aprov."
      : item.inicioTimer
        ? estimadoSeg === 0
          ? formatSec(decorrido)
          : excedeu ? `+${formatSec(decorrido - estimadoSeg)}` : formatSec(restante)
        : "Não iniciado";

  return (
    <div className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs ${statusColor}`}>
      <span className="shrink-0">{statusIcon}</span>
      <span className="flex-1 font-medium truncate">{shortDesc}</span>
      {item.observacaoQualidade && (
        <span className="shrink-0 text-[10px] text-orange-600 font-bold bg-orange-100 rounded px-1">↩</span>
      )}
      <span className="shrink-0 font-black tabular-nums">
        {item.inicioTimer && !item.aguardandoPeca && !item.aguardandoAprovacao
          ? (excedeu ? <span className="text-red-600">{timerLabel}</span> : timerLabel)
          : timerLabel}
      </span>
      {estimadoSeg > 0 && !item.aguardandoPeca && !item.aguardandoAprovacao && (
        <span className="shrink-0 text-[10px] opacity-50">/{Math.floor(estimadoSeg / 60)}min</span>
      )}
    </div>
  );
}

function ManutTotalTimer({ os }: { os: OS }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const totalEstimadoSeg = os.itens.reduce((acc, item) => acc + (item.tempoEstimado || 0) * 60, 0);
  const inicios = os.itens.map(i => i.inicioTimer).filter(Boolean) as number[];
  const inicio = inicios.length > 0 ? Math.min(...inicios) : (os.inicioManutencao ? new Date(os.inicioManutencao).getTime() : null);

  if (!inicio) return null;

  const decorrido = Math.max(0, Math.floor((Date.now() - inicio) / 1000));
  const excedeu = totalEstimadoSeg > 0 && decorrido > totalEstimadoSeg;
  const mostrar = excedeu ? decorrido - totalEstimadoSeg : totalEstimadoSeg > 0 ? Math.max(0, totalEstimadoSeg - decorrido) : decorrido;

  const fmt = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = s % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${ss.toString().padStart(2, '0')}`;
    return `${m}:${ss.toString().padStart(2, '0')}`;
  };

  const totalMin = Math.floor(totalEstimadoSeg / 60);

  return (
    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
      <span className="text-xs text-slate-400">
        {totalEstimadoSeg > 0 ? `Estimado: ${totalMin}min` : "Sem estimativa"}
      </span>
      <span className={`text-3xl font-black tabular-nums ${excedeu ? "text-red-600" : "text-emerald-600"}`}>
        {excedeu ? "+" : ""}{fmt(mostrar)}
      </span>
    </div>
  );
}

interface Funcionario {
  id: number;
  nome: string;
  pin: string;
  cargo: string;
  permNovaOs: boolean;
  permDiagnostico: boolean;
  permManutencao: boolean;
  permQualidade: boolean;
  permAguardandoPeca: boolean;
  permAguardandoAprovacao: boolean;
  permAcompanharOs: boolean;
  permLaudoTecnico: boolean;
  ativo: boolean;
}

async function autenticarPorPIN(pin: string): Promise<Funcionario | null> {
  try {
    const res = await fetch("/api/auth/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

interface FormItem {
  id: number;
  categoria: string;
  descricao: string;
  fotoUrl?: string;
}

type PanelMode = "caminhoneiro" | "empresa" | "manutencao" | "all";

export default function Corretiva({ step: initialStep, mode = "all", exitRoute }: { step?: string; mode?: PanelMode; exitRoute?: string }) {
  const [step, setStep] = useState<Step>("home");
  const [, setTick] = useState(0);
  const [, setLocation] = useLocation();
  const search = useSearch();
  const [pendingLaudoOS, setPendingLaudoOS] = useState<string | null>(null);

  function goHome() {
    if (exitRoute) {
      setLocation(exitRoute);
    } else {
      setStep("home");
    }
  }

  // Atualiza cronômetros a cada segundo
  useEffect(() => {
    const interval = setInterval(() => {
      setTick(t => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (initialStep) {
      if (initialStep === "nova") setStep("nome");
      else if (initialStep === "diagnostico") setStep("diagnostico_lista");
      else if (initialStep === "manutencao") setStep("manutencao_lista");
      else if (initialStep === "qualidade") setStep("qualidade_lista");
      else if (initialStep === "laudo") setStep("laudo_login");
      else if (initialStep === "acompanhamento") setStep("empresa_lista");
      else if (initialStep === "acompanhar") setStep("acompanhar");
      else if (initialStep === "motorista") setStep("motorista_login");
      else if (initialStep === "laudo_detalhe") {
        const params = new URLSearchParams(search);
        const osNum = params.get("os");
        if (osNum) setPendingLaudoOS(osNum);
      }
    }
  }, [initialStep, search]);

  // Limpa credenciais a cada vez que uma tela de login é exibida —
  // garante que cada acesso exige novo PIN, sem fixar o usuário anterior.
  useEffect(() => {
    if (step === "diagnostico_login") {
      setDiagSenha("");
      setDiagSenhaValida(false);
      setDiagUser(null);
      setDiagSenhaErro("");
    }
    if (step === "manutencao_login") {
      setManutSenha("");
      setManutSenhaValida(false);
      setManutUser(null);
      setManutSenhaErro("");
    }
    if (step === "qualidade_login") {
      setQualSenha("");
      setQualSenhaValida(false);
      setQualUser(null);
      setQualSenhaErro("");
    }
    if (step === "editar_os_login") {
      setEditarOSSenha("");
      setEditarOSSenhaValida(false);
      setEditarOSSenhaErro("");
    }
    if (step === "laudo_login") {
      setLaudoSenha("");
      setLaudoSenhaErro("");
    }
  }, [step]);

  const { data: osList = [], isLoading: osLoading, refetch: refetchOS } = useQuery({
    queryKey: ["os"],
    queryFn: fetchAllOS,
  });

  const { data: empresasList = [] } = useQuery({
    queryKey: ["empresas"],
    queryFn: fetchEmpresas,
  });

  const { data: transportadorasList = [] } = useQuery({
    queryKey: ["transportadoras"],
    queryFn: fetchTransportadoras,
  });

  const { data: funcionariosList = [] } = useQuery<Funcionario[]>({
    queryKey: ["funcionarios"],
    queryFn: () => fetch("/api/funcionarios").then(r => r.json()),
  });

  // Form data - Abertura OS
  const [nome, setNome] = useState("");
  const [sobrenome, setSobrenome] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [outraEmpresa, setOutraEmpresa] = useState("");
  const [transportadora, setTransportadora] = useState("");
  const [outraTransportadora, setOutraTransportadora] = useState("");
  const [conjunto, setConjunto] = useState("");
  const [placa, setPlaca] = useState("");
  const [categoriaAtual, setCategoriaAtual] = useState("");
  const [descricaoItem, setDescricaoItem] = useState("");
  const [itens, setItens] = useState<FormItem[]>([]);
  const [itemCounter, setItemCounter] = useState(1);
  const [novaOS, setNovaOS] = useState<OS | null>(null);
  const [placa2, setPlaca2] = useState("");
  const [placa3, setPlaca3] = useState("");
  const [tipoConjunto, setTipoConjunto] = useState<"bitrem" | "tritrem" | "">("");
  const [rodasSelecionadas, setRodasSelecionadas] = useState<Record<string, string>>({});
  const [mecanicaSelecionada, setMecanicaSelecionada] = useState<Record<string, string>>({});
  const [catracasSelecionadas, setCatracasSelecionadas] = useState<Record<string, string>>({});
  const [wheelModalOpen, setWheelModalOpen] = useState(false);
  const [wheelModalId, setWheelModalId] = useState("");
  const [wheelModalDesc, setWheelModalDesc] = useState("");
  const [wheelModalFotoUrl, setWheelModalFotoUrl] = useState("");
  const [wheelModalFotoLoading, setWheelModalFotoLoading] = useState(false);
  const [osOutrosFotoUrl, setOsOutrosFotoUrl] = useState("");
  const [addItemFotoUrl, setAddItemFotoUrl] = useState("");

  // Diagnóstico state
  const [diagSenha, setDiagSenha] = useState("");
  const [diagSenhaValida, setDiagSenhaValida] = useState(false);
  const [diagSenhaErro, setDiagSenhaErro] = useState("");
  const [diagUser, setDiagUser] = useState<Funcionario | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [selectedOS, setSelectedOS] = useState<OS | null>(null);
  const [diagNovoItemHorario, setDiagNovoItemHorario] = useState("");

  // Manutenção state
  const [manutSenha, setManutSenha] = useState("");
  const [manutSenhaValida, setManutSenhaValida] = useState(false);
  const [manutSenhaErro, setManutSenhaErro] = useState("");
  const [manutUser, setManutUser] = useState<Funcionario | null>(null);
  const [manutLoading, setManutLoading] = useState(false);
  const [selectedOSManut, setSelectedOSManut] = useState<OS | null>(null);

  // Motorista state
  const [motoristaPlaca, setMotoristaPlaca] = useState("");
  const [motoristaCodigo, setMotoristaCodigo] = useState("");
  const [motoristaErro, setMotoristaErro] = useState("");
  const [motoristaOS, setMotoristaOS] = useState<OS | null>(null);

  // Qualidade state
  const [qualSenha, setQualSenha] = useState("");
  const [qualSenhaValida, setQualSenhaValida] = useState(false);
  const [qualSenhaErro, setQualSenhaErro] = useState("");
  const [qualUser, setQualUser] = useState<Funcionario | null>(null);

  const [qualLoading, setQualLoading] = useState(false);
  const [selectedOSQual, setSelectedOSQual] = useState<OS | null>(null);
  const [qualChecklist, setQualChecklist] = useState<Record<number, "conforme" | "nao_conforme" | null>>({});
  const [qualChecklistObs, setQualChecklistObs] = useState<Record<number, string>>({});
  const [qualObsItemId, setQualObsItemId] = useState<number | null>(null);
  const [qualObsText, setQualObsText] = useState("");
  const [qualObsGeral, setQualObsGeral] = useState("");
  const [qualFinalizouOS, setQualFinalizouOS] = useState<OS | null>(null);

  // Laudo Técnico state
  const [selectedOSLaudo, setSelectedOSLaudo] = useState<OS | null>(null);
  const [laudoText, setLaudoText] = useState("");
  const [osHistorico, setOsHistorico] = useState<OSItemHistorico[]>([]);

  // Quando osList carrega e há um OS pendente por query param, vai direto pro laudo
  useEffect(() => {
    if (!pendingLaudoOS || osList.length === 0) return;
    const os = osList.find(o => String(o.numero) === pendingLaudoOS);
    if (os) {
      setSelectedOSLaudo(os);
      setLaudoText(os.laudoTecnico || "");
      fetchOSHistorico(os.id).then(hist => {
        setOsHistorico(hist);
        setStep("laudo_detalhe");
      });
      setPendingLaudoOS(null);
    }
  }, [pendingLaudoOS, osList]);

  // Editar OS state
  const [editarOSSenha, setEditarOSSenha] = useState("");
  const [editarOSSenhaValida, setEditarOSSenhaValida] = useState(false);
  const [editarOSSenhaErro, setEditarOSSenhaErro] = useState("");
  // Laudo login
  const [laudoSenha, setLaudoSenha] = useState("");
  const [laudoSenhaErro, setLaudoSenhaErro] = useState("");
  const [laudoFilterPlaca, setLaudoFilterPlaca] = useState("");
  const [laudoFilterData, setLaudoFilterData] = useState("");
  const [editarOSLoading, setEditarOSLoading] = useState(false);
  const [selectedOSEditar, setSelectedOSEditar] = useState<OS | null>(null);
  const [editarOSBusca, setEditarOSBusca] = useState("");
  const [editarCampo, setEditarCampo] = useState<string | null>(null);
  const [editarNovoValorId, setEditarNovoValorId] = useState<number | null>(null);
  const [editarNovoValorNome, setEditarNovoValorNome] = useState("");

  // Empresa Acompanhamento state
  const [empresaSelecionada, setEmpresaSelecionada] = useState<string | null>(null);

  // Proteção contra cliques duplos (ref síncrono + state para UI)
  const [isProcessing, setIsProcessing] = useState(false);
  const processingRef = useRef(false);
  const [selectedOSEmpresa, setSelectedOSEmpresa] = useState<OS | null>(null);
  const [causaText, setCausaText] = useState("");

  // Diagnóstico - Adicionar/Editar item
  const [diagNovoItemCat, setDiagNovoItemCat] = useState("");
  const [diagNovoItemDesc, setDiagNovoItemDesc] = useState("");
  const [diagNovoItemItem, setDiagNovoItemItem] = useState("");
  const [diagNovoItemCustomDesc, setDiagNovoItemCustomDesc] = useState("");
  const [diagNovoItemAcao, setDiagNovoItemAcao] = useState("");
  const [diagNovoItemTempo, setDiagNovoItemTempo] = useState<number>(0);
  const [diagNovoItemObs, setDiagNovoItemObs] = useState("");
  const [diagEditingItemId, setDiagEditingItemId] = useState<number | null>(null);
  const [diagEditingItemDesc, setDiagEditingItemDesc] = useState("");
  const [showAddItemForm, setShowAddItemForm] = useState(false);
  const [diagNovoItemOutros, setDiagNovoItemOutros] = useState(false);
  const [diagAddMapModalOpen, setDiagAddMapModalOpen] = useState(false);
  const [diagAddMapModalId, setDiagAddMapModalId] = useState("");
  const [diagAddMapModalDesc, setDiagAddMapModalDesc] = useState("");
  const [diagAddMapRodas, setDiagAddMapRodas] = useState<Record<string, string>>({});
  // Mapa ativo (apenas um por vez)
  const [diagActiveMapCat, setDiagActiveMapCat] = useState<string | null>(null);
  const [manutActiveMapCat, setManutActiveMapCat] = useState<string | null>(null);
  // Reset defensivo: limpa categoria ativa quando troca de OS (evita estado residual entre OSs)
  useEffect(() => { setDiagActiveMapCat(null); }, [selectedOS?.id]);
  useEffect(() => { setManutActiveMapCat(null); }, [selectedOSManut?.id]);
  // Picker unificado ao clicar em item (substitui botões laterais)
  const [diagItemPickerOpen, setDiagItemPickerOpen] = useState(false);
  const [diagItemPickerId, setDiagItemPickerId] = useState<string>("");
  const [manutItemPickerOpen, setManutItemPickerOpen] = useState(false);
  const [manutItemPickerId, setManutItemPickerId] = useState<string>("");

  // Manutenção - Adicionar/Editar item
  const [manutNovoItemCat, setManutNovoItemCat] = useState("");
  const [manutNovoItemDesc, setManutNovoItemDesc] = useState("");
  const [manutNovoItemItem, setManutNovoItemItem] = useState("");

  // Estados do modal de exportação XLS
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportDataInicio, setExportDataInicio] = useState("");
  const [exportDataFim, setExportDataFim] = useState("");
  const [exportEmpresa, setExportEmpresa] = useState("all");
  const [exportTransportadora, setExportTransportadora] = useState("all");
  const [exportStatus, setExportStatus] = useState("all");
  const [exportPlaca, setExportPlaca] = useState("");

  const handleExportarXLS = () => {
    let filtered = [...osList];

    if (exportDataInicio) {
      const inicio = new Date(exportDataInicio);
      inicio.setHours(0, 0, 0, 0);
      filtered = filtered.filter(os => new Date(os.dataCriacao) >= inicio);
    }
    if (exportDataFim) {
      const fim = new Date(exportDataFim);
      fim.setHours(23, 59, 59, 999);
      filtered = filtered.filter(os => new Date(os.dataCriacao) <= fim);
    }
    if (exportEmpresa !== "all") {
      filtered = filtered.filter(os => os.empresa === exportEmpresa);
    }
    if (exportTransportadora !== "all") {
      filtered = filtered.filter(os => os.transportadora === exportTransportadora);
    }
    if (exportStatus !== "all") {
      filtered = filtered.filter(os => os.status === exportStatus);
    }
    if (exportPlaca.trim()) {
      filtered = filtered.filter(os => 
        os.placa.toLowerCase().includes(exportPlaca.trim().toLowerCase())
      );
    }

    const rows: any[][] = [];
    rows.push([
      "Nº O.S.", "PLACA CONJUNTO", "PLACA DO ITEM", "DATA INICIO MANUTENCAO", 
      "HORA INICIO MANUTENCAO", "DATA FIM MANUTENCAO", 
      "HORA FIM MANUTENCAO", "TEMPO TOTAL", "Grupo", "Ação", "Parte do Objeto"
    ]);

    // Retorna a placa específica do veículo onde aquele item foi realizado
    // baseado no sufixo sr1/sr2 do ponto de mapa
    const getItemPlacaEspecifica = (descricao: string | null | undefined, os: typeof filtered[0]): string => {
      const key = extractPointKey(descricao || "");
      if (!key || key === "OUTROS") return os.placa;
      if (key.includes("sr2")) return os.placa3 || os.placa2 || os.placa;
      if (key.includes("sr1")) return os.placa2 || os.placa;
      return os.placa;
    };

    filtered.forEach(os => {
      const placaConjunto = os.placa2 || os.placa3
        ? `${os.placa}${os.placa2 ? ` / ${os.placa2}` : ""}${os.placa3 ? ` / ${os.placa3}` : ""}`
        : os.placa;

      const formatDate = (dateStr: string | Date | null) => {
        if (!dateStr) return "";
        const d = typeof dateStr === "string" ? new Date(dateStr) : dateStr;
        if (isNaN(d.getTime())) return "";
        return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()}`;
      };
      const formatTime = (dateStr: string | Date | null) => {
        if (!dateStr) return "";
        const d = typeof dateStr === "string" ? new Date(dateStr) : dateStr;
        if (isNaN(d.getTime())) return "";
        return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
      };

      const inicioReal = os.inicioManutencao || os.fimDiagnostico || null;
      const fimReal = os.fimManutencao || os.dataFinalizacao || null;

      let tempoTotalStr = "";
      if (inicioReal && fimReal) {
        const inicioDate = new Date(inicioReal);
        const fimDate = new Date(fimReal);
        if (!isNaN(inicioDate.getTime()) && !isNaN(fimDate.getTime())) {
          const diffMin = Math.floor((fimDate.getTime() - inicioDate.getTime()) / 60000);
          const h = Math.floor(diffMin / 60);
          const m = diffMin % 60;
          tempoTotalStr = h > 0 ? `${h}h ${m}min` : `${m}min`;
        }
      }

      if (!os.itens || os.itens.length === 0) {
        rows.push([os.numero, placaConjunto, os.placa,
          formatDate(inicioReal), formatTime(inicioReal),
          formatDate(fimReal), formatTime(fimReal), 
          tempoTotalStr, "", "", ""]);
      } else {
        os.itens.forEach(item => {
          const grupo = CATEGORIAS.find(c => c.id === item.categoria)?.label 
            || item.categoria || "";
          const acao = item.acao 
            ? item.acao.charAt(0).toUpperCase() + item.acao.slice(1) : "";
          const parteObjeto = item.item || item.descricao || "";
          const placaItem = getItemPlacaEspecifica(item.descricao, os);
          rows.push([os.numero, placaConjunto, placaItem,
            formatDate(inicioReal), formatTime(inicioReal),
            formatDate(fimReal), formatTime(fimReal),
            tempoTotalStr, grupo, acao, parteObjeto]);
        });
      }
    });

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [
      { wch: 10 }, { wch: 30 }, { wch: 16 }, { wch: 22 }, { wch: 22 }, 
      { wch: 20 }, { wch: 20 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 24 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "CORRETIVA");
    XLSX.writeFile(wb, `CORRETIVAS_ATRUCK_${new Date().toISOString().slice(0,10).replace(/-/g,"")}.xlsx`);
    setShowExportModal(false);
  };
  const [manutNovoItemItemCustom, setManutNovoItemItemCustom] = useState("");
  const [manutNovoItemAcao, setManutNovoItemAcao] = useState("");
  const [manutNovoItemTempo, setManutNovoItemTempo] = useState<number | null>(null);
  const [manutEditingItemId, setManutEditingItemId] = useState<number | null>(null);
  const [manutEditingItemDesc, setManutEditingItemDesc] = useState("");
  const [showManutAddItemForm, setShowManutAddItemForm] = useState(false);
  const [manutNovoItemOutros, setManutNovoItemOutros] = useState(false);
  const [manutObsItemId, setManutObsItemId] = useState<number | null>(null);
  const [manutObsText, setManutObsText] = useState("");
  const [manutPecaItemId, setManutPecaItemId] = useState<number | null>(null);
  const [manutPecaText, setManutPecaText] = useState("");
  const [manutAprovacaoItemId, setManutAprovacaoItemId] = useState<number | null>(null);
  const [manutAprovacaoText, setManutAprovacaoText] = useState("");
  const [manutListaAba, setManutListaAba] = useState<"em_manutencao" | "aguardando_peca" | "aguardando_aprovacao">("em_manutencao");

  const [manutMapInfoOpen, setManutMapInfoOpen] = useState(false);
  const [manutMapInfoWheelId, setManutMapInfoWheelId] = useState("");
  const [manutMapCompleteOpen, setManutMapCompleteOpen] = useState(false);
  const [manutMapCompleteWheelId, setManutMapCompleteWheelId] = useState("");
  const [manutMapCompleteObs, setManutMapCompleteObs] = useState("");
  const [manutMapActionOpen, setManutMapActionOpen] = useState(false);
  const [manutMapActionId, setManutMapActionId] = useState("");
  const [manutMapActionType, setManutMapActionType] = useState<"troca" | "ferramenta">("troca");
  const [manutMapActionDesc, setManutMapActionDesc] = useState("");
  const [manutMapActionTempo, setManutMapActionTempo] = useState("");
  const [manutMapActionLocal, setManutMapActionLocal] = useState("");
  const [manutMapActionLocalOutros, setManutMapActionLocalOutros] = useState("");
  const [manutMapActionAcao, setManutMapActionAcao] = useState("");
  const [manutMapActionObs, setManutMapActionObs] = useState("");
  const [manutMapActionErro, setManutMapActionErro] = useState("");
  const [manutMapActionExistingItemId, setManutMapActionExistingItemId] = useState<number | null>(null);
  const [manutReclassOkOpen, setManutReclassOkOpen] = useState(false);
  const [manutReclassOkItemId, setManutReclassOkItemId] = useState<number | null>(null);
  const [manutReclassOkItemName, setManutReclassOkItemName] = useState("");
  const [manutReclassManutOpen, setManutReclassManutOpen] = useState(false);
  const [manutReclassManutItemId, setManutReclassManutItemId] = useState<number | null>(null);
  const [manutReclassManutItemName, setManutReclassManutItemName] = useState("");
  const [manutReclassManutAcao, setManutReclassManutAcao] = useState("");
  const [manutReclassManutTempo, setManutReclassManutTempo] = useState("");
  const [manutReclassManutObs, setManutReclassManutObs] = useState("");
  const [selectedOSAprovacao, setSelectedOSAprovacao] = useState<OS | null>(null);

  // Modal de confirmação de diagnóstico
  const [diagConfirmOS, setDiagConfirmOS] = useState<OS | null>(null);
  const [showDiagConfirmModal, setShowDiagConfirmModal] = useState(false);
  const [diagPendingOS, setDiagPendingOS] = useState<OS | null>(null);
  const [manutPendingOS, setManutPendingOS] = useState<OS | null>(null);
  const [qualPendingOS, setQualPendingOS] = useState<OS | null>(null);

  // Troca de pneu no diagnóstico
  const [diagWheelActions, setDiagWheelActions] = useState<Record<string, WheelActionData>>({});
  const [diagWheelModalOpen, setDiagWheelModalOpen] = useState(false);
  const [diagWheelModalId, setDiagWheelModalId] = useState("");
  const [diagWheelModalType, setDiagWheelModalType] = useState<"troca" | "ferramenta">("troca");
  const [diagWheelModalDesc, setDiagWheelModalDesc] = useState("");
  const [diagWheelModalTempo, setDiagWheelModalTempo] = useState("");
  const [diagWheelModalLocal, setDiagWheelModalLocal] = useState("");
  const [diagWheelModalLocalOutros, setDiagWheelModalLocalOutros] = useState("");
  const [diagWheelModalAcao, setDiagWheelModalAcao] = useState("");
  const [diagWheelModalErro, setDiagWheelModalErro] = useState("");
  const [diagWheelModalObs, setDiagWheelModalObs] = useState("");
  const [diagWheelModalFotoUrl, setDiagWheelModalFotoUrl] = useState("");
  const [diagWheelModalFotoLoading, setDiagWheelModalFotoLoading] = useState(false);
  const [liberarErro, setLiberarErro] = useState("");

  // Admin - Gerenciar OS (Temporário)
  const [showLimparOSModal, setShowLimparOSModal] = useState(false);
  const [limparOSPin, setLimparOSPin] = useState("");
  const [limparOSLoading, setLimparOSLoading] = useState(false);
  const [limparOSErro, setLimparOSErro] = useState("");
  const [limparOSAutenticado, setLimparOSAutenticado] = useState(false);
  const [osSelecionadasParaDeletar, setOsSelecionadasParaDeletar] = useState<number[]>([]);

  const [osOutrosOpen, setOsOutrosOpen] = useState(false);
  const [osOutrosNome, setOsOutrosNome] = useState("");
  const [osOutrosDesc, setOsOutrosDesc] = useState("");

  const resetForm = () => {
    setNome("");
    setSobrenome("");
    setEmpresa("");
    setOutraEmpresa("");
    setTransportadora("");
    setOutraTransportadora("");
    setConjunto("");
    setPlaca("");
    setPlaca2("");
    setPlaca3("");
    setTipoConjunto("");
    setRodasSelecionadas({});
    setCategoriaAtual("");
    setDescricaoItem("");
    setItens([]);
    setItemCounter(1);
    setNovaOS(null);
    setOsOutrosOpen(false);
    setOsOutrosNome("");
    setOsOutrosDesc("");
  };

  const handleAddItem = () => {
    if (descricaoItem.trim()) {
      setItens([...itens, { id: itemCounter, categoria: categoriaAtual, descricao: descricaoItem, fotoUrl: addItemFotoUrl || undefined }]);
      setItemCounter(itemCounter + 1);
      setDescricaoItem("");
      setAddItemFotoUrl("");
    }
  };

  const handleRemoveItem = (id: number) => {
    setItens(itens.filter(i => i.id !== id));
  };

  const gerarCodigoAcesso = () => {
    return Math.floor(1000 + Math.random() * 9000).toString();
  };

  const handleCriarOS = async () => {
    if (isProcessing) return;
    setIsProcessing(true);

    const codigoAcesso = gerarCodigoAcesso();

    try {
      const hasBorracharia = itens.some(i => i.categoria === "borracharia");
      const hasMecanica = itens.some(i => i.categoria === "mecanica");
      const hasCatracas = itens.some(i => i.categoria === "catracas");
      const hasQuintaRoda = itens.some(i => i.categoria === "quinta_roda");
      const deveSalvarRodas = (hasBorracharia || hasMecanica || hasCatracas || hasQuintaRoda) && Object.keys(rodasSelecionadas).length > 0;
      const novaOSData = await createOS({
        placa: placa.toUpperCase(),
        conjunto,
        empresa: empresa === "OUTRAS" ? outraEmpresa : empresa,
        transportadora: transportadora === "OUTRAS" ? outraTransportadora : transportadora,
        responsavel: `${nome} ${sobrenome}`,
        codigoAcesso,
        itens: itens.map(i => ({ categoria: i.categoria, descricao: i.descricao, fotoUrl: i.fotoUrl })),
        dataCriacao: new Date().toISOString(),
        tipoConjunto: tipoConjunto || undefined,
        placa2: placa2 ? placa2.toUpperCase() : undefined,
        placa3: placa3 ? placa3.toUpperCase() : undefined,
        rodas: deveSalvarRodas ? JSON.stringify(rodasSelecionadas) : undefined,
      });
      setNovaOS(novaOSData);
      setStep("sucesso");
    } catch (error) {
      console.error("Erro ao criar OS:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMotoristaLogin = () => {
    const os = osList.find(o => o.placa.toUpperCase() === motoristaPlaca.toUpperCase());
    if (os) {
      setMotoristaOS(os);
      setMotoristaErro("");
      setStep("motorista_painel");
    } else {
      setMotoristaErro("Nenhuma OS encontrada para esta placa");
    }
  };

  const handleValidarSenhaDiag = async () => {
    setDiagLoading(true);
    setDiagSenhaErro("");
    const user = await autenticarPorPIN(diagSenha);
    setDiagLoading(false);

    if (user && user.permDiagnostico) {
      setDiagUser(user);
      setDiagSenhaValida(true);
      // Tempo do diagnóstico agora inicia quando confirma a placa no modal
    } else {
      setDiagSenhaValida(false);
      setDiagSenhaErro(user ? "Sem permissão para Diagnóstico" : "PIN Inválido");
    }
  };

  const entrarDiagDetalhe = async (os: OS) => {
    if (!os.inicioDiagnostico) {
      await updateOS(os.id, { inicioDiagnostico: new Date().toISOString() });
      await refetchOS();
    }
    setSelectedOS(os);
    setDiagWheelActions({});
    if (os.rodas) {
      try {
        const rodasObj = JSON.parse(os.rodas);
        const actionsInit: Record<string, WheelActionData> = {};
        Object.entries(rodasObj).forEach(([id, desc]) => {
          if (typeof desc === "string" && desc.startsWith("[OK]")) {
            const lbl = getMapLabel(id);
            actionsInit[id] = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
          } else if (typeof desc === "string" && desc.startsWith("[TROCA]")) {
            const tempoMatch = desc.match(/Tempo: ([^\|]+)/);
            const obsMatch = desc.match(/Obs: (.+)$/);
            const lbl = getMapLabel(id);
            actionsInit[id] = { tipo: "troca", descricao: lbl === "Roda" ? "Troca de pneu" : "Troca de componente", tempo: (tempoMatch?.[1] || "").trim(), observacao: (obsMatch?.[1] || "").trim() };
          } else if (typeof desc === "string" && desc.startsWith("[FERRAMENTA]")) {
            const tempoMatch = desc.match(/Tempo: ([^\|]+)/);
            const obsMatch = desc.match(/Obs: (.+)$/);
            const descMatch = desc.match(/\[FERRAMENTA\] ([^\|]+)/);
            actionsInit[id] = { tipo: "ferramenta", descricao: (descMatch?.[1] || "").trim(), tempo: (tempoMatch?.[1] || "").trim(), observacao: (obsMatch?.[1] || "").trim() };
          }
        });
        if (Object.keys(actionsInit).length > 0) setDiagWheelActions(actionsInit);
      } catch {}
    }
    setStep("diagnostico_detalhe");
  };

  const handleSetItemTempo = async (osId: number, itemId: number, tempo: number) => {
    try {
      await updateOSItem(osId, itemId, {
        tempoEstimado: tempo > 0 ? tempo : null,
      });

      await refetchOS();

      if (selectedOS && selectedOS.id === osId) {
        const updatedOS = osList.find(os => os.id === osId);
        if (updatedOS) {
          const allHaveTime = updatedOS.itens.every(item => item.tempoEstimado && item.tempoEstimado > 0);
          if (allHaveTime && tempo > 0) {
            setSelectedOS(null);
            setStep("diagnostico_lista");
          } else {
            setSelectedOS(updatedOS);
          }
        }
      }
    } catch (error) {
      console.error("Erro ao definir tempo:", error);
    }
  };

  const handleSetItemCategoria = async (osId: number, itemId: number, categoria: string) => {
    try {
      await updateOSItem(osId, itemId, { categoria });
      await refetchOS();
      if (selectedOS && selectedOS.id === osId) {
        const updatedOS = osList.find(os => os.id === osId);
        if (updatedOS) setSelectedOS(updatedOS);
      }
    } catch (error) {
      console.error("Erro ao definir categoria:", error);
    }
  };

  const handleLiberarManutencao = async (osId: number) => {
    if (isProcessing) return;
    setLiberarErro("");
    setIsProcessing(true);

    try {
      const os = osList.find(o => o.id === osId);
      if (!os) return;

      // Integrar ações do mapa de rodas aos itens da OS antes de liberar
      if (os.rodas) {
        try {
          const rodasObj = JSON.parse(os.rodas);
          for (const [wheelId, desc] of Object.entries(rodasObj)) {
            if (typeof desc !== "string") continue;
            const itemExistente = os.itens.find(i => i.descricao.includes(wheelId));
            // Se ponto está marcado como OK no mapa mas tem item sem acao → marcar como ok
            if (desc.startsWith("[OK]")) {
              if (itemExistente && !itemExistente.acao) {
                await updateOSItem(osId, itemExistente.id, { acao: "ok", executado: true, executadoPorNome: diagUser?.nome || "Diagnóstico" });
              }
              continue;
            }
            if (itemExistente) {
              // Item já existe mas pode estar sem tempoEstimado — corrigir
              if (!itemExistente.tempoEstimado || itemExistente.tempoEstimado <= 0) {
                const tempoMatch = desc.match(/Tempo:\s*(\d+)/);
                const tempoCorreto = tempoMatch ? parseInt(tempoMatch[1]) : 30;
                await updateOSItem(osId, itemExistente.id, { tempoEstimado: tempoCorreto });
              }
              continue;
            }

            let categoria = "";
            let itemLabel = "";
            let acao = "trocar";
            let tempo = 45;
            let descricaoFinal = String(desc);

            if (isWheelId(wheelId)) {
              categoria = "borracharia";
              const pneuLabel = getBorrachariaWheelLabel(wheelId, (os.tipoConjunto || "bitrem") as "bitrem" | "tritrem");
              itemLabel = pneuLabel;
              if (desc.startsWith("[TROCA]")) {
                acao = "trocar";
                const tempoMatch = desc.match(/Tempo: ([^\|]+)/);
                if (tempoMatch) tempo = parseInt(tempoMatch[1]) || 45;
                descricaoFinal = `Troca de pneu - ${pneuLabel} ${wheelId}`;
              } else if (desc.startsWith("[FERRAMENTA]")) {
                acao = "ajustar";
                const descMatch = desc.match(/\[FERRAMENTA\] ([^\|]+)/);
                const tempoMatch = desc.match(/Tempo: ([^\|]+)/);
                if (descMatch) descricaoFinal = `${descMatch[1].trim()} - ${pneuLabel} ${wheelId}`;
                if (tempoMatch) tempo = parseInt(tempoMatch[1]) || 30;
              }
            } else if (isEletricaId(wheelId)) {
              categoria = "eletrica";
              itemLabel = getPointHumanLabel(wheelId, os.tipoConjunto);
              tempo = 30;
              if (desc.startsWith("[TROCA]")) {
                acao = "trocar";
                const tempoMatch = desc.match(/Tempo: ([^\|]+)/);
                if (tempoMatch) tempo = parseInt(tempoMatch[1]) || 30;
                descricaoFinal = `Troca de componente - ${itemLabel} ${wheelId}`;
              } else if (desc.startsWith("[FERRAMENTA]")) {
                acao = "ajustar";
                const descMatch = desc.match(/\[FERRAMENTA\] ([^\|]+)/);
                const tempoMatch = desc.match(/Tempo: ([^\|]+)/);
                if (descMatch) descricaoFinal = `${descMatch[1].trim()} - ${itemLabel} ${wheelId}`;
                if (tempoMatch) tempo = parseInt(tempoMatch[1]) || 30;
              }
            } else if (isEstruturalId(wheelId)) {
              categoria = "estrutural";
              itemLabel = getPointHumanLabel(wheelId, os.tipoConjunto);
              tempo = 30;
              if (desc.startsWith("[TROCA]")) {
                acao = "trocar";
                const tempoMatch = desc.match(/Tempo: ([^\|]+)/);
                if (tempoMatch) tempo = parseInt(tempoMatch[1]) || 30;
                descricaoFinal = `Troca de componente - ${itemLabel} ${wheelId}`;
              } else if (desc.startsWith("[FERRAMENTA]")) {
                acao = "ajustar";
                const descMatch = desc.match(/\[FERRAMENTA\] ([^\|]+)/);
                const tempoMatch = desc.match(/Tempo: ([^\|]+)/);
                if (descMatch) descricaoFinal = `${descMatch[1].trim()} - ${itemLabel} ${wheelId}`;
                if (tempoMatch) tempo = parseInt(tempoMatch[1]) || 30;
              }
            } else if (isPneumaticaId(wheelId)) {
              categoria = "pneumatica";
              itemLabel = getPointHumanLabel(wheelId, os.tipoConjunto);
              tempo = 30;
              if (desc.startsWith("[TROCA]")) {
                acao = "trocar";
                const tempoMatch = desc.match(/Tempo: ([^\|]+)/);
                if (tempoMatch) tempo = parseInt(tempoMatch[1]) || 30;
                descricaoFinal = `Troca de componente - ${itemLabel} ${wheelId}`;
              } else if (desc.startsWith("[FERRAMENTA]")) {
                acao = "ajustar";
                const descMatch = desc.match(/\[FERRAMENTA\] ([^\|]+)/);
                const tempoMatch = desc.match(/Tempo: ([^\|]+)/);
                if (descMatch) descricaoFinal = `${descMatch[1].trim()} - ${itemLabel} ${wheelId}`;
                if (tempoMatch) tempo = parseInt(tempoMatch[1]) || 30;
              }
            } else {
              continue;
            }

            await createOSItem(osId, {
              categoria,
              item: itemLabel,
              descricao: descricaoFinal,
              acao,
              tempoEstimado: tempo,
            });
          }
        } catch (e) {
          console.error("Erro ao processar rodas:", e);
        }
      }

      // Recarregar a OS para garantir que pegamos os itens novos (incluindo os das rodas)
      const { data: refreshedList } = await refetchOS();
      const currentOS = refreshedList?.find((o: OS) => o.id === osId) || os;

      // Bloquear se não há itens ou se há itens sem diagnóstico completo
      if (currentOS.itens.length === 0) {
        setLiberarErro("A OS não possui itens diagnosticados. Adicione pelo menos um item antes de liberar.");
        setIsProcessing(false);
        return;
      }
      const itensSemTempo = currentOS.itens.filter((i: OSItem) => i.acao !== "ok" && (!i.tempoEstimado || i.tempoEstimado <= 0));
      if (itensSemTempo.length > 0) {
        const nomes = itensSemTempo.map((i: OSItem) => i.item || "item").slice(0, 3).join(", ");
        const extra = itensSemTempo.length > 3 ? ` +${itensSemTempo.length - 3} outros` : "";
        setLiberarErro(`${itensSemTempo.length} item(ns) sem tempo estimado: ${nomes}${extra}. Corrija antes de liberar para manutenção.`);
        setIsProcessing(false);
        return;
      }

      const itensNaoOk = currentOS.itens.filter((i: OSItem) => i.acao !== "ok");
      const todosOk = itensNaoOk.length === 0;

      const agora = Date.now();
      for (const item of currentOS.itens) {
        if (item.acao === "ok") {
          await updateOSItem(osId, item.id, { executado: true, executadoPorNome: diagUser?.nome || "Diagnóstico" });
        } else {
          await updateOSItem(osId, item.id, { inicioTimer: agora, totalPausa: 0 });
        }
      }

      if (todosOk) {
        await updateOS(osId, {
          status: "qualidade",
          responsavelDiagnosticoId: diagUser?.id,
          responsavelDiagnosticoNome: diagUser?.nome,
          fimDiagnostico: new Date().toISOString(),
          inicioManutencao: new Date().toISOString(),
          fimManutencao: new Date().toISOString()
        });
      } else {
        await updateOS(osId, {
          status: "manutencao",
          responsavelDiagnosticoId: diagUser?.id,
          responsavelDiagnosticoNome: diagUser?.nome,
          fimDiagnostico: new Date().toISOString(),
          inicioManutencao: new Date().toISOString()
        });
      }

      await refetchOS();
      setSelectedOS(null);
      setStep("diagnostico_lista");
    } catch (error) {
      console.error("Erro ao liberar para manutenção:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  // Diagnóstico - Adicionar item
  const handleDiagAddItem = async (osId: number) => {
    if (!diagNovoItemCat) return;
    if (!diagNovoItemDesc.trim()) return;
    if (!diagNovoItemItem) return;
    if (!diagNovoItemAcao) return;
    if (!diagNovoItemTempo || diagNovoItemTempo <= 0) return;
    if (diagNovoItemItem === "Outros" && !diagNovoItemCustomDesc.trim()) return;
    if (processingRef.current) return;
    processingRef.current = true;
    setIsProcessing(true);

    try {
      await createOSItem(osId, {
        categoria: diagNovoItemCat,
        descricao: diagNovoItemDesc.trim(),
        item: diagNovoItemItem,
        descricaoCustom: diagNovoItemItem === "Outros" ? diagNovoItemCustomDesc.trim() : null,
        acao: diagNovoItemAcao,
        tempoEstimado: diagNovoItemTempo,
      });

      await refetchOS();
      const updatedOS = osList.find(os => os.id === osId);
      if (updatedOS && selectedOS?.id === osId) {
        setSelectedOS(updatedOS);
      }

      setDiagNovoItemCat("");
      setDiagNovoItemDesc("");
      setDiagNovoItemItem("");
      setDiagNovoItemCustomDesc("");
      setDiagNovoItemAcao("");
      setDiagNovoItemTempo(0);
      setDiagNovoItemObs("");
      setDiagNovoItemOutros(false);
      setShowAddItemForm(false);
    } catch (error) {
      console.error("Erro ao adicionar item:", error);
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  };

  const handleDiagAddMapSave = async (osId: number) => {
    if (!diagAddMapModalId || !diagAddMapModalDesc.trim() || !diagNovoItemCat) return;
    if (processingRef.current) return;
    processingRef.current = true;
    setIsProcessing(true);
    try {
      await createOSItem(osId, {
        categoria: diagNovoItemCat,
        descricao: `[${diagAddMapModalId}] ${diagAddMapModalDesc.trim()}`
      });
      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS?.rodas || "{}"); } catch { return {}; } })();
      rodasParsed[diagAddMapModalId] = diagAddMapModalDesc.trim();
      await updateOS(osId, { rodas: JSON.stringify(rodasParsed) });
      setDiagAddMapRodas(prev => ({ ...prev, [diagAddMapModalId]: diagAddMapModalDesc.trim() }));
      await refetchOS();
      const updatedOS = osList.find(os => os.id === osId);
      if (updatedOS && selectedOS?.id === osId) {
        setSelectedOS(updatedOS);
      }
      setDiagAddMapModalOpen(false);
      setDiagAddMapModalId("");
      setDiagAddMapModalDesc("");
    } catch (error) {
      console.error("Erro ao adicionar item pelo mapa:", error);
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  };

  const handleDiagAddMapClear = async (osId: number, pointId: string) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const itemToRemove = selectedOS?.itens.find(i => i.categoria === diagNovoItemCat && (i.descricao || "").startsWith(`[${pointId}]`));
      if (itemToRemove) {
        await deleteOSItem(osId, itemToRemove.id);
      }
      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS?.rodas || "{}"); } catch { return {}; } })();
      delete rodasParsed[pointId];
      await updateOS(osId, { rodas: JSON.stringify(rodasParsed) });
      setDiagAddMapRodas(prev => { const u = { ...prev }; delete u[pointId]; return u; });
      await refetchOS();
      const updatedOS = osList.find(os => os.id === osId);
      if (updatedOS && selectedOS?.id === osId) {
        setSelectedOS(updatedOS);
      }
    } catch (error) {
      console.error("Erro ao remover ponto:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  // Diagnóstico - Excluir item
  const handleDiagDeleteItem = async (osId: number, itemId: number) => {
    try {
      await deleteOSItem(osId, itemId);
      await refetchOS();
      const updatedOS = osList.find(os => os.id === osId);
      if (updatedOS && selectedOS?.id === osId) {
        setSelectedOS(updatedOS);
      }
    } catch (error) {
      console.error("Erro ao excluir item:", error);
    }
  };

  const handleValidarSenhaManut = async () => {
    setManutLoading(true);
    setManutSenhaErro("");
    const user = await autenticarPorPIN(manutSenha);
    setManutLoading(false);

    if (user && user.permManutencao) {
      setManutUser(user);
      setManutSenhaValida(true);
    } else {
      setManutSenhaValida(false);
      setManutSenhaErro(user ? "Sem permissão para Manutenção" : "PIN Inválido");
    }
  };

  // Qualidade - Validar senha
  const handleValidarSenhaQual = async () => {
    setQualLoading(true);
    setQualSenhaErro("");
    const user = await autenticarPorPIN(qualSenha);
    setQualLoading(false);

    if (user && user.permQualidade) {
      setQualUser(user);
      setQualSenhaValida(true);
    } else {
      setQualSenhaValida(false);
      setQualSenhaErro(user ? "Sem permissão para Qualidade" : "PIN Inválido");
    }
  };

  // Qualidade - Entrar na lista (ou direto na OS pendente após PIN)
  const handleEntrarQualidade = async () => {
    if (!qualSenhaValida || !qualUser) return;
    if (qualPendingOS) {
      const os = qualPendingOS;
      setQualPendingOS(null);
      await handleSelecionarOSQual(os);
    } else {
      setStep("qualidade_lista");
    }
  };

  // Editar OS - Validar PIN (apenas Daniel/1911)
  // Laudo - Validar senha
  const handleValidarSenhaLaudo = () => {
    if (laudoSenha === "1234") {
      setStep("laudo_lista");
    } else {
      setLaudoSenhaErro("Senha incorreta");
    }
  };

  const handleValidarSenhaEditarOS = async () => {
    setEditarOSLoading(true);
    setEditarOSSenhaErro("");
    const user = await autenticarPorPIN(editarOSSenha);
    setEditarOSLoading(false);
    if (user && editarOSSenha === "1911") {
      setEditarOSSenhaValida(true);
    } else {
      setEditarOSSenhaValida(false);
      setEditarOSSenhaErro("PIN inválido ou sem permissão de administrador");
    }
  };

  // Editar OS - Salvar assinatura
  const handleSalvarAssinaturaOS = async (osId: number, campo: string, novoNome: string, novoId: number | null) => {
    try {
      const payload: Record<string, string | number | null> = {};
      if (campo === "abertura") {
        payload.responsavel = novoNome;
      } else if (campo === "diagnostico") {
        payload.responsavelDiagnosticoNome = novoNome;
        payload.responsavelDiagnosticoId = novoId;
      } else if (campo === "manutencao") {
        payload.responsavelManutencaoNome = novoNome;
        payload.responsavelManutencaoId = novoId;
      } else if (campo === "qualidade") {
        payload.responsavelQualidadeNome = novoNome;
        payload.responsavelQualidadeId = novoId;
      }
      await updateOS(osId, payload as Parameters<typeof updateOS>[1]);
      await refetchOS();
      const updated = osList.find(o => o.id === osId);
      if (updated) setSelectedOSEditar(updated);
      setEditarCampo(null);
      setEditarNovoValorId(null);
      setEditarNovoValorNome("");
    } catch (err) {
      console.error("Erro ao salvar assinatura:", err);
    }
  };

  // Qualidade - Selecionar OS
  const handleSelecionarOSQual = async (os: OS) => {
    setSelectedOSQual(os);

    // Carregar histórico da OS para verificar itens já aprovados
    let historicoCarregado: OSItemHistorico[] = [];
    try {
      historicoCarregado = await fetchOSHistorico(os.id);
      setOsHistorico(historicoCarregado);
    } catch (error) {
      console.error("Erro ao carregar histórico:", error);
    }

    // Inicializar checklist - verificar no histórico quais itens já foram marcados como conforme
    const initialChecklist: Record<number, "conforme" | "nao_conforme" | null> = {};
    os.itens.forEach(item => {
      // Verificar se este item já foi marcado como conforme no histórico
      // e NÃO foi rejeitado (retrabalho) depois disso
      const historicoItem = historicoCarregado.filter(h => h.osItemId === item.id && h.tipo === "qualidade");
      if (historicoItem.length > 0) {
        // Pegar o último resultado de qualidade
        const ultimoRegistro = historicoItem.sort((a, b) => 
          new Date(b.dataRegistro).getTime() - new Date(a.dataRegistro).getTime()
        )[0];
        // Se o último resultado foi conforme e o item já está executado, manter como conforme
        if (ultimoRegistro.resultado === "conforme" && item.executado) {
          initialChecklist[item.id] = "conforme";
          console.log(`[QUALIDADE] Item ${item.id} já aprovado anteriormente, bloqueando...`);
        } else {
          initialChecklist[item.id] = null;
        }
      } else {
        initialChecklist[item.id] = null;
      }
    });
    setQualChecklist(initialChecklist);
    // Inicializar observação geral com valor existente
    setQualObsGeral(os.observacaoGeralQualidade || "");
    setStep("qualidade_detalhe");
  };

  // Qualidade - Marcar item como conforme/não conforme
  const handleQualCheckItem = (itemId: number, status: "conforme" | "nao_conforme") => {
    setQualChecklist(prev => ({ ...prev, [itemId]: status }));
  };

  // Qualidade - Salvar observação por item
  const handleQualSaveItemObs = async (osId: number, itemId: number, obs: string) => {
    try {
      await updateOSItem(osId, itemId, { observacaoQualidade: obs.trim() });
      await refetchOS();
    } catch (error) {
      console.error("Erro ao salvar observação:", error);
    }
  };

  // Qualidade - Salvar foto por item (usa campo específico para fotos da qualidade)
  const handleQualSaveItemFoto = async (osId: number, itemId: number, fotoUrl: string) => {
    try {
      await updateOSItem(osId, itemId, { fotoQualidade: fotoUrl });
      await refetchOS();
    } catch (error) {
      console.error("Erro ao salvar foto:", error);
    }
  };

  // Qualidade - Finalizar verificação (conforme - finaliza OS)
  const handleQualFinalizar = async () => {
    if (!selectedOSQual) return;
    if (isProcessing) return;
    // Guard: mesma lógica de todosVerificados usada no render
    const isRetrabalhoQual = (selectedOSQual.tempoRetrabalho || 0) > 0;
    const itensParaInspecionar = isRetrabalhoQual
      ? selectedOSQual.itens.filter(i => !!i.observacaoQualidade)
      : deduplicateItemsByPoint(selectedOSQual.itens);
    const todosChecados = itensParaInspecionar.length > 0 && itensParaInspecionar.every(i => qualChecklist[i.id] !== null && qualChecklist[i.id] !== undefined);
    if (!todosChecados) return;
    setIsProcessing(true);

    try {
      // Registrar no histórico apenas os itens que tiveram mudança de status na qualidade
      for (const item of selectedOSQual.itens) {
        const resultadoNovo = qualChecklist[item.id];

        if (resultadoNovo) {
          const obsVerificacao = qualChecklistObs[item.id] || null;

          await createOSItemHistorico(selectedOSQual.id, item.id, {
            osItemId: item.id,
            osId: selectedOSQual.id,
            tipo: "qualidade",
            executadoPorId: qualUser?.id,
            executadoPorNome: qualUser?.nome,
            resultado: resultadoNovo,
            observacao: obsVerificacao,
          });

          // Se não conforme, reabrir item para retrabalho com novo cronômetro
          if (resultadoNovo === "nao_conforme") {
            const obsAtual = item.observacao || "";
            const novaObs = `${obsAtual}${obsAtual ? " | " : ""}Motivo Reprovação: ${obsVerificacao || 'Sem observação'}`.trim();

            // Registrar histórico de retrabalho
            await createOSItemHistorico(selectedOSQual.id, item.id, {
              osItemId: item.id,
              osId: selectedOSQual.id,
              tipo: "retrabalho",
              executadoPorId: qualUser?.id,
              executadoPorNome: qualUser?.nome,
              resultado: "nao_conforme",
              observacao: obsVerificacao || "Item rejeitado na verificação final",
            });

            await updateOSItem(selectedOSQual.id, item.id, {
              executado: false, // Reabrir para manutenção
              observacao: novaObs,
              observacaoQualidade: obsVerificacao,
              // Não iniciar timer — o técnico deve iniciar ao começar a trabalhar
              inicioTimer: null,
              totalPausa: 0,
              // Limpar dados do técnico anterior para novo técnico se identificar
              executadoPorId: null,
              executadoPorNome: null,
              executadoPorIp: null,
            });
          }
        }
      }

      // Se houver algum item "nao_conforme", a OS volta para manutenção
      const temNaoConforme = Object.values(qualChecklist).some(v => v === "nao_conforme");

      // Buscar a OS mais recente do servidor para ter o valor atualizado de tempoRetrabalho
      const osAtual = osList.find(o => o.id === selectedOSQual.id) || selectedOSQual;

      // Calcular tempo de retrabalho (soma dos tempoEstimado dos itens rejeitados)
      let tempoRetrabalhoNovo = 0;
      if (temNaoConforme) {
        for (const item of selectedOSQual.itens) {
          if (qualChecklist[item.id] === "nao_conforme") {
            console.log(`[QUALIDADE] Item ${item.id} não conforme - tempoEstimado: ${item.tempoEstimado}`);
            tempoRetrabalhoNovo += item.tempoEstimado || 0;
          }
        }
      }

      // Usar o tempoRetrabalho atual da OS mais recente
      const tempoRetrabalhoAtual = osAtual.tempoRetrabalho || 0;
      const novoTempoRetrabalho = temNaoConforme ? tempoRetrabalhoAtual + tempoRetrabalhoNovo : undefined;

      console.log("[QUALIDADE] Tempo retrabalho CALCULADO:", { 
        temNaoConforme, 
        tempoRetrabalhoAtual, 
        tempoRetrabalhoNovo, 
        novoTempoRetrabalho,
        osAtualId: osAtual.id,
        osAtualTempoRetrabalho: osAtual.tempoRetrabalho
      });

      const osAtualizada = await updateOS(selectedOSQual.id, {
        status: temNaoConforme ? "manutencao" : "finalizado",
        responsavelQualidadeId: qualUser?.id,
        responsavelQualidadeNome: qualUser?.nome,
        observacaoGeralQualidade: qualObsGeral.trim() || undefined,
        dataFinalizacao: temNaoConforme ? null : new Date(),
        tempoRetrabalho: novoTempoRetrabalho
      });

      await refetchOS();
      if (!temNaoConforme) {
        setQualFinalizouOS(osAtualizada);
      } else {
        alert("OS retornada para Manutenção devido a itens não conformes.");
      }

      setSelectedOSQual(null);
      setQualChecklist({});
      setQualObsGeral("");
      setQualChecklistObs({});
    } catch (error) {
      console.error("Erro ao finalizar OS:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  // Laudo Técnico - Salvar
  const handleSalvarLaudo = async (osId: number, laudo: string) => {
    try {
      await updateOS(osId, { laudoTecnico: laudo.trim() });
      await refetchOS();
      setSelectedOSLaudo(null);
      setLaudoText("");
      setStep("laudo_lista");
    } catch (error) {
      console.error("Erro ao salvar laudo:", error);
    }
  };

  // Empresa - Salvar causa da manutenção
  const handleSalvarCausa = async (osId: number, causa: string) => {
    try {
      await updateOS(osId, { causaManutencao: causa.trim() });
      await refetchOS();
      setSelectedOSEmpresa(null);
      setCausaText("");
      setStep("empresa_detalhe");
    } catch (error) {
      console.error("Erro ao salvar causa:", error);
    }
  };

  // Admin - Autenticar para gerenciar OS
  const handleAutenticarAdmin = async () => {
    if (!limparOSPin || limparOSPin.length !== 4) {
      setLimparOSErro("Digite o PIN de 4 dígitos");
      return;
    }

    setLimparOSLoading(true);
    setLimparOSErro("");

    try {
      const res = await fetch("/api/admin/verificar-acesso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: limparOSPin }),
      });

      if (!res.ok) {
        const data = await res.json();
        setLimparOSErro(data.error || "Acesso negado");
        return;
      }

      setLimparOSAutenticado(true);
      setOsSelecionadasParaDeletar([]);
    } catch (error) {
      console.error("Erro ao autenticar:", error);
      setLimparOSErro("Erro ao processar solicitação");
    } finally {
      setLimparOSLoading(false);
    }
  };

  // Admin - Deletar OS selecionadas
  const handleDeletarOSSelecionadas = async () => {
    if (osSelecionadasParaDeletar.length === 0) {
      setLimparOSErro("Selecione pelo menos uma OS para deletar");
      return;
    }

    setLimparOSLoading(true);
    setLimparOSErro("");

    try {
      const res = await fetch("/api/admin/deletar-os", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: limparOSPin, osIds: osSelecionadasParaDeletar }),
      });

      if (!res.ok) {
        const data = await res.json();
        setLimparOSErro(data.error || "Erro ao deletar");
        return;
      }

      await refetchOS();
      setOsSelecionadasParaDeletar([]);

      if (osSelecionadasParaDeletar.length === osList.length) {
        setShowLimparOSModal(false);
        setLimparOSPin("");
        setLimparOSAutenticado(false);
      }

      alert(`${osSelecionadasParaDeletar.length} OS removida(s) com sucesso!`);
    } catch (error) {
      console.error("Erro ao deletar OS:", error);
      setLimparOSErro("Erro ao processar solicitação");
    } finally {
      setLimparOSLoading(false);
    }
  };

  // Toggle seleção de OS
  const toggleOSParaDeletar = (osId: number) => {
    setOsSelecionadasParaDeletar(prev => 
      prev.includes(osId) 
        ? prev.filter(id => id !== osId)
        : [...prev, osId]
    );
  };

  // Selecionar/Deselecionar todas
  const toggleTodasOS = () => {
    if (osSelecionadasParaDeletar.length === osList.length) {
      setOsSelecionadasParaDeletar([]);
    } else {
      setOsSelecionadasParaDeletar(osList.map(os => os.id));
    }
  };

  // Qualidade - Retornar para manutenção (não conforme)
  const handleQualRetornarManutencao = async () => {
    if (!selectedOSQual) return;
    if (isProcessing) return;
    setIsProcessing(true);

    try {
      const itensNaoConformes = Object.entries(qualChecklist)
        .filter(([_, status]) => status === "nao_conforme")
        .map(([id]) => parseInt(id));

      const itensConformes = Object.entries(qualChecklist)
        .filter(([_, status]) => status === "conforme")
        .map(([id]) => parseInt(id));

      // Registrar no histórico os itens não conformes e resetar para refazer
      for (const itemId of itensNaoConformes) {
        const item = selectedOSQual.itens.find(i => i.id === itemId);
        if (item) {
          // Registrar resultado da qualidade no histórico
          await createOSItemHistorico(selectedOSQual.id, itemId, {
            osItemId: itemId,
            osId: selectedOSQual.id,
            tipo: "qualidade",
            executadoPorId: qualUser?.id,
            executadoPorNome: qualUser?.nome,
            resultado: "nao_conforme",
            observacao: item.observacaoQualidade || null,
          });

          // Resetar item para retrabalho - não iniciar timer automaticamente
          await updateOSItem(selectedOSQual.id, itemId, { 
            executado: false,
            inicioTimer: null, // Técnico inicia ao começar a trabalhar
            totalPausa: 0,
            timerPausado: false,
            executadoPorId: null,
            executadoPorNome: null,
            executadoPorIp: null,
          });
        }
      }

      // Registrar no histórico os itens conformes
      for (const itemId of itensConformes) {
        const item = selectedOSQual.itens.find(i => i.id === itemId);
        if (item) {
          await createOSItemHistorico(selectedOSQual.id, itemId, {
            osItemId: itemId,
            osId: selectedOSQual.id,
            tipo: "qualidade",
            executadoPorId: qualUser?.id,
            executadoPorNome: qualUser?.nome,
            resultado: "conforme",
            observacao: item.observacaoQualidade || null,
          });
        }
      }

      await updateOS(selectedOSQual.id, { status: "manutencao" });
      await refetchOS();

      setSelectedOSQual(null);
      setQualChecklist({});
      setStep("qualidade_lista");
    } catch (error) {
      console.error("Erro ao retornar para manutenção:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUpdateItemObs = async (osId: number, itemId: number, obs: string) => {
    try {
      const updatedItem = await updateOSItem(osId, itemId, { observacao: obs });

      if (selectedOSManut && selectedOSManut.id === osId) {
        setSelectedOSManut(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            itens: prev.itens.map(i => i.id === itemId ? updatedItem : i)
          };
        });
      }

      await refetchOS();
    } catch (error) {
      console.error("Erro ao atualizar observação:", error);
    }
  };

  const [showConfirmFinalizarPeca, setShowConfirmFinalizarPeca] = useState<{ osId: number; itemId: number } | null>(null);

  const handleUpdateItemPeca = async (osId: number, itemId: number, aguardando: boolean, descricao: string = "") => {
    try {
      const updateData: Record<string, any> = { 
        aguardandoPeca: aguardando, 
        pecaSolicitada: descricao 
      };
      const currentItem = selectedOSManut?.itens.find(i => i.id === itemId);
      if (aguardando) {
        updateData.inicioAguardandoPeca = Date.now();
        if (currentItem && currentItem.inicioTimer) {
          const pausaTotal = currentItem.totalPausa || 0;
          const tempoExecutado = Math.floor((Date.now() - currentItem.inicioTimer - pausaTotal) / 60000);
          updateData.tempoExecutadoAntesAguardarPeca = Math.max(0, tempoExecutado);
        }
      } else {
        // Quando a peça chega, registra o tempo total de espera e ajusta a pausa do timer
        if (currentItem?.inicioAguardandoPeca) {
          const tempoEsperaMs = Date.now() - currentItem.inicioAguardandoPeca;
          const tempoEsperaMin = Math.floor(tempoEsperaMs / 60000);
          const tempoAnterior = currentItem.tempoTotalAguardandoPeca || 0;
          updateData.tempoTotalAguardandoPeca = tempoAnterior + tempoEsperaMin;
          // Adiciona o tempo de espera ao totalPausa para o cronômetro
          const pausaAnterior = currentItem.totalPausa || 0;
          updateData.totalPausa = pausaAnterior + Math.floor(tempoEsperaMs / 1000);
        }
        updateData.inicioAguardandoPeca = null;
        updateData.tempoExecutadoAntesAguardarPeca = null;
      }
      const updatedItem = await updateOSItem(osId, itemId, updateData);

      if (selectedOSManut && selectedOSManut.id === osId) {
        setSelectedOSManut(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            itens: prev.itens.map(i => i.id === itemId ? updatedItem : i)
          };
        });
      }

      await refetchOS();
    } catch (error) {
      console.error("Erro ao atualizar peça:", error);
    }
  };

  // Notas técnicas (rastreabilidade): motorista (descricao) é imutável.
  // Diagnóstico e Manutenção podem adicionar/alterar apenas `observacao`.
  const handleSaveNotaTecnica = async (osId: number, itemId: number, nota: string, etapa: "diagnostico" | "manutencao") => {
    try {
      const os = osList.find(o => o.id === osId);
      const item = os?.itens.find(i => i.id === itemId);
      const prev = (item as any)?.observacao || "";
      const next = (nota || "").trim();
      if (prev.trim() === next) return;

      const updatedItem = await updateOSItem(osId, itemId, { observacao: next });

      // log no histórico
      await createOSItemHistorico(osId, itemId, {
        osItemId: itemId,
        osId,
        tipo: `nota_${etapa}`,
        executadoPorId: etapa === "diagnostico" ? diagUser?.id ?? null : manutUser?.id ?? null,
        executadoPorNome: etapa === "diagnostico" ? diagUser?.nome ?? null : manutUser?.nome ?? null,
        observacao: prev.trim() ? `De: ${prev.trim()}\nPara: ${next}` : next,
      });

      // atualizar state local
      await refetchOS();
      if (selectedOS && selectedOS.id === osId) {
        setSelectedOS(prevOs => {
          if (!prevOs) return prevOs;
          const itens = prevOs.itens.map(i => (i.id === itemId ? { ...i, ...updatedItem } : i));
          return { ...prevOs, itens } as any;
        });
      }
    } catch (e) {
      console.error("Erro ao salvar nota técnica:", e);
    }
  };

  const handleUpdateItemAprovacao = async (osId: number, itemId: number, aguardando: boolean, motivo: string = "") => {
    try {
      const updateData: Record<string, any> = { 
        aguardandoAprovacao: aguardando, 
        motivoAprovacao: motivo,
        timerPausado: aguardando
      };
      const currentItem = selectedOSManut?.itens.find(i => i.id === itemId);
      if (aguardando) {
        updateData.inicioAguardandoAprovacao = Date.now();
        if (currentItem && currentItem.inicioTimer) {
          const pausaTotal = currentItem.totalPausa || 0;
          const tempoExecutado = Math.floor((Date.now() - currentItem.inicioTimer - pausaTotal) / 60000);
          updateData.tempoExecutadoAntesAguardarAprovacao = Math.max(0, tempoExecutado);
        }
      } else {
        // Quando aprovado, registra o tempo total de espera e ajusta a pausa do timer
        if (currentItem?.inicioAguardandoAprovacao) {
          const tempoEsperaMs = Date.now() - currentItem.inicioAguardandoAprovacao;
          const tempoEsperaMin = Math.floor(tempoEsperaMs / 60000);
          const tempoAnterior = currentItem.tempoTotalAguardandoAprovacao || 0;
          updateData.tempoTotalAguardandoAprovacao = tempoAnterior + tempoEsperaMin;
          // Adiciona o tempo de espera ao totalPausa para o cronômetro
          const pausaAnterior = currentItem.totalPausa || 0;
          updateData.totalPausa = pausaAnterior + Math.floor(tempoEsperaMs / 1000);
        }
        updateData.inicioAguardandoAprovacao = null;
        updateData.tempoExecutadoAntesAguardarAprovacao = null;
      }
      const updatedItem = await updateOSItem(osId, itemId, updateData);

      if (aguardando) {
        await createOSItemHistorico(osId, itemId, {
          osItemId: itemId,
          osId: osId,
          tipo: "solicitacao_aprovacao",
          executadoPorId: manutUser?.id,
          executadoPorNome: manutUser?.nome,
          observacao: motivo,
        });
      } else {
        await createOSItemHistorico(osId, itemId, {
          osItemId: itemId,
          osId: osId,
          tipo: "aprovacao",
          executadoPorId: manutUser?.id,
          executadoPorNome: manutUser?.nome,
          resultado: "aprovado",
          observacao: "Aprovação concedida",
        });
      }

      if (selectedOSManut && selectedOSManut.id === osId) {
        setSelectedOSManut(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            itens: prev.itens.map(i => i.id === itemId ? updatedItem : i)
          };
        });
      }

      await refetchOS();
    } catch (error) {
      console.error("Erro ao atualizar aprovação:", error);
    }
  };

  const handleReclassificarParaOk = async (osId: number, itemId: number) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      await updateOSItem(osId, itemId, {
        acao: "ok",
        executado: true,
        executadoPorNome: manutUser?.nome || "Manutenção",
        tempoEstimado: 0,
        inicioTimer: null,
        totalPausa: 0,
        aguardandoPeca: false,
        pecaSolicitada: "",
        aguardandoAprovacao: false,
        motivoAprovacao: "",
      });
      await refetchOS();
      if (selectedOSManut) {
        const updated = osList.find(o => o.id === osId);
        if (updated) setSelectedOSManut(updated);
      }
      const currentOS = osList.find(o => o.id === osId);
      if (currentOS) {
        const willBeAllCompleted = currentOS.itens.every(i => i.id === itemId ? true : i.executado || i.acao === "ok" || isSupersededItem(i, currentOS.itens));
        if (willBeAllCompleted) {
          await updateOS(osId, { status: "qualidade", fimManutencao: new Date().toISOString() });
          await refetchOS();
          setSelectedOSManut(null);
          setStep("manutencao_lista");
        }
      }
    } catch (err) { console.error("Erro ao reclassificar para OK:", err); }
    finally { setIsProcessing(false); }
  };

  const handleReclassificarParaManutencao = async (osId: number, itemId: number, novaAcao: string, tempoEstimado: number) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      await updateOSItem(osId, itemId, {
        acao: novaAcao,
        executado: false,
        executadoPorNome: null,
        tempoEstimado: tempoEstimado,
        inicioTimer: Date.now(),
        totalPausa: 0,
      });
      await refetchOS();
      if (selectedOSManut) {
        const updated = osList.find(o => o.id === osId);
        if (updated) setSelectedOSManut(updated);
      }
    } catch (err) { console.error("Erro ao reclassificar para manutenção:", err); }
    finally { setIsProcessing(false); }
  };

  const handleCompletarItem = async (osId: number, itemId: number) => {
    if (isProcessing) return;
    setIsProcessing(true);

    if (manutObsItemId === itemId) {
      setManutObsItemId(null);
      setManutObsText("");
    }

    try {
      // Buscar item atual para calcular tempo
      const itemAtual = selectedOSManut?.itens.find(i => i.id === itemId);
      const fimTimer = Date.now();
      const tempoGasto = itemAtual?.inicioTimer ? Math.floor((fimTimer - itemAtual.inicioTimer) / 1000) : null;

      // Registrar execução no histórico
      await createOSItemHistorico(osId, itemId, {
        osItemId: itemId,
        osId: osId,
        tipo: "execucao",
        executadoPorId: manutUser?.id,
        executadoPorNome: manutUser?.nome,
        tempoGasto: tempoGasto,
        inicioTimer: itemAtual?.inicioTimer,
        fimTimer: fimTimer,
        observacao: itemAtual?.observacao || null,
      });

      const updatedItem = await updateOSItem(osId, itemId, { 
        executado: true,
        executadoPorId: manutUser?.id,
        executadoPorNome: manutUser?.nome
      });

      if (selectedOSManut && selectedOSManut.id === osId) {
        setSelectedOSManut(prev => {
          if (!prev) return prev;
          const newItens = prev.itens.map(i => i.id === itemId ? updatedItem : i);
          const allCompleted = newItens.every(item => item.executado);

          if (allCompleted) {
            // Se todos completados, vamos redirecionar depois do setStep
            return { ...prev, itens: newItens };
          }

          return { ...prev, itens: newItens };
        });

        // Verificação para mudar de tela se tudo estiver pronto
        const currentOS = osList.find(o => o.id === osId);
        if (currentOS) {
           const willBeAllCompleted = currentOS.itens.every(i => i.id === itemId ? true : i.executado || i.acao === "ok" || isSupersededItem(i, currentOS.itens));
           if (willBeAllCompleted) {
              await updateOS(osId, { 
                status: "qualidade",
                fimManutencao: new Date().toISOString()
              });
              await refetchOS();
              setSelectedOSManut(null);
              setStep("manutencao_lista");
              return;
           }
        }
      }

      await refetchOS();
    } catch (error) {
      console.error("Erro ao completar item:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAssumirOS = async (os: OS) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      await updateOS(os.id, {
        responsavelManutencaoId: manutUser?.id,
        responsavelManutencaoNome: manutUser?.nome
      });
      const { data: lista1 } = await refetchOS();
      const updatedOS = lista1?.find((o: OS) => o.id === os.id) || os;
      // Auto-iniciar timer de todos os itens que ainda não têm timer
      const agora = Date.now();
      const semTimer = updatedOS.itens.filter((i: OS["itens"][number]) => !i.executado && !i.inicioTimer);
      for (const item of semTimer) {
        await updateOSItem(os.id, item.id, { inicioTimer: agora, totalPausa: 0 });
      }
      const { data: lista2 } = await refetchOS();
      const finalOS = lista2?.find((o: OS) => o.id === os.id) || updatedOS;
      setSelectedOSManut(finalOS);
      setStep("manutencao_detalhe");
    } catch (error) {
      console.error("Erro ao assumir OS:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  // Manutenção - Adicionar item (igual ao diagnóstico)
  const handleManutAddItem = async (osId: number) => {
    if (!manutNovoItemDesc.trim() || !manutNovoItemCat || !manutNovoItemItem || !manutNovoItemAcao || !manutNovoItemTempo) return;
    if (isProcessing) return;
    setIsProcessing(true);

    try {
      const itemLabel = manutNovoItemItem === "Outros" ? (manutNovoItemItemCustom || "Outros") : manutNovoItemItem;
      const newItem = await createOSItem(osId, {
        categoria: manutNovoItemCat,
        descricao: `[OUTROS] ${itemLabel}: ${manutNovoItemDesc.trim()}`,
        item: manutNovoItemItem,
        descricaoCustom: manutNovoItemItem === "Outros" ? manutNovoItemItemCustom : null,
        acao: manutNovoItemAcao,
        tempoEstimado: manutNovoItemTempo,
        inicioTimer: Date.now()
      });

      if (selectedOSManut && selectedOSManut.id === osId) {
        setSelectedOSManut(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            itens: [...prev.itens, newItem]
          };
        });
      }

      await refetchOS();

      setManutNovoItemCat("");
      setManutNovoItemDesc("");
      setManutNovoItemItem("");
      setManutNovoItemItemCustom("");
      setManutNovoItemAcao("");
      setManutNovoItemTempo(null);
      setShowManutAddItemForm(false);
    } catch (error) {
      console.error("Erro ao adicionar item:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  // Manutenção - Nota técnica (NÃO altera relato do motorista).
  // Reutiliza o modal/estado antigo de "editar" para gravar `observacao`.
  const handleManutEditItem = async (osId: number, itemId: number) => {
    const next = (manutEditingItemDesc || "").trim();
    try {
      const os = osList.find(o => o.id === osId);
      const item = os?.itens.find(i => i.id === itemId);
      const prev = ((item as any)?.observacao || "").trim();
      if (prev === next) {
        setManutEditingItemId(null);
        setManutEditingItemDesc("");
        return;
      }

      const updatedItem = await updateOSItem(osId, itemId, { observacao: next });

      await createOSItemHistorico(osId, itemId, {
        osItemId: itemId,
        osId,
        tipo: "nota_manutencao",
        executadoPorId: manutUser?.id ?? null,
        executadoPorNome: manutUser?.nome ?? null,
        observacao: prev ? `De: ${prev}\nPara: ${next}` : next,
      });

      if (selectedOSManut && selectedOSManut.id === osId) {
        setSelectedOSManut(prevOs => {
          if (!prevOs) return prevOs;
          return {
            ...prevOs,
            itens: prevOs.itens.map(i => i.id === itemId ? updatedItem : i)
          };
        });
      }

      await refetchOS();
      setManutEditingItemId(null);
      setManutEditingItemDesc("");
    } catch (error) {
      console.error("Erro ao salvar nota técnica:", error);
    }
  };

  // Manutenção - Excluir item
  const handleManutDeleteItem = async (osId: number, itemId: number) => {
    try {
      await deleteOSItem(osId, itemId);

      if (selectedOSManut && selectedOSManut.id === osId) {
        setSelectedOSManut(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            itens: prev.itens.filter(i => i.id !== itemId)
          };
        });
      }

      await refetchOS();
    } catch (error) {
      console.error("Erro ao excluir item:", error);
    }
  };

  // Manutenção - Salvar observação do item
  const handleManutSaveObs = async (osId: number, itemId: number) => {
    try {
      const updatedItem = await updateOSItem(osId, itemId, { observacao: manutObsText.trim() || null });

      if (selectedOSManut && selectedOSManut.id === osId) {
        setSelectedOSManut(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            itens: prev.itens.map(i => i.id === itemId ? updatedItem : i)
          };
        });
      }

      await refetchOS();
      setManutObsItemId(null);
      setManutObsText("");
    } catch (error) {
      console.error("Erro ao salvar observação:", error);
    }
  };

  // Manutenção - Encaminhar OS para outro status
  const handleManutEncaminhar = async (osId: number, novoStatus: string) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      // Pausar timer de todos os itens ao encaminhar para aguardando_aprovacao ou aguardando_peca
      if (novoStatus === "aguardando_aprovacao" || novoStatus === "aguardando_peca") {
        const os = osList.find(o => o.id === osId);
        if (os) {
          for (const item of os.itens) {
            if (item.inicioTimer && !item.timerPausado) {
              await updateOSItem(osId, item.id, { timerPausado: true });
            }
          }
        }
      }

      await updateOS(osId, { status: novoStatus });
      await refetchOS();
      setSelectedOSManut(null);
      setManutObsItemId(null);
      setManutObsText("");
      setManutEditingItemId(null);
      setManutEditingItemDesc("");
      setShowManutAddItemForm(false);
      setManutNovoItemCat("");
      setManutNovoItemDesc("");
      setStep("manutencao_lista");
    } catch (error) {
      console.error("Erro ao encaminhar OS:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAprovarOS = async (osId: number) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      // Retomar timers pausados ao aprovar
      const os = osList.find(o => o.id === osId);
      if (os) {
        // Encontrar o técnico que solicitou a aprovação (último solicitante no histórico)
        const itemComSolicitacao = os.itens.find(i => i.aguardandoAprovacao);

        for (const item of os.itens) {
          if (item.timerPausado) {
            await updateOSItem(osId, item.id, { timerPausado: false });
          }

          // Registrar aprovação apenas para os itens que estavam aguardando aprovação
          if (item.aguardandoAprovacao) {
            await createOSItemHistorico(osId, item.id, {
              osItemId: item.id,
              osId: osId,
              tipo: "aprovacao",
              executadoPorId: manutUser?.id, // Quem aprovou (no caso do técnico assumindo papel de admin no acompanhamento)
              executadoPorNome: manutUser?.nome || "Administrador",
              resultado: "aprovado"
            });

            await updateOSItem(osId, item.id, { 
              aguardandoAprovacao: false,
              motivoAprovacao: null
            });
          }
        }
      }

      await updateOS(osId, { status: "manutencao" });
      await refetchOS();
      setSelectedOSAprovacao(null);
      setManutListaAba("em_manutencao");
    } catch (error) {
      console.error("Erro ao aprovar OS:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const getStatusInfo = (status: OS["status"]) => {
    switch (status) {
      case "diagnostico": return { color: "bg-blue-500", border: "border-l-blue-500", bg: "bg-blue-50", text: "text-blue-700", label: "Diagnóstico" };
      case "manutencao": return { color: "bg-amber-500", border: "border-l-amber-500", bg: "bg-amber-50", text: "text-amber-700", label: "Em Manutenção" };
      case "qualidade": return { color: "bg-emerald-500", border: "border-l-emerald-500", bg: "bg-emerald-50", text: "text-emerald-700", label: "Verificação Final" };
      case "aguardando_peca": return { color: "bg-red-500", border: "border-l-red-500", bg: "bg-red-50", text: "text-red-700", label: "Aguardando Peça" };
      case "aguardando_aprovacao": return { color: "bg-purple-500", border: "border-l-purple-500", bg: "bg-purple-50", text: "text-purple-700", label: "Aguardando Aprovação" };
      case "finalizado": return { color: "bg-slate-500", border: "border-l-slate-500", bg: "bg-slate-50", text: "text-slate-700", label: "Finalizado" };
      default: return { color: "bg-slate-500", border: "border-l-slate-500", bg: "bg-slate-50", text: "text-slate-700", label: "" };
    }
  };

  const [selectedOSDetail, setSelectedOSDetail] = useState<OS | null>(null);

  const groupedOS = {
    diagnostico: osList.filter(os => os.status === "diagnostico"),
    manutencao: osList.filter(os => os.status === "manutencao"),
    qualidade: osList.filter(os => os.status === "qualidade"),
    aguardando_peca: osList.filter(os => os.status === "aguardando_peca"),
    aguardando_aprovacao: osList.filter(os => os.status === "aguardando_aprovacao"),
    finalizado: osList.filter(os => os.status === "finalizado"),
  };

  // Header Component
  const Header = ({ showBack = false, onBack, title = "Manutenção Corretiva", showHome = true }: { showBack?: boolean; onBack?: () => void; title?: string; showHome?: boolean }) => (
    <div className="bg-emerald-800 border-b border-emerald-900 py-3 px-3 sm:py-4 sm:px-6 sticky top-0 z-50 shadow-md">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          {showBack && (
            <button onClick={onBack} className="p-2 -ml-1 rounded-full hover:bg-emerald-700 transition-colors text-white shrink-0" data-testid="btn-back">
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="bg-white rounded px-2 py-0.5 flex items-center shrink-0">
              <img src="/images/logo-atruck.png" alt="ATRUCK" className="h-5 sm:h-6 w-auto object-contain" />
            </div>
            <span className="text-base sm:text-xl font-bold text-white truncate">{title}</span>
          </div>
        </div>
        {showHome && step !== "home" && (
          <button onClick={() => goHome()} className="p-2 rounded-full hover:bg-emerald-700 transition-colors text-white" data-testid="btn-home" title="Menu Principal">
            <Home className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );

  // Progress Indicator
  const ProgressIndicator = ({ current, total }: { current: number; total: number }) => (
    <div className="px-6 py-3 bg-slate-50">
      <div className="flex items-center gap-2">
        {Array.from({ length: total }).map((_, i) => (
          <div 
            key={i} 
            className={`h-1.5 flex-1 rounded-full transition-all ${i < current ? 'bg-primary' : 'bg-slate-200'}`}
          />
        ))}
      </div>
      <p className="text-xs text-slate-500 text-center mt-2">Passo {current} de {total}</p>
    </div>
  );

  // HOME SCREEN
  if (step === "home") {
    const allMenuItems = [
      { id: "nova", label: "Abrir OS", icon: Plus, color: "from-orange-500 to-orange-600", shadow: "shadow-orange-500/30", step: "nome" as const, modes: ["caminhoneiro", "all"] },
      { id: "minha", label: "Acompanhar OS", icon: Truck, color: "from-slate-600 to-slate-700", shadow: "shadow-slate-500/30", step: "motorista_login" as const, modes: ["caminhoneiro", "all"] },
      { id: "diag", label: "Diagnóstico Técnico", icon: Clipboard, color: "from-blue-500 to-blue-600", shadow: "shadow-blue-500/30", step: "diagnostico_login" as const, modes: ["manutencao", "all"] },
      { id: "manut", label: "Técnico Manutenção", icon: Wrench, color: "from-amber-500 to-amber-600", shadow: "shadow-amber-500/30", step: "manutencao_login" as const, modes: ["manutencao", "all"] },
      { id: "qual", label: "Verificação Final", icon: CheckCircle, color: "from-teal-500 to-teal-600", shadow: "shadow-teal-500/30", step: "qualidade_login" as const, modes: ["manutencao", "all"] },
      { id: "todas", label: "Acompanhar Todas", icon: Eye, color: "from-cyan-500 to-cyan-600", shadow: "shadow-cyan-500/30", step: "acompanhar" as const, modes: ["manutencao", "all"] },
      { id: "laudo", label: "Laudo Técnico", icon: FileCheck, color: "from-indigo-500 to-indigo-600", shadow: "shadow-indigo-500/30", step: "laudo_login" as const, modes: ["manutencao", "all"] },
      { id: "empresa", label: "Acompanhamento Empresa", icon: Building2, color: "from-purple-500 to-purple-600", shadow: "shadow-purple-500/30", step: "empresa_lista" as const, modes: ["empresa", "all"] },
      { id: "editar_os", label: "Editar OS", icon: Edit2, color: "from-rose-500 to-rose-600", shadow: "shadow-rose-500/30", step: "editar_os_login" as const, modes: ["all"] },
    ];

    const menuItems = allMenuItems.filter(item => item.modes.includes(mode));

    const panelTitle = mode === "caminhoneiro" ? "Abertura de O.S" 
      : mode === "empresa" ? "Painel Empresa" 
      : mode === "manutencao" ? "Manutenção Corretiva" 
      : "Manutenção Corretiva";

    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex flex-col">
        {/* Cabeçalho com Logo */}
        <div className="bg-white shadow-sm border-b">
          <div className="flex items-center justify-between py-4 px-4">
            <div className="flex items-center gap-3 flex-1 justify-center">
              <img src="/images/logo-atruck.png" alt="ATRUCK" className="h-8 object-contain" />
              <div className="h-6 w-px bg-slate-300"></div>
              <h1 className="text-lg font-bold text-slate-800">{panelTitle}</h1>
            </div>
            <button
              onClick={() => refetchOS()}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-600 rounded-lg text-xs font-bold transition-all flex-shrink-0"
              data-testid="btn-atualizar-sistema"
              title="Atualizar dados"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Atualizar
            </button>
          </div>
        </div>

        <div className="flex-1 p-4 pb-8">
          {/* Status Badge */}
          <div className="text-center py-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-medium">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
              Operação Normal
            </div>
          </div>

          {/* Menu Grid */}
          <div className="grid grid-cols-1 gap-3 max-w-md mx-auto">
            {menuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setStep(item.step)}
                  className={`w-full bg-gradient-to-r ${item.color} text-white font-bold py-4 px-5 rounded-xl shadow-lg ${item.shadow} transition-all active:scale-[0.98] hover:opacity-95 flex items-center gap-4`}
                  data-testid={`btn-menu-${item.id}`}
                >
                  <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-left text-base">{item.label}</span>
                </button>
              );
            })}

            {/* Botão Exportar Relatórios - só no painel equipe */}
          {mode === "all" && (
          <button
            data-testid="button-export-reports"
            onClick={() => setShowExportModal(true)}
            className="w-full bg-gradient-to-r from-emerald-500 to-green-600 text-white font-bold py-4 px-5 rounded-xl shadow-lg shadow-green-500/30 transition-all active:scale-[0.98] hover:opacity-95 flex items-center gap-4"
          >
            <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <span className="text-left text-base">Exportar Relatórios</span>
          </button>
          )}

          {/* Botão Limpar OS - TEMPORÁRIO - Só aparece no modo all */}
            {mode === "all" && (
              <button
                onClick={() => setShowLimparOSModal(true)}
                className="w-full bg-gradient-to-r from-red-500 to-red-600 text-white font-bold py-4 px-5 rounded-xl shadow-lg shadow-red-500/30 transition-all active:scale-[0.98] hover:opacity-95 flex items-center gap-4"
                data-testid="btn-menu-limpar"
              >
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <span className="text-left text-base">Limpar OS</span>
              </button>
            )}
          </div>
        </div>

        {/* Modal Limpar OS */}
        {showLimparOSModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className={`bg-white rounded-2xl shadow-xl w-full transition-all duration-300 ${limparOSAutenticado ? 'max-w-2xl max-h-[90vh] flex flex-col' : 'max-w-sm p-6'}`}>
              {!limparOSAutenticado ? (
                <>
                  <div className="text-center mb-6">
                    <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Trash2 className="w-8 h-8 text-red-600" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-800">Gerenciar Ordens</h3>
                    <p className="text-slate-500 text-sm mt-2">Acesso restrito ao administrador</p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">PIN do Administrador</label>
                      <Input
                        type="password"
                        placeholder="Digite seu PIN"
                        maxLength={4}
                        value={limparOSPin}
                        onChange={(e) => {
                          setLimparOSPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                          setLimparOSErro("");
                        }}
                        className="h-14 text-lg text-center tracking-widest"
                        data-testid="input-limpar-pin"
                      />
                    </div>

                    {limparOSErro && (
                      <p className="text-red-500 text-sm text-center font-medium">{limparOSErro}</p>
                    )}

                    <div className="flex gap-3">
                      <button
                        onClick={() => {
                          setShowLimparOSModal(false);
                          setLimparOSPin("");
                          setLimparOSErro("");
                        }}
                        className="flex-1 py-3 bg-slate-200 text-slate-700 rounded-xl font-bold"
                        data-testid="btn-limpar-cancelar"
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={handleAutenticarAdmin}
                        disabled={limparOSLoading || limparOSPin.length !== 4}
                        className="flex-1 py-3 bg-red-500 disabled:bg-slate-300 text-white rounded-xl font-bold flex items-center justify-center gap-2"
                        data-testid="btn-limpar-confirmar"
                      >
                        {limparOSLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Verificando...
                          </>
                        ) : (
                          "Entrar"
                        )}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-6 border-b flex items-center justify-between bg-slate-50 rounded-t-2xl">
                    <div>
                      <h3 className="text-xl font-bold text-slate-800">Selecionar OS para Deletar</h3>
                      <p className="text-slate-500 text-sm">Selecione as ordens que deseja remover</p>
                    </div>
                    <button 
                      onClick={() => {
                        setLimparOSAutenticado(false);
                        setShowLimparOSModal(false);
                        setLimparOSPin("");
                      }}
                      className="p-2 hover:bg-slate-200 rounded-full transition-colors"
                    >
                      <X className="w-6 h-6 text-slate-500" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6">
                    <div className="mb-4 flex items-center justify-between">
                      <button 
                        onClick={toggleTodasOS}
                        className="text-sm font-bold text-blue-600 flex items-center gap-2"
                      >
                        {osSelecionadasParaDeletar.length === osList.length ? "Deselecionar Todas" : "Selecionar Todas"}
                      </button>
                      <span className="text-sm font-medium text-slate-500">
                        {osSelecionadasParaDeletar.length} selecionada(s)
                      </span>
                    </div>

                    <div className="space-y-3">
                      {osList.length === 0 ? (
                        <div className="text-center py-12 text-slate-400">
                          Nenhuma ordem de serviço encontrada.
                        </div>
                      ) : (
                        osList.map((os) => (
                          <div 
                            key={os.id}
                            onClick={() => toggleOSParaDeletar(os.id)}
                            className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-4 ${
                              osSelecionadasParaDeletar.includes(os.id)
                                ? 'border-red-500 bg-red-50'
                                : 'border-slate-100 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className={`w-6 h-6 rounded flex items-center justify-center border-2 transition-colors ${
                              osSelecionadasParaDeletar.includes(os.id)
                                ? 'bg-red-500 border-red-500'
                                : 'border-slate-300'
                            }`}>
                              {osSelecionadasParaDeletar.includes(os.id) && <Check className="w-4 h-4 text-white" />}
                            </div>
                            <div className="flex-1">
                              <div className="flex justify-between items-start">
                                <span className="font-bold text-slate-800">OS #{os.id}</span>
                                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                                  os.status === 'aberta' ? 'bg-blue-100 text-blue-700' :
                                  os.status === 'em_manutencao' ? 'bg-amber-100 text-amber-700' :
                                  'bg-green-100 text-green-700'
                                }`}>
                                  {os.status.replace('_', ' ')}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 mt-1">
                                {os.placa} • {os.conjunto}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="p-6 border-t bg-white rounded-b-2xl space-y-4">
                    {limparOSErro && (
                      <p className="text-red-500 text-sm text-center font-medium">{limparOSErro}</p>
                    )}

                    <div className="flex gap-3">
                      <button
                        onClick={() => setLimparOSAutenticado(false)}
                        className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold"
                      >
                        Voltar
                      </button>
                      <button
                        onClick={handleDeletarOSSelecionadas}
                        disabled={limparOSLoading || osSelecionadasParaDeletar.length === 0}
                        className="flex-1 py-3 bg-red-600 disabled:bg-slate-300 text-white rounded-xl font-bold flex items-center justify-center gap-2"
                      >
                        {limparOSLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Deletando...
                          </>
                        ) : (
                          `Deletar (${osSelecionadasParaDeletar.length})`
                        )}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Modal Exportar Relatórios */}
        {showExportModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <Card className="w-full max-w-lg bg-white overflow-hidden animate-in fade-in zoom-in duration-200">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-100 rounded-lg">
                      <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Exportar Relatórios</h2>
                      <p className="text-sm text-slate-500">Selecione os filtros para o XLS</p>
                    </div>
                  </div>
                  <button onClick={() => setShowExportModal(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-500 uppercase">Data Início</label>
                      <Input type="date" value={exportDataInicio} onChange={(e) => setExportDataInicio(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-500 uppercase">Data Fim</label>
                      <Input type="date" value={exportDataFim} onChange={(e) => setExportDataFim(e.target.value)} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase">Empresa</label>
                    <Select value={exportEmpresa} onValueChange={setExportEmpresa}>
                      <SelectTrigger>
                        <SelectValue placeholder="Todas as empresas" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todas as empresas</SelectItem>
                        {empresasList.map(emp => (
                          <SelectItem key={emp.id} value={emp.nome}>{emp.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase">Transportadora</label>
                    <Select value={exportTransportadora} onValueChange={setExportTransportadora}>
                      <SelectTrigger>
                        <SelectValue placeholder="Todas as transportadoras" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todas as transportadoras</SelectItem>
                        {transportadorasList.map(transp => (
                          <SelectItem key={transp.id} value={transp.nome}>{transp.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase">Status</label>
                    <Select value={exportStatus} onValueChange={setExportStatus}>
                      <SelectTrigger>
                        <SelectValue placeholder="Todos os status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos os status</SelectItem>
                        <SelectItem value="Diagnóstico">Diagnóstico</SelectItem>
                        <SelectItem value="Manutenção">Manutenção</SelectItem>
                        <SelectItem value="Aguardando Peça">Aguardando Peça</SelectItem>
                        <SelectItem value="Aguardando Aprovação">Aguardando Aprovação</SelectItem>
                        <SelectItem value="Qualidade">Qualidade</SelectItem>
                        <SelectItem value="Finalizada">Finalizada</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase">Filtrar por Placa</label>
                    <Input 
                      placeholder="Digite a placa..." 
                      value={exportPlaca} 
                      onChange={(e) => setExportPlaca(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-8">
                  <Button variant="outline" onClick={() => setShowExportModal(false)} className="h-12 font-bold">
                    Cancelar
                  </Button>
                  <Button 
                    onClick={handleExportarXLS} 
                    className="h-12 bg-emerald-600 hover:bg-emerald-700 font-bold gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Gerar XLS
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>
    );
  }

  // DIAGNÓSTICO LOGIN
  if (step === "diagnostico_login") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => { setDiagSenha(""); setDiagSenhaValida(false); setDiagSenhaErro(""); setDiagPendingOS(null); setStep("diagnostico_lista"); }} title="Diagnóstico" />

        <div className="flex-1 flex flex-col justify-center p-6">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Lock className="w-10 h-10 text-blue-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">Área Restrita</h2>
            <p className="text-slate-500">Acesso por PIN para diagnóstico</p>
          </div>

          <div className="space-y-4 max-w-sm mx-auto w-full">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">PIN de Acesso</label>
              <div className="flex gap-2">
                <Input 
                  type="password"
                  placeholder="4 dígitos"
                  maxLength={4}
                  value={diagSenha}
                  onChange={(e) => { 
                    setDiagSenha(e.target.value.replace(/\D/g, '').slice(0, 4)); 
                    setDiagSenhaValida(false);
                    setDiagSenhaErro("");
                  }}
                  className="h-14 text-lg bg-slate-50 border-slate-200 rounded-xl tracking-widest flex-1"
                />
                <button
                  onClick={handleValidarSenhaDiag}
                  disabled={diagSenha.length !== 4}
                  className={`px-6 rounded-xl font-bold transition-all ${
                    diagSenhaValida 
                      ? "bg-emerald-500 text-white" 
                      : "bg-slate-200 text-slate-600 disabled:opacity-50"
                  }`}
                >
                  {diagSenhaValida ? "OK" : "Validar"}
                </button>
              </div>
            </div>

            {diagSenhaValida && diagUser && (
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex items-center gap-3">
                <div className="bg-emerald-100 p-2 rounded-full">
                  <User className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-emerald-600 font-bold uppercase">Bem-vindo</p>
                  <p className="font-bold text-slate-800">{diagUser.nome}</p>
                </div>
              </div>
            )}

            {diagSenhaErro && (
              <p className="text-red-500 font-semibold text-sm text-center">{diagSenhaErro}</p>
            )}

            <button
              onClick={async () => {
                if (!diagSenhaValida) return;
                if (diagPendingOS) {
                  const os = diagPendingOS;
                  setDiagPendingOS(null);
                  await entrarDiagDetalhe(os);
                } else {
                  setStep("diagnostico_lista");
                }
              }}
              disabled={!diagSenhaValida}
              className="w-full mt-6 bg-gradient-to-r from-blue-500 to-blue-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold text-lg py-4 px-6 rounded-xl shadow-lg shadow-blue-500/30 disabled:shadow-none transition-all"
            >
              {diagPendingOS ? "Entrar na OS" : "Entrar no Painel"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // DIAGNÓSTICO LISTA
  if (step === "diagnostico_lista") {
    const osDiagnostico = groupedOS.diagnostico;

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <Header showBack onBack={() => goHome()} title="Diagnóstico" />

        <div className="bg-blue-50 p-4 border-b border-blue-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white">
              <User className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm text-blue-600">{diagUser ? "Responsável" : "Diagnóstico"}</p>
              <p className="font-bold text-blue-800">{diagUser?.nome || "Selecione uma OS"}</p>
            </div>
            <Badge className="ml-auto bg-blue-500 text-white border-0">
              {osDiagnostico.length} OS pendentes
            </Badge>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {osLoading ? (
            <div className="text-center py-12">
              <RefreshCw className="w-12 h-12 text-blue-400 mx-auto mb-4 animate-spin" />
              <p className="text-slate-500">Carregando ordens de serviço...</p>
            </div>
          ) : osDiagnostico.length === 0 ? (
            <div className="text-center py-12">
              <CheckCircle2 className="w-16 h-16 text-emerald-400 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-700">Tudo em dia!</h3>
              <p className="text-slate-500">Nenhuma OS aguardando diagnóstico</p>
            </div>
          ) : (
            osDiagnostico.map(os => (
              <Card 
                key={os.id} 
                className="p-4 bg-white shadow-sm hover:shadow-md transition-shadow cursor-pointer border-l-4 border-l-blue-500"
                onClick={() => { setDiagConfirmOS(os); setShowDiagConfirmModal(true); }}
                data-testid={`card-diag-os-${os.id}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div className="bg-slate-100 rounded-lg p-2">
                      <Truck className="w-5 h-5 text-slate-600" />
                    </div>
                    <div>
                      <span className="font-bold text-xl text-slate-800">{os.placa}</span>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{os.empresa}</span>
                        <span>•</span>
                        <span>{os.conjunto}</span>
                      </div>
                    </div>
                  </div>
                  <Badge className="bg-blue-100 text-blue-700 border-0">#{os.numero}</Badge>
                </div>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <FileText className="w-4 h-4" />
                    <span>{os.itens.length} {os.itens.length === 1 ? 'item' : 'itens'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <Clock className="w-4 h-4" />
                    <span>{os.dataCriacao}</span>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>

        {/* Modal de Confirmação + PIN de Diagnóstico */}
        {showDiagConfirmModal && diagConfirmOS && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => { setShowDiagConfirmModal(false); setDiagConfirmOS(null); setDiagSenha(""); setDiagSenhaValida(false); setDiagSenhaErro(""); }}>
            <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 animate-in fade-in zoom-in duration-200" onClick={(e) => e.stopPropagation()}>
              {/* Placa Mercosul Grande */}
              <div className="flex justify-center mb-4">
                <div className="w-[200px] h-[90px] bg-white border-[3px] border-slate-800 rounded-lg shadow-lg relative overflow-hidden flex flex-col">
                  {/* Tarja Azul Mercosul */}
                  <div className="w-full h-[24px] bg-[#003399] flex items-center justify-between px-3">
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-2 flex flex-col gap-[1px]">
                        <div className="w-full h-[33%] bg-[#003399]"></div>
                        <div className="w-full h-[33%] bg-[#FDC129]"></div>
                        <div className="w-full h-[33%] bg-[#003399]"></div>
                      </div>
                      <span className="text-[8px] font-black text-white uppercase tracking-tighter">BRASIL</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full border border-white/40 flex items-center justify-center">
                        <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                      </div>
                    </div>
                  </div>
                  {/* Área do Código */}
                  <div className="flex-1 flex items-center justify-center px-2 bg-white">
                    <span className="text-4xl font-black text-slate-900 tracking-tight uppercase font-mono">
                      {diagConfirmOS.placa}
                    </span>
                  </div>
                </div>
              </div>

              {/* Info da OS */}
              <div className="text-center mb-4">
                <p className="text-sm text-slate-500 mb-1">OS #{diagConfirmOS.numero} • {diagConfirmOS.conjunto}</p>
                <p className="text-sm text-slate-500">{diagConfirmOS.empresa}</p>
              </div>

              {/* PIN */}
              <label className="block text-sm font-semibold text-slate-700 mb-2">PIN de Acesso</label>
              <div className="flex gap-2 mb-2">
                <Input
                  type="password"
                  placeholder="4 dígitos"
                  maxLength={4}
                  value={diagSenha}
                  onChange={(e) => { setDiagSenha(e.target.value.replace(/\D/g, '').slice(0, 4)); setDiagSenhaValida(false); setDiagSenhaErro(""); }}
                  className="h-12 text-lg bg-slate-50 border-slate-200 rounded-xl tracking-widest flex-1"
                  data-testid="input-diag-senha-modal"
                  autoFocus
                />
                <button
                  onClick={handleValidarSenhaDiag}
                  disabled={diagSenha.length !== 4}
                  className={`px-5 rounded-xl font-bold transition-all ${diagSenhaValida ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-600 disabled:opacity-50"}`}
                  data-testid="btn-diag-validar-modal"
                >
                  {diagSenhaValida ? "OK" : "Validar"}
                </button>
              </div>
              {diagSenhaValida && diagUser && (
                <p className="text-xs text-emerald-600 font-bold mb-2">Bem-vindo, {diagUser.nome}</p>
              )}
              {diagSenhaErro && (
                <p className="text-xs text-red-500 font-semibold mb-2">{diagSenhaErro}</p>
              )}

              <div className="flex gap-3 mt-4">
                <button
                  onClick={() => { setShowDiagConfirmModal(false); setDiagConfirmOS(null); setDiagSenha(""); setDiagSenhaValida(false); setDiagSenhaErro(""); }}
                  className="flex-1 py-3 px-4 rounded-xl border-2 border-slate-300 text-slate-600 font-bold hover:bg-slate-50 transition-colors"
                  data-testid="btn-diag-confirm-nao"
                >
                  Cancelar
                </button>
                <button
                  onClick={async () => {
                    if (!diagConfirmOS || !diagSenhaValida) return;
                    const os = diagConfirmOS;
                    setShowDiagConfirmModal(false);
                    setDiagConfirmOS(null);
                    await entrarDiagDetalhe(os);
                  }}
                  disabled={!diagSenhaValida}
                  className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold shadow-lg shadow-blue-500/30 disabled:shadow-none transition-all"
                  data-testid="btn-diag-confirm-sim"
                >
                  Entrar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // DIAGNÓSTICO DETALHE
  if (step === "diagnostico_detalhe" && selectedOS) {
    const catInfoMap = CATEGORIAS_ITENS as Record<string, typeof CATEGORIAS_ITENS.estrutural>;

    // Itens de borracharia ficam no JSON rodas (não viram OSItems até liberar), por isso
    // verificamos separadamente se há rodas diagnosticadas para liberar o botão.
    const rodasDiagParsed = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
    const temRodasDiagnosticadas = Object.values(rodasDiagParsed).some((v: unknown) => typeof v === "string" && (v as string).startsWith("["));
    const todosOSItensCompletos = selectedOS.itens.every(item => {
      // Item de QUALQUER mapa (borracharia, mecânica, elétrica, estrutural, pneumática)
      // já diagnosticado via rodas JSON → conta como completo
      const descricaoStr = item.descricao || "";
      const wheelMatch = descricaoStr.match(/\[([\w-]+)\]/);
      if (wheelMatch && typeof rodasDiagParsed[wheelMatch[1]] === "string" && (rodasDiagParsed[wheelMatch[1]] as string).startsWith("[")) {
        return true;
      }
      const isOutros = descricaoStr.startsWith("[OUTROS]");
      const temItem = isOutros || !!(item.item && (item.item !== "Outros" || (item.descricaoCustom && item.descricaoCustom.trim() !== "")));
      const temAcao = !!item.acao;
      if (item.acao === "ok") return temItem && temAcao;
      const temTempo = !!(item.tempoEstimado !== null && item.tempoEstimado !== undefined && item.tempoEstimado > 0);
      return temItem && temAcao && temTempo;
    });
    const temAlgoDiagnosticado = selectedOS.itens.length > 0 || temRodasDiagnosticadas;
    const todosItensCompletos = temAlgoDiagnosticado && todosOSItensCompletos;

    const tempoTotal = selectedOS.itens.reduce((sum, item) => sum + (item.tempoEstimado || 0), 0);
    const tempoHoras = Math.floor(tempoTotal / 60);
    const tempoMinutos = tempoTotal % 60;

    const handleSetDiagItem = async (osId: number, itemId: number, updates: Partial<{
      categoria: string;
      item: string | null;
      descricaoCustom: string | null;
      acao: string | null;
      tempoEstimado: number | null;
      observacao: string | null;
      fotoDiagnostico: string | null;
    }>) => {
      try {
        // Atualização otimista - atualiza o estado local primeiro
        setSelectedOS(prev => {
          if (!prev || prev.id !== osId) return prev;
          return {
            ...prev,
            itens: prev.itens.map(item => 
              item.id === itemId ? { ...item, ...updates } : item
            )
          };
        });

        // Salva no servidor em background
        await updateOSItem(osId, itemId, updates);
      } catch (error) {
        console.error("Erro ao atualizar item:", error);
        // Em caso de erro, recarrega os dados
        await refetchOS();
        const updatedOS = osList.find(os => os.id === osId);
        if (updatedOS) setSelectedOS(updatedOS);
      }
    };

    const diagHasBorracharia = selectedOS.itens.some(i => i.categoria === "borracharia");
    const diagHasMecanica = selectedOS.itens.some(i => i.categoria === "mecanica");
    const diagHasCatracas = selectedOS.itens.some(i => i.categoria === "catracas");
    const diagHasQuintaRoda = selectedOS.itens.some(i => i.categoria === "quinta_roda");
    const diagHasEletrica = selectedOS.itens.some(i => i.categoria === "eletrica");
    const diagHasEstrutural = selectedOS.itens.some(i => i.categoria === "estrutural");
    const diagHasPneumatica = selectedOS.itens.some(i => i.categoria === "pneumatica");
    const rodasData: Record<string, string> = (() => {
      const parsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
      if (diagHasQuintaRoda) {
        selectedOS.itens.filter(i => i.categoria === "quinta_roda").forEach(item => {
          const match = item.descricao.match(/^\[([^\]]+)\]\s*(.*)/);
          if (match && !parsed[match[1]]) parsed[match[1]] = match[2];
        });
      }
      selectedOS.itens.filter(i => i.categoria === "estrutural").forEach(item => {
        const match = item.descricao.match(/^\[([^\]]+)\]\s*(.*)/);
        if (match && !parsed[match[1]]) parsed[match[1]] = match[2];
      });
      selectedOS.itens.filter(i => i.categoria === "eletrica").forEach(item => {
        const match = item.descricao.match(/^\[([^\]]+)\]\s*(.*)/);
        if (match && !parsed[match[1]]) parsed[match[1]] = match[2];
      });
      selectedOS.itens.filter(i => i.categoria === "pneumatica" && !i.descricao?.startsWith("[OUTROS]")).forEach(item => {
        const match = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/);
        if (match && !parsed[match[1]]) parsed[match[1]] = match[2];
      });
      return parsed;
    })();
    const hasBorrachariaRodas = Object.keys(rodasData).some(k => k.startsWith("cavalo-e") || (k.startsWith("sr") && k.includes("-e")) || k.endsWith("-estepe"));
    const hasMecanicaRodas = Object.keys(rodasData).some(k => k.includes("-p") && !k.startsWith("est-") && !k.startsWith("pneu-"));
    const hasCatracasRodas = Object.keys(rodasData).some(k => k.startsWith("catr-"));
    const hasEletricaRodas = Object.keys(rodasData).some(k => k.startsWith("ele-"));
    const hasEstruturalRodas = Object.keys(rodasData).some(k => k.startsWith("est-"));
    const hasPneumaticaRodas = Object.keys(rodasData).some(k => k.startsWith("pneu-"));
    const diagPlacas = {
      sr1: selectedOS.placa || "",
      sr2: selectedOS.placa2 || "",
      sr3: selectedOS.tipoConjunto === "tritrem" ? (selectedOS.placa3 || "") : undefined,
    };
    const diagCats = [
      { id: "borracharia", label: "Borracharia", icon: CircleDot, available: hasBorrachariaRodas, filter: (k: string) => k.startsWith("cavalo-e") || (k.startsWith("sr") && k.includes("-e")) || k.endsWith("-estepe") },
      { id: "mecanica", label: "Mecânica", icon: Cog, available: hasMecanicaRodas, filter: (k: string) => k.includes("-p") && !k.startsWith("est-") && !k.startsWith("pneu-") },
      { id: "catracas", label: "Catracas", icon: CatracaIcon, available: hasCatracasRodas, filter: (k: string) => k.startsWith("catr-") },
      { id: "quinta_roda", label: "5ª Roda", icon: QuintaRodaIcon, available: diagHasQuintaRoda, filter: (k: string) => k.startsWith("qr-") },
      { id: "eletrica", label: "Elétrica", icon: Zap, available: hasEletricaRodas, filter: (k: string) => k.startsWith("ele-") },
      { id: "estrutural", label: "Estrutural", icon: Layers, available: hasEstruturalRodas, filter: (k: string) => k.startsWith("est-") },
      { id: "pneumatica", label: "Pneumática", icon: Wind, available: hasPneumaticaRodas, filter: (k: string) => k.startsWith("pneu-") },
    ];

    return (
      <div className="bg-slate-100">
        <Header showBack onBack={() => { setSelectedOS(null); setShowAddItemForm(false); setDiagEditingItemId(null); setStep("diagnostico_lista"); }} title={`OS #${selectedOS.numero}`} />

        {/* OS Info + Category Tabs - sticky sub-header */}
        <div className="sticky top-[56px] sm:top-[68px] z-40 bg-white border-b shadow-md">
          <div className="px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {selectedOS.placa && (
                  <div className="w-[110px] h-[50px] bg-white border-2 border-slate-800 rounded-md shadow-sm relative overflow-hidden flex flex-col">
                    <div className="w-full h-[14px] bg-[#003399] flex items-center justify-center">
                      <span className="text-[6px] font-black text-white uppercase tracking-tighter">SR1</span>
                    </div>
                    <div className="flex-1 flex items-center justify-center px-1">
                      <span className="text-lg font-black text-slate-900 tracking-tighter uppercase font-mono">{selectedOS.placa}</span>
                    </div>
                  </div>
                )}
                {selectedOS.placa2 && (
                  <div className="w-[110px] h-[50px] bg-white border-2 border-slate-800 rounded-md shadow-sm relative overflow-hidden flex flex-col">
                    <div className="w-full h-[14px] bg-[#003399] flex items-center justify-center">
                      <span className="text-[6px] font-black text-white uppercase tracking-tighter">SR2</span>
                    </div>
                    <div className="flex-1 flex items-center justify-center px-1">
                      <span className="text-lg font-black text-slate-900 tracking-tighter uppercase font-mono">{selectedOS.placa2}</span>
                    </div>
                  </div>
                )}
                {selectedOS.tipoConjunto === "tritrem" && selectedOS.placa3 && (
                  <div className="w-[110px] h-[50px] bg-white border-2 border-slate-800 rounded-md shadow-sm relative overflow-hidden flex flex-col">
                    <div className="w-full h-[14px] bg-[#003399] flex items-center justify-center">
                      <span className="text-[6px] font-black text-white uppercase tracking-tighter">SR3</span>
                    </div>
                    <div className="flex-1 flex items-center justify-center px-1">
                      <span className="text-lg font-black text-slate-900 tracking-tighter uppercase font-mono">{selectedOS.placa3}</span>
                    </div>
                  </div>
                )}
              </div>
              {tempoTotal > 0 && (
                <div className="flex items-center gap-1.5 bg-blue-100 text-blue-700 px-3 py-1.5 rounded-full font-bold text-sm shrink-0">
                  <Timer className="w-4 h-4" />
                  {tempoHoras > 0 ? `${tempoHoras}h ${tempoMinutos}min` : `${tempoMinutos}min`}
                </div>
              )}
            </div>
          </div>
          {/* Category tabs - icon only with colors */}
          <div className="px-4 pb-3 flex gap-2 overflow-x-auto border-t border-slate-100 pt-3">
            {diagCats.map(c => {
              const cKeys = Object.keys(rodasData).filter(c.filter);
              const diagnosed = cKeys.filter(k => diagWheelActions[k]).length;
              const itensCat = selectedOS.itens.filter(i => i.categoria === c.id && i.acao !== "ok" && !i.descricao?.startsWith("[OUTROS]"));
              const itensPendentes = itensCat.filter(i => !i.executado).length;
              const hasItensOrPoints = c.available || itensCat.length > 0;
              const status = deriveCatStatus({ hasItensOrPoints, totalSlots: cKeys.length, diagnosed, pendingExecution: itensPendentes });
              const isActive = diagActiveMapCat === c.id;
              const Icon = c.icon;
              return (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onClick={() => setDiagActiveMapCat(isActive ? null : c.id)}
                  className={`p-3 rounded-xl transition-all flex items-center justify-center shrink-0 ${getCatIconStyle(c.id, status, isActive)}`}
                  data-testid={`btn-diag-cat-${c.id}`}
                >
                  <Icon className="w-6 h-6" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Active map - scrollable below sticky header */}
        {diagActiveMapCat && (
          <div className="bg-white p-4 border-b border-slate-100">
            {selectedOS.tipoConjunto && diagActiveMapCat === "borracharia" && (
              <TruckBorrachariaMap
                tipo={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasData}
                placas={diagPlacas}
                showIcons={false}
                wheelActions={diagWheelActions}
                onWheelClick={(wId: string) => { setDiagItemPickerId(wId); setDiagItemPickerOpen(true); }}
                onWheelClear={() => {}}
                onTrocaClick={(wheelId) => {
                  const existing = diagWheelActions[wheelId];
                  setDiagWheelModalId(wheelId);
                  setDiagWheelModalType("troca");
                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de pneu");
                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                  setDiagWheelModalOpen(true);
                }}
                onWrenchClick={(wheelId) => {
                  const existing = diagWheelActions[wheelId];
                  setDiagWheelModalId(wheelId);
                  setDiagWheelModalType("ferramenta");
                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                  setDiagWheelModalLocalOutros("");
                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                  setDiagWheelModalObs(existing?.observacao || "");
                  setDiagWheelModalErro("");
                  setDiagWheelModalOpen(true);
                }}
                onOkClick={async (wheelId) => {
                  const existing = diagWheelActions[wheelId];
                  if (existing?.tipo === "ok") {
                    const updated = { ...diagWheelActions };
                    delete updated[wheelId];
                    setDiagWheelActions(updated);
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      const origDesc = rodasParsed[wheelId];
                      if (origDesc) {
                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                        rodasParsed[wheelId] = cleanDesc || origDesc;
                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                      }
                    } catch {}
                  } else {
                    const lbl = isWheelId(wheelId) ? getBorrachariaWheelLabel(wheelId, selectedOS.tipoConjunto as "bitrem" | "tritrem") : getMapLabel(wheelId);
                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                    setDiagWheelActions(prev => ({ ...prev, [wheelId]: action }));
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      rodasParsed[wheelId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                    } catch (err) {
                      console.error("Erro ao salvar OK:", err);
                    }
                  }
                }}
              />
            )}
            {selectedOS.tipoConjunto && diagActiveMapCat === "mecanica" && (
              <TruckMecanicaMap
                tipo={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasData}
                placas={diagPlacas}
                showIcons={false}
                wheelActions={diagWheelActions}
                onPointClick={(wId: string) => { setDiagItemPickerId(wId); setDiagItemPickerOpen(true); }}
                onPointClear={() => {}}
                onTrocaClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("troca");
                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                  setDiagWheelModalOpen(true);
                }}
                onWrenchClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("ferramenta");
                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                  setDiagWheelModalLocalOutros("");
                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                  setDiagWheelModalObs(existing?.observacao || "");
                  setDiagWheelModalErro("");
                  setDiagWheelModalOpen(true);
                }}
                onOkClick={async (pointId) => {
                  const existing = diagWheelActions[pointId];
                  if (existing?.tipo === "ok") {
                    const updated = { ...diagWheelActions };
                    delete updated[pointId];
                    setDiagWheelActions(updated);
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      const origDesc = rodasParsed[pointId];
                      if (origDesc) {
                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                        rodasParsed[pointId] = cleanDesc || origDesc;
                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                      }
                    } catch {}
                  } else {
                    const lbl = getMapLabel(pointId);
                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                    } catch (err) {
                      console.error("Erro ao salvar OK:", err);
                    }
                  }
                }}
              />
            )}
            {selectedOS.tipoConjunto && diagActiveMapCat === "catracas" && (
              <TruckCatracasMap
                tipoConjunto={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasData}
                showIcons={false}
                wheelActions={diagWheelActions}
                onPointClick={(wId: string) => { setDiagItemPickerId(wId); setDiagItemPickerOpen(true); }}
                onTrocaClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("troca");
                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                  setDiagWheelModalOpen(true);
                }}
                onWrenchClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("ferramenta");
                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                  setDiagWheelModalLocalOutros("");
                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                  setDiagWheelModalObs(existing?.observacao || "");
                  setDiagWheelModalErro("");
                  setDiagWheelModalOpen(true);
                }}
                onOkClick={async (pointId) => {
                  const existing = diagWheelActions[pointId];
                  if (existing?.tipo === "ok") {
                    const updated = { ...diagWheelActions };
                    delete updated[pointId];
                    setDiagWheelActions(updated);
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      const origDesc = rodasParsed[pointId];
                      if (origDesc) {
                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                        rodasParsed[pointId] = cleanDesc || origDesc;
                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                      }
                    } catch {}
                  } else {
                    const lbl = getMapLabel(pointId);
                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                    } catch (err) {
                      console.error("Erro ao salvar OK:", err);
                    }
                  }
                }}
              />
            )}
            {selectedOS.tipoConjunto && diagActiveMapCat === "quinta_roda" && (
              <TruckQuintaRodaMap
                tipoConjunto={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasData}
                showIcons={false}
                wheelActions={diagWheelActions}
                onPointClick={(wId: string) => { setDiagItemPickerId(wId); setDiagItemPickerOpen(true); }}
                onTrocaClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("troca");
                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                  setDiagWheelModalOpen(true);
                }}
                onWrenchClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("ferramenta");
                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                  setDiagWheelModalLocalOutros("");
                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                  setDiagWheelModalObs(existing?.observacao || "");
                  setDiagWheelModalErro("");
                  setDiagWheelModalOpen(true);
                }}
                onOkClick={async (pointId) => {
                  const existing = diagWheelActions[pointId];
                  if (existing?.tipo === "ok") {
                    const updated = { ...diagWheelActions };
                    delete updated[pointId];
                    setDiagWheelActions(updated);
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      const origDesc = rodasParsed[pointId];
                      if (origDesc) {
                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                        rodasParsed[pointId] = cleanDesc || origDesc;
                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                      }
                    } catch {}
                  } else {
                    const lbl = getMapLabel(pointId);
                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                    } catch (err) {
                      console.error("Erro ao salvar OK:", err);
                    }
                  }
                }}
              />
            )}
            {selectedOS.tipoConjunto && diagActiveMapCat === "eletrica" && (
              <TruckEletricaMap
                tipoConjunto={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasData}
                showIcons={false}
                wheelActions={diagWheelActions}
                onPointClick={(wId: string) => { setDiagItemPickerId(wId); setDiagItemPickerOpen(true); }}
                onTrocaClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("troca");
                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                  setDiagWheelModalOpen(true);
                }}
                onWrenchClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("ferramenta");
                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                  setDiagWheelModalLocalOutros("");
                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                  setDiagWheelModalObs(existing?.observacao || "");
                  setDiagWheelModalErro("");
                  setDiagWheelModalOpen(true);
                }}
                onOkClick={async (pointId) => {
                  const existing = diagWheelActions[pointId];
                  if (existing?.tipo === "ok") {
                    const updated = { ...diagWheelActions };
                    delete updated[pointId];
                    setDiagWheelActions(updated);
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      const origDesc = rodasParsed[pointId];
                      if (origDesc) {
                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                        rodasParsed[pointId] = cleanDesc || origDesc;
                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                      }
                    } catch {}
                  } else {
                    const lbl = getMapLabel(pointId);
                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                    } catch (err) {
                      console.error("Erro ao salvar OK:", err);
                    }
                  }
                }}
              />
            )}
            {selectedOS.tipoConjunto && diagActiveMapCat === "estrutural" && (
              <TruckEstruturalMap
                tipoConjunto={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasData}
                showIcons={false}
                wheelActions={diagWheelActions}
                onPointClick={(wId: string) => { setDiagItemPickerId(wId); setDiagItemPickerOpen(true); }}
                onTrocaClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("troca");
                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                  setDiagWheelModalOpen(true);
                }}
                onWrenchClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("ferramenta");
                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                  setDiagWheelModalLocalOutros("");
                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                  setDiagWheelModalObs(existing?.observacao || "");
                  setDiagWheelModalErro("");
                  setDiagWheelModalOpen(true);
                }}
                onOkClick={async (pointId) => {
                  const existing = diagWheelActions[pointId];
                  if (existing?.tipo === "ok") {
                    const updated = { ...diagWheelActions };
                    delete updated[pointId];
                    setDiagWheelActions(updated);
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      const origDesc = rodasParsed[pointId];
                      if (origDesc) {
                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                        rodasParsed[pointId] = cleanDesc || origDesc;
                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                      }
                    } catch {}
                  } else {
                    const lbl = getMapLabel(pointId);
                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                    } catch (err) {
                      console.error("Erro ao salvar OK:", err);
                    }
                  }
                }}
              />
            )}
            {selectedOS.tipoConjunto && diagActiveMapCat === "pneumatica" && (
              <TruckPneumaticaMap
                tipoConjunto={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasData}
                showIcons={false}
                wheelActions={diagWheelActions}
                onPointClick={(wId: string) => { setDiagItemPickerId(wId); setDiagItemPickerOpen(true); }}
                onTrocaClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("troca");
                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                  setDiagWheelModalOpen(true);
                }}
                onWrenchClick={(pointId) => {
                  const existing = diagWheelActions[pointId];
                  setDiagWheelModalId(pointId);
                  setDiagWheelModalType("ferramenta");
                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                  setDiagWheelModalLocalOutros("");
                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                  setDiagWheelModalObs(existing?.observacao || "");
                  setDiagWheelModalErro("");
                  setDiagWheelModalOpen(true);
                }}
                onOkClick={async (pointId) => {
                  const existing = diagWheelActions[pointId];
                  if (existing?.tipo === "ok") {
                    const updated = { ...diagWheelActions };
                    delete updated[pointId];
                    setDiagWheelActions(updated);
                  } else {
                    const lbl = getMapLabel(pointId);
                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                    } catch (err) {
                      console.error("Erro ao salvar OK:", err);
                    }
                  }
                }}
              />
            )}
          </div>
        )}


        {/* Itens */}
        <div className="p-4 pb-6 space-y-4">
          {(() => {
            const mapCats = ["borracharia", "mecanica", "catracas", "quinta_roda", "eletrica", "estrutural", "pneumatica"];
            const catsComMapa = mapCats.filter(cat => selectedOS.itens.some(i => i.categoria === cat && !i.descricao?.startsWith("[OUTROS]")));
            const itensNaoMapaBase = selectedOS.itens.filter(item => !catsComMapa.includes(item.categoria) || item.descricao?.startsWith("[OUTROS]"));
            // Quando um mapa está aberto, mostrar apenas os itens [OUTROS] daquela categoria
            const itensNaoMapa = diagActiveMapCat
              ? itensNaoMapaBase.filter(item => item.categoria === diagActiveMapCat)
              : itensNaoMapaBase;
            const isMapCat = mapCats.includes(diagNovoItemCat);
            const novoItemCatItens = diagNovoItemCat ? (CATEGORIAS_ITENS[diagNovoItemCat as keyof typeof CATEGORIAS_ITENS]?.itens || []) : [];
            const novoItemCompleto = diagNovoItemCat && diagNovoItemDesc.trim() && diagNovoItemItem && diagNovoItemAcao && diagNovoItemTempo > 0 && (diagNovoItemItem !== "Outros" || diagNovoItemCustomDesc.trim());
            const addMapRodasData: Record<string, string> = (() => {
              const parsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
              return { ...parsed, ...diagAddMapRodas };
            })();
            const addMapPlacas = {
              sr1: selectedOS.placa || "",
              sr2: selectedOS.placa2 || "",
              sr3: selectedOS.tipoConjunto === "tritrem" ? (selectedOS.placa3 || "") : undefined,
            };

            return (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wide flex items-center gap-2">
                    <Wrench className="w-4 h-4" />
                    Itens para Diagnóstico ({itensNaoMapa.length})
                  </h3>
                  <button
                    onClick={() => {
                      setShowAddItemForm(!showAddItemForm);
                      setDiagAddMapRodas({});
                      if (diagActiveMapCat) {
                        setDiagNovoItemCat(diagActiveMapCat);
                        setDiagNovoItemOutros(true);
                      } else {
                        setDiagNovoItemCat("");
                        setDiagNovoItemOutros(false);
                      }
                      setDiagNovoItemItem("");
                      setDiagNovoItemCustomDesc("");
                    }}
                    className="flex items-center gap-1 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-lg shadow-sm transition-colors"
                    data-testid="btn-add-item"
                  >
                    <Plus className="w-4 h-4" />
                    Adicionar Item
                  </button>
                </div>

                {showAddItemForm && (
                  <Card className="p-4 bg-blue-50 border-2 border-blue-200 border-dashed">
                    <h4 className="font-bold text-blue-800 mb-3">Novo Item</h4>
                    <div className="space-y-4">
                      {diagActiveMapCat ? (
                        <div className="flex items-center gap-2 bg-white border border-blue-200 rounded-lg px-3 py-2">
                          <span className="text-xs font-medium text-slate-500">Categoria:</span>
                          <span className="text-sm font-bold text-slate-700">{CATEGORIAS.find(c => c.id === diagActiveMapCat)?.label}</span>
                          <span className="text-xs text-slate-400 ml-auto italic">mapa aberto</span>
                        </div>
                      ) : (
                        <div>
                          <label className="text-xs font-medium text-slate-500 mb-2 block">Categoria <span className="text-red-500">*</span></label>
                          <Select value={diagNovoItemCat} onValueChange={(v) => { setDiagNovoItemCat(v); setDiagNovoItemItem(""); setDiagNovoItemCustomDesc(""); setDiagAddMapRodas({}); setDiagNovoItemOutros(false); }}>
                            <SelectTrigger className="h-12 bg-white" data-testid="select-novo-item-cat">
                              <SelectValue placeholder="Selecione a categoria" />
                            </SelectTrigger>
                            <SelectContent>
                              {CATEGORIAS.map(cat => (
                                <SelectItem key={cat.id} value={cat.id}>{cat.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {diagNovoItemCat && isMapCat && !diagNovoItemOutros && selectedOS.tipoConjunto && (
                        <>
                          <p className="text-xs text-slate-500">Pré-visualização do mapa (somente leitura)</p>
                          <div className="border-2 border-slate-200 rounded-xl p-4 bg-slate-50">
                            {diagNovoItemCat === "borracharia" && (
                              <TruckBorrachariaMap
                                tipo={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                                rodas={addMapRodasData}
                                placas={addMapPlacas}
                                showIcons={false}
                                wheelActions={diagWheelActions}
                                readOnly={true}
                                onWheelClick={() => {}}
                                onWheelClear={() => {}}
                                onTrocaClick={(wheelId) => {
                                  const existing = diagWheelActions[wheelId];
                                  setDiagWheelModalId(wheelId);
                                  setDiagWheelModalType("troca");
                                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de pneu");
                                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                                  setDiagWheelModalOpen(true);
                                }}
                                onWrenchClick={(wheelId) => {
                                  const existing = diagWheelActions[wheelId];
                                  setDiagWheelModalId(wheelId);
                                  setDiagWheelModalType("ferramenta");
                                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                                  setDiagWheelModalLocalOutros("");
                                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                                  setDiagWheelModalObs(existing?.observacao || "");
                                  setDiagWheelModalErro("");
                                  setDiagWheelModalOpen(true);
                                }}
                                onOkClick={async (wheelId) => {
                                  const existing = diagWheelActions[wheelId];
                                  if (existing?.tipo === "ok") {
                                    const updated = { ...diagWheelActions };
                                    delete updated[wheelId];
                                    setDiagWheelActions(updated);
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      const origDesc = rodasParsed[wheelId];
                                      if (origDesc) {
                                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                                        rodasParsed[wheelId] = cleanDesc || origDesc;
                                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                      }
                                    } catch {}
                                  } else {
                                    const lbl = isWheelId(wheelId) ? getBorrachariaWheelLabel(wheelId, selectedOS.tipoConjunto as "bitrem" | "tritrem") : getMapLabel(wheelId);
                                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                                    setDiagWheelActions(prev => ({ ...prev, [wheelId]: action }));
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      rodasParsed[wheelId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                    } catch (err) {
                                      console.error("Erro ao salvar OK:", err);
                                    }
                                  }
                                }}
                              />
                            )}
                            {diagNovoItemCat === "mecanica" && (
                              <TruckMecanicaMap
                                tipo={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                                rodas={addMapRodasData}
                                placas={addMapPlacas}
                                showIcons={false}
                                wheelActions={diagWheelActions}
                                readOnly={true}
                                onPointClick={() => {}}
                                onPointClear={() => {}}
                                onTrocaClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("troca");
                                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                                  setDiagWheelModalOpen(true);
                                }}
                                onWrenchClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("ferramenta");
                                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                                  setDiagWheelModalLocalOutros("");
                                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                                  setDiagWheelModalObs(existing?.observacao || "");
                                  setDiagWheelModalErro("");
                                  setDiagWheelModalOpen(true);
                                }}
                                onOkClick={async (pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  if (existing?.tipo === "ok") {
                                    const updated = { ...diagWheelActions };
                                    delete updated[pointId];
                                    setDiagWheelActions(updated);
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      const origDesc = rodasParsed[pointId];
                                      if (origDesc) {
                                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                                        rodasParsed[pointId] = cleanDesc || origDesc;
                                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                      }
                                    } catch {}
                                  } else {
                                    const lbl = getMapLabel(pointId);
                                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                    } catch (err) {
                                      console.error("Erro ao salvar OK:", err);
                                    }
                                  }
                                }}
                              />
                            )}
                            {diagNovoItemCat === "catracas" && (
                              <TruckCatracasMap
                                tipoConjunto={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                                rodas={addMapRodasData}
                                placas={addMapPlacas}
                                showIcons={false}
                                wheelActions={diagWheelActions}
                                readOnly={true}
                                onPointClick={() => {}}
                                onTrocaClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("troca");
                                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                                  setDiagWheelModalOpen(true);
                                }}
                                onWrenchClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("ferramenta");
                                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                                  setDiagWheelModalLocalOutros("");
                                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                                  setDiagWheelModalObs(existing?.observacao || "");
                                  setDiagWheelModalErro("");
                                  setDiagWheelModalOpen(true);
                                }}
                                onOkClick={async (pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  if (existing?.tipo === "ok") {
                                    const updated = { ...diagWheelActions };
                                    delete updated[pointId];
                                    setDiagWheelActions(updated);
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      const origDesc = rodasParsed[pointId];
                                      if (origDesc) {
                                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                                        rodasParsed[pointId] = cleanDesc || origDesc;
                                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                      }
                                    } catch {}
                                  } else {
                                    const lbl = getMapLabel(pointId);
                                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                    } catch (err) {
                                      console.error("Erro ao salvar OK:", err);
                                    }
                                  }
                                }}
                              />
                            )}
                            {diagNovoItemCat === "quinta_roda" && (
                              <TruckQuintaRodaMap
                                tipoConjunto={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                                rodas={addMapRodasData}
                                placas={addMapPlacas}
                                showIcons={false}
                                wheelActions={diagWheelActions}
                                readOnly={true}
                                onPointClick={() => {}}
                                onTrocaClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("troca");
                                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                                  setDiagWheelModalOpen(true);
                                }}
                                onWrenchClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("ferramenta");
                                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                                  setDiagWheelModalLocalOutros("");
                                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                                  setDiagWheelModalObs(existing?.observacao || "");
                                  setDiagWheelModalErro("");
                                  setDiagWheelModalOpen(true);
                                }}
                                onOkClick={async (pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  if (existing?.tipo === "ok") {
                                    const updated = { ...diagWheelActions };
                                    delete updated[pointId];
                                    setDiagWheelActions(updated);
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      const origDesc = rodasParsed[pointId];
                                      if (origDesc) {
                                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                                        rodasParsed[pointId] = cleanDesc || origDesc;
                                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                      }
                                    } catch {}
                                  } else {
                                    const lbl = getMapLabel(pointId);
                                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                    } catch (err) {
                                      console.error("Erro ao salvar OK:", err);
                                    }
                                  }
                                }}
                              />
                            )}
                            {diagNovoItemCat === "eletrica" && (
                              <TruckEletricaMap
                                tipoConjunto={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                                rodas={addMapRodasData}
                                placas={addMapPlacas}
                                showIcons={false}
                                wheelActions={diagWheelActions}
                                readOnly={true}
                                onPointClick={() => {}}
                                onTrocaClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("troca");
                                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                                  setDiagWheelModalOpen(true);
                                }}
                                onWrenchClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("ferramenta");
                                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                                  setDiagWheelModalLocalOutros("");
                                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                                  setDiagWheelModalObs(existing?.observacao || "");
                                  setDiagWheelModalErro("");
                                  setDiagWheelModalOpen(true);
                                }}
                                onOkClick={async (pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  if (existing?.tipo === "ok") {
                                    const updated = { ...diagWheelActions };
                                    delete updated[pointId];
                                    setDiagWheelActions(updated);
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      const origDesc = rodasParsed[pointId];
                                      if (origDesc) {
                                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                                        rodasParsed[pointId] = cleanDesc || origDesc;
                                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                      }
                                    } catch {}
                                  } else {
                                    const lbl = getMapLabel(pointId);
                                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                    } catch (err) {
                                      console.error("Erro ao salvar OK:", err);
                                    }
                                  }
                                }}
                              />
                            )}
                            {diagNovoItemCat === "estrutural" && (
                              <TruckEstruturalMap
                                tipoConjunto={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                                rodas={addMapRodasData}
                                placas={addMapPlacas}
                                showIcons={false}
                                wheelActions={diagWheelActions}
                                readOnly={true}
                                onPointClick={() => {}}
                                onTrocaClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("troca");
                                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                                  setDiagWheelModalOpen(true);
                                }}
                                onWrenchClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("ferramenta");
                                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                                  setDiagWheelModalLocalOutros("");
                                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                                  setDiagWheelModalObs(existing?.observacao || "");
                                  setDiagWheelModalErro("");
                                  setDiagWheelModalOpen(true);
                                }}
                                onOkClick={async (pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  if (existing?.tipo === "ok") {
                                    const updated = { ...diagWheelActions };
                                    delete updated[pointId];
                                    setDiagWheelActions(updated);
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      const origDesc = rodasParsed[pointId];
                                      if (origDesc) {
                                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                                        rodasParsed[pointId] = cleanDesc || origDesc;
                                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                      }
                                    } catch {}
                                  } else {
                                    const lbl = getMapLabel(pointId);
                                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                    } catch (err) {
                                      console.error("Erro ao salvar OK:", err);
                                    }
                                  }
                                }}
                              />
                            )}
                            {diagNovoItemCat === "pneumatica" && (
                              <TruckPneumaticaMap
                                tipoConjunto={selectedOS.tipoConjunto as "bitrem" | "tritrem"}
                                rodas={addMapRodasData}
                                placas={addMapPlacas}
                                showIcons={false}
                                wheelActions={diagWheelActions}
                                readOnly={true}
                                onPointClick={() => {}}
                                onTrocaClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("troca");
                                  setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca de componente");
                                  setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                                  setDiagWheelModalOpen(true);
                                }}
                                onWrenchClick={(pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  setDiagWheelModalId(pointId);
                                  setDiagWheelModalType("ferramenta");
                                  setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                                  setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                                  setDiagWheelModalLocal(existing?.tipo === "ferramenta" && existing.descricao ? (() => { const parts = existing.descricao.split(" - "); return parts.length > 1 ? parts[1] : ""; })() : "");
                                  setDiagWheelModalLocalOutros("");
                                  setDiagWheelModalAcao(existing?.tipo === "ferramenta" && existing.descricao ? existing.descricao.split(" - ")[0] || "" : "");
                                  setDiagWheelModalObs(existing?.observacao || "");
                                  setDiagWheelModalErro("");
                                  setDiagWheelModalOpen(true);
                                }}
                                onOkClick={async (pointId) => {
                                  const existing = diagWheelActions[pointId];
                                  if (existing?.tipo === "ok") {
                                    const updated = { ...diagWheelActions };
                                    delete updated[pointId];
                                    setDiagWheelActions(updated);
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      const origDesc = rodasParsed[pointId];
                                      if (origDesc) {
                                        const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                                        rodasParsed[pointId] = cleanDesc || origDesc;
                                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                      }
                                    } catch {}
                                  } else {
                                    const lbl = getMapLabel(pointId);
                                    const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                                    setDiagWheelActions(prev => ({ ...prev, [pointId]: action }));
                                    try {
                                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                                      rodasParsed[pointId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                                    } catch (err) {
                                      console.error("Erro ao salvar OK:", err);
                                    }
                                  }
                                }}
                              />
                            )}
                          </div>
                          <button
                            onClick={() => { setDiagNovoItemOutros(true); setDiagNovoItemDesc(""); setDiagNovoItemItem(""); setDiagNovoItemCustomDesc(""); setDiagNovoItemAcao(""); setDiagNovoItemTempo(0); }}
                            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
                            data-testid="btn-outros-nao-mapeado-diag"
                          >
                            <Plus className="w-4 h-4" />
                            Adicionar item não mapeado
                          </button>
                          <button
                            onClick={() => { setShowAddItemForm(false); setDiagNovoItemCat(""); setDiagAddMapRodas({}); setDiagNovoItemOutros(false); }}
                            className="w-full py-3 bg-slate-200 text-slate-700 rounded-xl font-bold"
                            data-testid="btn-fechar-mapa-item"
                          >
                            Fechar
                          </button>
                        </>
                      )}

                      {diagNovoItemCat && (!isMapCat || diagNovoItemOutros) && (
                        <>
                          <div>
                            <label className="text-xs font-medium text-slate-500 mb-2 block">Descrição do problema <span className="text-red-500">*</span></label>
                            <Input
                              placeholder="Descrição do problema (relatado pelo motorista)"
                              value={diagNovoItemDesc}
                              onChange={(e) => setDiagNovoItemDesc(e.target.value)}
                              className="h-12 bg-white"
                              data-testid="input-novo-item-desc"
                            />
                          </div>

                          <div>
                            <label className="text-xs font-medium text-slate-500 mb-2 block">Onde será feito o serviço? <span className="text-red-500">*</span></label>
                            <div className="flex flex-wrap gap-2">
                              {novoItemCatItens.map(itemName => (
                                <button
                                  key={itemName}
                                  type="button"
                                  onClick={() => { setDiagNovoItemItem(itemName); if (itemName !== "Outros") setDiagNovoItemCustomDesc(""); }}
                                  className={`px-4 py-2 rounded-xl font-medium text-sm transition-all ${
                                    diagNovoItemItem === itemName ? 'bg-blue-500 text-white shadow-md' : 'bg-white text-slate-600 hover:bg-blue-100 hover:text-blue-700 border border-slate-200'
                                  }`}
                                  data-testid={`btn-novo-item-${itemName}`}
                                >
                                  {itemName}
                                </button>
                              ))}
                            </div>
                            {diagNovoItemItem === "Outros" && (
                              <Input
                                placeholder="Especifique o item (obrigatório)"
                                value={diagNovoItemCustomDesc}
                                onChange={(e) => setDiagNovoItemCustomDesc(e.target.value)}
                                className="h-12 bg-white mt-2 border-amber-300"
                                data-testid="input-novo-item-outros"
                              />
                            )}
                          </div>

                          <div>
                            <label className="text-xs font-medium text-slate-500 mb-2 block">O que será feito? <span className="text-red-500">*</span></label>
                            <div className="flex gap-2">
                              {ACOES_MANUTENCAO.map(acao => (
                                <button
                                  key={acao.id}
                                  type="button"
                                  onClick={() => setDiagNovoItemAcao(acao.id)}
                                  className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all ${
                                    diagNovoItemAcao === acao.id ? `${acao.color} text-white shadow-md` : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
                                  }`}
                                  data-testid={`btn-novo-acao-${acao.id}`}
                                >
                                  {acao.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="text-xs font-medium text-slate-500 mb-2 block">
                              Tempo Estimado <span className="text-red-500">*</span>
                              {diagNovoItemTempo > 0 && <span className="text-emerald-600 ml-2">✓ {diagNovoItemTempo} min</span>}
                            </label>
                            <div className="flex flex-wrap gap-2 mb-2">
                              {TEMPOS_PRESET.map(tempo => (
                                <button
                                  key={tempo}
                                  type="button"
                                  onClick={() => setDiagNovoItemTempo(tempo)}
                                  className={`px-4 py-2 rounded-xl font-bold text-sm transition-colors ${
                                    diagNovoItemTempo === tempo ? 'bg-emerald-500 text-white' : 'bg-white hover:bg-emerald-100 hover:text-emerald-700 text-slate-700 border border-slate-200'
                                  }`}
                                  data-testid={`btn-novo-tempo-${tempo}`}
                                >
                                  {tempo}'
                                </button>
                              ))}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-500">Ou insira:</span>
                              <input
                                type="time"
                                value={diagNovoItemTempo > 0 ? `${String(Math.floor(diagNovoItemTempo / 60)).padStart(2, '0')}:${String(diagNovoItemTempo % 60).padStart(2, '0')}` : ''}
                                onChange={(e) => {
                                  const [hours, mins] = e.target.value.split(':').map(Number);
                                  const totalMinutos = (hours * 60) + mins;
                                  if (totalMinutos > 0) setDiagNovoItemTempo(totalMinutos);
                                }}
                                className="px-3 py-2 border border-slate-200 rounded-lg text-sm font-medium bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                                data-testid="input-novo-tempo-horario"
                              />
                              <span className="text-xs text-slate-400">(HH:MM)</span>
                            </div>
                          </div>

                          <div>
                            <label className="text-xs font-medium text-slate-500 mb-2 block">Observação (opcional)</label>
                            <Textarea
                              placeholder="Adicione observações sobre este item..."
                              value={diagNovoItemObs}
                              onChange={(e) => setDiagNovoItemObs(e.target.value)}
                              className="bg-white border-slate-200 min-h-[60px]"
                              data-testid="textarea-novo-obs"
                            />
                          </div>

                          <div className="flex gap-2">
                            {diagNovoItemOutros ? (
                              <button
                                onClick={() => { setDiagNovoItemOutros(false); setDiagNovoItemDesc(""); setDiagNovoItemItem(""); setDiagNovoItemCustomDesc(""); setDiagNovoItemAcao(""); setDiagNovoItemTempo(0); }}
                                className="flex-1 py-3 bg-amber-100 text-amber-700 border border-amber-300 rounded-xl font-bold text-sm"
                                data-testid="btn-voltar-mapa"
                              >
                                ← Voltar ao mapa
                              </button>
                            ) : (
                              <button
                                onClick={() => { setShowAddItemForm(false); setDiagNovoItemCat(""); setDiagNovoItemDesc(""); setDiagNovoItemItem(""); setDiagNovoItemCustomDesc(""); setDiagNovoItemAcao(""); setDiagNovoItemTempo(0); setDiagNovoItemObs(""); setDiagNovoItemOutros(false); }}
                                className="flex-1 py-3 bg-slate-200 text-slate-700 rounded-xl font-bold"
                                data-testid="btn-cancelar-novo-item"
                              >
                                Cancelar
                              </button>
                            )}
                            <button
                              onClick={() => { handleDiagAddItem(selectedOS.id); setDiagNovoItemOutros(false); }}
                              disabled={!novoItemCompleto || isProcessing}
                              className="flex-1 py-3 bg-blue-500 disabled:bg-slate-300 text-white rounded-xl font-bold"
                              data-testid="btn-confirmar-novo-item"
                            >
                              Adicionar
                            </button>
                          </div>
                        </>
                      )}

                      {!diagNovoItemCat && (
                        <button
                          onClick={() => { setShowAddItemForm(false); setDiagNovoItemCat(""); }}
                          className="w-full py-3 bg-slate-200 text-slate-700 rounded-xl font-bold"
                          data-testid="btn-cancelar-novo-item"
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </Card>
                )}

                {diagAddMapModalOpen && (
                  <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setDiagAddMapModalOpen(false)}>
                    <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
                      <h3 className="text-lg font-bold text-slate-800 mb-1">
                        {diagNovoItemCat === "eletrica" ? "Elétrica" : diagNovoItemCat === "estrutural" ? "Estrutural" : diagNovoItemCat === "catracas" ? "Catraca" : diagNovoItemCat === "quinta_roda" ? "5ª Roda" : diagNovoItemCat === "mecanica" ? "Ponto" : "Roda"}: {diagAddMapModalId}
                      </h3>
                      <p className="text-sm text-slate-500 mb-4">
                        {diagNovoItemCat === "eletrica" ? "Descreva o problema elétrico deste ponto" : diagNovoItemCat === "estrutural" ? "Descreva o problema estrutural deste ponto" : diagNovoItemCat === "catracas" ? "Descreva o problema desta catraca" : diagNovoItemCat === "quinta_roda" ? "Descreva o problema deste ponto de 5ª roda" : diagNovoItemCat === "mecanica" ? "Descreva o problema deste ponto" : "Descreva o problema desta roda"}
                      </p>
                      <Textarea
                        placeholder={diagNovoItemCat === "eletrica" ? "Ex: Sinaleira queimada, chicote partido..." : diagNovoItemCat === "estrutural" ? "Ex: Paralama amassado, chassi trincado..." : diagNovoItemCat === "catracas" ? "Ex: Catraca travada, desgastada..." : diagNovoItemCat === "quinta_roda" ? "Ex: Pino-rei desgastado, folga na 5ª roda..." : diagNovoItemCat === "mecanica" ? "Ex: Vazamento, folga..." : "Ex: Pneu careca, desgaste irregular..."}
                        value={diagAddMapModalDesc}
                        onChange={(e) => setDiagAddMapModalDesc(e.target.value)}
                        className="h-24 mb-4 text-base bg-slate-50 border-slate-200 rounded-xl resize-none"
                        data-testid="input-add-map-description"
                      />
                      <div className="flex gap-3">
                        <button
                          onClick={() => setDiagAddMapModalOpen(false)}
                          className="flex-1 bg-slate-100 text-slate-700 font-bold py-3 rounded-xl"
                        >
                          Cancelar
                        </button>
                        <button
                          onClick={() => handleDiagAddMapSave(selectedOS.id)}
                          disabled={!diagAddMapModalDesc.trim() || isProcessing}
                          className="flex-1 bg-gradient-to-r from-primary to-primary/90 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold py-3 rounded-xl shadow-lg"
                          data-testid="btn-save-add-map"
                        >
                          Salvar
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {itensNaoMapa.length === 0 && Object.keys(diagWheelActions).length === 0 && !showAddItemForm && (
                  <div className="text-center py-8">
                    <Wrench className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500">Nenhum item cadastrado</p>
                    <p className="text-sm text-slate-400">Use os mapas acima ou adicione itens manualmente</p>
                  </div>
                )}
              </>
            );
          })()}

          {(() => {
            const mapCats = ["borracharia", "mecanica", "catracas", "quinta_roda", "eletrica", "estrutural", "pneumatica"];
            const catsComMapa = mapCats.filter(cat => selectedOS.itens.some(i => i.categoria === cat && !i.descricao?.startsWith("[OUTROS]")));
            return selectedOS.itens.filter(item => !catsComMapa.includes(item.categoria) || item.descricao?.startsWith("[OUTROS]"));
          })().map((item, idx) => {
            const catInfo = CATEGORIAS.find(c => c.id === item.categoria);
            const catItens = CATEGORIAS_ITENS[item.categoria as keyof typeof CATEGORIAS_ITENS]?.itens || [];
            const Icon = catInfo?.icon || Wrench;
            const isOutrosItem = item.descricao?.startsWith("[OUTROS]");
            const itemCompleto = (isOutrosItem || item.item) && item.acao && (item.acao === "ok" || (item.tempoEstimado && item.tempoEstimado > 0)) && (isOutrosItem || item.item !== "Outros" || (item.descricaoCustom && item.descricaoCustom.trim() !== ""));

            return (
              <Card key={item.id} className={`p-4 bg-white shadow-sm ${itemCompleto ? 'border-l-4 border-l-emerald-500' : 'border-l-4 border-l-amber-400'}`} data-testid={`card-item-${item.id}`}>
                {/* Header do Item */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3 flex-1">
                    <div className={`p-2 rounded-lg bg-gradient-to-br ${catInfo?.color || 'from-slate-400 to-slate-600'}`}>
                      <Icon className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <span className="text-xs text-slate-400 font-medium">ITEM {idx + 1} • {catInfo?.label}</span>
                      {itemCompleto && (
                        <div className="flex items-center gap-1 mt-1">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          <span className="text-xs text-emerald-600 font-medium">Completo</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDiagDeleteItem(selectedOS.id, item.id)}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Excluir"
                    data-testid={`btn-delete-item-${item.id}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Descrição do Motorista - READ ONLY */}
                <div className="mb-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <label className="text-xs font-medium text-slate-500 mb-1 block flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    Descrição do Motorista (não editável)
                  </label>
                  <p className="text-slate-700 font-medium">{item.descricao?.startsWith("[OUTROS]") ? item.descricao.replace(/^\[OUTROS\]\s*/, "") : item.descricao}</p>
                </div>

                {/* Nota técnica (Diagnóstico) */}
                <div className="mb-4 p-3 bg-blue-50 rounded-xl border border-blue-200">
                  <label className="text-xs font-medium text-blue-700 mb-2 block flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" />
                    Nota técnica do Diagnóstico (editável)
                  </label>
                  <Textarea
                    defaultValue={(item as any).observacao || ""}
                    placeholder="Ex.: diagnóstico detalhado, causa provável, recomendações, observações..."
                    className="min-h-[84px] bg-white"
                    onBlur={(e) => handleSaveNotaTecnica(selectedOS.id, item.id, e.target.value, "diagnostico")}
                    data-testid={`textarea-nota-diag-${item.id}`}
                  />
                  <p className="text-[11px] text-blue-700/70 mt-2">Salva automaticamente ao sair do campo.</p>
                </div>

                {/* Categoria — oculta quando um mapa está aberto (item já pertence à categoria do mapa) */}
                {!diagActiveMapCat && (
                  <div className="mb-4">
                    <label className="text-xs font-medium text-slate-500 mb-2 block">Categoria</label>
                    <div className="flex flex-wrap gap-2">
                      {CATEGORIAS.map(cat => {
                        const CatIcon = cat.icon;
                        const isSelected = item.categoria === cat.id;
                        return (
                          <button
                            key={cat.id}
                            onClick={() => handleSetDiagItem(selectedOS.id, item.id, { categoria: cat.id, item: null, descricaoCustom: null })}
                            className={`flex items-center gap-2 px-3 py-2 rounded-xl font-medium text-sm transition-all ${
                              isSelected 
                                ? `bg-gradient-to-br ${cat.color} text-white shadow-md` 
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                            data-testid={`btn-cat-${cat.id}-item-${item.id}`}
                          >
                            <CatIcon className="w-4 h-4" />
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Item Pré-cadastrado */}
                <div className="mb-4">
                  <label className="text-xs font-medium text-slate-500 mb-2 block">
                    Onde será feito o serviço? <span className="text-red-500">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {catItens.map(itemName => {
                      const isSelected = item.item === itemName;
                      return (
                        <button
                          key={itemName}
                          onClick={() => handleSetDiagItem(selectedOS.id, item.id, { item: itemName, descricaoCustom: itemName === "Outros" ? "" : null })}
                          className={`px-4 py-2 rounded-xl font-medium text-sm transition-all ${
                            isSelected 
                              ? 'bg-blue-500 text-white shadow-md' 
                              : 'bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-700'
                          }`}
                          data-testid={`btn-item-${itemName}-${item.id}`}
                        >
                          {itemName}
                        </button>
                      );
                    })}
                  </div>

                  {/* Campo para "Outros" */}
                  {item.item === "Outros" && (
                    <div className="mt-3">
                      <Input
                        placeholder="Especifique o item (obrigatório)"
                        value={item.descricaoCustom || ""}
                        onChange={(e) => handleSetDiagItem(selectedOS.id, item.id, { descricaoCustom: e.target.value })}
                        className="h-12 bg-white border-amber-300"
                        data-testid={`input-outros-${item.id}`}
                      />
                    </div>
                  )}
                </div>

                {/* Ação a ser realizada */}
                <div className="mb-4">
                  <label className="text-xs font-medium text-slate-500 mb-2 block">
                    O que será feito? <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2 flex-wrap">
                    {isOutrosItem && (
                      <button
                        onClick={() => handleSetDiagItem(selectedOS.id, item.id, { acao: "ok", tempoEstimado: 0 })}
                        className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all ${item.acao === "ok" ? "bg-emerald-500 text-white shadow-md" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                        data-testid={`btn-acao-ok-${item.id}`}
                      >
                        Conforme / OK
                      </button>
                    )}
                    {ACOES_MANUTENCAO.map(acao => {
                      const isSelected = item.acao === acao.id;
                      return (
                        <button
                          key={acao.id}
                          onClick={() => handleSetDiagItem(selectedOS.id, item.id, { acao: acao.id as "ajustar" | "soldar" | "trocar" })}
                          className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all ${
                            isSelected 
                              ? `${acao.color} text-white shadow-md` 
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                          data-testid={`btn-acao-${acao.id}-${item.id}`}
                        >
                          {acao.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tempo Estimado — oculto quando OK */}
                <div className={`mb-4 ${item.acao === "ok" ? "hidden" : ""}`}>
                  <label className="text-xs font-medium text-slate-500 mb-2 block">
                    Tempo Estimado <span className="text-red-500">*</span>
                    {item.tempoEstimado && item.tempoEstimado > 0 && <span className="text-emerald-600 ml-2">✓ {item.tempoEstimado} min</span>}
                  </label>

                  <div className="flex flex-wrap gap-2 mb-3">
                    {TEMPOS_PRESET.map(tempo => (
                      <button
                        key={tempo}
                        onClick={() => handleSetDiagItem(selectedOS.id, item.id, { tempoEstimado: tempo })}
                        className={`px-4 py-2 rounded-xl font-bold text-sm transition-colors ${
                          item.tempoEstimado === tempo 
                            ? 'bg-emerald-500 text-white' 
                            : 'bg-slate-100 hover:bg-emerald-100 hover:text-emerald-700 text-slate-700'
                        }`}
                        data-testid={`btn-tempo-${tempo}-${item.id}`}
                      >
                        {tempo}'
                      </button>
                    ))}
                  </div>

                  {/* Campo de horário personalizado */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">Ou insira:</span>
                    <input
                      type="time"
                      value={item.tempoEstimado ? `${String(Math.floor(item.tempoEstimado / 60)).padStart(2, '0')}:${String(item.tempoEstimado % 60).padStart(2, '0')}` : ''}
                      onChange={(e) => {
                        const [hours, mins] = e.target.value.split(':').map(Number);
                        const totalMinutos = (hours * 60) + mins;
                        if (totalMinutos > 0) {
                          handleSetDiagItem(selectedOS.id, item.id, { tempoEstimado: totalMinutos });
                        }
                      }}
                      className="px-3 py-2 border border-slate-200 rounded-lg text-sm font-medium bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      data-testid={`input-tempo-horario-${item.id}`}
                    />
                    <span className="text-xs text-slate-400">(HH:MM)</span>
                  </div>
                </div>

                {/* Observação Opcional */}
                <div className="mb-4">
                  <label className="text-xs font-medium text-slate-500 mb-2 block flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" />
                    Observação (opcional)
                  </label>
                  <Textarea
                    placeholder="Adicione observações sobre este item..."
                    value={item.observacao || ""}
                    onChange={(e) => handleSetDiagItem(selectedOS.id, item.id, { observacao: e.target.value })}
                    className="bg-slate-50 border-slate-200 min-h-[60px]"
                    data-testid={`textarea-obs-${item.id}`}
                  />
                </div>

                {/* Foto do Item */}
                <div>
                  <label className="text-xs font-medium text-slate-500 mb-2 block flex items-center gap-1">
                    <Camera className="w-3 h-3" />
                    Foto do Problema (opcional)
                  </label>
                  {item.fotoDiagnostico ? (
                    <div className="relative">
                      <img 
                        src={item.fotoDiagnostico.startsWith('/objects/') ? item.fotoDiagnostico : item.fotoDiagnostico} 
                        alt="Foto do item" 
                        className="w-full h-40 object-cover rounded-xl border"
                      />
                      <button
                        onClick={() => handleSetDiagItem(selectedOS.id, item.id, { fotoDiagnostico: null })}
                        className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-full shadow-lg hover:bg-red-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-3 p-6 bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-slate-100 hover:border-blue-400 transition-colors">
                      <Camera className="w-8 h-8 text-slate-400" />
                      <div className="text-left">
                        <p className="font-medium text-slate-700">Tirar ou enviar foto</p>
                        <p className="text-xs text-slate-500">Toque para adicionar uma imagem</p>
                      </div>
                      <input 
                        type="file" 
                        accept="image/*" 
                        capture="environment"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            try {
                              // Request presigned URL
                              const res = await fetch("/api/uploads/request-url", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  name: file.name,
                                  size: file.size,
                                  contentType: file.type,
                                }),
                              });
                              const { uploadURL, objectPath } = await res.json();

                              // Upload directly to presigned URL
                              await fetch(uploadURL, {
                                method: "PUT",
                                body: file,
                                headers: { "Content-Type": file.type },
                              });

                              // Save the object path to the item (diagnóstico usa campo específico)
                              await updateOSItem(selectedOS.id, item.id, { fotoDiagnostico: objectPath });
                              const { data: refreshedList } = await refetchOS();
                              const updatedOS = refreshedList?.find((os: OS) => os.id === selectedOS.id);
                              if (updatedOS) {
                                setSelectedOS(updatedOS);
                              }
                            } catch (error) {
                              console.error("Erro ao fazer upload:", error);
                            }
                          }
                        }}
                        data-testid={`input-foto-${item.id}`}
                      />
                    </label>
                  )}
                </div>
              </Card>
            );
          })}
        </div>

        {/* Footer */}
        <div className="bg-white border-t shadow-lg p-4">
          {liberarErro && (
            <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2">
              <span className="text-red-500 font-bold text-sm mt-0.5">⚠</span>
              <p className="text-sm text-red-700 font-semibold">{liberarErro}</p>
            </div>
          )}
          {!todosItensCompletos && (
            <div className="mb-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
              <p className="text-xs font-bold text-amber-700 mb-1.5">Itens pendentes de diagnóstico:</p>
              <ul className="space-y-1 max-h-32 overflow-y-auto">
                {selectedOS.itens.filter(item => {
                  // Se é borracharia/estepe já diagnosticado no mapa (rodas JSON) → não mostra como pendente
                  const descStr = item.descricao || "";
                  const wMatch = descStr.match(/\[([\w-]+)\]/);
                  if (wMatch && typeof rodasDiagParsed[wMatch[1]] === "string" && (rodasDiagParsed[wMatch[1]] as string).startsWith("[")) {
                    return false;
                  }
                  const isOutros = descStr.startsWith("[OUTROS]");
                  const temItem = isOutros || !!(item.item && (item.item !== "Outros" || (item.descricaoCustom && item.descricaoCustom.trim() !== "")));
                  const temAcao = !!item.acao;
                  if (!temItem && !temAcao) return true;
                  if (item.acao === "ok") return !(temItem && temAcao);
                  const temTempo = !!(item.tempoEstimado !== null && item.tempoEstimado !== undefined && item.tempoEstimado > 0);
                  return !(temItem && temAcao && temTempo);
                }).map(item => (
                  <li key={item.id} className="text-[11px] text-amber-800 flex items-start gap-1">
                    <span className="mt-0.5">•</span>
                    <span className="truncate">{item.descricao?.startsWith("[OUTROS]") ? item.descricao.replace(/^\[OUTROS\]\s*/, "") : item.descricao}</span>
                    {item.acao ? <span className="text-amber-500 shrink-0">(sem tempo)</span> : <span className="text-amber-500 shrink-0">(sem diagnóstico)</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button
            onClick={() => handleLiberarManutencao(selectedOS.id)}
            disabled={!todosItensCompletos || isProcessing}
            className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold text-lg py-4 px-6 rounded-xl shadow-lg shadow-emerald-500/30 disabled:shadow-none transition-all flex items-center justify-center gap-3"
            data-testid="btn-liberar-manutencao"
          >
            <Send className="w-5 h-5" />
            Liberar para Manutenção
          </button>
        </div>

        {/* Picker unificado Diagnóstico - Ajustar/Soldar/Trocar/OK */}
        {diagItemPickerOpen && diagItemPickerId && selectedOS && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center" onClick={() => setDiagItemPickerOpen(false)}>
            <div className="bg-white rounded-t-2xl sm:rounded-2xl p-6 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="mb-4">
                <h3 className="text-lg font-bold text-slate-800">Diagnosticar Item</h3>
                <p className="text-sm text-slate-500 mt-1">{isWheelId(diagItemPickerId) ? getBorrachariaWheelLabel(diagItemPickerId, selectedOS.tipoConjunto as "bitrem" | "tritrem") : getMapLabel(diagItemPickerId)}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const wId = diagItemPickerId;
                    const existing = diagWheelActions[wId];
                    setDiagWheelModalId(wId);
                    setDiagWheelModalType("ferramenta");
                    setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                    setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                    setDiagWheelModalLocal("");
                    setDiagWheelModalLocalOutros("");
                    setDiagWheelModalAcao("Ajustar");
                    setDiagWheelModalObs(existing?.observacao || "");
                    setDiagWheelModalErro("");
                    setDiagItemPickerOpen(false);
                    setDiagWheelModalOpen(true);
                  }}
                  className="h-20 flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold transition"
                  data-testid="btn-diag-picker-ajustar"
                >
                  <Wrench className="w-6 h-6" />
                  <span>Ajustar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const wId = diagItemPickerId;
                    const existing = diagWheelActions[wId];
                    setDiagWheelModalId(wId);
                    setDiagWheelModalType("ferramenta");
                    setDiagWheelModalDesc(existing?.tipo === "ferramenta" ? existing.descricao : "");
                    setDiagWheelModalTempo(existing?.tipo === "ferramenta" ? existing.tempo : "");
                    setDiagWheelModalLocal("");
                    setDiagWheelModalLocalOutros("");
                    setDiagWheelModalAcao("Soldar");
                    setDiagWheelModalObs(existing?.observacao || "");
                    setDiagWheelModalErro("");
                    setDiagItemPickerOpen(false);
                    setDiagWheelModalOpen(true);
                  }}
                  className="h-20 flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-700 font-bold transition"
                  data-testid="btn-diag-picker-soldar"
                >
                  <Zap className="w-6 h-6" />
                  <span>Soldar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const wId = diagItemPickerId;
                    const existing = diagWheelActions[wId];
                    setDiagWheelModalId(wId);
                    setDiagWheelModalType("troca");
                    setDiagWheelModalDesc(existing?.tipo === "troca" ? existing.descricao : "Troca");
                    setDiagWheelModalTempo(existing?.tipo === "troca" ? existing.tempo : "");
                    setDiagItemPickerOpen(false);
                    setDiagWheelModalOpen(true);
                  }}
                  className="h-20 flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-red-300 bg-red-50 hover:bg-red-100 text-red-700 font-bold transition"
                  data-testid="btn-diag-picker-trocar"
                >
                  <RefreshCw className="w-6 h-6" />
                  <span>Trocar</span>
                </button>
                <button
                  type="button"
                  disabled={!!diagWheelActions[diagItemPickerId] && diagWheelActions[diagItemPickerId].tipo !== "ok"}
                  onClick={async () => {
                    const wId = diagItemPickerId;
                    const existing = diagWheelActions[wId];
                    setDiagItemPickerOpen(false);
                    if (existing?.tipo === "ok") {
                      const updated = { ...diagWheelActions };
                      delete updated[wId];
                      setDiagWheelActions(updated);
                      try {
                        const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                        const origDesc = rodasParsed[wId];
                        if (origDesc) {
                          const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                          rodasParsed[wId] = cleanDesc || origDesc;
                          await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                          setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                        }
                      } catch {}
                    } else {
                      const lbl = isWheelId(wId) ? getBorrachariaWheelLabel(wId, selectedOS.tipoConjunto as "bitrem" | "tritrem") : getMapLabel(wId);
                      const action: WheelActionData = { tipo: "ok", descricao: `${lbl} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                      setDiagWheelActions(prev => ({ ...prev, [wId]: action }));
                      try {
                        const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                        rodasParsed[wId] = `[OK] ${lbl} OK - sem necessidade de manutenção`;
                        await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                        setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                      } catch {}
                    }
                  }}
                  className="h-20 flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-emerald-700 font-bold transition"
                  data-testid="btn-diag-picker-ok"
                >
                  <CheckCircle2 className="w-6 h-6" />
                  <span>OK</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDiagItemPickerOpen(false)}
                className="w-full mt-4 py-2 text-sm text-slate-500 hover:text-slate-700 font-medium"
                data-testid="btn-diag-picker-cancelar"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {diagWheelModalOpen && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center" onClick={() => setDiagWheelModalOpen(false)}>
            <div className="bg-white rounded-t-2xl sm:rounded-2xl p-6 w-full max-w-sm shadow-2xl overflow-y-auto max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-3 mb-4">
                {diagWheelModalType === "troca" ? (
                  <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
                    <RefreshCw className="w-5 h-5 text-orange-600" />
                  </div>
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                    <Wrench className="w-5 h-5 text-blue-600" />
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-bold text-slate-800">
                    {diagWheelModalType === "troca" 
                      ? ((diagWheelModalId.includes("-p") || diagWheelModalId.startsWith("catr-") || isQuintaRodaId(diagWheelModalId) || isEletricaId(diagWheelModalId) || isEstruturalId(diagWheelModalId)) ? "Troca de Componente" : "Troca de Pneu")
                      : "Serviço / Ferramenta"}
                  </h3>
                  <p className="text-sm text-slate-500">{getPointHumanLabel(diagWheelModalId, selectedOS?.tipoConjunto)}</p>
                </div>
              </div>

              {diagWheelModalType === "ferramenta" ? (
                <div className="space-y-4">
                  {/* Onde será feito o serviço? */}
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-2">Onde será feito o serviço?</label>
                    <div className="flex flex-wrap gap-2">
                      {(diagWheelModalId.startsWith("catr-")
                        ? ["Catraca", "Spider", "Pistão", "Gancho", "Outros"]
                        : isQuintaRodaId(diagWheelModalId)
                          ? ["Pino-rei", "5ª Roda", "Parafuso de fixação", "Gavião", "Ferradura", "Bala", "Mola", "Gancho", "Outros"]
                          : isEletricaId(diagWheelModalId)
                            ? ["Espiral catraca", "Espiral ABS", "Espiral sistema", "Chicote", "Conector 2 vias", "Conector 5 vias", "Conector 7 vias", "Tomada catraca", "Tomada ABS", "Tomada serviço", "Luz de placa", "Sirene de ré", "Vigia", "Outros"]
                            : isEstruturalId(diagWheelModalId)
                              ? ["Acabamento frontal", "Protetor", "Braço do protetor", "Base de fueiro", "Algema", "Paralama", "Parabarro", "Suporte paralama", "Suporte parabarro", "Parachoque", "Assoalho", "Chassi", "Travessa do chassi", "Mesa 5ª roda", "Malhal", "Placa veículo longo", "Coluna", "Braço do malhal", "Outros"]
                              : isPneumaticaId(diagWheelModalId)
                                ? ["Dreno", "Cuica", "Válvulas", "Bexigão", "Bexiguinha", "Espiral pneumático", "Mangueira de ar", "Outros"]
                                : (diagWheelModalId.includes("-p")
                                  ? ["Rodado", "Cubo", "Tambor", "Conjunto do eixo S", "Prisioneiro de roda", "Junta do cubo", "Outros"]
                                  : ["Estepe", "Roda", "Pneu", "Suporte de estepe", "Outros"])
                      ).map((local) => (
                        <button
                          key={local}
                          onClick={() => { setDiagWheelModalLocal(local); setDiagWheelModalErro(""); }}
                          className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                            diagWheelModalLocal === local ? "bg-blue-600 text-white shadow-md shadow-blue-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {local}
                        </button>
                      ))}
                    </div>
                    {diagWheelModalLocal === "Outros" && (
                      <input
                        type="text"
                        placeholder="Especifique o local..."
                        value={diagWheelModalLocalOutros}
                        onChange={(e) => { setDiagWheelModalLocalOutros(e.target.value); setDiagWheelModalErro(""); }}
                        className="w-full mt-2 h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                      />
                    )}
                  </div>

                  {/* Tempo Estimado */}
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-2">Tempo estimado</label>
                    <div className="grid grid-cols-4 gap-2 mb-3">
                      {[15, 30, 45, 60, 90, 120].map(t => (
                        <button
                          key={t}
                          onClick={() => setDiagWheelModalTempo(`${t}`)}
                          className={`py-2 rounded-xl text-xs font-bold transition-all ${
                            diagWheelModalTempo === `${t}` ? "bg-blue-600 text-white shadow-md shadow-blue-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {t}'
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">Ou insira:</span>
                      <div className="relative flex-1">
                        <input
                          type="time"
                          value={diagWheelModalTempo && !isNaN(parseInt(diagWheelModalTempo)) ? `${String(Math.floor(parseInt(diagWheelModalTempo) / 60)).padStart(2, '0')}:${String(parseInt(diagWheelModalTempo) % 60).padStart(2, '0')}` : ''}
                          onChange={(e) => {
                            const [hours, mins] = e.target.value.split(':').map(Number);
                            const totalMinutos = (hours * 60) + mins;
                            if (totalMinutos >= 0) {
                              setDiagWheelModalTempo(`${totalMinutos}`);
                            }
                          }}
                          className="w-full h-10 pl-8 pr-3 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:ring-2 focus:ring-blue-500"
                        />
                        <Clock className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" />
                      </div>
                      <span className="text-[10px] text-slate-400 font-bold">(HH:MM)</span>
                    </div>
                  </div>

                  {/* Descrição / Observação */}
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-2">Descrição / Observação</label>
                    <textarea
                      placeholder="Detalhes adicionais do item..."
                      value={diagWheelModalObs}
                      onChange={(e) => setDiagWheelModalObs(e.target.value)}
                      className="w-full h-20 p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm resize-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="mb-4">
                    {diagWheelModalType === "troca" && diagWheelModalId.includes("-p") && (
                      <div className="mb-4">
                        <label className="text-xs font-semibold text-slate-600 block mb-2">Componente para troca</label>
                        <div className="flex flex-wrap gap-2">
                          {["Rodado", "Cubo", "Tambor", "Conjunto do eixo S", "Prisioneiro de roda", "Junta do cubo", "Outros"].map((comp) => (
                            <button
                              key={comp}
                              onClick={() => { setDiagWheelModalLocal(comp); if (comp !== "Outros") setDiagWheelModalLocalOutros(""); }}
                              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                                diagWheelModalLocal === comp ? "bg-orange-600 text-white shadow-md shadow-orange-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                              }`}
                            >
                              {comp}
                            </button>
                          ))}
                        </div>
                        {diagWheelModalLocal === "Outros" && (
                          <input type="text" placeholder="Especifique o componente..." value={diagWheelModalLocalOutros}
                            onChange={(e) => { setDiagWheelModalLocalOutros(e.target.value); setDiagWheelModalErro(""); }}
                            className="w-full mt-2 h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                        )}
                      </div>
                    )}
                    {diagWheelModalType === "troca" && (diagWheelModalId.startsWith("catr-") || isQuintaRodaId(diagWheelModalId) || isEletricaId(diagWheelModalId) || isEstruturalId(diagWheelModalId) || isPneumaticaId(diagWheelModalId)) && (
                      <div className="mb-4">
                        <label className="text-xs font-semibold text-slate-600 block mb-2">Componente para troca</label>
                        <div className="flex flex-wrap gap-2">
                          {(isQuintaRodaId(diagWheelModalId) ? ["Pino-rei", "5ª Roda", "Parafuso de fixação", "Gavião", "Ferradura", "Bala", "Mola", "Gancho", "Outros"] : isEletricaId(diagWheelModalId) ? ["Espiral catraca", "Espiral ABS", "Espiral sistema", "Chicote", "Conector 2 vias", "Conector 5 vias", "Conector 7 vias", "Tomada catraca", "Tomada ABS", "Tomada serviço", "Luz de placa", "Sirene de ré", "Vigia", "Outros"] : isEstruturalId(diagWheelModalId) ? getEstruturalComponents(diagWheelModalId) : isPneumaticaId(diagWheelModalId) ? ["Dreno", "Cuica", "Válvulas", "Bexigão", "Bexiguinha", "Espiral pneumático", "Mangueira de ar", "Outros"] : ["Catraca", "Spider", "Pistão", "Gancho", "Outros"]).map((comp) => (
                            <button
                              key={comp}
                              onClick={() => { setDiagWheelModalLocal(comp); if (comp !== "Outros") setDiagWheelModalLocalOutros(""); }}
                              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                                diagWheelModalLocal === comp ? "bg-orange-600 text-white shadow-md shadow-orange-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                              }`}
                            >
                              {comp}
                            </button>
                          ))}
                        </div>
                        {diagWheelModalLocal === "Outros" && (
                          <input type="text" placeholder="Especifique o componente..." value={diagWheelModalLocalOutros}
                            onChange={(e) => { setDiagWheelModalLocalOutros(e.target.value); setDiagWheelModalErro(""); }}
                            className="w-full mt-2 h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                        )}
                      </div>
                    )}
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Tempo estimado</label>
                    <div className="grid grid-cols-4 gap-2 mb-3">
                      {[15, 30, 45, 60, 90, 120].map(t => (
                        <button
                          key={t}
                          onClick={() => setDiagWheelModalTempo(`${t}`)}
                          className={`py-2 rounded-xl text-xs font-bold transition-all ${
                            diagWheelModalTempo === `${t}` ? "bg-orange-500 text-white shadow-md shadow-orange-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {t}'
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">Ou insira:</span>
                      <div className="relative flex-1">
                        <input
                          type="time"
                          value={diagWheelModalTempo && !isNaN(parseInt(diagWheelModalTempo)) ? `${String(Math.floor(parseInt(diagWheelModalTempo) / 60)).padStart(2, '0')}:${String(parseInt(diagWheelModalTempo) % 60).padStart(2, '0')}` : ''}
                          onChange={(e) => {
                            const [hours, mins] = e.target.value.split(':').map(Number);
                            const totalMinutos = (hours * 60) + mins;
                            if (totalMinutos >= 0) {
                              setDiagWheelModalTempo(`${totalMinutos}`);
                            }
                          }}
                          className="w-full h-10 pl-8 pr-3 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:ring-2 focus:ring-orange-500"
                        />
                        <Clock className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" />
                      </div>
                      <span className="text-[10px] text-slate-400 font-bold">(HH:MM)</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Foto diagnóstico */}
              <div className="mt-4">
                <label className="text-xs font-medium text-slate-500 mb-1.5 flex items-center gap-1">
                  <Camera className="w-3 h-3" />
                  Foto do Diagnóstico (opcional)
                </label>
                {diagWheelModalFotoUrl ? (
                  <div className="relative">
                    <img src={diagWheelModalFotoUrl} alt="Foto" className="w-full h-32 object-cover rounded-xl border" />
                    <button onClick={() => setDiagWheelModalFotoUrl("")} className="absolute top-1.5 right-1.5 p-1.5 bg-red-500 text-white rounded-full shadow">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className={`flex items-center gap-2 p-3 bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-slate-100 hover:border-blue-400 transition-colors ${diagWheelModalFotoLoading ? "opacity-50 pointer-events-none" : ""}`}>
                    <Camera className="w-5 h-5 text-slate-400 shrink-0" />
                    <span className="text-sm text-slate-600">{diagWheelModalFotoLoading ? "Enviando..." : "Tirar ou enviar foto"}</span>
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setDiagWheelModalFotoLoading(true);
                        try {
                          const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) });
                          const { uploadURL, objectPath } = await res.json();
                          await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
                          setDiagWheelModalFotoUrl(objectPath);
                        } catch (err) { console.error("Erro upload:", err); }
                        setDiagWheelModalFotoLoading(false);
                      }
                    }} />
                  </label>
                )}
              </div>

              {diagWheelModalErro && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl">
                  <p className="text-sm text-red-600 font-semibold">{diagWheelModalErro}</p>
                </div>
              )}

              {/* OK - Sem Manutenção: disponível para todos os pontos de mapa no diagnóstico */}
              <button
                onClick={async () => {
                  try {
                    const updated = { ...diagWheelActions };
                    updated[diagWheelModalId] = { tipo: "ok", descricao: `${getPointHumanLabel(diagWheelModalId, selectedOS?.tipoConjunto)} OK - sem necessidade de manutenção`, tempo: "", observacao: "" };
                    setDiagWheelActions(updated);
                    const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                    const origDesc = rodasParsed[diagWheelModalId] || `${getPointHumanLabel(diagWheelModalId, selectedOS?.tipoConjunto)}`;
                    const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                    rodasParsed[diagWheelModalId] = `[OK] ${cleanDesc}`;
                    await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                    setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                    const existingItemObj = selectedOS.itens?.find(i => (i.descricao || "").includes(diagWheelModalId)) ?? null;
                    const catOk = diagWheelModalId.startsWith("catr-") ? "catracas" : isQuintaRodaId(diagWheelModalId) ? "quinta_roda" : isEletricaId(diagWheelModalId) ? "eletrica" : isEstruturalId(diagWheelModalId) ? "estrutural" : isPneumaticaId(diagWheelModalId) ? "pneumatica" : "mecanica";
                    if (existingItemObj) {
                      await updateOSItem(selectedOS.id, existingItemObj.id, { acao: "ok", tempoEstimado: 0, item: existingItemObj.item || getPointHumanLabel(diagWheelModalId, selectedOS?.tipoConjunto) || undefined });
                    } else {
                      await createOSItem(selectedOS.id, { categoria: catOk, item: getPointHumanLabel(diagWheelModalId, selectedOS?.tipoConjunto) ?? undefined, descricao: `[${diagWheelModalId}] ${getPointHumanLabel(diagWheelModalId, selectedOS?.tipoConjunto)} OK - sem manutenção`, acao: "ok", tempoEstimado: 0 });
                    }
                    const { data: freshList } = await refetchOS();
                    const freshOS = (freshList as typeof osList | undefined)?.find(o => o.id === selectedOS.id);
                    if (freshOS) setSelectedOS(freshOS);
                  } catch (err) { console.error("Erro ao marcar OK:", err); }
                  setDiagWheelModalOpen(false);
                  setDiagWheelModalFotoUrl("");
                }}
                className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700 text-white font-bold py-3 rounded-xl mb-3"
                data-testid={`btn-diag-map-ok-${diagWheelModalId}`}
              >
                <CheckCircle2 className="w-4 h-4" /> OK - Sem Manutenção
              </button>

              <div className="flex gap-3 mt-0">
                {diagWheelActions[diagWheelModalId] && (
                  <button
                    onClick={async () => {
                      const updated = { ...diagWheelActions };
                      delete updated[diagWheelModalId];
                      setDiagWheelActions(updated);
                      try {
                        const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                        const origDesc = rodasParsed[diagWheelModalId];
                        if (origDesc) {
                          const cleanDesc = origDesc.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "");
                          rodasParsed[diagWheelModalId] = cleanDesc || origDesc;
                          await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                          setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);
                        }
                      } catch {}
                      setDiagWheelModalOpen(false);
                    }}
                    className="py-3 px-4 bg-red-100 text-red-700 rounded-xl text-sm font-bold"
                  >
                    Remover
                  </button>
                )}
                <button
                  onClick={() => { setDiagWheelModalOpen(false); setDiagWheelModalFotoUrl(""); }}
                  className="flex-1 bg-slate-100 text-slate-700 font-bold py-3 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  onClick={async () => {
                    let desc = "";
                    if (diagWheelModalType === "troca") {
                      if (diagWheelModalId.includes("-p") || diagWheelModalId.startsWith("catr-") || isQuintaRodaId(diagWheelModalId) || isEletricaId(diagWheelModalId) || isEstruturalId(diagWheelModalId) || isPneumaticaId(diagWheelModalId)) {
                        if (!diagWheelModalLocal) {
                          setDiagWheelModalErro("Selecione o componente para troca");
                          return;
                        }
                        const compNome = diagWheelModalLocal === "Outros" ? (diagWheelModalLocalOutros.trim() || "Outros") : diagWheelModalLocal;
                        desc = `Troca de ${compNome.toLowerCase()}`;
                      } else {
                        desc = "Troca de pneu";
                      }
                    } else {
                      const local = diagWheelModalLocal === "Outros" ? diagWheelModalLocalOutros : diagWheelModalLocal;
                      if (!local && !diagWheelModalAcao) {
                        setDiagWheelModalErro("Selecione onde será feito e o que será feito");
                        return;
                      }
                      if (!local) {
                        setDiagWheelModalErro("Selecione onde será feito o serviço");
                        return;
                      }
                      if (!diagWheelModalAcao) {
                        setDiagWheelModalErro("Selecione o que será feito (Ajustar ou Soldar)");
                        return;
                      }
                      desc = `${diagWheelModalAcao} - ${local}`;
                    }
                    setDiagWheelModalErro("");

                    const action: WheelActionData = {
                      tipo: diagWheelModalType,
                      descricao: desc,
                      tempo: diagWheelModalTempo,
                      observacao: diagWheelModalObs,
                    };
                    setDiagWheelActions(prev => ({ ...prev, [diagWheelModalId]: action }));
                    try {
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOS.rodas || "{}"); } catch { return {}; } })();
                      const origDesc = rodasParsed[diagWheelModalId]?.replace(/^\[(OK|TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "") || "";
                      const prefix = diagWheelModalType === "troca" ? "[TROCA]" : "[FERRAMENTA]";
                      const obsSuffix = diagWheelModalObs ? ` | Obs: ${diagWheelModalObs}` : (origDesc ? ` | Obs: ${origDesc}` : "");
                      rodasParsed[diagWheelModalId] = `${prefix} ${desc} | Tempo: ${diagWheelModalTempo}min${obsSuffix}`;
                      await updateOS(selectedOS.id, { rodas: JSON.stringify(rodasParsed) });
                      setSelectedOS(prev => prev ? { ...prev, rodas: JSON.stringify(rodasParsed) } : prev);

                      // Para rodas (borracharia/estepe): se existir OSItem criado na abertura, atualiza acao/tempo
                      if (isWheelId(diagWheelModalId)) {
                        const existingWheelItem = selectedOS.itens?.find(i => (i.descricao || "").includes(diagWheelModalId)) ?? null;
                        if (existingWheelItem) {
                          const acaoWheel = diagWheelModalType === "troca" ? "trocar" : "ajustar";
                          await updateOSItem(selectedOS.id, existingWheelItem.id, {
                            acao: acaoWheel,
                            tempoEstimado: parseInt(diagWheelModalTempo || "0") || 30,
                            item: existingWheelItem.item ?? "Roda",
                            ...(diagWheelModalFotoUrl ? { fotoDiagnostico: diagWheelModalFotoUrl } : {}),
                          });
                          const { data: freshList } = await refetchOS();
                          const freshOS = (freshList as typeof osList | undefined)?.find(o => o.id === selectedOS.id);
                          if (freshOS) setSelectedOS(freshOS);
                        }
                      }

                      // Para pontos de mapa (mecânica/catracas/elétrica/etc): garante OSItem executável
                      if (!isWheelId(diagWheelModalId)) {
                        const categoria = diagWheelModalId.startsWith("catr-") ? "catracas" : isQuintaRodaId(diagWheelModalId) ? "quinta_roda" : isEletricaId(diagWheelModalId) ? "eletrica" : isEstruturalId(diagWheelModalId) ? "estrutural" : isPneumaticaId(diagWheelModalId) ? "pneumatica" : (diagWheelModalId.includes("-p") ? "mecanica" : "mecanica");
                        const existingItemObj = selectedOS.itens?.find(i => (i.descricao || "").includes(diagWheelModalId)) ?? null;
                        const acaoCalc = diagWheelModalType === "troca" ? "trocar" : (diagWheelModalAcao || "ajustar").toLowerCase();
                        if (!existingItemObj) {
                          await createOSItem(selectedOS.id, {
                            categoria,
                            item: getPointHumanLabel(diagWheelModalId, selectedOS?.tipoConjunto) ?? undefined,
                            descricao: `${getPointHumanLabel(diagWheelModalId, selectedOS?.tipoConjunto) ?? diagWheelModalId} ${diagWheelModalId}: ${desc}`,
                            acao: acaoCalc,
                            tempoEstimado: parseInt(diagWheelModalTempo || "0") || 30,
                            inicioTimer: Date.now(),
                            ...(diagWheelModalFotoUrl ? { fotoDiagnostico: diagWheelModalFotoUrl } : {}),
                          });
                          const { data: freshList } = await refetchOS();
                          const freshOS = (freshList as typeof osList | undefined)?.find(o => o.id === selectedOS.id);
                          if (freshOS) setSelectedOS(freshOS);
                        } else {
                          // Atualiza acao, tempo e item no existente (pode ter sido criado sem esses campos)
                          await updateOSItem(selectedOS.id, existingItemObj.id, {
                            acao: acaoCalc,
                            tempoEstimado: parseInt(diagWheelModalTempo || "0") || 30,
                            item: getPointHumanLabel(diagWheelModalId, selectedOS?.tipoConjunto ?? undefined) ?? existingItemObj.item,
                            ...(diagWheelModalFotoUrl ? { fotoDiagnostico: diagWheelModalFotoUrl } : {}),
                          });
                          const { data: freshList } = await refetchOS();
                          const freshOS = (freshList as typeof osList | undefined)?.find(o => o.id === selectedOS.id);
                          if (freshOS) setSelectedOS(freshOS);
                        }
                      }
                    } catch (err) {
                      console.error("Erro ao salvar ação:", err);
                    }
                    setDiagWheelModalOpen(false);
                    setDiagWheelModalFotoUrl("");
                  }}
                  className={`flex-1 font-bold py-3 rounded-xl text-white shadow-lg ${
                    diagWheelModalType === "troca" ? "bg-orange-500 shadow-orange-500/30" : "bg-blue-500 shadow-blue-500/30"
                  }`}
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // MANUTENÇÃO LOGIN
  if (step === "manutencao_login") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => { setManutSenha(""); setManutSenhaValida(false); setManutSenhaErro(""); setManutPendingOS(null); setStep("manutencao_lista"); }} title="Manutenção" />

        <div className="flex-1 flex flex-col justify-center p-6">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Wrench className="w-10 h-10 text-amber-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">Área do Técnico</h2>
            <p className="text-slate-500">Acesso por PIN para execução</p>
          </div>

          <div className="space-y-4 max-w-sm mx-auto w-full">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">PIN de Acesso</label>
              <div className="flex gap-2">
                <Input 
                  type="password"
                  placeholder="4 dígitos"
                  maxLength={4}
                  value={manutSenha}
                  onChange={(e) => { 
                    setManutSenha(e.target.value.replace(/\D/g, '').slice(0, 4)); 
                    setManutSenhaValida(false);
                    setManutSenhaErro("");
                  }}
                  className="h-14 text-lg bg-slate-50 border-slate-200 rounded-xl tracking-widest flex-1"
                />
                <button
                  onClick={handleValidarSenhaManut}
                  disabled={manutSenha.length !== 4}
                  className={`px-6 rounded-xl font-bold transition-all ${
                    manutSenhaValida 
                      ? "bg-emerald-500 text-white" 
                      : "bg-slate-200 text-slate-600 disabled:opacity-50"
                  }`}
                >
                  {manutSenhaValida ? "OK" : "Validar"}
                </button>
              </div>
            </div>

            {manutSenhaValida && manutUser && (
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex items-center gap-3">
                <div className="bg-emerald-100 p-2 rounded-full">
                  <User className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-emerald-600 font-bold uppercase">Bem-vindo</p>
                  <p className="font-bold text-slate-800">{manutUser.nome}</p>
                </div>
              </div>
            )}

            {manutSenhaErro && (
              <p className="text-red-500 font-semibold text-sm text-center">{manutSenhaErro}</p>
            )}

            <button
              onClick={async () => {
                if (!manutSenhaValida) return;
                if (manutPendingOS) {
                  const os = manutPendingOS;
                  setManutPendingOS(null);
                  await handleAssumirOS(os);
                } else {
                  setStep("manutencao_lista");
                }
              }}
              disabled={!manutSenhaValida}
              className="w-full mt-6 bg-gradient-to-r from-amber-500 to-amber-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold text-lg py-4 px-6 rounded-xl shadow-lg shadow-amber-500/30 disabled:shadow-none transition-all"
            >
              {manutPendingOS ? "Entrar na OS" : "Entrar no Painel"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // MANUTENÇÃO LISTA com abas
  if (step === "manutencao_lista") {
    // Lógica de separação por abas:
    // - Em Manutenção: OS com itens executáveis (nem todos aguardando peça)
    // - Aguardando Peça: OS onde TODOS os itens restantes estão aguardando peça
    // - Aguardando Aprovação: OS no status aguardando_aprovacao

    // Inclui OS com status "manutencao" E "aguardando_peca" (status no nível da OS)
    const baseManutOS = osList.filter(os => os.status === "manutencao" || os.status === "aguardando_peca");

    const osEmManutencao = baseManutOS.filter(os => {
      // OS com status aguardando_peca não aparece em "Em Manutenção"
      if (os.status === "aguardando_peca") return false;
      const itensNaoExecutados = os.itens.filter(i => !i.executado);
      if (os.itens.length === 0) return true;
      if (itensNaoExecutados.length === 0) return false;
      return itensNaoExecutados.some(i => !i.aguardandoPeca && !i.aguardandoAprovacao);
    });

    const osAguardandoPeca = baseManutOS.filter(os => {
      // OS com status aguardando_peca sempre aparece
      if (os.status === "aguardando_peca") return true;
      const itensNaoExecutados = os.itens.filter(i => !i.executado);
      if (itensNaoExecutados.length === 0) return false;
      return itensNaoExecutados.some(i => i.aguardandoPeca);
    });

    const osAguardandoAprovacao = baseManutOS.filter(os => {
      const itensNaoExecutados = os.itens.filter(i => !i.executado);
      if (itensNaoExecutados.length === 0) return false;
      return itensNaoExecutados.some(i => i.aguardandoAprovacao);
    });

    const abaAtual = manutListaAba;
    const osParaMostrar = abaAtual === "em_manutencao" ? osEmManutencao : 
                          abaAtual === "aguardando_peca" ? osAguardandoPeca : 
                          osAguardandoAprovacao;

    const renderOSCard = (os: OS, borderColor: string) => {
      const itensRestantes = os.itens.filter(i => !i.executado && !isSupersededItem(i, os.itens)).length;
      return (
        <Card 
          key={os.id} 
          className={`p-4 bg-white shadow-sm hover:shadow-md transition-shadow cursor-pointer border-l-4 ${borderColor}`}
          onClick={() => {
            if (abaAtual === "aguardando_aprovacao") { setSelectedOSAprovacao(os); return; }
            setManutPendingOS(os);
            setManutSenha(""); setManutSenhaValida(false); setManutSenhaErro("");
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <div className="bg-slate-100 rounded-lg p-2">
                <Truck className="w-5 h-5 text-slate-600" />
              </div>
              <div>
                <span className="font-bold text-xl text-slate-800">{os.placa}</span>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{os.empresa}</span>
                  <span>•</span>
                  <span>{os.conjunto}</span>
                </div>
              </div>
            </div>
            <Badge className="bg-amber-100 text-amber-700 border-0">#{os.numero}</Badge>
          </div>

          <div className="mt-3 space-y-1">
            {os.itens.filter(i => !i.executado && !isSupersededItem(i, os.itens)).slice(0, 3).map(item => (
              <div key={item.id} className={`flex items-center gap-2 text-[11px] px-2 py-1 rounded border ${item.aguardandoAprovacao ? 'bg-purple-50 border-purple-100' : item.aguardandoPeca ? 'bg-amber-50 border-amber-100' : 'bg-slate-50 border-slate-100'}`}>
                <div className={`w-1.5 h-1.5 rounded-full ${item.aguardandoAprovacao ? 'bg-purple-500' : item.aguardandoPeca ? 'bg-amber-500' : 'bg-amber-400'}`} />
                <span className="font-bold text-slate-600 uppercase">
                  {CATEGORIAS.find(c => c.id === item.categoria)?.label}:
                </span>
                <span className="text-slate-500 truncate">{item.descricao?.startsWith("[OUTROS]") ? item.descricao.replace(/^\[OUTROS\]\s*/, "") : item.descricao}</span>
                {item.aguardandoAprovacao && <ShieldCheck className="w-3 h-3 text-purple-600 ml-auto" />}
                {item.aguardandoPeca && !item.aguardandoAprovacao && <Package className="w-3 h-3 text-amber-600 ml-auto" />}
              </div>
            ))}
            {os.itens.filter(i => !i.executado && !isSupersededItem(i, os.itens)).length > 3 && (
              <p className="text-[10px] text-slate-400 font-medium pl-1">
                + {os.itens.filter(i => !i.executado && !isSupersededItem(i, os.itens)).length - 3} outros itens...
              </p>
            )}
          </div>

          <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Wrench className="w-4 h-4" />
              <span>{itensRestantes} {itensRestantes === 1 ? 'item pendente' : 'itens pendentes'}</span>
            </div>
            {os.responsavelManutencaoNome && (
              <Badge variant="outline" className="text-xs">{os.responsavelManutencaoNome}</Badge>
            )}
          </div>
        </Card>
      );
    };

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <Header showBack onBack={() => goHome()} title="Manutenção" />

        <div className="bg-amber-50 p-4 border-b border-amber-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-500 rounded-full flex items-center justify-center text-white">
              <User className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm text-amber-600">Técnico</p>
              <p className="font-bold text-amber-800">{manutUser?.nome}</p>
            </div>
          </div>
        </div>

        {/* Abas - Responsivas para mobile */}
        <div className="bg-white border-b flex overflow-x-auto">
          <button
            onClick={() => setManutListaAba("em_manutencao")}
            className={`flex-1 min-w-0 py-2.5 px-1 transition-colors ${abaAtual === "em_manutencao" ? 'text-amber-600 border-b-2 border-amber-500 bg-amber-50' : 'text-slate-500'}`}
          >
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1">
                <Wrench className="w-4 h-4" />
                <span className="w-5 h-5 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">{osEmManutencao.length}</span>
              </div>
              <span className="text-[10px] font-bold truncate">Manutenção</span>
            </div>
          </button>
          <button
            onClick={() => setManutListaAba("aguardando_peca")}
            className={`flex-1 min-w-0 py-2.5 px-1 transition-colors ${abaAtual === "aguardando_peca" ? 'text-orange-600 border-b-2 border-orange-500 bg-orange-50' : 'text-slate-500'}`}
          >
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1">
                <Package className="w-4 h-4" />
                <span className="w-5 h-5 rounded-full bg-orange-500 text-white text-[10px] font-bold flex items-center justify-center">{osAguardandoPeca.length}</span>
              </div>
              <span className="text-[10px] font-bold truncate">Peça</span>
            </div>
          </button>
          <button
            onClick={() => setManutListaAba("aguardando_aprovacao")}
            className={`flex-1 min-w-0 py-2.5 px-1 transition-colors ${abaAtual === "aguardando_aprovacao" ? 'text-purple-600 border-b-2 border-purple-500 bg-purple-50' : 'text-slate-500'}`}
          >
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1">
                <ThumbsUp className="w-4 h-4" />
                <span className="w-5 h-5 rounded-full bg-purple-500 text-white text-[10px] font-bold flex items-center justify-center">{osAguardandoAprovacao.length}</span>
              </div>
              <span className="text-[10px] font-bold truncate">Aprovação</span>
            </div>
          </button>
        </div>

        <div className="p-4 space-y-3">
          {osLoading ? (
            <div className="text-center py-12">
              <RefreshCw className="w-12 h-12 text-amber-400 mx-auto mb-4 animate-spin" />
              <p className="text-slate-500">Carregando ordens de serviço...</p>
            </div>
          ) : osParaMostrar.length === 0 ? (
            <div className="text-center py-12">
              {abaAtual === "em_manutencao" && (
                <>
                  <CheckCircle2 className="w-16 h-16 text-emerald-400 mx-auto mb-4" />
                  <h3 className="text-lg font-bold text-slate-700">Sem OS para manutenção!</h3>
                  <p className="text-slate-500">Aguarde novas ordens do diagnóstico</p>
                </>
              )}
              {abaAtual === "aguardando_peca" && (
                <>
                  <Package className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-lg font-bold text-slate-700">Nenhuma OS aguardando peça</h3>
                  <p className="text-slate-500">Todas as peças foram recebidas</p>
                </>
              )}
              {abaAtual === "aguardando_aprovacao" && (
                <>
                  <ThumbsUp className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-lg font-bold text-slate-700">Nenhuma OS aguardando aprovação</h3>
                  <p className="text-slate-500">Não há OS pendentes de aprovação</p>
                </>
              )}
            </div>
          ) : (
            osParaMostrar.map(os => renderOSCard(
              os, 
              abaAtual === "em_manutencao" ? "border-l-amber-500" : 
              abaAtual === "aguardando_peca" ? "border-l-orange-500" : 
              "border-l-purple-500"
            ))
          )}
        </div>

        {/* Modal de Aprovação */}
        {selectedOSAprovacao && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
            <div className="bg-white w-full sm:max-w-lg sm:rounded-2xl h-auto max-h-[85vh] flex flex-col shadow-2xl animate-in slide-in-from-bottom duration-300 rounded-t-2xl sm:rounded-2xl">
              <div className="p-4 border-b flex items-center justify-between bg-purple-50 rounded-t-2xl sm:rounded-t-2xl">
                <div>
                  <h3 className="text-xl font-bold text-slate-800">Aprovar OS #{selectedOSAprovacao.numero}</h3>
                  <p className="text-sm text-slate-500">{selectedOSAprovacao.placa} • {selectedOSAprovacao.empresa}</p>
                </div>
                <button 
                  onClick={() => setSelectedOSAprovacao(null)}
                  className="p-2 bg-slate-200 text-slate-600 rounded-full hover:bg-slate-300 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Itens da OS */}
                <div>
                  <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Itens Pendentes</h4>
                  <div className="space-y-2">
                    {selectedOSAprovacao.itens.filter(i => !i.executado).map(item => {
                      const cat = CATEGORIAS.find(c => c.id === item.categoria);
                      return (
                        <div key={item.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase">{cat?.label}</span>
                            {item.acao && (
                              <Badge className={`text-[9px] border-0 ${
                                item.acao === "ajustar" ? "bg-blue-100 text-blue-700" :
                                item.acao === "soldar" ? "bg-orange-100 text-orange-700" :
                                "bg-red-100 text-red-700"
                              }`}>
                                {item.acao === "ajustar" ? "Ajustar" : item.acao === "soldar" ? "Soldar" : "Trocar"}
                              </Badge>
                            )}
                          </div>
                          <p className="font-bold text-slate-800 text-sm">{item.descricao?.startsWith("[OUTROS]") ? item.descricao.replace(/^\[OUTROS\]\s*/, "") : item.descricao}</p>
                          {item.item && (
                            <p className="text-xs text-slate-500 mt-1">Local: {item.item === "Outros" ? item.descricaoCustom : item.item}</p>
                          )}
                          {item.observacao && (
                            <p className="text-xs text-slate-600 mt-2 italic bg-white p-2 rounded-lg border">"{item.observacao}"</p>
                          )}
                        </div>
                      );
                    })}
                    {selectedOSAprovacao.itens.filter(i => i.executado).length > 0 && (
                      <div className="pt-2 border-t">
                        <p className="text-xs text-emerald-600 font-bold">
                          {selectedOSAprovacao.itens.filter(i => i.executado).length} item(ns) já executado(s)
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Info do solicitante */}
                {selectedOSAprovacao.responsavelManutencaoNome && (
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                    <p className="text-xs text-amber-600 font-bold uppercase mb-1">Solicitado por</p>
                    <p className="font-bold text-amber-800">{selectedOSAprovacao.responsavelManutencaoNome}</p>
                  </div>
                )}
              </div>

              <div className="p-4 bg-slate-50 border-t space-y-2 rounded-b-2xl">
                <button
                  onClick={() => handleAprovarOS(selectedOSAprovacao.id)}
                  disabled={isProcessing}
                  className={`w-full py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                  Aprovar e Retornar para Manutenção
                </button>
                <button
                  onClick={() => setSelectedOSAprovacao(null)}
                  className="w-full py-3 bg-slate-200 text-slate-700 rounded-xl font-bold text-sm"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal PIN de Manutenção */}
        {manutPendingOS && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => { setManutPendingOS(null); setManutSenha(""); setManutSenhaValida(false); setManutSenhaErro(""); }}>
            <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 animate-in fade-in zoom-in duration-200" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-center mb-4">
                <div className="w-[200px] h-[90px] bg-white border-[3px] border-slate-800 rounded-lg shadow-lg relative overflow-hidden flex flex-col">
                  <div className="w-full h-[24px] bg-[#003399] flex items-center justify-center">
                    <span className="text-white text-[10px] font-bold tracking-wider">BRASIL</span>
                  </div>
                  <div className="flex-1 flex items-center justify-center">
                    <span className="text-3xl font-black text-slate-900 tracking-wider">{manutPendingOS.placa}</span>
                  </div>
                </div>
              </div>
              <div className="text-center mb-4">
                <p className="text-sm text-slate-500 mb-1">OS #{manutPendingOS.numero} • {manutPendingOS.conjunto}</p>
                <p className="text-sm text-slate-500">{manutPendingOS.empresa}</p>
              </div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">PIN de Acesso</label>
              <div className="flex gap-2 mb-2">
                <Input
                  type="password"
                  placeholder="4 dígitos"
                  maxLength={4}
                  value={manutSenha}
                  onChange={(e) => { setManutSenha(e.target.value.replace(/\D/g, '').slice(0, 4)); setManutSenhaValida(false); setManutSenhaErro(""); }}
                  className="h-12 text-lg bg-slate-50 border-slate-200 rounded-xl tracking-widest flex-1"
                  data-testid="input-manut-senha-modal"
                  autoFocus
                />
                <button
                  onClick={handleValidarSenhaManut}
                  disabled={manutSenha.length !== 4}
                  className={`px-5 rounded-xl font-bold transition-all ${manutSenhaValida ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-600 disabled:opacity-50"}`}
                  data-testid="btn-manut-validar-modal"
                >
                  {manutSenhaValida ? "OK" : "Validar"}
                </button>
              </div>
              {manutSenhaValida && manutUser && (
                <p className="text-xs text-emerald-600 font-bold mb-2">Bem-vindo, {manutUser.nome}</p>
              )}
              {manutSenhaErro && (
                <p className="text-xs text-red-500 font-semibold mb-2">{manutSenhaErro}</p>
              )}
              <div className="flex gap-3 mt-4">
                <button
                  onClick={() => { setManutPendingOS(null); setManutSenha(""); setManutSenhaValida(false); setManutSenhaErro(""); }}
                  className="flex-1 py-3 px-4 rounded-xl border-2 border-slate-300 text-slate-600 font-bold hover:bg-slate-50 transition-colors"
                  data-testid="btn-manut-cancelar-modal"
                >
                  Cancelar
                </button>
                <button
                  onClick={async () => {
                    if (!manutPendingOS || !manutSenhaValida) return;
                    const os = manutPendingOS;
                    setManutPendingOS(null);
                    await handleAssumirOS(os);
                  }}
                  disabled={!manutSenhaValida}
                  className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold shadow-lg shadow-amber-500/30 disabled:shadow-none transition-all"
                  data-testid="btn-manut-entrar-modal"
                >
                  Entrar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // MANUTENÇÃO DETALHE
  if (step === "manutencao_detalhe" && selectedOSManut) {
    const dedupedManutHeader = deduplicateItemsByPoint(selectedOSManut.itens);
    const itensRestantes = dedupedManutHeader.filter(i => !i.executado && !isSupersededItem(i, dedupedManutHeader)).length;
    const tempoTotal = selectedOSManut.itens.reduce((sum, item) => sum + (item.tempoEstimado || 0), 0);
    const tempoHoras = Math.floor(tempoTotal / 60);
    const tempoMinutos = tempoTotal % 60;

    return (
      <div className="bg-slate-100 pb-64">
        <Header showBack onBack={() => { setSelectedOSManut(null); setShowManutAddItemForm(false); setManutEditingItemId(null); setManutObsItemId(null); setStep("manutencao_lista"); }} title={`OS #${selectedOSManut.numero}`} />

        {/* OS Info Header */}
        <div className="sticky top-[56px] sm:top-[68px] z-40 bg-white border-b shadow-md">
          <div className="px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {selectedOSManut.placa && (
                  <div className="w-[110px] h-[50px] bg-white border-2 border-slate-800 rounded-md shadow-sm relative overflow-hidden flex flex-col">
                    <div className="w-full h-[14px] bg-[#003399] flex items-center justify-center">
                      <span className="text-[6px] font-black text-white uppercase tracking-tighter">SR1</span>
                    </div>
                    <div className="flex-1 flex items-center justify-center px-1">
                      <span className="text-lg font-black text-slate-900 tracking-tighter uppercase font-mono">{selectedOSManut.placa}</span>
                    </div>
                  </div>
                )}
                {selectedOSManut.placa2 && (
                  <div className="w-[110px] h-[50px] bg-white border-2 border-slate-800 rounded-md shadow-sm relative overflow-hidden flex flex-col">
                    <div className="w-full h-[14px] bg-[#003399] flex items-center justify-center">
                      <span className="text-[6px] font-black text-white uppercase tracking-tighter">SR2</span>
                    </div>
                    <div className="flex-1 flex items-center justify-center px-1">
                      <span className="text-lg font-black text-slate-900 tracking-tighter uppercase font-mono">{selectedOSManut.placa2}</span>
                    </div>
                  </div>
                )}
                {selectedOSManut.tipoConjunto === "tritrem" && selectedOSManut.placa3 && (
                  <div className="w-[110px] h-[50px] bg-white border-2 border-slate-800 rounded-md shadow-sm relative overflow-hidden flex flex-col">
                    <div className="w-full h-[14px] bg-[#003399] flex items-center justify-center">
                      <span className="text-[6px] font-black text-white uppercase tracking-tighter">SR3</span>
                    </div>
                    <div className="flex-1 flex items-center justify-center px-1">
                      <span className="text-lg font-black text-slate-900 tracking-tighter uppercase font-mono">{selectedOSManut.placa3}</span>
                    </div>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {selectedOSManut.itens.some(i => !i.executado && i.observacaoQualidade) && (
                  <Badge className="bg-red-100 text-red-700 border-0 text-xs">↩ {selectedOSManut.itens.filter(i => !i.executado && i.observacaoQualidade).length} retrabalho</Badge>
                )}
                <Badge className="bg-amber-100 text-amber-700 border-0 text-xs">{itensRestantes} restante(s)</Badge>
                <ManutTotalTimer os={selectedOSManut} />
              </div>
            </div>
          </div>
          {/* Category tabs */}
          <div className="px-4 pb-3 flex gap-2 overflow-x-auto border-t border-slate-100 pt-3">
            {([
              { id: "borracharia", label: "Borracharia", icon: CircleDot },
              { id: "mecanica", label: "Mecânica", icon: Cog },
              { id: "catracas", label: "Catracas", icon: CatracaIcon },
              { id: "quinta_roda", label: "5ª Roda", icon: QuintaRodaIcon },
              { id: "eletrica", label: "Elétrica", icon: Zap },
              { id: "estrutural", label: "Estrutural", icon: Layers },
              { id: "pneumatica", label: "Pneumática", icon: Wind },
            ] as { id: string; label: string; icon: React.ElementType }[]).map(c => {
              const itensCat = selectedOSManut.itens.filter(i => i.categoria === c.id && !i.descricao?.startsWith("[OUTROS]"));
              const diagnosed = itensCat.filter(i => !!i.acao && i.acao !== "").length;
              const pendentes = itensCat.filter(i => i.acao !== "ok" && !i.executado).length;
              const hasItensOrPoints = itensCat.length > 0;
              const status = deriveCatStatus({ hasItensOrPoints, totalSlots: itensCat.length, diagnosed, pendingExecution: pendentes });
              const isActive = manutActiveMapCat === c.id;
              const Icon = c.icon;
              return (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onClick={() => setManutActiveMapCat(isActive ? null : c.id)}
                  className={`p-3 rounded-xl transition-all flex items-center justify-center shrink-0 ${getCatIconStyle(c.id, status, isActive)}`}
                  data-testid={`btn-manut-cat-sticky-${c.id}`}
                >
                  <Icon className="w-6 h-6" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Mapas de Manutenção com ícones de processo */}
        {selectedOSManut.tipoConjunto && (selectedOSManut.rodas || selectedOSManut.itens.some(i => i.categoria === "estrutural" || i.categoria === "eletrica" || i.categoria === "catracas" || i.categoria === "quinta_roda" || i.categoria === "pneumatica" || i.categoria === "borracharia" || i.categoria === "mecanica") || selectedOSManut.itens.some(i => !i.executado && i.acao !== "ok")) && (() => {
          try {
            const rodasObj: Record<string, string> = (() => {
              const parsed: Record<string, string> = (() => { try { return JSON.parse(selectedOSManut.rodas || "{}"); } catch { return {}; } })();
              if (!Object.keys(parsed).some(k => k.startsWith("est-"))) {
                selectedOSManut.itens.filter(i => i.categoria === "estrutural").forEach(item => {
                  const match = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/);
                  if (match) parsed[match[1]] = match[2];
                });
              }
              if (!Object.keys(parsed).some(k => k.startsWith("ele-"))) {
                selectedOSManut.itens.filter(i => i.categoria === "eletrica").forEach(item => {
                  const match = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/);
                  if (match) parsed[match[1]] = match[2];
                });
              }
              selectedOSManut.itens.filter(i => i.categoria === "pneumatica" && !i.descricao?.startsWith("[OUTROS]")).forEach(item => {
                const match = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/);
                if (match && !parsed[match[1]]) parsed[match[1]] = match[2];
              });
              return parsed;
            })();
            const manutStatusMap: Record<string, ManutWheelStatus> = {};
            Object.entries(rodasObj).forEach(([wheelKey, wheelDesc]) => {
              const descStr = wheelDesc as string;
              if (!descStr.startsWith("[TROCA]") && !descStr.startsWith("[FERRAMENTA]") && !descStr.startsWith("[OK]")) return;
              const diagDesc = descStr.replace(/^\[(TROCA|FERRAMENTA|OK)\]\s*/, "").replace(/\s*\|.*$/, "").trim();
              const matchedItem = findManutItemForWheel(selectedOSManut.itens, wheelKey, diagDesc);
              manutStatusMap[wheelKey] = {
                itemId: matchedItem?.id || 0,
                aguardandoPeca: matchedItem?.aguardandoPeca || false,
                pecaSolicitada: matchedItem?.pecaSolicitada || "",
                aguardandoAprovacao: matchedItem?.aguardandoAprovacao || false,
                executado: matchedItem?.executado || false,
                descricao: diagDesc,
                tempo: matchedItem?.tempoEstimado ? `${matchedItem.tempoEstimado}` : "",
                tipo: matchedItem?.acao || "",
                inicioTimer: matchedItem?.inicioTimer ?? null,
                tempoEstimado: matchedItem?.tempoEstimado ?? null,
              };
            });

            // Detectar se é ciclo de retrabalho (veio da qualidade com itens rejeitados)
            const isRetrabalhoManut = selectedOSManut.itens.some(i => !i.executado && i.observacaoQualidade);
            // Itens pendentes: em retrabalho só os rejeitados; caso contrário todos não executados e não OK
            const dedupedItensManut = deduplicateItemsByPoint(selectedOSManut.itens);
            const itensVisiveis = isRetrabalhoManut
              ? selectedOSManut.itens.filter(i => !i.executado && !!i.observacaoQualidade)
              : dedupedItensManut.filter(i => !i.executado && i.acao !== "ok" && !isSupersededItem(i, dedupedItensManut));
            // IDs de itens que já aparecem nos mapas (via manutStatusMap)
            const mappedItemIds = new Set(
              Object.values(manutStatusMap).map(ms => ms.itemId).filter(id => id > 0)
            );
            // Categorias que possuem seção de mapa própria — itens dessas categorias
            // não devem aparecer em "Itens Adicionais", apenas no mapa da categoria.
            const manutMapCatSet = new Set(["borracharia", "mecanica", "catracas", "quinta_roda", "eletrica", "estrutural", "pneumatica"]);
            const isItemDoMapa = (item: OSItem) => manutMapCatSet.has(item.categoria) && !item.descricao?.startsWith("[OUTROS]");
            // Filtrar rodasObj para mostrar apenas pontos dos itens visíveis
            const rodasObjFinal: Record<string, string> = (() => {
              if (!isRetrabalhoManut) return rodasObj;
              const filtered: Record<string, string> = {};
              Object.entries(rodasObj).forEach(([k, v]) => {
                const vStr = v as string;
                // Entradas OK sempre excluídas no retrabalho
                if (vStr.startsWith("[OK]")) return;
                const descStr = vStr.replace(/^\[(TROCA|FERRAMENTA)\]\s*/, "").replace(/\s*\|.*$/, "").trim();
                const hasMatch = itensVisiveis.some(item => {
                  return item.descricao?.includes(k) || item.descricao?.trim() === descStr;
                });
                if (hasMatch) filtered[k] = v;
              });
              return filtered;
            })();

            const hasBorrachariaRodas = Object.keys(rodasObjFinal).some(k => (k.startsWith("cavalo-e") || (k.startsWith("sr") && k.includes("-e")) || k.endsWith("-estepe")));
            const hasMechPoints = Object.keys(rodasObjFinal).some(k => k.includes("-p") && !k.startsWith("est-") && !k.startsWith("pneu-"));
            const hasCatracasPoints = Object.keys(rodasObjFinal).some(k => k.startsWith("catr-"));
            const hasQuintaRodaPoints = Object.keys(rodasObjFinal).some(k => k.startsWith("qr-"));
            const hasEletricaPoints = Object.keys(rodasObjFinal).some(k => k.startsWith("ele-"));
            const hasEstruturalPoints = Object.keys(rodasObjFinal).some(k => k.startsWith("est-"));
            const hasPneumaticaPoints = Object.keys(rodasObjFinal).some(k => k.startsWith("pneu-"));

            const handleMapInfo = (wId: string) => {
              setManutMapInfoWheelId(wId);
              setManutMapInfoOpen(true);
            };
            const handleMapPackage = (wId: string) => {
              const ms = manutStatusMap[wId];
              if (!ms || !ms.itemId || ms.tipo === "ok") return;
              if (ms.aguardandoPeca) {
                handleUpdateItemPeca(selectedOSManut.id, ms.itemId, false);
              } else {
                setManutPecaItemId(ms.itemId);
                setManutPecaText("");
              }
            };
            const handleMapApproval = (wId: string) => {
              const ms = manutStatusMap[wId];
              if (!ms || !ms.itemId || ms.tipo === "ok") return;
              if (ms.aguardandoAprovacao) {
                handleUpdateItemAprovacao(selectedOSManut.id, ms.itemId, false);
              } else {
                setManutAprovacaoItemId(ms.itemId);
                setManutAprovacaoText("");
              }
            };
            const handleMapComplete = (wId: string) => {
              const ms = manutStatusMap[wId];
              if (!ms || ms.executado || ms.tipo === "ok") return;
              setManutMapCompleteWheelId(wId);
              setManutMapCompleteObs("");
              setManutMapCompleteOpen(true);
            };

            const placasObj = {
              sr1: selectedOSManut.placa || "",
              sr2: selectedOSManut.placa2 || "",
              sr3: selectedOSManut.tipoConjunto === "tritrem" ? (selectedOSManut.placa3 || "") : undefined,
            };

            const manutCats = [
              { id: "borracharia", label: "Borracharia", icon: CircleDot, available: hasBorrachariaRodas, cat: "borracharia" },
              { id: "mecanica", label: "Mecânica", icon: Cog, available: hasMechPoints, cat: "mecanica" },
              { id: "catracas", label: "Catracas", icon: CatracaIcon, available: hasCatracasPoints, cat: "catracas" },
              { id: "quinta_roda", label: "5ª Roda", icon: QuintaRodaIcon, available: hasQuintaRodaPoints, cat: "quinta_roda" },
              { id: "eletrica", label: "Elétrica", icon: Zap, available: hasEletricaPoints, cat: "eletrica" },
              { id: "estrutural", label: "Estrutural", icon: Layers, available: hasEstruturalPoints, cat: "estrutural" },
              { id: "pneumatica", label: "Pneumática", icon: Wind, available: hasPneumaticaPoints, cat: "pneumatica" },
            ];
            return (
              <>
                {hasBorrachariaRodas && manutActiveMapCat === "borracharia" && (
                  <div className="px-4 pt-4">
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                      <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                        Mapa de Borracharia
                      </h4>
                      <TruckBorrachariaMap
                        tipo={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                        rodas={rodasObjFinal}
                        placas={placasObj}
                        showIcons={false}
                        iconMode="manutencao"
                        manutStatus={manutStatusMap}
                        wheelActions={diagWheelActions}
                        onWheelClick={(wId: string) => { setManutItemPickerId(wId); setManutItemPickerOpen(true); }}
                        onWheelClear={() => {}}
                        onInfoClick={handleMapInfo}
                        onPackageClick={handleMapPackage}
                        onApprovalClick={handleMapApproval}
                        onCompleteClick={handleMapComplete}
                        onTrocaClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("troca");
                          setManutMapActionDesc("Troca de pneu");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onWrenchClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("ferramenta");
                          setManutMapActionDesc("");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onOkClick={async (wId) => {
                          const ms = manutStatusMap[wId];
                          if (ms && ms.itemId && ms.tipo !== "ok") {
                            setManutReclassOkItemId(ms.itemId);
                            setManutReclassOkItemName(ms.descricao || getMapLabel(wId));
                            setManutReclassOkOpen(true);
                            return;
                          }
                          const lbl = getMapLabel(wId);
                          try {
                            await createOSItem(selectedOSManut.id, {
                              categoria: "borracharia",
                              item: lbl,
                              descricao: `${lbl} ${wId}: OK - sem necessidade de manutenção`,
                              acao: "ok",
                              tempoEstimado: 0,
                              inicioTimer: Date.now(),
                              executado: true,
                            });
                            await refetchOS();
                            const updated = osList.find(o => o.id === selectedOSManut.id);
                            if (updated) setSelectedOSManut(updated);
                          } catch (err) { console.error("Erro ao salvar OK:", err); }
                        }}
                        readOnly={false}
                      />
                    </div>
                  </div>
                )}

                {hasMechPoints && manutActiveMapCat === "mecanica" && (
                  <div className="px-4 pt-4">
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                      <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                        Mapa Mecânico
                      </h4>
                      <TruckMecanicaMap
                        tipo={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                        rodas={rodasObjFinal}
                        placas={placasObj}
                        showIcons={false}
                        iconMode="manutencao"
                        manutStatus={manutStatusMap}
                        wheelActions={diagWheelActions}
                        onPointClick={(wId: string) => { setManutItemPickerId(wId); setManutItemPickerOpen(true); }}
                        onPointClear={() => {}}
                        onInfoClick={handleMapInfo}
                        onPackageClick={handleMapPackage}
                        onApprovalClick={handleMapApproval}
                        onCompleteClick={handleMapComplete}
                        onTrocaClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("troca");
                          setManutMapActionDesc("Troca de componente");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onWrenchClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("ferramenta");
                          setManutMapActionDesc("");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onOkClick={async (wId) => {
                          const ms = manutStatusMap[wId];
                          if (ms && ms.itemId && ms.tipo !== "ok") {
                            setManutReclassOkItemId(ms.itemId);
                            setManutReclassOkItemName(ms.descricao || getMapLabel(wId));
                            setManutReclassOkOpen(true);
                            return;
                          }
                          const lbl = getMapLabel(wId);
                          try {
                            await createOSItem(selectedOSManut.id, {
                              categoria: "mecanica",
                              item: lbl,
                              descricao: `${lbl} ${wId}: OK - sem necessidade de manutenção`,
                              acao: "ok",
                              tempoEstimado: 0,
                              inicioTimer: Date.now(),
                              executado: true,
                            });
                            await refetchOS();
                            const updated = osList.find(o => o.id === selectedOSManut.id);
                            if (updated) setSelectedOSManut(updated);
                          } catch (err) { console.error("Erro ao salvar OK:", err); }
                        }}
                        readOnly={false}
                      />
                    </div>
                  </div>
                )}

                {hasCatracasPoints && manutActiveMapCat === "catracas" && (
                  <div className="px-4 pt-4">
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                      <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-slate-800"></div>
                        Mapa de Catracas
                      </h4>
                      <TruckCatracasMap
                        tipoConjunto={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                        rodas={rodasObjFinal}
                        showIcons={false}
                        iconMode="manutencao"
                        manutStatus={manutStatusMap as any}
                        wheelActions={diagWheelActions}
                        onPointClick={(wId: string) => { setManutItemPickerId(wId); setManutItemPickerOpen(true); }}
                        onInfoClick={handleMapInfo}
                        onPackageClick={handleMapPackage}
                        onApprovalClick={handleMapApproval}
                        onCompleteClick={handleMapComplete}
                        onTrocaClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("troca");
                          setManutMapActionDesc("Troca de componente");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onWrenchClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("ferramenta");
                          setManutMapActionDesc("");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onOkClick={async (wId) => {
                          const ms = manutStatusMap[wId];
                          if (ms && ms.itemId && ms.tipo !== "ok") {
                            setManutReclassOkItemId(ms.itemId);
                            setManutReclassOkItemName(ms.descricao || getMapLabel(wId));
                            setManutReclassOkOpen(true);
                            return;
                          }
                          const lbl = getMapLabel(wId);
                          try {
                            await createOSItem(selectedOSManut.id, {
                              categoria: "catracas",
                              item: lbl,
                              descricao: `${lbl} ${wId}: OK - sem necessidade de manutenção`,
                              acao: "ok",
                              tempoEstimado: 0,
                              inicioTimer: Date.now(),
                              executado: true,
                            });
                            await refetchOS();
                            const updated = osList.find(o => o.id === selectedOSManut.id);
                            if (updated) setSelectedOSManut(updated);
                          } catch (err) { console.error("Erro ao salvar OK:", err); }
                        }}
                        readOnly={false}
                      />
                    </div>
                  </div>
                )}

                {hasQuintaRodaPoints && manutActiveMapCat === "quinta_roda" && (
                  <div className="px-4 pt-4">
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                      <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                        Mapa de 5ª Roda
                      </h4>
                      <TruckQuintaRodaMap
                        tipoConjunto={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                        rodas={rodasObjFinal}
                        showIcons={false}
                        iconMode="manutencao"
                        manutStatus={manutStatusMap as any}
                        wheelActions={diagWheelActions}
                        onPointClick={(wId: string) => { setManutItemPickerId(wId); setManutItemPickerOpen(true); }}
                        onInfoClick={handleMapInfo}
                        onPackageClick={handleMapPackage}
                        onApprovalClick={handleMapApproval}
                        onCompleteClick={handleMapComplete}
                        onTrocaClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("troca");
                          setManutMapActionDesc("Troca de componente");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onWrenchClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("ferramenta");
                          setManutMapActionDesc("");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onOkClick={async (wId) => {
                          const ms = manutStatusMap[wId];
                          if (ms && ms.itemId && ms.tipo !== "ok") {
                            setManutReclassOkItemId(ms.itemId);
                            setManutReclassOkItemName(ms.descricao || getMapLabel(wId));
                            setManutReclassOkOpen(true);
                            return;
                          }
                          const lbl = getMapLabel(wId);
                          try {
                            await createOSItem(selectedOSManut.id, {
                              categoria: "quinta_roda",
                              item: lbl,
                              descricao: `${lbl} ${wId}: OK - sem necessidade de manutenção`,
                              acao: "ok",
                              tempoEstimado: 0,
                              inicioTimer: Date.now(),
                              executado: true,
                            });
                            await refetchOS();
                            const updated = osList.find(o => o.id === selectedOSManut.id);
                            if (updated) setSelectedOSManut(updated);
                          } catch (err) { console.error("Erro ao salvar OK:", err); }
                        }}
                        readOnly={false}
                      />
                    </div>
                  </div>
                )}

                {hasEletricaPoints && manutActiveMapCat === "eletrica" && (
                  <div className="px-4 pt-4">
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                      <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
                        Mapa Elétrica
                      </h4>
                      <TruckEletricaMap
                        tipoConjunto={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                        rodas={rodasObjFinal}
                        showIcons={false}
                        iconMode="manutencao"
                        manutStatus={manutStatusMap as any}
                        wheelActions={diagWheelActions}
                        onPointClick={(wId: string) => { setManutItemPickerId(wId); setManutItemPickerOpen(true); }}
                        onInfoClick={handleMapInfo}
                        onPackageClick={handleMapPackage}
                        onApprovalClick={handleMapApproval}
                        onCompleteClick={handleMapComplete}
                        onTrocaClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("troca");
                          setManutMapActionDesc("Troca de componente");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onWrenchClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("ferramenta");
                          setManutMapActionDesc("");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onOkClick={async (wId) => {
                          const ms = manutStatusMap[wId];
                          if (ms && ms.itemId && ms.tipo !== "ok") {
                            setManutReclassOkItemId(ms.itemId);
                            setManutReclassOkItemName(ms.descricao || getMapLabel(wId));
                            setManutReclassOkOpen(true);
                            return;
                          }
                          const lbl = getMapLabel(wId);
                          try {
                            await createOSItem(selectedOSManut.id, {
                              categoria: "eletrica",
                              item: lbl,
                              descricao: `${lbl} ${wId}: OK - sem necessidade de manutenção`,
                              acao: "ok",
                              tempoEstimado: 0,
                              inicioTimer: Date.now(),
                              executado: true,
                            });
                            await refetchOS();
                            const updated = osList.find(o => o.id === selectedOSManut.id);
                            if (updated) setSelectedOSManut(updated);
                          } catch (err) { console.error("Erro ao salvar OK:", err); }
                        }}
                        readOnly={false}
                      />
                    </div>
                  </div>
                )}

                {hasEstruturalPoints && manutActiveMapCat === "estrutural" && (
                  <div className="px-4 pt-4">
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                      <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                        Mapa Estrutural
                      </h4>
                      <TruckEstruturalMap
                        tipoConjunto={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                        rodas={rodasObjFinal}
                        showIcons={false}
                        iconMode="manutencao"
                        manutStatus={manutStatusMap as any}
                        wheelActions={diagWheelActions}
                        onPointClick={(wId: string) => { setManutItemPickerId(wId); setManutItemPickerOpen(true); }}
                        onInfoClick={handleMapInfo}
                        onPackageClick={handleMapPackage}
                        onApprovalClick={handleMapApproval}
                        onCompleteClick={handleMapComplete}
                        onTrocaClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("troca");
                          setManutMapActionDesc("Troca de componente");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onWrenchClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("ferramenta");
                          setManutMapActionDesc("");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onOkClick={async (wId) => {
                          const ms = manutStatusMap[wId];
                          if (ms && ms.itemId && ms.tipo !== "ok") {
                            setManutReclassOkItemId(ms.itemId);
                            setManutReclassOkItemName(ms.descricao || getMapLabel(wId));
                            setManutReclassOkOpen(true);
                            return;
                          }
                          const lbl = getMapLabel(wId);
                          try {
                            await createOSItem(selectedOSManut.id, {
                              categoria: "estrutural",
                              item: lbl,
                              descricao: `${lbl} ${wId}: OK - sem necessidade de manutenção`,
                              acao: "ok",
                              tempoEstimado: 0,
                              inicioTimer: Date.now(),
                              executado: true,
                            });
                            await refetchOS();
                            const updated = osList.find(o => o.id === selectedOSManut.id);
                            if (updated) setSelectedOSManut(updated);
                          } catch (err) { console.error("Erro ao salvar OK:", err); }
                        }}
                        readOnly={false}
                      />
                    </div>
                  </div>
                )}

                {hasPneumaticaPoints && manutActiveMapCat === "pneumatica" && (
                  <div className="px-4 pt-4">
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                      <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-sky-500"></div>
                        Mapa Pneumático
                      </h4>
                      <TruckPneumaticaMap
                        tipoConjunto={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                        rodas={rodasObjFinal}
                        showIcons={false}
                        iconMode="manutencao"
                        manutStatus={manutStatusMap as any}
                        wheelActions={diagWheelActions}
                        onPointClick={(wId: string) => { setManutItemPickerId(wId); setManutItemPickerOpen(true); }}
                        onInfoClick={handleMapInfo}
                        onPackageClick={handleMapPackage}
                        onApprovalClick={handleMapApproval}
                        onCompleteClick={handleMapComplete}
                        onTrocaClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("troca");
                          setManutMapActionDesc("Troca de componente");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onWrenchClick={(wId) => {
                          setManutMapActionId(wId);
                          const msCheck = manutStatusMap[wId]; setManutMapActionExistingItemId(msCheck && msCheck.itemId ? msCheck.itemId : null);
                          setManutMapActionType("ferramenta");
                          setManutMapActionDesc("");
                          setManutMapActionTempo("");
                          setManutMapActionLocal("");
                          setManutMapActionLocalOutros("");
                          setManutMapActionAcao("");
                          setManutMapActionObs("");
                          setManutMapActionErro("");
                          setManutMapActionOpen(true);
                        }}
                        onOkClick={async (wId) => {
                          const ms = manutStatusMap[wId];
                          if (ms && ms.itemId && ms.tipo !== "ok") {
                            setManutReclassOkItemId(ms.itemId);
                            setManutReclassOkItemName(ms.descricao || getMapLabel(wId));
                            setManutReclassOkOpen(true);
                            return;
                          }
                          const lbl = getMapLabel(wId);
                          try {
                            await createOSItem(selectedOSManut.id, {
                              categoria: "pneumatica",
                              item: lbl,
                              descricao: `${lbl} ${wId}: OK - sem necessidade de manutenção`,
                              acao: "ok",
                              tempoEstimado: 0,
                              inicioTimer: Date.now(),
                              executado: true,
                            });
                            await refetchOS();
                            const updated = osList.find(o => o.id === selectedOSManut.id);
                            if (updated) setSelectedOSManut(updated);
                          } catch (err) { console.error("Erro ao salvar OK:", err); }
                        }}
                        readOnly={false}
                      />
                    </div>
                  </div>
                )}

                {(() => {
                  const adicBase = itensVisiveis.filter(i => !mappedItemIds.has(i.id));
                  const adicFiltered = manutActiveMapCat ? adicBase.filter(i => i.categoria === manutActiveMapCat) : adicBase;
                  if (adicFiltered.length === 0) return null;
                  return (
                  <div className="px-4 pt-4">
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                      <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-violet-500"></div>
                        Itens Adicionais
                      </h4>
                      <div className="space-y-3">
                        {adicFiltered.map(item => {
                          const rawDesc = item.descricao || "";
                          const cleanDesc = rawDesc.replace(/^\[OUTROS\]\s*/, "");
                          const nomeItem = item.descricaoCustom || item.item || (cleanDesc.includes(":") ? cleanDesc.split(":")[0].trim() : cleanDesc);
                          const detalhes = cleanDesc.includes(":") ? cleanDesc.split(":").slice(1).join(":").trim() : "";
                          const catInfo = CATEGORIAS.find(c => c.id === item.categoria);
                          const isPecaOpen = manutPecaItemId === item.id;
                          const isAprovOpen = manutAprovacaoItemId === item.id;
                          const isObsOpen = manutObsItemId === item.id;
                          return (
                            <div key={item.id} className={`bg-white border rounded-xl overflow-hidden ${item.acao === "ok" ? 'border-emerald-300 bg-emerald-50/30' : item.aguardandoPeca ? 'border-amber-300' : item.aguardandoAprovacao ? 'border-purple-300' : item.executado ? 'border-emerald-300' : 'border-slate-200'}`}>
                              <div className="p-3">
                                <div className="flex items-start justify-between gap-2 mb-2">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      {catInfo && <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 uppercase">{catInfo.label}</span>}
                                      {item.acao && item.acao !== "ok" && <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${item.acao === "trocar" ? "bg-red-100 text-red-700" : item.acao === "soldar" ? "bg-orange-100 text-orange-700" : "bg-blue-100 text-blue-700"}`}>{item.acao === "trocar" ? "Trocar" : item.acao === "soldar" ? "Soldar" : "Ajustar"}</span>}
                                      {item.acao === "ok" && <span className="text-[9px] font-black px-1.5 py-0.5 rounded uppercase bg-emerald-100 text-emerald-700">OK</span>}
                                      {item.aguardandoPeca && <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">📦 Aguard. Peça</span>}
                                      {item.aguardandoAprovacao && <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">🔒 Aguard. Aprov.</span>}
                                    </div>
                                    <p className="text-sm font-bold text-slate-800">{nomeItem}</p>
                                    {detalhes && <p className="text-xs text-slate-500 mt-0.5">{detalhes}</p>}
                                    {item.tempoEstimado ? <p className="text-xs text-amber-600 font-medium mt-0.5">Est.: {item.tempoEstimado} min</p> : null}
                                    {item.pecaSolicitada && item.aguardandoPeca && <p className="text-xs text-amber-700 mt-1 font-medium">📦 {item.pecaSolicitada}</p>}
                                    {item.motivoAprovacao && item.aguardandoAprovacao && <p className="text-xs text-purple-700 mt-1 font-medium">🔒 {item.motivoAprovacao}</p>}
                                  </div>
                                </div>

                                {!item.executado && item.acao !== "ok" && (
                                  <div className="flex flex-wrap gap-1.5 mt-2">
                                    {!item.inicioTimer && !item.aguardandoPeca && !item.aguardandoAprovacao && (
                                      <button
                                        onClick={async () => {
                                          await updateOSItem(selectedOSManut.id, item.id, { inicioTimer: Date.now() });
                                          await refetchOS();
                                          const updated = osList.find(o => o.id === selectedOSManut.id);
                                          if (updated) setSelectedOSManut(updated);
                                        }}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-emerald-500 text-white text-xs font-bold rounded-lg"
                                        data-testid={`btn-iniciar-outros-${item.id}`}
                                      >
                                        <Play className="w-3 h-3" /> Iniciar
                                      </button>
                                    )}

                                    {!item.inicioTimer && !item.aguardandoPeca && !item.aguardandoAprovacao && (
                                      <button
                                        onClick={() => {
                                          setManutReclassOkItemId(item.id);
                                          setManutReclassOkItemName(item.descricaoCustom || item.item || "Item");
                                          setManutReclassOkOpen(true);
                                        }}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-lg border border-emerald-200"
                                        data-testid={`btn-marcar-ok-outros-${item.id}`}
                                      >
                                        <CheckCircle2 className="w-3 h-3" /> Está OK
                                      </button>
                                    )}

                                    {item.inicioTimer && !item.aguardandoPeca && !item.aguardandoAprovacao && (
                                      <button
                                        onClick={() => { setManutPecaItemId(null); setManutAprovacaoItemId(null); setManutObsItemId(item.id); setManutObsText(item.observacao || ""); }}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-blue-500 text-white text-xs font-bold rounded-lg"
                                        data-testid={`btn-concluir-outros-${item.id}`}
                                      >
                                        <CheckCircle2 className="w-3 h-3" /> Concluir
                                      </button>
                                    )}

                                    {item.inicioTimer && !item.aguardandoPeca && !item.aguardandoAprovacao && (
                                      <button
                                        onClick={() => { setManutObsItemId(null); setManutAprovacaoItemId(null); setManutPecaItemId(item.id); setManutPecaText(""); }}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-amber-100 text-amber-700 text-xs font-bold rounded-lg border border-amber-200"
                                        data-testid={`btn-peca-outros-${item.id}`}
                                      >
                                        <Package className="w-3 h-3" /> Peça
                                      </button>
                                    )}

                                    {item.inicioTimer && !item.aguardandoPeca && !item.aguardandoAprovacao && (
                                      <button
                                        onClick={() => { setManutObsItemId(null); setManutPecaItemId(null); setManutAprovacaoItemId(item.id); setManutAprovacaoText(""); }}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-purple-100 text-purple-700 text-xs font-bold rounded-lg border border-purple-200"
                                        data-testid={`btn-aprov-outros-${item.id}`}
                                      >
                                        <ShieldCheck className="w-3 h-3" /> Aprovação
                                      </button>
                                    )}

                                    {item.aguardandoPeca && (
                                      <button
                                        onClick={() => handleUpdateItemPeca(selectedOSManut.id, item.id, false)}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-amber-500 text-white text-xs font-bold rounded-lg"
                                        data-testid={`btn-cancel-peca-outros-${item.id}`}
                                      >
                                        <Package className="w-3 h-3" /> Peça Chegou
                                      </button>
                                    )}

                                    {item.aguardandoAprovacao && (
                                      <button
                                        onClick={() => handleUpdateItemAprovacao(selectedOSManut.id, item.id, false)}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-purple-500 text-white text-xs font-bold rounded-lg"
                                        data-testid={`btn-cancel-aprov-outros-${item.id}`}
                                      >
                                        <ShieldCheck className="w-3 h-3" /> Aprovado
                                      </button>
                                    )}
                                  </div>
                                )}

                                {item.acao === "ok" && item.executado && (
                                  <div className="flex items-center justify-between gap-2 mt-2">
                                    <div className="flex items-center gap-1.5">
                                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                      <span className="text-xs font-bold text-emerald-600">OK - Sem manutenção</span>
                                    </div>
                                    <button
                                      onClick={() => {
                                        setManutReclassManutItemId(item.id);
                                        setManutReclassManutItemName(item.descricaoCustom || item.item || nomeItem);
                                        setManutReclassManutAcao("");
                                        setManutReclassManutTempo("");
                                        setManutReclassManutObs("");
                                        setManutReclassManutOpen(true);
                                      }}
                                      className="flex items-center gap-1 px-2.5 py-1 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-lg border border-amber-200"
                                      data-testid={`btn-precisa-manut-outros-${item.id}`}
                                    >
                                      <Wrench className="w-3 h-3" /> Precisa Manutenção
                                    </button>
                                  </div>
                                )}

                                {item.executado && item.acao !== "ok" && (
                                  <div className="flex items-center gap-1.5 mt-2">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                    <span className="text-xs font-bold text-emerald-600">Concluído</span>
                                    {item.executadoPorNome && <span className="text-[10px] text-slate-400">por {item.executadoPorNome}</span>}
                                  </div>
                                )}

                                {/* Foto de Manutenção */}
                                <div className="mt-2">
                                  {item.fotoManutencao ? (
                                    <div className="relative">
                                      <img src={item.fotoManutencao} alt="Foto manutenção" className="w-full h-28 object-cover rounded-xl border" />
                                      <button
                                        onClick={async () => {
                                          await updateOSItem(selectedOSManut.id, item.id, { fotoManutencao: null });
                                          const { data: refreshedList } = await refetchOS();
                                          const updOS = refreshedList?.find((o: OS) => o.id === selectedOSManut.id);
                                          if (updOS) setSelectedOSManut(updOS);
                                        }}
                                        className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full shadow-lg"
                                        data-testid={`btn-remove-foto-manut-${item.id}`}
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <label className="flex items-center gap-2 p-2 bg-slate-50 border border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors">
                                      <Camera className="w-4 h-4 text-slate-400 shrink-0" />
                                      <span className="text-xs text-slate-500">Foto do serviço (opcional)</span>
                                      <input type="file" accept="image/*" capture="environment" className="hidden" data-testid={`input-foto-manut-${item.id}`} onChange={async (e) => {
                                        const file = e.target.files?.[0]; if (!file) return;
                                        try {
                                          const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) });
                                          const { uploadURL, objectPath } = await res.json();
                                          await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
                                          await updateOSItem(selectedOSManut.id, item.id, { fotoManutencao: objectPath });
                                          const { data: refreshedList } = await refetchOS();
                                          const updOS = refreshedList?.find((o: OS) => o.id === selectedOSManut.id);
                                          if (updOS) setSelectedOSManut(updOS);
                                        } catch (err) { console.error("Erro upload foto manutenção:", err); }
                                      }} />
                                    </label>
                                  )}
                                </div>
                              </div>

                              {isObsOpen && (
                                <div className="px-3 pb-3 border-t border-slate-100 pt-2">
                                  <label className="text-xs font-semibold text-slate-600 block mb-1">Observação do mecânico</label>
                                  <textarea
                                    value={manutObsText}
                                    onChange={(e) => setManutObsText(e.target.value)}
                                    placeholder="Descreva como foi realizado o serviço..."
                                    className="w-full h-20 px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm resize-none focus:ring-2 focus:ring-blue-500"
                                    autoFocus
                                  />
                                  <div className="flex gap-2 mt-2">
                                    <button onClick={() => { setManutObsItemId(null); setManutObsText(""); }} className="flex-1 py-2 bg-slate-100 text-slate-700 font-bold text-xs rounded-lg">Cancelar</button>
                                    <button
                                      onClick={async () => {
                                        if (manutObsText.trim()) {
                                          await updateOSItem(selectedOSManut.id, item.id, { observacao: manutObsText.trim() });
                                        }
                                        await handleCompletarItem(selectedOSManut.id, item.id);
                                        setManutObsItemId(null);
                                        setManutObsText("");
                                      }}
                                      className="flex-1 py-2 bg-emerald-500 text-white font-bold text-xs rounded-lg"
                                    >
                                      Concluir
                                    </button>
                                  </div>
                                </div>
                              )}

                              {isPecaOpen && (
                                <div className="px-3 pb-3 border-t border-slate-100 pt-2">
                                  <label className="text-xs font-semibold text-slate-600 block mb-1">Peça necessária</label>
                                  <input
                                    value={manutPecaText}
                                    onChange={(e) => setManutPecaText(e.target.value)}
                                    placeholder="Descreva a peça necessária..."
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500"
                                    autoFocus
                                  />
                                  <div className="flex gap-2 mt-2">
                                    <button onClick={() => { setManutPecaItemId(null); setManutPecaText(""); }} className="flex-1 py-2 bg-slate-100 text-slate-700 font-bold text-xs rounded-lg">Cancelar</button>
                                    <button
                                      onClick={async () => {
                                        if (manutPecaText.trim()) {
                                          await handleUpdateItemPeca(selectedOSManut.id, item.id, true, manutPecaText.trim());
                                          setManutPecaItemId(null);
                                          setManutPecaText("");
                                        }
                                      }}
                                      disabled={!manutPecaText.trim()}
                                      className="flex-1 py-2 bg-amber-500 disabled:bg-slate-300 text-white font-bold text-xs rounded-lg"
                                    >
                                      Solicitar Peça
                                    </button>
                                  </div>
                                </div>
                              )}

                              {isAprovOpen && (
                                <div className="px-3 pb-3 border-t border-slate-100 pt-2">
                                  <label className="text-xs font-semibold text-slate-600 block mb-1">Motivo da solicitação</label>
                                  <input
                                    value={manutAprovacaoText}
                                    onChange={(e) => setManutAprovacaoText(e.target.value)}
                                    placeholder="Descreva o motivo da aprovação..."
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
                                    autoFocus
                                  />
                                  <div className="flex gap-2 mt-2">
                                    <button onClick={() => { setManutAprovacaoItemId(null); setManutAprovacaoText(""); }} className="flex-1 py-2 bg-slate-100 text-slate-700 font-bold text-xs rounded-lg">Cancelar</button>
                                    <button
                                      onClick={async () => {
                                        if (manutAprovacaoText.trim()) {
                                          await handleUpdateItemAprovacao(selectedOSManut.id, item.id, true, manutAprovacaoText.trim());
                                          setManutAprovacaoItemId(null);
                                          setManutAprovacaoText("");
                                        }
                                      }}
                                      disabled={!manutAprovacaoText.trim()}
                                      className="flex-1 py-2 bg-purple-500 disabled:bg-slate-300 text-white font-bold text-xs rounded-lg"
                                    >
                                      Solicitar Aprovação
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  );
                })()}
              </>
            );
          } catch { return null; }
        })()}

        {/* Modal Info - Visualizar diagnóstico do ponto */}
        {manutMapInfoOpen && selectedOSManut.rodas && (() => {
          const rodasObj: Record<string, string> = (() => { try { return JSON.parse(selectedOSManut.rodas || "{}"); } catch { return {}; } })();
          const wheelDesc = rodasObj[manutMapInfoWheelId] || "";
          const tipo = wheelDesc.startsWith("[TROCA]") ? "Troca" : wheelDesc.startsWith("[FERRAMENTA]") ? "Ferramenta" : "Serviço";
          const descClean = wheelDesc.replace(/^\[(TROCA|FERRAMENTA|OK)\]\s*/, "");
          const parts = descClean.split("|").map(p => p.trim());
          const servico = parts[0] || "";
          const tempo = parts.find(p => p.startsWith("Tempo:"))?.replace("Tempo:", "").trim() || "";
          const isMech = manutMapInfoWheelId.includes("-p");
          return (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center" onClick={() => setManutMapInfoOpen(false)}>
              <div className="bg-white rounded-t-2xl sm:rounded-2xl p-6 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tipo === "Troca" ? "bg-orange-100" : "bg-blue-100"}`}>
                    {tipo === "Troca" ? <RefreshCw className={`w-5 h-5 ${isMech ? "text-orange-600" : "text-orange-600"}`} /> : <Wrench className="w-5 h-5 text-blue-600" />}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-800">Diagnóstico do Ponto</h3>
                    <p className="text-sm text-slate-500">{manutMapInfoWheelId}</p>
                  </div>
                </div>
                <div className="space-y-3 bg-slate-50 rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Tipo</span>
                    <Badge className={`${tipo === "Troca" ? "bg-orange-500" : "bg-blue-500"} text-white border-0`}>{tipo}</Badge>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 uppercase block mb-1">Serviço a realizar</span>
                    <p className="text-sm font-bold text-slate-800">{servico}</p>
                  </div>
                  {tempo && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 uppercase">Tempo Estimado</span>
                      <div className="flex items-center gap-1 text-amber-700 font-bold text-sm">
                        <Timer className="w-4 h-4" />
                        {tempo}
                      </div>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => setManutMapInfoOpen(false)}
                  className="w-full mt-4 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl"
                >
                  Fechar
                </button>
              </div>
            </div>
          );
        })()}

        {/* Modal Peça - Solicitar peça pelo mapa */}
        {manutPecaItemId !== null && !selectedOSManut.itens.some(i => i.id === manutPecaItemId && i.descricao?.startsWith("[OUTROS]")) && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center" onClick={() => { setManutPecaItemId(null); setManutPecaText(""); }}>
            <div className="bg-white rounded-t-2xl sm:rounded-2xl p-6 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-100">
                  <Package className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Solicitar Peça</h3>
                  <p className="text-sm text-slate-500">
                    {selectedOSManut.itens.find(i => i.id === manutPecaItemId)?.descricao?.replace(/^\[[^\]]*\]\s*/, "") || ""}
                  </p>
                </div>
              </div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Peça necessária</label>
              <input
                value={manutPecaText}
                onChange={(e) => setManutPecaText(e.target.value)}
                placeholder="Descreva a peça necessária..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500"
                autoFocus
                data-testid="input-peca-modal"
              />
              <div className="flex gap-2 mt-3">
                <button onClick={() => { setManutPecaItemId(null); setManutPecaText(""); }} className="flex-1 py-3 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl" data-testid="btn-cancelar-peca-modal">Cancelar</button>
                <button
                  onClick={async () => {
                    if (manutPecaText.trim() && manutPecaItemId !== null) {
                      await handleUpdateItemPeca(selectedOSManut.id, manutPecaItemId, true, manutPecaText.trim());
                      setManutPecaItemId(null);
                      setManutPecaText("");
                    }
                  }}
                  disabled={!manutPecaText.trim()}
                  className="flex-1 py-3 bg-amber-500 disabled:bg-slate-300 text-white font-bold text-sm rounded-xl"
                  data-testid="btn-confirmar-peca-modal"
                >
                  Solicitar Peça
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Aprovação - Solicitar aprovação pelo mapa */}
        {manutAprovacaoItemId !== null && !selectedOSManut.itens.some(i => i.id === manutAprovacaoItemId && i.descricao?.startsWith("[OUTROS]")) && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center" onClick={() => { setManutAprovacaoItemId(null); setManutAprovacaoText(""); }}>
            <div className="bg-white rounded-t-2xl sm:rounded-2xl p-6 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-purple-100">
                  <ShieldCheck className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Solicitar Aprovação</h3>
                  <p className="text-sm text-slate-500">
                    {selectedOSManut.itens.find(i => i.id === manutAprovacaoItemId)?.descricao?.replace(/^\[[^\]]*\]\s*/, "") || ""}
                  </p>
                </div>
              </div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Motivo da solicitação</label>
              <input
                value={manutAprovacaoText}
                onChange={(e) => setManutAprovacaoText(e.target.value)}
                placeholder="Descreva o motivo da aprovação..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
                autoFocus
                data-testid="input-aprovacao-modal"
              />
              <div className="flex gap-2 mt-3">
                <button onClick={() => { setManutAprovacaoItemId(null); setManutAprovacaoText(""); }} className="flex-1 py-3 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl" data-testid="btn-cancelar-aprovacao-modal">Cancelar</button>
                <button
                  onClick={async () => {
                    if (manutAprovacaoText.trim() && manutAprovacaoItemId !== null) {
                      await handleUpdateItemAprovacao(selectedOSManut.id, manutAprovacaoItemId, true, manutAprovacaoText.trim());
                      setManutAprovacaoItemId(null);
                      setManutAprovacaoText("");
                    }
                  }}
                  disabled={!manutAprovacaoText.trim()}
                  className="flex-1 py-3 bg-purple-500 disabled:bg-slate-300 text-white font-bold text-sm rounded-xl"
                  data-testid="btn-confirmar-aprovacao-modal"
                >
                  Solicitar Aprovação
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Concluir - Observação do mecânico ao finalizar pelo mapa */}
        {manutMapCompleteOpen && selectedOSManut.rodas && (() => {
          const rodasObj: Record<string, string> = (() => { try { return JSON.parse(selectedOSManut.rodas || "{}"); } catch { return {}; } })();
          const wheelDesc = rodasObj[manutMapCompleteWheelId] || "";
          const descClean = wheelDesc.replace(/^\[(TROCA|FERRAMENTA|OK)\]\s*/, "").replace(/\s*\|.*$/, "").trim();
          const matchedItem = findManutItemForWheel(selectedOSManut.itens, manutMapCompleteWheelId, descClean);
          return (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center" onClick={() => setManutMapCompleteOpen(false)}>
              <div className="bg-white rounded-t-2xl sm:rounded-2xl p-6 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-800">Concluir Serviço</h3>
                    <p className="text-sm text-slate-500">{manutMapCompleteWheelId}</p>
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 mb-4">
                  <span className="text-xs font-semibold text-slate-500 uppercase block mb-1">Serviço realizado</span>
                  <p className="text-sm font-bold text-slate-800">{descClean}</p>
                </div>
                <div className="mb-4">
                  <label className="text-xs font-semibold text-slate-600 block mb-2">Observação do mecânico</label>
                  <textarea
                    value={manutMapCompleteObs}
                    onChange={(e) => setManutMapCompleteObs(e.target.value)}
                    placeholder="Descreva como foi realizado o serviço..."
                    className="w-full h-24 px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm resize-none focus:ring-2 focus:ring-emerald-500"
                    autoFocus
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setManutMapCompleteOpen(false)}
                    className="flex-1 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={async () => {
                      if (matchedItem) {
                        if (manutMapCompleteObs.trim()) {
                          await updateOSItem(selectedOSManut.id, matchedItem.id, { observacao: manutMapCompleteObs.trim() });
                        }
                        handleCompletarItem(selectedOSManut.id, matchedItem.id);
                      }
                      setManutMapCompleteOpen(false);
                    }}
                    className="flex-1 py-3 bg-emerald-500 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/30"
                  >
                    Concluir
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {manutMapActionOpen && selectedOSManut && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center" onClick={() => setManutMapActionOpen(false)}>
            <div className="bg-white rounded-t-2xl sm:rounded-2xl p-6 w-full max-w-sm shadow-2xl overflow-y-auto max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-3 mb-4">
                {manutMapActionType === "troca" ? (
                  <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
                    <RefreshCw className="w-5 h-5 text-orange-600" />
                  </div>
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                    <Wrench className="w-5 h-5 text-blue-600" />
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-bold text-slate-800">
                    {manutMapActionType === "troca" ? "Adicionar Troca" : "Adicionar Serviço"}
                  </h3>
                  <p className="text-sm text-slate-500">{getMapLabel(manutMapActionId)}: {manutMapActionId}</p>
                </div>
              </div>

              {manutMapActionType === "ferramenta" ? (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-2">Onde será feito o serviço?</label>
                    <div className="flex flex-wrap gap-2">
                      {(manutMapActionId.startsWith("catr-")
                        ? ["Catraca", "Spider", "Pistão", "Gancho", "Outros"]
                        : isQuintaRodaId(manutMapActionId)
                          ? ["Pino-rei", "5ª Roda", "Parafuso de fixação", "Gavião", "Ferradura", "Bala", "Mola", "Gancho", "Outros"]
                          : isEletricaId(manutMapActionId)
                            ? ["Espiral catraca", "Espiral ABS", "Espiral sistema", "Chicote", "Conector 2 vias", "Conector 5 vias", "Conector 7 vias", "Tomada catraca", "Tomada ABS", "Tomada serviço", "Luz de placa", "Sirene de ré", "Vigia", "Outros"]
                            : isEstruturalId(manutMapActionId)
                              ? ["Acabamento frontal", "Protetor", "Braço do protetor", "Base de fueiro", "Algema", "Paralama", "Parabarro", "Suporte paralama", "Suporte parabarro", "Parachoque", "Assoalho", "Chassi", "Travessa do chassi", "Mesa 5ª roda", "Malhal", "Placa veículo longo", "Coluna", "Braço do malhal", "Outros"]
                              : isPneumaticaId(manutMapActionId)
                                ? ["Dreno", "Cuica", "Válvulas", "Bexigão", "Bexiguinha", "Espiral pneumático", "Mangueira de ar", "Outros"]
                                : (manutMapActionId.includes("-p")
                                  ? ["Rodado", "Cubo", "Tambor", "Conjunto do eixo S", "Prisioneiro de roda", "Junta do cubo", "Outros"]
                                  : ["Estepe", "Roda", "Pneu", "Suporte de estepe", "Outros"])
                      ).map((local) => (
                        <button key={local} onClick={() => { setManutMapActionLocal(local); setManutMapActionErro(""); }}
                          className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${manutMapActionLocal === local ? "bg-blue-600 text-white shadow-md shadow-blue-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                          {local}
                        </button>
                      ))}
                    </div>
                    {manutMapActionLocal === "Outros" && (
                      <input type="text" placeholder="Especifique o local..." value={manutMapActionLocalOutros}
                        onChange={(e) => { setManutMapActionLocalOutros(e.target.value); setManutMapActionErro(""); }}
                        className="w-full mt-2 h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-2">O que será feito?</label>
                    <div className="grid grid-cols-2 gap-2">
                      {["Ajustar", "Soldar"].map((acao) => (
                        <button key={acao} onClick={() => { setManutMapActionAcao(acao); setManutMapActionErro(""); }}
                          className={`py-3 rounded-xl text-sm font-bold transition-all ${manutMapActionAcao === acao ? "bg-blue-600 text-white shadow-md shadow-blue-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                          {acao}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-2">Tempo estimado</label>
                    <div className="grid grid-cols-4 gap-2 mb-3">
                      {[15, 30, 45, 60, 90, 120].map(t => (
                        <button key={t} onClick={() => setManutMapActionTempo(`${t}`)}
                          className={`py-2 rounded-xl text-xs font-bold transition-all ${manutMapActionTempo === `${t}` ? "bg-blue-600 text-white shadow-md shadow-blue-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                          {t}'
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">Ou insira:</span>
                      <div className="relative flex-1">
                        <input type="time"
                          value={manutMapActionTempo && !isNaN(parseInt(manutMapActionTempo)) ? `${String(Math.floor(parseInt(manutMapActionTempo) / 60)).padStart(2, '0')}:${String(parseInt(manutMapActionTempo) % 60).padStart(2, '0')}` : ''}
                          onChange={(e) => { const [hours, mins] = e.target.value.split(':').map(Number); const total = (hours * 60) + mins; if (total >= 0) setManutMapActionTempo(`${total}`); }}
                          className="w-full h-10 pl-8 pr-3 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:ring-2 focus:ring-blue-500" />
                        <Clock className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" />
                      </div>
                      <span className="text-[10px] text-slate-400 font-bold">(HH:MM)</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-2">Observação</label>
                    <textarea placeholder="Detalhes adicionais..." value={manutMapActionObs}
                      onChange={(e) => setManutMapActionObs(e.target.value)}
                      className="w-full h-20 p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm resize-none" />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {manutMapActionId.includes("-p") && (
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-2">Componente para troca</label>
                      <div className="flex flex-wrap gap-2">
                        {["Rodado", "Cubo", "Tambor", "Conjunto do eixo S", "Prisioneiro de roda", "Junta do cubo", "Outros"].map((comp) => (
                          <button key={comp} onClick={() => { setManutMapActionLocal(comp); if (comp !== "Outros") setManutMapActionLocalOutros(""); }}
                            className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${manutMapActionLocal === comp ? "bg-orange-600 text-white shadow-md shadow-orange-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                            {comp}
                          </button>
                        ))}
                      </div>
                      {manutMapActionLocal === "Outros" && (
                        <input type="text" placeholder="Especifique o componente..." value={manutMapActionLocalOutros}
                          onChange={(e) => { setManutMapActionLocalOutros(e.target.value); setManutMapActionErro(""); }}
                          className="w-full mt-2 h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                      )}
                    </div>
                  )}
                  {(manutMapActionId.startsWith("catr-") || isQuintaRodaId(manutMapActionId) || isEletricaId(manutMapActionId) || isEstruturalId(manutMapActionId) || isPneumaticaId(manutMapActionId)) && (
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-2">Componente para troca</label>
                      <div className="flex flex-wrap gap-2">
                        {(isQuintaRodaId(manutMapActionId) ? ["Pino-rei", "5ª Roda", "Parafuso de fixação", "Gavião", "Ferradura", "Bala", "Mola", "Gancho", "Outros"] : isEletricaId(manutMapActionId) ? ["Espiral catraca", "Espiral ABS", "Espiral sistema", "Chicote", "Conector 2 vias", "Conector 5 vias", "Conector 7 vias", "Tomada catraca", "Tomada ABS", "Tomada serviço", "Luz de placa", "Sirene de ré", "Vigia", "Outros"] : isEstruturalId(manutMapActionId) ? getEstruturalComponents(manutMapActionId) : isPneumaticaId(manutMapActionId) ? ["Dreno", "Cuica", "Válvulas", "Bexigão", "Bexiguinha", "Espiral pneumático", "Mangueira de ar", "Outros"] : ["Catraca", "Spider", "Pistão", "Gancho", "Outros"]).map((comp) => (
                          <button key={comp} onClick={() => { setManutMapActionLocal(comp); if (comp !== "Outros") setManutMapActionLocalOutros(""); }}
                            className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${manutMapActionLocal === comp ? "bg-orange-600 text-white shadow-md shadow-orange-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                            {comp}
                          </button>
                        ))}
                      </div>
                      {manutMapActionLocal === "Outros" && (
                        <input type="text" placeholder="Especifique o componente..." value={manutMapActionLocalOutros}
                          onChange={(e) => { setManutMapActionLocalOutros(e.target.value); setManutMapActionErro(""); }}
                          className="w-full mt-2 h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                      )}
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-2">Tempo estimado</label>
                    <div className="grid grid-cols-4 gap-2 mb-3">
                      {[15, 30, 45, 60, 90, 120].map(t => (
                        <button key={t} onClick={() => setManutMapActionTempo(`${t}`)}
                          className={`py-2 rounded-xl text-xs font-bold transition-all ${manutMapActionTempo === `${t}` ? "bg-orange-500 text-white shadow-md shadow-orange-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                          {t}'
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">Ou insira:</span>
                      <div className="relative flex-1">
                        <input type="time"
                          value={manutMapActionTempo && !isNaN(parseInt(manutMapActionTempo)) ? `${String(Math.floor(parseInt(manutMapActionTempo) / 60)).padStart(2, '0')}:${String(parseInt(manutMapActionTempo) % 60).padStart(2, '0')}` : ''}
                          onChange={(e) => { const [hours, mins] = e.target.value.split(':').map(Number); const total = (hours * 60) + mins; if (total >= 0) setManutMapActionTempo(`${total}`); }}
                          className="w-full h-10 pl-8 pr-3 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:ring-2 focus:ring-orange-500" />
                        <Clock className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" />
                      </div>
                      <span className="text-[10px] text-slate-400 font-bold">(HH:MM)</span>
                    </div>
                  </div>
                </div>
              )}

              {manutMapActionErro && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl">
                  <p className="text-sm text-red-600 font-semibold">{manutMapActionErro}</p>
                </div>
              )}

              {/* OK - Sem Manutenção: permite resolver ponto de mapa sem precisar de trabalho */}
              <button
                onClick={async () => {
                  try {
                    const existingItem = manutMapActionExistingItemId
                      ? selectedOSManut.itens?.find(i => i.id === manutMapActionExistingItemId)
                      : selectedOSManut.itens?.find(i => (i.descricao || "").includes(manutMapActionId));
                    if (existingItem) {
                      await updateOSItem(selectedOSManut.id, existingItem.id, { acao: "ok", tempoEstimado: 0, executado: true, executadoPorNome: selectedOSManut.responsavelManutencaoNome || "Manutenção" });
                    } else {
                      const catOkM = manutMapActionId.startsWith("catr-") ? "catracas" : isQuintaRodaId(manutMapActionId) ? "quinta_roda" : isEletricaId(manutMapActionId) ? "eletrica" : isEstruturalId(manutMapActionId) ? "estrutural" : isPneumaticaId(manutMapActionId) ? "pneumatica" : "mecanica";
                      await createOSItem(selectedOSManut.id, { categoria: catOkM, item: getMapLabel(manutMapActionId), descricao: `[${manutMapActionId}] ${getMapLabel(manutMapActionId)} OK - sem manutenção`, acao: "ok", tempoEstimado: 0, executado: true });
                    }
                    const { data: refreshedList } = await refetchOS();
                    const updOS = (refreshedList as typeof osList | undefined)?.find(o => o.id === selectedOSManut.id);
                    if (updOS) setSelectedOSManut(updOS);
                  } catch (err) { console.error("Erro ao marcar OK:", err); }
                  setManutMapActionOpen(false);
                }}
                className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700 text-white font-bold py-3 rounded-xl mb-3"
                data-testid={`btn-manut-map-ok-${manutMapActionId}`}
              >
                <CheckCircle2 className="w-4 h-4" /> OK - Sem Manutenção
              </button>

              <div className="flex gap-3 mt-0">
                <button onClick={() => setManutMapActionOpen(false)}
                  className="flex-1 bg-slate-100 text-slate-700 font-bold py-3 rounded-xl">
                  Cancelar
                </button>
                <button
                  onClick={async () => {
                    let desc = "";
                    const categoria = manutMapActionId.startsWith("catr-") ? "catracas" : isQuintaRodaId(manutMapActionId) ? "quinta_roda" : isEletricaId(manutMapActionId) ? "eletrica" : isEstruturalId(manutMapActionId) ? "estrutural" : isPneumaticaId(manutMapActionId) ? "pneumatica" : (manutMapActionId.includes("-p") ? "mecanica" : "borracharia");
                    if (manutMapActionType === "troca") {
                      if (manutMapActionId.includes("-p") || manutMapActionId.startsWith("catr-") || isQuintaRodaId(manutMapActionId) || isEletricaId(manutMapActionId) || isEstruturalId(manutMapActionId) || isPneumaticaId(manutMapActionId)) {
                        if (!manutMapActionLocal) { setManutMapActionErro("Selecione o componente para troca"); return; }
                        const compNome = manutMapActionLocal === "Outros" ? (manutMapActionLocalOutros.trim() || "Outros") : manutMapActionLocal;
                        desc = `Troca de ${compNome.toLowerCase()}`;
                      } else {
                        desc = "Troca de pneu";
                      }
                    } else {
                      const local = manutMapActionLocal === "Outros" ? manutMapActionLocalOutros : manutMapActionLocal;
                      if (!local) { setManutMapActionErro("Selecione onde será feito o serviço"); return; }
                      if (!manutMapActionAcao) { setManutMapActionErro("Selecione o que será feito"); return; }
                      desc = `${manutMapActionAcao} - ${local}`;
                    }
                    if (!manutMapActionTempo) { setManutMapActionErro("Informe o tempo estimado"); return; }
                    setManutMapActionErro("");
                    try {
                      const lbl = getMapLabel(manutMapActionId);
                      const acao = manutMapActionType === "troca" ? "trocar" : (manutMapActionAcao || "ajustar").toLowerCase();
                      const tempoNum = parseInt(manutMapActionTempo || "0") || 30;
                      if (manutMapActionExistingItemId) {
                        await handleReclassificarParaManutencao(selectedOSManut.id, manutMapActionExistingItemId, acao, tempoNum);
                        await updateOSItem(selectedOSManut.id, manutMapActionExistingItemId, {
                          descricao: `${lbl} ${manutMapActionId}: ${desc}`,
                          observacao: manutMapActionObs || null,
                        });
                      } else {
                        await createOSItem(selectedOSManut.id, {
                          categoria,
                          item: lbl,
                          descricao: `${lbl} ${manutMapActionId}: ${desc}`,
                          acao,
                          tempoEstimado: tempoNum,
                          inicioTimer: Date.now(),
                        });
                      }
                      const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOSManut.rodas || "{}"); } catch { return {}; } })();
                      const prefix = manutMapActionType === "troca" ? "[TROCA]" : "[FERRAMENTA]";
                      const obsSuffix = manutMapActionObs ? ` | Obs: ${manutMapActionObs}` : "";
                      rodasParsed[manutMapActionId] = `${prefix} ${desc} | Tempo: ${manutMapActionTempo}min${obsSuffix}`;
                      await updateOS(selectedOSManut.id, { rodas: JSON.stringify(rodasParsed) });
                      await refetchOS();
                      const updated = osList.find(o => o.id === selectedOSManut.id);
                      if (updated) setSelectedOSManut(updated);
                      setManutMapActionOpen(false);
                      setManutMapActionExistingItemId(null);
                    } catch (err) {
                      console.error("Erro ao adicionar item:", err);
                      setManutMapActionErro("Erro ao adicionar item");
                    }
                  }}
                  className={`flex-1 font-bold py-3 rounded-xl text-white shadow-lg ${manutMapActionType === "troca" ? "bg-orange-500 shadow-orange-500/30" : "bg-blue-500 shadow-blue-500/30"}`}>
                  Salvar
                </button>
              </div>
            </div>
          </div>
        )}


        {manutReclassOkOpen && selectedOSManut && manutReclassOkItemId && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center" onClick={() => setManutReclassOkOpen(false)}>
            <div className="bg-white rounded-t-2xl sm:rounded-2xl p-6 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Marcar como OK</h3>
                  <p className="text-sm text-slate-500">{manutReclassOkItemName}</p>
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4">
                <p className="text-sm text-amber-800 font-medium">Este item estava marcado para manutenção. Deseja reclassificar como OK (sem necessidade de manutenção)?</p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setManutReclassOkOpen(false)} className="flex-1 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl" data-testid="btn-cancel-reclass-ok">
                  Cancelar
                </button>
                <button onClick={async () => {
                  await handleReclassificarParaOk(selectedOSManut.id, manutReclassOkItemId);
                  setManutReclassOkOpen(false);
                  setManutReclassOkItemId(null);
                }} className="flex-1 py-3 bg-emerald-500 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/30" data-testid="btn-confirm-reclass-ok">
                  Sim, está OK
                </button>
              </div>
            </div>
          </div>
        )}

        {manutReclassManutOpen && selectedOSManut && manutReclassManutItemId && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center" onClick={() => setManutReclassManutOpen(false)}>
            <div className="bg-white rounded-t-2xl sm:rounded-2xl p-6 w-full max-w-sm shadow-2xl overflow-y-auto max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                  <Wrench className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Reclassificar para Manutenção</h3>
                  <p className="text-sm text-slate-500">{manutReclassManutItemName}</p>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-2">O que será feito?</label>
                  <div className="grid grid-cols-3 gap-2">
                    {["Trocar", "Ajustar", "Soldar"].map((acao) => (
                      <button key={acao} onClick={() => setManutReclassManutAcao(acao.toLowerCase())}
                        className={`py-3 rounded-xl text-sm font-bold transition-all ${manutReclassManutAcao === acao.toLowerCase() ? "bg-amber-500 text-white shadow-md shadow-amber-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                        data-testid={`btn-reclass-acao-${acao.toLowerCase()}`}>
                        {acao}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-2">Tempo estimado</label>
                  <div className="grid grid-cols-4 gap-2 mb-3">
                    {[15, 30, 45, 60, 90, 120].map(t => (
                      <button key={t} onClick={() => setManutReclassManutTempo(`${t}`)}
                        className={`py-2 rounded-xl text-xs font-bold transition-all ${manutReclassManutTempo === `${t}` ? "bg-amber-500 text-white shadow-md shadow-amber-500/30" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                        {t}'
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-2">Observação</label>
                  <textarea placeholder="Por que precisa de manutenção?" value={manutReclassManutObs}
                    onChange={(e) => setManutReclassManutObs(e.target.value)}
                    className="w-full h-20 p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm resize-none" />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button onClick={() => setManutReclassManutOpen(false)}
                  className="flex-1 bg-slate-100 text-slate-700 font-bold py-3 rounded-xl" data-testid="btn-cancel-reclass-manut">
                  Cancelar
                </button>
                <button
                  disabled={!manutReclassManutAcao || !manutReclassManutTempo}
                  onClick={async () => {
                    const acao = manutReclassManutAcao === "trocar" ? "trocar" : manutReclassManutAcao === "soldar" ? "soldar" : "ajustar";
                    const tempo = parseInt(manutReclassManutTempo || "0") || 30;
                    await handleReclassificarParaManutencao(selectedOSManut.id, manutReclassManutItemId, acao, tempo);
                    if (manutReclassManutObs.trim()) {
                      await updateOSItem(selectedOSManut.id, manutReclassManutItemId, { observacao: manutReclassManutObs.trim() });
                    }
                    await refetchOS();
                    const updated = osList.find(o => o.id === selectedOSManut.id);
                    if (updated) setSelectedOSManut(updated);
                    setManutReclassManutOpen(false);
                    setManutReclassManutItemId(null);
                  }}
                  className={`flex-1 font-bold py-3 rounded-xl text-white shadow-lg ${!manutReclassManutAcao || !manutReclassManutTempo ? "bg-slate-300" : "bg-amber-500 shadow-amber-500/30"}`}
                  data-testid="btn-confirm-reclass-manut">
                  Salvar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Add Item Form (modal-like, above footer) */}
        {showManutAddItemForm && (() => {
          const formMapCats = ["borracharia", "mecanica", "catracas", "quinta_roda", "eletrica", "estrutural", "pneumatica"];
          const formIsMapCat = formMapCats.includes(manutNovoItemCat);
          const formRodasObj: Record<string, string> = (() => { try { return JSON.parse(selectedOSManut.rodas || "{}"); } catch { return {}; } })();
          const formPlacasObj = {
            sr1: selectedOSManut.placa || "",
            sr2: selectedOSManut.placa2 || "",
            sr3: selectedOSManut.tipoConjunto === "tritrem" ? (selectedOSManut.placa3 || "") : undefined,
          };
          const openMapAction = (wId: string, type: "troca" | "ferramenta") => {
            setShowManutAddItemForm(false);
            setManutMapActionId(wId);
            setManutMapActionExistingItemId(null);
            setManutMapActionType(type);
            setManutMapActionDesc(type === "troca" ? "Troca de pneu" : "");
            setManutMapActionTempo("");
            setManutMapActionLocal("");
            setManutMapActionLocalOutros("");
            setManutMapActionAcao("");
            setManutMapActionObs("");
            setManutMapActionErro("");
            setManutMapActionOpen(true);
          };
          return (
            <div className="fixed inset-0 z-50 bg-black/40 flex items-end" onClick={() => setShowManutAddItemForm(false)}>
              <div className="w-full bg-white rounded-t-2xl p-5 shadow-2xl max-h-[85vh] overflow-y-auto space-y-4" onClick={(e) => e.stopPropagation()}>
                <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-2" />
                <h4 className="font-bold text-amber-800">Novo Item de Manutenção</h4>
                {manutActiveMapCat ? (
                  <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    <span className="text-xs font-medium text-slate-500">Categoria:</span>
                    <span className="text-sm font-bold text-slate-700">{CATEGORIAS.find(c => c.id === manutActiveMapCat)?.label}</span>
                    <span className="text-xs text-slate-400 ml-auto italic">mapa aberto</span>
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-medium text-slate-500 mb-2 block">Categoria <span className="text-red-500">*</span></label>
                    <Select value={manutNovoItemCat} onValueChange={(v) => { setManutNovoItemCat(v); setManutNovoItemItem(""); setManutNovoItemItemCustom(""); setManutNovoItemOutros(false); }}>
                      <SelectTrigger className="h-12 bg-white"><SelectValue placeholder="Selecione a categoria" /></SelectTrigger>
                      <SelectContent>{CATEGORIAS.map(cat => (<SelectItem key={cat.id} value={cat.id}>{cat.label}</SelectItem>))}</SelectContent>
                    </Select>
                  </div>
                )}

                {manutNovoItemCat && formIsMapCat && !manutNovoItemOutros && selectedOSManut.tipoConjunto && (
                  <>
                    <p className="text-xs text-slate-500">Toque em um ponto do mapa para registrar o serviço</p>
                    <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 overflow-x-auto">
                      {manutNovoItemCat === "borracharia" && (
                        <TruckBorrachariaMap
                          tipo={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                          rodas={formRodasObj} placas={formPlacasObj} showIcons={false}
                          manutStatus={{}} wheelActions={{}}
                          onWheelClick={() => {}} onWheelClear={() => {}}
                          onTrocaClick={(wId) => openMapAction(wId, "troca")}
                          onWrenchClick={(wId) => openMapAction(wId, "ferramenta")}
                          onOkClick={() => {}}
                        />
                      )}
                      {manutNovoItemCat === "mecanica" && (
                        <TruckMecanicaMap
                          tipo={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                          rodas={formRodasObj} placas={formPlacasObj} showIcons={false}
                          manutStatus={{}} wheelActions={{}}
                          onPointClick={() => {}} onPointClear={() => {}}
                          onTrocaClick={(wId) => openMapAction(wId, "troca")}
                          onWrenchClick={(wId) => openMapAction(wId, "ferramenta")}
                          onOkClick={() => {}}
                        />
                      )}
                      {manutNovoItemCat === "catracas" && (
                        <TruckCatracasMap
                          tipoConjunto={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                          rodas={formRodasObj} manutStatus={{}} showIcons={false}
                          onPointClick={() => {}}
                          onTrocaClick={(wId) => openMapAction(wId, "troca")}
                          onWrenchClick={(wId) => openMapAction(wId, "ferramenta")}
                          onOkClick={() => {}}
                        />
                      )}
                      {manutNovoItemCat === "quinta_roda" && (
                        <TruckQuintaRodaMap
                          tipoConjunto={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                          rodas={formRodasObj} manutStatus={{}} showIcons={false}
                          onPointClick={() => {}}
                          onTrocaClick={(wId) => openMapAction(wId, "troca")}
                          onWrenchClick={(wId) => openMapAction(wId, "ferramenta")}
                          onOkClick={() => {}}
                        />
                      )}
                      {manutNovoItemCat === "eletrica" && (
                        <TruckEletricaMap
                          tipoConjunto={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                          rodas={formRodasObj} manutStatus={{}} showIcons={false}
                          onPointClick={() => {}}
                          onTrocaClick={(wId) => openMapAction(wId, "troca")}
                          onWrenchClick={(wId) => openMapAction(wId, "ferramenta")}
                          onOkClick={() => {}}
                        />
                      )}
                      {manutNovoItemCat === "estrutural" && (
                        <TruckEstruturalMap
                          tipoConjunto={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                          rodas={formRodasObj} manutStatus={{}} showIcons={false}
                          onPointClick={() => {}}
                          onTrocaClick={(wId) => openMapAction(wId, "troca")}
                          onWrenchClick={(wId) => openMapAction(wId, "ferramenta")}
                          onOkClick={() => {}}
                        />
                      )}
                      {manutNovoItemCat === "pneumatica" && (
                        <TruckPneumaticaMap
                          tipoConjunto={selectedOSManut.tipoConjunto as "bitrem" | "tritrem"}
                          rodas={formRodasObj} manutStatus={{}} showIcons={false}
                          onPointClick={() => {}}
                          onTrocaClick={(wId) => openMapAction(wId, "troca")}
                          onWrenchClick={(wId) => openMapAction(wId, "ferramenta")}
                          onOkClick={() => {}}
                        />
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setShowManutAddItemForm(false)} className="flex-1 py-3 bg-slate-200 text-slate-700 rounded-xl font-bold text-sm">Cancelar</button>
                      <button onClick={() => setManutNovoItemOutros(true)} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm border border-slate-300">Não está no mapa</button>
                    </div>
                  </>
                )}

                {manutNovoItemCat && (!formIsMapCat || manutNovoItemOutros) && (
                  <>
                    <div>
                      <label className="text-xs font-medium text-slate-500 mb-2 block">Item <span className="text-red-500">*</span></label>
                      <Select value={manutNovoItemItem} onValueChange={setManutNovoItemItem}>
                        <SelectTrigger className="h-12 bg-white"><SelectValue placeholder="Selecione o item" /></SelectTrigger>
                        <SelectContent>{CATEGORIAS_ITENS[manutNovoItemCat as keyof typeof CATEGORIAS_ITENS]?.itens.map(item => (<SelectItem key={item} value={item}>{item}</SelectItem>))}</SelectContent>
                      </Select>
                      {manutNovoItemItem === "Outros" && (<Input placeholder="Especifique o item..." value={manutNovoItemItemCustom} onChange={(e) => setManutNovoItemItemCustom(e.target.value)} className="h-12 bg-white mt-2" />)}
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-500 mb-2 block">Descrição do Problema <span className="text-red-500">*</span></label>
                      <Input placeholder="Descreva o problema encontrado" value={manutNovoItemDesc} onChange={(e) => setManutNovoItemDesc(e.target.value)} className="h-12 bg-white" />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-500 mb-2 block">Ação Necessária <span className="text-red-500">*</span></label>
                      <div className="grid grid-cols-3 gap-2">
                        {ACOES_MANUTENCAO.map(acao => (
                          <button key={acao.id} onClick={() => setManutNovoItemAcao(acao.id)} className={`py-3 rounded-xl font-bold text-sm transition-all ${manutNovoItemAcao === acao.id ? `${acao.color} text-white shadow-md` : 'bg-slate-100 text-slate-600'}`}>{acao.label}</button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-500 mb-2 block">Tempo Estimado <span className="text-red-500">*</span></label>
                      <div className="flex gap-2 flex-wrap">
                        {TEMPOS_PRESET.map(t => (<button key={t} onClick={() => setManutNovoItemTempo(String(t))} className={`px-3 py-2 rounded-lg font-bold text-sm ${manutNovoItemTempo === String(t) ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600'}`}>{t}min</button>))}
                        <Input placeholder="Outro..." value={TEMPOS_PRESET.includes(Number(manutNovoItemTempo)) ? "" : manutNovoItemTempo} onChange={(e) => setManutNovoItemTempo(e.target.value)} className="h-10 w-24 bg-white" />
                      </div>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button onClick={() => setShowManutAddItemForm(false)} className="flex-1 py-3 bg-slate-200 text-slate-700 rounded-xl font-bold text-sm">Cancelar</button>
                      <button
                        onClick={() => { handleManutAddItem(selectedOSManut.id); setShowManutAddItemForm(false); }}
                        disabled={!manutNovoItemCat || !manutNovoItemDesc.trim() || !manutNovoItemItem || (manutNovoItemItem === "Outros" && !manutNovoItemItemCustom.trim()) || !manutNovoItemAcao || !manutNovoItemTempo}
                        className="flex-1 py-3 bg-amber-500 disabled:bg-slate-300 text-white rounded-xl font-bold text-sm"
                      >Adicionar</button>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })()}

        {/* Picker unificado Manutenção - Concluir/Aguardando Peça/Aguardando Aprovação */}
        {manutItemPickerOpen && manutItemPickerId && selectedOSManut && (() => {
          const wId = manutItemPickerId;
          const rodasParsed: Record<string, string> = (() => { try { return JSON.parse(selectedOSManut.rodas || "{}"); } catch { return {}; } })();
          const wheelDesc = rodasParsed[wId] || "";
          const diagDesc = wheelDesc.replace(/^\[(TROCA|FERRAMENTA|OK)\]\s*/, "").replace(/\s*\|.*$/, "").trim();
          // Reutiliza o mesmo lookup que constrói manutStatusMap para garantir determinismo
          // entre os pontos do mapa e o picker.
          const matchedItem = findManutItemForWheel(selectedOSManut.itens, wId, diagDesc);
          const itemId = matchedItem?.id || 0;
          const isExecutado = matchedItem?.executado || false;
          const isOk = matchedItem?.acao === "ok";
          const aguardandoPeca = matchedItem?.aguardandoPeca || false;
          const aguardandoAprovacao = matchedItem?.aguardandoAprovacao || false;
          return (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center" onClick={() => setManutItemPickerOpen(false)}>
              <div className="bg-white rounded-t-2xl sm:rounded-2xl p-6 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="mb-4">
                  <h3 className="text-lg font-bold text-slate-800">Manutenção do Item</h3>
                  <p className="text-sm text-slate-500 mt-1">{getMapLabel(wId)}</p>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  <button
                    type="button"
                    disabled={!itemId || isExecutado || isOk}
                    onClick={() => {
                      setManutItemPickerOpen(false);
                      setManutMapCompleteWheelId(wId);
                      setManutMapCompleteObs("");
                      setManutMapCompleteOpen(true);
                    }}
                    className="h-14 flex items-center justify-center gap-2 rounded-xl border-2 border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 text-emerald-700 font-bold transition"
                    data-testid="btn-manut-picker-concluir"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>{isExecutado ? "Já concluído" : "Concluir"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!itemId || isOk}
                    onClick={() => {
                      setManutItemPickerOpen(false);
                      if (aguardandoPeca) {
                        handleUpdateItemPeca(selectedOSManut.id, itemId, false);
                      } else {
                        setManutPecaItemId(itemId);
                        setManutPecaText("");
                      }
                    }}
                    className="h-14 flex items-center justify-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 text-amber-700 font-bold transition"
                    data-testid="btn-manut-picker-peca"
                  >
                    <Package className="w-5 h-5" />
                    <span>{aguardandoPeca ? "Cancelar Aguardando Peça" : "Aguardando Peça"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!itemId || isOk}
                    onClick={() => {
                      setManutItemPickerOpen(false);
                      if (aguardandoAprovacao) {
                        handleUpdateItemAprovacao(selectedOSManut.id, itemId, false);
                      } else {
                        setManutAprovacaoItemId(itemId);
                        setManutAprovacaoText("");
                      }
                    }}
                    className="h-14 flex items-center justify-center gap-2 rounded-xl border-2 border-purple-300 bg-purple-50 hover:bg-purple-100 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 text-purple-700 font-bold transition"
                    data-testid="btn-manut-picker-aprovacao"
                  >
                    <ThumbsUp className="w-5 h-5" />
                    <span>{aguardandoAprovacao ? "Cancelar Aguardando Aprovação" : "Aguardando Aprovação"}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setManutItemPickerOpen(false)}
                  className="w-full mt-4 py-2 text-sm text-slate-500 hover:text-slate-700 font-medium"
                  data-testid="btn-manut-picker-cancelar"
                >
                  Cancelar
                </button>
              </div>
            </div>
          );
        })()}

        {/* Footer com opções de encaminhamento */}
        <div className="bg-white border-t shadow-lg p-4">
          <div className="flex gap-2 items-center">
            <button
              onClick={() => {
                setShowManutAddItemForm(true);
                if (manutActiveMapCat) {
                  setManutNovoItemCat(manutActiveMapCat);
                  setManutNovoItemOutros(true);
                } else {
                  setManutNovoItemCat("");
                  setManutNovoItemOutros(false);
                }
                setManutNovoItemItem(""); setManutNovoItemItemCustom(""); setManutNovoItemDesc(""); setManutNovoItemAcao(""); setManutNovoItemTempo(null);
              }}
              className="flex items-center gap-1 px-4 py-3 rounded-xl font-bold text-sm text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
              Adicionar
            </button>
            {deduplicateItemsByPoint(selectedOSManut.itens).every(i => i.executado || i.acao === "ok" || isSupersededItem(i, deduplicateItemsByPoint(selectedOSManut.itens))) ? (
              <button
                onClick={() => handleManutEncaminhar(selectedOSManut.id, "qualidade")}
                className="flex-1 py-3 bg-gradient-to-r from-teal-500 to-teal-600 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg"
              >
                <CheckCircle className="w-4 h-4" />
                Encaminhar para Qualidade
              </button>
            ) : (
              <div className="flex-1 text-center">
                <p className="text-sm text-slate-500 font-medium">
                  {selectedOSManut.itens.filter(i => !i.executado && !isSupersededItem(i, selectedOSManut.itens)).length} item(s) pendente(s)
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ACOMPANHAR - Lista por Status
  if (step === "acompanhar") {
    const StatusSection = ({ title, status, items }: { title: string; status: OS["status"]; items: OS[] }) => {
      if (items.length === 0) return null;
      const info = getStatusInfo(status);
      return (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3 px-1">
            <div className={`w-3 h-3 rounded-full ${info.color}`} />
            <h2 className="text-sm font-bold text-slate-600 uppercase tracking-wide">{title}</h2>
            <Badge variant="secondary" className="ml-auto text-xs">{items.length}</Badge>
          </div>
          <div className="space-y-2">
            {items.map(os => (
              <Card 
                key={os.id} 
                className={`border-l-4 ${info.border} p-4 bg-white shadow-sm active:scale-[0.98] transition-transform cursor-pointer`}
                onClick={() => setSelectedOSDetail(os)}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div className="bg-slate-100 rounded-lg p-2">
                      <Truck className="w-5 h-5 text-slate-600" />
                    </div>
                    <div>
                      <span className="font-bold text-lg text-slate-800">{os.placa}</span>
                      <div className="text-xs text-slate-500">{os.empresa} • {os.transportadora}</div>
                    </div>
                  </div>
                  <Badge className={`${info.bg} ${info.text} border-0`}>#{os.numero}</Badge>
                </div>

                {/* Itens aguardando peça na lista geral */}
                {os.itens.some(i => i.aguardandoPeca) && (
                  <div className="mt-2 space-y-1">
                    {os.itens.filter(i => i.aguardandoPeca).map(item => (
                      <div key={item.id} className="flex items-center gap-2 bg-amber-50 px-2 py-1 rounded border border-amber-100">
                        <Package className="w-3 h-3 text-amber-600" />
                        <span className="text-[10px] font-bold text-amber-800 uppercase">
                          {item.item === "Outros" && item.descricaoCustom ? item.descricaoCustom : item.item || item.descricao}:
                        </span>
                        <span className="text-[11px] text-amber-700 truncate">{item.pecaSolicitada}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Show total OS timer for maintenance */}
                {status === "manutencao" && os.itens.some(i => i.inicioTimer) && (
                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <OSTimer os={os} />
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      );
    };

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <Header showBack onBack={() => goHome()} title="Ordens de Serviço" />

        <div className="px-4 py-4 pb-6">
          <StatusSection title="Diagnóstico Técnico" status="diagnostico" items={groupedOS.diagnostico} />
          <StatusSection title="Em Manutenção" status="manutencao" items={groupedOS.manutencao} />
          <StatusSection title="Verificação Final" status="qualidade" items={groupedOS.qualidade} />
          <StatusSection title="Aguardando Peça" status="aguardando_peca" items={groupedOS.aguardando_peca} />
          <StatusSection title="Aguardando Aprovação" status="aguardando_aprovacao" items={groupedOS.aguardando_aprovacao} />
          <StatusSection title="Finalizadas" status="finalizado" items={groupedOS.finalizado} />
        </div>

        {/* Modal de Detalhes da OS (Visualização) */}
        {selectedOSDetail && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
            <div className="bg-white w-full sm:max-w-lg sm:rounded-2xl h-[90vh] sm:h-auto sm:max-h-[85vh] flex flex-col shadow-2xl animate-in slide-in-from-bottom duration-300">
              <div className="p-4 border-b flex items-center justify-between bg-slate-50 sm:rounded-t-2xl">
                <div>
                  <h3 className="text-xl font-bold text-slate-800">{selectedOSDetail.placa}</h3>
                  <p className="text-sm text-slate-500">OS #{selectedOSDetail.numero}</p>
                </div>
                <button 
                  onClick={() => setSelectedOSDetail(null)}
                  className="p-2 bg-slate-200 text-slate-600 rounded-full hover:bg-slate-300 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {/* Status e Infos */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Status Atual</span>
                    <Badge className={`${getStatusInfo(selectedOSDetail.status).bg} ${getStatusInfo(selectedOSDetail.status).text} border-0`}>
                      {getStatusInfo(selectedOSDetail.status).label}
                    </Badge>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Empresa</span>
                    <p className="font-bold text-slate-700 text-sm truncate">{selectedOSDetail.empresa}</p>
                  </div>
                </div>

                {/* Responsáveis */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Responsáveis</h4>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                        <User className="w-4 h-4 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Aberto por</p>
                        <p className="text-sm font-medium text-slate-700">{selectedOSDetail.responsavel}</p>
                      </div>
                    </div>
                    {selectedOSDetail.responsavelDiagnosticoNome && (
                      <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-xl border border-blue-100">
                        <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
                          <ClipboardList className="w-4 h-4 text-white" />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-blue-400 uppercase">Diagnóstico por</p>
                          <p className="text-sm font-medium text-blue-700">{selectedOSDetail.responsavelDiagnosticoNome}</p>
                        </div>
                      </div>
                    )}
                    {selectedOSDetail.responsavelManutencaoNome && (
                      <div className="flex items-center gap-3 p-3 bg-amber-50 rounded-xl border border-amber-100">
                        <div className="w-8 h-8 bg-amber-500 rounded-lg flex items-center justify-center">
                          <Wrench className="w-4 h-4 text-white" />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-amber-400 uppercase">Manutenção por</p>
                          <p className="text-sm font-medium text-amber-700">{selectedOSDetail.responsavelManutencaoNome}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Itens */}
                <div className="space-y-3 pb-4">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Itens da Manutenção ({selectedOSDetail.itens.length})</h4>
                  <div className="space-y-3">
                    {selectedOSDetail.itens.map((item, idx) => {
                      const cat = CATEGORIAS.find(c => c.id === item.categoria);
                      return (
                        <Card key={item.id} className="p-3 bg-white border shadow-none">
                          <div className="flex items-start justify-between gap-3 mb-2">
                            <div className="flex items-center gap-2">
                              <div className={`w-2 h-2 rounded-full ${item.executado ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                              <span className="text-[10px] font-bold text-slate-400 uppercase">{cat?.label}</span>
                            </div>
                            {item.executado && <Badge className="bg-emerald-100 text-emerald-700 text-[10px] py-0">Concluído</Badge>}
                          </div>
                          <p className="text-sm font-bold text-slate-800 mb-2">{item.descricao?.startsWith("[OUTROS]") ? item.descricao.replace(/^\[OUTROS\]\s*/, "") : item.descricao}</p>

                          {!item.executado && item.tempoEstimado && item.tempoEstimado > 0 && (
                            <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-100">
                              <Clock className="w-3 h-3 text-slate-500" />
                              <span className="text-xs text-slate-600 font-medium">{item.tempoEstimado} min estimados</span>
                            </div>
                          )}

                          {item.aguardandoPeca && (
                            <div className="mt-2 p-2 bg-amber-50 rounded-lg border border-amber-100 flex items-center gap-2">
                              <Package className="w-3 h-3 text-amber-600" />
                              <span className="text-[10px] font-bold text-amber-800 uppercase">Aguardando: {item.pecaSolicitada}</span>
                            </div>
                          )}
                        </Card>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border-t sm:rounded-b-2xl">
                <Button 
                  variant="outline" 
                  className="w-full h-12 border-slate-300 text-slate-600 font-bold rounded-xl"
                  onClick={() => setSelectedOSDetail(null)}
                >
                  Fechar Visualização
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Nav */}
        <div className="bg-white border-t shadow-lg flex justify-around py-4 px-6 mt-4">
          <button className="flex flex-col items-center gap-1 text-slate-400">
            <Clock className="w-6 h-6" />
            <span className="text-xs">Histórico</span>
          </button>
          <button onClick={() => goHome()} className="flex flex-col items-center gap-1 text-primary">
            <Home className="w-6 h-6" />
            <span className="text-xs font-medium">Início</span>
          </button>
          <button className="flex flex-col items-center gap-1 text-slate-400">
            <User className="w-6 h-6" />
            <span className="text-xs">Perfil</span>
          </button>
        </div>
      </div>
    );
  }

  // STEP: NOME
  if (step === "nome") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => { resetForm(); goHome(); }} title="Identificação" />
        <ProgressIndicator current={1} total={7} />

        <div className="flex-1 flex flex-col p-6 gap-6">
          <div className="text-center mb-4">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <User className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-xl font-bold text-slate-800">Quem está abrindo a OS?</h2>
            <p className="text-slate-500 text-sm">Digite seu nome completo</p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Nome</label>
              <Input 
                placeholder="Ex: João"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="h-14 text-lg bg-slate-50 border-slate-200 rounded-xl focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Sobrenome</label>
              <Input 
                placeholder="Ex: Silva"
                value={sobrenome}
                onChange={(e) => setSobrenome(e.target.value)}
                className="h-14 text-lg bg-slate-50 border-slate-200 rounded-xl focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
        </div>

        <div className="p-6 pt-0">
          <button
            onClick={() => setStep("empresa")}
            disabled={!nome || !sobrenome}
            className="w-full bg-gradient-to-r from-primary to-primary/90 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold text-lg py-4 px-6 rounded-xl shadow-lg shadow-primary/30 disabled:shadow-none transition-all"
          >
            Continuar
          </button>
        </div>
      </div>
    );
  }

  // STEP: EMPRESA
  if (step === "empresa") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => setStep("nome")} title="Empresa" />
        <ProgressIndicator current={2} total={7} />

        <div className="flex-1 flex flex-col p-6">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <Building2 className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-xl font-bold text-slate-800">Selecione a Empresa</h2>
          </div>

          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            {["SUZANO", "LIBRELATO"].map((empNome) => (
              <button 
                key={empNome} 
                onClick={() => { setEmpresa(empNome); setStep("transportadora"); }}
                className={`w-full py-4 px-5 rounded-xl font-semibold text-left transition-all flex items-center justify-between ${
                  empresa === empNome 
                    ? "bg-primary text-white shadow-lg shadow-primary/30" 
                    : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                {empNome}
                <ChevronRight className="w-5 h-5 opacity-50" />
              </button>
            ))}
            <div className="space-y-3">
              <button 
                onClick={() => setEmpresa("OUTRAS")}
                className={`w-full py-4 px-5 rounded-xl font-semibold text-left transition-all flex items-center justify-between ${
                  empresa === "OUTRAS" 
                    ? "bg-primary text-white shadow-lg shadow-primary/30" 
                    : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                OUTRAS
                <ChevronRight className="w-5 h-5 opacity-50" />
              </button>
              {empresa === "OUTRAS" && (
                <div className="mt-2 flex gap-2 animate-in fade-in slide-in-from-top-2">
                  <Input
                    placeholder="Nome da empresa"
                    value={outraEmpresa}
                    onChange={(e) => setOutraEmpresa(e.target.value)}
                    className="h-14 text-lg bg-slate-50 border-slate-200 rounded-xl"
                    autoFocus
                  />
                  <Button
                    className="h-14 px-8 rounded-xl font-bold"
                    disabled={!outraEmpresa.trim()}
                    onClick={() => setStep("transportadora")}
                  >
                    OK
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // STEP: TRANSPORTADORA
  if (step === "transportadora") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => setStep("empresa")} title="Transportadora" />
        <ProgressIndicator current={3} total={7} />

        <div className="flex-1 flex flex-col p-6">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <Truck className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-xl font-bold text-slate-800">Selecione a Transportadora</h2>
          </div>

          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            {transportadorasList.map((transp) => (
              <button 
                key={transp.id} 
                onClick={() => { setTransportadora(transp.nome); setStep("conjunto"); }}
                className={`w-full py-4 px-5 rounded-xl font-semibold text-left transition-all flex items-center justify-between ${
                  transportadora === transp.nome 
                    ? "bg-primary text-white shadow-lg shadow-primary/30" 
                    : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                {transp.nome}
                <ChevronRight className="w-5 h-5 opacity-50" />
              </button>
            ))}
            <div className="space-y-3">
              <button 
                onClick={() => setTransportadora("OUTRAS")}
                className={`w-full py-4 px-5 rounded-xl font-semibold text-left transition-all flex items-center justify-between ${
                  transportadora === "OUTRAS" 
                    ? "bg-primary text-white shadow-lg shadow-primary/30" 
                    : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                OUTRAS
                <ChevronRight className="w-5 h-5 opacity-50" />
              </button>
              {transportadora === "OUTRAS" && (
                <div className="mt-2 flex gap-2 animate-in fade-in slide-in-from-top-2">
                  <Input
                    placeholder="Nome da transportadora"
                    value={outraTransportadora}
                    onChange={(e) => setOutraTransportadora(e.target.value)}
                    className="h-14 text-lg bg-slate-50 border-slate-200 rounded-xl"
                    autoFocus
                  />
                  <Button
                    className="h-14 px-8 rounded-xl font-bold"
                    disabled={!outraTransportadora.trim()}
                    onClick={() => setStep("conjunto")}
                  >
                    OK
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // STEP: CONJUNTO
  if (step === "conjunto") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => setStep("transportadora")} title="Tipo de Conjunto" />
        <ProgressIndicator current={4} total={7} />

        <div className="flex-1 flex flex-col justify-center p-4">
          <div className="text-center mb-6">
            <h2 className="text-xl font-bold text-slate-800">Qual o tipo de conjunto?</h2>
            <p className="text-slate-500 text-sm">Selecione Bitrem ou Tritrem</p>
          </div>

          <div className="flex gap-4 items-stretch">
            <button
              data-testid="btn-bitrem"
              onClick={() => { setTipoConjunto("bitrem"); setConjunto("Bitrem"); }}
              className={`flex-1 py-4 px-3 rounded-2xl font-bold transition-all flex flex-col items-center gap-2 ${
                tipoConjunto === "bitrem" 
                  ? "bg-gradient-to-br from-green-500 to-green-700 text-white shadow-lg shadow-green-500/30 ring-4 ring-green-300" 
                  : "bg-slate-50 text-slate-700 hover:bg-slate-100 border-2 border-slate-200"
              }`}
            >
              <img 
                src="/images/bitrem.png" 
                alt="Bitrem"
                className="h-32 object-contain mb-1"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
              <span className="text-xl">Bitrem</span>
              <span className="text-xs font-normal opacity-80">2 semi-reboques</span>
            </button>
            <button
              data-testid="btn-tritrem"
              onClick={() => { setTipoConjunto("tritrem"); setConjunto("Tritrem"); }}
              className={`flex-1 py-4 px-3 rounded-2xl font-bold transition-all flex flex-col items-center gap-2 ${
                tipoConjunto === "tritrem" 
                  ? "bg-gradient-to-br from-red-500 to-red-700 text-white shadow-lg shadow-red-500/30 ring-4 ring-red-300" 
                  : "bg-slate-50 text-slate-700 hover:bg-slate-100 border-2 border-slate-200"
              }`}
            >
              <img 
                src="/images/tritrem.png" 
                alt="Tritrem"
                className="h-32 object-contain mb-1"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
              <span className="text-xl">Tritrem</span>
              <span className="text-xs font-normal opacity-80">3 semi-reboques</span>
            </button>
          </div>
        </div>

        <div className="p-6 pt-0">
          <button
            onClick={() => setStep("placa")}
            disabled={!tipoConjunto}
            className="w-full bg-gradient-to-r from-primary to-primary/90 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold text-lg py-4 px-6 rounded-xl shadow-lg shadow-primary/30 disabled:shadow-none transition-all"
            data-testid="btn-conjunto-continuar"
          >
            Continuar
          </button>
        </div>
      </div>
    );
  }

  // STEP: PLACA
  if (step === "placa") {
    const placasPreenchidas = placa.length >= 7 && placa2.length >= 7 && (tipoConjunto !== "tritrem" || placa3.length >= 7);

    const renderPlacaField = (label: string, value: string, onChange: (v: string) => void, testId: string) => (
      <div className="w-full max-w-sm mb-4">
        <p className="text-sm font-semibold text-slate-700 mb-2 text-center">{label}</p>
        <div className="bg-white border-[4px] border-slate-800 rounded-xl overflow-hidden shadow-lg focus-within:ring-2 focus-within:ring-primary focus-within:border-primary transition-all">
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 py-1.5 flex items-center justify-between px-3">
            <div className="flex items-center gap-1">
              <div className="w-5 h-5 bg-blue-400/30 rounded flex items-center justify-center">
                <span className="text-[7px] text-white font-bold">&#9733;</span>
              </div>
              <span className="text-[10px] text-white font-bold tracking-wider">MERCOSUL</span>
            </div>
            <span className="text-xs text-white font-bold tracking-widest">BRASIL</span>
            <div className="w-6 h-4 bg-gradient-to-b from-green-500 to-green-600 rounded flex items-center justify-center">
              <span className="text-[7px]">BR</span>
            </div>
          </div>
          <div className="py-3 px-4 bg-white">
            <div className="flex items-center justify-center">
              <span className="text-xs text-slate-400 font-bold mr-2">BR</span>
              <input 
                type="text"
                placeholder="ABC1D23"
                value={value}
                onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7))}
                className="text-center text-3xl font-black tracking-[0.15em] border-none outline-none ring-0 w-full h-12 bg-transparent placeholder:text-slate-300"
                maxLength={7}
                data-testid={testId}
              />
            </div>
          </div>
        </div>
      </div>
    );

    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => setStep("conjunto")} title="Placas do Veículo" />
        <ProgressIndicator current={5} total={7} />

        <div className="flex flex-col items-center p-6">
          <Badge className={`mb-4 text-sm px-4 py-1 ${tipoConjunto === "bitrem" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"} border-0`}>
            {tipoConjunto === "bitrem" ? "Bitrem - 2 Semi-reboques" : "Tritrem - 3 Semi-reboques"}
          </Badge>

          {renderPlacaField("Placa 1 - Semi-reboque 1", placa, setPlaca, "input-placa1")}
          {renderPlacaField(
            tipoConjunto === "tritrem" ? "Placa 2 - Semi-reboque 2" : "Placa 2 - Semi-reboque 2 (Opcional)", 
            placa2, setPlaca2, "input-placa2"
          )}
          {tipoConjunto === "tritrem" && renderPlacaField("Placa 3 - Semi-reboque 3", placa3, setPlaca3, "input-placa3")}

          <p className="text-slate-500 text-xs text-center mb-4">
            Formato Mercosul (ex: ABC1D23)
          </p>
        </div>

        <div className="p-6 pt-0">
          <button
            onClick={() => setStep("categoria")}
            disabled={!placasPreenchidas}
            className="w-full bg-gradient-to-r from-primary to-primary/90 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold text-lg py-4 px-6 rounded-xl shadow-lg shadow-primary/30 disabled:shadow-none transition-all"
            data-testid="btn-placa-continuar"
          >
            Continuar
          </button>
        </div>
      </div>
    );
  }

  // STEP: CATEGORIA
  if (step === "categoria") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => setStep("placa")} title="Categoria" />
        <ProgressIndicator current={6} total={7} />

        <div className="flex-1 flex flex-col p-6">
          <div className="text-center mb-6">
            <h2 className="text-xl font-bold text-slate-800">Qual a categoria do serviço?</h2>
            <p className="text-slate-500 text-sm">Selecione para adicionar itens</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {CATEGORIAS.map((cat) => {
              const Icon = cat.icon;
              return (
                <button 
                  key={cat.id} 
                  onClick={() => { setCategoriaAtual(cat.id); setStep("itens"); setOsOutrosOpen(false); setOsOutrosNome(""); setOsOutrosDesc(""); }}
                  className={`py-6 px-4 rounded-2xl font-semibold transition-all flex flex-col items-center gap-3 bg-gradient-to-br ${cat.color} text-white shadow-lg hover:scale-[1.02] active:scale-[0.98]`}
                >
                  <Icon className="w-8 h-8" />
                  <span className="text-sm">{cat.label}</span>
                </button>
              );
            })}
          </div>

          {itens.length > 0 && (
            <div className="mt-6 pt-6 border-t border-slate-100">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-slate-700">Itens adicionados</span>
                <Badge variant="secondary">{itens.length}</Badge>
              </div>
              <button
                onClick={() => setStep("resumo")}
                className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-bold py-4 px-6 rounded-xl shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" />
                Revisar e Finalizar
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // STEP: ITENS
  if (step === "itens") {
    const categoriaInfo = CATEGORIAS.find(c => c.id === categoriaAtual);
    const Icon = categoriaInfo?.icon || Wrench;
    const itensCategoria = itens.filter(i => i.categoria === categoriaAtual);
    const isBorracharia = categoriaAtual === "borracharia";
    const isMecanica = categoriaAtual === "mecanica";
    const isCatracas = categoriaAtual === "catracas";
    const isQuintaRoda = categoriaAtual === "quinta_roda";
    const isEletrica = categoriaAtual === "eletrica";
    const isEstrutural = categoriaAtual === "estrutural";
    const isPneumatica = categoriaAtual === "pneumatica";

    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => setStep("categoria")} title={categoriaInfo?.label || "Itens"} />

        <div className={`bg-gradient-to-r ${categoriaInfo?.color} p-4 flex items-center gap-3`}>
          <Icon className="w-6 h-6 text-white" />
          <span className="text-white font-bold">{categoriaInfo?.label}</span>
          {itensCategoria.length > 0 && (
            <Badge className="bg-white/20 text-white border-0 ml-auto">{itensCategoria.length} itens</Badge>
          )}
        </div>

        <div className="flex flex-col p-6">
          {isBorracharia && tipoConjunto && (
            <div className="mb-6 border-2 border-slate-200 rounded-xl p-4 bg-slate-50">
              <TruckBorrachariaMap
                tipo={tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasSelecionadas}
                placas={{
                  cavalo: placa,
                  sr1: placa,
                  sr2: placa2,
                  sr3: tipoConjunto === "tritrem" ? placa3 : undefined,
                }}
                onWheelClick={(wheelId) => {
                  setWheelModalId(wheelId);
                  setWheelModalDesc(rodasSelecionadas[wheelId] || "");
                  setWheelModalOpen(true);
                }}
                onWheelClear={(wheelId) => {
                  const updated = { ...rodasSelecionadas };
                  delete updated[wheelId];
                  setRodasSelecionadas(updated);
                }}
              />
            </div>
          )}

          {isMecanica && tipoConjunto && (
            <div className="mb-6 border-2 border-slate-200 rounded-xl p-4 bg-slate-50">
              <TruckMecanicaMap
                tipo={tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasSelecionadas}
                placas={{
                  cavalo: placa,
                  sr1: placa,
                  sr2: placa2,
                  sr3: tipoConjunto === "tritrem" ? placa3 : undefined,
                }}
                onPointClick={(pointId) => {
                  setWheelModalId(pointId);
                  setWheelModalDesc(rodasSelecionadas[pointId] || "");
                  setWheelModalOpen(true);
                }}
                onPointClear={(pointId) => {
                  const updated = { ...rodasSelecionadas };
                  delete updated[pointId];
                  setRodasSelecionadas(updated);
                }}
              />
            </div>
          )}

          {isCatracas && tipoConjunto && (
            <div className="mb-6 border-2 border-slate-200 rounded-xl p-4 bg-slate-50">
              <TruckCatracasMap
                tipoConjunto={tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasSelecionadas}
                placas={{
                  sr1: placa,
                  sr2: placa2,
                  sr3: tipoConjunto === "tritrem" ? placa3 : undefined,
                }}
                onPointClick={(id) => {
                  setWheelModalId(id);
                  setWheelModalDesc(rodasSelecionadas[id] || "");
                  setWheelModalOpen(true);
                }}
              />
            </div>
          )}

          {isQuintaRoda && tipoConjunto && (
            <div className="mb-6 border-2 border-slate-200 rounded-xl p-4 bg-slate-50">
              <TruckQuintaRodaMap
                tipoConjunto={tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasSelecionadas}
                placas={{
                  sr1: placa,
                  sr2: placa2,
                  sr3: tipoConjunto === "tritrem" ? placa3 : undefined,
                }}
                onPointClick={(id) => {
                  setWheelModalId(id);
                  setWheelModalDesc(rodasSelecionadas[id] || "");
                  setWheelModalOpen(true);
                }}
              />
            </div>
          )}

          {isEletrica && tipoConjunto && (
            <div className="mb-6 border-2 border-slate-200 rounded-xl p-4 bg-slate-50">
              <TruckEletricaMap
                tipoConjunto={tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasSelecionadas}
                placas={{
                  sr1: placa,
                  sr2: placa2,
                  sr3: tipoConjunto === "tritrem" ? placa3 : undefined,
                }}
                onPointClick={(id) => {
                  setWheelModalId(id);
                  setWheelModalDesc(rodasSelecionadas[id] || "");
                  setWheelModalOpen(true);
                }}
              />
            </div>
          )}

          {isEstrutural && tipoConjunto && (
            <div className="mb-6 border-2 border-slate-200 rounded-xl p-4 bg-slate-50">
              <TruckEstruturalMap
                tipoConjunto={tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasSelecionadas}
                placas={{
                  sr1: placa,
                  sr2: placa2,
                  sr3: tipoConjunto === "tritrem" ? placa3 : undefined,
                }}
                onPointClick={(id) => {
                  setWheelModalId(id);
                  setWheelModalDesc(rodasSelecionadas[id] || "");
                  setWheelModalOpen(true);
                }}
              />
            </div>
          )}

          {isPneumatica && tipoConjunto && (
            <div className="mb-6 border-2 border-slate-200 rounded-xl p-4 bg-slate-50">
              <TruckPneumaticaMap
                tipoConjunto={tipoConjunto as "bitrem" | "tritrem"}
                rodas={rodasSelecionadas}
                placas={{
                  sr1: placa,
                  sr2: placa2,
                  sr3: tipoConjunto === "tritrem" ? placa3 : undefined,
                }}
                onPointClick={(id) => {
                  setWheelModalId(id);
                  setWheelModalDesc(rodasSelecionadas[id] || "");
                  setWheelModalOpen(true);
                }}
              />
            </div>
          )}

          {/* Outros (item não mapeado) - para categorias com mapa */}
          {(isBorracharia || isMecanica || isCatracas || isQuintaRoda || isEletrica || isEstrutural || isPneumatica) && (
            <div className="mt-4">
              {itensCategoria.filter(i => i.descricao.startsWith("[OUTROS]")).map((item, idx) => (
                <div key={item.id} className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-3 flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold text-amber-500">OUTROS {idx + 1}</span>
                    <p className="text-slate-700 font-medium">{item.descricao.replace("[OUTROS] ", "")}</p>
                  </div>
                  <button onClick={() => handleRemoveItem(item.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {!osOutrosOpen ? (
                <button
                  onClick={() => setOsOutrosOpen(true)}
                  className="w-full border-2 border-dashed border-slate-300 text-slate-500 hover:border-orange-400 hover:text-orange-500 font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors"
                  data-testid="btn-outros-nao-mapeado"
                >
                  <Plus className="w-4 h-4" />
                  Adicionar item não mapeado
                </button>
              ) : (
                <div className="bg-amber-50 border-2 border-amber-200 border-dashed rounded-xl p-4 space-y-3">
                  <h4 className="font-bold text-amber-800 text-sm">Item não mapeado (Outros)</h4>
                  <div>
                    <label className="text-xs font-medium text-slate-500 mb-1 block">Nome do item <span className="text-red-500">*</span></label>
                    <Input
                      placeholder="Ex: Parachoque, Escada, Gancho..."
                      value={osOutrosNome}
                      onChange={(e) => setOsOutrosNome(e.target.value)}
                      className="h-11 bg-white"
                      data-testid="input-outros-nome"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500 mb-1 block">O que precisa ser feito? <span className="text-red-500">*</span></label>
                    <Textarea
                      placeholder="Descreva o problema ou serviço necessário..."
                      value={osOutrosDesc}
                      onChange={(e) => setOsOutrosDesc(e.target.value)}
                      className="h-20 bg-white resize-none"
                      data-testid="input-outros-desc"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                      <Camera className="w-3 h-3" />
                      Foto (opcional)
                    </label>
                    {osOutrosFotoUrl ? (
                      <div className="relative">
                        <img src={osOutrosFotoUrl} alt="Foto" className="w-full h-28 object-cover rounded-xl border" />
                        <button onClick={() => setOsOutrosFotoUrl("")} className="absolute top-1.5 right-1.5 p-1.5 bg-red-500 text-white rounded-full shadow">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center gap-2 p-3 bg-white border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-slate-50 hover:border-blue-400 transition-colors">
                        <Camera className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="text-xs text-slate-500">Tirar ou enviar foto</span>
                        <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            try {
                              const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) });
                              const { uploadURL, objectPath } = await res.json();
                              await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
                              setOsOutrosFotoUrl(objectPath);
                            } catch (err) { console.error("Erro upload:", err); }
                          }
                        }} />
                      </label>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setOsOutrosOpen(false); setOsOutrosNome(""); setOsOutrosDesc(""); setOsOutrosFotoUrl(""); }}
                      className="flex-1 bg-slate-200 text-slate-700 font-bold py-3 rounded-xl text-sm"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => {
                        if (osOutrosNome.trim() && osOutrosDesc.trim()) {
                          setItens([...itens, { id: itemCounter, categoria: categoriaAtual, descricao: `[OUTROS] ${osOutrosNome.trim()}: ${osOutrosDesc.trim()}`, fotoUrl: osOutrosFotoUrl || undefined }]);
                          setItemCounter(itemCounter + 1);
                          setOsOutrosNome("");
                          setOsOutrosDesc("");
                          setOsOutrosFotoUrl("");
                          setOsOutrosOpen(false);
                        }
                      }}
                      disabled={!osOutrosNome.trim() || !osOutrosDesc.trim()}
                      className="flex-1 bg-orange-500 disabled:bg-slate-300 text-white font-bold py-3 rounded-xl text-sm shadow-lg shadow-orange-500/30 disabled:shadow-none"
                      data-testid="btn-outros-adicionar"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {!isBorracharia && !isMecanica && !isCatracas && !isQuintaRoda && !isEletrica && !isEstrutural && !isPneumatica && itensCategoria.map((item, idx) => (
            <div key={item.id} className="bg-slate-50 rounded-xl p-4 mb-3 flex items-start justify-between">
              <div>
                <span className="text-xs font-bold text-slate-400">ITEM {idx + 1}</span>
                <p className="text-slate-700 font-medium">{item.descricao?.startsWith("[OUTROS]") ? item.descricao.replace(/^\[OUTROS\]\s*/, "") : item.descricao}</p>
              </div>
              <button onClick={() => handleRemoveItem(item.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}

          {!isBorracharia && !isMecanica && !isCatracas && !isQuintaRoda && !isEletrica && !isEstrutural && !isPneumatica && (
            <>
              <div className="mt-4">
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Descrição do Item {itensCategoria.length + 1}
                </label>
                <Textarea 
                  placeholder="Descreva o problema ou serviço necessário..."
                  value={descricaoItem}
                  onChange={(e) => setDescricaoItem(e.target.value)}
                  className="h-28 text-base bg-slate-50 border-slate-200 rounded-xl resize-none"
                  data-testid="input-descricao-item"
                />
              </div>
              <div className="mt-3">
                <label className="text-xs font-medium text-slate-500 mb-1.5 flex items-center gap-1">
                  <Camera className="w-3 h-3" />
                  Foto do Problema (opcional)
                </label>
                {addItemFotoUrl ? (
                  <div className="relative">
                    <img src={addItemFotoUrl} alt="Foto" className="w-full h-28 object-cover rounded-xl border" />
                    <button onClick={() => setAddItemFotoUrl("")} className="absolute top-1.5 right-1.5 p-1.5 bg-red-500 text-white rounded-full shadow">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center gap-2 p-3 bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-slate-100 hover:border-blue-400 transition-colors">
                    <Camera className="w-5 h-5 text-slate-400 shrink-0" />
                    <span className="text-sm text-slate-500">Tirar ou enviar foto</span>
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        try {
                          const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) });
                          const { uploadURL, objectPath } = await res.json();
                          await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
                          setAddItemFotoUrl(objectPath);
                        } catch (err) { console.error("Erro upload:", err); }
                      }
                    }} />
                  </label>
                )}
              </div>
              <button 
                onClick={handleAddItem} 
                disabled={!descricaoItem.trim()}
                className="mt-4 w-full bg-gradient-to-r from-orange-500 to-orange-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold py-4 px-6 rounded-xl shadow-lg shadow-orange-500/30 disabled:shadow-none flex items-center justify-center gap-2"
                data-testid="btn-adicionar-item"
              >
                <Plus className="w-5 h-5" />
                Adicionar Item
              </button>
            </>
          )}

        </div>

        <div className="p-6 pt-0 flex gap-3">
          <button 
            onClick={() => setStep("categoria")} 
            className="flex-1 bg-slate-100 text-slate-700 font-bold py-4 px-4 rounded-xl"
          >
            + Categoria
          </button>
          <button 
            onClick={() => setStep("resumo")} 
            disabled={itens.length === 0}
            className="flex-1 bg-gradient-to-r from-primary to-primary/90 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold py-4 px-4 rounded-xl shadow-lg shadow-primary/30 disabled:shadow-none"
          >
            Finalizar
          </button>
        </div>

        {wheelModalOpen && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setWheelModalOpen(false)}>
            <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-lg font-bold text-slate-800 mb-1">
                {isEletrica ? "Elétrica" : isEstrutural ? "Estrutural" : isPneumatica ? "Pneumática" : isQuintaRoda ? "5ª Roda" : isCatracas ? "Catraca" : isMecanica ? "Ponto" : "Roda"}: {wheelModalId}
              </h3>
              <p className="text-sm text-slate-500 mb-4">
                {isEletrica ? "Descreva o problema elétrico deste ponto" : isEstrutural ? "Descreva o problema estrutural deste ponto" : isPneumatica ? "Descreva o problema pneumático deste ponto" : isQuintaRoda ? "Descreva o problema deste ponto de 5ª roda" : isCatracas ? "Descreva o problema desta catraca" : isMecanica ? "Descreva o problema deste ponto" : "Descreva o problema desta roda"}
              </p>
              <Textarea
                placeholder={isEletrica ? "Ex: Sinaleira queimada, chicote partido..." : isEstrutural ? "Ex: Paralama amassado, chassi trincado..." : isPneumatica ? "Ex: Mangueira vazando, válvula com folga..." : isQuintaRoda ? "Ex: Pino-rei desgastado, folga na 5ª roda..." : isCatracas ? "Ex: Catraca travada, desgastada..." : isMecanica ? "Ex: Vazamento, folga..." : "Ex: Pneu careca, desgaste irregular..."}
                value={wheelModalDesc}
                onChange={(e) => setWheelModalDesc(e.target.value)}
                className="h-24 mb-3 text-base bg-slate-50 border-slate-200 rounded-xl resize-none"
                data-testid="input-wheel-description"
              />
              {/* Foto na abertura */}
              <div className="mb-4">
                <label className="text-xs font-medium text-slate-500 mb-1.5 flex items-center gap-1">
                  <Camera className="w-3 h-3" />
                  Foto do Problema (opcional)
                </label>
                {wheelModalFotoUrl ? (
                  <div className="relative">
                    <img src={wheelModalFotoUrl} alt="Foto" className="w-full h-32 object-cover rounded-xl border" />
                    <button onClick={() => setWheelModalFotoUrl("")} className="absolute top-1.5 right-1.5 p-1.5 bg-red-500 text-white rounded-full shadow">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className={`flex items-center gap-2 p-3 bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-slate-100 hover:border-blue-400 transition-colors ${wheelModalFotoLoading ? "opacity-50 pointer-events-none" : ""}`}>
                    <Camera className="w-5 h-5 text-slate-400 shrink-0" />
                    <span className="text-sm text-slate-600">{wheelModalFotoLoading ? "Enviando..." : "Tirar ou enviar foto"}</span>
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setWheelModalFotoLoading(true);
                        try {
                          const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) });
                          const { uploadURL, objectPath } = await res.json();
                          await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
                          setWheelModalFotoUrl(objectPath);
                        } catch (err) { console.error("Erro upload:", err); }
                        setWheelModalFotoLoading(false);
                      }
                    }} />
                  </label>
                )}
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => { setWheelModalOpen(false); setWheelModalFotoUrl(""); }}
                  className="flex-1 bg-slate-100 text-slate-700 font-bold py-3 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    if (wheelModalDesc.trim()) {
                      setRodasSelecionadas({ ...rodasSelecionadas, [wheelModalId]: wheelModalDesc.trim() });
                      const existingItem = itens.find(i => i.categoria === categoriaAtual && i.descricao.startsWith(`[${wheelModalId}]`));
                      if (existingItem) {
                        setItens(itens.map(i => i.id === existingItem.id ? { ...i, descricao: `[${wheelModalId}] ${wheelModalDesc.trim()}`, fotoUrl: wheelModalFotoUrl || i.fotoUrl } : i));
                      } else {
                        setItens([...itens, { id: itemCounter, categoria: categoriaAtual, descricao: `[${wheelModalId}] ${wheelModalDesc.trim()}`, fotoUrl: wheelModalFotoUrl || undefined }]);
                        setItemCounter(itemCounter + 1);
                      }
                    } else {
                      const updated = { ...rodasSelecionadas };
                      delete updated[wheelModalId];
                      setRodasSelecionadas(updated);
                      setItens(itens.filter(i => !(i.categoria === categoriaAtual && i.descricao.startsWith(`[${wheelModalId}]`))));
                    }
                    setWheelModalOpen(false);
                    setWheelModalFotoUrl("");
                  }}
                  className="flex-1 bg-gradient-to-r from-primary to-primary/90 text-white font-bold py-3 rounded-xl shadow-lg"
                  data-testid="btn-save-wheel"
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // STEP: RESUMO
  if (step === "resumo") {
    const empresaFinal = empresa === "OUTRAS" ? outraEmpresa : empresa;
    const transportadoraFinal = transportadora === "OUTRAS" ? outraTransportadora : transportadora;

    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Header showBack onBack={() => setStep("itens")} title="Resumo da OS" />

        <div className="flex-1 p-4 space-y-4">
          <Card className="p-4 bg-gradient-to-br from-primary to-primary/90 text-white shadow-lg">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
                <User className="w-7 h-7" />
              </div>
              <div>
                <span className="text-white/70 text-xs">Responsável</span>
                <h3 className="text-xl font-bold">{nome} {sobrenome}</h3>
              </div>
            </div>
          </Card>

          <Card className="p-4 bg-white shadow-md">
            <div className="flex items-center justify-between mb-2">
              <div>
                <span className="text-slate-500 text-xs">Placa 1 - SR1</span>
                <h3 className="text-2xl font-black text-slate-800 tracking-wider">{placa}</h3>
              </div>
              <Badge className={`border-0 text-lg px-4 py-1 ${tipoConjunto === "bitrem" ? "bg-green-100 text-green-700" : tipoConjunto === "tritrem" ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"}`}>
                {conjunto}
              </Badge>
            </div>
            {placa2 && (
              <div className="border-t border-slate-100 pt-2 mt-2">
                <span className="text-slate-500 text-xs">Placa 2 - SR2</span>
                <h3 className="text-xl font-black text-slate-800 tracking-wider">{placa2}</h3>
              </div>
            )}
            {placa3 && tipoConjunto === "tritrem" && (
              <div className="border-t border-slate-100 pt-2 mt-2">
                <span className="text-slate-500 text-xs">Placa 3 - SR3</span>
                <h3 className="text-xl font-black text-slate-800 tracking-wider">{placa3}</h3>
              </div>
            )}
          </Card>

          <div className="flex gap-2">
            <div className="flex-1 bg-white rounded-xl p-3 shadow-sm text-center">
              <span className="text-slate-500 text-xs block">Empresa</span>
              <span className="font-bold text-slate-800">{empresaFinal}</span>
            </div>
            <div className="flex-1 bg-white rounded-xl p-3 shadow-sm text-center">
              <span className="text-slate-500 text-xs block">Transportadora</span>
              <span className="font-bold text-slate-800">{transportadoraFinal}</span>
            </div>
          </div>

          {CATEGORIAS.filter(cat => itens.some(i => i.categoria === cat.id)).map(cat => {
            const Icon = cat.icon;
            return (
              <Card key={cat.id} className="overflow-hidden shadow-md">
                <div className={`bg-gradient-to-r ${cat.color} p-3 flex items-center gap-2`}>
                  <Icon className="w-5 h-5 text-white" />
                  <span className="text-white font-bold">{cat.label}</span>
                </div>
                <div className="bg-white">
                  {itens.filter(i => i.categoria === cat.id).map((item) => (
                    <div key={item.id} className="p-3 border-b last:border-b-0 border-slate-100">
                      <span className="text-slate-600">{item.descricao?.startsWith("[OUTROS]") ? item.descricao.replace(/^\[OUTROS\]\s*/, "") : item.descricao}</span>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>

        <div className="p-4 bg-white border-t shadow-lg flex gap-3">
          <button onClick={() => setStep("categoria")} className="flex-1 bg-slate-100 text-slate-700 font-bold py-4 px-4 rounded-xl">
            Editar
          </button>
          <button 
            onClick={handleCriarOS} 
            disabled={isProcessing}
            className={`flex-1 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-bold py-4 px-4 rounded-xl shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
            {isProcessing ? 'Criando...' : 'Criar OS'}
          </button>
        </div>
      </div>
    );
  }

  // STEP: SUCESSO
  if (step === "sucesso") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-500 to-emerald-600 flex flex-col">
        <div className="flex-1 flex flex-col justify-center items-center p-8 text-white">
          <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mb-6 animate-pulse">
            <CheckCircle2 className="w-14 h-14" />
          </div>

          <h1 className="text-3xl font-black mb-2">OS Criada!</h1>

          <div className="bg-white/20 rounded-2xl py-4 px-8 my-6 text-center">
            <span className="text-white/70 text-sm">Número da OS</span>
            <p className="text-4xl font-black">#{novaOS?.numero}</p>
          </div>

          <p className="text-white/80 text-center text-lg mt-4">
            A Ordem de Serviço foi aberta com sucesso e encaminhada para o<br/>
            <span className="font-bold">Diagnóstico Técnico</span>.
          </p>

          <p className="text-white/60 text-center text-sm mt-8 max-w-xs">
            O acesso para acompanhamento e diagnóstico será realizado através da placa do veículo.
          </p>
        </div>

        <div className="p-6">
          <button 
            onClick={() => { resetForm(); goHome(); }}
            className="w-full bg-white text-emerald-600 font-bold text-lg py-4 px-6 rounded-xl shadow-lg flex items-center justify-center gap-3"
          >
            <Home className="w-6 h-6" />
            Voltar ao Início
          </button>
        </div>
      </div>
    );
  }

  // QUALIDADE LOGIN
  if (step === "qualidade_login") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => { setQualSenha(""); setQualSenhaValida(false); setQualSenhaErro(""); setQualPendingOS(null); setStep("qualidade_lista"); }} title="Verificação Final" />

        <div className="flex-1 flex flex-col justify-center p-6">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-teal-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Lock className="w-10 h-10 text-teal-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">Verificação Final</h2>
            <p className="text-slate-500">Acesso por PIN para verificação</p>
          </div>

          <div className="space-y-4 max-w-sm mx-auto w-full">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">PIN de Acesso</label>
              <div className="flex gap-2">
                <Input 
                  type="password"
                  placeholder="4 dígitos"
                  maxLength={4}
                  value={qualSenha}
                  onChange={(e) => { 
                    setQualSenha(e.target.value.replace(/\D/g, '').slice(0, 4)); 
                    setQualSenhaValida(false);
                    setQualSenhaErro("");
                  }}
                  className="h-14 text-lg bg-slate-50 border-slate-200 rounded-xl tracking-widest flex-1"
                  data-testid="input-qual-senha"
                />
                <button
                  onClick={handleValidarSenhaQual}
                  disabled={qualSenha.length !== 4}
                  className={`px-6 rounded-xl font-bold transition-all ${
                    qualSenhaValida 
                      ? "bg-emerald-500 text-white" 
                      : "bg-slate-200 text-slate-600 disabled:opacity-50"
                  }`}
                  data-testid="button-validar-qual"
                >
                  {qualSenhaValida ? "OK" : "Validar"}
                </button>
              </div>
            </div>

            {qualSenhaValida && qualUser && (
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex items-center gap-3">
                <div className="bg-emerald-100 p-2 rounded-full">
                  <User className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-emerald-600 font-bold uppercase">Bem-vindo</p>
                  <p className="font-bold text-slate-800">{qualUser.nome}</p>
                </div>
              </div>
            )}

            {qualSenhaErro && (
              <p className="text-red-500 font-semibold text-sm text-center">{qualSenhaErro}</p>
            )}

            <button
              onClick={handleEntrarQualidade}
              disabled={!qualSenhaValida}
              className="w-full mt-6 bg-gradient-to-r from-teal-500 to-teal-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold text-lg py-4 px-6 rounded-xl shadow-lg shadow-teal-500/30 disabled:shadow-none transition-all"
              data-testid="button-entrar-qual"
            >
              Entrar no Painel
            </button>
          </div>
        </div>
      </div>
    );
  }

  // QUALIDADE - Sucesso ao finalizar (opção de ir para laudo)
  if (qualFinalizouOS) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50 to-white flex flex-col">
        <Header title="OS Finalizada" />

        <div className="flex-1 flex flex-col items-center justify-center p-8">
          <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center mb-6">
            <CheckCircle className="w-16 h-16 text-emerald-500" />
          </div>

          <h2 className="text-2xl font-bold text-slate-800 mb-2">OS #{qualFinalizouOS.numero} Finalizada!</h2>
          <p className="text-slate-500 text-center mb-8">A ordem de serviço foi aprovada e finalizada com sucesso.</p>

          <div className="w-full max-w-sm space-y-3">
            <button
              onClick={() => {
                setQualFinalizouOS(null);
                setStep("qualidade_lista");
              }}
              className="w-full bg-white hover:bg-slate-50 text-slate-700 font-bold text-lg py-4 px-6 rounded-xl shadow-md border border-slate-200 flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-5 h-5" />
              Voltar para Lista
            </button>
          </div>
        </div>
      </div>
    );
  }

  // QUALIDADE LISTA
  if (step === "qualidade_lista") {
    const osQualidade = osList.filter(os => os.status === "qualidade");

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <Header showBack onBack={() => { setQualSenha(""); setQualSenhaValida(false); goHome(); }} title="Verificação Final" />

        <div className="p-4 bg-gradient-to-r from-teal-500 to-teal-600 text-white">
          <div className="flex items-center gap-3">
            <User className="w-5 h-5" />
            <span className="font-medium">{qualUser ? `Responsável: ${qualUser.nome}` : "Selecione uma OS para verificar"}</span>
          </div>
          <p className="text-sm text-teal-100 mt-1">{osQualidade.length} OS aguardando verificação</p>
        </div>

        <div className="p-4 space-y-3">
          {osQualidade.length === 0 ? (
            <div className="text-center py-12">
              <CheckCircle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">Nenhuma OS aguardando verificação</p>
            </div>
          ) : (
            osQualidade.map(os => (
              <Card 
                key={os.id} 
                className="p-4 bg-white shadow-sm border-l-4 border-l-teal-500 cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => { setQualPendingOS(os); setQualSenha(""); setQualSenhaValida(false); setQualSenhaErro(""); }}
                data-testid={`card-os-qual-${os.numero}`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-black text-slate-800">#{os.numero}</span>
                      <Badge className="bg-teal-100 text-teal-700 border-0">{os.itens.length} itens</Badge>
                    </div>
                    <p className="text-slate-600 font-medium mt-1">{os.placa} • {os.conjunto}</p>
                    <p className="text-sm text-slate-400">{os.empresa} • {os.transportadora}</p>
                  </div>
                  <ChevronRight className="w-6 h-6 text-slate-400" />
                </div>
              </Card>
            ))
          )}
        </div>

        {/* Modal PIN de Qualidade */}
        {qualPendingOS && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => { setQualPendingOS(null); setQualSenha(""); setQualSenhaValida(false); setQualSenhaErro(""); }}>
            <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 animate-in fade-in zoom-in duration-200" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-center mb-4">
                <div className="w-[200px] h-[90px] bg-white border-[3px] border-slate-800 rounded-lg shadow-lg relative overflow-hidden flex flex-col">
                  <div className="w-full h-[24px] bg-[#003399] flex items-center justify-center">
                    <span className="text-white text-[10px] font-bold tracking-wider">BRASIL</span>
                  </div>
                  <div className="flex-1 flex items-center justify-center">
                    <span className="text-3xl font-black text-slate-900 tracking-wider">{qualPendingOS.placa}</span>
                  </div>
                </div>
              </div>
              <div className="text-center mb-4">
                <p className="text-sm text-slate-500 mb-1">OS #{qualPendingOS.numero} • {qualPendingOS.conjunto}</p>
                <p className="text-sm text-slate-500">{qualPendingOS.empresa}</p>
              </div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">PIN de Acesso</label>
              <div className="flex gap-2 mb-2">
                <Input
                  type="password"
                  placeholder="4 dígitos"
                  maxLength={4}
                  value={qualSenha}
                  onChange={(e) => { setQualSenha(e.target.value.replace(/\D/g, '').slice(0, 4)); setQualSenhaValida(false); setQualSenhaErro(""); }}
                  className="h-12 text-lg bg-slate-50 border-slate-200 rounded-xl tracking-widest flex-1"
                  data-testid="input-qual-senha-modal"
                  autoFocus
                />
                <button
                  onClick={handleValidarSenhaQual}
                  disabled={qualSenha.length !== 4}
                  className={`px-5 rounded-xl font-bold transition-all ${qualSenhaValida ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-600 disabled:opacity-50"}`}
                  data-testid="btn-qual-validar-modal"
                >
                  {qualSenhaValida ? "OK" : "Validar"}
                </button>
              </div>
              {qualSenhaValida && qualUser && (
                <p className="text-xs text-emerald-600 font-bold mb-2">Bem-vindo, {qualUser.nome}</p>
              )}
              {qualSenhaErro && (
                <p className="text-xs text-red-500 font-semibold mb-2">{qualSenhaErro}</p>
              )}
              <div className="flex gap-3 mt-4">
                <button
                  onClick={() => { setQualPendingOS(null); setQualSenha(""); setQualSenhaValida(false); setQualSenhaErro(""); }}
                  className="flex-1 py-3 px-4 rounded-xl border-2 border-slate-300 text-slate-600 font-bold hover:bg-slate-50 transition-colors"
                  data-testid="btn-qual-cancelar-modal"
                >
                  Cancelar
                </button>
                <button
                  onClick={async () => {
                    if (!qualPendingOS || !qualSenhaValida) return;
                    const os = qualPendingOS;
                    setQualPendingOS(null);
                    await handleSelecionarOSQual(os);
                  }}
                  disabled={!qualSenhaValida}
                  className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-teal-500 to-teal-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold shadow-lg shadow-teal-500/30 disabled:shadow-none transition-all"
                  data-testid="btn-qual-entrar-modal"
                >
                  Entrar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // QUALIDADE DETALHE - Checklist
  if (step === "qualidade_detalhe" && selectedOSQual) {
    const osAtualizada = osList.find(o => o.id === selectedOSQual.id) || selectedOSQual;

    // Detectar segunda inspeção (retrabalho): filtrar apenas os itens retornados
    const isRetrabalhoQual = (osAtualizada.tempoRetrabalho || 0) > 0;
    const itensParaInspecionar = isRetrabalhoQual
      ? osAtualizada.itens.filter(i => !!i.observacaoQualidade)
      : deduplicateItemsByPoint(osAtualizada.itens);
    const todosVerificados = itensParaInspecionar.length > 0 && itensParaInspecionar.every(i => qualChecklist[i.id] !== null && qualChecklist[i.id] !== undefined);
    const temNaoConforme = itensParaInspecionar.some(i => qualChecklist[i.id] === "nao_conforme");
    const todosConformes = todosVerificados && !temNaoConforme;

    return (
      <div className="bg-slate-100 pb-64">
        <Header showBack onBack={() => { setSelectedOSQual(null); setQualChecklist({}); setStep("qualidade_lista"); }} title={`Verificação #${osAtualizada.numero}`} />

        {/* OS Info */}
        <div className="p-4 bg-gradient-to-r from-teal-500 to-teal-600 text-white">
          <div className="flex items-center gap-4">
            <div className="bg-white/20 rounded-lg p-3">
              <Truck className="w-8 h-8" />
            </div>
            <div>
              <p className="font-bold text-xl">{osAtualizada.placa}</p>
              <p className="text-sm text-teal-100">{osAtualizada.conjunto} • {osAtualizada.empresa}</p>
            </div>
          </div>

          {/* Responsáveis */}
          <div className="mt-3 pt-3 border-t border-teal-400/30 space-y-1 text-sm">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-teal-200" />
              <span className="text-teal-100">Aberto por:</span>
              <span className="font-medium">{osAtualizada.responsavel}</span>
            </div>
            {osAtualizada.responsavelDiagnosticoNome && (
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-teal-200" />
                <span className="text-teal-100">Diagnóstico:</span>
                <span className="font-medium">{osAtualizada.responsavelDiagnosticoNome}</span>
              </div>
            )}
            {osAtualizada.responsavelManutencaoNome && (
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-teal-200" />
                <span className="text-teal-100">Manutenção:</span>
                <span className="font-medium">{osAtualizada.responsavelManutencaoNome}</span>
              </div>
            )}
            {qualUser && (
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-teal-200" />
                <span className="text-teal-100">Qualidade:</span>
                <span className="font-medium">{qualUser.nome}</span>
              </div>
            )}
          </div>
        </div>

        {/* Checklist Header */}
        <div className="p-4 bg-white border-b">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-800">Verificação de Itens</h3>
              <p className="text-sm text-slate-500">Marque cada item como conforme ou não conforme</p>
            </div>
            {isRetrabalhoQual && (
              <div className="flex items-center gap-1.5 bg-orange-100 border border-orange-300 rounded-lg px-3 py-2 shrink-0">
                <span className="text-orange-600 font-bold text-sm">↩</span>
                <span className="text-orange-700 font-bold text-sm">{itensParaInspecionar.length} retrabalho(s)</span>
              </div>
            )}
          </div>
        </div>

        {/* OS Timer (Total OS) */}
        <div className="px-4 pt-4 pb-2">
          <OSTimer os={osAtualizada} />
        </div>

        {/* Content: maps com verificação de qualidade inline */}
        <div className="pb-6">

        {/* Mapa de Borracharia */}
        {osAtualizada.tipoConjunto && (() => {
          try {
            const rodasObjBorr: Record<string, string> = (() => { try { return JSON.parse(osAtualizada.rodas || "{}"); } catch { return {}; } })();
            const hasBorrPoints = Object.keys(rodasObjBorr).some(k => (k.startsWith("cavalo-e") || (k.startsWith("sr") && k.includes("-e")) || k.endsWith("-estepe")) && !rodasObjBorr[k].startsWith("[OK]"));
            const borrItems = itensParaInspecionar.filter(i => i.categoria === "borracharia" && !i.descricao?.startsWith("[OUTROS]"));
            if (!hasBorrPoints && borrItems.length === 0) return null;
            return (
              <div className="px-4 pt-2">
                <div className="border border-teal-200 rounded-xl p-4 bg-teal-50/50">
                  {hasBorrPoints && (
                    <TruckBorrachariaMap
                      tipo={osAtualizada.tipoConjunto as "bitrem" | "tritrem"}
                      rodas={rodasObjBorr}
                      placas={{ cavalo: osAtualizada.placa, sr1: osAtualizada.placa2 || "", sr2: osAtualizada.tipoConjunto === "tritrem" ? (osAtualizada.placa3 || "") : (osAtualizada.placa2 || ""), sr3: osAtualizada.tipoConjunto === "tritrem" ? (osAtualizada.placa3 || "") : undefined }}
                      onWheelClick={() => {}}
                      readOnly={true}
                    />
                  )}
                  {borrItems.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-teal-200 space-y-1.5">
                      <p className="text-[10px] font-bold text-teal-600 uppercase tracking-wide">Verificação de Qualidade</p>
                      {borrItems.map(item => {
                        const status = qualChecklist[item.id];
                        const hQ = osHistorico.filter(h => h.osItemId === item.id && h.tipo === "qualidade");
                        const hLast = hQ.length > 0 ? hQ.sort((a, b) => new Date(b.dataRegistro).getTime() - new Date(a.dataRegistro).getTime())[0] : null;
                        const jaAprov = hLast?.resultado === "conforme" && item.executado;
                        const pM = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/);
                        const pId = item.descricao?.startsWith("[OUTROS]") ? (item.descricaoCustom || item.item || "") : (pM?.[1] || ""); const pDesc = pM?.[2] || item.descricao || "";
                        return (
                          <div key={item.id} className={`flex items-center gap-2 rounded-lg px-2 py-2 ${status === "conforme" ? "bg-emerald-50 border border-emerald-200" : status === "nao_conforme" ? "bg-red-50 border border-red-200" : "bg-white/80 border border-slate-200"}`}>
                            <div className="flex-1 min-w-0">
                              {pId && <span className="text-[10px] font-bold text-slate-400 block">{pId}</span>}
                              <p className="text-xs font-semibold text-slate-700 leading-tight">{pDesc}</p>
                              {item.observacaoQualidade && <p className="text-[10px] text-purple-600 italic mt-0.5 truncate">{item.observacaoQualidade}</p>}
                            </div>
                            {jaAprov ? (
                              <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] shrink-0">✓ Aprovado</Badge>
                            ) : (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button onClick={() => { handleQualCheckItem(item.id, "conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "conforme" ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200"}`}><CheckCircle className="w-4 h-4" /></button>
                                <button onClick={() => { handleQualCheckItem(item.id, "nao_conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "nao_conforme" ? "bg-red-500 text-white" : "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"}`}><XCircle className="w-4 h-4" /></button>
                                <label className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all ${item.fotoQualidade ? "bg-blue-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200 border border-slate-200"}`}><Camera className="w-3.5 h-3.5" /><input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { try { const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) }); const { uploadURL, objectPath } = await res.json(); await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } }); await handleQualSaveItemFoto(osAtualizada.id, item.id, objectPath); } catch (err) { console.error("Erro upload qualidade:", err); } } }} /></label>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          } catch { return null; }
        })()}

        {/* Mapa Mecânico - Visualização dos pontos diagnosticados */}
        {osAtualizada.rodas && osAtualizada.tipoConjunto && (() => {
          try {
            const rodasObj = JSON.parse(osAtualizada.rodas || "{}");
            const hasMechPoints = Object.keys(rodasObj).some(k => k.startsWith("sr") && k.includes("-p") && !(rodasObj[k] as string).startsWith("[OK]"));
            const mechItems = itensParaInspecionar.filter(i => i.categoria === "mecanica" && !i.descricao?.startsWith("[OUTROS]"));
            if (!hasMechPoints && mechItems.length === 0) return null;
            return (
              <div className="px-4 pt-2">
                <div className="border border-teal-200 rounded-xl p-4 bg-teal-50/50">
                  {hasMechPoints && (
                    <TruckMecanicaMap
                      tipo={osAtualizada.tipoConjunto as "bitrem" | "tritrem"}
                      rodas={rodasObj}
                      placas={{
                        cavalo: osAtualizada.placa,
                        sr1: osAtualizada.placa2 || "",
                        sr2: osAtualizada.tipoConjunto === "tritrem" ? (osAtualizada.placa3 || "") : (osAtualizada.placa2 || ""),
                        sr3: osAtualizada.tipoConjunto === "tritrem" ? (osAtualizada.placa3 || "") : undefined,
                      }}
                      onPointClick={() => {}}
                      onPointClear={() => {}}
                      readOnly={true}
                    />
                  )}
                  {mechItems.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-teal-200 space-y-1.5">
                      <p className="text-[10px] font-bold text-teal-600 uppercase tracking-wide">Verificação de Qualidade</p>
                      {mechItems.map(item => {
                        const status = qualChecklist[item.id];
                        const hQ = osHistorico.filter(h => h.osItemId === item.id && h.tipo === "qualidade");
                        const hLast = hQ.length > 0 ? hQ.sort((a, b) => new Date(b.dataRegistro).getTime() - new Date(a.dataRegistro).getTime())[0] : null;
                        const jaAprov = hLast?.resultado === "conforme" && item.executado;
                        const pM = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/);
                        const pId = item.descricao?.startsWith("[OUTROS]") ? (item.descricaoCustom || item.item || "") : (pM?.[1] || ""); const pDesc = pM?.[2] || item.descricao || "";
                        return (
                          <div key={item.id} className={`flex items-center gap-2 rounded-lg px-2 py-2 ${status === "conforme" ? "bg-emerald-50 border border-emerald-200" : status === "nao_conforme" ? "bg-red-50 border border-red-200" : "bg-white/80 border border-slate-200"}`}>
                            <div className="flex-1 min-w-0">
                              {pId && <span className="text-[10px] font-bold text-slate-400 block">{pId}</span>}
                              <p className="text-xs font-semibold text-slate-700 leading-tight">{pDesc}</p>
                              {item.observacaoQualidade && <p className="text-[10px] text-purple-600 italic mt-0.5 truncate">{item.observacaoQualidade}</p>}
                            </div>
                            {jaAprov ? (
                              <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] shrink-0">✓ Aprovado</Badge>
                            ) : (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button onClick={() => { handleQualCheckItem(item.id, "conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "conforme" ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200"}`}><CheckCircle className="w-4 h-4" /></button>
                                <button onClick={() => { handleQualCheckItem(item.id, "nao_conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "nao_conforme" ? "bg-red-500 text-white" : "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"}`}><XCircle className="w-4 h-4" /></button>
                                <label className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all ${item.fotoQualidade ? "bg-blue-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200 border border-slate-200"}`}><Camera className="w-3.5 h-3.5" /><input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { try { const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) }); const { uploadURL, objectPath } = await res.json(); await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } }); await handleQualSaveItemFoto(osAtualizada.id, item.id, objectPath); } catch (err) { console.error("Erro upload qualidade:", err); } } }} /></label>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          } catch { return null; }
        })()}

        {osAtualizada.rodas && osAtualizada.tipoConjunto && (() => {
          try {
            const rodasObj = JSON.parse(osAtualizada.rodas || "{}");
            const hasCatracasPoints = Object.keys(rodasObj).some(k => k.startsWith("catr-") && !(rodasObj[k] as string).startsWith("[OK]"));
            const catrItems = itensParaInspecionar.filter(i => i.categoria === "catracas" && !i.descricao?.startsWith("[OUTROS]"));
            if (!hasCatracasPoints && catrItems.length === 0) return null;
            return (
              <div className="px-4 pt-2">
                <div className="border border-teal-200 rounded-xl p-4 bg-teal-50/50">
                  <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Mapa de Catracas</h4>
                  {hasCatracasPoints && <TruckCatracasMap tipoConjunto={osAtualizada.tipoConjunto as "bitrem" | "tritrem"} rodas={rodasObj} onPointClick={() => {}} readOnly={true} />}
                  {catrItems.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-teal-200 space-y-1.5">
                      <p className="text-[10px] font-bold text-teal-600 uppercase tracking-wide">Verificação de Qualidade</p>
                      {catrItems.map(item => {
                        const status = qualChecklist[item.id];
                        const hQ = osHistorico.filter(h => h.osItemId === item.id && h.tipo === "qualidade");
                        const hLast = hQ.length > 0 ? hQ.sort((a, b) => new Date(b.dataRegistro).getTime() - new Date(a.dataRegistro).getTime())[0] : null;
                        const jaAprov = hLast?.resultado === "conforme" && item.executado;
                        const pM = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/); const pId = item.descricao?.startsWith("[OUTROS]") ? (item.descricaoCustom || item.item || "") : (pM?.[1] || ""); const pDesc = pM?.[2] || item.descricao || "";
                        return (
                          <div key={item.id} className={`flex items-center gap-2 rounded-lg px-2 py-2 ${status === "conforme" ? "bg-emerald-50 border border-emerald-200" : status === "nao_conforme" ? "bg-red-50 border border-red-200" : "bg-white/80 border border-slate-200"}`}>
                            <div className="flex-1 min-w-0">{pId && <span className="text-[10px] font-bold text-slate-400 block">{pId}</span>}<p className="text-xs font-semibold text-slate-700 leading-tight">{pDesc}</p>{item.observacaoQualidade && <p className="text-[10px] text-purple-600 italic mt-0.5 truncate">{item.observacaoQualidade}</p>}</div>
                            {jaAprov ? <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] shrink-0">✓ Aprovado</Badge> : (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button onClick={() => { handleQualCheckItem(item.id, "conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "conforme" ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200"}`}><CheckCircle className="w-4 h-4" /></button>
                                <button onClick={() => { handleQualCheckItem(item.id, "nao_conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "nao_conforme" ? "bg-red-500 text-white" : "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"}`}><XCircle className="w-4 h-4" /></button>
                                <label className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all ${item.fotoQualidade ? "bg-blue-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200 border border-slate-200"}`}><Camera className="w-3.5 h-3.5" /><input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { try { const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) }); const { uploadURL, objectPath } = await res.json(); await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } }); await handleQualSaveItemFoto(osAtualizada.id, item.id, objectPath); } catch (err) { console.error("Erro upload qualidade:", err); } } }} /></label>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          } catch { return null; }
        })()}

        {osAtualizada.rodas && osAtualizada.tipoConjunto && (() => {
          try {
            const rodasObj = JSON.parse(osAtualizada.rodas || "{}");
            const hasQuintaRodaPoints = Object.keys(rodasObj).some(k => k.startsWith("qr-") && !(rodasObj[k] as string).startsWith("[OK]"));
            const qrItems = itensParaInspecionar.filter(i => i.categoria === "quinta_roda" && !i.descricao?.startsWith("[OUTROS]"));
            if (!hasQuintaRodaPoints && qrItems.length === 0) return null;
            return (
              <div className="px-4 pt-2">
                <div className="border border-teal-200 rounded-xl p-4 bg-teal-50/50">
                  <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Mapa de 5ª Roda</h4>
                  {hasQuintaRodaPoints && <TruckQuintaRodaMap tipoConjunto={osAtualizada.tipoConjunto as "bitrem" | "tritrem"} rodas={rodasObj} onPointClick={() => {}} readOnly={true} />}
                  {qrItems.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-teal-200 space-y-1.5">
                      <p className="text-[10px] font-bold text-teal-600 uppercase tracking-wide">Verificação de Qualidade</p>
                      {qrItems.map(item => {
                        const status = qualChecklist[item.id];
                        const hQ = osHistorico.filter(h => h.osItemId === item.id && h.tipo === "qualidade");
                        const hLast = hQ.length > 0 ? hQ.sort((a, b) => new Date(b.dataRegistro).getTime() - new Date(a.dataRegistro).getTime())[0] : null;
                        const jaAprov = hLast?.resultado === "conforme" && item.executado;
                        const pM = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/); const pId = item.descricao?.startsWith("[OUTROS]") ? (item.descricaoCustom || item.item || "") : (pM?.[1] || ""); const pDesc = pM?.[2] || item.descricao || "";
                        return (
                          <div key={item.id} className={`flex items-center gap-2 rounded-lg px-2 py-2 ${status === "conforme" ? "bg-emerald-50 border border-emerald-200" : status === "nao_conforme" ? "bg-red-50 border border-red-200" : "bg-white/80 border border-slate-200"}`}>
                            <div className="flex-1 min-w-0">{pId && <span className="text-[10px] font-bold text-slate-400 block">{pId}</span>}<p className="text-xs font-semibold text-slate-700 leading-tight">{pDesc}</p>{item.observacaoQualidade && <p className="text-[10px] text-purple-600 italic mt-0.5 truncate">{item.observacaoQualidade}</p>}</div>
                            {jaAprov ? <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] shrink-0">✓ Aprovado</Badge> : (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button onClick={() => { handleQualCheckItem(item.id, "conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "conforme" ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200"}`}><CheckCircle className="w-4 h-4" /></button>
                                <button onClick={() => { handleQualCheckItem(item.id, "nao_conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "nao_conforme" ? "bg-red-500 text-white" : "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"}`}><XCircle className="w-4 h-4" /></button>
                                <label className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all ${item.fotoQualidade ? "bg-blue-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200 border border-slate-200"}`}><Camera className="w-3.5 h-3.5" /><input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { try { const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) }); const { uploadURL, objectPath } = await res.json(); await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } }); await handleQualSaveItemFoto(osAtualizada.id, item.id, objectPath); } catch (err) { console.error("Erro upload qualidade:", err); } } }} /></label>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          } catch { return null; }
        })()}

        {osAtualizada.tipoConjunto && osAtualizada.itens.some(i => i.categoria === "eletrica") && (() => {
          try {
            const rodasObj: Record<string, string> = (() => {
              const parsed: Record<string, string> = (() => { try { return JSON.parse(osAtualizada.rodas || "{}"); } catch { return {}; } })();
              if (!Object.keys(parsed).some(k => k.startsWith("ele-"))) { osAtualizada.itens.filter(i => i.categoria === "eletrica").forEach(item => { const match = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/); if (match) parsed[match[1]] = match[2]; }); }
              return parsed;
            })();
            const hasEletricaPoints = Object.keys(rodasObj).some(k => k.startsWith("ele-") && !(rodasObj[k] as string).startsWith("[OK]"));
            const eleItems = itensParaInspecionar.filter(i => i.categoria === "eletrica" && !i.descricao?.startsWith("[OUTROS]"));
            if (!hasEletricaPoints && eleItems.length === 0) return null;
            return (
              <div className="px-4 pt-2">
                <div className="border border-teal-200 rounded-xl p-4 bg-teal-50/50">
                  <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Mapa Elétrica</h4>
                  {hasEletricaPoints && <TruckEletricaMap tipoConjunto={osAtualizada.tipoConjunto as "bitrem" | "tritrem"} rodas={rodasObj} onPointClick={() => {}} readOnly={true} />}
                  {eleItems.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-teal-200 space-y-1.5">
                      <p className="text-[10px] font-bold text-teal-600 uppercase tracking-wide">Verificação de Qualidade</p>
                      {eleItems.map(item => {
                        const status = qualChecklist[item.id];
                        const hQ = osHistorico.filter(h => h.osItemId === item.id && h.tipo === "qualidade");
                        const hLast = hQ.length > 0 ? hQ.sort((a, b) => new Date(b.dataRegistro).getTime() - new Date(a.dataRegistro).getTime())[0] : null;
                        const jaAprov = hLast?.resultado === "conforme" && item.executado;
                        const pM = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/); const pId = item.descricao?.startsWith("[OUTROS]") ? (item.descricaoCustom || item.item || "") : (pM?.[1] || ""); const pDesc = pM?.[2] || item.descricao || "";
                        return (
                          <div key={item.id} className={`flex items-center gap-2 rounded-lg px-2 py-2 ${status === "conforme" ? "bg-emerald-50 border border-emerald-200" : status === "nao_conforme" ? "bg-red-50 border border-red-200" : "bg-white/80 border border-slate-200"}`}>
                            <div className="flex-1 min-w-0">{pId && <span className="text-[10px] font-bold text-slate-400 block">{pId}</span>}<p className="text-xs font-semibold text-slate-700 leading-tight">{pDesc}</p>{item.observacaoQualidade && <p className="text-[10px] text-purple-600 italic mt-0.5 truncate">{item.observacaoQualidade}</p>}</div>
                            {jaAprov ? <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] shrink-0">✓ Aprovado</Badge> : (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button onClick={() => { handleQualCheckItem(item.id, "conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "conforme" ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200"}`}><CheckCircle className="w-4 h-4" /></button>
                                <button onClick={() => { handleQualCheckItem(item.id, "nao_conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "nao_conforme" ? "bg-red-500 text-white" : "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"}`}><XCircle className="w-4 h-4" /></button>
                                <label className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all ${item.fotoQualidade ? "bg-blue-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200 border border-slate-200"}`}><Camera className="w-3.5 h-3.5" /><input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { try { const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) }); const { uploadURL, objectPath } = await res.json(); await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } }); await handleQualSaveItemFoto(osAtualizada.id, item.id, objectPath); } catch (err) { console.error("Erro upload qualidade:", err); } } }} /></label>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          } catch { return null; }
        })()}

        {osAtualizada.tipoConjunto && osAtualizada.itens.some(i => i.categoria === "estrutural") && (() => {
          try {
            const rodasObj: Record<string, string> = (() => {
              const parsed: Record<string, string> = (() => { try { return JSON.parse(osAtualizada.rodas || "{}"); } catch { return {}; } })();
              if (!Object.keys(parsed).some(k => k.startsWith("est-"))) { osAtualizada.itens.filter(i => i.categoria === "estrutural").forEach(item => { const match = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/); if (match) parsed[match[1]] = match[2]; }); }
              return parsed;
            })();
            const hasEstruturalPoints = Object.keys(rodasObj).some(k => k.startsWith("est-") && !(rodasObj[k] as string).startsWith("[OK]"));
            const estItems = itensParaInspecionar.filter(i => i.categoria === "estrutural" && !i.descricao?.startsWith("[OUTROS]"));
            if (!hasEstruturalPoints && estItems.length === 0) return null;
            return (
              <div className="px-4 pt-2">
                <div className="border border-teal-200 rounded-xl p-4 bg-teal-50/50">
                  <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Mapa Estrutural</h4>
                  {hasEstruturalPoints && <TruckEstruturalMap tipoConjunto={osAtualizada.tipoConjunto as "bitrem" | "tritrem"} rodas={rodasObj} onPointClick={() => {}} readOnly={true} />}
                  {estItems.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-teal-200 space-y-1.5">
                      <p className="text-[10px] font-bold text-teal-600 uppercase tracking-wide">Verificação de Qualidade</p>
                      {estItems.map(item => {
                        const status = qualChecklist[item.id];
                        const hQ = osHistorico.filter(h => h.osItemId === item.id && h.tipo === "qualidade");
                        const hLast = hQ.length > 0 ? hQ.sort((a, b) => new Date(b.dataRegistro).getTime() - new Date(a.dataRegistro).getTime())[0] : null;
                        const jaAprov = hLast?.resultado === "conforme" && item.executado;
                        const pM = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/); const pId = item.descricao?.startsWith("[OUTROS]") ? (item.descricaoCustom || item.item || "") : (pM?.[1] || ""); const pDesc = pM?.[2] || item.descricao || "";
                        return (
                          <div key={item.id} className={`flex items-center gap-2 rounded-lg px-2 py-2 ${status === "conforme" ? "bg-emerald-50 border border-emerald-200" : status === "nao_conforme" ? "bg-red-50 border border-red-200" : "bg-white/80 border border-slate-200"}`}>
                            <div className="flex-1 min-w-0">{pId && <span className="text-[10px] font-bold text-slate-400 block">{pId}</span>}<p className="text-xs font-semibold text-slate-700 leading-tight">{pDesc}</p>{item.observacaoQualidade && <p className="text-[10px] text-purple-600 italic mt-0.5 truncate">{item.observacaoQualidade}</p>}</div>
                            {jaAprov ? <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] shrink-0">✓ Aprovado</Badge> : (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button onClick={() => { handleQualCheckItem(item.id, "conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "conforme" ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200"}`}><CheckCircle className="w-4 h-4" /></button>
                                <button onClick={() => { handleQualCheckItem(item.id, "nao_conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "nao_conforme" ? "bg-red-500 text-white" : "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"}`}><XCircle className="w-4 h-4" /></button>
                                <label className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all ${item.fotoQualidade ? "bg-blue-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200 border border-slate-200"}`}><Camera className="w-3.5 h-3.5" /><input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { try { const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) }); const { uploadURL, objectPath } = await res.json(); await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } }); await handleQualSaveItemFoto(osAtualizada.id, item.id, objectPath); } catch (err) { console.error("Erro upload qualidade:", err); } } }} /></label>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          } catch { return null; }
        })()}

        {osAtualizada.tipoConjunto && osAtualizada.itens.some(i => i.categoria === "pneumatica") && (() => {
          try {
            const rodasObj: Record<string, string> = (() => {
              const parsed: Record<string, string> = (() => { try { return JSON.parse(osAtualizada.rodas || "{}"); } catch { return {}; } })();
              osAtualizada.itens.filter(i => i.categoria === "pneumatica" && !i.descricao?.startsWith("[OUTROS]")).forEach(item => { const match = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/); if (match && !parsed[match[1]]) parsed[match[1]] = match[2]; });
              return parsed;
            })();
            const hasPneumaticaPoints = Object.keys(rodasObj).some(k => k.startsWith("pneu-") && !(rodasObj[k] as string).startsWith("[OK]"));
            const pneuItems = itensParaInspecionar.filter(i => i.categoria === "pneumatica" && !i.descricao?.startsWith("[OUTROS]"));
            if (!hasPneumaticaPoints && pneuItems.length === 0) return null;
            return (
              <div className="px-4 pt-2">
                <div className="border border-teal-200 rounded-xl p-4 bg-teal-50/50">
                  <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Mapa Pneumático</h4>
                  {hasPneumaticaPoints && <TruckPneumaticaMap tipoConjunto={osAtualizada.tipoConjunto as "bitrem" | "tritrem"} rodas={rodasObj} onPointClick={() => {}} readOnly={true} />}
                  {pneuItems.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-teal-200 space-y-1.5">
                      <p className="text-[10px] font-bold text-teal-600 uppercase tracking-wide">Verificação de Qualidade</p>
                      {pneuItems.map(item => {
                        const status = qualChecklist[item.id];
                        const hQ = osHistorico.filter(h => h.osItemId === item.id && h.tipo === "qualidade");
                        const hLast = hQ.length > 0 ? hQ.sort((a, b) => new Date(b.dataRegistro).getTime() - new Date(a.dataRegistro).getTime())[0] : null;
                        const jaAprov = hLast?.resultado === "conforme" && item.executado;
                        const pM = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/); const pId = item.descricao?.startsWith("[OUTROS]") ? (item.descricaoCustom || item.item || "") : (pM?.[1] || ""); const pDesc = pM?.[2] || item.descricao || "";
                        return (
                          <div key={item.id} className={`flex items-center gap-2 rounded-lg px-2 py-2 ${status === "conforme" ? "bg-emerald-50 border border-emerald-200" : status === "nao_conforme" ? "bg-red-50 border border-red-200" : "bg-white/80 border border-slate-200"}`}>
                            <div className="flex-1 min-w-0">{pId && <span className="text-[10px] font-bold text-slate-400 block">{pId}</span>}<p className="text-xs font-semibold text-slate-700 leading-tight">{pDesc}</p>{item.observacaoQualidade && <p className="text-[10px] text-purple-600 italic mt-0.5 truncate">{item.observacaoQualidade}</p>}</div>
                            {jaAprov ? <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] shrink-0">✓ Aprovado</Badge> : (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button onClick={() => { handleQualCheckItem(item.id, "conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "conforme" ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200"}`}><CheckCircle className="w-4 h-4" /></button>
                                <button onClick={() => { handleQualCheckItem(item.id, "nao_conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "nao_conforme" ? "bg-red-500 text-white" : "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"}`}><XCircle className="w-4 h-4" /></button>
                                <label className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all ${item.fotoQualidade ? "bg-blue-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200 border border-slate-200"}`}><Camera className="w-3.5 h-3.5" /><input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { try { const res = await fetch("/api/uploads/request-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) }); const { uploadURL, objectPath } = await res.json(); await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } }); await handleQualSaveItemFoto(osAtualizada.id, item.id, objectPath); } catch (err) { console.error("Erro upload qualidade:", err); } } }} /></label>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          } catch { return null; }
        })()}

        {/* Itens Adicionais — catch-all: [OUTROS], sem categoria mapeada, ou sem chave de mapa */}
        {(() => {
          const catsCovered = ["borracharia", "mecanica", "catracas", "quinta_roda", "eletrica", "estrutural", "pneumatica"];
          const itensAdicionais = itensParaInspecionar.filter(i => {
            if (i.descricao?.startsWith("[OUTROS]")) return true;
            if (!catsCovered.includes(i.categoria || "")) return true;
            const key = extractPointKey(i.descricao || "");
            return !key;
          });
          if (itensAdicionais.length === 0) return null;
          return (
            <div className="px-4 pt-3">
              <div className="border-2 border-violet-300 rounded-xl p-4 bg-violet-50/50">
                <h4 className="text-xs font-black text-violet-700 uppercase mb-3 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-violet-500"></div>
                  Itens Adicionais
                </h4>
                <div className="space-y-3">
                  {itensAdicionais.map(item => {
                    const status = qualChecklist[item.id];
                    const rawDesc = item.descricao || "";
                    const cleanDesc = rawDesc.replace(/^\[OUTROS\]\s*/, "");
                    const nomeItem = item.descricaoCustom || item.item || (cleanDesc.includes(":") ? cleanDesc.split(":")[0].trim() : cleanDesc);
                    const detalhes = cleanDesc.includes(":") ? cleanDesc.split(":").slice(1).join(":").trim() : "";
                    return (
                      <div key={item.id} className={`bg-white border rounded-xl p-3 ${status === "conforme" ? "border-emerald-300 bg-emerald-50/30" : status === "nao_conforme" ? "border-red-300 bg-red-50/30" : "border-violet-200"}`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-slate-800">{nomeItem}</p>
                            {detalhes && <p className="text-xs text-slate-500">{detalhes}</p>}
                            {item.acao && item.acao !== "ok" && (
                              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${item.acao === "trocar" ? "bg-red-100 text-red-700" : item.acao === "soldar" ? "bg-orange-100 text-orange-700" : "bg-blue-100 text-blue-700"}`}>
                                {item.acao === "trocar" ? "Trocar" : item.acao === "soldar" ? "Soldar" : "Ajustar"}
                              </span>
                            )}
                            {item.observacaoQualidade && <p className="text-xs text-red-600 mt-1">{item.observacaoQualidade}</p>}
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              onClick={() => handleQualCheckItem(item.id, "conforme")}
                              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "conforme" ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200"}`}
                            ><CheckCircle className="w-4 h-4" /></button>
                            <button
                              onClick={() => { handleQualCheckItem(item.id, "nao_conforme"); setQualObsItemId(item.id); setQualObsText(item.observacaoQualidade || ""); }}
                              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${status === "nao_conforme" ? "bg-red-500 text-white" : "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"}`}
                            ><XCircle className="w-4 h-4" /></button>
                          </div>
                        </div>
                        {status === "conforme" && <p className="text-xs text-emerald-600 font-medium mt-1">Conforme</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Observação Geral - dentro do wrapper scrollável */}
        <div className="px-4 pt-3 pb-2">
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
            <label className="text-xs font-bold text-slate-700 mb-2 block uppercase">Observação Geral da Inspeção</label>
            <Textarea
              value={qualObsGeral}
              onChange={(e) => setQualObsGeral(e.target.value)}
              placeholder="Observações gerais sobre a verificação de qualidade..."
              className="bg-white text-sm"
              rows={3}
            />
          </div>
        </div>

        </div> {/* end flex-1 overflow-y-auto */}

        {/* Modal global de observação (para itens dos mapas) */}
        {qualObsItemId !== null && (() => {
          const obsItem = osAtualizada.itens.find(i => i.id === qualObsItemId);
          if (!obsItem) return null;
          return (
            <div className="fixed inset-0 z-50 bg-black/40 flex items-end" onClick={() => setQualObsItemId(null)}>
              <div className="w-full bg-white rounded-t-2xl p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-4" />
                <p className="text-xs font-bold text-slate-500 uppercase mb-1">Observação do Item</p>
                <p className="text-sm font-semibold text-slate-800 mb-3 truncate">{obsItem.descricao}</p>
                <Textarea
                  value={qualObsText}
                  onChange={(e) => setQualObsText(e.target.value)}
                  placeholder="Descreva a observação da verificação..."
                  className="bg-slate-50 mb-3 text-sm"
                  rows={3}
                  autoFocus
                />
                <div className="flex gap-2">
                  <button onClick={() => { setQualObsItemId(null); setQualObsText(""); }} className="flex-1 py-3 bg-slate-200 text-slate-700 rounded-xl font-bold text-sm">
                    Cancelar
                  </button>
                  <button onClick={() => { handleQualSaveItemObs(osAtualizada.id, qualObsItemId, qualObsText); setQualObsItemId(null); setQualObsText(""); }} className="flex-1 py-3 bg-purple-500 text-white rounded-xl font-bold text-sm">
                    Salvar Obs
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Footer Actions */}
        <div className="p-4 bg-white border-t shadow-lg space-y-3">
          {!todosVerificados && (
            <div className="text-center py-1">
              <p className="text-xs text-slate-500">Verifique todos os itens para continuar</p>
              <p className="text-xs text-slate-400">{itensParaInspecionar.filter(i => qualChecklist[i.id] !== null && qualChecklist[i.id] !== undefined).length} de {itensParaInspecionar.length} verificados</p>
            </div>
          )}
          {todosVerificados && !todosConformes ? (
            <button
              onClick={handleQualRetornarManutencao}
              disabled={isProcessing}
              className={`w-full bg-gradient-to-r from-red-500 to-red-600 text-white font-bold text-lg py-4 px-6 rounded-xl shadow-lg shadow-red-500/30 flex items-center justify-center gap-2 ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
              data-testid="button-retornar-manutencao"
            >
              <ArrowLeft className="w-6 h-6" />
              Retornar para Manutenção
            </button>
          ) : (
            <button
              onClick={handleQualFinalizar}
              disabled={!todosVerificados || isProcessing}
              className={`w-full bg-gradient-to-r from-emerald-500 to-emerald-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold text-lg py-4 px-6 rounded-xl shadow-lg shadow-emerald-500/30 disabled:shadow-none flex items-center justify-center gap-2 ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
              data-testid="button-finalizar-os"
            >
              <CheckCircle className="w-6 h-6" />
              Aprovar e Finalizar OS
            </button>
          )}
        </div>
      </div>
    );
  }

  // MOTORISTA LOGIN
  if (step === "motorista_login") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => { setMotoristaPlaca(""); setMotoristaErro(""); goHome(); }} title="Acompanhar Minha OS" />

        <div className="flex-1 flex flex-col justify-center p-6">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Truck className="w-10 h-10 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">Área do Motorista</h2>
            <p className="text-slate-500">Acompanhe o status da sua OS</p>
          </div>

          <div className="space-y-4 max-w-sm mx-auto w-full">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Placa do Veículo</label>
              <Input 
                type="text"
                placeholder="Ex: ABC-1D23"
                value={motoristaPlaca}
                onChange={(e) => { setMotoristaPlaca(e.target.value.toUpperCase()); setMotoristaErro(""); }}
                className="h-14 text-lg bg-slate-50 border-slate-200 rounded-xl text-center font-bold tracking-widest"
              />
            </div>

            {motoristaErro && (
              <p className="text-red-500 font-semibold text-sm text-center">{motoristaErro}</p>
            )}

            <button
              onClick={handleMotoristaLogin}
              disabled={!motoristaPlaca}
              className="w-full mt-6 bg-gradient-to-r from-emerald-500 to-emerald-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold text-lg py-4 px-6 rounded-xl shadow-lg shadow-emerald-500/30 disabled:shadow-none transition-all"
            >
              Consultar OS
            </button>
          </div>
        </div>
      </div>
    );
  }

  // MOTORISTA PAINEL
  if (step === "motorista_painel" && motoristaOS) {
    // Refresh the OS data from osList
    const osAtualizada = osList.find(o => o.id === motoristaOS.id) || motoristaOS;
    const statusInfo = getStatusInfo(osAtualizada.status);
    const itensCompletos = osAtualizada.itens.filter(i => i.executado).length;
    const totalItens = osAtualizada.itens.length;
    const progresso = totalItens > 0 ? Math.round((itensCompletos / totalItens) * 100) : 0;

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <Header showBack onBack={() => { setMotoristaOS(null); setStep("motorista_login"); }} title="Minha OS" />

        {/* OS Status Card */}
        <div className={`${statusInfo.bg} p-6 border-b`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-sm text-slate-500">Ordem de Serviço</span>
              <p className="text-3xl font-black text-slate-800">#{osAtualizada.numero}</p>
            </div>
            <Badge className={`${statusInfo.color} text-white text-sm px-4 py-2`}>
              {statusInfo.label}
            </Badge>
          </div>

          <div className="flex items-center gap-4">
            <div className="bg-white rounded-lg p-3 shadow-sm">
              <Truck className="w-8 h-8 text-slate-600" />
            </div>
            <div>
              <p className="font-bold text-xl text-slate-800">{osAtualizada.placa}</p>
              <p className="text-sm text-slate-500">{osAtualizada.conjunto} • {osAtualizada.empresa}</p>
            </div>
          </div>
        </div>

        {/* Responsáveis */}
        <div className="p-4 bg-white border-b">
          <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Responsáveis</h4>
          <div className="space-y-1 text-sm">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-slate-400" />
              <span className="text-slate-500">Aberto por:</span>
              <span className="font-medium text-slate-700">{osAtualizada.responsavel}</span>
            </div>
            {osAtualizada.responsavelDiagnosticoNome && (
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-blue-500" />
                <span className="text-slate-500">Diagnóstico:</span>
                <span className="font-medium text-blue-600">{osAtualizada.responsavelDiagnosticoNome}</span>
              </div>
            )}
            {osAtualizada.responsavelManutencaoNome && (
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-500" />
                <span className="text-slate-500">Manutenção:</span>
                <span className="font-medium text-amber-600">{osAtualizada.responsavelManutencaoNome}</span>
              </div>
            )}
            {osAtualizada.responsavelQualidadeNome && (
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-teal-500" />
                <span className="text-slate-500">Qualidade:</span>
                <span className="font-medium text-teal-600">{osAtualizada.responsavelQualidadeNome}</span>
              </div>
            )}
          </div>
        </div>

        {/* Progress */}
        <div className="p-4 bg-white border-b">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-600">Progresso Geral</span>
            <span className="text-sm font-bold text-slate-800">{progresso}%</span>
          </div>
          <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
            <div 
              className={`h-full ${statusInfo.color} transition-all duration-500`}
              style={{ width: `${progresso}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 mt-2">{itensCompletos} de {totalItens} itens concluídos</p>
        </div>

        {/* Itens */}
        <div className="p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wide mb-3">Itens da OS</h3>

          {osAtualizada.itens.map((item, idx) => {
            const catInfo = CATEGORIAS.find(c => c.id === item.categoria);
            return (
              <Card key={item.id} className={`p-4 bg-white shadow-sm ${item.executado ? 'border-l-4 border-l-emerald-500' : item.aguardandoPeca ? 'border-l-4 border-l-amber-400' : 'border-l-4 border-l-amber-500'}`}>
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${item.executado ? 'bg-emerald-100' : item.aguardandoPeca ? 'bg-amber-100' : 'bg-amber-100'}`}>
                    {item.executado ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : item.aguardandoPeca ? (
                      <Package className="w-5 h-5 text-amber-600" />
                    ) : (
                      <Clock className="w-5 h-5 text-amber-600" />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">{catInfo?.label}</span>
                      {item.aguardandoPeca && (
                        <Badge variant="outline" className="h-4 text-[9px] bg-amber-50 text-amber-700 border-amber-200 px-1 py-0">
                          Aguardando Peça
                        </Badge>
                      )}
                    </div>
                    <p className="font-semibold text-slate-800">{item.descricao?.startsWith("[OUTROS]") ? item.descricao.replace(/^\[OUTROS\]\s*/, "") : item.descricao}</p>
                    {item.aguardandoPeca && item.pecaSolicitada && (
                      <p className="text-xs text-amber-700 mt-0.5 font-medium flex items-center gap-1">
                        <Package className="w-3 h-3" />
                        Peça: {item.pecaSolicitada}
                      </p>
                    )}
                  </div>
                  {item.executado && (
                    <Badge className="bg-emerald-100 text-emerald-700 border-0">Pronto</Badge>
                  )}
                </div>
              </Card>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t shadow-lg">
          <button
            onClick={() => {
              // Refresh OS data
              const updated = osList.find(o => o.id === motoristaOS.id);
              if (updated) setMotoristaOS(updated);
            }}
            className="w-full bg-slate-100 text-slate-700 font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2"
          >
            <Eye className="w-5 h-5" />
            Atualizar Status
          </button>
        </div>
      </div>
    );
  }

  // LAUDO TÉCNICO - LOGIN
  if (step === "laudo_login") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => { setLaudoSenha(""); setLaudoSenhaErro(""); goHome(); }} title="Laudo Técnico" />
        <div className="flex-1 flex flex-col justify-center p-6">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Lock className="w-10 h-10 text-indigo-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">Laudo Técnico</h2>
            <p className="text-slate-500">Acesso restrito — insira a senha</p>
          </div>
          <div className="space-y-4 max-w-sm mx-auto w-full">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Senha de Acesso</label>
              <div className="flex gap-2">
                <Input
                  type="password"
                  placeholder="4 dígitos"
                  maxLength={4}
                  value={laudoSenha}
                  onChange={(e) => { setLaudoSenha(e.target.value.replace(/\D/g, '').slice(0, 4)); setLaudoSenhaErro(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter" && laudoSenha.length === 4) handleValidarSenhaLaudo(); }}
                  className="h-14 text-lg bg-slate-50 border-slate-200 rounded-xl tracking-widest flex-1"
                  data-testid="input-laudo-senha"
                />
                <button
                  onClick={handleValidarSenhaLaudo}
                  disabled={laudoSenha.length !== 4}
                  className="px-6 rounded-xl font-bold transition-all bg-indigo-500 text-white disabled:opacity-40"
                  data-testid="button-validar-laudo"
                >
                  Entrar
                </button>
              </div>
            </div>
            {laudoSenhaErro && <p className="text-red-500 font-semibold text-sm text-center" data-testid="text-laudo-senha-erro">{laudoSenhaErro}</p>}
          </div>
        </div>
      </div>
    );
  }

  // LAUDO TÉCNICO - LISTA
  if (step === "laudo_lista") {
    const osFinalizadas = osList.filter(os => os.status === "finalizado");

    const osFiltradas = osFinalizadas.filter(os => {
      const placasOS = [os.placa, os.placa2, os.placa3].filter(Boolean).join(" ").toLowerCase();
      const matchPlaca = !laudoFilterPlaca.trim() || placasOS.includes(laudoFilterPlaca.trim().toLowerCase());
      let matchData = true;
      if (laudoFilterData) {
        const dataRef = laudoFilterData; // YYYY-MM-DD
        const dataEntrada = os.dataCriacao ? os.dataCriacao.slice(0, 10) : "";
        const dataSaida = os.dataFinalizacao ? new Date(os.dataFinalizacao).toISOString().slice(0, 10) : "";
        matchData = dataEntrada === dataRef || dataSaida === dataRef;
      }
      return matchPlaca && matchData;
    });

    const formatHora = (dt: string | Date | null | undefined) => {
      if (!dt) return "-";
      return new Date(dt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
    };

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <Header showBack onBack={() => goHome()} title="Laudo Técnico" />

        <div className="p-4 bg-indigo-500 text-white">
          <div className="flex items-center gap-3">
            <FileCheck className="w-8 h-8" />
            <div>
              <h2 className="text-lg font-bold">Emissão de Laudo Técnico</h2>
              <p className="text-indigo-100 text-sm">{osFiltradas.length} de {osFinalizadas.length} OS finalizadas</p>
            </div>
          </div>
        </div>

        {/* Filtros de Busca */}
        <div className="px-4 pt-4 pb-2 bg-white border-b border-slate-100 shadow-sm">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar por placa..."
                value={laudoFilterPlaca}
                onChange={e => setLaudoFilterPlaca(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                data-testid="input-laudo-filter-placa"
              />
            </div>
            <div className="relative">
              <input
                type="date"
                value={laudoFilterData}
                onChange={e => setLaudoFilterData(e.target.value)}
                className="pl-3 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                data-testid="input-laudo-filter-data"
              />
            </div>
            {(laudoFilterPlaca || laudoFilterData) && (
              <button
                onClick={() => { setLaudoFilterPlaca(""); setLaudoFilterData(""); }}
                className="px-3 py-2 text-xs font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
                data-testid="btn-laudo-limpar-filtro"
              >
                Limpar
              </button>
            )}
          </div>
        </div>

        <div className="p-4 space-y-3">
          {osFiltradas.length === 0 ? (
            <div className="text-center py-12">
              <FileCheck className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">
                {osFinalizadas.length === 0 ? "Nenhuma OS finalizada" : "Nenhuma OS encontrada"}
              </p>
              <p className="text-sm text-slate-400">
                {osFinalizadas.length === 0
                  ? "OS finalizadas aparecerão aqui para emissão de laudo"
                  : "Tente outros filtros de busca"}
              </p>
            </div>
          ) : (
            osFiltradas.map(os => {
              const placas = [os.placa, os.placa2, os.placa3].filter(Boolean) as string[];
              return (
                <Card
                  key={os.id}
                  className="p-4 bg-white shadow-sm border-l-4 border-l-indigo-500 cursor-pointer hover:shadow-md transition-shadow"
                  data-testid={`card-laudo-os-${os.id}`}
                  onClick={async () => {
                    setSelectedOSLaudo(os);
                    setLaudoText(os.laudoTecnico || "");
                    const hist = await fetchOSHistorico(os.id);
                    setOsHistorico(hist);
                    setStep("laudo_detalhe");
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      {/* Número + status */}
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xl font-black text-slate-800">#{os.numero}</span>
                        {os.laudoTecnico ? (
                          <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px]">Laudo OK</Badge>
                        ) : (
                          <Badge className="bg-amber-100 text-amber-700 border-0 text-[10px]">Pendente</Badge>
                        )}
                      </div>

                      {/* Placas */}
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {placas.map((placa, i) => (
                          <span
                            key={placa}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-800 text-white rounded-md text-xs font-bold tracking-wider"
                          >
                            <span className="text-slate-400 text-[9px]">{i === 0 ? "SR1" : i === 1 ? "SR2" : "SR3"}</span>
                            {placa}
                          </span>
                        ))}
                        <span className="inline-flex items-center px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md text-xs font-medium">
                          {os.conjunto}
                        </span>
                      </div>

                      {/* Empresa + Transportadora */}
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500 mb-2">
                        <span><span className="font-semibold text-slate-600">Empresa:</span> {os.empresa}</span>
                        <span><span className="font-semibold text-slate-600">Transportadora:</span> {os.transportadora}</span>
                      </div>

                      {/* Horários entrada/saída */}
                      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
                        <span className="flex items-center gap-1 text-blue-600">
                          <Clock className="w-3 h-3" />
                          <span className="text-slate-500 font-medium">Entrada:</span>
                          <span className="font-bold">{formatHora(os.dataCriacao)}</span>
                        </span>
                        <span className="flex items-center gap-1 text-emerald-600">
                          <Clock className="w-3 h-3" />
                          <span className="text-slate-500 font-medium">Saída:</span>
                          <span className="font-bold">{formatHora(os.dataFinalizacao)}</span>
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 flex-shrink-0 mt-1" />
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // LAUDO TÉCNICO - VISUALIZAÇÃO (MODO IMPRESSÃO)
  if (step === "laudo_detalhe" && selectedOSLaudo) {
    const os = osList.find(o => o.id === selectedOSLaudo.id) || selectedOSLaudo;

    // Contagem 1: Total na Oficina (Abertura → Encerramento)
    const tempoOficinaMin = os.dataFinalizacao 
      ? Math.floor((new Date(os.dataFinalizacao).getTime() - new Date(os.dataCriacao).getTime()) / 60000)
      : 0;

    // Contagem 2: Tempo de Diagnóstico
    const tempoDiagnosticoMinutos = os.inicioDiagnostico && os.fimDiagnostico 
      ? Math.floor((new Date(os.fimDiagnostico).getTime() - new Date(os.inicioDiagnostico).getTime()) / 60000)
      : 0;

    // Contagem 3: Tempo de Manutenção (fimDiagnostico → dataFinalizacao)
    const inicioManut = os.inicioManutencao ? new Date(os.inicioManutencao) : (os.fimDiagnostico ? new Date(os.fimDiagnostico) : null);
    const fimManut = os.dataFinalizacao ? new Date(os.dataFinalizacao) : null;
    const tempoManutencaoMinutos = inicioManut && fimManut 
      ? Math.floor((fimManut.getTime() - inicioManut.getTime()) / 60000)
      : 0;
    const tempoManutHoras = Math.floor(tempoManutencaoMinutos / 60);
    const tempoManutMinutos = tempoManutencaoMinutos % 60;

    const formatarMinutos = (totalMin: number) => {
      if (totalMin <= 0) return "0m";
      const h = Math.floor(totalMin / 60);
      const m = Math.floor(totalMin % 60);
      return h > 0 ? `${h}h ${m}m` : `${m}m`;
    };

    const tempoTrabalhoMin = os.itens.reduce((acc, item) => {
      const histExec = osHistorico.filter(h => h.osItemId === item.id && h.tipo === "execucao");
      const tempoItem = histExec.reduce((sum, h) => sum + (h.tempoGasto || 0), 0);
      return acc + (tempoItem / 60);
    }, 0);

    const tempoPecaMin = os.itens.reduce((acc, item) => acc + (item.tempoTotalAguardandoPeca || 0), 0);
    const tempoAprovMin = os.itens.reduce((acc, item) => acc + (item.tempoTotalAguardandoAprovacao || 0), 0);

    const tecnicosManutencao = Array.from(new Set(os.itens.filter(i => i.executadoPorNome).map(i => i.executadoPorNome)));

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <div className="print:hidden">
          <Header showBack onBack={() => { setSelectedOSLaudo(null); setStep("laudo_lista"); }} title={`Laudo OS #${os.numero}`} />
        </div>

        <div className="print:pb-0 print:bg-white">
          <div className="p-4 max-w-4xl mx-auto w-full print:p-0 print:max-w-none">
            <div id="laudo-content" className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden print:shadow-none print:border-0">

              {/* CABEÇALHO - Logo + Número OS */}
              <div className="flex items-center justify-between px-6 py-4 border-b-2 border-slate-100">
                <img src="/images/logo-atruck.png" alt="ATRUCK" className="h-10 object-contain" />
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">OS Número</span>
                  <span className="text-2xl font-black text-primary">#{os.numero}</span>
                </div>
              </div>

              {/* PLACAS DO CONJUNTO */}
              {(() => {
                const placas = [
                  { placa: os.placa, label: "SR1" },
                  ...(os.placa2 ? [{ placa: os.placa2, label: "SR2" }] : []),
                  ...(os.placa3 ? [{ placa: os.placa3, label: "SR3" }] : []),
                ];
                return (
                  <div className="px-6 py-4 border-b border-slate-100 bg-slate-50">
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-3 border-l-2 border-primary pl-2">
                      Placas do Conjunto — {os.conjunto}
                    </span>
                    <div className="flex flex-wrap gap-4 justify-start">
                      {placas.map(({ placa, label }) => (
                        <div key={placa} className="flex flex-col items-center gap-1">
                          <div className="bg-white border-[3px] border-slate-800 rounded-lg shadow-md overflow-hidden w-[160px]">
                            <div className="bg-[#003399] py-1 flex items-center justify-between px-2">
                              <div className="flex items-center gap-1">
                                <div className="w-2.5 h-2.5 rounded-full bg-yellow-400 flex items-center justify-center">
                                  <span className="text-[5px] text-blue-800 font-bold">★</span>
                                </div>
                                <span className="text-[7px] text-white font-bold">MERCOSUL</span>
                              </div>
                              <span className="text-[8px] text-white font-bold tracking-wider">BRASIL</span>
                              <div className="w-4 h-3 bg-green-500 rounded-sm flex items-center justify-center">
                                <span className="text-[5px]">🇧🇷</span>
                              </div>
                            </div>
                            <div className="py-2 px-2 bg-white flex items-center justify-center gap-1">
                              <span className="text-[9px] text-slate-400 font-bold">BR</span>
                              <span className="text-xl font-black tracking-[0.1em] text-slate-800">{placa}</span>
                            </div>
                          </div>
                          <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* INFO EMPRESA */}
              <div className="px-6 py-4 border-b border-slate-100">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                    <span className="text-[9px] text-slate-400 font-bold uppercase block">Empresa:</span>
                    <span className="font-bold text-emerald-600">{os.empresa}</span>
                  </div>
                  <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                    <span className="text-[9px] text-slate-400 font-bold uppercase block">Transportadora:</span>
                    <span className="font-bold text-emerald-600">{os.transportadora}</span>
                  </div>
                  <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                    <span className="text-[9px] text-slate-400 font-bold uppercase block">Motorista:</span>
                    <span className="font-bold text-emerald-600">{os.responsavel}</span>
                  </div>
                  <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                    <span className="text-[9px] text-slate-400 font-bold uppercase block">Conjunto:</span>
                    <span className="font-bold text-emerald-600">{os.conjunto}</span>
                  </div>
                </div>
              </div>

              {/* RESUMO DE TEMPOS - 3 contagens */}
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3 border-l-2 border-primary pl-2">Resumo de Tempos</h3>
                <div className="grid grid-cols-3 gap-3">
                  {/* Contagem 1 */}
                  <div className="bg-slate-800 text-white rounded-xl p-3 text-center">
                    <span className="text-[9px] text-slate-300 font-bold uppercase block mb-1">Total na Oficina</span>
                    <span className="text-[9px] text-slate-400 block mb-1">Abertura → Encerramento</span>
                    <span className="text-xl font-black block">{formatarMinutos(tempoOficinaMin)}</span>
                    {os.dataCriacao && (
                      <span className="text-[8px] text-slate-400 block mt-1">
                        {new Date(os.dataCriacao).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        {os.dataFinalizacao && ` → ${new Date(os.dataFinalizacao).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`}
                      </span>
                    )}
                  </div>
                  {/* Contagem 2 */}
                  <div className="bg-blue-600 text-white rounded-xl p-3 text-center">
                    <span className="text-[9px] text-blue-100 font-bold uppercase block mb-1">Diagnóstico Técnico</span>
                    <span className="text-[9px] text-blue-200 block mb-1">Entrada → Liberação</span>
                    <span className="text-xl font-black block">
                      {tempoDiagnosticoMinutos > 0 ? formatarMinutos(tempoDiagnosticoMinutos) : '-'}
                    </span>
                    {os.responsavelDiagnosticoNome && (
                      <span className="text-[8px] text-blue-200 block mt-1">por {os.responsavelDiagnosticoNome}</span>
                    )}
                  </div>
                  {/* Contagem 3 */}
                  <div className="bg-emerald-600 text-white rounded-xl p-3 text-center">
                    <span className="text-[9px] text-emerald-100 font-bold uppercase block mb-1">Manutenção</span>
                    <span className="text-[9px] text-emerald-200 block mb-1">Início → Aprovação Final</span>
                    <span className="text-xl font-black block">
                      {tempoManutencaoMinutos > 0 ? formatarMinutos(tempoManutencaoMinutos) : '-'}
                    </span>
                    {inicioManut && (
                      <span className="text-[8px] text-emerald-200 block mt-1">
                        {inicioManut.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* PERÍODO DA MANUTENÇÃO - Barra Verde */}
              <div className="px-6 py-4 border-b border-slate-100">
                <div className="bg-emerald-500 text-white rounded-xl p-4">
                  <h3 className="text-[10px] font-bold uppercase tracking-wider mb-3 text-emerald-100 border-l-2 border-white pl-2">Período da Manutenção</h3>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-white/20 rounded-lg p-3 text-center">
                      <span className="text-[9px] text-emerald-100 font-bold uppercase block mb-1">Início da Manutenção</span>
                      <span className="text-sm font-black block">
                        {inicioManut ? inicioManut.toLocaleDateString('pt-BR') : '-'}
                      </span>
                      <span className="text-xs font-bold text-emerald-100">
                        {inicioManut ? inicioManut.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''}
                      </span>
                    </div>
                    <div className="bg-white/20 rounded-lg p-3 text-center">
                      <span className="text-[9px] text-emerald-100 font-bold uppercase block mb-1">Fim da Manutenção</span>
                      <span className="text-sm font-black block">
                        {fimManut ? fimManut.toLocaleDateString('pt-BR') : '-'}
                      </span>
                      <span className="text-xs font-bold text-emerald-100">
                        {fimManut ? fimManut.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''}
                      </span>
                    </div>
                    <div className="bg-white rounded-lg p-3 text-center">
                      <span className="text-[9px] text-emerald-600 font-bold uppercase block mb-1">Tempo Total</span>
                      <span className="text-2xl font-black text-emerald-600 block">
                        {tempoManutHoras > 0 ? `${tempoManutHoras}h${tempoManutMinutos}min` : `${tempoManutencaoMinutos}min`}
                      </span>
                      <span className="text-[9px] text-emerald-500 uppercase">de manutenção</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* DETALHAMENTO DE TEMPOS - Linha Horizontal */}
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3 border-l-2 border-primary pl-2">Detalhamento de Tempos</h3>
                <div className="grid grid-cols-6 gap-2">
                  <div className="bg-slate-50 p-2 rounded-lg text-center border border-slate-100">
                    <span className="text-[8px] text-slate-400 font-bold uppercase block">Total Oficina</span>
                    <span className="text-sm font-black text-slate-700">{formatarMinutos(tempoOficinaMin)}</span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-lg text-center border border-slate-100">
                    <span className="text-[8px] text-slate-400 font-bold uppercase block">Diagnóstico</span>
                    <span className="text-sm font-black text-slate-700">{formatarMinutos(tempoDiagnosticoMinutos)}</span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-lg text-center border border-slate-100">
                    <span className="text-[8px] text-slate-400 font-bold uppercase block">Manutenção</span>
                    <span className="text-sm font-black text-slate-700">{formatarMinutos(tempoManutencaoMinutos)}</span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-lg text-center border border-slate-100">
                    <span className="text-[8px] text-amber-500 font-bold uppercase block">Aguard. Peça</span>
                    <span className="text-sm font-black text-amber-600">{formatarMinutos(tempoPecaMin)}</span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-lg text-center border border-slate-100">
                    <span className="text-[8px] text-purple-500 font-bold uppercase block">Aguard. Aprov.</span>
                    <span className="text-sm font-black text-purple-600">{formatarMinutos(tempoAprovMin)}</span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-lg text-center border border-slate-100">
                    <span className="text-[8px] text-emerald-500 font-bold uppercase block">Tempo Trabalho</span>
                    <span className="text-sm font-black text-emerald-600">{formatarMinutos(tempoManutencaoMinutos + tempoDiagnosticoMinutos)}</span>
                  </div>
                </div>
              </div>

              {/* ITENS - Cards em 2 colunas */}
              <div className="px-6 py-4 border-b border-slate-100">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 laudo-itens-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                  {os.itens.map((item) => {
                    const cat = CATEGORIAS.find(c => c.id === item.categoria);
                    const acaoLabel = item.acao === "ajustar" ? "AJUSTE" : item.acao === "soldar" ? "SOLDA" : item.acao === "trocar" ? "TROCA" : item.acao === "ok" ? "OK" : null;
                    const acaoColor = item.acao === "ajustar" ? "bg-blue-100 text-blue-700" : item.acao === "soldar" ? "bg-orange-100 text-orange-700" : item.acao === "trocar" ? "bg-red-100 text-red-700" : item.acao === "ok" ? "bg-emerald-100 text-emerald-700" : "";
                    const itemHistorico = osHistorico.filter(h => h.osItemId === item.id);
                    const execucoes = itemHistorico.filter(h => h.tipo === "execucao").sort((a, b) => a.id - b.id);
                    const qualidades = itemHistorico.filter(h => h.tipo === "qualidade").sort((a, b) => a.id - b.id);

                    // Timeline cronológica: mesclar execuções e inspeções por id
                    type TimelineEntry = (typeof execucoes[0] & { _tipo: "exec" }) | (typeof qualidades[0] & { _tipo: "qual" });
                    const timeline: TimelineEntry[] = [
                      ...execucoes.map(e => ({ ...e, _tipo: "exec" as const })),
                      ...qualidades.map(q => ({ ...q, _tipo: "qual" as const })),
                    ].sort((a, b) => a.id - b.id);

                    // Deduplicar: manter só o ÚLTIMO conforme
                    const lastConformeId = qualidades.filter(q => q.resultado === "conforme").slice(-1)[0]?.id;
                    const timelineFiltrada = timeline.filter(entry => {
                      if (entry._tipo === "qual" && entry.resultado === "conforme") {
                        return entry.id === lastConformeId;
                      }
                      return true;
                    });

                    // Tempo real total de execução
                    const tempoRealSeg = execucoes.reduce((sum, h) => sum + (h.tempoGasto || 0), 0);
                    const tempoRealMin = tempoRealSeg > 0 ? Math.round(tempoRealSeg / 60) : null;

                    // Contar tempos extras
                    const tempoPeca = item.tempoTotalAguardandoPeca || 0;
                    const tempoAprov = item.tempoTotalAguardandoAprovacao || 0;
                    const temExtras = tempoRealMin !== null || tempoPeca > 0 || tempoAprov > 0;

                    let execCount = 0;

                    return (
                      <div key={item.id} className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
                        {/* Header do Item */}
                        <div className="px-3 py-2 bg-slate-100 flex items-center gap-2 flex-wrap">
                          <span className="text-[9px] font-black px-2 py-0.5 rounded bg-slate-200 text-slate-600 uppercase">{cat?.label}</span>
                          {acaoLabel && (
                            <span className={`text-[9px] font-black px-2 py-0.5 rounded uppercase ${acaoColor}`}>{acaoLabel}</span>
                          )}
                        </div>

                        {/* Descrição */}
                        <div className="px-3 py-2">
                          {(() => {
                            const bracketMatch = item.descricao?.match(/^\[([^\]]+)\]\s*(.*)/);
                            const pointId = bracketMatch?.[1];
                            const afterBracket = bracketMatch?.[2]?.replace(/\s*\|.*$/, "").trim() || "";
                            const primaryLabel = item.item && item.item !== "Outros"
                              ? item.item
                              : item.item === "Outros" && item.descricaoCustom
                                ? item.descricaoCustom
                                : pointId ? getPointHumanLabel(pointId, os.tipoConjunto) : null;
                            const secondaryText = afterBracket
                              ? resolvePointIdsInText(afterBracket, os.tipoConjunto)
                              : !bracketMatch ? resolvePointIdsInText(item.descricao?.replace(/\s*\|.*$/, "") || "", os.tipoConjunto) : "";
                            return (
                              <>
                                {primaryLabel && (
                                  <p className="font-black text-slate-900 text-sm leading-snug">{primaryLabel}</p>
                                )}
                                {secondaryText && secondaryText !== primaryLabel && (
                                  <p className={`text-xs text-slate-600 leading-snug ${primaryLabel ? "mt-0.5" : "font-bold text-slate-800 text-sm"}`}>
                                    {secondaryText}
                                  </p>
                                )}
                                {!primaryLabel && !secondaryText && (
                                  <p className="font-bold text-slate-800 text-sm leading-snug">{item.descricao || ""}</p>
                                )}
                              </>
                            );
                          })()}
                        </div>

                        {/* Tempos reais (sem "Estimado") */}
                        {temExtras && (
                          <div className="px-3 py-1.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                            {tempoRealMin !== null && (
                              <span className="text-[9px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded font-black">
                                ⏱ Exec. real: {tempoRealMin}min
                              </span>
                            )}
                            {tempoPeca > 0 && (
                              <span className="text-[9px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded font-bold">
                                📦 Aguard. Peça: {tempoPeca}min
                              </span>
                            )}
                            {tempoAprov > 0 && (
                              <span className="text-[9px] bg-purple-100 text-purple-700 px-2 py-0.5 rounded font-bold">
                                🔒 Aguard. Aprov.: {tempoAprov}min
                              </span>
                            )}
                          </div>
                        )}

                        {/* Timeline cronológica */}
                        {timelineFiltrada.length > 0 && (
                          <div className="px-3 py-2 border-t border-slate-200 bg-white space-y-1.5">
                            {timelineFiltrada.map((entry) => {
                              if (entry._tipo === "exec") {
                                execCount++;
                                const isRetrabalho = execCount > 1;
                                return (
                                  <div key={entry.id} className={`flex items-start gap-2 text-[9px] p-2 rounded-lg border ${isRetrabalho ? "bg-orange-50 border-orange-200" : "bg-amber-50 border-amber-100"}`}>
                                    <Wrench className={`w-3 h-3 shrink-0 mt-0.5 ${isRetrabalho ? "text-orange-600" : "text-amber-600"}`} />
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className={`font-black ${isRetrabalho ? "text-orange-800" : "text-amber-800"}`}>
                                          {isRetrabalho ? "↩ Retrabalho" : "🔧 Manutenção"}
                                        </span>
                                        {acaoLabel && (
                                          <span className={`text-[8px] font-black px-1.5 py-0.5 rounded uppercase ${acaoColor}`}>{acaoLabel}</span>
                                        )}
                                      </div>
                                      {(item.item || item.descricaoCustom) && (
                                        <p className="text-slate-700 font-bold mt-0.5">
                                          {item.item === "Outros" ? item.descricaoCustom : item.item}
                                        </p>
                                      )}
                                      <p className="text-slate-600">Técnico: <span className="font-bold">{entry.executadoPorNome || "-"}</span></p>
                                      {entry.tempoGasto && entry.tempoGasto > 0 && (
                                        <p className="font-bold text-emerald-700">Tempo real: {Math.round(entry.tempoGasto / 60)}min</p>
                                      )}
                                      {entry.observacao && (
                                        <p className="text-slate-500 italic mt-0.5">"{entry.observacao}"</p>
                                      )}
                                    </div>
                                  </div>
                                );
                              } else {
                                const isConforme = entry.resultado === "conforme";
                                return (
                                  <div key={entry.id} className={`flex items-start gap-2 text-[9px] p-2 rounded-lg border ${isConforme ? "bg-emerald-50 border-emerald-100" : "bg-red-50 border-red-100"}`}>
                                    {isConforme
                                      ? <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                                      : <XCircle className="w-3 h-3 text-red-600 shrink-0 mt-0.5" />}
                                    <div className="flex-1 min-w-0">
                                      <span className={`font-black ${isConforme ? "text-emerald-800" : "text-red-800"}`}>
                                        {isConforme ? "✅ Conforme" : "❌ Não Conforme"}
                                      </span>
                                      <p className="text-slate-600">Inspetor: <span className="font-bold">{entry.executadoPorNome || "-"}</span></p>
                                      {!isConforme && entry.observacao && (
                                        <p className="text-red-600 font-bold mt-0.5">Motivo: "{entry.observacao}"</p>
                                      )}
                                    </div>
                                  </div>
                                );
                              }
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* EVIDÊNCIAS FOTOGRÁFICAS */}
              {os.itens.some(i => i.fotoUrl || i.fotoDiagnostico || i.fotoManutencao || i.fotoQualidade) && (
                <div className="mb-8">
                  <h3 className="text-[10px] md:text-xs font-black text-primary uppercase tracking-widest border-l-4 border-primary pl-3 mb-4">Evidências Fotográficas</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {os.itens.filter(i => i.fotoUrl || i.fotoDiagnostico || i.fotoManutencao || i.fotoQualidade).map((item) => {
                      const pointKey = extractPointKey(item.descricao || "");
                      const humanName = pointKey ? getPointHumanLabel(pointKey, os.tipoConjunto || undefined) : (item.descricaoCustom || item.item || (item.descricao?.replace(/^\[OUTROS\]\s*/, "").split(":")[0].trim()) || "");
                      const catLabel = (() => { const cats: Record<string, string> = { borracharia: "Borracharia", eletrica: "Elétrica", estrutural: "Estrutural", catracas: "Catracas", quinta_roda: "5ª Roda", mecanica: "Mecânica", pneumatica: "Pneumática" }; return cats[item.categoria] || item.categoria; })();
                      return (
                        <div key={item.id} className="bg-slate-50 p-3 rounded-xl border">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 uppercase">{catLabel}</span>
                            <p className="text-[9px] font-bold text-slate-700 truncate flex-1">{humanName}</p>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {item.fotoUrl && (
                              <div>
                                <span className="text-[8px] text-slate-400 font-bold uppercase block mb-1">Abertura</span>
                                <div className="relative aspect-video rounded-lg overflow-hidden border shadow-sm">
                                  <img src={item.fotoUrl} alt="Abertura" className="w-full h-full object-cover" />
                                </div>
                              </div>
                            )}
                            {item.fotoDiagnostico && (
                              <div>
                                <span className="text-[8px] text-blue-500 font-bold uppercase block mb-1">Diagnóstico</span>
                                <div className="relative aspect-video rounded-lg overflow-hidden border shadow-sm">
                                  <img src={item.fotoDiagnostico} alt="Diagnóstico" className="w-full h-full object-cover" />
                                </div>
                              </div>
                            )}
                            {item.fotoManutencao && (
                              <div>
                                <span className="text-[8px] text-amber-600 font-bold uppercase block mb-1">Manutenção</span>
                                <div className="relative aspect-video rounded-lg overflow-hidden border shadow-sm">
                                  <img src={item.fotoManutencao} alt="Manutenção" className="w-full h-full object-cover" />
                                </div>
                              </div>
                            )}
                            {item.fotoQualidade && (
                              <div>
                                <span className="text-[8px] text-emerald-600 font-bold uppercase block mb-1">Qualidade</span>
                                <div className="relative aspect-video rounded-lg overflow-hidden border shadow-sm">
                                  <img src={item.fotoQualidade} alt="Qualidade" className="w-full h-full object-cover" />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* RESPONSÁVEIS PELO ATENDIMENTO */}
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3 border-l-2 border-primary pl-2">Responsáveis pelo Atendimento</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500">Abertura:</span>
                    <span className="font-bold text-slate-800">
                      {os.responsavel}
                      <span className="ml-2 text-[10px] font-normal text-slate-400">
                        ({new Date(os.dataCriacao).toLocaleDateString('pt-BR')} {new Date(os.dataCriacao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })})
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500">Diagnóstico:</span>
                    <span className="font-bold text-slate-800">{os.responsavelDiagnosticoNome || "-"}</span>
                  </div>
                  <div className="flex items-start justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500">Manutenção:</span>
                    <span className="font-bold text-slate-800 text-right">
                      {tecnicosManutencao.length > 0 ? tecnicosManutencao.join(", ") : (os.responsavelManutencaoNome || "-")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-slate-500">Qualidade:</span>
                    <span className="font-bold text-slate-800">
                      {os.responsavelQualidadeNome || "-"}
                      {os.dataFinalizacao && (
                        <span className="ml-2 text-[10px] font-normal text-slate-400">
                          ({new Date(os.dataFinalizacao).toLocaleDateString('pt-BR')} {new Date(os.dataFinalizacao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })})
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* PARECER TÉCNICO FINAL */}
              <div className="px-6 py-4">
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <h3 className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-3 border-l-2 border-emerald-500 pl-2">Parecer Técnico Final</h3>
                  <Textarea
                    value={laudoText}
                    onChange={(e) => setLaudoText(e.target.value)}
                    placeholder="Descreva o laudo técnico final da manutenção realizada..."
                    className="bg-white print:hidden text-sm mb-3"
                    rows={3}
                  />
                  <p className="text-sm text-slate-700 font-medium leading-relaxed hidden print:block">
                    {laudoText || "Aprovado conforme verificação técnica."}
                  </p>
                  <Button
                    onClick={() => handleSalvarLaudo(os.id, laudoText)}
                    disabled={!laudoText.trim()}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg print:hidden h-10"
                  >
                    Salvar Laudo
                  </Button>
                </div>
              </div>

              <div className="px-6 py-4 text-center border-t border-slate-100">
                <p className="text-[9px] text-slate-300 font-medium">Documento gerado pelo Sistema ATRUCK em {new Date().toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border-t p-4 flex gap-3 shadow-[0_-4px_20px_rgba(0,0,0,0.1)] print:hidden mt-4">
          <button 
            onClick={async () => {
              const element = document.getElementById('laudo-content');
              if (!element) return;

              const btn = document.querySelector('[data-testid="btn-download-pdf"]') as HTMLButtonElement;
              if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<svg class="animate-spin w-4 h-4 mr-2" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Gerando...';
              }

              try {
                // Tenta usar html2canvas, se falhar, cai no print
                const canvas = await html2canvas(element, {
                  scale: 1.5,
                  useCORS: true,
                  logging: false,
                  backgroundColor: '#ffffff',
                  allowTaint: true,
                  foreignObjectRendering: false,
                  removeContainer: true,
                  imageTimeout: 15000,
                  onclone: (doc) => {
                    const el = doc.getElementById('laudo-content');
                    if (el) {
                      // Força o elemento clonado a ter uma largura fixa para garantir as duas colunas
                      el.style.width = '1024px'; 
                      el.style.overflow = 'visible';
                      el.style.height = 'auto';
                      el.style.maxHeight = 'none';
                      el.style.padding = '20px'; // Adiciona respiro

                      // Força os grids internos a manterem 2 colunas removendo as classes responsivas do Tailwind
                      const grids = el.querySelectorAll('.grid');
                      grids.forEach((grid: any) => {
                        // Se for um grid que deveria ter 2 colunas no desktop, força 2 colunas no clone
                        if (grid.className.includes('md:grid-cols-2') || grid.classList.contains('laudo-itens-grid')) {
                          grid.style.display = 'grid';
                          grid.style.gridTemplateColumns = '1fr 1fr';
                          grid.style.gap = '16px';
                          grid.style.width = '100%';
                        }
                      });

                      // Garante que os cards de itens também respeitem o grid
                      const itemCards = el.querySelectorAll('.grid-cols-1.md\\:grid-cols-2');
                      itemCards.forEach((card: any) => {
                        card.style.display = 'grid';
                        card.style.gridTemplateColumns = '1fr 1fr';
                        card.style.gap = '16px';
                        card.style.width = '100%';
                      });
                    }
                  }
                });

                const pdf = new jsPDF({
                  orientation: 'portrait',
                  unit: 'mm',
                  format: 'a4',
                  compress: true
                });

                const pdfWidth = pdf.internal.pageSize.getWidth();
                const pdfHeight = pdf.internal.pageSize.getHeight();
                const imgWidth = canvas.width;
                const imgHeight = canvas.height;
                const pageHeightPx = (pdfHeight / pdfWidth) * imgWidth;

                let position = 0;
                let page = 0;

                while (position < imgHeight) {
                  if (page > 0) pdf.addPage();

                  const sectionHeight = Math.min(pageHeightPx, imgHeight - position);
                  const tempCanvas = document.createElement('canvas');
                  tempCanvas.width = imgWidth;
                  tempCanvas.height = sectionHeight;

                  const ctx = tempCanvas.getContext('2d');
                  if (ctx) {
                    ctx.drawImage(canvas, 0, position, imgWidth, sectionHeight, 0, 0, imgWidth, sectionHeight);
                    const pageImgData = tempCanvas.toDataURL('image/jpeg', 0.8);
                    const drawHeight = (sectionHeight * pdfWidth) / imgWidth;
                    pdf.addImage(pageImgData, 'JPEG', 0, 0, pdfWidth, drawHeight, undefined, 'FAST');
                  }

                  position += pageHeightPx;
                  page++;
                }

                pdf.save(`Laudo_OS_${os.numero}_${os.placa}.pdf`);
              } catch (error) {
                console.error('Erro ao gerar PDF:', error);
                // Fallback para impressão do sistema que já configuramos o CSS
                window.print();
              } finally {
                if (btn) {
                  btn.disabled = false;
                  btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-4 h-4"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg> Baixar PDF';
                }
              }
            }} 
            data-testid="btn-download-pdf"
            className="flex-1 bg-slate-700 hover:bg-slate-800 text-white font-medium py-3 rounded-xl flex items-center justify-center gap-2 text-sm transition-colors disabled:opacity-50"
          >
            <Download className="w-4 h-4" /> Baixar PDF
          </button>
          <button 
            onClick={() => setSelectedOSLaudo(null)} 
            className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium py-3 rounded-xl text-sm transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    );
  }

  // EMPRESA - LISTA
  if (step === "empresa_lista") {
    const empresasDosCadastradas = empresasList.map(e => e.nome);
    const empresasNasOS = Array.from(new Set(osList.map(os => os.empresa)));
    const todasEmpresas = Array.from(new Set([...empresasDosCadastradas, ...empresasNasOS]));
    const empresasComOS = todasEmpresas.map(emp => ({
      nome: emp,
      total: osList.filter(os => os.empresa === emp).length,
      finalizadas: osList.filter(os => os.empresa === emp && os.status === "finalizado").length
    })).filter(e => e.total > 0);

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <Header showBack onBack={() => goHome()} title="Acompanhamento Empresa" />

        <div className="p-4 bg-purple-500 text-white">
          <div className="flex items-center gap-3">
            <Building2 className="w-8 h-8" />
            <div>
              <h2 className="text-lg font-bold">Painel da Empresa</h2>
              <p className="text-purple-100 text-sm">Selecione uma empresa para acompanhar</p>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {empresasComOS.length === 0 ? (
            <div className="text-center py-12">
              <Building2 className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">Nenhuma empresa com OS</p>
            </div>
          ) : (
            empresasComOS.map(emp => (
              <Card 
                key={emp.nome} 
                className="p-4 bg-white shadow-sm border-l-4 border-l-purple-500 cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => { setEmpresaSelecionada(emp.nome); setStep("empresa_detalhe"); }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold text-slate-800">{emp.nome}</h3>
                    <div className="flex gap-2 mt-1">
                      <Badge className="bg-purple-100 text-purple-700 border-0">{emp.total} OS</Badge>
                      <Badge className="bg-emerald-100 text-emerald-700 border-0">{emp.finalizadas} finalizadas</Badge>
                    </div>
                  </div>
                  <ChevronRight className="w-6 h-6 text-slate-400" />
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    );
  }

  // EMPRESA - DETALHE
  if (step === "empresa_detalhe" && empresaSelecionada) {
    const osEmpresa = osList.filter(os => os.empresa === empresaSelecionada);

    // Função para calcular tempo restante de uma OS
    const calcularTempoRestante = (os: OS) => {
      const itensNaoExecutados = os.itens.filter(i => !i.executado);
      const tempoRetrabalho = os.tempoRetrabalho || 0;

      // Separa itens ativos (timer rodando, não aguardando) dos demais
      const itensAtivos = itensNaoExecutados.filter(
        i => i.inicioTimer && !i.aguardandoPeca && !i.aguardandoAprovacao
      );
      const itensNaoAtivos = itensNaoExecutados.filter(
        i => !i.inicioTimer || i.aguardandoPeca || i.aguardandoAprovacao
      );

      // Para itens ativos, usa wall-clock a partir do item mais antigo —
      // garante que o contador decrementa 1s por segundo real independente
      // de quantos itens estão em execução simultânea (mesmo bug corrigido no OSTimer).
      const estimadoAtivoSeg = itensAtivos.reduce((acc, i) => acc + (i.tempoEstimado || 0) * 60, 0);
      let earliestTimer: number | null = null;
      let earliestPausaMs = 0;
      for (const item of itensAtivos) {
        if (!item.inicioTimer) continue;
        if (earliestTimer === null || item.inicioTimer < earliestTimer) {
          earliestTimer = item.inicioTimer;
          earliestPausaMs = (item.totalPausa || 0) * 1000;
        }
      }
      const decorridoSeg = earliestTimer
        ? Math.max(0, Math.floor((Date.now() - earliestTimer - earliestPausaMs) / 1000))
        : 0;
      const ativoRestanteSeg = Math.max(0, estimadoAtivoSeg - decorridoSeg);

      // Itens não ativos contribuem com seu tempo estimado integral
      const naoAtivoSeg = itensNaoAtivos.reduce((acc, i) => acc + (i.tempoEstimado || 0) * 60, 0);

      return Math.max(0, ativoRestanteSeg + naoAtivoSeg + tempoRetrabalho * 60);
    };

    const formatTempoRestante = (segundos: number) => {
      const h = Math.floor(segundos / 3600);
      const m = Math.floor((segundos % 3600) / 60);
      const s = segundos % 60;
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    // Calcula progresso da OS
    const calcularProgresso = (os: OS) => {
      const totalItens = os.itens.length;
      if (totalItens === 0) return 0;
      const executados = os.itens.filter(i => i.executado).length;
      // Adiciona etapas do fluxo: OS Aberta (sempre OK), Diagnóstico (se status != diagnostico), Validação Final (se finalizado)
      let etapasCompletas = 1; // OS Aberta sempre completa
      if (os.status !== "diagnostico") etapasCompletas++; // Diagnóstico completo
      if (os.status === "finalizado") etapasCompletas++; // Validação Final completa
      const totalEtapas = 3 + totalItens; // OS Aberta + Diagnóstico + itens + Validação Final
      return Math.round(((etapasCompletas + executados) / totalEtapas) * 100);
    };

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <Header showBack onBack={() => { setEmpresaSelecionada(null); setSelectedOSEmpresa(null); setStep("empresa_lista"); }} title={empresaSelecionada} />

        <div className="p-4 bg-gradient-to-r from-purple-500 to-purple-600 text-white">
          <div className="flex items-center gap-4">
            <div className="bg-white/20 rounded-lg p-3">
              <Building2 className="w-8 h-8" />
            </div>
            <div>
              <p className="font-bold text-xl">{empresaSelecionada}</p>
              <p className="text-sm text-purple-100">{osEmpresa.length} ordens de serviço</p>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {osEmpresa.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <Truck className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Nenhuma OS encontrada para esta empresa</p>
            </div>
          ) : (
            osEmpresa.map(os => {
              const tempoRestanteSeg = calcularTempoRestante(os);
              const progresso = calcularProgresso(os);
              const catLabels: Record<string, string> = {
                estrutural: "ESTRUTURAL",
                eletrica: "ELÉTRICA",
                borracharia: "BORRACHARIA",
                catracas: "CATRACAS",
                quinta_roda: "5ª RODA",
                mecanica: "MECÂNICA",
                pneumatica: "PNEUMÁTICA"
              };
              const acaoLabels: Record<string, string> = {
                ajustar: "AJUSTAR",
                soldar: "SOLDAR",
                trocar: "TROCAR"
              };

              return (
                <Card key={os.id} className="bg-white shadow-lg overflow-hidden border-0">
                  {/* Header com ATRUCK e Progresso */}
                  <div className="bg-slate-50 px-4 py-3 border-b">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-lg font-black text-slate-800 tracking-tight">ATRUCK</span>
                      <span className="text-sm font-bold text-slate-600">{progresso}%</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div 
                        className="bg-gradient-to-r from-purple-500 to-purple-600 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${progresso}%` }}
                      />
                    </div>
                  </div>

                  {/* Info Principal */}
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      {/* Placa Mercosul */}
                      <div className="flex-shrink-0">
                        <div className="w-[100px] h-[45px] bg-white border-2 border-slate-800 rounded-md shadow-sm relative overflow-hidden flex flex-col">
                          {/* Tarja Azul Mercosul */}
                          <div className="w-full h-[12px] bg-[#003399] flex items-center justify-between px-1">
                            <div className="flex items-center gap-0.5">
                              <div className="w-1.5 h-1 flex flex-col gap-[0.5px]">
                                <div className="w-full h-[33%] bg-[#003399]"></div>
                                <div className="w-full h-[33%] bg-[#FDC129]"></div>
                                <div className="w-full h-[33%] bg-[#003399]"></div>
                              </div>
                              <span className="text-[5px] font-black text-white uppercase tracking-tighter">BRASIL</span>
                            </div>
                          </div>
                          {/* Área do Código */}
                          <div className="flex-1 flex items-center justify-center">
                            <span className="text-base font-black text-slate-900 tracking-tight uppercase font-mono">
                              {os.placa}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Info Central - Badges */}
                      <div className="flex-1 flex flex-col gap-1">
                        <Badge className="bg-slate-100 text-slate-700 border border-slate-300 text-[10px] font-bold w-fit">{os.empresa}</Badge>
                        <Badge className="bg-slate-100 text-slate-700 border border-slate-300 text-[10px] font-bold w-fit">{os.transportadora || "SEM TRANSPORTADORA"}</Badge>
                        <Badge className="bg-slate-100 text-slate-700 border border-slate-300 text-[10px] font-bold w-fit">{os.responsavel}</Badge>
                      </div>

                      {/* Tempo Restante */}
                      <div className="text-right flex-shrink-0">
                        <p className="text-[10px] text-slate-400 font-bold uppercase">Tempo Restante:</p>
                        <p className="text-2xl font-black text-slate-800 font-mono tracking-tight">
                          {os.status === "finalizado" ? "00:00:00" : formatTempoRestante(tempoRestanteSeg)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Checklist de Etapas */}
                  <div className="px-4 pb-4 space-y-2">
                    {/* Etapa: OS Aberta */}
                    <div className="flex items-center gap-3">
                      <div className="w-5 h-5 border-2 border-slate-400 rounded flex items-center justify-center bg-white">
                        <Check className="w-3.5 h-3.5 text-slate-800" />
                      </div>
                      <span className="text-sm font-bold text-slate-700 uppercase">O.S. ABERTA</span>
                    </div>

                    {/* Etapa: Diagnóstico Técnico */}
                    <div className="flex items-center gap-3">
                      <div className={`w-5 h-5 border-2 rounded flex items-center justify-center ${os.status !== "diagnostico" ? "border-slate-400 bg-white" : "border-slate-300 bg-slate-50"}`}>
                        {os.status !== "diagnostico" && <Check className="w-3.5 h-3.5 text-slate-800" />}
                      </div>
                      <span className={`text-sm font-bold uppercase ${os.status !== "diagnostico" ? "text-slate-700" : "text-slate-400"}`}>DIAGNÓSTICO TÉCNICO</span>
                    </div>

                    {/* Itens da Manutenção */}
                    {os.itens.map(item => {
                      const catLabel = catLabels[item.categoria] || item.categoria?.toUpperCase() || "ITEM";
                      const acaoLabel = item.acao ? acaoLabels[item.acao] || item.acao.toUpperCase() : "";
                      const itemLabel = item.item || item.descricao || "";
                      const descLabel = acaoLabel && itemLabel ? `${acaoLabel} ${itemLabel}` : itemLabel;

                      return (
                        <div key={item.id} className="flex items-center gap-3">
                          <div className={`w-5 h-5 border-2 rounded flex items-center justify-center ${item.executado ? "border-slate-400 bg-white" : "border-slate-300 bg-slate-50"}`}>
                            {item.executado && <Check className="w-3.5 h-3.5 text-slate-800" />}
                          </div>
                          <span className={`text-sm font-bold uppercase ${item.executado ? "text-slate-700" : "text-slate-400"}`}>
                            {catLabel} {descLabel && `(${descLabel})`}
                          </span>
                        </div>
                      );
                    })}

                    {/* Etapa: Validação Final */}
                    <div className="flex items-center gap-3">
                      <div className={`w-5 h-5 border-2 rounded flex items-center justify-center ${os.status === "finalizado" ? "border-slate-400 bg-white" : "border-slate-300 bg-slate-50"}`}>
                        {os.status === "finalizado" && <Check className="w-3.5 h-3.5 text-slate-800" />}
                      </div>
                      <span className={`text-sm font-bold uppercase ${os.status === "finalizado" ? "text-slate-700" : "text-slate-400"}`}>VALIDAÇÃO FINAL</span>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <div className="px-4 pb-4">
                    <Badge className={`text-xs font-bold border-0 ${
                      os.status === "finalizado" ? "bg-emerald-100 text-emerald-700" :
                      os.status === "qualidade" ? "bg-teal-100 text-teal-700" :
                      os.status === "manutencao" ? "bg-amber-100 text-amber-700" :
                      os.status === "aguardando_peca" ? "bg-red-100 text-red-700" :
                      "bg-blue-100 text-blue-700"
                    }`}>
                      {os.status === "finalizado" ? "FINALIZADO" :
                       os.status === "qualidade" ? "EM QUALIDADE" :
                       os.status === "manutencao" ? "EM MANUTENÇÃO" :
                       os.status === "aguardando_peca" ? "AGUARDANDO PEÇA" :
                       "EM DIAGNÓSTICO"}
                    </Badge>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // EDITAR OS - LOGIN
  if (step === "editar_os_login") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header showBack onBack={() => { setEditarOSSenha(""); setEditarOSSenhaValida(false); setEditarOSSenhaErro(""); goHome(); }} title="Editar OS" />
        <div className="flex-1 flex flex-col justify-center p-6">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-rose-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Lock className="w-10 h-10 text-rose-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">Editar OS</h2>
            <p className="text-slate-500">Acesso restrito — apenas administrador</p>
          </div>
          <div className="space-y-4 max-w-sm mx-auto w-full">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">PIN de Administrador</label>
              <div className="flex gap-2">
                <Input
                  type="password"
                  placeholder="4 dígitos"
                  maxLength={4}
                  value={editarOSSenha}
                  onChange={(e) => { setEditarOSSenha(e.target.value.replace(/\D/g, '').slice(0, 4)); setEditarOSSenhaValida(false); setEditarOSSenhaErro(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter" && editarOSSenha.length === 4) handleValidarSenhaEditarOS(); }}
                  className="h-14 text-lg bg-slate-50 border-slate-200 rounded-xl tracking-widest flex-1"
                  data-testid="input-editar-os-senha"
                />
                <button
                  onClick={handleValidarSenhaEditarOS}
                  disabled={editarOSSenha.length !== 4 || editarOSLoading}
                  className={`px-6 rounded-xl font-bold transition-all ${editarOSSenhaValida ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-600 disabled:opacity-50"}`}
                  data-testid="button-validar-editar-os"
                >
                  {editarOSLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : editarOSSenhaValida ? "OK" : "Validar"}
                </button>
              </div>
            </div>
            {editarOSSenhaValida && (
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex items-center gap-3">
                <div className="bg-emerald-100 p-2 rounded-full"><User className="w-5 h-5 text-emerald-600" /></div>
                <div><p className="text-xs text-emerald-600 font-bold uppercase">Acesso liberado</p><p className="font-bold text-slate-800">Administrador</p></div>
              </div>
            )}
            {editarOSSenhaErro && <p className="text-red-500 font-semibold text-sm text-center">{editarOSSenhaErro}</p>}
            {editarOSSenhaValida && (
              <button
                onClick={() => { setEditarOSBusca(""); setStep("editar_os_lista"); }}
                className="w-full bg-gradient-to-r from-rose-500 to-rose-600 text-white font-bold py-4 rounded-xl shadow-lg shadow-rose-500/30"
                data-testid="button-entrar-editar-os"
              >
                Entrar
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // EDITAR OS - LISTA
  if (step === "editar_os_lista") {
    const osFiltradas = osList.filter(os => {
      const q = editarOSBusca.toLowerCase();
      return !q || os.placa.toLowerCase().includes(q) || String(os.numero).includes(q) || (os.empresa || "").toLowerCase().includes(q);
    }).sort((a, b) => b.id - a.id);
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <Header showBack onBack={() => setStep("editar_os_login")} title="Editar OS — Selecionar" />
        <div className="p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            <input
              type="text"
              placeholder="Buscar por placa, OS ou empresa..."
              value={editarOSBusca}
              onChange={(e) => setEditarOSBusca(e.target.value)}
              className="w-full pl-9 pr-4 h-11 bg-white border border-slate-200 rounded-xl text-sm"
              data-testid="input-busca-editar-os"
            />
          </div>
          {osFiltradas.length === 0 ? (
            <div className="text-center py-12 text-slate-400">Nenhuma OS encontrada</div>
          ) : (
            osFiltradas.map(os => (
              <Card key={os.id} className="p-4 cursor-pointer hover:shadow-md transition-all" onClick={() => { setSelectedOSEditar(os); setEditarCampo(null); setStep("editar_os_detalhe"); }} data-testid={`card-editar-os-${os.id}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-black text-slate-800">{os.placa}</span>
                      <Badge variant="outline" className="text-xs">OS #{os.numero}</Badge>
                    </div>
                    <p className="text-sm text-slate-500">{os.empresa}</p>
                  </div>
                  <div className="text-right">
                    <Badge className={`text-xs ${os.status === "finalizado" ? "bg-emerald-100 text-emerald-700" : os.status === "qualidade" ? "bg-teal-100 text-teal-700" : os.status === "manutencao" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"} border-0`}>
                      {os.status === "finalizado" ? "Finalizado" : os.status === "qualidade" ? "Qualidade" : os.status === "manutencao" ? "Manutenção" : os.status === "diagnostico" ? "Diagnóstico" : os.status}
                    </Badge>
                    <p className="text-xs text-slate-400 mt-1">{os.dataCriacao ? new Date(os.dataCriacao).toLocaleDateString("pt-BR") : ""}</p>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    );
  }

  // EDITAR OS - DETALHE
  if (step === "editar_os_detalhe" && selectedOSEditar) {
    const os = selectedOSEditar;
    const funcsAtivos = funcionariosList.filter(f => f.ativo);

    const campos = [
      {
        key: "abertura",
        label: "Abertura",
        icone: <Plus className="w-5 h-5 text-orange-600" />,
        cor: "bg-orange-100",
        valorAtual: os.responsavel || "—",
        tipo: "texto",
      },
      {
        key: "diagnostico",
        label: "Diagnóstico Técnico",
        icone: <Clipboard className="w-5 h-5 text-blue-600" />,
        cor: "bg-blue-100",
        valorAtual: os.responsavelDiagnosticoNome || "—",
        tipo: "funcionario",
      },
      {
        key: "manutencao",
        label: "Manutenção",
        icone: <Wrench className="w-5 h-5 text-amber-600" />,
        cor: "bg-amber-100",
        valorAtual: os.responsavelManutencaoNome || "—",
        tipo: "funcionario",
      },
      {
        key: "qualidade",
        label: "Verificação Final",
        icone: <CheckCircle className="w-5 h-5 text-teal-600" />,
        cor: "bg-teal-100",
        valorAtual: os.responsavelQualidadeNome || "—",
        tipo: "funcionario",
      },
    ];

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <Header showBack onBack={() => { setSelectedOSEditar(null); setEditarCampo(null); setStep("editar_os_lista"); }} title={`Editar OS #${os.numero}`} />
        <div className="p-4 space-y-3">
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-2xl font-black text-slate-800">{os.placa}</span>
                <p className="text-sm text-slate-500">{os.empresa} · OS #{os.numero}</p>
              </div>
              <Badge className={`text-xs border-0 ${os.status === "finalizado" ? "bg-emerald-100 text-emerald-700" : os.status === "qualidade" ? "bg-teal-100 text-teal-700" : os.status === "manutencao" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"}`}>
                {os.status === "finalizado" ? "Finalizado" : os.status === "qualidade" ? "Qualidade" : os.status === "manutencao" ? "Manutenção" : os.status === "diagnostico" ? "Diagnóstico" : os.status}
              </Badge>
            </div>
          </div>

          <p className="text-xs font-bold text-slate-500 uppercase px-1">Assinaturas — toque em Editar para alterar</p>

          {campos.map(campo => (
            <div key={campo.key} className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-9 h-9 ${campo.cor} rounded-lg flex items-center justify-center`}>{campo.icone}</div>
                <span className="font-bold text-slate-700 text-sm">{campo.label}</span>
              </div>
              {editarCampo === campo.key ? (
                <div className="space-y-3">
                  {campo.tipo === "texto" ? (
                    <input
                      type="text"
                      value={editarNovoValorNome}
                      onChange={(e) => setEditarNovoValorNome(e.target.value)}
                      placeholder="Nome do responsável..."
                      className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                      data-testid={`input-editar-${campo.key}`}
                    />
                  ) : (
                    <div className="space-y-2 max-h-52 overflow-y-auto">
                      {funcsAtivos.map(f => (
                        <button
                          key={f.id}
                          onClick={() => { setEditarNovoValorId(f.id); setEditarNovoValorNome(f.nome); }}
                          className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${editarNovoValorId === f.id ? "bg-rose-600 text-white" : "bg-slate-50 text-slate-700 hover:bg-slate-100"}`}
                          data-testid={`btn-func-${f.id}`}
                        >
                          {f.nome} <span className={`text-xs ${editarNovoValorId === f.id ? "text-rose-200" : "text-slate-400"}`}>· {f.cargo}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button onClick={() => { setEditarCampo(null); setEditarNovoValorId(null); setEditarNovoValorNome(""); }} className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl text-sm">
                      Cancelar
                    </button>
                    <button
                      onClick={() => handleSalvarAssinaturaOS(os.id, campo.key, editarNovoValorNome, editarNovoValorId)}
                      disabled={!editarNovoValorNome.trim()}
                      className="flex-1 py-2.5 bg-rose-600 text-white font-bold rounded-xl text-sm disabled:opacity-40 shadow-sm"
                      data-testid={`btn-salvar-${campo.key}`}
                    >
                      Salvar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <span className={`text-base font-semibold ${campo.valorAtual === "—" ? "text-slate-400 italic" : "text-slate-800"}`}>{campo.valorAtual}</span>
                  <button
                    onClick={() => {
                      setEditarCampo(campo.key);
                      setEditarNovoValorNome(campo.valorAtual === "—" ? "" : campo.valorAtual);
                      setEditarNovoValorId(null);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg text-xs font-bold transition-all"
                    data-testid={`btn-editar-${campo.key}`}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Editar
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
}
