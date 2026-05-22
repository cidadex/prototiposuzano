import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ChevronLeft, FileCheck2, Loader2, CheckCircle2, XCircle, Lock, Clock, Users, ShieldCheck,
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

const PIN_LAUDO = "1234";

function formatarTempo(totalMs: number): string {
  if (totalMs <= 0) return "—";
  const totalMin = Math.floor(totalMs / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}min` : `${m}min`;
}

function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function PlacaCard({ placa, label }: { placa: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="bg-white border-[3px] border-slate-800 rounded-lg shadow-md overflow-hidden w-[155px]">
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
  );
}

export default function PreventivaLaudo() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const agendamentoId = parseInt(id || "0");

  const [pinInput, setPinInput] = useState("");
  const [pinOk, setPinOk] = useState(false);
  const [pinErro, setPinErro] = useState(false);
  const [concluded, setConcluded] = useState(false);
  const [activeMapCat, setActiveMapCat] = useState<MapKey | null>(null);

  const { data: agendamento, isLoading: loadingAg } = useQuery<AgendamentoPreventiva>({
    queryKey: ["/api/agendamentos-preventiva", agendamentoId],
    queryFn: async () => {
      const res = await fetch(`/api/agendamentos-preventiva/${agendamentoId}`);
      if (!res.ok) throw new Error("Agendamento não encontrado");
      return res.json() as Promise<AgendamentoPreventiva>;
    },
  });

  const { data: itens = [], isLoading: loadingItens } = useQuery<PreventivaItem[]>({
    queryKey: ["/api/agendamentos-preventiva", agendamentoId, "itens"],
    queryFn: async () => {
      const res = await fetch(`/api/agendamentos-preventiva/${agendamentoId}/itens`);
      if (!res.ok) return [];
      return res.json() as Promise<PreventivaItem[]>;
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

  const updateStatusMutation = useMutation({
    mutationFn: (status: string) =>
      apiRequest("PATCH", `/api/agendamentos-preventiva/${agendamentoId}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva"] });
      queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva", agendamentoId] });
    },
  });

  function handlePin() {
    if (pinInput === PIN_LAUDO) {
      setPinOk(true);
      setPinErro(false);
    } else {
      setPinErro(true);
      setPinInput("");
    }
  }

  async function handleConcluir() {
    await updateStatusMutation.mutateAsync("Concluída");
    setConcluded(true);
    toast({ title: "Preventiva concluída com sucesso!" });
  }

  if (loadingAg || loadingItens) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!agendamento) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-slate-500">Agendamento não encontrado</p>
      </div>
    );
  }

  const totalItems = itens.length;
  const approvedCount = itens.filter(i => i.aprovado).length;

  // Elapsed time
  const tempoExecucaoMs = agendamento.inicioExecucao && agendamento.fimExecucao
    ? agendamento.fimExecucao - agendamento.inicioExecucao
    : agendamento.inicioExecucao
      ? Date.now() - agendamento.inicioExecucao
      : 0;

  // Technicians
  const tecnicosExecucao = Array.from(new Set(
    itens.filter(i => i.executadoPorNome).map(i => i.executadoPorNome!)
  ));

  // Items by map
  const mapKeys = new Set<string>(MAP_ORDER);
  const itemsByMap = MAP_ORDER.reduce<Record<MapKey, PreventivaItem[]>>((acc, key) => {
    acc[key] = itens.filter(i => i.mapa === key);
    return acc;
  }, {} as Record<MapKey, PreventivaItem[]>);
  const additionalItems = itens.filter(i => !mapKeys.has(i.mapa));
  const availableCats = MAP_ORDER.filter(k => (itemsByMap[k] || []).length > 0);

  // Plates
  const placas = [
    { placa: agendamento.placa, label: "SR1" },
    ...(agendamento.placa2 ? [{ placa: agendamento.placa2, label: "SR2" }] : []),
    ...(agendamento.placa3 ? [{ placa: agendamento.placa3, label: "SR3" }] : []),
  ];

  if (concluded) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="h-8 w-8 text-emerald-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Preventiva Concluída!</h2>
          <p className="text-slate-500 text-sm mb-6">
            A manutenção preventiva foi registrada com sucesso.
          </p>
          <div className="grid grid-cols-2 gap-3 text-sm mb-6">
            <div className="bg-slate-50 rounded-lg p-3">
              <p className="text-slate-500 text-xs">Placa Principal</p>
              <p className="font-bold text-slate-800 font-mono">{agendamento.placa}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <p className="text-slate-500 text-xs">Intervalo</p>
              <p className="font-bold text-slate-800">{agendamento.intervalo}k</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <p className="text-slate-500 text-xs">Itens aprovados</p>
              <p className="font-bold text-emerald-600">{approvedCount}/{totalItems}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <p className="text-slate-500 text-xs">Empresa</p>
              <p className="font-bold text-slate-800 truncate">{agendamento.empresa}</p>
            </div>
          </div>
          <Button className="w-full" onClick={() => setLocation("/preventiva")}>
            Voltar ao Menu
          </Button>
        </div>
      </div>
    );
  }

  if (!pinOk) {
    return (
      <div className="min-h-screen bg-[#0f1419] flex items-center justify-center p-6">
        <div className="bg-[#1a2332] border border-slate-700 rounded-2xl p-8 max-w-sm w-full">
          <button
            type="button"
            onClick={() => setLocation("/preventiva")}
            className="flex items-center gap-1 text-slate-400 hover:text-white text-sm mb-6 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Voltar ao Menu
          </button>
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Lock className="h-8 w-8 text-emerald-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-1">Laudo Técnico</h2>
            <p className="text-slate-400 text-sm">
              {agendamento.placa} · {agendamento.intervalo}k
              {agendamento.nomeConjunto ? ` · ${agendamento.nomeConjunto}` : ""}
            </p>
            <p className="text-slate-500 text-xs mt-2">Digite o PIN de acesso para emitir o laudo</p>
          </div>
          <div className="space-y-4">
            <Input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={e => { setPinInput(e.target.value.replace(/\D/g, "")); setPinErro(false); }}
              onKeyDown={e => e.key === "Enter" && handlePin()}
              placeholder="• • • •"
              className={`text-center text-2xl tracking-widest bg-[#0f1419] border-slate-600 text-white h-14 ${pinErro ? "border-red-500" : ""}`}
              data-testid="input-laudo-pin"
            />
            {pinErro && <p className="text-red-400 text-sm text-center">PIN incorreto. Tente novamente.</p>}
            <Button
              className="w-full bg-emerald-600 hover:bg-emerald-700 h-12 text-base"
              onClick={handlePin}
              disabled={pinInput.length !== 4}
              data-testid="button-confirmar-pin"
            >
              Acessar Laudo
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Top bar */}
      <div className="sticky top-0 z-10 bg-white border-b border-slate-200 shadow-sm print:hidden">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setLocation("/preventiva")}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-slate-900 text-sm sm:text-base">
              Laudo Técnico — {agendamento.placa} ({agendamento.intervalo}k)
            </h1>
            <p className="text-xs text-slate-500">
              {agendamento.nomeConjunto ? `${agendamento.nomeConjunto} · ` : ""}
              {agendamento.empresa}
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4 md:p-6">
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">

          {/* HEADER - Logo + Preventiva */}
          <div className="flex items-center justify-between px-6 py-4 border-b-2 border-slate-100">
            <img src="/images/logo-atruck.png" alt="ATRUCK" className="h-10 object-contain" />
            <div className="text-right">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Laudo Preventiva</span>
              <span className="text-2xl font-black text-primary">{agendamento.intervalo}k</span>
            </div>
          </div>

          {/* PLACAS DO CONJUNTO */}
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-3 border-l-2 border-primary pl-2">
              Placas do Conjunto{agendamento.nomeConjunto ? ` — ${agendamento.nomeConjunto}` : ""}
            </span>
            <div className="flex flex-wrap gap-4 justify-start">
              {placas.map(({ placa, label }) => (
                <PlacaCard key={placa} placa={placa} label={label} />
              ))}
            </div>
          </div>

          {/* INFO EMPRESA */}
          <div className="px-6 py-4 border-b border-slate-100">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                <span className="text-[9px] text-slate-400 font-bold uppercase block">Empresa:</span>
                <span className="font-bold text-emerald-600">{agendamento.empresa || "—"}</span>
              </div>
              <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                <span className="text-[9px] text-slate-400 font-bold uppercase block">Transportadora:</span>
                <span className="font-bold text-emerald-600">{agendamento.transportadora || "—"}</span>
              </div>
              <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                <span className="text-[9px] text-slate-400 font-bold uppercase block">Tipo:</span>
                <span className="font-bold text-emerald-600">{agendamento.tipoConjunto === "tritrem" ? "Tritrem" : "Bitrem"}</span>
              </div>
              <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                <span className="text-[9px] text-slate-400 font-bold uppercase block">Agendado para:</span>
                <span className="font-bold text-emerald-600">{agendamento.dataAgendada} às {agendamento.horaAgendada}</span>
              </div>
            </div>
          </div>

          {/* TEMPO TOTAL */}
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3 border-l-2 border-primary pl-2">
              Tempo de Execução
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-800 text-white rounded-xl p-3 text-center">
                <Clock className="h-4 w-4 mx-auto mb-1 text-slate-300" />
                <span className="text-[9px] text-slate-300 font-bold uppercase block mb-1">Início</span>
                <span className="text-xs font-black block">
                  {agendamento.inicioExecucao ? formatDateTime(agendamento.inicioExecucao) : "—"}
                </span>
              </div>
              <div className="bg-slate-700 text-white rounded-xl p-3 text-center">
                <Clock className="h-4 w-4 mx-auto mb-1 text-slate-300" />
                <span className="text-[9px] text-slate-300 font-bold uppercase block mb-1">Fim</span>
                <span className="text-xs font-black block">
                  {agendamento.fimExecucao ? formatDateTime(agendamento.fimExecucao) : "—"}
                </span>
              </div>
              <div className="bg-emerald-600 text-white rounded-xl p-3 text-center">
                <Clock className="h-4 w-4 mx-auto mb-1 text-emerald-100" />
                <span className="text-[9px] text-emerald-100 font-bold uppercase block mb-1">Tempo Total</span>
                <span className="text-xl font-black block">{formatarTempo(tempoExecucaoMs)}</span>
              </div>
            </div>
          </div>

          {/* TÉCNICOS */}
          <div className="px-6 py-4 border-b border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Técnicos de execução */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Users className="h-4 w-4 text-blue-600" />
                  <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Técnicos de Execução</span>
                </div>
                {tecnicosExecucao.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {tecnicosExecucao.map((nome, i) => (
                      <span key={i} className="bg-blue-100 text-blue-700 text-xs font-semibold px-2.5 py-1 rounded-full border border-blue-200">
                        {nome}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-blue-400">Não registrado</p>
                )}
              </div>

              {/* Técnico de qualidade */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Responsável Qualidade</span>
                </div>
                {agendamento.qualidadePorNome ? (
                  <span className="bg-emerald-100 text-emerald-700 text-xs font-semibold px-2.5 py-1 rounded-full border border-emerald-200">
                    {agendamento.qualidadePorNome}
                  </span>
                ) : (
                  <p className="text-xs text-emerald-400">Não registrado</p>
                )}
              </div>
            </div>
          </div>

          {/* PROGRESS BAR */}
          <div className="px-6 py-4 border-b border-slate-100">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-slate-600 font-medium flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-primary" />
                Itens Verificados
              </span>
              <span className="font-black text-emerald-600 text-lg">{approvedCount}<span className="text-slate-400 text-sm font-normal">/{totalItems}</span></span>
            </div>
            <div className="bg-slate-100 rounded-full h-3 overflow-hidden">
              <div
                className="bg-emerald-500 h-3 rounded-full transition-all"
                style={{ width: totalItems > 0 ? `${(approvedCount / totalItems) * 100}%` : "0%" }}
              />
            </div>
          </div>

          {/* Category tabs */}
          {availableCats.length > 0 && (
            <div className="px-6 py-3 border-b border-slate-100 flex flex-wrap gap-2" data-testid="prev-laudo-cat-tabs">
              {availableCats.map(key => {
                const mapItems = itemsByMap[key] || [];
                const approved = mapItems.filter(i => i.aprovado).length;
                const allDone = approved === mapItems.length;
                const isActive = activeMapCat === key;
                const Icon = MAP_ICONS[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveMapCat(key)}
                    data-testid={`btn-laudo-cat-${key}`}
                    className={`px-3 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border ${
                      isActive
                        ? "bg-slate-800 text-white border-slate-900 ring-2 ring-offset-1 ring-slate-400"
                        : allDone
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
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

          {/* ITENS POR MAPA */}
          {MAP_ORDER.map(key => {
            const mapItems = itemsByMap[key] || [];
            if (mapItems.length === 0) return null;
            if (key !== activeMapCat) return null;
            return (
              <div key={key} className="border-b border-slate-100">
                <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                  <span className="font-bold text-slate-700 text-sm">{MAP_LABELS[key]}</span>
                  <span className="text-xs text-slate-400">
                    {mapItems.filter(i => i.aprovado).length}/{mapItems.length} aprovados
                  </span>
                </div>
                <div className="divide-y divide-slate-50">
                  {mapItems.map(item => (
                    <div
                      key={item.id}
                      data-testid={`laudo-item-${item.id}`}
                      className={`flex items-start gap-3 px-6 py-3 ${item.aprovado ? "bg-emerald-50/40" : "bg-white"}`}
                    >
                      <div className="mt-0.5 flex-shrink-0">
                        {item.aprovado
                          ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          : <XCircle className="w-4 h-4 text-slate-300" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-800">{item.label}</p>
                        {item.acao && (
                          <p className="text-xs text-slate-500 mt-0.5">Ação: {item.acao}</p>
                        )}
                        <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1">
                          {item.executadoPorNome && (
                            <span className="text-[11px] text-blue-600 font-medium flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              Exec: {item.executadoPorNome}
                            </span>
                          )}
                          {item.aprovadoPorNome && item.aprovado && (
                            <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                              <ShieldCheck className="h-3 w-3" />
                              Qual: {item.aprovadoPorNome}
                            </span>
                          )}
                          {item.observacaoQualidade && !item.aprovado && (
                            <span className="text-[11px] text-red-500 font-medium">
                              Reprovado: {item.observacaoQualidade}
                            </span>
                          )}
                          {item.observacaoExecucao && (
                            <span className="text-[11px] text-slate-400 italic">
                              Obs: {item.observacaoExecucao}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {additionalItems.length > 0 && (
            <div className="border-b border-slate-100">
              <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <span className="font-bold text-slate-700 text-sm">Itens Adicionais</span>
                <span className="text-xs text-slate-400">
                  {additionalItems.filter(i => i.aprovado).length}/{additionalItems.length} aprovados
                </span>
              </div>
              <div className="divide-y divide-slate-50">
                {additionalItems.map(item => (
                  <div
                    key={item.id}
                    data-testid={`laudo-item-${item.id}`}
                    className={`flex items-start gap-3 px-6 py-3 ${item.aprovado ? "bg-emerald-50/40" : "bg-white"}`}
                  >
                    <div className="mt-0.5 flex-shrink-0">
                      {item.aprovado
                        ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        : <XCircle className="w-4 h-4 text-slate-300" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-800">{item.label}</p>
                      {item.acao && <p className="text-xs text-slate-500 mt-0.5">Ação: {item.acao}</p>}
                      <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1">
                        {item.executadoPorNome && (
                          <span className="text-[11px] text-blue-600 font-medium flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            Exec: {item.executadoPorNome}
                          </span>
                        )}
                        {item.aprovadoPorNome && item.aprovado && (
                          <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                            <ShieldCheck className="h-3 w-3" />
                            Qual: {item.aprovadoPorNome}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CONCLUIR */}
          <div className="px-6 py-5 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-slate-800">Concluir Preventiva</p>
              <p className="text-sm text-slate-500">
                Confirme para registrar a conclusão e atualizar o histórico do veículo
              </p>
            </div>
            <Button
              onClick={handleConcluir}
              disabled={updateStatusMutation.isPending}
              data-testid="button-concluir-laudo"
              className="bg-emerald-600 hover:bg-emerald-700 shrink-0"
            >
              {updateStatusMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <CheckCircle2 className="h-4 w-4 mr-2" />
              )}
              Concluir Preventiva
            </Button>
          </div>

        </div>
      </div>
    </div>
  );
}
