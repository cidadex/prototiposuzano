import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  PieChart, Pie, Cell,
} from "recharts";
import {
  Calendar, Download, FileSpreadsheet, RefreshCcw,
  Wrench, Truck, CheckCircle2,
  Shield, Wifi, BarChart3, TrendingUp, Users,
} from "lucide-react";
import { useState, useMemo } from "react";
import { toast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { fetchAllOS, OS } from "@/lib/osApi";
import { format, subDays, isAfter, parseISO } from "date-fns";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { AgendamentoPreventiva } from "@shared/schema";

const CATEGORIAS = [
  { id: "estrutural", label: "Estrutural" },
  { id: "eletrica", label: "Elétrica" },
  { id: "borracharia", label: "Borracharia" },
  { id: "catracas", label: "Catracas" },
  { id: "5roda", label: "5ª Roda" },
  { id: "mecanica", label: "Mecânica" },
  { id: "pneumatica", label: "Pneumática" },
];

const COLORS = ['#22c55e', '#f59e0b', '#3b82f6', '#ef4444', '#a855f7', '#ec4899', '#64748b', '#06b6d4', '#84cc16'];

// ─────────────────────────────────────────────
// ABA CORRETIVAS
// ─────────────────────────────────────────────
function ReportCorretivas() {
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState("30");
  const [companyFilter, setCompanyFilter] = useState("all");

  const { data: osList = [], isLoading } = useQuery<OS[]>({
    queryKey: ["os"],
    queryFn: fetchAllOS,
  });

  const filteredOS = useMemo(() => {
    return osList.filter(os => {
      let dateMatch = true;
      const osDate = parseISO(os.dataCriacao);
      if (dateFilter !== "all") {
        const days = dateFilter === "year" ? 365 : parseInt(dateFilter);
        dateMatch = isAfter(osDate, subDays(new Date(), days));
      }
      const companyMatch = companyFilter === "all" || os.empresa === companyFilter;
      const searchMatch = !searchTerm ||
        os.placa.toLowerCase().includes(searchTerm.toLowerCase()) ||
        os.empresa.toLowerCase().includes(searchTerm.toLowerCase()) ||
        os.transportadora.toLowerCase().includes(searchTerm.toLowerCase());
      return dateMatch && companyMatch && searchMatch;
    });
  }, [osList, dateFilter, companyFilter, searchTerm]);

  const employeeStats = useMemo(() => {
    const stats: Record<string, { totalTime: number; count: number; name: string }> = {};
    filteredOS.forEach(os => {
      if (os.responsavelManutencaoNome) {
        const name = os.responsavelManutencaoNome;
        if (!stats[name]) stats[name] = { totalTime: 0, count: 0, name };
        const osTime = os.itens.reduce((sum, item) => sum + (item.tempoEstimado || 0), 0);
        stats[name].totalTime += osTime;
        stats[name].count += 1;
      }
    });
    return Object.values(stats).map(s => ({
      name: s.name,
      avgTime: s.count > 0 ? (s.totalTime / s.count).toFixed(1) : "0",
      totalOS: s.count
    })).sort((a, b) => b.totalOS - a.totalOS);
  }, [filteredOS]);

  const serviceAgility = useMemo(() => {
    const stats: Record<string, { totalTime: number; count: number; label: string }> = {};
    filteredOS.forEach(os => {
      os.itens.forEach(item => {
        const label = CATEGORIAS.find(c => c.id === item.categoria)?.label || item.categoria;
        if (!stats[label]) stats[label] = { totalTime: 0, count: 0, label };
        if (item.tempoEstimado) {
          stats[label].totalTime += item.tempoEstimado;
          stats[label].count += 1;
        }
      });
    });
    return Object.values(stats).map(s => ({
      name: s.label,
      avgTime: s.count > 0 ? (s.totalTime / s.count).toFixed(1) : "0",
      count: s.count
    })).sort((a, b) => b.count - a.count);
  }, [filteredOS]);

  const performanceData = useMemo(() => {
    const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    const currentYear = new Date().getFullYear();
    return months.map((month, idx) => {
      const corretivas = filteredOS.filter(os => {
        const d = parseISO(os.dataCriacao);
        return d.getMonth() === idx && d.getFullYear() === currentYear;
      }).length;
      return { name: month, preventivas: 0, corretivas };
    });
  }, [filteredOS]);

  const maintenanceStatusData = useMemo(() => {
    const counts = filteredOS.reduce((acc: any, os) => {
      acc[os.status] = (acc[os.status] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1).replace('_', ' '),
      value
    }));
  }, [filteredOS]);

  const recurringProblems = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredOS.forEach(os => {
      os.itens.forEach(item => {
        const label = CATEGORIAS.find(c => c.id === item.categoria)?.label || item.categoria;
        counts[label] = (counts[label] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filteredOS]);

  const topVehiclesData = useMemo(() => {
    const counts = filteredOS.reduce((acc: any, os) => {
      acc[os.placa] = (acc[os.placa] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value: value as number }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [filteredOS]);

  const totalOS = filteredOS.length;
  const avgOSPerDay = (totalOS / (dateFilter === "all" ? 365 : parseInt(dateFilter))).toFixed(1);

  const exportToExcel = () => {
    const headers = ["Placa", "Empresa", "Transportadora", "Responsavel", "Status", "Data Criacao", "Itens"];
    const csvContent = [
      headers.join(","),
      ...filteredOS.map(os => [
        os.placa, os.empresa, os.transportadora,
        os.responsavelManutencaoNome || "N/A", os.status,
        format(parseISO(os.dataCriacao), 'dd/MM/yyyy'), os.itens.length
      ].join(","))
    ].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `atruck_corretivas_${format(new Date(), 'dd-MM-yyyy')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "Exportação CSV Concluída" });
  };

  const exportToPDF = async () => {
    const doc = new jsPDF();
    const dateStr = format(new Date(), 'dd/MM/yyyy HH:mm');
    doc.setFontSize(20);
    doc.text("Relatório Gerencial ATRUCK — Corretivas", 14, 22);
    doc.setFontSize(10);
    doc.text(`Gerado em: ${dateStr}`, 14, 30);
    doc.setFontSize(14);
    doc.text("Sumário Executivo", 14, 45);
    autoTable(doc, {
      startY: 50,
      head: [['Indicador', 'Valor']],
      body: [
        ['Total de OS', totalOS],
        ['Média OS/Dia', avgOSPerDay],
        ['Empresa Selecionada', companyFilter === 'all' ? 'Todas' : companyFilter],
        ['Período', dateFilter === 'all' ? 'Todo histórico' : `Últimos ${dateFilter} dias`]
      ],
    });
    const lastY = (doc as any).lastAutoTable.finalY;
    doc.text("Desempenho por Funcionário", 14, lastY + 15);
    autoTable(doc, {
      startY: lastY + 20,
      head: [['Funcionário', 'Total OS', 'Tempo Médio (min)']],
      body: employeeStats.map(s => [s.name, s.totalOS, s.avgTime]),
    });
    const nextY = (doc as any).lastAutoTable.finalY;
    doc.text("Problemas mais Recorrentes", 14, nextY + 15);
    autoTable(doc, {
      startY: nextY + 20,
      head: [['Categoria', 'Ocorrências']],
      body: recurringProblems.map(p => [p.name, p.value]),
    });
    doc.save(`atruck_corretivas_${format(new Date(), 'ddMMyyyy_HHmm')}.pdf`);
    toast({ title: "Exportação PDF Concluída" });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCcw className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <p className="text-muted-foreground text-sm">Análise completa de produtividade, recorrência e evolução das OS Corretivas.</p>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2 border-slate-300" onClick={exportToPDF}>
            <Download className="w-4 h-4" /> Exportar PDF
          </Button>
          <Button className="bg-green-600 hover:bg-green-700 text-white gap-2" onClick={exportToExcel}>
            <FileSpreadsheet className="w-4 h-4" /> Exportar CSV
          </Button>
        </div>
      </div>

      <Card className="shadow-sm border-border/50">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4 flex-wrap items-end">
            <div className="flex-1 min-w-[200px] w-full">
              <label className="text-sm font-medium mb-1 block text-slate-700">Período</label>
              <Select value={dateFilter} onValueChange={setDateFilter}>
                <SelectTrigger>
                  <Calendar className="w-4 h-4 mr-2 text-slate-500" />
                  <SelectValue placeholder="Selecione o período" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">Últimos 30 dias</SelectItem>
                  <SelectItem value="60">Últimos 60 dias</SelectItem>
                  <SelectItem value="90">Últimos 3 meses</SelectItem>
                  <SelectItem value="year">Este Ano</SelectItem>
                  <SelectItem value="all">Todo Histórico</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 min-w-[200px] w-full">
              <label className="text-sm font-medium mb-1 block text-slate-700">Empresa</label>
              <Select value={companyFilter} onValueChange={setCompanyFilter}>
                <SelectTrigger><SelectValue placeholder="Todas as empresas" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as Empresas</SelectItem>
                  <SelectItem value="SUZANO">Suzano</SelectItem>
                  <SelectItem value="LIBRELATO">Librelato</SelectItem>
                  <SelectItem value="TKA">TKA</SelectItem>
                  <SelectItem value="PHD">PHD</SelectItem>
                  <SelectItem value="MANOS">Manos</SelectItem>
                  <SelectItem value="IBERO">Ibero</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="relative flex-1 min-w-[300px] w-full">
              <label className="text-sm font-medium mb-1 block text-slate-700">Buscar</label>
              <Input
                placeholder="Placa, empresa ou transportadora..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button variant="ghost" size="icon" onClick={() => { setSearchTerm(""); setCompanyFilter("all"); setDateFilter("30"); }} title="Limpar Filtros">
              <RefreshCcw className="w-4 h-4 text-slate-500" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-white shadow-sm border-l-4 border-l-blue-500">
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-slate-900">{totalOS}</div>
            <p className="text-xs text-muted-foreground uppercase font-bold mt-1">Total de Ordens</p>
          </CardContent>
        </Card>
        <Card className="bg-white shadow-sm border-l-4 border-l-purple-500">
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-slate-900">{avgOSPerDay}</div>
            <p className="text-xs text-muted-foreground uppercase font-bold mt-1">Média OS/Dia</p>
          </CardContent>
        </Card>
        <Card className="bg-white shadow-sm border-l-4 border-l-amber-500">
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-slate-900">{employeeStats.length}</div>
            <p className="text-xs text-muted-foreground uppercase font-bold mt-1">Funcionários Ativos</p>
          </CardContent>
        </Card>
        <Card className="bg-white shadow-sm border-l-4 border-l-red-500">
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-slate-900">{recurringProblems[0]?.name || "N/A"}</div>
            <p className="text-xs text-muted-foreground uppercase font-bold mt-1">Problema mais Comum</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 shadow-sm border-border/50">
          <CardHeader>
            <CardTitle>Evolução de Manutenções</CardTitle>
            <CardDescription>Quantidade de OS por mês (Ano Corrente)</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={performanceData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                <XAxis dataKey="name" stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Legend />
                <Bar dataKey="corretivas" name="Corretiva" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="shadow-sm border-border/50">
          <CardHeader>
            <CardTitle>Distribuição por Status</CardTitle>
            <CardDescription>Percentual de status das O.S filtradas</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={maintenanceStatusData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} fill="#8884d8" paddingAngle={5} dataKey="value">
                  {maintenanceStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-sm border-border/50">
          <CardHeader>
            <CardTitle>Agilidade por Funcionário</CardTitle>
            <CardDescription>Tempo médio (minutos) gasto por OS</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={employeeStats}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip />
                <Bar dataKey="avgTime" name="Tempo Médio (min)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="shadow-sm border-border/50">
          <CardHeader>
            <CardTitle>Recorrência de Problemas</CardTitle>
            <CardDescription>Ocorrências totais por categoria</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart layout="vertical" data={recurringProblems} margin={{ left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" stroke="#64748b" fontSize={12} />
                <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={12} width={80} />
                <Tooltip />
                <Bar dataKey="value" name="Ocorrências" fill="#f59e0b" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle>Top 5 Veículos</CardTitle>
          <CardDescription>Placas com mais manutenções no período</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topVehiclesData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
              <XAxis dataKey="name" stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
              <Bar dataKey="value" name="Manutenções" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle>Produtividade da Equipe</CardTitle>
          <CardDescription>Consolidado de ordens e agilidade por técnico</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Funcionário</TableHead>
                <TableHead className="text-center">Total de OS</TableHead>
                <TableHead className="text-center">Tempo Médio/OS (min)</TableHead>
                <TableHead className="text-center">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employeeStats.map((emp, i) => (
                <TableRow key={i}>
                  <TableCell className="font-bold flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-black">
                      {emp.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    {emp.name}
                  </TableCell>
                  <TableCell className="text-center font-bold">{emp.totalOS}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant="secondary" className="bg-blue-50 text-blue-700">{emp.avgTime} min</Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span className="text-xs text-slate-500">Ativo</span>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {employeeStats.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-slate-500">
                    Nenhum técnico registrou manutenção neste período.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle>Agilidade por Tipo de Serviço</CardTitle>
          <CardDescription>Qual categoria de serviço leva mais tempo?</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {serviceAgility.map((s, i) => (
              <div key={i} className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col items-center text-center">
                <span className="text-xs font-bold text-slate-400 uppercase mb-1">{s.name}</span>
                <div className="text-xl font-black text-slate-800">{s.avgTime} min</div>
                <span className="text-[10px] text-slate-400 mt-1">{s.count} ocorrências</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────
// ABA PREVENTIVAS
// ─────────────────────────────────────────────
function ReportPreventivas() {
  const [dateFilter, setDateFilter] = useState("all");
  const [empresaFilter, setEmpresaFilter] = useState("all");
  const [intervaloFilter, setIntervaloFilter] = useState("all");

  const { data: agendamentos = [], isLoading } = useQuery<AgendamentoPreventiva[]>({
    queryKey: ["/api/agendamentos-preventiva"],
  });

  const filtered = useMemo(() => {
    return agendamentos.filter(ag => {
      let dateMatch = true;
      if (dateFilter !== "all") {
        const d = new Date(ag.createdAt);
        const days = dateFilter === "year" ? 365 : parseInt(dateFilter);
        dateMatch = isAfter(d, subDays(new Date(), days));
      }
      const empresaMatch = empresaFilter === "all" || ag.empresa === empresaFilter;
      const intervaloMatch = intervaloFilter === "all" || ag.intervalo === intervaloFilter;
      return dateMatch && empresaMatch && intervaloMatch;
    });
  }, [agendamentos, dateFilter, empresaFilter, intervaloFilter]);

  const concluidas = useMemo(() => filtered.filter(ag => ag.status === "Concluída"), [filtered]);
  const emAndamento = useMemo(() => filtered.filter(ag => ag.status === "Em Execução" || ag.status === "Em Qualidade"), [filtered]);
  const agendadas = useMemo(() => filtered.filter(ag => ag.status === "Agendada"), [filtered]);

  // Empresas únicas para filtro
  const empresasUnicas = useMemo(() => {
    return [...new Set(agendamentos.map(ag => ag.empresa))].filter(Boolean).sort();
  }, [agendamentos]);

  // Por intervalo (40H, 20H, etc.)
  const porIntervalo = useMemo(() => {
    const counts: Record<string, { total: number; concluidas: number }> = {};
    filtered.forEach(ag => {
      if (!counts[ag.intervalo]) counts[ag.intervalo] = { total: 0, concluidas: 0 };
      counts[ag.intervalo].total += 1;
      if (ag.status === "Concluída") counts[ag.intervalo].concluidas += 1;
    });
    return Object.entries(counts)
      .map(([nome, v]) => ({ nome, ...v, taxaConclusao: v.total > 0 ? Math.round((v.concluidas / v.total) * 100) : 0 }))
      .sort((a, b) => b.total - a.total);
  }, [filtered]);

  // Com TERMAC vs Sem TERMAC
  const termacData = useMemo(() => {
    const comTermac = filtered.filter(ag => ag.comTermac).length;
    const semTermac = filtered.filter(ag => !ag.comTermac).length;
    return [
      { name: "Com TERMAC", value: comTermac, color: "#22c55e" },
      { name: "Sem TERMAC", value: semTermac, color: "#94a3b8" },
    ];
  }, [filtered]);

  // Por empresa
  const porEmpresa = useMemo(() => {
    const counts: Record<string, { total: number; concluidas: number; bitrem: number; tritrem: number }> = {};
    filtered.forEach(ag => {
      if (!counts[ag.empresa]) counts[ag.empresa] = { total: 0, concluidas: 0, bitrem: 0, tritrem: 0 };
      counts[ag.empresa].total += 1;
      if (ag.status === "Concluída") counts[ag.empresa].concluidas += 1;
      if (ag.tipoConjunto?.toLowerCase().includes("bitrem")) counts[ag.empresa].bitrem += 1;
      if (ag.tipoConjunto?.toLowerCase().includes("tritrem")) counts[ag.empresa].tritrem += 1;
    });
    return Object.entries(counts)
      .map(([empresa, v]) => ({ empresa, ...v }))
      .sort((a, b) => b.total - a.total);
  }, [filtered]);

  // Por tipo de conjunto
  const porTipoConjunto = useMemo(() => {
    const counts: Record<string, number> = {};
    filtered.forEach(ag => {
      const tipo = ag.tipoConjunto || "Desconhecido";
      counts[tipo] = (counts[tipo] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filtered]);

  // Performance por funcionário (quem fez qualidade)
  const perfFuncionario = useMemo(() => {
    const stats: Record<string, { total: number; nome: string; tempoTotal: number; comTempoCount: number }> = {};
    concluidas.forEach(ag => {
      const nome = ag.qualidadePorNome || "Não informado";
      if (!stats[nome]) stats[nome] = { total: 0, nome, tempoTotal: 0, comTempoCount: 0 };
      stats[nome].total += 1;
      if (ag.inicioExecucao && ag.fimExecucao) {
        const minutos = Math.round((ag.fimExecucao - ag.inicioExecucao) / 60000);
        if (minutos > 0 && minutos < 600) {
          stats[nome].tempoTotal += minutos;
          stats[nome].comTempoCount += 1;
        }
      }
    });
    return Object.values(stats)
      .map(s => ({
        name: s.nome,
        total: s.total,
        tempoMedio: s.comTempoCount > 0 ? Math.round(s.tempoTotal / s.comTempoCount) : null,
      }))
      .sort((a, b) => b.total - a.total);
  }, [concluidas]);

  // Evolução mensal
  const evolucaoMensal = useMemo(() => {
    const meses = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    const ano = new Date().getFullYear();
    return meses.map((mes, idx) => {
      const total = filtered.filter(ag => {
        const d = new Date(ag.createdAt);
        return d.getMonth() === idx && d.getFullYear() === ano;
      }).length;
      const realizadas = concluidas.filter(ag => {
        const d = new Date(ag.createdAt);
        return d.getMonth() === idx && d.getFullYear() === ano;
      }).length;
      return { mes, total, realizadas };
    });
  }, [filtered, concluidas]);

  // Transportadoras mais frequentes
  const porTransportadora = useMemo(() => {
    const counts: Record<string, number> = {};
    filtered.forEach(ag => {
      const t = ag.transportadora || "Direta";
      counts[t] = (counts[t] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [filtered]);

  const exportCSV = () => {
    const headers = ["Nome Conjunto", "Placa", "Empresa", "Transportadora", "Intervalo", "Tipo", "Com TERMAC", "Status", "Data Agendada", "Responsável Qualidade"];
    const rows = filtered.map(ag => [
      ag.nomeConjunto, ag.placa, ag.empresa, ag.transportadora, ag.intervalo,
      ag.tipoConjunto, ag.comTermac ? "Sim" : "Não", ag.status, ag.dataAgendada,
      ag.qualidadePorNome || ""
    ].join(","));
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `atruck_preventivas_${format(new Date(), 'dd-MM-yyyy')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "Exportação CSV Concluída" });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCcw className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const taxaConclusaoGeral = filtered.length > 0 ? Math.round((concluidas.length / filtered.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <p className="text-muted-foreground text-sm">Análise completa das manutenções preventivas: intervalos, empresas, TERMAC e performance da equipe.</p>
        <Button className="bg-green-600 hover:bg-green-700 text-white gap-2" onClick={exportCSV}>
          <FileSpreadsheet className="w-4 h-4" /> Exportar CSV
        </Button>
      </div>

      {/* Filtros */}
      <Card className="shadow-sm border-border/50">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4 flex-wrap items-end">
            <div className="flex-1 min-w-[180px]">
              <label className="text-sm font-medium mb-1 block text-slate-700">Período</label>
              <Select value={dateFilter} onValueChange={setDateFilter}>
                <SelectTrigger>
                  <Calendar className="w-4 h-4 mr-2 text-slate-500" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">Últimos 30 dias</SelectItem>
                  <SelectItem value="60">Últimos 60 dias</SelectItem>
                  <SelectItem value="90">Últimos 3 meses</SelectItem>
                  <SelectItem value="year">Este Ano</SelectItem>
                  <SelectItem value="all">Todo Histórico</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="text-sm font-medium mb-1 block text-slate-700">Empresa</label>
              <Select value={empresaFilter} onValueChange={setEmpresaFilter}>
                <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as Empresas</SelectItem>
                  {empresasUnicas.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="text-sm font-medium mb-1 block text-slate-700">Intervalo</label>
              <Select value={intervaloFilter} onValueChange={setIntervaloFilter}>
                <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="20H">20H</SelectItem>
                  <SelectItem value="40H">40H</SelectItem>
                  <SelectItem value="60H">60H</SelectItem>
                  <SelectItem value="80H">80H</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="ghost" size="icon" onClick={() => { setDateFilter("all"); setEmpresaFilter("all"); setIntervaloFilter("all"); }}>
              <RefreshCcw className="w-4 h-4 text-slate-500" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* KPIs principais */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-white shadow-sm border-l-4 border-l-emerald-500">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl font-bold text-slate-900">{concluidas.length}</div>
                <p className="text-xs text-muted-foreground uppercase font-bold mt-1">Concluídas</p>
              </div>
              <div className="p-2 bg-emerald-100 rounded-full">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-white shadow-sm border-l-4 border-l-blue-500">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl font-bold text-slate-900">{emAndamento.length}</div>
                <p className="text-xs text-muted-foreground uppercase font-bold mt-1">Em Andamento</p>
              </div>
              <div className="p-2 bg-blue-100 rounded-full">
                <Wrench className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-white shadow-sm border-l-4 border-l-amber-500">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl font-bold text-slate-900">{agendadas.length}</div>
                <p className="text-xs text-muted-foreground uppercase font-bold mt-1">Agendadas</p>
              </div>
              <div className="p-2 bg-amber-100 rounded-full">
                <Calendar className="w-5 h-5 text-amber-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-white shadow-sm border-l-4 border-l-violet-500">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl font-bold text-slate-900">{taxaConclusaoGeral}%</div>
                <p className="text-xs text-muted-foreground uppercase font-bold mt-1">Taxa de Conclusão</p>
              </div>
              <div className="p-2 bg-violet-100 rounded-full">
                <TrendingUp className="w-5 h-5 text-violet-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TERMAC + Por Tipo de Conjunto */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-sm border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wifi className="w-4 h-4 text-emerald-600" /> TERMAC
            </CardTitle>
            <CardDescription>Preventivas com e sem rastreio TERMAC</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-6">
              <ResponsiveContainer width="50%" height={200}>
                <PieChart>
                  <Pie data={termacData} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={4} dataKey="value">
                    {termacData.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-4 flex-1">
                {termacData.map((item, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="text-sm font-medium text-slate-700">{item.name}</span>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-slate-900">{item.value}</div>
                      <div className="text-xs text-slate-400">
                        {filtered.length > 0 ? Math.round((item.value / filtered.length) * 100) : 0}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-blue-600" /> Tipo de Conjunto
            </CardTitle>
            <CardDescription>Distribuição por configuração do conjunto</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={porTipoConjunto} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" stroke="#64748b" fontSize={12} />
                <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={12} width={70} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="value" name="Preventivas" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Mais solicitadas por intervalo */}
      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-violet-600" /> Preventivas por Intervalo (40H, 20H, etc.)
          </CardTitle>
          <CardDescription>Quantidade e taxa de conclusão por tipo de preventiva</CardDescription>
        </CardHeader>
        <CardContent>
          {porIntervalo.length === 0 ? (
            <p className="text-center text-slate-400 py-8 text-sm">Nenhuma preventiva no período selecionado.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {porIntervalo.map((item, i) => (
                <div key={i} className="p-5 rounded-xl border border-slate-100 bg-slate-50 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-black text-slate-800">{item.nome}</span>
                    <Badge className="bg-violet-100 text-violet-700 hover:bg-violet-100">{item.taxaConclusao}% ✓</Badge>
                  </div>
                  <div className="text-3xl font-black text-slate-900">{item.total}</div>
                  <div className="flex items-center gap-1 text-xs text-slate-500">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    {item.concluidas} concluídas
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-1.5 mt-1">
                    <div
                      className="bg-emerald-500 h-1.5 rounded-full transition-all"
                      style={{ width: `${item.taxaConclusao}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Evolução mensal */}
      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle>Evolução Mensal de Preventivas</CardTitle>
          <CardDescription>Total agendado vs concluído por mês (Ano Corrente)</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={evolucaoMensal}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
              <XAxis dataKey="mes" stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
              <Legend />
              <Bar dataKey="total" name="Agendadas" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="realizadas" name="Concluídas" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Por empresa */}
      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle>Preventivas por Empresa</CardTitle>
          <CardDescription>Total de preventivas realizadas por cliente</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Empresa</TableHead>
                <TableHead className="text-center">Total</TableHead>
                <TableHead className="text-center">Concluídas</TableHead>
                <TableHead className="text-center">Bitrem</TableHead>
                <TableHead className="text-center">Tritrem</TableHead>
                <TableHead className="text-center">Taxa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {porEmpresa.map((row, i) => (
                <TableRow key={i}>
                  <TableCell className="font-semibold">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      {row.empresa}
                    </div>
                  </TableCell>
                  <TableCell className="text-center font-bold">{row.total}</TableCell>
                  <TableCell className="text-center">
                    <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">{row.concluidas}</Badge>
                  </TableCell>
                  <TableCell className="text-center text-slate-600">{row.bitrem}</TableCell>
                  <TableCell className="text-center text-slate-600">{row.tritrem}</TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-slate-200 rounded-full h-1.5">
                        <div
                          className="bg-emerald-500 h-1.5 rounded-full"
                          style={{ width: `${row.total > 0 ? Math.round((row.concluidas / row.total) * 100) : 0}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-500 w-8">
                        {row.total > 0 ? Math.round((row.concluidas / row.total) * 100) : 0}%
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {porEmpresa.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-slate-400">
                    Nenhuma preventiva no período selecionado.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Transportadoras */}
      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle>Por Transportadora</CardTitle>
          <CardDescription>Preventivas distribuídas por transportadora</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={porTransportadora}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
              <XAxis dataKey="name" stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
              <Bar dataKey="value" name="Preventivas" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Performance equipe de qualidade */}
      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" /> Performance por Funcionário
          </CardTitle>
          <CardDescription>Responsáveis pela aprovação de qualidade nas preventivas concluídas</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Funcionário</TableHead>
                <TableHead className="text-center">Preventivas Aprovadas</TableHead>
                <TableHead className="text-center">Tempo Médio (min)</TableHead>
                <TableHead className="text-center">Participação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {perfFuncionario.map((f, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-600">
                        {f.name.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                      </div>
                      <span className="font-semibold">{f.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center font-bold">{f.total}</TableCell>
                  <TableCell className="text-center">
                    {f.tempoMedio != null
                      ? <Badge className="bg-blue-50 text-blue-700 hover:bg-blue-50">{f.tempoMedio} min</Badge>
                      : <span className="text-slate-400 text-xs">—</span>
                    }
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-slate-200 rounded-full h-1.5">
                        <div
                          className="bg-blue-500 h-1.5 rounded-full"
                          style={{ width: `${concluidas.length > 0 ? Math.round((f.total / concluidas.length) * 100) : 0}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-500 w-8">
                        {concluidas.length > 0 ? Math.round((f.total / concluidas.length) * 100) : 0}%
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {perfFuncionario.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-slate-400">
                    Nenhuma preventiva concluída no período selecionado.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Listagem recente */}
      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle>Preventivas Recentes</CardTitle>
          <CardDescription>Últimas 20 preventivas no período filtrado</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Conjunto / Placa</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead>Intervalo</TableHead>
                <TableHead>TERMAC</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...filtered].reverse().slice(0, 20).map((ag, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <div className="font-semibold text-sm">{ag.nomeConjunto || ag.placa}</div>
                    <div className="text-xs text-slate-400">{ag.placa}{ag.placa2 ? ` + ${ag.placa2}` : ""}</div>
                  </TableCell>
                  <TableCell className="text-sm">{ag.empresa}</TableCell>
                  <TableCell>
                    <Badge className="bg-violet-100 text-violet-700 hover:bg-violet-100 text-xs">{ag.intervalo}</Badge>
                  </TableCell>
                  <TableCell>
                    {ag.comTermac
                      ? <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-xs">✓ Sim</Badge>
                      : <Badge variant="outline" className="text-slate-400 text-xs">Não</Badge>
                    }
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">{ag.dataAgendada}</TableCell>
                  <TableCell>
                    <Badge className={
                      ag.status === "Concluída" ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100" :
                      ag.status === "Em Execução" ? "bg-blue-100 text-blue-700 hover:bg-blue-100" :
                      ag.status === "Em Qualidade" ? "bg-violet-100 text-violet-700 hover:bg-violet-100" :
                      "bg-slate-100 text-slate-600 hover:bg-slate-100"
                    }>
                      {ag.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-slate-400">
                    Nenhuma preventiva encontrada.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────
// PÁGINA PRINCIPAL
// ─────────────────────────────────────────────
export default function Reports() {
  return (
    <div className="flex flex-col gap-6 max-w-[1600px] mx-auto animate-in fade-in duration-500 pb-20">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Relatórios Gerenciais</h1>
        <p className="text-muted-foreground mt-1">Análise completa de manutenções corretivas e preventivas da frota.</p>
      </div>

      <Tabs defaultValue="preventivas">
        <TabsList className="grid w-full grid-cols-2 max-w-sm">
          <TabsTrigger value="preventivas" className="gap-2">
            <Shield className="w-4 h-4" /> Preventivas
          </TabsTrigger>
          <TabsTrigger value="corretivas" className="gap-2">
            <Wrench className="w-4 h-4" /> Corretivas
          </TabsTrigger>
        </TabsList>
        <TabsContent value="preventivas" className="mt-6">
          <ReportPreventivas />
        </TabsContent>
        <TabsContent value="corretivas" className="mt-6">
          <ReportCorretivas />
        </TabsContent>
      </Tabs>
    </div>
  );
}
