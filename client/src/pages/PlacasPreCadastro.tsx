import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Power, Truck, Search, ChevronLeft, X, FileSpreadsheet, Download, Upload, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import type { Conjunto, InsertConjunto } from "@shared/schema";
import * as XLSX from "xlsx";

const SEM_TRANSPORTADORA = "__nenhuma__";
const OUTRA = "__outra__";

type ConjuntoComNome = Conjunto & { nomeConjunto: string | null };

interface ImportRow {
  placa1: string;
  placa2: string;
  placa3: string;
  tipoConjunto: string;
  empresa: string;
  transportadora: string;
}

interface ImportResult {
  total: number;
  criados: number;
  erros: { linha: number; placa1: string; motivo: string }[];
}

function formatPlaca(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);
}

function downloadTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([
    ["Placa1", "Placa2", "Placa3 (tritrem)", "Tipo (bitrem/tritrem)", "Empresa", "Transportadora"],
    ["ABC1D23", "DEF4G56", "", "bitrem", "SUZANO", "Prando"],
    ["HIJ7K89", "LMN0P12", "QRS3T45", "tritrem", "SUZANO", "JVM LOG"],
  ]);
  ws["!cols"] = [
    { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 22 }, { wch: 20 }, { wch: 20 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Conjuntos");
  XLSX.writeFile(wb, "modelo_conjuntos.xlsx");
}

function parseExcel(file: File): Promise<ImportRow[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const raw: string[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });

        // Skip header row
        const rows: ImportRow[] = [];
        for (let i = 1; i < raw.length; i++) {
          const r = raw[i];
          if (!r || r.every(c => !String(c).trim())) continue;
          rows.push({
            placa1: String(r[0] || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, ""),
            placa2: String(r[1] || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, ""),
            placa3: String(r[2] || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, ""),
            tipoConjunto: String(r[3] || "bitrem").trim().toLowerCase(),
            empresa: String(r[4] || "").trim(),
            transportadora: String(r[5] || "").trim(),
          });
        }
        resolve(rows);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

export default function PlacasPreCadastro() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ConjuntoComNome | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [placa1, setPlaca1] = useState("");
  const [placa2, setPlaca2] = useState("");
  const [placa3, setPlaca3] = useState("");
  const [useTresPlacas, setUseTresPlacas] = useState(false);
  const [empresaSelect, setEmpresaSelect] = useState("");
  const [empresaCustom, setEmpresaCustom] = useState("");
  const [transportadoraSelect, setTransportadoraSelect] = useState("");
  const [transportadoraCustom, setTransportadoraCustom] = useState("");

  const [importProgress, setImportProgress] = useState<{ current: number; total: number } | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const { data: conjuntos = [], isLoading } = useQuery<ConjuntoComNome[]>({
    queryKey: ["/api/conjuntos"],
  });

  const { data: empresas = [] } = useQuery<{ id: number; nome: string }[]>({
    queryKey: ["/api/empresas"],
  });

  const { data: transportadoras = [] } = useQuery<{ id: number; nome: string }[]>({
    queryKey: ["/api/transportadoras"],
  });

  const createMutation = useMutation({
    mutationFn: (data: InsertConjunto) => apiRequest("POST", "/api/conjuntos", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conjuntos"] });
      toast({ title: "Conjunto cadastrado com sucesso!" });
      closeDialog();
    },
    onError: (err: Error) => {
      toast({ title: "Erro ao cadastrar conjunto", description: err.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<InsertConjunto> }) =>
      apiRequest("PUT", `/api/conjuntos/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conjuntos"] });
      toast({ title: "Conjunto atualizado com sucesso!" });
      closeDialog();
    },
    onError: (err: Error) => {
      toast({ title: "Erro ao atualizar conjunto", description: err.message, variant: "destructive" });
    },
  });

  const toggleAtivoMutation = useMutation({
    mutationFn: ({ id, ativo }: { id: number; ativo: boolean }) =>
      apiRequest("PUT", `/api/conjuntos/${id}`, { ativo }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conjuntos"] });
    },
  });

  function getEmpresaFinal() {
    return empresaSelect === OUTRA ? empresaCustom.trim() : empresaSelect;
  }

  function getTransportadoraFinal() {
    if (transportadoraSelect === SEM_TRANSPORTADORA || !transportadoraSelect) return "";
    if (transportadoraSelect === OUTRA) return transportadoraCustom.trim();
    return transportadoraSelect;
  }

  function openCreate() {
    setEditing(null);
    setPlaca1("");
    setPlaca2("");
    setPlaca3("");
    setUseTresPlacas(false);
    setEmpresaSelect("");
    setEmpresaCustom("");
    setTransportadoraSelect("");
    setTransportadoraCustom("");
    setDialogOpen(true);
  }

  function openEdit(c: ConjuntoComNome) {
    setEditing(c);
    setPlaca1(c.placa1);
    setPlaca2(c.placa2);
    setPlaca3(c.placa3 || "");
    setUseTresPlacas(!!c.placa3);
    setEmpresaSelect(empresas.find(e => e.nome === c.empresa) ? c.empresa : OUTRA);
    setEmpresaCustom(empresas.find(e => e.nome === c.empresa) ? "" : c.empresa);
    const tFound = transportadoras.find(t => t.nome === c.transportadora);
    setTransportadoraSelect(c.transportadora ? (tFound ? c.transportadora : OUTRA) : SEM_TRANSPORTADORA);
    setTransportadoraCustom(tFound ? "" : (c.transportadora || ""));
    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
    setEditing(null);
  }

  function handleSubmit() {
    const empresa = getEmpresaFinal();
    if (!empresa) {
      toast({ title: "Empresa obrigatória", variant: "destructive" });
      return;
    }

    const transportadora = getTransportadoraFinal();

    if (editing) {
      updateMutation.mutate({ id: editing.id, data: { empresa, transportadora } });
      return;
    }

    const p1 = placa1.trim();
    const p2 = placa2.trim();
    const p3 = useTresPlacas ? placa3.trim() : "";

    if (!p1 || !p2) {
      toast({ title: "Placa 1 e Placa 2 são obrigatórias", variant: "destructive" });
      return;
    }
    if (useTresPlacas && !p3) {
      toast({ title: "Placa 3 é obrigatória para tritrem", variant: "destructive" });
      return;
    }

    const tipoConjunto = useTresPlacas ? "tritrem" : "bitrem";

    const payload: InsertConjunto = {
      placa1: p1,
      placa2: p2,
      ...(p3 ? { placa3: p3 } : {}),
      tipoConjunto,
      empresa,
      transportadora,
      ativo: true,
    };

    createMutation.mutate(payload);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset input so the same file can be re-selected
    e.target.value = "";

    let rows: ImportRow[];
    try {
      rows = await parseExcel(file);
    } catch {
      toast({ title: "Erro ao ler arquivo", description: "Certifique-se de usar o modelo Excel correto.", variant: "destructive" });
      return;
    }

    if (rows.length === 0) {
      toast({ title: "Planilha vazia", description: "Nenhuma linha de dados encontrada.", variant: "destructive" });
      return;
    }

    const result: ImportResult = { total: rows.length, criados: 0, erros: [] };
    setImportProgress({ current: 0, total: rows.length });

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      setImportProgress({ current: i + 1, total: rows.length });

      if (!row.placa1 || !row.placa2) {
        result.erros.push({ linha: i + 2, placa1: row.placa1 || "—", motivo: "Placa1 ou Placa2 vazia" });
        continue;
      }
      if (!row.empresa) {
        result.erros.push({ linha: i + 2, placa1: row.placa1, motivo: "Empresa não informada" });
        continue;
      }
      const tipo = row.tipoConjunto === "tritrem" ? "tritrem" : "bitrem";
      if (tipo === "tritrem" && !row.placa3) {
        result.erros.push({ linha: i + 2, placa1: row.placa1, motivo: "Tritrem requer Placa3" });
        continue;
      }

      try {
        await apiRequest("POST", "/api/conjuntos", {
          placa1: row.placa1,
          placa2: row.placa2,
          ...(row.placa3 ? { placa3: row.placa3 } : {}),
          tipoConjunto: tipo,
          empresa: row.empresa,
          transportadora: row.transportadora || "",
          ativo: true,
        });
        result.criados++;
      } catch (err: any) {
        const msg = err?.message || "Erro desconhecido";
        result.erros.push({ linha: i + 2, placa1: row.placa1, motivo: msg.includes("duplicate") || msg.includes("unique") ? "Conjunto já cadastrado" : msg });
      }
    }

    setImportProgress(null);
    setImportResult(result);
    queryClient.invalidateQueries({ queryKey: ["/api/conjuntos"] });
  }

  const filtered = conjuntos.filter(c =>
    c.placa1.includes(search.toUpperCase()) ||
    c.placa2.includes(search.toUpperCase()) ||
    (c.placa3 || "").includes(search.toUpperCase()) ||
    c.empresa.toLowerCase().includes(search.toLowerCase()) ||
    (c.transportadora || "").toLowerCase().includes(search.toLowerCase()) ||
    (c.nomeConjunto || "").toLowerCase().includes(search.toLowerCase())
  );

  const isPending = createMutation.isPending || updateMutation.isPending;
  const isImporting = importProgress !== null;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={handleFileChange}
        data-testid="input-file-excel"
      />

      <div className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3 flex-wrap">
          <button
            onClick={() => setLocation("/preventiva")}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-600"
            data-testid="button-voltar-placas"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-black text-slate-900 text-sm sm:text-base">Pré-cadastro de Conjuntos</h1>
            <p className="text-xs text-slate-400">Cadastre conjuntos de semirreboques (bitrem ou tritrem)</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={downloadTemplate}
              data-testid="button-download-modelo"
              className="text-slate-600 gap-1.5"
            >
              <Download className="h-4 w-4" />
              Modelo Excel
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              data-testid="button-importar-excel"
              className="text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1.5"
            >
              {isImporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {importProgress!.current}/{importProgress!.total}
                </>
              ) : (
                <>
                  <FileSpreadsheet className="h-4 w-4" />
                  Importar Excel
                </>
              )}
            </Button>
            <Button onClick={openCreate} data-testid="button-novo-conjunto" size="sm">
              <Plus className="h-4 w-4 mr-1.5" />
              Novo Conjunto
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-4">

        {/* Import hint banner */}
        <div className="flex items-start gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm text-emerald-800">
          <Upload className="h-4 w-4 mt-0.5 shrink-0 text-emerald-600" />
          <div>
            <strong>Importação em massa via Excel</strong> — Baixe o modelo, preencha com as placas, tipo (bitrem/tritrem), empresa e transportadora e importe. Conjuntos já cadastrados são ignorados automaticamente.
          </div>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Buscar placa, empresa, nome..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-9"
                  data-testid="input-search"
                />
              </div>
              <span className="text-sm text-slate-500">{filtered.length} conjunto(s)</span>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-8 text-center text-slate-500">Carregando...</div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center">
                <Truck className="h-10 w-10 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500 text-sm">Nenhum conjunto cadastrado</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={openCreate}>
                  Cadastrar primeiro conjunto
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Placas</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Nome (preventiva)</TableHead>
                    <TableHead>Empresa</TableHead>
                    <TableHead>Transportadora</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(c => (
                    <TableRow key={c.id} data-testid={`row-conjunto-${c.id}`} className={!c.ativo ? "opacity-50" : ""}>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          <span className="font-mono font-bold text-slate-800 text-xs bg-slate-100 px-1.5 py-0.5 rounded">{c.placa1}</span>
                          <span className="font-mono font-bold text-slate-800 text-xs bg-slate-100 px-1.5 py-0.5 rounded">{c.placa2}</span>
                          {c.placa3 && (
                            <span className="font-mono font-bold text-slate-800 text-xs bg-slate-100 px-1.5 py-0.5 rounded">{c.placa3}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize text-xs">{c.tipoConjunto}</Badge>
                      </TableCell>
                      <TableCell className="text-slate-600 text-sm">
                        {c.nomeConjunto || <span className="text-slate-400 italic">—</span>}
                      </TableCell>
                      <TableCell className="text-slate-700 text-sm">{c.empresa}</TableCell>
                      <TableCell className="text-slate-600 text-sm">{c.transportadora || "—"}</TableCell>
                      <TableCell>
                        <Badge variant={c.ativo ? "default" : "secondary"}>
                          {c.ativo ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button size="sm" variant="ghost" onClick={() => openEdit(c)} data-testid={`button-edit-${c.id}`}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleAtivoMutation.mutate({ id: c.id, ativo: !c.ativo })}
                            data-testid={`button-toggle-${c.id}`}
                            title={c.ativo ? "Desativar" : "Ativar"}
                          >
                            <Power className={`h-3.5 w-3.5 ${c.ativo ? "text-slate-500" : "text-emerald-600"}`} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Import result dialog */}
      <Dialog open={importResult !== null} onOpenChange={() => setImportResult(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
              Resultado da Importação
            </DialogTitle>
          </DialogHeader>
          {importResult && (
            <div className="space-y-4 pt-1">
              {/* Summary */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-50 rounded-lg p-3 text-center border border-slate-200">
                  <p className="text-2xl font-black text-slate-700">{importResult.total}</p>
                  <p className="text-xs text-slate-500 font-semibold">Total</p>
                </div>
                <div className="bg-emerald-50 rounded-lg p-3 text-center border border-emerald-200">
                  <p className="text-2xl font-black text-emerald-700">{importResult.criados}</p>
                  <p className="text-xs text-emerald-600 font-semibold">Cadastrados</p>
                </div>
                <div className={`rounded-lg p-3 text-center border ${importResult.erros.length > 0 ? "bg-red-50 border-red-200" : "bg-slate-50 border-slate-200"}`}>
                  <p className={`text-2xl font-black ${importResult.erros.length > 0 ? "text-red-700" : "text-slate-400"}`}>{importResult.erros.length}</p>
                  <p className={`text-xs font-semibold ${importResult.erros.length > 0 ? "text-red-500" : "text-slate-400"}`}>Com erro</p>
                </div>
              </div>

              {importResult.criados > 0 && (
                <div className="flex items-center gap-2 text-sm text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {importResult.criados} conjunto{importResult.criados !== 1 ? "s" : ""} cadastrado{importResult.criados !== 1 ? "s" : ""} com sucesso!
                </div>
              )}

              {importResult.erros.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-bold text-slate-600 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    Linhas com problema:
                  </p>
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                    {importResult.erros.map((e, i) => (
                      <div key={i} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-mono font-bold text-slate-600">Linha {e.linha} — {e.placa1}</span>
                        <span className="text-red-600 font-semibold ml-4">{e.motivo}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Button className="w-full" onClick={() => setImportResult(null)}>
                Fechar
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit/Create dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Conjunto" : "Cadastrar Conjunto"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">

            {/* Empresa */}
            <div className="space-y-1.5">
              <Label>Empresa</Label>
              <Select value={empresaSelect} onValueChange={v => { setEmpresaSelect(v); setEmpresaCustom(""); }}>
                <SelectTrigger data-testid="select-empresa">
                  <SelectValue placeholder="Selecione a empresa" />
                </SelectTrigger>
                <SelectContent>
                  {empresas.map(e => (
                    <SelectItem key={e.id} value={e.nome}>{e.nome}</SelectItem>
                  ))}
                  <SelectItem value={OUTRA}>Outra empresa...</SelectItem>
                </SelectContent>
              </Select>
              {empresaSelect === OUTRA && (
                <Input
                  data-testid="input-empresa-custom"
                  placeholder="Digite o nome da empresa"
                  value={empresaCustom}
                  onChange={e => setEmpresaCustom(e.target.value)}
                  autoFocus
                />
              )}
            </div>

            {/* Transportadora */}
            <div className="space-y-1.5">
              <Label>Transportadora (opcional)</Label>
              <Select
                value={transportadoraSelect || SEM_TRANSPORTADORA}
                onValueChange={v => { setTransportadoraSelect(v); setTransportadoraCustom(""); }}
              >
                <SelectTrigger data-testid="select-transportadora">
                  <SelectValue placeholder="Selecione a transportadora" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_TRANSPORTADORA}>Nenhuma</SelectItem>
                  {transportadoras.map(t => (
                    <SelectItem key={t.id} value={t.nome}>{t.nome}</SelectItem>
                  ))}
                  <SelectItem value={OUTRA}>Outra transportadora...</SelectItem>
                </SelectContent>
              </Select>
              {transportadoraSelect === OUTRA && (
                <Input
                  data-testid="input-transportadora-custom"
                  placeholder="Digite o nome da transportadora"
                  value={transportadoraCustom}
                  onChange={e => setTransportadoraCustom(e.target.value)}
                />
              )}
            </div>

            {/* Placas */}
            <div className="space-y-3">
              <Label>Placas do Conjunto</Label>

              <div className="space-y-2">
                <div className="space-y-1">
                  <span className="text-xs text-slate-500">Placa 1 (SR1)</span>
                  <Input
                    data-testid="input-placa-1"
                    value={placa1}
                    onChange={e => setPlaca1(formatPlaca(e.target.value))}
                    placeholder="ABC1D23"
                    maxLength={7}
                    disabled={!!editing}
                    className="font-mono uppercase"
                  />
                </div>

                <div className="space-y-1">
                  <span className="text-xs text-slate-500">Placa 2 (SR2)</span>
                  <Input
                    data-testid="input-placa-2"
                    value={placa2}
                    onChange={e => setPlaca2(formatPlaca(e.target.value))}
                    placeholder="ABC1D23"
                    maxLength={7}
                    disabled={!!editing}
                    className="font-mono uppercase"
                  />
                </div>

                {!editing && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setUseTresPlacas(!useTresPlacas)}
                      className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${useTresPlacas ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-300 hover:border-slate-400"}`}
                      data-testid="button-toggle-tritrem"
                    >
                      {useTresPlacas ? "Tritrem (3 placas)" : "+ Adicionar 3ª placa (tritrem)"}
                    </button>
                    {useTresPlacas && (
                      <button
                        type="button"
                        onClick={() => { setUseTresPlacas(false); setPlaca3(""); }}
                        className="text-slate-400 hover:text-slate-600"
                        data-testid="button-remove-placa3"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}

                {(useTresPlacas || (editing && editing.placa3)) && (
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500">Placa 3 (SR3)</span>
                    <Input
                      data-testid="input-placa-3"
                      value={placa3}
                      onChange={e => setPlaca3(formatPlaca(e.target.value))}
                      placeholder="ABC1D23"
                      maxLength={7}
                      disabled={!!editing}
                      className="font-mono uppercase"
                    />
                  </div>
                )}
              </div>

              {!editing && (
                <p className="text-xs text-slate-500">
                  Tipo: <strong>{useTresPlacas ? "Tritrem (3 semirreboques)" : "Bitrem (2 semirreboques)"}</strong>
                </p>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1" onClick={closeDialog}>Cancelar</Button>
              <Button
                className="flex-1"
                onClick={handleSubmit}
                disabled={isPending}
                data-testid="button-salvar-conjunto"
              >
                {isPending ? "Salvando..." : editing ? "Salvar" : "Cadastrar Conjunto"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
