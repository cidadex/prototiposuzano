import { useState, useEffect, useMemo } from "react";
import { useQuery, useQueries } from "@tanstack/react-query";
import type { AgendamentoPreventiva } from "@shared/schema";
import { Wifi, Tv2 } from "lucide-react";

type Grupo = {
  key: string;
  nomeConjunto: string;
  dataAgendada: string;
  horaAgendada: string;
  empresa: string;
  transportadora: string;
  intervalo: string;
  tipoConjunto: string;
  placas: string[];
  status: "Em Linha" | "Agendada";
  inicioExecucao: number | null;
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function formatCountdown(ms: number): { text: string; atrasado: boolean } {
  if (ms <= 0) {
    const abs = Math.abs(ms);
    const h = Math.floor(abs / 3600000);
    const m = Math.floor((abs % 3600000) / 60000);
    const s = Math.floor((abs % 60000) / 1000);
    return { text: `+${pad(h)}:${pad(m)}:${pad(s)}`, atrasado: true };
  }
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return { text: `${pad(h)}:${pad(m)}:${pad(s)}`, atrasado: false };
}

function formatData(dateStr: string): string {
  if (dateStr.includes("-")) {
    const [, mo, d] = dateStr.split("-");
    return `${d}/${mo}`;
  }
  return dateStr;
}

export default function PainelTV() {
  const [agora, setAgora] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { data: agendamentos = [] } = useQuery<AgendamentoPreventiva[]>({
    queryKey: ["/api/agendamentos-preventiva"],
    refetchInterval: 30000,
  });

  const ativos = agendamentos.filter(
    (a) => a.status === "Agendada" || a.status === "Em Execução" || a.status === "Em Qualidade"
  );

  const grupos = useMemo<Grupo[]>(() => {
    const map = new Map<string, Grupo>();
    for (const ag of ativos) {
      const key = `${ag.nomeConjunto}__${ag.dataAgendada}`;
      const isEmLinha = ag.status === "Em Execução" || ag.status === "Em Qualidade";
      const existing = map.get(key);
      if (existing) {
        for (const p of [ag.placa, ag.placa2, ag.placa3]) {
          if (p && !existing.placas.includes(p)) existing.placas.push(p);
        }
        if (isEmLinha) existing.status = "Em Linha";
        if (ag.inicioExecucao && (!existing.inicioExecucao || ag.inicioExecucao < existing.inicioExecucao)) {
          existing.inicioExecucao = ag.inicioExecucao;
        }
      } else {
        map.set(key, {
          key,
          nomeConjunto: ag.nomeConjunto || ag.placa,
          dataAgendada: ag.dataAgendada,
          horaAgendada: ag.horaAgendada,
          empresa: ag.empresa,
          transportadora: ag.transportadora,
          intervalo: ag.intervalo,
          tipoConjunto: ag.tipoConjunto,
          placas: [ag.placa, ag.placa2, ag.placa3].filter((p): p is string => !!p),
          status: isEmLinha ? "Em Linha" : "Agendada",
          inicioExecucao: ag.inicioExecucao || null,
        });
      }
    }
    const arr = Array.from(map.values());
    arr.sort((a, b) => {
      if (a.status === b.status) return 0;
      return a.status === "Em Linha" ? -1 : 1;
    });
    return arr;
  }, [ativos]);

  const uniqueCombos = useMemo(() => {
    const seen = new Set<string>();
    const combos: { intervalo: string; tipoConjunto: string }[] = [];
    for (const g of grupos) {
      const k = `${g.intervalo}__${g.tipoConjunto}`;
      if (!seen.has(k)) {
        seen.add(k);
        combos.push({ intervalo: g.intervalo, tipoConjunto: g.tipoConjunto });
      }
    }
    return combos;
  }, [grupos]);

  const durationQueries = useQueries({
    queries: uniqueCombos.map(({ intervalo, tipoConjunto }) => ({
      queryKey: ["/api/preventiva-checklist/duracao", intervalo, tipoConjunto],
      queryFn: async (): Promise<{ tipo: string; tipoConjunto: string; totalMinutos: number }> => {
        const res = await fetch(`/api/preventiva-checklist/duracao?tipo=${intervalo}&tipoConjunto=${tipoConjunto}`);
        return res.json();
      },
      staleTime: 5 * 60000,
    })),
  });

  const duracaoMap = useMemo(() => {
    const m = new Map<string, number>();
    durationQueries.forEach((q, i) => {
      if (q.data) {
        const combo = uniqueCombos[i];
        if (combo) m.set(`${combo.intervalo}__${combo.tipoConjunto}`, q.data.totalMinutos);
      }
    });
    return m;
  }, [durationQueries, uniqueCombos]);

  const emLinha = grupos.filter((g) => g.status === "Em Linha");
  const agendadas = grupos.filter((g) => g.status === "Agendada");

  const horaAtual = new Date(agora).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const dataAtual = new Date(agora).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  function renderRow(grupo: Grupo, idx: number) {
    const isLinha = grupo.status === "Em Linha";
    const durMinutos = duracaoMap.get(`${grupo.intervalo}__${grupo.tipoConjunto}`) ?? 0;
    const durMs = durMinutos * 60000;

    let timerEl: JSX.Element;
    if (isLinha && grupo.inicioExecucao) {
      const remaining = grupo.inicioExecucao + durMs - agora;
      const { text, atrasado } = formatCountdown(remaining);
      timerEl = (
        <span className={`font-mono font-black text-lg tracking-widest ${atrasado ? "text-red-400" : "text-green-300"}`}>
          {text}
        </span>
      );
    } else if (isLinha) {
      timerEl = <span className="font-mono text-amber-400/70 text-base">--:--:--</span>;
    } else {
      timerEl = (
        <span className="font-mono text-blue-300 text-base tracking-wider">
          {formatData(grupo.dataAgendada)} {grupo.horaAgendada}
        </span>
      );
    }

    const rowBg = idx % 2 === 0
      ? isLinha ? "bg-[#0b1a10]" : "bg-[#080d18]"
      : isLinha ? "bg-[#0d2016]" : "bg-[#0a1120]";

    return (
      <div
        key={grupo.key}
        data-testid={`row-tv-${grupo.key}`}
        className={`grid items-center gap-2 px-4 py-3 ${rowBg} border-b border-white/5`}
        style={{ gridTemplateColumns: "5rem 2.5rem 1fr 1fr 1fr 1fr 10rem" }}
      >
        {/* Status badge */}
        <div className="flex items-center gap-1.5">
          <div className={`h-2 w-2 rounded-full shrink-0 ${isLinha ? "bg-green-400 animate-pulse" : "bg-blue-400"}`} />
          <span className={`text-xs font-black uppercase tracking-wide ${isLinha ? "text-green-400" : "text-blue-400"}`}>
            {isLinha ? "LINHA" : "AGEND"}
          </span>
        </div>

        {/* Intervalo */}
        <span className={`text-2xl font-black leading-none ${isLinha ? "text-green-300" : "text-blue-300"}`}>
          {grupo.intervalo}
        </span>

        {/* Nome conjunto */}
        <span className="text-white font-black text-lg uppercase truncate tracking-wide">
          {grupo.nomeConjunto}
        </span>

        {/* Empresa */}
        <span className="text-slate-300 font-semibold text-sm truncate">
          {grupo.empresa}
        </span>

        {/* Transportadora */}
        <span className="text-slate-400 text-sm truncate">
          {grupo.transportadora || "—"}
        </span>

        {/* Placas + tipo */}
        <div className="flex flex-col gap-0.5">
          {grupo.placas.map((p) => (
            <span key={p} className="font-mono text-xs text-slate-400 tracking-wider">{p}</span>
          ))}
          <span className="text-xs text-slate-600 uppercase mt-0.5">
            {grupo.tipoConjunto === "tritrem" ? "Tritrem" : "Bitrem"}
          </span>
        </div>

        {/* Timer / hora */}
        <div className="text-right">
          {timerEl}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#030608] text-white flex flex-col" style={{ fontFamily: "'Courier New', monospace" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 bg-[#060b10] border-b-2 border-amber-500/40 shrink-0">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded bg-amber-500 flex items-center justify-center font-black text-black text-xl" style={{ fontFamily: "sans-serif" }}>
            A
          </div>
          <div style={{ fontFamily: "sans-serif" }}>
            <span className="font-black text-xl text-white tracking-widest">ATRUCK</span>
            <span className="text-slate-500 text-xs ml-3 uppercase tracking-widest">Painel Preventivas</span>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs" style={{ fontFamily: "sans-serif" }}>
            <Wifi className="h-3 w-3 text-green-400" />
            <span>30s</span>
          </div>
          <div className="text-right">
            <p className="text-3xl font-mono font-black text-white tracking-widest">{horaAtual}</p>
            <p className="text-xs text-slate-500 capitalize" style={{ fontFamily: "sans-serif" }}>{dataAtual}</p>
          </div>
        </div>
      </div>

      {/* Column header */}
      {grupos.length > 0 && (
        <div
          className="grid items-center gap-2 px-4 py-2 bg-[#0d1520] border-b border-slate-700/60 shrink-0"
          style={{ gridTemplateColumns: "5rem 2.5rem 1fr 1fr 1fr 1fr 10rem", fontFamily: "sans-serif" }}
        >
          <span className="text-xs font-black text-slate-500 uppercase tracking-widest col-span-2">STATUS</span>
          <span className="text-xs font-black text-slate-500 uppercase tracking-widest">CONJUNTO</span>
          <span className="text-xs font-black text-slate-500 uppercase tracking-widest">EMPRESA</span>
          <span className="text-xs font-black text-slate-500 uppercase tracking-widest">TRANSP.</span>
          <span className="text-xs font-black text-slate-500 uppercase tracking-widest">PLACAS</span>
          <span className="text-xs font-black text-slate-500 uppercase tracking-widest text-right">TIMER</span>
        </div>
      )}

      {/* Rows */}
      <div className="flex-1 overflow-auto">
        {/* Em Linha section */}
        {emLinha.length > 0 && (
          <>
            <div className="flex items-center gap-2 px-4 py-1.5 bg-green-950/40 border-b border-green-800/30 sticky top-0 z-10" style={{ fontFamily: "sans-serif" }}>
              <div className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs font-black uppercase tracking-widest text-green-400">
                Em Linha — {emLinha.length} veículo{emLinha.length !== 1 ? "s" : ""}
              </span>
            </div>
            {emLinha.map((g, i) => renderRow(g, i))}
          </>
        )}

        {/* Agendadas section */}
        {agendadas.length > 0 && (
          <>
            <div className="flex items-center gap-2 px-4 py-1.5 bg-blue-950/40 border-b border-blue-800/30 border-t border-blue-800/20 sticky top-0 z-10" style={{ fontFamily: "sans-serif" }}>
              <div className="h-2 w-2 rounded-full bg-blue-400" />
              <span className="text-xs font-black uppercase tracking-widest text-blue-400">
                Agendadas — {agendadas.length} veículo{agendadas.length !== 1 ? "s" : ""}
              </span>
            </div>
            {agendadas.map((g, i) => renderRow(g, emLinha.length + i))}
          </>
        )}

        {emLinha.length === 0 && agendadas.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full py-40 text-slate-800" style={{ fontFamily: "sans-serif" }}>
            <Tv2 className="h-20 w-20 mb-5 opacity-20" />
            <p className="text-xl font-bold text-slate-700">Nenhuma preventiva ativa</p>
            <p className="text-sm mt-1 text-slate-800">Os agendamentos aparecerão aqui quando criados</p>
          </div>
        )}
      </div>
    </div>
  );
}
