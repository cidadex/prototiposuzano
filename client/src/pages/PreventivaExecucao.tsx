import { useState, useEffect, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import PreventivaMapView from "@/components/PreventivaMapView";
import {
  ChevronLeft, CheckCircle2, AlertCircle, Loader2, AlertTriangle,
  Timer, Wrench, RefreshCw, Droplets, Gauge, Trash2, Eye, Settings2,
  RotateCcw, X, Check, Plus,
  Zap, Layers, Settings, Link2, Wind, CircleDot, Cog,
} from "lucide-react";
import type { AgendamentoPreventiva, PreventivaChecklist, PreventivaItem, Funcionario } from "@shared/schema";
import type { MapKey } from "@/lib/preventivaMapPoints";

const MAP_ORDER: MapKey[] = ["eletrica", "estrutural", "catracas", "quintaRoda", "pneumatica", "borracharia", "mecanica"];
const MAP_LABELS: Record<MapKey, string> = {
  eletrica: "Elétrica", estrutural: "Estrutural", catracas: "Catracas",
  quintaRoda: "5ª Roda", pneumatica: "Pneumática", borracharia: "Borracharia", mecanica: "Mecânica",
};
const MAP_ICONS: Record<MapKey, typeof Zap> = {
  eletrica: Zap, estrutural: Layers, catracas: Settings,
  quintaRoda: Link2, pneumatica: Wind, borracharia: CircleDot, mecanica: Cog,
};

type AcaoInfo = { label: string; color: string; bg: string; border: string; icon: JSX.Element };
function getAcaoInfo(acao: string | null | undefined): AcaoInfo {
  const a = (acao || "").toLowerCase();
  if (a.includes("trocar") || a.includes("troca")) return { label: acao || "Trocar", color: "text-orange-700", bg: "bg-orange-50", border: "border-orange-200", icon: <RefreshCw className="w-3.5 h-3.5" /> };
  if (a.includes("ajust")) return { label: acao || "Ajustar", color: "text-blue-700", bg: "bg-blue-50", border: "border-blue-200", icon: <Wrench className="w-3.5 h-3.5" /> };
  if (a.includes("lubrif")) return { label: acao || "Lubrificar", color: "text-yellow-700", bg: "bg-yellow-50", border: "border-yellow-200", icon: <Droplets className="w-3.5 h-3.5" /> };
  if (a.includes("regular") || a.includes("regular")) return { label: acao || "Regular", color: "text-violet-700", bg: "bg-violet-50", border: "border-violet-200", icon: <Gauge className="w-3.5 h-3.5" /> };
  if (a.includes("limpar") || a.includes("limpe")) return { label: acao || "Limpar", color: "text-teal-700", bg: "bg-teal-50", border: "border-teal-200", icon: <Trash2 className="w-3.5 h-3.5" /> };
  if (a.includes("verif")) return { label: acao || "Verificar", color: "text-slate-700", bg: "bg-slate-50", border: "border-slate-200", icon: <Eye className="w-3.5 h-3.5" /> };
  if (acao) return { label: acao, color: "text-slate-700", bg: "bg-slate-50", border: "border-slate-200", icon: <Settings2 className="w-3.5 h-3.5" /> };
  return { label: "Executar", color: "text-slate-600", bg: "bg-slate-50", border: "border-slate-200", icon: <Check className="w-3.5 h-3.5" /> };
}

function formatTime(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m.toString().padStart(2, "0")}m ${sec.toString().padStart(2, "0")}s`;
  return `${m.toString().padStart(2, "0")}m ${sec.toString().padStart(2, "0")}s`;
}

type InitItemPayload = {
  pontoId: string; label: string; mapa: string;
  acao: string | null; observacao: string | null; tempo: number | null;
  executado: boolean; reprovado: boolean;
};

export default function PreventivaExecucao() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const agendamentoId = parseInt(id || "0");

  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinValid, setPinValid] = useState(false);
  const [pinUser, setPinUser] = useState<Funcionario | null>(null);
  const [activeMapCat, setActiveMapCat] = useState<MapKey | null>(null);
  const [pinLoading, setPinLoading] = useState(false);

  const [selectedItem, setSelectedItem] = useState<PreventivaItem | null>(null);
  const [obsExecucao, setObsExecucao] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showAdicionarSheet, setShowAdicionarSheet] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newAcao, setNewAcao] = useState("");
  const [newObs, setNewObs] = useState("");

  const { data: agendamento, isLoading: loadingAg } = useQuery<AgendamentoPreventiva>({
    queryKey: ["/api/agendamentos-preventiva", agendamentoId],
    queryFn: async () => {
      const res = await fetch(`/api/agendamentos-preventiva/${agendamentoId}`);
      if (!res.ok) throw new Error();
      return res.json();
    },
  });

  const { data: checklist = [], isLoading: loadingChecklist } = useQuery<PreventivaChecklist[]>({
    queryKey: ["/api/preventiva-checklist", agendamento?.intervalo, agendamento?.tipoConjunto],
    queryFn: async () => {
      if (!agendamento) return [];
      const res = await fetch(`/api/preventiva-checklist?tipo=${agendamento.intervalo}&tipoConjunto=${agendamento.tipoConjunto}`);
      return res.ok ? res.json() : [];
    },
    enabled: !!agendamento,
  });

  const { data: itens = [], isLoading: loadingItens } = useQuery<PreventivaItem[]>({
    queryKey: ["/api/agendamentos-preventiva", agendamentoId, "itens"],
    queryFn: async () => {
      const res = await fetch(`/api/agendamentos-preventiva/${agendamentoId}/itens`);
      return res.ok ? res.json() : [];
    },
  });

  useEffect(() => {
    const cats = MAP_ORDER.filter(k => (itens || []).some(i => i.mapa === k));
    if (cats.length === 0) {
      if (activeMapCat !== null) setActiveMapCat(null);
      return;
    }
    if (!activeMapCat || !cats.includes(activeMapCat)) {
      setActiveMapCat(cats[0]);
    }
  }, [itens, activeMapCat]);

  const initItemsMutation = useMutation({
    mutationFn: (items: InitItemPayload[]) =>
      apiRequest("POST", `/api/agendamentos-preventiva/${agendamentoId}/itens`, { items }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva", agendamentoId, "itens"] }),
  });

  const updateItemMutation = useMutation({
    mutationFn: (payload: { itemId: number; executado?: boolean; executadoPorNome?: string | null; observacaoExecucao?: string; reprovado?: boolean }) =>
      apiRequest("PATCH", `/api/preventiva-itens/${payload.itemId}`, {
        executado: payload.executado,
        executadoPorNome: payload.executadoPorNome,
        observacaoExecucao: payload.observacaoExecucao,
        ...(payload.reprovado !== undefined ? { reprovado: payload.reprovado } : {}),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva", agendamentoId, "itens"] }),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ status, inicioExecucao, fimExecucao }: { status: string; inicioExecucao?: number; fimExecucao?: number }) =>
      apiRequest("PATCH", `/api/agendamentos-preventiva/${agendamentoId}/status`, { status, inicioExecucao, fimExecucao }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva"] });
      queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva", agendamentoId] });
    },
  });

  const addItemMutation = useMutation({
    mutationFn: (item: InitItemPayload) =>
      apiRequest("POST", `/api/agendamentos-preventiva/${agendamentoId}/itens`, { items: [item] }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva", agendamentoId, "itens"] });
      setShowAdicionarSheet(false);
      setNewLabel("");
      setNewAcao("");
      setNewObs("");
    },
  });

  useEffect(() => {
    if (!checklist.length || loadingItens || loadingChecklist || initItemsMutation.isPending || !agendamento) return;
    const activeItems = checklist.filter(c => c.ativo);
    if (activeItems.length === 0) return;
    const existingPontoIds = new Set(itens.map(i => i.pontoId));
    const missingItems = activeItems.filter(c => !existingPontoIds.has(c.pontoId));
    if (missingItems.length === 0) return;
    const isFirstInit = itens.length === 0;
    initItemsMutation.mutate(missingItems.map(c => ({
      pontoId: c.pontoId, label: c.label, mapa: c.mapa,
      acao: c.acao ?? null, observacao: c.observacao ?? null, tempo: c.tempo ?? null,
      executado: false, reprovado: false,
    })));
    if (isFirstInit && agendamento.status === "Agendada") {
      updateStatusMutation.mutate({ status: "Em Execução", inicioExecucao: Date.now() });
    }
  }, [checklist, itens, loadingItens, loadingChecklist, agendamento]);

  useEffect(() => {
    if (!agendamento?.inicioExecucao) return;
    const update = () => setElapsedSeconds((Date.now() - agendamento.inicioExecucao!) / 1000);
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [agendamento?.inicioExecucao]);

  const openItem = useCallback((item: PreventivaItem) => {
    setSelectedItem(item);
    setObsExecucao("");
  }, []);

  const closeItem = useCallback(() => setSelectedItem(null), []);

  function handlePointClick(pontoId: string, item: PreventivaItem) {
    if (item.executado && !item.reprovado) {
      updateItemMutation.mutate({ itemId: item.id, executado: false, executadoPorNome: null });
    } else {
      openItem(item);
    }
  }

  function handleConfirmExecucao() {
    if (!selectedItem) return;
    updateItemMutation.mutate({
      itemId: selectedItem.id,
      executado: true,
      reprovado: false,
      executadoPorNome: pinUser?.nome || "Técnico",
      observacaoExecucao: obsExecucao.trim() || undefined,
    });
    closeItem();
  }

  async function handleFinalizar() {
    const allDone = itens.every(i => i.executado);
    if (!allDone) {
      toast({ title: "Itens pendentes", description: "Execute todos os itens antes de finalizar", variant: "destructive" });
      return;
    }
    await updateStatusMutation.mutateAsync({ status: "Em Qualidade", fimExecucao: Date.now() });
    toast({ title: "Execução finalizada! Aguardando qualidade." });
    setLocation("/preventiva");
  }

  async function handleValidarPin() {
    if (pinInput.length !== 4) return;
    setPinLoading(true);
    setPinError("");
    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinInput }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setPinError(err.error || "PIN inválido");
        setPinInput("");
        return;
      }
      const user: Funcionario = await res.json();
      setPinUser(user);
      setPinValid(true);
    } catch {
      setPinError("Erro ao validar PIN. Tente novamente.");
      setPinInput("");
    } finally {
      setPinLoading(false);
    }
  }

  if (loadingAg || loadingChecklist || loadingItens) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  if (!agendamento) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center"><p className="text-slate-500">Agendamento não encontrado</p></div>;
  }

  if (!pinValid) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <div className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-sm">
          <div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-3">
            <button onClick={() => setLocation("/preventiva")} className="p-2 rounded-lg hover:bg-slate-100 text-slate-600">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="flex-1">
              <h1 className="font-black text-slate-900 text-sm">Manutenção Preventiva {agendamento.intervalo}k</h1>
              <p className="text-xs text-slate-500 truncate">
                {[agendamento.placa, agendamento.placa2, agendamento.placa3].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
        </div>
        <div className="flex-1 flex flex-col justify-center p-6">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Wrench className="w-10 h-10 text-amber-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">Identificação do Técnico</h2>
            <p className="text-slate-500 text-sm mt-1">Digite seu PIN para iniciar a execução</p>
          </div>
          <div className="space-y-4 max-w-sm mx-auto w-full">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">PIN de Acesso</label>
              <div className="flex gap-2">
                <Input
                  type="password"
                  placeholder="4 dígitos"
                  maxLength={4}
                  value={pinInput}
                  data-testid="input-pin-tecnico"
                  onChange={e => {
                    setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4));
                    setPinError("");
                  }}
                  onKeyDown={e => e.key === "Enter" && pinInput.length === 4 && handleValidarPin()}
                  className="h-14 text-lg bg-slate-50 border-slate-200 rounded-xl tracking-widest flex-1"
                  autoFocus
                />
                <button
                  data-testid="button-validar-pin"
                  onClick={handleValidarPin}
                  disabled={pinInput.length !== 4 || pinLoading}
                  className="px-6 rounded-xl font-bold transition-all bg-slate-200 text-slate-600 disabled:opacity-50"
                >
                  {pinLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "OK"}
                </button>
              </div>
            </div>
            {pinError && (
              <p className="text-red-500 font-semibold text-sm text-center" data-testid="text-pin-error">{pinError}</p>
            )}
            <button
              data-testid="button-entrar-manutencao"
              onClick={handleValidarPin}
              disabled={pinInput.length !== 4 || pinLoading}
              className="w-full mt-2 bg-gradient-to-r from-amber-500 to-amber-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-bold text-lg py-4 px-6 rounded-xl shadow-lg shadow-amber-500/30 disabled:shadow-none transition-all"
            >
              {pinLoading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : "Entrar na Manutenção"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalItems = itens.length;
  const doneItems = itens.filter(i => i.executado).length;
  const progress = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;
  const tipoConjunto = agendamento.tipoConjunto as "bitrem" | "tritrem";
  const totalMinutes = itens.reduce((s, i) => s + (i.tempo || 0), 0);
  const totalSeconds = totalMinutes * 60;

  const mapKeys = new Set<string>(MAP_ORDER);
  const itemsByMap = MAP_ORDER.reduce<Record<MapKey, PreventivaItem[]>>((acc, key) => {
    acc[key] = itens.filter(i => i.mapa === key);
    return acc;
  }, {} as Record<MapKey, PreventivaItem[]>);
  const additionalItems = itens.filter(i => !mapKeys.has(i.mapa));
  const availableCats = MAP_ORDER.filter(k => (itemsByMap[k] || []).length > 0);

  const reprovados = itens.filter(i => i.reprovado && !i.executado);

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-3 sm:px-5 py-3 flex items-center gap-2 sm:gap-3">
          <button onClick={() => setLocation("/preventiva")} className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 shrink-0">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-black text-slate-900 text-sm sm:text-base truncate">
              Manutenção Preventiva {agendamento.intervalo}k
            </h1>
            <p className="text-xs text-slate-500 truncate">
              {[agendamento.placa, agendamento.placa2, agendamento.placa3].filter(Boolean).join(" · ")}
              {agendamento.nomeConjunto ? ` — ${agendamento.nomeConjunto}` : ""}
              {" · "}{tipoConjunto === "tritrem" ? "Tritrem" : "Bitrem"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {agendamento.comTermac && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border bg-emerald-50 text-emerald-700 border-emerald-300 hidden sm:inline">COM TERMAC</span>
            )}
            {agendamento.inicioExecucao && totalSeconds > 0 && (
              <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 hidden sm:flex">
                <Timer className="h-3.5 w-3.5 text-amber-600" />
                <span className={`text-xs font-mono font-bold ${elapsedSeconds > totalSeconds ? "text-red-600" : "text-amber-700"}`}>
                  {formatTime(elapsedSeconds)}
                </span>
                <span className="text-xs text-slate-400">/ {Math.floor(totalSeconds / 60)}min</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <div className="text-right hidden sm:block">
                <div className="text-sm font-bold text-slate-800">{doneItems}/{totalItems}</div>
                <div className="text-xs text-slate-500">executados</div>
              </div>
              <div className="w-11 h-11 rounded-full flex items-center justify-center relative">
                <svg className="w-11 h-11 -rotate-90">
                  <circle cx="22" cy="22" r="18" fill="none" stroke="#e2e8f0" strokeWidth="4" />
                  <circle cx="22" cy="22" r="18" fill="none"
                    stroke={progress === 100 ? "#22c55e" : "#f59e0b"} strokeWidth="4"
                    strokeDasharray={`${2 * Math.PI * 18}`}
                    strokeDashoffset={`${2 * Math.PI * 18 * (1 - progress / 100)}`}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute text-[10px] font-bold text-slate-700">{progress}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-5xl mx-auto px-3 sm:px-5 py-4 space-y-4 pb-28">
        {/* Retrabalho alert */}
        {reprovados.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
              <div>
                <p className="font-bold text-red-800 text-sm">Retrabalho — {reprovados.length} item(ns) reprovado(s) pela qualidade</p>
                <ul className="mt-2 space-y-1">
                  {reprovados.map(i => (
                    <li key={i.id} className="text-xs text-red-700">
                      <span className="font-semibold">{i.label}</span>
                      {i.observacaoQualidade ? ` — ${i.observacaoQualidade}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {totalItems === 0 && !loadingChecklist && !loadingItens && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
            <div>
              {checklist.length === 0 ? (
                <>
                  <p className="font-semibold text-amber-800 text-sm">Checklist não configurado para {tipoConjunto === "tritrem" ? "Tritrem" : "Bitrem"} {agendamento.intervalo}k</p>
                  <p className="text-xs text-amber-600 mt-0.5">Os mapas abaixo são referência visual. Use <strong>+ Adicionar item</strong> para registrar o que precisa ser feito.</p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-amber-800 text-sm">Nenhum item ativo neste checklist</p>
                  <p className="text-xs text-amber-600 mt-0.5">Configure os pontos ativos em <strong>Configuração de Intervalos</strong> ou adicione manualmente abaixo.</p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Category tabs */}
        {availableCats.length > 0 && (
          <div className="flex flex-wrap gap-2" data-testid="prev-exec-cat-tabs">
            {availableCats.map(key => {
              const mapItems = itemsByMap[key] || [];
              const done = mapItems.filter(i => i.executado).length;
              const allDone = done === mapItems.length;
              const isActive = activeMapCat === key;
              const Icon = MAP_ICONS[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveMapCat(key)}
                  data-testid={`btn-prev-cat-${key}`}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border ${
                    isActive
                      ? "bg-amber-500 text-white border-amber-600 ring-2 ring-offset-1 ring-amber-400"
                      : allDone
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{MAP_LABELS[key]}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    isActive ? "bg-white/25 text-white" : allDone ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
                  }`}>{done}/{mapItems.length}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Map sections */}
        {MAP_ORDER.map(key => {
          const mapItems = itemsByMap[key] || [];
          if (mapItems.length === 0) return null;
          if (key !== activeMapCat) return null;
          const done = mapItems.filter(i => i.executado).length;
          const allDone = done === mapItems.length;

          return (
            <div key={key} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {/* Section header */}
              <div className={`px-4 py-3 border-b flex items-center justify-between ${allDone ? "bg-emerald-50 border-emerald-100" : "bg-slate-50 border-slate-100"}`}>
                <span className={`font-bold text-sm ${allDone ? "text-emerald-700" : "text-slate-800"}`}>
                  {MAP_LABELS[key]}
                </span>
                <div className="flex items-center gap-2">
                  {allDone
                    ? <span className="text-xs font-bold text-emerald-600 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Completo</span>
                    : <span className="text-xs text-slate-500">{done}/{mapItems.length} executados</span>
                  }
                </div>
              </div>

              {/* Map visual */}
              <div className="px-4 pt-4 pb-2 overflow-x-auto bg-slate-50/50">
                <PreventivaMapView
                  mapa={key}
                  tipoConjunto={tipoConjunto}
                  items={mapItems}
                  onPointClick={handlePointClick}
                  readOnly={false}
                  mode="execucao"
                />
              </div>

              {/* Item cards */}
              <div className="divide-y divide-slate-100">
                {mapItems.map(item => {
                  const acaoInfo = getAcaoInfo(item.acao);
                  const isExecutado = item.executado && !item.reprovado;
                  const isReprovado = item.reprovado && !item.executado;
                  return (
                    <div
                      key={item.id}
                      data-testid={`item-execucao-${item.id}`}
                      onClick={() => handlePointClick(item.pontoId, item)}
                      className={`flex items-center gap-3 px-4 py-3 cursor-pointer select-none transition-colors active:scale-[0.99] ${
                        isExecutado ? "bg-emerald-50 hover:bg-emerald-100"
                        : isReprovado ? "bg-red-50 hover:bg-red-100"
                        : "bg-white hover:bg-slate-50"
                      }`}
                    >
                      {/* Status icon */}
                      <div className="shrink-0">
                        {isExecutado ? <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                          : isReprovado ? <AlertTriangle className="w-6 h-6 text-red-400" />
                          : <div className="w-6 h-6 rounded-full border-2 border-slate-300 bg-white" />}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-semibold truncate ${isExecutado ? "text-emerald-800" : isReprovado ? "text-red-800" : "text-slate-800"}`}>
                          {item.label}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {item.acao && (
                            <span className={`inline-flex items-center gap-1 text-xs font-medium px-1.5 py-0.5 rounded border ${acaoInfo.color} ${acaoInfo.bg} ${acaoInfo.border}`}>
                              {acaoInfo.icon} {item.acao}
                            </span>
                          )}
                          {item.tempo && (
                            <span className="text-xs text-slate-400 flex items-center gap-0.5">
                              <Timer className="w-3 h-3" /> {item.tempo}min
                            </span>
                          )}
                          {isReprovado && item.observacaoQualidade && (
                            <span className="text-xs text-red-600 font-medium">{item.observacaoQualidade}</span>
                          )}
                          {isExecutado && item.observacaoExecucao && (
                            <span className="text-xs text-slate-500 italic">"{item.observacaoExecucao}"</span>
                          )}
                        </div>
                      </div>

                      {/* Right badge */}
                      <span className={`text-xs px-2 py-1 rounded-full font-bold shrink-0 ${
                        isExecutado ? "bg-emerald-100 text-emerald-700"
                        : isReprovado ? "bg-red-100 text-red-700"
                        : "bg-slate-100 text-slate-500"
                      }`}>
                        {isExecutado ? "✓ OK" : isReprovado ? "Reprov." : "Pendente"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Adicionais */}
        {additionalItems.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <span className="font-bold text-slate-800 text-sm">Itens Adicionais</span>
              <span className="text-xs text-slate-500">{additionalItems.filter(i => i.executado).length}/{additionalItems.length}</span>
            </div>
            <div className="divide-y divide-slate-100">
              {additionalItems.map(item => {
                const acaoInfo = getAcaoInfo(item.acao);
                const isExecutado = item.executado && !item.reprovado;
                const isReprovado = item.reprovado && !item.executado;
                return (
                  <div
                    key={item.id}
                    data-testid={`additional-item-${item.id}`}
                    onClick={() => handlePointClick(item.pontoId, item)}
                    className={`flex items-center gap-3 px-4 py-3 cursor-pointer select-none transition-colors ${
                      isExecutado ? "bg-emerald-50 hover:bg-emerald-100"
                      : isReprovado ? "bg-red-50 hover:bg-red-100"
                      : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="shrink-0">
                      {isExecutado ? <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                        : isReprovado ? <AlertTriangle className="w-6 h-6 text-red-400" />
                        : <div className="w-6 h-6 rounded-full border-2 border-slate-300 bg-white" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-800 truncate">{item.label}</p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {item.acao && (
                          <span className={`inline-flex items-center gap-1 text-xs font-medium px-1.5 py-0.5 rounded border ${acaoInfo.color} ${acaoInfo.bg} ${acaoInfo.border}`}>
                            {acaoInfo.icon} {item.acao}
                          </span>
                        )}
                        {item.tempo && <span className="text-xs text-slate-400 flex items-center gap-0.5"><Timer className="w-3 h-3" /> {item.tempo}min</span>}
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full font-bold shrink-0 ${isExecutado ? "bg-emerald-100 text-emerald-700" : isReprovado ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-500"}`}>
                      {isExecutado ? "✓ OK" : isReprovado ? "Reprov." : "Pendente"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* + Adicionar button */}
        <button
          onClick={() => setShowAdicionarSheet(true)}
          data-testid="button-adicionar-item"
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl border-2 border-dashed border-slate-300 text-slate-500 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-all font-semibold text-sm"
        >
          <Plus className="w-4 h-4" />
          Adicionar item
        </button>
      </div>

      {/* Footer */}
      {totalItems > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-20 bg-white border-t border-slate-200 shadow-lg px-4 py-3">
          <div className="max-w-5xl mx-auto flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${progress === 100 ? "bg-emerald-500" : "bg-amber-400"}`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-slate-600 shrink-0">{doneItems}/{totalItems}</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {doneItems === totalItems ? "Todos executados — pronto para qualidade" : `${totalItems - doneItems} item(ns) pendente(s)`}
              </p>
            </div>
            <button
              onClick={handleFinalizar}
              disabled={doneItems !== totalItems || updateStatusMutation.isPending}
              data-testid="button-finalizar-execucao"
              className={`shrink-0 flex items-center gap-2 px-4 py-3 rounded-xl font-bold text-sm transition-all ${
                doneItems === totalItems
                  ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-md"
                  : "bg-slate-200 text-slate-400 cursor-not-allowed"
              }`}
            >
              {updateStatusMutation.isPending
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <><CheckCircle2 className="h-4 w-4" /> Enviar para Qualidade</>
              }
            </button>
          </div>
        </div>
      )}

      {/* Bottom sheet: adicionar item */}
      {showAdicionarSheet && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end" onClick={() => setShowAdicionarSheet(false)}>
          <div className="w-full bg-white rounded-t-3xl shadow-2xl max-w-lg mx-auto" onClick={e => e.stopPropagation()}>
            <div className="p-5 space-y-4">
              <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto" />
              <div>
                <h3 className="font-black text-slate-900 text-lg">Adicionar item</h3>
                <p className="text-sm text-slate-500 mt-0.5">Item extra não previsto no checklist</p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5 block">Descrição *</label>
                <input
                  className="w-full h-11 px-3 border border-slate-300 rounded-xl text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm"
                  placeholder="Ex: Verificar parafuso da mesa..."
                  value={newLabel}
                  onChange={e => setNewLabel(e.target.value)}
                  data-testid="input-novo-label"
                  autoFocus
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5 block">Ação</label>
                <select
                  className="w-full h-11 px-3 border border-slate-300 rounded-xl text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm bg-white"
                  value={newAcao}
                  onChange={e => setNewAcao(e.target.value)}
                  data-testid="select-novo-acao"
                >
                  <option value="">Selecionar ação...</option>
                  <option value="Trocar">Trocar</option>
                  <option value="Ajustar">Ajustar</option>
                  <option value="Lubrificar">Lubrificar</option>
                  <option value="Regular">Regular</option>
                  <option value="Limpar">Limpar</option>
                  <option value="Verificar">Verificar</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5 block">Observação (opcional)</label>
                <Textarea
                  value={newObs}
                  onChange={e => setNewObs(e.target.value)}
                  placeholder="Detalhes adicionais..."
                  className="resize-none h-16 bg-white border-slate-300 rounded-xl text-sm"
                  data-testid="textarea-novo-obs"
                />
              </div>

              <div className="flex gap-3 pb-2">
                <button
                  onClick={() => setShowAdicionarSheet(false)}
                  className="flex-1 h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm flex items-center justify-center gap-2"
                >
                  <X className="w-4 h-4" /> Cancelar
                </button>
                <button
                  onClick={() => {
                    if (!newLabel.trim()) return;
                    addItemMutation.mutate({
                      pontoId: `extra-${Date.now()}`,
                      label: newLabel.trim(),
                      mapa: "extra",
                      acao: newAcao || null,
                      observacao: newObs.trim() || null,
                      tempo: null,
                      executado: false,
                      reprovado: false,
                    });
                  }}
                  disabled={!newLabel.trim() || addItemMutation.isPending}
                  data-testid="button-confirmar-adicionar"
                  className="flex-1 h-12 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 disabled:bg-slate-200 disabled:text-slate-400"
                >
                  {addItemMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Plus className="w-4 h-4" /> Adicionar</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom sheet: executar item */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end" onClick={closeItem}>
          <div className="w-full bg-white rounded-t-3xl shadow-2xl max-h-[80vh] overflow-y-auto max-w-lg mx-auto" onClick={e => e.stopPropagation()}>
            <div className="p-5 space-y-4">
              <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto" />

              {/* Item header */}
              <div className={`rounded-xl p-4 ${selectedItem.reprovado ? "bg-red-50 border border-red-200" : "bg-slate-50 border border-slate-200"}`}>
                <p className="font-bold text-slate-900 text-base">{selectedItem.label}</p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  {selectedItem.acao && (() => {
                    const ai = getAcaoInfo(selectedItem.acao);
                    return (
                      <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg border ${ai.color} ${ai.bg} ${ai.border}`}>
                        {ai.icon} {selectedItem.acao}
                      </span>
                    );
                  })()}
                  {selectedItem.tempo && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500 bg-slate-100 px-2 py-1 rounded-lg">
                      <Timer className="w-3.5 h-3.5" /> {selectedItem.tempo} min estimados
                    </span>
                  )}
                </div>
                {selectedItem.observacao && (
                  <p className="text-xs text-slate-600 mt-2 italic">"{selectedItem.observacao}"</p>
                )}
                {selectedItem.reprovado && selectedItem.observacaoQualidade && (
                  <div className="mt-2 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-500 mt-0.5 shrink-0" />
                    <p className="text-xs text-red-700 font-medium">Reprovado: {selectedItem.observacaoQualidade}</p>
                  </div>
                )}
              </div>

              {/* Observation */}
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2 block">Observação (opcional)</label>
                <Textarea
                  value={obsExecucao}
                  onChange={e => setObsExecucao(e.target.value)}
                  placeholder="Alguma observação sobre a execução?"
                  className="resize-none h-20 bg-white border-slate-300 rounded-xl text-sm"
                  data-testid="textarea-obs-execucao"
                />
              </div>

              {/* Buttons */}
              <div className="flex gap-3 pb-2">
                <button onClick={closeItem} className="flex-1 h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm flex items-center justify-center gap-2">
                  <X className="w-4 h-4" /> Cancelar
                </button>
                <button
                  onClick={handleConfirmExecucao}
                  disabled={updateItemMutation.isPending}
                  data-testid="button-confirmar-execucao-item"
                  className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 disabled:bg-slate-200 disabled:text-slate-400"
                >
                  {updateItemMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Check className="w-4 h-4" /> Executado</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
