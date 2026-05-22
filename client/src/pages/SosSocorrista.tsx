import { useState, useEffect, useRef } from "react";
import { MapPin, Navigation, Wrench, CheckCircle2, Clock, Phone, AlertTriangle, Wifi, Battery, Signal } from "lucide-react";
import { useLocation } from "wouter";

type Etapa = "aguardando" | "deslocamento" | "local" | "manutencao" | "retorno" | "concluido";

interface Apontamento {
  etapa: Etapa;
  label: string;
  horario: string;
}

const CHAMADO_MOCK = {
  id: "SOS-003",
  placa: "DEF-5678",
  conjunto: "Bitrem Florestal",
  empresa: "Suzano",
  motorista: "Paulo Henrique",
  telefone: "(65) 98801-2234",
  km: "BR-163, km 720",
  municipio: "Guarantã do Norte - MT",
  problema: "Motor superaquecido, luz de temperatura no painel. Veículo parado às margens da rodovia com pisca-alerta acionado.",
  abertura: "09:30",
};

const BOTOES_CONFIG = [
  {
    etapa: "deslocamento" as Etapa,
    label: "Sair agora",
    sublabel: "Registrar saída e iniciar deslocamento",
    icon: Navigation,
    cor: "from-green-600 to-green-700",
    sombra: "shadow-green-600/40",
    borda: "border-green-700",
    texto: "text-green-800",
    bg: "bg-green-100",
    confirmLabel: "Saída registrada",
  },
  {
    etapa: "local" as Etapa,
    label: "Cheguei ao local",
    sublabel: "Confirmar chegada e registrar ponto GPS",
    icon: MapPin,
    cor: "from-blue-600 to-blue-700",
    sombra: "shadow-blue-600/40",
    borda: "border-blue-700",
    texto: "text-blue-800",
    bg: "bg-blue-100",
    confirmLabel: "Chegada registrada",
  },
  {
    etapa: "manutencao" as Etapa,
    label: "Iniciar manutenção",
    sublabel: "Começar o atendimento no veículo",
    icon: Wrench,
    cor: "from-orange-500 to-orange-600",
    sombra: "shadow-orange-500/40",
    borda: "border-orange-600",
    texto: "text-orange-800",
    bg: "bg-orange-100",
    confirmLabel: "Manutenção iniciada",
  },
  {
    etapa: "retorno" as Etapa,
    label: "Retornando à base",
    sublabel: "Encerrar atendimento e iniciar retorno",
    icon: CheckCircle2,
    cor: "from-purple-600 to-purple-700",
    sombra: "shadow-purple-600/40",
    borda: "border-purple-700",
    texto: "text-purple-800",
    bg: "bg-purple-100",
    confirmLabel: "Retorno iniciado",
  },
];

const ORDEM: Etapa[] = ["aguardando", "deslocamento", "local", "manutencao", "retorno", "concluido"];

