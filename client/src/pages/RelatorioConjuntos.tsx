import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Truck, Wrench, Shield, Calendar, RefreshCcw, ChevronRight,
  Building2, FileSpreadsheet, AlertCircle, CheckCircle2, Clock,
  Layers, ArrowRight,
} from "lucide-react";
import { fetchAllOS, OS } from "@/lib/osApi";
import type { AgendamentoPreventiva, Conjunto } from "@shared/schema";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "@/hooks/use-toast";

// ─── helpers ────────────────────────────────────────────────────────────────

function statusBadgeCorretiva(status: string) {
  const map: Record<string, string> = {
    aberta: "bg-blue-100 text-blue-700",
    em_manutencao: "bg-amber-100 text-amber-700",
    em_qualidade: "bg-purple-100 text-purple-700",
    concluida: "bg-emerald-100 text-emerald-700",
    cancelada: "bg-red-100 text-red-700",
  };
  const label: Record<string, string> = {
    aberta: "Aberta",
    em_manutencao: "Em Manutenção",
    em_qualidade: "Em Qualidade",
    concluida: "Concluída",
    cancelada: "Cancelada",
  };
  return { cls: map[status] ?? "bg-slate-100 text-slate-700", txt: label[status] ?? status };
}

function statusBadgePreventiva(status: string) {
  const map: Record<string, string> = {
    Agendada: "bg-blue-100 text-blue-700",
    "Em Execução": "bg-amber-100 text-amber-700",
    "Em Qualidade": "bg-purple-100 text-purple-700",
    Concluída: "bg-emerald-100 text-emerald-700",
    Cancelada: "bg-red-100 text-red-700",
  };
  return { cls: map[status] ?? "bg-slate-100 text-slate-700", txt: status };
}

function fmtDate(d: string | number | null | undefined): string {
  if (!d) return "—";
  try {
    const dt = typeof d === "number" ? new Date(d) : parseISO(String(d));
    return format(dt, "dd/MM/yyyy", { locale: ptBR });
  } catch {
    return "—";
  }
}

// ─── Detalhe do conjunto ─────────────────────────────────────────────────────

type ConjuntoData = {
  conjunto: Conjunto & { nomeConjunto?: string | null };
  corretivas: OS[];
  preventivas: AgendamentoPreventiva[];
};

