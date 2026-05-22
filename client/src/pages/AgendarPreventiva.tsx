import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, PlayCircle, CalendarClock, Wrench, XCircle, CheckCircle2, ChevronLeft, PlusCircle, ArrowLeft } from "lucide-react";
import type { Veiculo, AgendamentoPreventiva } from "@shared/schema";
import type { PreventivaChecklist } from "@shared/schema";

const INTERVALOS = ["20", "40", "60", "80"] as const;
const SEM_TRANSPORTADORA = "__nenhuma__";

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  "Agendada":     { label: "Agendada",     color: "bg-blue-100 text-blue-700 border-blue-200" },
  "Em Execução":  { label: "Em Execução",  color: "bg-amber-100 text-amber-700 border-amber-200" },
  "Em Qualidade": { label: "Em Qualidade", color: "bg-violet-100 text-violet-700 border-violet-200" },
  "Concluída":    { label: "Concluída",    color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  "Cancelada":    { label: "Cancelada",    color: "bg-slate-100 text-slate-600 border-slate-200" },
};

function useChecklistCount(intervalo: string, tipoConjunto: string) {
  const tipo = intervalo;
  const tc = tipoConjunto.toLowerCase();
  const { data = [] } = useQuery<PreventivaChecklist[]>({
    queryKey: ["/api/preventiva-checklist", tipo, tc],
    queryFn: async () => {
      if (!tipo || !tc) return [];
      const res = await fetch(`/api/preventiva-checklist?tipo=${tipo}&tipoConjunto=${tc}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!tipo && !!tc,
  });
  return data.filter(i => i.ativo).length;
}

function IntervalCard({
  intervalo,
  tipoConjunto,
  selected,
  onSelect,
}: {
  intervalo: string;
  tipoConjunto: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const count = useChecklistCount(intervalo, tipoConjunto);
  return (
    <button
      type="button"
      data-testid={`card-intervalo-${intervalo}`}
      onClick={onSelect}
      className={`flex flex-col items-center gap-1 p-4 rounded-xl border-2 transition-all w-full ${
        selected
          ? "border-primary bg-primary/5 shadow-md"
          : "border-slate-200 bg-white hover:border-primary/50"
      }`}
    >
      <span className="text-2xl font-black text-slate-900">{intervalo}k</span>
      <span className="text-xs text-slate-500">{count > 0 ? `${count} itens` : "sem itens"}</span>
    </button>
  );
}

function formatPlaca(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);
}

function PlacaSelect({
  label,
  value,
  onChange,
  veiculos,
  required,
  testId,
  onNovaPlaca,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  veiculos: Veiculo[];
  required?: boolean;
  testId?: string;
  onNovaPlaca?: () => void;
}) {
  const matched = veiculos.find(v => v.placa === value.toUpperCase());

  function handleChange(raw: string) {
    onChange(raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7));
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label>
          {label}
          {!required && <span className="text-slate-400 font-normal ml-1">(opcional)</span>}
        </Label>
        {onNovaPlaca && (
          <button
            type="button"
            onClick={onNovaPlaca}
            className="text-xs text-primary hover:underline flex items-center gap-1"
            data-testid="button-nova-placa-inline"
          >
            <PlusCircle className="h-3 w-3" />
            Nova placa
          </button>
        )}
      </div>
      {veiculos.length > 0 ? (
        <div className="space-y-1">
          <Select value={value} onValueChange={onChange}>
            <SelectTrigger data-testid={testId}>
              <SelectValue placeholder="Selecione a placa" />
            </SelectTrigger>
            <SelectContent>
              {veiculos.map(v => (
                <SelectItem key={v.id} value={v.placa}>
                  {v.placa} — {v.empresa}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            placeholder="Ou digite a placa manualmente"
            value={value}
            onChange={e => handleChange(e.target.value)}
            className="font-mono uppercase text-sm"
            data-testid={`${testId}-manual`}
          />
        </div>
      ) : (
        <Input
          data-testid={testId}
          value={value}
          onChange={e => handleChange(e.target.value)}
          placeholder="Ex: ABC1234"
          className="uppercase font-mono"
        />
      )}
      {value && matched && (
        <p className="text-xs text-emerald-600">✓ Placa cadastrada — {matched.empresa}</p>
      )}
      {value && !matched && value.length >= 7 && (
        <p className="text-xs text-amber-600">Placa não cadastrada — será registrada automaticamente</p>
      )}
    </div>
  );
}

function NovaPlacaDialog({
  open,
  onClose,
  empresaPreSelecionada,
  transportadoraPreSelecionada,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  empresaPreSelecionada: string;
  transportadoraPreSelecionada: string;
  onSuccess: () => void;
}) {
  const { toast } = useToast();
  const [placa, setPlaca] = useState("");

  const createMutation = useMutation({
    mutationFn: (data: object) => apiRequest("POST", "/api/veiculos", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/veiculos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/veiculos/todos"] });
      toast({ title: "Placa cadastrada com sucesso!" });
      setPlaca("");
      onSuccess();
      onClose();
    },
    onError: (err: Error) => {
      toast({ title: "Erro ao cadastrar placa", description: err.message, variant: "destructive" });
    },
  });

  function handleSave() {
    const p = placa.trim().toUpperCase();
    if (!p) {
      toast({ title: "Informe a placa", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      placa: p,
      tipo: "Conjunto",
      empresa: empresaPreSelecionada,
      transportadora: transportadoraPreSelecionada || "",
      ativo: true,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Cadastrar Nova Placa</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-1">
            <Label>Empresa</Label>
            <p className="text-sm font-semibold text-slate-700">{empresaPreSelecionada || "—"}</p>
          </div>
          {transportadoraPreSelecionada && (
            <div className="space-y-1">
              <Label>Transportadora</Label>
              <p className="text-sm font-semibold text-slate-700">{transportadoraPreSelecionada}</p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Placa (Mercosul)</Label>
            <Input
              data-testid="input-nova-placa-rapida"
              value={placa}
              onChange={e => setPlaca(formatPlaca(e.target.value))}
              placeholder="ABC1D23"
              maxLength={7}
              className="font-mono uppercase"
              autoFocus
            />
            <p className="text-xs text-slate-500">Formato: ABC1234 ou ABC1D23</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onClose}>Cancelar</Button>
            <Button className="flex-1" onClick={handleSave} disabled={createMutation.isPending} data-testid="button-salvar-nova-placa-rapida">
              {createMutation.isPending ? "Salvando..." : "Cadastrar"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AgendarPreventiva() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [novaPlacaDialogOpen, setNovaPlacaDialogOpen] = useState(false);

  const [placaSelecionada, setPlacaSelecionada] = useState("");
  const [placa2, setPlaca2] = useState("");
  const [placa3, setPlaca3] = useState("");
  const [nomeConjunto, setNomeConjunto] = useState("");
  const [empresaFiltro, setEmpresaFiltro] = useState("");
  const [transportadoraFiltro, setTransportadoraFiltro] = useState("");
  const [tipoConjunto, setTipoConjunto] = useState("");
  const [intervalo, setIntervalo] = useState("");
  const [dataAgendada, setDataAgendada] = useState("");
  const [horaAgendada, setHoraAgendada] = useState("");
  const [comTermac, setComTermac] = useState(false);

  const { data: veiculos = [] } = useQuery<Veiculo[]>({
    queryKey: ["/api/veiculos"],
  });

  const { data: empresas = [] } = useQuery<{ id: number; nome: string }[]>({
    queryKey: ["/api/empresas"],
  });

  const { data: transportadoras = [] } = useQuery<{ id: number; nome: string }[]>({
    queryKey: ["/api/transportadoras"],
  });

  const { data: agendamentos = [], isLoading } = useQuery<AgendamentoPreventiva[]>({
    queryKey: ["/api/agendamentos-preventiva"],
  });

  const veiculosFiltrados = useMemo(() => {
    return veiculos.filter(v => {
      if (empresaFiltro && v.empresa !== empresaFiltro) return false;
      if (transportadoraFiltro && transportadoraFiltro !== SEM_TRANSPORTADORA) {
        if (v.transportadora !== transportadoraFiltro) return false;
      }
      return v.ativo;
    });
  }, [veiculos, empresaFiltro, transportadoraFiltro]);

  const transportadorasDaEmpresa = useMemo(() => {
    if (!empresaFiltro) return transportadoras;
    const nomes = new Set(
      veiculos
        .filter(v => v.empresa === empresaFiltro && v.transportadora)
        .map(v => v.transportadora)
    );
    return transportadoras.filter(t => nomes.has(t.nome));
  }, [empresaFiltro, veiculos, transportadoras]);

  const createMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => apiRequest("POST", "/api/agendamentos-preventiva", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva"] });
      toast({ title: "Agendamento criado com sucesso!" });
      closeDialog();
    },
    onError: (err: Error) => {
      toast({ title: "Erro ao criar agendamento", description: err.message, variant: "destructive" });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest("PATCH", `/api/agendamentos-preventiva/${id}/status`, { status: "Cancelada" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agendamentos-preventiva"] });
      toast({ title: "Agendamento cancelado" });
    },
  });

  function openDialog() {
    setPlacaSelecionada("");
    setPlaca2("");
    setPlaca3("");
    setNomeConjunto("");
    setEmpresaFiltro("");
    setTransportadoraFiltro("");
    setTipoConjunto("");
    setIntervalo("");
    setDataAgendada("");
    setHoraAgendada("");
    setComTermac(false);
    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
  }

  function handleSubmit() {
    if (!placaSelecionada.trim()) {
      toast({ title: "Informe a placa principal", variant: "destructive" });
      return;
    }
    if (!nomeConjunto.trim()) {
      toast({ title: "Informe o nome do conjunto", variant: "destructive" });
      return;
    }
    if (!tipoConjunto) {
      toast({ title: "Selecione o tipo de conjunto (Bitrem ou Tritrem)", variant: "destructive" });
      return;
    }
    if (!intervalo) {
      toast({ title: "Selecione o intervalo", variant: "destructive" });
      return;
    }
    if (!dataAgendada || !horaAgendada) {
      toast({ title: "Informe data e hora", variant: "destructive" });
      return;
    }
    if (!empresaFiltro) {
      toast({ title: "Selecione a empresa", variant: "destructive" });
      return;
    }

    const transportadoraFinal = transportadoraFiltro && transportadoraFiltro !== SEM_TRANSPORTADORA
      ? transportadoraFiltro
      : "";

    const payload: Record<string, unknown> = {
      placa: placaSelecionada.trim().toUpperCase(),
      placa2: placa2.trim() ? placa2.trim().toUpperCase() : null,
      placa3: placa3.trim() ? placa3.trim().toUpperCase() : null,
      nomeConjunto: nomeConjunto.trim(),
      tipoConjunto: tipoConjunto.toLowerCase(),
      empresa: empresaFiltro,
      transportadora: transportadoraFinal,
      comTermac,
      intervalo,
      dataAgendada,
      horaAgendada,
      status: "Agendada",
    };

    createMutation.mutate(payload);
  }

  function handleIniciar(ag: AgendamentoPreventiva) {
    setLocation(`/preventiva/${ag.id}/execucao`);
  }

  function handleContinuar(ag: AgendamentoPreventiva) {
    if (ag.status === "Em Qualidade") {
      setLocation(`/preventiva/${ag.id}/qualidade`);
    } else if (ag.status === "Em Execução") {
      setLocation(`/preventiva/${ag.id}/execucao`);
    }
  }

  const activeAgendamentos = agendamentos.filter(a => a.status !== "Concluída" && a.status !== "Cancelada");
  const doneAgendamentos = agendamentos.filter(a => a.status === "Concluída" || a.status === "Cancelada");

  function placasDoAgendamento(ag: AgendamentoPreventiva): string {
    return [ag.placa, ag.placa2, ag.placa3].filter(Boolean).join(" / ");
  }

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Green branded header */}
      <header className="bg-gradient-to-r from-[#155730] to-[#1e7d44] text-white shadow-xl">
        <div className="px-4 sm:px-8">
          <div className="flex items-center justify-between h-20">
            {/* Logo in white container + back link */}
            <div className="flex items-center gap-5">
              <div className="bg-white rounded-xl px-3 py-2 shadow-md flex items-center justify-center">
                <img
                  src="/images/logo-atruck.png"
                  alt="ATruck"
                  className="h-8 object-contain"
                />
              </div>
              <div className="w-px h-10 bg-white/20" />
              <button
                onClick={() => setLocation("/preventiva")}
                data-testid="button-voltar"
                className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg px-3 py-1.5 text-white/90 hover:text-white text-sm font-medium transition-all"
              >
                <ArrowLeft className="h-4 w-4" />
                Painel Preventiva
              </button>
            </div>
            {/* Title center */}
            <div className="hidden sm:flex flex-col items-center">
              <h1 className="text-xl font-bold tracking-wide">Agendamentos de Preventiva</h1>
              <p className="text-white/60 text-xs mt-0.5">Agende e acompanhe manutenções preventivas da frota</p>
            </div>
            {/* Action */}
            <Button
              onClick={openDialog}
              data-testid="button-novo-agendamento"
              className="bg-white text-[#155730] hover:bg-green-50 font-bold shadow-md border-0 h-10"
            >
              <Plus className="h-4 w-4 mr-2" />
              Novo Agendamento
            </Button>
          </div>
        </div>
      </header>

    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">

      <Card className="shadow-md border border-slate-200 overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-amber-400 to-orange-400" />
        <CardHeader className="pb-3 pt-4 bg-white border-b border-slate-100">
          <CardTitle className="text-base flex items-center gap-2">
            <div className="bg-amber-100 p-1.5 rounded-lg">
              <CalendarClock className="h-4 w-4 text-amber-600" />
            </div>
            <span className="font-bold text-slate-800">Em andamento / Agendados</span>
            <Badge className="bg-amber-100 text-amber-700 border-amber-200 font-bold">{activeAgendamentos.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-slate-500">Carregando...</div>
          ) : activeAgendamentos.length === 0 ? (
            <div className="p-8 text-center">
              <CalendarClock className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">Nenhum agendamento ativo</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={openDialog}>
                Criar agendamento
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow className="border-slate-200">
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Placas</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Conjunto</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Empresa</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Intervalo</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Agendado para</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Termac</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</TableHead>
                  <TableHead className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeAgendamentos.map(ag => {
                  const cfg = STATUS_CONFIG[ag.status] || STATUS_CONFIG["Agendada"];
                  return (
                    <TableRow key={ag.id} data-testid={`row-agendamento-${ag.id}`}>
                      <TableCell className="font-mono font-bold text-sm">
                        {placasDoAgendamento(ag)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          {ag.nomeConjunto && <span className="text-sm font-medium text-slate-800">{ag.nomeConjunto}</span>}
                          <Badge variant="outline" className={ag.tipoConjunto === "tritrem" ? "border-violet-300 text-violet-700 w-fit" : "border-blue-300 text-blue-700 w-fit"}>
                            {ag.tipoConjunto === "tritrem" ? "Tritrem" : "Bitrem"}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-slate-700">{ag.empresa}</TableCell>
                      <TableCell>
                        <span className="font-bold text-slate-800">{ag.intervalo}k</span>
                      </TableCell>
                      <TableCell className="text-slate-600 text-sm">
                        {ag.dataAgendada} às {ag.horaAgendada}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={ag.comTermac
                            ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                            : "bg-slate-50 text-slate-500 border-slate-200"}
                        >
                          {ag.comTermac ? "COM TERMAC" : "SEM TERMAC"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={`${cfg.color} border`} variant="outline">
                          {cfg.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {ag.status === "Agendada" && (
                            <Button size="sm" onClick={() => handleIniciar(ag)} data-testid={`button-iniciar-${ag.id}`}>
                              <PlayCircle className="h-3.5 w-3.5 mr-1" />
                              Iniciar
                            </Button>
                          )}
                          {(ag.status === "Em Execução" || ag.status === "Em Qualidade") && (
                            <Button size="sm" variant="outline" onClick={() => handleContinuar(ag)} data-testid={`button-continuar-${ag.id}`}>
                              <Wrench className="h-3.5 w-3.5 mr-1" />
                              Continuar
                            </Button>
                          )}
                          {ag.status === "Agendada" && (
                            <Button size="sm" variant="ghost" onClick={() => cancelMutation.mutate(ag.id)} data-testid={`button-cancelar-${ag.id}`}>
                              <XCircle className="h-3.5 w-3.5 text-red-500" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {doneAgendamentos.length > 0 && (
        <Card className="shadow-md border border-slate-200 overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-emerald-400 to-teal-400" />
          <CardHeader className="pb-3 pt-4 bg-white border-b border-slate-100">
            <CardTitle className="text-base flex items-center gap-2">
              <div className="bg-emerald-100 p-1.5 rounded-lg">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <span className="font-bold text-slate-800">Histórico</span>
              <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 font-bold">{doneAgendamentos.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow className="border-slate-200">
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Placas</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Conjunto</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Empresa</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Intervalo</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Agendado para</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {doneAgendamentos.map(ag => {
                  const cfg = STATUS_CONFIG[ag.status] || STATUS_CONFIG["Concluída"];
                  return (
                    <TableRow key={ag.id} className="opacity-70" data-testid={`row-historico-${ag.id}`}>
                      <TableCell className="font-mono font-bold text-sm">{placasDoAgendamento(ag)}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{ag.tipoConjunto === "tritrem" ? "Tritrem" : "Bitrem"}</Badge>
                      </TableCell>
                      <TableCell className="text-slate-700">{ag.empresa}</TableCell>
                      <TableCell><span className="font-bold">{ag.intervalo}k</span></TableCell>
                      <TableCell className="text-slate-600 text-sm">{ag.dataAgendada} às {ag.horaAgendada}</TableCell>
                      <TableCell>
                        <Badge className={`${cfg.color} border`} variant="outline">{cfg.label}</Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Main scheduling dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Novo Agendamento de Preventiva</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">

            {/* Step 1: Empresa */}
            <div className="space-y-1.5">
              <Label>Empresa <span className="text-red-500">*</span></Label>
              <Select value={empresaFiltro} onValueChange={v => {
                setEmpresaFiltro(v);
                setTransportadoraFiltro("");
                setPlacaSelecionada("");
                setPlaca2("");
                setPlaca3("");
              }}>
                <SelectTrigger data-testid="select-empresa-agendamento">
                  <SelectValue placeholder="Selecione a empresa" />
                </SelectTrigger>
                <SelectContent>
                  {empresas.map(e => (
                    <SelectItem key={e.id} value={e.nome}>{e.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Step 2: Transportadora (after empresa) */}
            {empresaFiltro && (
              <div className="space-y-1.5">
                <Label>Transportadora</Label>
                <Select
                  value={transportadoraFiltro || SEM_TRANSPORTADORA}
                  onValueChange={v => {
                    setTransportadoraFiltro(v);
                    setPlacaSelecionada("");
                    setPlaca2("");
                    setPlaca3("");
                  }}
                >
                  <SelectTrigger data-testid="select-transportadora-agendamento">
                    <SelectValue placeholder="Selecione a transportadora (opcional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SEM_TRANSPORTADORA}>Todas / Nenhuma</SelectItem>
                    {transportadorasDaEmpresa.map(t => (
                      <SelectItem key={t.id} value={t.nome}>{t.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {veiculosFiltrados.length > 0 && (
                  <p className="text-xs text-slate-500">{veiculosFiltrados.length} placa(s) disponível(eis) para esta seleção</p>
                )}
              </div>
            )}

            {empresaFiltro && (
              <>
                <div className="space-y-1.5">
                  <Label>Nome do Conjunto</Label>
                  <Input
                    data-testid="input-nome-conjunto"
                    placeholder="Ex: TIGRE, Conjunto 01"
                    value={nomeConjunto}
                    onChange={e => setNomeConjunto(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Tipo de Conjunto</Label>
                  <Select value={tipoConjunto} onValueChange={setTipoConjunto}>
                    <SelectTrigger data-testid="select-tipo-conjunto">
                      <SelectValue placeholder="Selecione Bitrem ou Tritrem" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bitrem">Bitrem</SelectItem>
                      <SelectItem value="tritrem">Tritrem</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {tipoConjunto && (
                  <>
                    <div className="space-y-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                        Placas do Conjunto
                      </p>
                      <PlacaSelect
                        label="Placa 1"
                        value={placaSelecionada}
                        onChange={setPlacaSelecionada}
                        veiculos={veiculosFiltrados}
                        required
                        testId="select-placa-1"
                        onNovaPlaca={() => setNovaPlacaDialogOpen(true)}
                      />
                      <PlacaSelect
                        label="Placa 2"
                        value={placa2}
                        onChange={setPlaca2}
                        veiculos={veiculosFiltrados}
                        testId="select-placa-2"
                      />
                      {tipoConjunto === "tritrem" && (
                        <PlacaSelect
                          label="Placa 3"
                          value={placa3}
                          onChange={setPlaca3}
                          veiculos={veiculosFiltrados}
                          testId="select-placa-3"
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <Checkbox
                        id="com-termac"
                        data-testid="checkbox-com-termac"
                        checked={comTermac}
                        onCheckedChange={v => setComTermac(v === true)}
                      />
                      <div>
                        <Label htmlFor="com-termac" className="cursor-pointer font-semibold">
                          COM TERMAC
                        </Label>
                        <p className="text-xs text-slate-500">Marque se este conjunto possui Termac</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>Intervalo de Revisão</Label>
                      <div className="grid grid-cols-4 gap-2">
                        {INTERVALOS.map(inv => (
                          <IntervalCard
                            key={inv}
                            intervalo={inv}
                            tipoConjunto={tipoConjunto}
                            selected={intervalo === inv}
                            onSelect={() => setIntervalo(inv)}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Data</Label>
                        <Input
                          type="date"
                          data-testid="input-data"
                          value={dataAgendada}
                          onChange={e => setDataAgendada(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Hora</Label>
                        <Input
                          type="time"
                          data-testid="input-hora"
                          value={horaAgendada}
                          onChange={e => setHoraAgendada(e.target.value)}
                        />
                      </div>
                    </div>
                  </>
                )}
              </>
            )}

            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1" onClick={closeDialog}>Cancelar</Button>
              <Button
                className="flex-1"
                onClick={handleSubmit}
                disabled={createMutation.isPending}
                data-testid="button-criar-agendamento"
              >
                {createMutation.isPending ? "Criando..." : "Criar Agendamento"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick new plate dialog */}
      <NovaPlacaDialog
        open={novaPlacaDialogOpen}
        onClose={() => setNovaPlacaDialogOpen(false)}
        empresaPreSelecionada={empresaFiltro}
        transportadoraPreSelecionada={
          transportadoraFiltro && transportadoraFiltro !== SEM_TRANSPORTADORA
            ? transportadoraFiltro
            : ""
        }
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["/api/veiculos"] });
        }}
      />
    </div>
    </div>
  );
}
