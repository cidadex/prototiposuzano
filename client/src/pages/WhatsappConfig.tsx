import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MessageSquare,
  Plus,
  Trash2,
  Pencil,
  Send,
  CheckCircle2,
  XCircle,
  Phone,
  History,
  AlertTriangle,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import type { WhatsappDestinatario, Empresa, WhatsappLog } from "@shared/schema";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface FormState {
  id?: number;
  nome: string;
  telefone: string;
  empresa: string;
  cargo: string;
  notificarEntrada: boolean;
  notificarSaida: boolean;
  ativo: boolean;
  observacao: string;
}

const EMPTY: FormState = {
  nome: "",
  telefone: "",
  empresa: "",
  cargo: "",
  notificarEntrada: true,
  notificarSaida: true,
  ativo: true,
  observacao: "",
};

function formatPhoneDisplay(raw: string): string {
  if (!raw) return "";
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length === 13 && digits.startsWith("55")) {
    return `+${digits.slice(0, 2)} (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  return raw;
}

export default function WhatsappConfig() {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [testTelefone, setTestTelefone] = useState("");

  const { data: status } = useQuery<{ configured: boolean; from: string | null }>({
    queryKey: ["/api/whatsapp/status"],
  });

  const { data: destinatarios = [], isLoading } = useQuery<WhatsappDestinatario[]>({
    queryKey: ["/api/whatsapp/destinatarios"],
  });

  const { data: empresas = [] } = useQuery<Empresa[]>({
    queryKey: ["/api/empresas"],
  });

  const { data: logs = [] } = useQuery<WhatsappLog[]>({
    queryKey: ["/api/whatsapp/logs"],
  });

  const saveMut = useMutation({
    mutationFn: async (f: FormState) => {
      const payload = {
        nome: f.nome.trim(),
        telefone: f.telefone.trim(),
        empresa: f.empresa.trim() || null,
        cargo: f.cargo.trim() || null,
        notificarEntrada: f.notificarEntrada,
        notificarSaida: f.notificarSaida,
        ativo: f.ativo,
        observacao: f.observacao.trim() || null,
      };
      if (f.id) {
        await apiRequest("PATCH", `/api/whatsapp/destinatarios/${f.id}`, payload);
      } else {
        await apiRequest("POST", "/api/whatsapp/destinatarios", payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/destinatarios"] });
      setFormOpen(false);
      setForm(EMPTY);
      toast({ title: "Destinatário salvo com sucesso" });
    },
    onError: (e: any) => {
      toast({ title: "Erro ao salvar", description: e.message, variant: "destructive" });
    },
  });

  const deleteMut = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/whatsapp/destinatarios/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/destinatarios"] });
      setDeleteId(null);
      toast({ title: "Destinatário removido" });
    },
  });

  const toggleMut = useMutation({
    mutationFn: async ({ id, field, value }: { id: number; field: string; value: boolean }) => {
      await apiRequest("PATCH", `/api/whatsapp/destinatarios/${id}`, { [field]: value });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/destinatarios"] });
    },
  });

  const testMut = useMutation({
    mutationFn: async (telefone: string) => {
      const res = await apiRequest("POST", "/api/whatsapp/test", { telefone });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/logs"] });
      toast({ title: "Mensagem de teste enviada", description: "Verifique o WhatsApp." });
    },
    onError: (e: any) => {
      toast({ title: "Falha no envio", description: e.message, variant: "destructive" });
    },
  });

  const openNew = () => {
    setForm(EMPTY);
    setFormOpen(true);
  };

  const openEdit = (d: WhatsappDestinatario) => {
    setForm({
      id: d.id,
      nome: d.nome,
      telefone: d.telefone,
      empresa: d.empresa || "",
      cargo: d.cargo || "",
      notificarEntrada: d.notificarEntrada,
      notificarSaida: d.notificarSaida,
      ativo: d.ativo,
      observacao: d.observacao || "",
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nome.trim() || !form.telefone.trim()) {
      toast({ title: "Preencha nome e telefone", variant: "destructive" });
      return;
    }
    saveMut.mutate(form);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-green-600" />
            Notificações WhatsApp
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Cadastre os números que receberão avisos automáticos de entrada e saída das carretas.
          </p>
        </div>
        <Button onClick={openNew} className="gap-2" data-testid="button-novo-destinatario">
          <Plus className="w-4 h-4" /> Novo destinatário
        </Button>
      </div>

      {/* Status da integração */}
      <Card className="shadow-sm border-border/50">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4 md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              {status?.configured ? (
                <>
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-green-100">
                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">Twilio WhatsApp ativo</p>
                    <p className="text-xs text-muted-foreground">
                      Remetente: <span className="font-mono">{status.from}</span>
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-amber-100">
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">Twilio não configurado</p>
                    <p className="text-xs text-muted-foreground">
                      Cadastre os números abaixo. Os envios começam quando o Twilio for ativado.
                    </p>
                  </div>
                </>
              )}
            </div>
            <div className="flex items-end gap-2">
              <div>
                <Label htmlFor="test-tel" className="text-xs">Telefone para teste</Label>
                <Input
                  id="test-tel"
                  placeholder="(00) 00000-0000"
                  value={testTelefone}
                  onChange={(e) => setTestTelefone(e.target.value)}
                  className="w-48"
                  data-testid="input-test-telefone"
                />
              </div>
              <Button
                variant="outline"
                onClick={() => testMut.mutate(testTelefone)}
                disabled={!testTelefone || testMut.isPending || !status?.configured}
                data-testid="button-test-envio"
                className="gap-2"
              >
                <Send className="w-4 h-4" />
                Enviar teste
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabela */}
      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle className="text-base">Destinatários cadastrados</CardTitle>
          <CardDescription>
            Marque quais eventos cada pessoa deve receber. Quando "Empresa" estiver vazia, recebe de todas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Carregando...</p>
          ) : destinatarios.length === 0 ? (
            <div className="text-center py-12">
              <Phone className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Nenhum destinatário cadastrado.</p>
              <Button onClick={openNew} variant="outline" size="sm" className="mt-3 gap-2">
                <Plus className="w-4 h-4" /> Cadastrar primeiro
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Telefone</TableHead>
                    <TableHead>Empresa</TableHead>
                    <TableHead className="text-center">Entrada</TableHead>
                    <TableHead className="text-center">Saída</TableHead>
                    <TableHead className="text-center">Ativo</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {destinatarios.map((d) => (
                    <TableRow key={d.id} data-testid={`row-destinatario-${d.id}`}>
                      <TableCell>
                        <div className="font-medium">{d.nome}</div>
                        {d.cargo && <div className="text-xs text-muted-foreground">{d.cargo}</div>}
                      </TableCell>
                      <TableCell className="font-mono text-sm">{formatPhoneDisplay(d.telefone)}</TableCell>
                      <TableCell>
                        {d.empresa ? (
                          <Badge variant="outline">{d.empresa}</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Todas</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch
                          checked={d.notificarEntrada}
                          onCheckedChange={(v) =>
                            toggleMut.mutate({ id: d.id, field: "notificarEntrada", value: v })
                          }
                          data-testid={`switch-entrada-${d.id}`}
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch
                          checked={d.notificarSaida}
                          onCheckedChange={(v) =>
                            toggleMut.mutate({ id: d.id, field: "notificarSaida", value: v })
                          }
                          data-testid={`switch-saida-${d.id}`}
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch
                          checked={d.ativo}
                          onCheckedChange={(v) =>
                            toggleMut.mutate({ id: d.id, field: "ativo", value: v })
                          }
                          data-testid={`switch-ativo-${d.id}`}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(d)}
                            data-testid={`button-edit-${d.id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteId(d.id)}
                            data-testid={`button-delete-${d.id}`}
                          >
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Histórico de envios */}
      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <History className="w-4 h-4" /> Histórico recente
          </CardTitle>
          <CardDescription>Últimos 100 envios.</CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Nenhum envio registrado.</p>
          ) : (
            <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Evento</TableHead>
                    <TableHead>OS / Placa</TableHead>
                    <TableHead>Para</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {format(new Date(l.dataEnvio), "dd/MM HH:mm", { locale: ptBR })}
                      </TableCell>
                      <TableCell>
                        <Badge variant={l.evento === "entrada" ? "default" : l.evento === "saida" ? "secondary" : "outline"}>
                          {l.evento}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {l.osNumero ? `#${l.osNumero}` : "—"} {l.placa && <span className="font-mono">{l.placa}</span>}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div>{l.destinatarioNome || "—"}</div>
                        <div className="font-mono text-muted-foreground">{l.destinatarioTelefone}</div>
                      </TableCell>
                      <TableCell>
                        {l.status === "enviado" ? (
                          <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-0 gap-1">
                            <CheckCircle2 className="w-3 h-3" /> enviado
                          </Badge>
                        ) : (
                          <div className="flex items-center gap-1">
                            <Badge variant="destructive" className="gap-1">
                              <XCircle className="w-3 h-3" /> erro
                            </Badge>
                            {l.erro && (
                              <span className="text-xs text-muted-foreground" title={l.erro}>
                                {l.erro.length > 30 ? l.erro.slice(0, 30) + "..." : l.erro}
                              </span>
                            )}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Form Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{form.id ? "Editar destinatário" : "Novo destinatário"}</DialogTitle>
            <DialogDescription>
              Use o formato +55 (DDD) número. Ex: +5511999998888 ou (11) 99999-8888.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <Label htmlFor="nome">Nome *</Label>
              <Input
                id="nome"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                data-testid="input-nome"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="telefone">Telefone *</Label>
                <Input
                  id="telefone"
                  value={form.telefone}
                  onChange={(e) => setForm({ ...form, telefone: e.target.value })}
                  placeholder="(11) 99999-8888"
                  data-testid="input-telefone"
                  required
                />
              </div>
              <div>
                <Label htmlFor="cargo">Cargo</Label>
                <Input
                  id="cargo"
                  value={form.cargo}
                  onChange={(e) => setForm({ ...form, cargo: e.target.value })}
                  placeholder="Gerente, Operador..."
                  data-testid="input-cargo"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="empresa">Empresa</Label>
              <Select
                value={form.empresa || "__all__"}
                onValueChange={(v) => setForm({ ...form, empresa: v === "__all__" ? "" : v })}
              >
                <SelectTrigger data-testid="select-empresa">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Receber de todas as empresas</SelectItem>
                  {empresas.map((e) => (
                    <SelectItem key={e.id} value={e.nome}>{e.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">
                Deixe "todas" para receber notificações de qualquer empresa.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="flex items-center gap-2 rounded border p-2">
                <Switch
                  checked={form.notificarEntrada}
                  onCheckedChange={(v) => setForm({ ...form, notificarEntrada: v })}
                  data-testid="switch-form-entrada"
                />
                <Label className="cursor-pointer">Entrada</Label>
              </div>
              <div className="flex items-center gap-2 rounded border p-2">
                <Switch
                  checked={form.notificarSaida}
                  onCheckedChange={(v) => setForm({ ...form, notificarSaida: v })}
                  data-testid="switch-form-saida"
                />
                <Label className="cursor-pointer">Saída</Label>
              </div>
              <div className="flex items-center gap-2 rounded border p-2">
                <Switch
                  checked={form.ativo}
                  onCheckedChange={(v) => setForm({ ...form, ativo: v })}
                  data-testid="switch-form-ativo"
                />
                <Label className="cursor-pointer">Ativo</Label>
              </div>
            </div>
            <div>
              <Label htmlFor="observacao">Observação</Label>
              <Textarea
                id="observacao"
                value={form.observacao}
                onChange={(e) => setForm({ ...form, observacao: e.target.value })}
                rows={2}
                data-testid="input-observacao"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saveMut.isPending} data-testid="button-salvar">
                {saveMut.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover destinatário?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O número não receberá mais notificações.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteMut.mutate(deleteId)}
              className="bg-red-500 hover:bg-red-600"
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
