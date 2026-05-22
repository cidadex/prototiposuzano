import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertOctagon, Phone, MapPin, Clock, Wrench, CheckCircle2,
  Truck, User, Navigation, AlertTriangle, Plus, RefreshCw,
  ArrowRight, ChevronRight, Activity
} from "lucide-react";

type SosStatus = "aguardando" | "em_deslocamento" | "no_local" | "em_manutencao" | "concluido";

interface SosChamado {
  id: string;
  placa: string;
  conjunto: string;
  empresa: string;
  km: string;
  problema: string;
  status: SosStatus;
  abertura: string;
  socorrista: string | null;
  telefone: string | null;
  saida: string | null;
  chegada: string | null;
  inicioManutencao: string | null;
  fimManutencao: string | null;
  retorno: string | null;
}

const MOCK_CHAMADOS: SosChamado[] = [
  {
    id: "SOS-001",
    placa: "ABC-1234",
    conjunto: "Bitrem Florestal",
    empresa: "Suzano",
    km: "Rodovia SR-157, km 34",
    problema: "Pneu traseiro esquerdo furado — veículo impossibilitado de prosseguir. Carregado com toras.",
    status: "em_deslocamento",
    abertura: "08:42",
    socorrista: "José Ferreira",
    telefone: "(65) 99812-3344",
    saida: "08:55",
    chegada: null,
    inicioManutencao: null,
    fimManutencao: null,
    retorno: null,
  },
  {
    id: "SOS-002",
    placa: "XYZ-9876",
    conjunto: "Tritrem Florestal",
    empresa: "Gafa",
    km: "Estrada Vicinal EV-023, km 12",
    problema: "Falha no sistema de freio — barulho anormal e pedal fundo. Motorista parou em local seguro.",
    status: "no_local",
    abertura: "07:15",
    socorrista: "Marcos Oliveira",
    telefone: "(65) 99754-8821",
    saida: "07:28",
    chegada: "08:10",
    inicioManutencao: "08:20",
    fimManutencao: null,
    retorno: null,
  },
  {
    id: "SOS-003",
    placa: "DEF-5678",
    conjunto: "Bitrem Florestal",
    empresa: "Suzano",
    km: "BR-163, km 720",
    problema: "Motor superaquecido, luz de temperatura no painel. Veículo parado com segurança.",
    status: "aguardando",
    abertura: "09:30",
    socorrista: null,
    telefone: null,
    saida: null,
    chegada: null,
    inicioManutencao: null,
    fimManutencao: null,
    retorno: null,
  },
  {
    id: "SOS-004",
    placa: "GHI-9012",
    conjunto: "Tritrem Florestal",
    empresa: "Gafa",
    km: "Rodovia MT-208, km 88",
    problema: "Vazamento de óleo de câmbio — grande mancha no piso. Sem condições de circular.",
    status: "concluido",
    abertura: "06:00",
    socorrista: "Roberto Almeida",
    telefone: "(65) 99633-7701",
    saida: "06:18",
    chegada: "07:05",
    inicioManutencao: "07:12",
    fimManutencao: "09:44",
    retorno: "10:10",
  },
];

const STATUS_CONFIG: Record<SosStatus, { label: string; color: string; bg: string; dot: string }> = {
  aguardando:       { label: "Aguardando",       color: "text-red-700",    bg: "bg-red-100 border-red-200",    dot: "bg-red-500" },
  em_deslocamento:  { label: "Em deslocamento",  color: "text-orange-700", bg: "bg-orange-100 border-orange-200", dot: "bg-orange-500" },
  no_local:         { label: "No local",          color: "text-blue-700",   bg: "bg-blue-100 border-blue-200",  dot: "bg-blue-500" },
  em_manutencao:    { label: "Em manutenção",     color: "text-purple-700", bg: "bg-purple-100 border-purple-200", dot: "bg-purple-500" },
  concluido:        { label: "Concluído",         color: "text-green-700",  bg: "bg-green-100 border-green-200",dot: "bg-green-500" },
};