function agora() {
  return new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export default function SosSocorrista() {
  const [etapa, setEtapa] = useState<Etapa>("aguardando");
  const [apontamentos, setApontamentos] = useState<Apontamento[]>([]);
  const [segundos, setSegundos] = useState(0);
  const [, setLocation] = useLocation();
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (etapa !== "aguardando" && etapa !== "concluido") {
      intervalRef.current = setInterval(() => setSegundos(s => s + 1), 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [etapa]);

  const formatTempo = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${m.toString().padStart(2, "0")}m ${sec.toString().padStart(2, "0")}s`;
    return `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  const avancar = (novaEtapa: Etapa, label: string) => {
    const horario = agora();
    setApontamentos(prev => [...prev, { etapa: novaEtapa, label, horario }]);
    setSegundos(0);
    setEtapa(novaEtapa);
    if (novaEtapa === "concluido") {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
  };

  const etapaIdx = ORDEM.indexOf(etapa);
  const concluido = etapa === "concluido";

  const etapaLabel: Record<Etapa, string> = {
    aguardando: "Aguardando saída",
    deslocamento: "Em deslocamento",
    local: "No local — aguardando manutenção",
    manutencao: "Executando manutenção",
    retorno: "Retornando à base",
    concluido: "Atendimento concluído!",
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 flex flex-col max-w-sm mx-auto">

      {/* Status bar simulada */}
      <div className="flex items-center justify-between px-5 pt-3 pb-1">
        <span className="text-white/60 text-xs">09:31</span>
        <div className="flex items-center gap-1.5">
          <Signal className="w-3 h-3 text-white/60" />
          <Wifi className="w-3 h-3 text-white/60" />
          <Battery className="w-3.5 h-3.5 text-white/60" />
        </div>
      </div>

      {/* Header */}
      <div className="px-4 pb-4 pt-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center">
              <span className="text-white font-black text-xs">SOS</span>
            </div>
            <div>
              <p className="text-white font-bold text-sm leading-none">ATRUCK Socorro</p>
              <p className="text-white/50 text-xs">Painel do Socorrista</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 bg-green-500/20 border border-green-500/40 rounded-full px-2.5 py-1">
            <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
            <span className="text-green-400 text-xs font-medium">GPS ativo</span>
          </div>
        </div>
      </div>

      {/* Card do chamado */}
      <div className="mx-4 bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-4 mb-4">
        <div className="flex items-start justify-between mb-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-white font-black text-2xl">{CHAMADO_MOCK.placa}</span>
              <span className="bg-red-500/30 border border-red-500/50 text-red-300 text-xs px-2 py-0.5 rounded-full font-medium">
                {CHAMADO_MOCK.id}
              </span>
            </div>
            <p className="text-white/60 text-xs">{CHAMADO_MOCK.conjunto} · {CHAMADO_MOCK.empresa}</p>
          </div>
          <a href={`tel:${CHAMADO_MOCK.telefone}`}
            className="w-9 h-9 rounded-full bg-green-600/30 border border-green-500/40 flex items-center justify-center">
            <Phone className="w-4 h-4 text-green-400" />
          </a>
        </div>

        <div className="flex items-start gap-2 mb-3">
          <MapPin className="w-3.5 h-3.5 text-amber-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-white text-xs font-medium">{CHAMADO_MOCK.km}</p>
            <p className="text-white/50 text-xs">{CHAMADO_MOCK.municipio}</p>
          </div>
        </div>

        <div className="flex items-start gap-2 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 mt-0.5 flex-shrink-0" />
          <p className="text-amber-200 text-xs leading-relaxed">{CHAMADO_MOCK.problema}</p>
        </div>

        <div className="flex items-center justify-between mt-3">
          <p className="text-white/40 text-xs">Motorista: {CHAMADO_MOCK.motorista}</p>
          <p className="text-white/40 text-xs">Abertura: {CHAMADO_MOCK.abertura}</p>
        </div>
      </div>

      {/* Status atual + cronômetro */}
      <div className="mx-4 mb-4">
        <div className={`rounded-2xl px-4 py-3 flex items-center justify-between ${
          concluido
            ? "bg-green-600/20 border border-green-500/40"
            : "bg-white/5 border border-white/10"
        }`}>
          <div className="flex items-center gap-2">
            {!concluido && <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />}
            {concluido && <CheckCircle2 className="w-4 h-4 text-green-400" />}
            <span className={`text-sm font-medium ${concluido ? "text-green-300" : "text-white/80"}`}>
              {etapaLabel[etapa]}
            </span>
          </div>
          {etapa !== "aguardando" && !concluido && (
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-amber-300 font-mono text-sm font-bold">{formatTempo(segundos)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Botões de ação */}
      {!concluido && (
        <div className="mx-4 space-y-3 mb-4">
          {BOTOES_CONFIG.map((btn, i) => {
            const btnIdx = i + 1;
            const ativo = etapaIdx === btnIdx - 1;
            const feito = etapaIdx > btnIdx;
            const bloqueado = etapaIdx < btnIdx - 1;
            const Icon = btn.icon;

            if (feito) {
              const apt = apontamentos.find(a => a.etapa === btn.etapa);
              return (
                <div key={btn.etapa}
                  className={`flex items-center gap-3 rounded-2xl px-4 py-3 border ${btn.bg} ${btn.borda}/40`}>
                  <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${btn.cor} flex items-center justify-center flex-shrink-0`}>
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1">
                    <p className={`text-xs font-bold ${btn.texto}`}>{btn.confirmLabel}</p>
                    <p className="text-slate-500 text-xs">{apt?.horario}</p>
                  </div>
                  <CheckCircle2 className={`w-5 h-5 ${btn.texto}`} />
                </div>
              );
            }

            if (ativo) {
              return (
                <button
                  key={btn.etapa}
                  data-testid={`btn-sos-${btn.etapa}`}
                  onClick={() => {
                    const nextEtapa = btn.etapa;
                    const isLast = nextEtapa === "retorno";
                    avancar(nextEtapa, btn.confirmLabel);
                    if (isLast) {
                      setTimeout(() => avancar("concluido", "Concluído"), 100);
                    }
                  }}
                  className={`w-full flex items-center gap-4 rounded-2xl px-4 py-4 bg-gradient-to-r ${btn.cor} shadow-lg ${btn.sombra} active:scale-95 transition-all duration-150`}
                >
                  <div className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1 text-left">
                    <p className="text-white font-bold text-base">{btn.label}</p>
                    <p className="text-white/70 text-xs">{btn.sublabel}</p>
                  </div>
                  <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-white text-lg font-black">›</span>
                  </div>
                </button>
              );
            }

            return (
              <div key={btn.etapa}
                className="flex items-center gap-3 rounded-2xl px-4 py-3.5 bg-white/5 border border-white/10 opacity-40">
                <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-white/50" />
                </div>
                <div>
                  <p className="text-white/50 text-sm font-medium">{btn.label}</p>
                  <p className="text-white/30 text-xs">{btn.sublabel}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tela de conclusão */}
      {concluido && (
        <div className="mx-4 mb-4 space-y-3">
          <div className="bg-green-600/20 border border-green-500/30 rounded-2xl p-5 text-center">
            <div className="w-14 h-14 rounded-full bg-green-500/30 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-7 h-7 text-green-400" />
            </div>
            <p className="text-green-300 font-bold text-lg">Atendimento Concluído!</p>
            <p className="text-green-400/70 text-sm mt-1">Todos os apontamentos foram registrados</p>
          </div>
        </div>
      )}

      {/* Resumo dos apontamentos */}
      {apontamentos.length > 0 && (
        <div className="mx-4 mb-6">
          <p className="text-white/40 text-xs uppercase tracking-wide font-medium mb-2">Apontamentos</p>
          <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            {apontamentos.filter(a => a.etapa !== "concluido").map((a, i) => {
              const cfg = BOTOES_CONFIG.find(b => b.etapa === a.etapa);
              return (
                <div key={i} className={`flex items-center justify-between px-4 py-2.5 ${i > 0 ? "border-t border-white/5" : ""}`}>
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full ${cfg ? `bg-gradient-to-br ${cfg.cor}` : "bg-slate-400"}`} />
                    <span className="text-white/70 text-xs">{a.label}</span>
                  </div>
                  <span className="text-white/50 text-xs font-mono">{a.horario}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Safe area bottom */}
      <div className="h-6" />
    </div>
  );
}
