import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import PreventivaMapView from "@/components/PreventivaMapView";
import {
  ChevronLeft, CheckCircle2, XCircle, Clock, ShieldCheck, Loader2,
  AlertTriangle, Timer, Wrench, RefreshCw, Droplets, Gauge, Trash2, Eye,
  Settings2, Check, X, RotateCcw,
  Zap, Layers, Settings, Link2, Wind, CircleDot, Cog,
} from "lucide-react";
import type { AgendamentoPreventiva, PreventivaItem } from "@shared/schema";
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

function getAcaoInfo(acao: string | null | undefined) {
  const a = (acao || "").toLowerCase();
  if (a.includes("trocar") || a.includes("troca")) return { color: "text-orange-700", bg: "bg-orange-50", border: "border-orange-200", icon: <RefreshCw className="w-3.5 h-3.5" /> };
  if (a.includes("ajust")) return { color: "text-blue-700", bg: "bg-blue-50", border: "border-blue-200", icon: <Wrench className="w-3.5 h-3.5" /> };
  if (a.includes("lubrif")) return { color: "text-yellow-700", bg: "bg-yellow-50", border: "border-yellow-200", icon: <Droplets className="w-3.5 h-3.5" /> };
  if (a.includes("regular")) return { color: "text-violet-700", bg: "bg-violet-50", border: "border-violet-200", icon: <Gauge className="w-3.5 h-3.5" /> };
  if (a.includes("limpar")) return { color: "text-teal-700", bg: "bg-teal-50", border: "border-teal-200", icon: <Trash2 className="w-3.5 h-3.5" /> };
  if (a.includes("verif")) return { color: "text-slate-700", bg: "bg-slate-50", border: "border-slate-200", icon: <Eye className="w-3.5 h-3.5" /> };
  if (acao) return { color: "text-slate-700", bg: "bg-slate-50", border: "border-slate-200", icon: <Settings2 className="w-3.5 h-3.5" /> };
  return { color: "text-slate-600", bg: "bg-slate-50", border: "border-slate-200", icon: <Check className="w-3.5 h-3.5" /> };
}

type UpdateItemPayload = {
  aprovado?: boolean; reprovado?: boolean;
  aprovadoPorNome?: string | null;
  observacaoQualidade?: string | null;
  executado?: boolean;
};