function MapPlaceholder({ status }: { status: SosStatus }) {
  return (
    <div className="relative w-full h-40 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
      <svg width="100%" height="100%" viewBox="0 0 400 160" xmlns="http://www.w3.org/2000/svg">
        <rect width="400" height="160" fill="#e2e8f0" />
        <path d="M0 80 Q100 60 200 80 T400 80" stroke="#94a3b8" strokeWidth="12" fill="none" strokeLinecap="round" />
        <path d="M0 80 Q100 60 200 80 T400 80" stroke="#cbd5e1" strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray="12 8" />
        <rect x="20" y="30" width="60" height="30" rx="4" fill="#94a3b8" opacity="0.4" />
        <rect x="320" y="100" width="50" height="25" rx="4" fill="#94a3b8" opacity="0.4" />
        <rect x="180" y="20" width="40" height="20" rx="3" fill="#94a3b8" opacity="0.3" />
        {status !== "concluido" && (
          <>
            <circle cx="320" cy="72" r="10" fill="#ef4444" opacity="0.9" />
            <text x="320" y="77" textAnchor="middle" fontSize="11" fill="white" fontWeight="bold">🚛</text>
          </>
        )}
        {(status === "em_deslocamento") && (
          <>
            <circle cx="210" cy="78" r="9" fill="#f97316" opacity="0.9" />
            <text x="210" y="83" textAnchor="middle" fontSize="10" fill="white">🏎</text>
          </>
        )}
        {(status === "no_local" || status === "em_manutencao") && (
          <>
            <circle cx="318" cy="70" r="9" fill="#3b82f6" opacity="0.9" />
            <text x="318" y="75" textAnchor="middle" fontSize="10" fill="white">🔧</text>
          </>
        )}
        {status === "concluido" && (
          <circle cx="320" cy="72" r="10" fill="#22c55e" opacity="0.9" />
        )}
      </svg>
      <div className="absolute bottom-2 right-2 bg-white/80 backdrop-blur-sm text-xs text-slate-500 px-2 py-0.5 rounded-full">
        Mapa simulado
      </div>
    </div>
  );
}