function DetalheConjunto({ data, onClose }: { data: ConjuntoData; onClose: () => void }) {
  const { conjunto, corretivas, preventivas } = data;
  const placas = [conjunto.placa1, conjunto.placa2, conjunto.placa3].filter(Boolean) as string[];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 flex-wrap">
            <Layers className="w-5 h-5 text-emerald-600" />
            <span>{conjunto.nomeConjunto || `Conjunto ${conjunto.placa1}`}</span>
            <div className="flex gap-1 flex-wrap">
              {placas.map(p => (
                <Badge key={p} className="bg-slate-800 text-white font-mono text-xs">{p}</Badge>
              ))}
            </div>
            <Badge variant="outline" className="capitalize">{conjunto.tipoConjunto}</Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-2">
          <div>
            <p className="text-xs text-slate-500 uppercase font-semibold">Empresa</p>
            <p className="text-sm font-medium">{conjunto.empresa || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase font-semibold">Transportadora</p>
            <p className="text-sm font-medium">{conjunto.transportadora || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase font-semibold">Tipo</p>
            <p className="text-sm font-medium capitalize">{conjunto.tipoConjunto}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pb-2">
          <Card className="border-l-4 border-l-amber-400 bg-amber-50/50">
            <CardContent className="pt-4 pb-3">
              <p className="text-2xl font-black text-amber-700">{corretivas.length}</p>
              <p className="text-xs text-amber-600 font-semibold uppercase">OS Corretivas</p>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-emerald-400 bg-emerald-50/50">
            <CardContent className="pt-4 pb-3">
              <p className="text-2xl font-black text-emerald-700">{preventivas.length}</p>
              <p className="text-xs text-emerald-600 font-semibold uppercase">Preventivas</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="corretiva">
          <TabsList className="w-full">
            <TabsTrigger value="corretiva" className="flex-1 gap-2">
              <Wrench className="w-4 h-4" /> Corretivas ({corretivas.length})
            </TabsTrigger>
            <TabsTrigger value="preventiva" className="flex-1 gap-2">
              <Shield className="w-4 h-4" /> Preventivas ({preventivas.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="corretiva">
            {corretivas.length === 0 ? (
              <div className="text-center py-10 text-slate-400">
                <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Nenhuma OS corretiva registrada.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nº OS</TableHead>
                    <TableHead>Data Abertura</TableHead>
                    <TableHead>Empresa</TableHead>
                    <TableHead>Responsável</TableHead>
                    <TableHead>Itens</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {corretivas.map(os => {
                    const { cls, txt } = statusBadgeCorretiva(os.status);
                    return (
                      <TableRow key={os.id} data-testid={`row-corretiva-${os.id}`}>
                        <TableCell className="font-mono text-xs font-bold text-slate-600">#{os.id}</TableCell>
                        <TableCell className="text-sm">{fmtDate(os.dataCriacao)}</TableCell>
                        <TableCell className="text-sm">{os.empresa || "—"}</TableCell>
                        <TableCell className="text-sm">{os.responsavelManutencaoNome || "—"}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant="secondary">{os.itens?.length ?? 0}</Badge>
                        </TableCell>
                        <TableCell>
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${cls}`}>{txt}</span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </TabsContent>

          <TabsContent value="preventiva">
            {preventivas.length === 0 ? (
              <div className="text-center py-10 text-slate-400">
                <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Nenhuma preventiva registrada.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data Agendada</TableHead>
                    <TableHead>Intervalo</TableHead>
                    <TableHead>Empresa</TableHead>
                    <TableHead>Com TERMAC</TableHead>
                    <TableHead>Responsável Qualidade</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preventivas.map(ag => {
                    const { cls, txt } = statusBadgePreventiva(ag.status);
                    return (
                      <TableRow key={ag.id} data-testid={`row-preventiva-${ag.id}`}>
                        <TableCell className="text-sm">{fmtDate(ag.dataAgendada)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono">{ag.intervalo}</Badge>
                        </TableCell>
                        <TableCell className="text-sm">{ag.empresa || "—"}</TableCell>
                        <TableCell>
                          {ag.comTermac
                            ? <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            : <span className="text-slate-300">—</span>}
                        </TableCell>
                        <TableCell className="text-sm">{ag.qualidadePorNome || "—"}</TableCell>
                        <TableCell>
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${cls}`}>{txt}</span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

// ─── Card de conjunto ────────────────────────────────────────────────────────

function ConjuntoCard({
  data,
  onClick,
}: {
  data: ConjuntoData;
  onClick: () => void;
}) {
  const { conjunto, corretivas, preventivas } = data;
  const placas = [conjunto.placa1, conjunto.placa2, conjunto.placa3].filter(Boolean) as string[];
  const ultimaCorretiva = corretivas.sort((a, b) =>
    new Date(b.dataCriacao).getTime() - new Date(a.dataCriacao).getTime())[0];
  const ultimaPreventiva = preventivas.sort((a, b) =>
    new Date(b.dataAgendada ?? 0).getTime() - new Date(a.dataAgendada ?? 0).getTime())[0];
  const emAberto = corretivas.filter(os => os.status !== "concluida" && os.status !== "cancelada").length;

  return (
    <Card
      className="cursor-pointer border border-border/60 hover:border-primary/40 hover:shadow-md transition-all duration-200 bg-white group"
      onClick={onClick}
      data-testid={`card-conjunto-${conjunto.id}`}
    >
      <CardContent className="p-5 flex flex-col gap-3">
        {/* Header: placas + tipo */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap gap-1">
              {placas.map((p, i) => (
                <Badge
                  key={p}
                  className={`font-mono text-[11px] px-2 py-0.5 ${i === 0 ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-700"}`}
                >
                  {p}
                </Badge>
              ))}
            </div>
            <span className="text-xs text-slate-500 capitalize">
              {conjunto.tipoConjunto} · {placas.length} SR{placas.length > 1 ? "s" : ""}
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-primary transition-colors shrink-0 mt-1" />
        </div>

        {/* Empresa + transportadora */}
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <Building2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          <span className="font-medium">{conjunto.empresa || "—"}</span>
          {conjunto.transportadora && (
            <>
              <ArrowRight className="w-3 h-3 text-slate-300" />
              <span className="text-slate-400">{conjunto.transportadora}</span>
            </>
          )}
        </div>

        {/* Contadores */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-amber-50 rounded-lg p-2.5 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-amber-500 shrink-0" />
            <div>
              <p className="text-lg font-black text-amber-700 leading-none">{corretivas.length}</p>
              <p className="text-[10px] text-amber-500 font-semibold uppercase">Corretivas</p>
            </div>
          </div>
          <div className="bg-emerald-50 rounded-lg p-2.5 flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
            <div>
              <p className="text-lg font-black text-emerald-700 leading-none">{preventivas.length}</p>
              <p className="text-[10px] text-emerald-500 font-semibold uppercase">Preventivas</p>
            </div>
          </div>
        </div>

        {/* Última atividade + pendentes */}
        <div className="border-t border-slate-100 pt-2 flex flex-col gap-1">
          {ultimaCorretiva && (
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Clock className="w-3.5 h-3.5 text-slate-300" />
              <span>Última corretiva: <span className="font-semibold text-slate-700">{fmtDate(ultimaCorretiva.dataCriacao)}</span></span>
            </div>
          )}
          {ultimaPreventiva && (
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Calendar className="w-3.5 h-3.5 text-slate-300" />
              <span>Última preventiva: <span className="font-semibold text-slate-700">{fmtDate(ultimaPreventiva.dataAgendada)}</span></span>
            </div>
          )}
          {emAberto > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span className="text-xs font-semibold text-amber-600">{emAberto} OS em aberto</span>
            </div>
          )}
          {emAberto === 0 && corretivas.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-xs text-emerald-600 font-semibold">Todas OS concluídas</span>
            </div>
          )}
          {corretivas.length === 0 && preventivas.length === 0 && (
            <span className="text-xs text-slate-400 italic">Sem histórico registrado</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Exportar CSV ────────────────────────────────────────────────────────────

function exportCSV(conjuntosData: ConjuntoData[]) {
  const rows: string[] = [
    ["Placa 1","Placa 2","Placa 3","Tipo","Empresa","Transportadora","Total Corretivas","OS Abertas","Total Preventivas","Última Corretiva","Última Preventiva"].join(",")
  ];
  conjuntosData.forEach(({ conjunto, corretivas, preventivas }) => {
    const emAberto = corretivas.filter(os => os.status !== "concluida" && os.status !== "cancelada").length;
    const ult = corretivas.sort((a,b) => new Date(b.dataCriacao).getTime() - new Date(a.dataCriacao).getTime())[0];
    const ultP = preventivas.sort((a,b) => new Date(b.dataAgendada??0).getTime() - new Date(a.dataAgendada??0).getTime())[0];
    rows.push([
      conjunto.placa1, conjunto.placa2, conjunto.placa3 ?? "",
      conjunto.tipoConjunto, conjunto.empresa, conjunto.transportadora,
      corretivas.length, emAberto, preventivas.length,
      ult ? fmtDate(ult.dataCriacao) : "—",
      ultP ? fmtDate(ultP.dataAgendada) : "—",
    ].join(","));
  });
  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `atruck_relatorio_conjuntos_${format(new Date(), "dd-MM-yyyy")}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  toast({ title: "CSV exportado com sucesso" });
}

// ─── Página principal ────────────────────────────────────────────────────────

export default function RelatorioConjuntos() {
  const [empresaFilter, setEmpresaFilter] = useState("all");
  const [tipoFilter, setTipoFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ConjuntoData | null>(null);

  const { data: conjuntos = [], isLoading: loadingConj } = useQuery<(Conjunto & { nomeConjunto?: string | null })[]>({
    queryKey: ["/api/conjuntos"],
  });

  const { data: osList = [], isLoading: loadingOS } = useQuery<OS[]>({
    queryKey: ["os"],
    queryFn: fetchAllOS,
  });

  const { data: agendamentos = [], isLoading: loadingAg } = useQuery<AgendamentoPreventiva[]>({
    queryKey: ["/api/agendamentos-preventiva"],
  });

  const isLoading = loadingConj || loadingOS || loadingAg;

  const conjuntosData: ConjuntoData[] = useMemo(() => {
    return conjuntos.filter(c => c.ativo).map(c => {
      const plates = [c.placa1, c.placa2, c.placa3].filter(Boolean) as string[];
      const corretivas = osList.filter(os => plates.includes(os.placa) || (os.placa2 && plates.includes(os.placa2)) || (os.placa3 && plates.includes(os.placa3)));
      const preventivas = agendamentos.filter(ag => plates.includes(ag.placa) || (ag.placa2 && plates.includes(ag.placa2)) || (ag.placa3 && plates.includes(ag.placa3)));
      return { conjunto: c, corretivas, preventivas };
    });
  }, [conjuntos, osList, agendamentos]);

  const empresas = useMemo(() => [...new Set(conjuntos.map(c => c.empresa).filter(Boolean))].sort(), [conjuntos]);

  const filtered = useMemo(() => {
    return conjuntosData.filter(({ conjunto }) => {
      if (empresaFilter !== "all" && conjunto.empresa !== empresaFilter) return false;
      if (tipoFilter !== "all" && conjunto.tipoConjunto !== tipoFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        const plates = [conjunto.placa1, conjunto.placa2, conjunto.placa3].filter(Boolean).join(" ").toLowerCase();
        const nome = (conjunto.nomeConjunto ?? "").toLowerCase();
        const empresa = conjunto.empresa.toLowerCase();
        if (!plates.includes(q) && !nome.includes(q) && !empresa.includes(q)) return false;
      }
      return true;
    });
  }, [conjuntosData, empresaFilter, tipoFilter, search]);

  const totalCorretivas = useMemo(() => filtered.reduce((s, d) => s + d.corretivas.length, 0), [filtered]);
  const totalPreventivas = useMemo(() => filtered.reduce((s, d) => s + d.preventivas.length, 0), [filtered]);
  const comOS = useMemo(() => filtered.filter(d => d.corretivas.length > 0 || d.preventivas.length > 0).length, [filtered]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCcw className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Título */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-6 h-6 text-emerald-600" />
            Relatório por Conjuntos
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Histórico completo de manutenções corretivas e preventivas agrupado por conjunto de semirreboques.
          </p>
        </div>
        <Button
          className="bg-green-600 hover:bg-green-700 text-white gap-2 shrink-0"
          onClick={() => exportCSV(filtered)}
          data-testid="button-exportar-csv"
        >
          <FileSpreadsheet className="w-4 h-4" /> Exportar CSV
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-white shadow-sm border-l-4 border-l-slate-400">
          <CardContent className="pt-5 pb-4">
            <p className="text-2xl font-black text-slate-800" data-testid="kpi-total-conjuntos">{filtered.length}</p>
            <p className="text-xs text-slate-500 uppercase font-bold mt-0.5">Conjuntos</p>
          </CardContent>
        </Card>
        <Card className="bg-white shadow-sm border-l-4 border-l-emerald-400">
          <CardContent className="pt-5 pb-4">
            <p className="text-2xl font-black text-slate-800" data-testid="kpi-com-historico">{comOS}</p>
            <p className="text-xs text-slate-500 uppercase font-bold mt-0.5">Com Histórico</p>
          </CardContent>
        </Card>
        <Card className="bg-white shadow-sm border-l-4 border-l-amber-400">
          <CardContent className="pt-5 pb-4">
            <p className="text-2xl font-black text-slate-800" data-testid="kpi-total-corretivas">{totalCorretivas}</p>
            <p className="text-xs text-slate-500 uppercase font-bold mt-0.5">OS Corretivas</p>
          </CardContent>
        </Card>
        <Card className="bg-white shadow-sm border-l-4 border-l-blue-400">
          <CardContent className="pt-5 pb-4">
            <p className="text-2xl font-black text-slate-800" data-testid="kpi-total-preventivas">{totalPreventivas}</p>
            <p className="text-xs text-slate-500 uppercase font-bold mt-0.5">Preventivas</p>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <Card className="shadow-sm border-border/50">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-3 flex-wrap items-end">
            <div className="flex-1 min-w-[200px]">
              <label className="text-sm font-medium mb-1 block text-slate-700">Buscar placa, empresa ou nome</label>
              <Input
                placeholder="Ex: ABC1234, SUZANO..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                data-testid="input-buscar-conjunto"
              />
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="text-sm font-medium mb-1 block text-slate-700">Empresa</label>
              <Select value={empresaFilter} onValueChange={setEmpresaFilter}>
                <SelectTrigger data-testid="select-empresa">
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as Empresas</SelectItem>
                  {empresas.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 min-w-[160px]">
              <label className="text-sm font-medium mb-1 block text-slate-700">Tipo</label>
              <Select value={tipoFilter} onValueChange={setTipoFilter}>
                <SelectTrigger data-testid="select-tipo">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os Tipos</SelectItem>
                  <SelectItem value="bitrem">Bitrem</SelectItem>
                  <SelectItem value="tritrem">Tritrem</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => { setSearch(""); setEmpresaFilter("all"); setTipoFilter("all"); }}
              title="Limpar filtros"
              data-testid="button-limpar-filtros"
            >
              <RefreshCcw className="w-4 h-4 text-slate-500" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Grid de conjuntos */}
      {filtered.length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Truck className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-lg font-semibold">Nenhum conjunto encontrado</p>
          <p className="text-sm mt-1">Ajuste os filtros ou cadastre conjuntos na seção Pré-cadastro.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(data => (
            <ConjuntoCard
              key={data.conjunto.id}
              data={data}
              onClick={() => setSelected(data)}
            />
          ))}
        </div>
      )}

      {/* Modal de detalhe */}
      {selected && (
        <DetalheConjunto data={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
