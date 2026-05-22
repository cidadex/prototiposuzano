import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Search, FileText, ArrowLeft, Clock, Building2, Truck, User,
  RefreshCw, CheckCircle2, Wrench, Zap, CalendarCheck, Plus, ShieldCheck
} from "lucide-react";
import type { OS } from "@/lib/osApi";
import type { AgendamentoPreventiva } from "@shared/schema";

// ─── Helpers ───────────────────────────────────────────────────────────────

const CATEGORIA_LABELS: Record<string, string> = {
  estrutural: "Estrutural",
  eletrica: "Elétrica",
  borracharia: "Borracharia",
  catracas: "Catracas",
  quinta_roda: "5ª Roda",
  mecanica: "Mecânica",
  pneumatica: "Pneumática",
};

function formatDuration(ms: number): string {
  if (ms <= 0) return "0min";
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}min` : `${m}min`;
}

function formatTime(ts: number | null | undefined): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function formatDateTimeStr(dateStr: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return (
    d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) +
    " " +
    d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
  );
}

function formatTimeStr(dateStr: string | null): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function formatDataAgendada(dateStr: string): string {
  if (!dateStr) return "—";
  if (dateStr.includes("-")) {
    const [, mo, d] = dateStr.split("-");
    return `${d}/${mo}`;
  }
  return dateStr;
}

// ─── Shared: Placa display ─────────────────────────────────────────────────

function PlacasRaw({
  placas,
  tipoConjunto,
  osNumero,
}: {
  placas: (string | null | undefined)[];
  tipoConjunto: string | null | undefined;
  osNumero?: string | number;
}) {
  const ps = placas.filter(Boolean) as string[];
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {ps.map((p, i) => (
        <div key={`${p}-${i}`} className="flex items-center gap-1">
          <span
            data-testid={`placa-badge-${osNumero ?? "x"}-${i}`}
            className="font-mono text-xs font-black tracking-widest bg-slate-800 text-white px-2 py-0.5 rounded border border-slate-600"
          >
            {p}
          </span>
          {i < ps.length - 1 && <span className="text-slate-400 text-xs">—</span>}
        </div>
      ))}
      <span className="text-[10px] text-slate-400 font-semibold uppercase ml-1">
        {tipoConjunto === "tritrem" ? "Tritrem" : "Bitrem"}
      </span>
    </div>
  );
}

// ─── Corretiva: Progress bar ───────────────────────────────────────────────

function TempoBar({ os }: { os: OS }) {
  const totalEstimado = os.itens.reduce((acc, i) => acc + (i.tempoEstimado || 0), 0);
  const totalExecutado = os.itens
    .filter(i => i.executado || i.acao === "ok")
    .reduce((acc, i) => acc + (i.tempoEstimado || 0), 0);
  const pct = totalEstimado > 0 ? Math.min(100, Math.round((totalExecutado / totalEstimado) * 100)) : 0;

  const byCategoria: Record<string, { total: number; done: number }> = {};
  for (const item of os.itens) {
    const cat = item.categoria || "outros";
    if (!byCategoria[cat]) byCategoria[cat] = { total: 0, done: 0 };
    byCategoria[cat].total += item.tempoEstimado || 0;
    if (item.executado || item.acao === "ok") byCategoria[cat].done += item.tempoEstimado || 0;
  }
  const categorias = Object.entries(byCategoria)
    .filter(([, v]) => v.total > 0)
    .sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="font-bold text-slate-600">Progresso da manutenção</span>
        <span className="font-black text-orange-600">{pct}%</span>
      </div>
      <div className="h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
        <div
          className="h-full bg-gradient-to-r from-orange-400 to-orange-500 transition-all duration-500 rounded-full"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-[10px] text-slate-500">
        <span>{totalExecutado}min executado</span>
        <span>{totalEstimado}min estimado total</span>
      </div>
      {categorias.length > 0 && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2">
          {categorias.map(([cat, val]) => (
            <div key={cat} className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 truncate">{CATEGORIA_LABELS[cat] || cat}</span>
              <span className={`font-bold ml-2 shrink-0 ${val.done >= val.total ? "text-emerald-600" : "text-slate-700"}`}>
                {val.done}/{val.total}min
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Corretiva: Cards ──────────────────────────────────────────────────────

function OSAtivaCard({ os }: { os: OS }) {
  const entradaStr = os.dataCriacao ? formatDateTimeStr(os.dataCriacao) : "—";
  const executados = os.itens.filter(i => i.executado || i.acao === "ok");

  return (
    <div data-testid={`card-os-ativa-${os.numero}`}
      className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="h-2.5 w-2.5 rounded-full bg-orange-500 animate-pulse" />
            <span className="font-black text-lg text-slate-800">OS #{os.numero}</span>
          </div>
          <Badge className="bg-orange-100 text-orange-700 border-orange-200 text-[10px] font-bold uppercase">
            Em Manutenção
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Entrada: {entradaStr}</span>
          <Button
            data-testid={`btn-laudo-ativa-${os.numero}`}
            size="sm"
            className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-3 h-8"
            onClick={() => { window.location.href = `/corretiva/laudo_detalhe?os=${os.numero}`; }}
          >
            <FileText className="h-3.5 w-3.5 mr-1" />
            Emitir Laudo
          </Button>
        </div>
      </div>
      <div className="p-4 space-y-4">
        <PlacasRaw placas={[os.placa, os.placa2, os.placa3]} tipoConjunto={os.tipoConjunto} osNumero={os.numero} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="font-semibold truncate">{os.empresa}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-600">
            <Truck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{os.transportadora || "—"}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-600">
            <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{os.responsavel}</span>
          </div>
        </div>
        {os.inicioManutencao && (
          <div className="text-[11px] text-slate-400 flex items-center gap-1">
            <Wrench className="h-3 w-3" />
            Manutenção iniciou às {formatTimeStr(os.inicioManutencao)}
            {executados.length > 0 && (
              <span className="ml-2 text-emerald-600 font-semibold">
                · {executados.length}/{os.itens.length} itens concluídos
              </span>
            )}
          </div>
        )}
        <TempoBar os={os} />
      </div>
    </div>
  );
}

function OSFinalizadaCard({ os }: { os: OS }) {
  const entrada = os.dataCriacao ? new Date(os.dataCriacao).getTime() : null;
  const saida = os.dataFinalizacao ? new Date(os.dataFinalizacao).getTime() : null;
  const duracao = entrada && saida ? saida - entrada : null;

  return (
    <div data-testid={`card-os-finalizada-${os.numero}`}
      className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <span className="font-black text-lg text-slate-700">OS #{os.numero}</span>
          <Badge className="bg-slate-100 text-slate-600 border-slate-300 text-[10px] font-bold uppercase">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Finalizada
          </Badge>
        </div>
        <Button
          data-testid={`btn-laudo-finalizada-${os.numero}`}
          size="sm"
          variant="outline"
          className="text-xs font-bold px-3 h-8"
          onClick={() => { window.location.href = `/corretiva/laudo_detalhe?os=${os.numero}`; }}
        >
          <FileText className="h-3.5 w-3.5 mr-1" />
          Emitir Laudo
        </Button>
      </div>
      <div className="p-4 space-y-3 opacity-60">
        <PlacasRaw placas={[os.placa, os.placa2, os.placa3]} tipoConjunto={os.tipoConjunto} osNumero={os.numero} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="font-semibold truncate">{os.empresa}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-600">
            <Truck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{os.transportadora || "—"}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-600">
            <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{os.responsavel}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-slate-500 border-t border-slate-100 pt-2">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            <span>Entrada: <strong>{formatDateTimeStr(os.dataCriacao)}</strong></span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            <span>Saída: <strong>{formatDateTimeStr(os.dataFinalizacao)}</strong></span>
          </div>
          {duracao !== null && (
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              <span>Duração: <strong className="text-slate-700">{formatDuration(duracao)}</strong></span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Preventiva: Cards ─────────────────────────────────────────────────────

function ElapsedTimer({ inicioExecucao }: { inicioExecucao: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const ms = now - inicioExecucao;
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const s = Math.floor((ms % 60000) / 1000);
  return (
    <span className="font-mono font-black text-orange-600 tabular-nums text-sm">
      {h > 0 ? `${h}:` : ""}{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
    </span>
  );
}

function PreventivaEmLinhaCard({ ag }: { ag: AgendamentoPreventiva }) {
  const isQualidade = ag.status === "Em Qualidade";

  return (
    <div data-testid={`card-prev-linha-${ag.id}`}
      className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="h-2.5 w-2.5 rounded-full bg-green-500 animate-pulse" />
          <span className="font-black text-base text-slate-800">{ag.nomeConjunto || ag.placa}</span>
          <Badge className={`text-[10px] font-bold uppercase ${isQualidade ? "bg-purple-100 text-purple-700 border-purple-200" : "bg-green-100 text-green-700 border-green-200"}`}>
            {isQualidade ? (
              <><ShieldCheck className="h-3 w-3 mr-1" />Em Qualidade</>
            ) : (
              <><Wrench className="h-3 w-3 mr-1" />Em Execução</>
            )}
          </Badge>
          <Badge className="bg-amber-100 text-amber-700 border-amber-200 text-[10px] font-black uppercase">
            {ag.intervalo}
          </Badge>
        </div>
        <div className="flex items-center gap-3">
          {ag.inicioExecucao && (
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              <span>Decorrido:</span>
              <ElapsedTimer inicioExecucao={ag.inicioExecucao} />
            </div>
          )}
        </div>
      </div>
      <div className="p-4 space-y-3">
        <PlacasRaw
          placas={[ag.placa, ag.placa2, ag.placa3]}
          tipoConjunto={ag.tipoConjunto}
          osNumero={`prev-${ag.id}`}
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="font-semibold truncate">{ag.empresa}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-600">
            <Truck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{ag.transportadora || "—"}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-600">
            <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>Iniciou às {formatTime(ag.inicioExecucao)}</span>
          </div>
        </div>

        {/* Orange progress bar: elapsed time, no upper bound */}
        {ag.inicioExecucao && (
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-600">Tempo decorrido</span>
              <span className="text-orange-600 font-black">
                <ElapsedTimer inicioExecucao={ag.inicioExecucao} />
              </span>
            </div>
            <div className="h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div className="h-full bg-gradient-to-r from-orange-400 to-orange-500 rounded-full animate-[grow_60s_linear_infinite]"
                style={{ width: "100%" }} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PreventivaAgendadaCard({ ag }: { ag: AgendamentoPreventiva }) {
  return (
    <div data-testid={`card-prev-agendada-${ag.id}`}
      className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="h-2.5 w-2.5 rounded-full bg-blue-400" />
          <span className="font-black text-base text-slate-800">{ag.nomeConjunto || ag.placa}</span>
          <Badge className="bg-blue-100 text-blue-700 border-blue-200 text-[10px] font-bold uppercase">
            <CalendarCheck className="h-3 w-3 mr-1" />
            Agendada
          </Badge>
          <Badge className="bg-amber-100 text-amber-700 border-amber-200 text-[10px] font-black uppercase">
            {ag.intervalo}
          </Badge>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-bold text-blue-600">
          <CalendarCheck className="h-3.5 w-3.5" />
          {formatDataAgendada(ag.dataAgendada)} às {ag.horaAgendada}
        </div>
      </div>
      <div className="p-4 space-y-3">
        <PlacasRaw
          placas={[ag.placa, ag.placa2, ag.placa3]}
          tipoConjunto={ag.tipoConjunto}
          osNumero={`prev-${ag.id}`}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="font-semibold truncate">{ag.empresa}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-600">
            <Truck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{ag.transportadora || "—"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PreventivaFinalizadaCard({ ag }: { ag: AgendamentoPreventiva }) {
  const inicio = ag.inicioExecucao;
  const fim = ag.fimExecucao;
  const duracao = inicio && fim ? fim - inicio : null;

  return (
    <div data-testid={`card-prev-finalizada-${ag.id}`}
      className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <span className="font-black text-base text-slate-700">{ag.nomeConjunto || ag.placa}</span>
          <Badge className="bg-slate-100 text-slate-600 border-slate-300 text-[10px] font-bold uppercase">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Finalizada
          </Badge>
          <Badge className="bg-amber-100 text-amber-700 border-amber-200 text-[10px] font-black uppercase">
            {ag.intervalo}
          </Badge>
        </div>
        {ag.qualidadePorNome && (
          <span className="text-xs text-slate-400">Qualidade: {ag.qualidadePorNome}</span>
        )}
      </div>
      <div className="p-4 space-y-3 opacity-60">
        <PlacasRaw
          placas={[ag.placa, ag.placa2, ag.placa3]}
          tipoConjunto={ag.tipoConjunto}
          osNumero={`prev-${ag.id}`}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="font-semibold truncate">{ag.empresa}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-600">
            <Truck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{ag.transportadora || "—"}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-slate-500 border-t border-slate-100 pt-2">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            <span>Início: <strong>{formatTime(ag.inicioExecucao)}</strong></span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            <span>Fim: <strong>{formatTime(ag.fimExecucao)}</strong></span>
          </div>
          {duracao !== null && (
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              <span>Duração: <strong className="text-slate-700">{formatDuration(duracao)}</strong></span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Company selection card ────────────────────────────────────────────────

function EmpresaCard({
  empresa, ativas, finalizadas, onClick,
}: { empresa: string; ativas: number; finalizadas: number; onClick: () => void }) {
  return (
    <button
      data-testid={`card-empresa-${empresa}`}
      onClick={onClick}
      className="w-full text-left bg-white rounded-xl border border-slate-200 shadow-sm p-5 hover:border-emerald-400 hover:shadow-md transition-all group"
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-emerald-100 flex items-center justify-center group-hover:bg-emerald-200 transition-colors">
            <Building2 className="h-5 w-5 text-emerald-700" />
          </div>
          <div>
            <p className="font-black text-slate-800 text-base">{empresa}</p>
            <p className="text-xs text-slate-400 mt-0.5">{ativas + finalizadas} OS no período</p>
          </div>
        </div>
        <div className="flex gap-2">
          {ativas > 0 && (
            <span className="flex items-center gap-1 bg-orange-100 text-orange-700 text-xs font-bold px-2.5 py-1 rounded-full">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-500 animate-pulse inline-block" />
              {ativas} ativa{ativas !== 1 ? "s" : ""}
            </span>
          )}
          {finalizadas > 0 && (
            <span className="flex items-center gap-1 bg-slate-100 text-slate-600 text-xs font-semibold px-2.5 py-1 rounded-full">
              {finalizadas} finalizada{finalizadas !== 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────

type TabType = "corretiva" | "preventiva";

export default function EmpresaAcompanhamento() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const empresaParam = params.get("empresa") || "";

  const [activeTab, setActiveTab] = useState<TabType>("corretiva");
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("todas");
  const [dateFilter, setDateFilter] = useState("");

  // Reset filters when switching tabs
  function switchTab(tab: TabType) {
    setActiveTab(tab);
    setStatusFilter("todas");
    setSearchText("");
    setDateFilter("");
  }

  // ── Data: Corretiva ──
  const { data: osList = [], isLoading: osLoading, dataUpdatedAt: osUpdated } = useQuery<OS[]>({
    queryKey: ["/api/os"],
    refetchInterval: 30000,
  });

  // ── Data: Preventiva ──
  const { data: agendamentos = [], isLoading: agLoading, dataUpdatedAt: agUpdated } = useQuery<AgendamentoPreventiva[]>({
    queryKey: ["/api/agendamentos-preventiva"],
    refetchInterval: 30000,
  });

  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  useEffect(() => {
    const ts = activeTab === "corretiva" ? osUpdated : agUpdated;
    if (ts) setLastRefresh(new Date(ts));
  }, [osUpdated, agUpdated, activeTab]);

  // ── Company list (from corretiva, combined with preventiva) ──
  const empresasMap = new Map<string, { ativas: number; finalizadas: number }>();
  for (const os of osList) {
    if (!os.empresa) continue;
    const e = empresasMap.get(os.empresa) || { ativas: 0, finalizadas: 0 };
    if (os.status === "finalizado") e.finalizadas++;
    else e.ativas++;
    empresasMap.set(os.empresa, e);
  }
  // Also include companies that only have preventivas
  for (const ag of agendamentos) {
    if (!ag.empresa) continue;
    if (!empresasMap.has(ag.empresa)) empresasMap.set(ag.empresa, { ativas: 0, finalizadas: 0 });
  }
  const empresasList = Array.from(empresasMap.entries()).sort(([a], [b]) => a.localeCompare(b));

  // ── Corretiva filtering ──
  const osEmpresa = osList.filter(os => os.empresa === empresaParam);
  const filteredOS = osEmpresa.filter(os => {
    if (statusFilter === "ativas" && os.status === "finalizado") return false;
    if (statusFilter === "finalizadas" && os.status !== "finalizado") return false;
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      const placas = [os.placa, os.placa2, os.placa3, os.conjunto].filter(Boolean).join(" ").toLowerCase();
      if (!placas.includes(q) && !String(os.numero).includes(q)) return false;
    }
    if (dateFilter) {
      const osDate = os.dataCriacao ? os.dataCriacao.substring(0, 10) : "";
      if (osDate !== dateFilter) return false;
    }
    return true;
  });
  const osAtivas = filteredOS.filter(os => os.status !== "finalizado").sort((a, b) => b.numero - a.numero);
  const osFinalizadas = filteredOS.filter(os => os.status === "finalizado").sort((a, b) => b.numero - a.numero);

  // ── Preventiva filtering ──
  const agEmpresa = agendamentos.filter(ag => ag.empresa === empresaParam);
  const filteredAg = agEmpresa.filter(ag => {
    if (statusFilter === "em_linha" && ag.status !== "Em Execução" && ag.status !== "Em Qualidade") return false;
    if (statusFilter === "agendadas" && ag.status !== "Agendada") return false;
    if (statusFilter === "finalizadas" && ag.status !== "Finalizada") return false;
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      const placas = [ag.placa, ag.placa2, ag.placa3, ag.nomeConjunto].filter(Boolean).join(" ").toLowerCase();
      if (!placas.includes(q)) return false;
    }
    if (dateFilter) {
      if (!ag.dataAgendada.includes(dateFilter) && ag.dataAgendada !== dateFilter) return false;
    }
    return true;
  });
  const agEmLinha = filteredAg.filter(ag => ag.status === "Em Execução" || ag.status === "Em Qualidade");
  const agAgendadas = filteredAg.filter(ag => ag.status === "Agendada").sort((a, b) => a.dataAgendada.localeCompare(b.dataAgendada) || a.horaAgendada.localeCompare(b.horaAgendada));
  const agFinalizadas = filteredAg.filter(ag => ag.status === "Finalizada").sort((a, b) => (b.fimExecucao || 0) - (a.fimExecucao || 0));

  // ── Status filter options per tab ──
  const corretivStatusOptions = [
    { value: "todas", label: "Todas" },
    { value: "ativas", label: "Ativas" },
    { value: "finalizadas", label: "Finalizadas" },
  ];
  const prevStatusOptions = [
    { value: "todas", label: "Todas" },
    { value: "em_linha", label: "Em Linha" },
    { value: "agendadas", label: "Agendadas" },
    { value: "finalizadas", label: "Finalizadas" },
  ];
  const statusOptions = activeTab === "corretiva" ? corretivStatusOptions : prevStatusOptions;

  function selectEmpresa(nome: string) {
    setLocation(`/empresa-panel?empresa=${encodeURIComponent(nome)}`);
  }
  function clearEmpresa() {
    setLocation("/empresa-panel");
  }

  const isLoading = osLoading || agLoading;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Header */}
      <header className="bg-emerald-900 text-white px-4 py-3 shadow-lg sticky top-0 z-20">
        <div className="max-w-5xl mx-auto flex items-center gap-4 flex-wrap">
          {/* Logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="h-9 w-9 rounded-lg bg-amber-400 flex items-center justify-center font-black text-black text-xl">A</div>
            <div>
              <p className="font-black text-white text-lg leading-none tracking-widest">ATRUCK</p>
              <p className="text-emerald-300 text-[10px] leading-none uppercase tracking-wider">Acompanhamento</p>
            </div>
          </div>

          {empresaParam && (
            <button
              data-testid="btn-voltar-empresa"
              onClick={clearEmpresa}
              className="flex items-center gap-1.5 text-emerald-200 hover:text-white text-sm font-semibold transition-colors ml-1"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </button>
          )}

          <div className="flex-1" />

          {/* Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-emerald-300 pointer-events-none" />
              <Input
                data-testid="input-search-os"
                placeholder="Placa ou conjunto..."
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
                className="pl-8 pr-3 h-8 text-xs bg-emerald-800 border-emerald-700 text-white placeholder:text-emerald-400 focus:border-emerald-400 w-44"
              />
            </div>

            <div className="flex rounded-lg overflow-hidden border border-emerald-700">
              {statusOptions.map(opt => (
                <button
                  key={opt.value}
                  data-testid={`filter-status-${opt.value}`}
                  onClick={() => setStatusFilter(opt.value)}
                  className={`px-3 h-8 text-xs font-semibold transition-colors ${statusFilter === opt.value ? "bg-emerald-500 text-white" : "bg-emerald-800 text-emerald-300 hover:bg-emerald-700"}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <Input
              data-testid="input-date-filter"
              type="date"
              value={dateFilter}
              onChange={e => setDateFilter(e.target.value)}
              className="h-8 text-xs bg-emerald-800 border-emerald-700 text-white focus:border-emerald-400 w-36"
            />

            <div className="flex items-center gap-1 text-emerald-300 text-[10px]">
              <RefreshCw className="h-3 w-3" />
              <span>{lastRefresh.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Body */}
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-32 text-slate-400">
            <RefreshCw className="h-8 w-8 animate-spin mr-3" />
            <span className="text-lg font-semibold">Carregando...</span>
          </div>
        ) : !empresaParam ? (
          /* Company selection */
          <div>
            <h2 className="text-lg font-black text-slate-700 mb-4">Selecione sua empresa</h2>
            {empresasList.length === 0 ? (
              <div className="text-center py-20 text-slate-400">
                <Building2 className="h-16 w-16 mx-auto mb-4 opacity-30" />
                <p className="font-semibold">Nenhuma OS encontrada</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {empresasList.map(([nome, counts]) => (
                  <EmpresaCard
                    key={nome}
                    empresa={nome}
                    ativas={counts.ativas}
                    finalizadas={counts.finalizadas}
                    onClick={() => selectEmpresa(nome)}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          /* OS view for selected empresa */
          <div className="space-y-5">
            {/* Company title */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-slate-800">{empresaParam}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeTab === "corretiva"
                    ? `${osAtivas.length} em manutenção · ${osFinalizadas.length} finalizada${osFinalizadas.length !== 1 ? "s" : ""}`
                    : `${agEmLinha.length} em linha · ${agAgendadas.length} agendada${agAgendadas.length !== 1 ? "s" : ""} · ${agFinalizadas.length} finalizada${agFinalizadas.length !== 1 ? "s" : ""}`
                  }
                </p>
              </div>

              {/* Agendar button for preventiva tab */}
              {activeTab === "preventiva" && (
                <Button
                  data-testid="btn-agendar-preventiva"
                  className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-4 h-9"
                  onClick={() => window.open("/agendar-preventiva", "_blank")}
                >
                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                  Agendar Preventiva
                </Button>
              )}
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-white border border-slate-200 rounded-xl p-1 w-fit shadow-sm">
              <button
                data-testid="tab-corretiva"
                onClick={() => switchTab("corretiva")}
                className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "corretiva" ? "bg-emerald-700 text-white shadow" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}
              >
                <Wrench className="h-4 w-4" />
                Corretiva
              </button>
              <button
                data-testid="tab-preventiva"
                onClick={() => switchTab("preventiva")}
                className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "preventiva" ? "bg-emerald-700 text-white shadow" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}
              >
                <Zap className="h-4 w-4" />
                Preventiva
              </button>
            </div>

            {/* ── CORRETIVA TAB ── */}
            {activeTab === "corretiva" && (
              <div className="space-y-6">
                {(statusFilter === "todas" || statusFilter === "ativas") && (
                  <section>
                    {osAtivas.length > 0 ? (
                      <>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="h-2 w-2 rounded-full bg-orange-500 animate-pulse" />
                          <h3 className="text-sm font-black text-slate-700 uppercase tracking-wide">
                            Em Manutenção ({osAtivas.length})
                          </h3>
                        </div>
                        <div className="space-y-4">
                          {osAtivas.map(os => <OSAtivaCard key={os.id} os={os} />)}
                        </div>
                      </>
                    ) : statusFilter === "ativas" ? (
                      <div className="text-center py-16 text-slate-400">
                        <Wrench className="h-12 w-12 mx-auto mb-3 opacity-30" />
                        <p className="font-semibold">Nenhuma OS em manutenção</p>
                      </div>
                    ) : null}
                  </section>
                )}

                {(statusFilter === "todas" || statusFilter === "finalizadas") && osFinalizadas.length > 0 && (
                  <section>
                    <div className="flex items-center gap-2 mb-3">
                      <CheckCircle2 className="h-4 w-4 text-slate-400" />
                      <h3 className="text-sm font-black text-slate-500 uppercase tracking-wide">
                        Finalizadas ({osFinalizadas.length})
                      </h3>
                    </div>
                    <div className="space-y-3">
                      {osFinalizadas.map(os => <OSFinalizadaCard key={os.id} os={os} />)}
                    </div>
                  </section>
                )}

                {statusFilter === "finalizadas" && osFinalizadas.length === 0 && (
                  <div className="text-center py-16 text-slate-400">
                    <CheckCircle2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p className="font-semibold">Nenhuma OS finalizada</p>
                  </div>
                )}

                {filteredOS.length === 0 && statusFilter === "todas" && (
                  <div className="text-center py-20 text-slate-400">
                    <Search className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p className="font-semibold">Nenhuma OS encontrada para este filtro</p>
                  </div>
                )}
              </div>
            )}

            {/* ── PREVENTIVA TAB ── */}
            {activeTab === "preventiva" && (
              <div className="space-y-6">
                {/* Em Linha */}
                {(statusFilter === "todas" || statusFilter === "em_linha") && (
                  <section>
                    {agEmLinha.length > 0 ? (
                      <>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                          <h3 className="text-sm font-black text-slate-700 uppercase tracking-wide">
                            Em Linha ({agEmLinha.length})
                          </h3>
                        </div>
                        <div className="space-y-4">
                          {agEmLinha.map(ag => <PreventivaEmLinhaCard key={ag.id} ag={ag} />)}
                        </div>
                      </>
                    ) : statusFilter === "em_linha" ? (
                      <div className="text-center py-16 text-slate-400">
                        <Zap className="h-12 w-12 mx-auto mb-3 opacity-30" />
                        <p className="font-semibold">Nenhuma preventiva em linha</p>
                      </div>
                    ) : null}
                  </section>
                )}

                {/* Agendadas */}
                {(statusFilter === "todas" || statusFilter === "agendadas") && (
                  <section>
                    {agAgendadas.length > 0 ? (
                      <>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="h-2 w-2 rounded-full bg-blue-400" />
                          <h3 className="text-sm font-black text-slate-700 uppercase tracking-wide">
                            Agendadas ({agAgendadas.length})
                          </h3>
                        </div>
                        <div className="space-y-3">
                          {agAgendadas.map(ag => <PreventivaAgendadaCard key={ag.id} ag={ag} />)}
                        </div>
                      </>
                    ) : statusFilter === "agendadas" ? (
                      <div className="text-center py-16 text-slate-400">
                        <CalendarCheck className="h-12 w-12 mx-auto mb-3 opacity-30" />
                        <p className="font-semibold">Nenhuma preventiva agendada</p>
                      </div>
                    ) : null}
                  </section>
                )}

                {/* Finalizadas */}
                {(statusFilter === "todas" || statusFilter === "finalizadas") && agFinalizadas.length > 0 && (
                  <section>
                    <div className="flex items-center gap-2 mb-3">
                      <CheckCircle2 className="h-4 w-4 text-slate-400" />
                      <h3 className="text-sm font-black text-slate-500 uppercase tracking-wide">
                        Finalizadas ({agFinalizadas.length})
                      </h3>
                    </div>
                    <div className="space-y-3">
                      {agFinalizadas.map(ag => <PreventivaFinalizadaCard key={ag.id} ag={ag} />)}
                    </div>
                  </section>
                )}

                {statusFilter === "finalizadas" && agFinalizadas.length === 0 && (
                  <div className="text-center py-16 text-slate-400">
                    <CheckCircle2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p className="font-semibold">Nenhuma preventiva finalizada</p>
                  </div>
                )}

                {filteredAg.length === 0 && statusFilter === "todas" && (
                  <div className="text-center py-20 text-slate-400">
                    <Zap className="h-16 w-16 mx-auto mb-4 opacity-20" />
                    <p className="font-semibold">Nenhuma preventiva encontrada</p>
                    <p className="text-sm mt-1 opacity-70">Use o botão "Agendar Preventiva" para criar</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