export default function PreventivaQualidade() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const agendamentoId = parseInt(id || "0");

  const [reprovacaoItem, setReprovacaoItem] = useState<PreventivaItem | null>(null);
  const [motivoReprova, setMotivoReprova] = useState("");
  const [qualidadeNome, setQualidadeNome] = useState(localStorage.getItem("prev_qualidade") || "");
  const [showNomeSheet, setShowNomeSheet] = useState(!localStorage.getItem("prev_qualidade"));
  const [nomeInput, setNomeInput] = useState("");
  const [activeMapCat, setActiveMapCat] = useState<MapKey | null>(null);

  const { data: agendamento, isLoading: loadingAg } = useQuery<AgendamentoPreventiva>({
    queryKey: ["/api/agendamentos-preventiva", agendamentoId],
    queryFn: async () => {
      const res = await fetch(`/api/agendamentos-preventiva/${agendamentoId}`);
      if (!res.ok) throw new Error();
      return res.json();
    },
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

  const updateItemMutation = useMutation({
    mutationFn: ({ itemId, data }: { itemId: number; data: UpdateItemPayload }) =>
      apiRequest("PATCH", `/api/preventiva-itens/${itemId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva", agendamentoId, "itens"] });
      queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva", agendamentoId] });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: (payload: { status: string; qualidadePorNome?: string }) =>
      apiRequest("PATCH", `/api/agendamentos-preventiva/${agendamentoId}/status`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva"] });
      queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva", agendamentoId] });
    },
  });

  function handleApprove(item: PreventivaItem) {
    if (item.reprovado && !item.executado) {
      toast({ title: "Item não reexecutado", description: "O técnico deve reexecutar antes de aprovar.", variant: "destructive" });
      return;
    }
    updateItemMutation.mutate({ itemId: item.id, data: { aprovado: true, reprovado: false, aprovadoPorNome: qualidadeNome || "Qualidade", observacaoQualidade: null } });
  }

  function openReprovacao(item: PreventivaItem) {
    setReprovacaoItem(item);
    setMotivoReprova("");
  }

  function handleReprove() {
    if (!reprovacaoItem) return;
    updateItemMutation.mutate({ itemId: reprovacaoItem.id, data: { aprovado: false, reprovado: true, aprovadoPorNome: null, observacaoQualidade: motivoReprova, executado: false } });
    updateStatusMutation.mutate({ status: "Em Execução" });
    setReprovacaoItem(null);
    toast({ title: "Item reprovado", description: "O técnico será notificado para reexecutar." });
  }

  function handleFinalizarQualidade() {
    const reprovados = itens.filter(i => i.reprovado && !i.aprovado);
    const pending = itens.filter(i => !i.aprovado && !i.reprovado);
    if (reprovados.length > 0) {
      toast({ title: `${reprovados.length} item(ns) reprovado(s)`, description: "Aguarde reexecução pelo técnico.", variant: "destructive" });
      return;
    }
    if (pending.length > 0) {
      toast({ title: "Itens pendentes", description: "Aprove ou reprove todos os itens.", variant: "destructive" });
      return;
    }
    updateStatusMutation.mutate({ status: "Em Qualidade", qualidadePorNome: qualidadeNome || "Qualidade" });
    toast({ title: "Qualidade concluída!" });
    setLocation(`/preventiva/${agendamentoId}/laudo`);
  }

  function saveNome() {
    const nome = nomeInput.trim() || qualidadeNome.trim();
    if (!nome) return;
    localStorage.setItem("prev_qualidade", nome);
    setQualidadeNome(nome);
    setShowNomeSheet(false);
  }

  if (loadingAg || loadingItens) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  if (!agendamento) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center"><p className="text-slate-500">Agendamento não encontrado</p></div>;
  }

  const totalItems = itens.length;
  const approvedCount = itens.filter(i => i.aprovado).length;
  const reprovadoCount = itens.filter(i => i.reprovado && !i.aprovado).length;
  const pendingCount = totalItems - approvedCount - reprovadoCount;
  const allApproved = approvedCount === totalItems && reprovadoCount === 0 && pendingCount === 0;
  const tipoConjunto = agendamento.tipoConjunto as "bitrem" | "tritrem";

  const mapKeys = new Set<string>(MAP_ORDER);
  const itemsByMap = MAP_ORDER.reduce<Record<MapKey, PreventivaItem[]>>((acc, key) => {
    acc[key] = itens.filter(i => i.mapa === key);
    return acc;
  }, {} as Record<MapKey, PreventivaItem[]>);
  const additionalItems = itens.filter(i => !mapKeys.has(i.mapa));
  const availableCats = MAP_ORDER.filter(k => (itemsByMap[k] || []).length > 0);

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
              Qualidade — Preventiva {agendamento.intervalo}k
            </h1>
            <p className="text-xs text-slate-500 truncate">
              {[agendamento.placa, agendamento.placa2, agendamento.placa3].filter(Boolean).join(" · ")}
              {agendamento.nomeConjunto ? ` — ${agendamento.nomeConjunto}` : ""}
              {" · "}{tipoConjunto === "tritrem" ? "Tritrem" : "Bitrem"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {approvedCount > 0 && (
              <span className="text-xs font-bold px-2 py-1 rounded-full bg-emerald-100 text-emerald-700">{approvedCount} ✓</span>
            )}
            {reprovadoCount > 0 && (
              <span className="text-xs font-bold px-2 py-1 rounded-full bg-red-100 text-red-700">{reprovadoCount} ✗</span>
            )}
            {pendingCount > 0 && (
              <span className="text-xs font-bold px-2 py-1 rounded-full bg-slate-100 text-slate-600">{pendingCount} pend.</span>
            )}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-5xl mx-auto px-3 sm:px-5 py-4 space-y-4 pb-28">
        {/* Reprovados alert */}
        {reprovadoCount > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold text-red-800 text-sm">{reprovadoCount} item(ns) reprovado(s) — aguardando reexecução</p>
              <p className="text-xs text-red-600 mt-1">O técnico deve reexecutar e reenviar para qualidade</p>
            </div>
          </div>
        )}

        {/* Category tabs */}
        {availableCats.length > 0 && (
          <div className="flex flex-wrap gap-2" data-testid="prev-qual-cat-tabs">
            {availableCats.map(key => {
              const mapItems = itemsByMap[key] || [];
              const approved = mapItems.filter(i => i.aprovado).length;
              const reproved = mapItems.filter(i => i.reprovado && !i.aprovado).length;
              const allDone = approved === mapItems.length;
              const isActive = activeMapCat === key;
              const Icon = MAP_ICONS[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveMapCat(key)}
                  data-testid={`btn-qual-cat-${key}`}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border ${
                    isActive
                      ? "bg-emerald-600 text-white border-emerald-700 ring-2 ring-offset-1 ring-emerald-400"
                      : allDone
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                        : reproved > 0
                          ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{MAP_LABELS[key]}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    isActive ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600"
                  }`}>{approved}/{mapItems.length}</span>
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
          const approved = mapItems.filter(i => i.aprovado).length;
          const reproved = mapItems.filter(i => i.reprovado && !i.aprovado).length;
          const pending = mapItems.length - approved - reproved;
          const allDone = approved === mapItems.length;

          return (
            <div key={key} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {/* Section header */}
              <div className={`px-4 py-3 border-b flex items-center justify-between ${allDone ? "bg-emerald-50 border-emerald-100" : reproved > 0 ? "bg-red-50 border-red-100" : "bg-slate-50 border-slate-100"}`}>
                <span className={`font-bold text-sm ${allDone ? "text-emerald-700" : reproved > 0 ? "text-red-700" : "text-slate-800"}`}>
                  {MAP_LABELS[key]}
                </span>
                <div className="flex items-center gap-2 text-xs">
                  {approved > 0 && <span className="text-emerald-600 font-bold">{approved} ✓</span>}
                  {reproved > 0 && <span className="text-red-600 font-bold">{reproved} ✗</span>}
                  {pending > 0 && <span className="text-slate-500">{pending} pend.</span>}
                </div>
              </div>

              {/* Map */}
              <div className="px-4 pt-4 pb-2 overflow-x-auto bg-slate-50/50">
                <PreventivaMapView
                  mapa={key}
                  tipoConjunto={tipoConjunto}
                  items={mapItems}
                  readOnly
                  mode="qualidade"
                />
              </div>

              {/* Item cards */}
              <div className="divide-y divide-slate-100">
                {mapItems.map(item => {
                  const acaoInfo = getAcaoInfo(item.acao);
                  const isAprovado = !!item.aprovado;
                  const isReprovado = item.reprovado && !item.aprovado;
                  const isPending = !isAprovado && !isReprovado;
                  const canAct = item.executado && !isAprovado && !isReprovado;

                  return (
                    <div
                      key={item.id}
                      data-testid={`quality-item-${item.id}`}
                      className={`px-4 py-3 transition-colors ${
                        isAprovado ? "bg-emerald-50" : isReprovado ? "bg-red-50" : "bg-white"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {/* Status icon */}
                        <div className="shrink-0 mt-0.5">
                          {isAprovado ? <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                            : isReprovado ? <XCircle className="w-5 h-5 text-red-400" />
                            : item.executado ? <Clock className="w-5 h-5 text-amber-400" />
                            : <AlertTriangle className="w-5 h-5 text-slate-300" />}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold ${isAprovado ? "text-emerald-800" : isReprovado ? "text-red-800" : "text-slate-800"}`}>
                            {item.label}
                          </p>

                          {/* What was configured */}
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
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
                          </div>

                          {/* What the technician noted */}
                          {item.observacaoExecucao && (
                            <p className="text-xs text-slate-600 mt-1 italic bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                              <span className="font-semibold not-italic">Obs. técnico: </span>"{item.observacaoExecucao}"
                            </p>
                          )}
                          {item.executadoPorNome && (
                            <p className="text-xs text-slate-400 mt-0.5">Executado por: {item.executadoPorNome}</p>
                          )}

                          {/* Reprove reason */}
                          {isReprovado && item.observacaoQualidade && (
                            <div className="mt-1.5 flex items-start gap-1.5">
                              <XCircle className="w-3.5 h-3.5 text-red-400 mt-0.5 shrink-0" />
                              <p className="text-xs text-red-700 font-medium">Reprovado: {item.observacaoQualidade}</p>
                            </div>
                          )}
                          {isReprovado && !item.executado && (
                            <p className="text-xs text-orange-600 mt-1 font-medium flex items-center gap-1">
                              <RotateCcw className="w-3 h-3" /> Aguardando reexecução pelo técnico
                            </p>
                          )}

                          {/* Not executed warning */}
                          {!item.executado && isPending && (
                            <p className="text-xs text-slate-400 mt-1">Item ainda não executado pelo técnico</p>
                          )}

                          {/* Approve / Reprove buttons */}
                          {canAct && (
                            <div className="flex gap-2 mt-2">
                              <button
                                data-testid={`approve-item-${item.id}`}
                                onClick={() => handleApprove(item)}
                                disabled={updateItemMutation.isPending}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-700 text-xs font-bold transition-colors disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Aprovar
                              </button>
                              <button
                                data-testid={`reprove-item-${item.id}`}
                                onClick={() => openReprovacao(item)}
                                disabled={updateItemMutation.isPending}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 text-xs font-bold transition-colors disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Reprovar
                              </button>
                            </div>
                          )}

                          {/* Already approved indicator */}
                          {isAprovado && item.aprovadoPorNome && (
                            <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Aprovado por {item.aprovadoPorNome}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Additional items */}
        {additionalItems.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <span className="font-bold text-slate-800 text-sm">Itens Adicionais</span>
              <span className="text-xs text-slate-500">{additionalItems.filter(i => i.aprovado).length}/{additionalItems.length} aprovados</span>
            </div>
            <div className="divide-y divide-slate-100">
              {additionalItems.map(item => {
                const acaoInfo = getAcaoInfo(item.acao);
                const isAprovado = !!item.aprovado;
                const isReprovado = item.reprovado && !item.aprovado;
                const canAct = item.executado && !isAprovado && !isReprovado;

                return (
                  <div
                    key={item.id}
                    data-testid={`quality-item-${item.id}`}
                    className={`px-4 py-3 ${isAprovado ? "bg-emerald-50" : isReprovado ? "bg-red-50" : "bg-white"}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="shrink-0 mt-0.5">
                        {isAprovado ? <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                          : isReprovado ? <XCircle className="w-5 h-5 text-red-400" />
                          : item.executado ? <Clock className="w-5 h-5 text-amber-400" />
                          : <AlertTriangle className="w-5 h-5 text-slate-300" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-800">{item.label}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {item.acao && (
                            <span className={`inline-flex items-center gap-1 text-xs font-medium px-1.5 py-0.5 rounded border ${acaoInfo.color} ${acaoInfo.bg} ${acaoInfo.border}`}>
                              {acaoInfo.icon} {item.acao}
                            </span>
                          )}
                          {item.tempo && <span className="text-xs text-slate-400 flex items-center gap-0.5"><Timer className="w-3 h-3" /> {item.tempo}min</span>}
                        </div>
                        {item.observacaoExecucao && (
                          <p className="text-xs text-slate-600 mt-1 italic">"{item.observacaoExecucao}"</p>
                        )}
                        {isReprovado && item.observacaoQualidade && (
                          <p className="text-xs text-red-700 font-medium mt-1">Reprovado: {item.observacaoQualidade}</p>
                        )}
                        {canAct && (
                          <div className="flex gap-2 mt-2">
                            <button onClick={() => handleApprove(item)} data-testid={`approve-item-${item.id}`}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-700 text-xs font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Aprovar
                            </button>
                            <button onClick={() => openReprovacao(item)} data-testid={`reprove-item-${item.id}`}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 text-xs font-bold">
                              <XCircle className="w-3.5 h-3.5" /> Reprovar
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      {totalItems > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-20 bg-white border-t border-slate-200 shadow-lg px-4 py-3">
          <div className="max-w-5xl mx-auto flex items-center gap-3">
            <div className="flex-1 min-w-0">
              {/* Progress bar */}
              <div className="flex items-center gap-2 mb-0.5">
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden flex gap-0.5">
                  <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${(approvedCount / Math.max(totalItems, 1)) * 100}%` }} />
                  <div className="h-full bg-red-400 rounded-full transition-all" style={{ width: `${(reprovadoCount / Math.max(totalItems, 1)) * 100}%` }} />
                </div>
                <span className="text-xs font-bold text-slate-600 shrink-0">{approvedCount}/{totalItems}</span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                {allApproved ? "Todos aprovados — pronto para o laudo" : `${pendingCount} pendente(s) · ${reprovadoCount} reprovado(s)`}
              </p>
            </div>
            <button
              onClick={handleFinalizarQualidade}
              disabled={!allApproved}
              data-testid="button-finalizar-qualidade"
              className={`shrink-0 flex items-center gap-2 px-4 py-3 rounded-xl font-bold text-sm transition-all ${
                allApproved
                  ? "bg-violet-600 text-white hover:bg-violet-700 shadow-md"
                  : "bg-slate-200 text-slate-400 cursor-not-allowed"
              }`}
            >
              <ShieldCheck className="h-4 w-4" /> Laudo Final
            </button>
          </div>
        </div>
      )}

      {/* Bottom sheet: nome da qualidade */}
      {showNomeSheet && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end">
          <div className="w-full bg-white rounded-t-3xl p-6 shadow-2xl max-w-lg mx-auto">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-5" />
            <h3 className="font-black text-slate-900 text-lg mb-1">Identificação da Qualidade</h3>
            <p className="text-sm text-slate-500 mb-4">Informe seu nome para registrar as aprovações</p>
            <input
              className="w-full h-12 px-4 border border-slate-300 rounded-xl text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-violet-400 mb-4"
              placeholder="Seu nome"
              value={nomeInput}
              onChange={e => setNomeInput(e.target.value)}
              data-testid="input-qualidade-nome"
              onKeyDown={e => e.key === "Enter" && saveNome()}
              autoFocus
            />
            <button
              className="w-full h-12 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl disabled:bg-slate-200 disabled:text-slate-400"
              disabled={!nomeInput.trim()}
              onClick={saveNome}
            >
              Confirmar
            </button>
          </div>
        </div>
      )}

      {/* Bottom sheet: reprova */}
      {reprovacaoItem && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end" onClick={() => setReprovacaoItem(null)}>
          <div className="w-full bg-white rounded-t-3xl shadow-2xl p-5 max-w-lg mx-auto" onClick={e => e.stopPropagation()}>
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <h3 className="font-black text-red-700 text-base mb-1 flex items-center gap-2">
              <XCircle className="w-5 h-5" /> Reprovar Item
            </h3>
            <p className="text-sm font-semibold text-slate-800 mb-4">{reprovacaoItem.label}</p>
            <div className="mb-4">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2 block">Motivo da reprovação</label>
              <input
                className="w-full h-12 px-4 border border-slate-300 rounded-xl text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-red-400"
                placeholder="Descreva o problema encontrado..."
                value={motivoReprova}
                onChange={e => setMotivoReprova(e.target.value)}
                data-testid="input-motivo-reprova"
                autoFocus
              />
            </div>
            <div className="flex gap-3 pb-1">
              <button onClick={() => setReprovacaoItem(null)} className="flex-1 h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm flex items-center justify-center gap-2">
                <X className="w-4 h-4" /> Cancelar
              </button>
              <button
                onClick={handleReprove}
                disabled={updateItemMutation.isPending}
                data-testid="button-confirmar-reprovacao"
                className="flex-1 h-12 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 disabled:bg-slate-200 disabled:text-slate-400"
              >
                {updateItemMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><XCircle className="w-4 h-4" /> Reprovar</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
