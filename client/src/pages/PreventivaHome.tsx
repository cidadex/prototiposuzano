import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  CalendarPlus, Wrench, ShieldCheck, FileCheck2, Building2, BarChart3,
  ChevronLeft, PlayCircle, Clock, Loader2, Lock, Tv2,
} from "lucide-react";
import type { AgendamentoPreventiva } from "@shared/schema";

type Step = "home" | "manutencao_lista" | "qualidade_lista" | "laudo_login" | "laudo_lista";

const PIN_LAUDO = "1234";

export default function PreventivaHome() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<Step>("home");
  const [pinInput, setPinInput] = useState("");
  const [pinErro, setPinErro] = useState(false);
  const search = useSearch();

  useEffect(() => {
    const params = new URLSearchParams(search);
    const stepParam = params.get("step");
    if (stepParam === "manutencao") setStep("manutencao_lista");
    else if (stepParam === "qualidade") setStep("qualidade_lista");
    else if (stepParam === "laudo") setStep("laudo_login");
    else if (!stepParam) setStep("home");
  }, [search]);

  const { data: agendamentos = [], isLoading } = useQuery<AgendamentoPreventiva[]>({
    queryKey: ["/api/agendamentos-preventiva"],
  });

  const emExecucao = agendamentos.filter(a => a.status === "Em Execução");
  const emQualidade = agendamentos.filter(a => a.status === "Em Qualidade");
  const agendadas = agendamentos.filter(a => a.status === "Agendada");

  function handleLaudoPin() {
    if (pinInput === PIN_LAUDO) {
      setPinErro(false);
      setPinInput("");
      setStep("laudo_lista");
    } else {
      setPinErro(true);
      setPinInput("");
    }
  }

  if (step === "manutencao_lista") {
    return (
      <div className="min-h-screen bg-[#0f1419] text-white">
        <div className="sticky top-0 z-10 bg-[#1a2332] border-b border-slate-700 px-4 py-4 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setStep("home")} className="text-slate-300 hover:text-white">
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="font-bold text-lg text-white">Manutenção em Execução</h1>
            <p className="text-xs text-slate-400">{emExecucao.length} preventiva(s) em andamento</p>
          </div>
        </div>
        <div className="max-w-2xl mx-auto p-4 space-y-3">
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
            </div>
          )}
          {!isLoading && emExecucao.length === 0 && (
            <div className="text-center py-16 text-slate-400">
              <Wrench className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Nenhuma preventiva em execução</p>
              <p className="text-sm mt-1">Inicie uma preventiva agendada pelo menu Agendar</p>
            </div>
          )}
          {emExecucao.map(ag => (
            <button
              key={ag.id}
              type="button"
              onClick={() => setLocation(`/preventiva/${ag.id}/execucao`)}
              data-testid={`card-manutencao-${ag.id}`}
              className="w-full text-left bg-[#1a2332] border border-slate-700 hover:border-amber-500 rounded-xl p-4 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono font-bold text-white text-lg">{[ag.placa, ag.placa2, ag.placa3].filter(Boolean).join(" / ")}</span>
                <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">{ag.intervalo}k</Badge>
              </div>
              {ag.nomeConjunto && <p className="text-slate-300 text-sm mb-1">{ag.nomeConjunto}</p>}
              <p className="text-slate-400 text-xs">{ag.empresa} · {ag.tipoConjunto === "tritrem" ? "Tritrem" : "Bitrem"}</p>
              <div className="flex items-center gap-2 mt-3">
                <PlayCircle className="h-4 w-4 text-amber-400" />
                <span className="text-amber-400 text-sm font-medium">Continuar execução</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (step === "qualidade_lista") {
    return (
      <div className="min-h-screen bg-[#0f1419] text-white">
        <div className="sticky top-0 z-10 bg-[#1a2332] border-b border-slate-700 px-4 py-4 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setStep("home")} className="text-slate-300 hover:text-white">
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="font-bold text-lg text-white">Controle de Qualidade</h1>
            <p className="text-xs text-slate-400">{emQualidade.length} preventiva(s) aguardando qualidade</p>
          </div>
        </div>
        <div className="max-w-2xl mx-auto p-4 space-y-3">
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
            </div>
          )}
          {!isLoading && emQualidade.length === 0 && (
            <div className="text-center py-16 text-slate-400">
              <ShieldCheck className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Nenhuma preventiva aguardando qualidade</p>
              <p className="text-sm mt-1">As preventivas aparecerão aqui após a execução</p>
            </div>
          )}
          {emQualidade.map(ag => (
            <button
              key={ag.id}
              type="button"
              onClick={() => setLocation(`/preventiva/${ag.id}/qualidade`)}
              data-testid={`card-qualidade-${ag.id}`}
              className="w-full text-left bg-[#1a2332] border border-slate-700 hover:border-blue-500 rounded-xl p-4 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono font-bold text-white text-lg">{[ag.placa, ag.placa2, ag.placa3].filter(Boolean).join(" / ")}</span>
                <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">{ag.intervalo}k</Badge>
              </div>
              {ag.nomeConjunto && <p className="text-slate-300 text-sm mb-1">{ag.nomeConjunto}</p>}
              <p className="text-slate-400 text-xs">{ag.empresa} · {ag.tipoConjunto === "tritrem" ? "Tritrem" : "Bitrem"}</p>
              <div className="flex items-center gap-2 mt-3">
                <ShieldCheck className="h-4 w-4 text-blue-400" />
                <span className="text-blue-400 text-sm font-medium">Abrir qualidade</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (step === "laudo_login") {
    return (
      <div className="min-h-screen bg-[#0f1419] flex items-center justify-center p-6">
        <div className="bg-[#1a2332] border border-slate-700 rounded-2xl p-8 max-w-sm w-full">
          <button
            type="button"
            onClick={() => { setStep("home"); setPinInput(""); setPinErro(false); }}
            className="flex items-center gap-1 text-slate-400 hover:text-white text-sm mb-6 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Voltar
          </button>
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Lock className="h-8 w-8 text-emerald-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-1">Acesso ao Laudo</h2>
            <p className="text-slate-400 text-sm">Digite o PIN de acesso ao laudo técnico</p>
          </div>
          <div className="space-y-4">
            <Input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={e => { setPinInput(e.target.value.replace(/\D/g, "")); setPinErro(false); }}
              onKeyDown={e => e.key === "Enter" && handleLaudoPin()}
              placeholder="• • • •"
              className={`text-center text-2xl tracking-widest bg-[#0f1419] border-slate-600 text-white h-14 ${pinErro ? "border-red-500" : ""}`}
              data-testid="input-laudo-pin"
            />
            {pinErro && <p className="text-red-400 text-sm text-center">PIN incorreto. Tente novamente.</p>}
            <Button
              className="w-full bg-emerald-600 hover:bg-emerald-700 h-12 text-base"
              onClick={handleLaudoPin}
              disabled={pinInput.length !== 4}
              data-testid="button-confirmar-pin"
            >
              Confirmar
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (step === "laudo_lista") {
    return (
      <div className="min-h-screen bg-[#0f1419] text-white">
        <div className="sticky top-0 z-10 bg-[#1a2332] border-b border-slate-700 px-4 py-4 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setStep("home")} className="text-slate-300 hover:text-white">
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="font-bold text-lg text-white">Laudo Técnico</h1>
            <p className="text-xs text-slate-400">{emQualidade.length} preventiva(s) para emissão de laudo</p>
          </div>
        </div>
        <div className="max-w-2xl mx-auto p-4 space-y-3">
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
            </div>
          )}
          {!isLoading && emQualidade.length === 0 && (
            <div className="text-center py-16 text-slate-400">
              <FileCheck2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Nenhum laudo para emitir</p>
              <p className="text-sm mt-1">Os laudos aparecem após a aprovação de qualidade</p>
            </div>
          )}
          {emQualidade.map(ag => (
            <button
              key={ag.id}
              type="button"
              onClick={() => setLocation(`/preventiva/${ag.id}/laudo`)}
              data-testid={`card-laudo-${ag.id}`}
              className="w-full text-left bg-[#1a2332] border border-slate-700 hover:border-emerald-500 rounded-xl p-4 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono font-bold text-white text-lg">{[ag.placa, ag.placa2, ag.placa3].filter(Boolean).join(" / ")}</span>
                <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30">{ag.intervalo}k</Badge>
              </div>
              {ag.nomeConjunto && <p className="text-slate-300 text-sm mb-1">{ag.nomeConjunto}</p>}
              <p className="text-slate-400 text-xs">{ag.empresa} · {ag.tipoConjunto === "tritrem" ? "Tritrem" : "Bitrem"}</p>
              <div className="flex items-center gap-2 mt-3">
                <FileCheck2 className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-400 text-sm font-medium">Emitir laudo</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const menuCards = [
    {
      id: "agendar",
      icon: CalendarPlus,
      title: "Agendar",
      description: "Nova preventiva",
      badge: agendadas.length > 0 ? agendadas.length : undefined,
      badgeColor: "bg-slate-500/20 text-slate-300 border-slate-500/30",
      iconColor: "text-slate-300",
      bgHover: "hover:border-slate-400",
      onClick: () => setLocation("/agendar-preventiva"),
    },
    {
      id: "manutencao",
      icon: Wrench,
      title: "Manutenção",
      description: "Execução de itens",
      badge: emExecucao.length > 0 ? emExecucao.length : undefined,
      badgeColor: "bg-amber-500/20 text-amber-400 border-amber-500/30",
      iconColor: "text-amber-400",
      bgHover: "hover:border-amber-500",
      onClick: () => setStep("manutencao_lista"),
    },
    {
      id: "qualidade",
      icon: ShieldCheck,
      title: "Qualidade",
      description: "Controle de qualidade",
      badge: emQualidade.length > 0 ? emQualidade.length : undefined,
      badgeColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
      iconColor: "text-blue-400",
      bgHover: "hover:border-blue-500",
      onClick: () => setStep("qualidade_lista"),
    },
    {
      id: "laudo",
      icon: FileCheck2,
      title: "Laudo",
      description: "Laudo técnico final",
      badge: emQualidade.length > 0 ? emQualidade.length : undefined,
      badgeColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
      iconColor: "text-emerald-400",
      bgHover: "hover:border-emerald-500",
      onClick: () => setStep("laudo_login"),
    },
    {
      id: "empresa",
      icon: Building2,
      title: "Empresa",
      description: "Painel da empresa",
      badge: undefined,
      badgeColor: "",
      iconColor: "text-violet-400",
      bgHover: "hover:border-violet-500",
      onClick: () => setLocation("/empresa-panel"),
    },
    {
      id: "relatorios",
      icon: BarChart3,
      title: "Relatórios",
      description: "Histórico e relatórios",
      badge: undefined,
      badgeColor: "",
      iconColor: "text-rose-400",
      bgHover: "hover:border-rose-500",
      onClick: () => setLocation("/reports"),
    },
    {
      id: "dash-tv",
      icon: Tv2,
      title: "Dash TV",
      description: "Painel de TV",
      badge: undefined,
      badgeColor: "",
      iconColor: "text-violet-400",
      bgHover: "hover:border-violet-500",
      onClick: () => setLocation("/painel-tv"),
    },
  ];

  return (
    <div className="min-h-screen bg-[#0f1419] flex flex-col">
      <div className="bg-[#1a2332] border-b border-slate-700 px-6 py-5">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">PREVENTIVA</h1>
            <p className="text-slate-400 text-sm mt-0.5">Manutenção Preventiva de Frotas</p>
          </div>
          <div className="flex items-center gap-2">
            {isLoading
              ? <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
              : (emExecucao.length + emQualidade.length) > 0
                ? (
                  <div className="flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/30 rounded-full px-3 py-1">
                    <Clock className="h-3.5 w-3.5 text-amber-400" />
                    <span className="text-amber-400 text-xs font-medium">
                      {emExecucao.length + emQualidade.length} em andamento
                    </span>
                  </div>
                )
                : null}
          </div>
        </div>
      </div>

      <div className="flex-1 max-w-2xl mx-auto w-full px-4 py-8">
        <div className="grid grid-cols-2 gap-4">
          {menuCards.map(card => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={card.onClick}
                data-testid={`card-menu-${card.id}`}
                className={`bg-[#1a2332] border border-slate-700 ${card.bgHover} rounded-2xl p-6 text-left transition-all duration-200 active:scale-95 flex flex-col gap-4 min-h-[140px]`}
              >
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 bg-slate-800 rounded-xl flex items-center justify-center">
                    <Icon className={`h-6 w-6 ${card.iconColor}`} />
                  </div>
                  {card.badge !== undefined && (
                    <Badge className={`${card.badgeColor} text-xs font-bold`}>
                      {card.badge}
                    </Badge>
                  )}
                </div>
                <div>
                  <p className="font-bold text-white text-lg leading-tight">{card.title}</p>
                  <p className="text-slate-400 text-sm mt-0.5">{card.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