function Timeline({ chamado }: { chamado: SosChamado }) {
  const marcos = [
    { label: "Abertura do chamado", time: chamado.abertura,        icon: Phone,          color: "bg-slate-500" },
    { label: "Socorrista saiu",     time: chamado.saida,           icon: Navigation,     color: "bg-orange-500" },
    { label: "Chegou ao local",     time: chamado.chegada,         icon: MapPin,         color: "bg-blue-500" },
    { label: "Manutenção iniciada", time: chamado.inicioManutencao, icon: Wrench,        color: "bg-purple-500" },
    { label: "Manutenção concluída",time: chamado.fimManutencao,   icon: CheckCircle2,   color: "bg-green-500" },
    { label: "Retornou à base",     time: chamado.retorno,         icon: CheckCircle2,   color: "bg-emerald-600" },
  ];
  return (
    <div className="space-y-1">
      {marcos.map((m, i) => {
        const done = !!m.time;
        const Icon = m.icon;
        return (
          <div key={i} className="flex items-center gap-3">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${done ? m.color : "bg-slate-200"}`}>
              <Icon className={`w-3.5 h-3.5 ${done ? "text-white" : "text-slate-400"}`} />
            </div>
            <div className="flex-1 flex items-center justify-between">
              <span className={`text-xs ${done ? "text-slate-700 font-medium" : "text-slate-400"}`}>{m.label}</span>
              <span className={`text-xs font-mono ${done ? "text-slate-600" : "text-slate-300"}`}>{m.time ?? "--:--"}</span>
            </div>
            {i < marcos.length - 1 && (
              <div className="absolute" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function NovoChamadoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-600">
            <AlertOctagon className="w-5 h-5" />
            Novo Chamado S.O.S
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-600">Placa</Label>
              <Input placeholder="ABC-1234" className="h-9 text-sm uppercase" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-600">Empresa</Label>
              <Select>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Selecionar..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="suzano">Suzano</SelectItem>
                  <SelectItem value="gafa">Gafa</SelectItem>
                  <SelectItem value="outra">Outra</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-600">Localização (rodovia / km)</Label>
            <Input placeholder="ex: BR-163, km 720" className="h-9 text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-600">Telefone do motorista</Label>
            <Input placeholder="(65) 99999-0000" className="h-9 text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-600">Descrição do problema</Label>
            <Textarea placeholder="Descreva o problema relatado pelo motorista..." className="text-sm min-h-[80px] resize-none" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-600">Socorrista</Label>
            <Select>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="Atribuir socorrista..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="jose">José Ferreira</SelectItem>
                <SelectItem value="marcos">Marcos Oliveira</SelectItem>
                <SelectItem value="roberto">Roberto Almeida</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancelar</Button>
          <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white gap-2" onClick={onClose}>
            <AlertOctagon className="w-4 h-4" />
            Registrar Chamado
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function SosCentral() {
  const [chamados] = useState<SosChamado[]>(MOCK_CHAMADOS);
  const [selecionado, setSelecionado] = useState<SosChamado>(MOCK_CHAMADOS[0]);
  const [novoChamadoOpen, setNovoChamadoOpen] = useState(false);
  const [tempoAtivo, setTempoAtivo] = useState(0);

  const ativos = chamados.filter(c => c.status !== "concluido");
  const concluidos = chamados.filter(c => c.status === "concluido");

  useEffect(() => {
    const interval = setInterval(() => setTempoAtivo(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTempo = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${m.toString().padStart(2, "0")}m`;
    return `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col gap-5 h-full animate-in fade-in duration-300">

      {/* Header stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-red-600 font-medium">Aguardando</p>
                <p className="text-2xl font-bold text-red-700">{chamados.filter(c => c.status === "aguardando").length}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-red-200 flex items-center justify-center">
                <AlertOctagon className="w-5 h-5 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-orange-600 font-medium">Em deslocamento</p>
                <p className="text-2xl font-bold text-orange-700">{chamados.filter(c => c.status === "em_deslocamento").length}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-orange-200 flex items-center justify-center">
                <Navigation className="w-5 h-5 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-blue-600 font-medium">No local / Manutenção</p>
                <p className="text-2xl font-bold text-blue-700">{chamados.filter(c => c.status === "no_local" || c.status === "em_manutencao").length}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-blue-200 flex items-center justify-center">
                <Wrench className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-green-600 font-medium">Concluídos hoje</p>
                <p className="text-2xl font-bold text-green-700">{concluidos.length}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-green-200 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main area: list + detail */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 flex-1 min-h-0">

        {/* Lista de chamados */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-700 flex items-center gap-2">
              <Activity className="w-4 h-4 text-red-500" />
              Chamados Ativos ({ativos.length})
            </h2>
            <Button size="sm" onClick={() => setNovoChamadoOpen(true)}
              className="h-8 bg-red-600 hover:bg-red-700 text-white text-xs gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Novo S.O.S
            </Button>
          </div>

          <div className="space-y-2">
            {ativos.map((c) => {
              const cfg = STATUS_CONFIG[c.status];
              const isSelected = selecionado.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelecionado(c)}
                  data-testid={`card-sos-${c.id}`}
                  className={`p-3 rounded-xl border cursor-pointer transition-all duration-150 ${
                    isSelected
                      ? "border-red-400 bg-red-50 shadow-sm shadow-red-100"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 mt-0.5 ${
                        c.status === "aguardando" ? "animate-pulse " : ""
                      }${cfg.dot}`} />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-slate-800">{c.placa}</span>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs text-slate-500">{c.empresa}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{c.problema}</p>
                      </div>
                    </div>
                    <ChevronRight className={`w-4 h-4 flex-shrink-0 mt-0.5 ${isSelected ? "text-red-500" : "text-slate-300"}`} />
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${cfg.bg} ${cfg.color}`}>
                      {cfg.label}
                    </span>
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {c.abertura}
                    </span>
                    {c.socorrista && (
                      <span className="text-xs text-slate-400 flex items-center gap-1 ml-auto">
                        <User className="w-3 h-3" /> {c.socorrista.split(" ")[0]}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {concluidos.length > 0 && (
            <>
              <h2 className="text-sm font-bold text-slate-500 flex items-center gap-2 pt-1">
                <CheckCircle2 className="w-4 h-4 text-green-500" />
                Concluídos hoje ({concluidos.length})
              </h2>
              <div className="space-y-2">
                {concluidos.map((c) => {
                  const isSelected = selecionado.id === c.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setSelecionado(c)}
                      data-testid={`card-sos-concluido-${c.id}`}
                      className={`p-3 rounded-xl border cursor-pointer transition-all duration-150 opacity-70 ${
                        isSelected
                          ? "border-green-400 bg-green-50 opacity-100"
                          : "border-slate-200 bg-white hover:opacity-100"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-green-500" />
                          <span className="font-bold text-sm text-slate-700">{c.placa}</span>
                          <span className="text-xs text-slate-400">{c.empresa}</span>
                        </div>
                        <span className="text-xs text-green-600 bg-green-100 px-2 py-0.5 rounded-full border border-green-200 font-medium">Concluído</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Detalhe do chamado selecionado */}
        <div className="lg:col-span-3">
          <Card className="h-full border-slate-200 shadow-sm">
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg text-slate-800">{selecionado.placa}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${STATUS_CONFIG[selecionado.status].bg} ${STATUS_CONFIG[selecionado.status].color}`}>
                      {STATUS_CONFIG[selecionado.status].label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{selecionado.conjunto} · {selecionado.empresa} · {selecionado.id}</p>
                </div>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-400 hover:text-slate-600">
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">

              {/* Localização e problema */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs text-slate-400 uppercase tracking-wide font-medium">Localização</p>
                      <p className="text-sm text-slate-700 font-medium">{selecionado.km}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs text-slate-400 uppercase tracking-wide font-medium">Problema</p>
                      <p className="text-sm text-slate-700">{selecionado.problema}</p>
                    </div>
                  </div>
                  {selecionado.socorrista && (
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-slate-400 uppercase tracking-wide font-medium">Socorrista</p>
                        <p className="text-sm text-slate-700 font-medium">{selecionado.socorrista}</p>
                        {selecionado.telefone && (
                          <p className="text-xs text-slate-500">{selecionado.telefone}</p>
                        )}
                      </div>
                    </div>
                  )}
                  {!selecionado.socorrista && (
                    <Button size="sm" className="h-8 w-full bg-orange-500 hover:bg-orange-600 text-white text-xs gap-1.5">
                      <User className="w-3.5 h-3.5" />
                      Atribuir Socorrista
                    </Button>
                  )}
                </div>

                {/* Mapa placeholder */}
                <MapPlaceholder status={selecionado.status} />
              </div>

              {/* Timeline */}
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wide font-medium mb-3 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Timeline do atendimento
                </p>
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                  <Timeline chamado={selecionado} />
                </div>
              </div>

              {/* Cronômetro ao vivo se ativo */}
              {selecionado.status !== "concluido" && selecionado.status !== "aguardando" && (
                <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    <span className="text-xs text-amber-700 font-medium">Chamado em andamento</span>
                  </div>
                  <span className="text-sm font-mono font-bold text-amber-700">{formatTempo(tempoAtivo + 4200)}</span>
                </div>
              )}

            </CardContent>
          </Card>
        </div>
      </div>

      <NovoChamadoDialog open={novoChamadoOpen} onClose={() => setNovoChamadoOpen(false)} />
    </div>
  );
}
