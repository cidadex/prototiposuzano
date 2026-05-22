import { useMemo, useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { fetchAllOS, OS, OSItem } from "@/lib/osApi";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, Cell, ReferenceLine, LabelList,
} from "recharts";
import {
  BarChart3, Calendar, Download, RefreshCcw, TrendingUp, Timer, Layers,
  Activity, Gauge,
} from "lucide-react";
import { format, parseISO, differenceInMinutes, eachDayOfInterval, startOfDay, isAfter, subDays, isSameMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { toast } from "@/hooks/use-toast";

const CAT_COLORS: Record<string, string> = {
  estrutural: "#3b82f6",
  pneumatica: "#8b5cf6",
  borracharia: "#f59e0b",
  mecanica: "#ef4444",
  eletrica: "#eab308",
  suspensao: "#06b6d4",
  catracas: "#14b8a6",
  "5roda": "#ec4899",
};

const CAT_LABELS: Record<string, string> = {
  estrutural: "Estrutural",
  pneumatica: "Pneumática",
  borracharia: "Borracharia",
  mecanica: "Mecânica",
  eletrica: "Elétrica",
  suspensao: "Suspensão",
  catracas: "Catracas",
  "5roda": "5ª Roda",
};

const CATEGORIES = Object.keys(CAT_COLORS);

const META_MINUTOS = 120;
const QUICK_LIMITE = 30;

function conjuntoLabel(os: OS): string {
  const placas = [os.placa, os.placa2, os.placa3].filter(Boolean) as string[];
  return placas.length > 1 ? placas.join(" / ") : os.placa;
}

function osDurationMinutes(os: OS): number {
  if (os.inicioManutencao && os.fimManutencao) {
    return Math.max(0, differenceInMinutes(parseISO(os.fimManutencao), parseISO(os.inicioManutencao)));
  }
  if (os.dataFinalizacao) {
    return Math.max(0, differenceInMinutes(parseISO(os.dataFinalizacao), parseISO(os.dataCriacao)));
  }
  return 0;
}

function osIsFinished(os: OS): boolean {
  return Boolean(os.dataFinalizacao) || os.status === "finalizada" || Boolean(os.fimManutencao);
}

function categoriaKey(item: OSItem): string {
  const c = (item.categoria || "").toLowerCase().trim();
  if (CAT_COLORS[c]) return c;
  if (c.includes("estrut")) return "estrutural";
  if (c.includes("pneum")) return "pneumatica";
  if (c.includes("borrach")) return "borracharia";
  if (c.includes("mecan")) return "mecanica";
  if (c.includes("elet")) return "eletrica";
  if (c.includes("susp")) return "suspensao";
  if (c.includes("catrac")) return "catracas";
  if (c.includes("roda") || c.includes("5")) return "5roda";
  return c;
}

function osTotalItemMinutes(os: OS): number {
  return os.itens.reduce((sum, it) => sum + (it.tempoEstimado || 0), 0);
}

function categoriaTimeMinutes(os: OS, catKey: string): number {
  return os.itens
    .filter((it) => categoriaKey(it) === catKey)
    .reduce((sum, it) => sum + (it.tempoEstimado || 0), 0);
}

function distributeOSDuration(os: OS): Record<string, number> {
  const totalDuration = osDurationMinutes(os);
  const itemTotal = osTotalItemMinutes(os);
  const result: Record<string, number> = {};
  if (itemTotal > 0 && totalDuration > 0) {
    for (const cat of CATEGORIES) {
      const catMin = categoriaTimeMinutes(os, cat);
      if (catMin > 0) {
        result[cat] = (catMin / itemTotal) * totalDuration;
      }
    }
    return result;
  }
  for (const cat of CATEGORIES) {
    const catMin = categoriaTimeMinutes(os, cat);
    if (catMin > 0) result[cat] = catMin;
  }
  return result;
}

function fmtHours(min: number): string {
  if (min < 60) return `${Math.round(min)}m`;
  const h = min / 60;
  return `${h.toFixed(1)}h`;
}

export default function DashboardsCorretiva() {
  const [dateFilter, setDateFilter] = useState<string>("30");
  const [companyFilter, setCompanyFilter] = useState<string>("all");
  const exportRef = useRef<HTMLDivElement>(null);

  const { data: osList = [], isLoading } = useQuery<OS[]>({
    queryKey: ["os"],
    queryFn: fetchAllOS,
  });

  const empresas = useMemo(() => {
    const set = new Set<string>();
    osList.forEach((os) => os.empresa && set.add(os.empresa));
    return Array.from(set).sort();
  }, [osList]);

  const dateRange = useMemo(() => {
    const end = new Date();
    if (dateFilter === "all") {
      const oldest = osList.reduce<Date | null>((acc, os) => {
        const d = parseISO(os.dataCriacao);
        return !acc || d < acc ? d : acc;
      }, null);
      return { start: oldest || subDays(end, 30), end };
    }
    const days = parseInt(dateFilter, 10);
    return { start: subDays(end, days - 1), end };
  }, [dateFilter, osList]);

  const filtered = useMemo(() => {
    return osList.filter((os) => {
      const d = parseISO(os.dataCriacao);
      if (isAfter(dateRange.start, d)) return false;
      if (companyFilter !== "all" && os.empresa !== companyFilter) return false;
      return true;
    });
  }, [osList, dateRange, companyFilter]);

  // OS finalizadas apenas — base canônica para todos os painéis gerenciais.
  const finishedOS = useMemo(() => filtered.filter(osIsFinished), [filtered]);

  // Distribuição de tempo por categoria, calculada uma vez por OS
  // e reutilizada por todos os painéis (evita O(N * cats * panels)).
  const distByOS = useMemo(() => {
    const m = new Map<number, Record<string, number>>();
    finishedOS.forEach((os) => m.set(os.id, distributeOSDuration(os)));
    return m;
  }, [finishedOS]);

  // ─── 6.1 Top 20 Conjuntos: Permanência por Serviço e Total ───
  const topConjuntos = useMemo(() => {
    const map = new Map<string, { name: string; conjunto: string; total: number; cats: Record<string, number> }>();
    finishedOS.forEach((os) => {
      const key = conjuntoLabel(os);
      const dist = distByOS.get(os.id) || {};
      const entry = map.get(key) || { name: key, conjunto: os.tipoConjunto || "", total: 0, cats: {} };
      for (const cat of CATEGORIES) {
        const v = dist[cat] || 0;
        entry.cats[cat] = (entry.cats[cat] || 0) + v;
        entry.total += v;
      }
      map.set(key, entry);
    });
    return Array.from(map.values())
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 20)
      .map((c) => {
        const totalH = c.total / 60;
        const row: any = { name: c.name, total: totalH, totalLabel: `${totalH.toFixed(1)}h` };
        for (const cat of CATEGORIES) {
          row[cat] = (c.cats[cat] || 0) / 60;
        }
        return row;
      });
  }, [finishedOS, distByOS]);

  // ─── 6.2 Comparativo: Frequência vs. Severidade ───
  const frequenciaVsSeveridade = useMemo(() => {
    const stats: Record<string, { freq: number; sevMin: number }> = {};
    const totalOS = finishedOS.length;
    let totalMin = 0;

    finishedOS.forEach((os) => {
      const dist = distByOS.get(os.id) || {};
      const cats = new Set<string>();
      os.itens.forEach((it) => {
        const k = categoriaKey(it);
        if (CAT_COLORS[k]) cats.add(k);
      });
      cats.forEach((cat) => {
        if (!stats[cat]) stats[cat] = { freq: 0, sevMin: 0 };
        stats[cat].freq += 1;
        stats[cat].sevMin += dist[cat] || 0;
        totalMin += dist[cat] || 0;
      });
    });

    const frequencia = Object.entries(stats)
      .map(([cat, v]) => {
        const percent = totalOS > 0 ? (v.freq / totalOS) * 100 : 0;
        return {
          cat,
          name: CAT_LABELS[cat] || cat,
          value: v.freq,
          percent,
          label: `${v.freq} (${percent.toFixed(0)}%)`,
          color: CAT_COLORS[cat] || "#64748b",
        };
      })
      .sort((a, b) => b.value - a.value);

    const severidade = Object.entries(stats)
      .map(([cat, v]) => {
        const valueH = v.sevMin / 60;
        const percent = totalMin > 0 ? (v.sevMin / totalMin) * 100 : 0;
        return {
          cat,
          name: CAT_LABELS[cat] || cat,
          value: valueH,
          valueMin: v.sevMin,
          percent,
          label: `${valueH.toFixed(1)}h (${percent.toFixed(0)}%)`,
          color: CAT_COLORS[cat] || "#64748b",
        };
      })
      .sort((a, b) => b.value - a.value);

    return { frequencia, severidade, totalOS };
  }, [finishedOS, distByOS]);

  // ─── 6.3 e 6.4 Aggregação diária ───
  const dailyData = useMemo(() => {
    const days = eachDayOfInterval({ start: dateRange.start, end: dateRange.end });
    const buckets = new Map<string, { day: Date; durations: number[] }>();
    days.forEach((d) => {
      buckets.set(format(d, "yyyy-MM-dd"), { day: d, durations: [] });
    });
    finishedOS.forEach((os) => {
      const dur = osDurationMinutes(os);
      if (dur <= 0) return;
      const refDate = os.fimManutencao || os.dataFinalizacao || os.dataCriacao;
      const key = format(parseISO(refDate), "yyyy-MM-dd");
      const b = buckets.get(key);
      if (b) b.durations.push(dur);
    });

    return Array.from(buckets.values()).map((b) => {
      const count = b.durations.length;
      const avg = count > 0 ? b.durations.reduce((a, c) => a + c, 0) / count : 0;
      const quick = b.durations.filter((d) => d < QUICK_LIMITE).length;
      const ontime = b.durations.filter((d) => d >= QUICK_LIMITE && d <= META_MINUTOS).length;
      const late = b.durations.filter((d) => d > META_MINUTOS).length;
      return {
        date: b.day,
        dayLabel: format(b.day, "dd/MM"),
        avg,
        count,
        quick,
        ontime,
        late,
      };
    });
  }, [filtered, dateRange]);

  // KPIs (compartilhados por 6.3 e 6.4) — base canônica = finishedOS
  const kpis = useMemo(() => {
    const durations = finishedOS.map(osDurationMinutes).filter((d) => d > 0);
    const total = durations.length;
    const onTime = durations.filter((d) => d <= META_MINUTOS).length;
    const quick = durations.filter((d) => d < QUICK_LIMITE).length;
    const avg = total > 0 ? durations.reduce((a, c) => a + c, 0) / total : 0;
    return {
      total,
      pctOnTime: total > 0 ? (onTime / total) * 100 : 0,
      pctQuick: total > 0 ? (quick / total) * 100 : 0,
      avgMin: avg,
    };
  }, [finishedOS]);

  const exportPDF = async () => {
    if (!exportRef.current) return;
    toast({ title: "Gerando PDF...", description: "Aguarde alguns segundos." });
    try {
      const canvas = await html2canvas(exportRef.current, { backgroundColor: "#ffffff", scale: 1.5 });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pdfHeight;
      }
      pdf.save(`atruck_dashboards_corretiva_${format(new Date(), "ddMMyyyy_HHmm")}.pdf`);
      toast({ title: "PDF exportado com sucesso" });
    } catch (e) {
      toast({ title: "Erro ao exportar PDF", variant: "destructive" });
    }
  };

  const periodLabel = useMemo(() => {
    if (dateFilter === "all") return "TODO HISTÓRICO";
    if (isSameMonth(dateRange.start, dateRange.end)) {
      return format(dateRange.end, "MMMM/yyyy", { locale: ptBR }).toUpperCase();
    }
    return `${format(dateRange.start, "dd/MM", { locale: ptBR })} – ${format(dateRange.end, "dd/MM/yyyy", { locale: ptBR })}`;
  }, [dateFilter, dateRange]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCcw className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Cabeçalho + filtros */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-primary" />
            Anexo 4 — 6. Relatórios Gerenciais e Dashboards de Corretiva
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Análise gerencial de tempo de box, frequência, severidade e cumprimento de metas.
          </p>
        </div>
        <Button
          variant="outline"
          className="gap-2"
          onClick={exportPDF}
          data-testid="button-export-pdf"
        >
          <Download className="w-4 h-4" /> Exportar PDF
        </Button>
      </div>

      <Card className="shadow-sm border-border/50">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4 flex-wrap items-end">
            <div className="flex-1 min-w-[200px]">
              <label className="text-sm font-medium mb-1 block text-slate-700">Período</label>
              <Select value={dateFilter} onValueChange={setDateFilter}>
                <SelectTrigger data-testid="select-period">
                  <Calendar className="w-4 h-4 mr-2 text-slate-500" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Últimos 7 dias</SelectItem>
                  <SelectItem value="14">Últimos 14 dias</SelectItem>
                  <SelectItem value="30">Últimos 30 dias</SelectItem>
                  <SelectItem value="60">Últimos 60 dias</SelectItem>
                  <SelectItem value="90">Últimos 90 dias</SelectItem>
                  <SelectItem value="all">Todo histórico</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="text-sm font-medium mb-1 block text-slate-700">Empresa</label>
              <Select value={companyFilter} onValueChange={setCompanyFilter}>
                <SelectTrigger data-testid="select-company">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as empresas</SelectItem>
                  {empresas.map((e) => (
                    <SelectItem key={e} value={e}>{e}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="text-sm text-muted-foreground flex flex-col">
              <span><strong>{filtered.length}</strong> O.S. no período</span>
              <span className="text-xs">
                {format(dateRange.start, "dd/MM/yyyy", { locale: ptBR })} – {format(dateRange.end, "dd/MM/yyyy", { locale: ptBR })}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <div ref={exportRef} className="flex flex-col gap-6 bg-white p-2">
        {/* ─── 6.1 Top 20 Conjuntos ─────────────────────────────── */}
        <Card className="shadow-sm border-border/50" data-testid="card-top-conjuntos">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="w-full text-center">
                <CardTitle className="text-base font-bold tracking-wide uppercase text-slate-800">
                  TOP 20 CONJUNTOS — PERMANÊNCIA POR SERVIÇO E TOTAL — {periodLabel}
                </CardTitle>
                <CardDescription className="mt-1">
                  Carretas com maior tempo de box (apenas O.S. finalizadas), segmentado por categoria de serviço.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {topConjuntos.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-12">Sem dados para o período selecionado.</p>
            ) : (
              <ResponsiveContainer width="100%" height={Math.max(350, topConjuntos.length * 28)}>
                <BarChart layout="vertical" data={topConjuntos} margin={{ left: 40, right: 60, top: 10, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                  <XAxis
                    type="number"
                    stroke="#64748b"
                    fontSize={11}
                    tickFormatter={(v) => `${v.toFixed(0)}h`}
                    label={{ value: "Horas Totais Acumuladas", position: "insideBottom", offset: -15, fill: "#475569", fontSize: 11, fontWeight: 600 }}
                  />
                  <YAxis dataKey="name" type="category" stroke="#1f2937" fontSize={11} width={130} tick={{ fontWeight: 600 }} />
                  <Tooltip
                    formatter={(v: any, key: any) => [`${Number(v).toFixed(1)}h`, CAT_LABELS[key] || key]}
                    contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v) => CAT_LABELS[v] || v} />
                  {CATEGORIES.map((cat, i) => (
                    <Bar
                      key={cat}
                      dataKey={cat}
                      stackId="a"
                      fill={CAT_COLORS[cat]}
                      name={cat}
                    >
                      {i === CATEGORIES.length - 1 && (
                        <LabelList
                          dataKey="totalLabel"
                          position="right"
                          style={{ fill: "#1f2937", fontSize: 11, fontWeight: 700 }}
                        />
                      )}
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* ─── 6.2 Comparativo: Frequência vs. Severidade ───────── */}
        <Card className="shadow-sm border-border/50" data-testid="card-comparativo">
          <CardHeader>
            <div className="w-full text-center">
              <CardTitle className="text-base font-bold tracking-wide uppercase text-slate-800">
                COMPARATIVO ANALÍTICO: FREQUÊNCIA VS. SEVERIDADE — {periodLabel}
              </CardTitle>
              <CardDescription className="mt-1">
                Volumetria (qtd de O.S.) versus severidade (tempo total) por categoria de serviço.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div data-testid="card-frequencia">
                <p className="text-xs font-bold uppercase text-slate-700 text-center mb-2 tracking-wider">
                  Volumetria (Quantidade O.S.)
                </p>
                {frequenciaVsSeveridade.frequencia.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-12">Sem dados.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={320}>
                    <BarChart layout="vertical" data={frequenciaVsSeveridade.frequencia} margin={{ left: 20, right: 80, bottom: 25 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis
                        type="number"
                        stroke="#64748b"
                        fontSize={11}
                        label={{ value: "Quantidade e Participação", position: "insideBottom", offset: -10, fill: "#475569", fontSize: 11, fontWeight: 600 }}
                      />
                      <YAxis dataKey="name" type="category" stroke="#1f2937" fontSize={12} width={100} tick={{ fontWeight: 600 }} />
                      <Tooltip
                        formatter={(v: any, _k, p: any) =>
                          [`${v} O.S. (${(p?.payload?.percent ?? 0).toFixed(1)}% das O.S.)`, "Frequência"]
                        }
                        contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }}
                      />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                        {frequenciaVsSeveridade.frequencia.map((d, i) => (
                          <Cell key={i} fill={d.color} />
                        ))}
                        <LabelList
                          dataKey="label"
                          position="right"
                          style={{ fill: "#1f2937", fontSize: 11, fontWeight: 600 }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div data-testid="card-severidade">
                <p className="text-xs font-bold uppercase text-slate-700 text-center mb-2 tracking-wider">
                  Severidade (Tempo Total)
                </p>
                {frequenciaVsSeveridade.severidade.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-12">Sem dados.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={320}>
                    <BarChart layout="vertical" data={frequenciaVsSeveridade.severidade} margin={{ left: 20, right: 90, bottom: 25 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis
                        type="number"
                        stroke="#64748b"
                        fontSize={11}
                        tickFormatter={(v) => `${v.toFixed(0)}h`}
                        label={{ value: "Horas Totais e Participação", position: "insideBottom", offset: -10, fill: "#475569", fontSize: 11, fontWeight: 600 }}
                      />
                      <YAxis dataKey="name" type="category" stroke="#1f2937" fontSize={12} width={100} tick={{ fontWeight: 600 }} />
                      <Tooltip
                        formatter={(_v: any, _k, p: any) =>
                          [
                            `${(p?.payload?.value ?? 0).toFixed(1)}h (${(p?.payload?.percent ?? 0).toFixed(1)}% do tempo)`,
                            "Tempo total",
                          ]
                        }
                        contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }}
                      />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                        {frequenciaVsSeveridade.severidade.map((d, i) => (
                          <Cell key={i} fill={d.color} />
                        ))}
                        <LabelList
                          dataKey="label"
                          position="right"
                          style={{ fill: "#1f2937", fontSize: 11, fontWeight: 600 }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* KPIs compartilhados 6.3/6.4 */}
        <Card className="shadow-sm border-border/50">
          <CardContent className="p-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="flex items-center gap-3" data-testid="kpi-total">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-blue-100 shrink-0">
                  <BarChart3 className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-900 leading-tight">{kpis.total}</div>
                  <p className="text-[11px] text-muted-foreground uppercase font-semibold">Total Executado</p>
                </div>
              </div>
              <div className="flex items-center gap-3" data-testid="kpi-no-prazo">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-green-100 shrink-0">
                  <Activity className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-900 leading-tight">{kpis.pctOnTime.toFixed(1)}%</div>
                  <p className="text-[11px] text-muted-foreground uppercase font-semibold">No Prazo (&lt;120m)</p>
                </div>
              </div>
              <div className="flex items-center gap-3" data-testid="kpi-quick">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-amber-100 shrink-0">
                  <TrendingUp className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-900 leading-tight">{kpis.pctQuick.toFixed(1)}%</div>
                  <p className="text-[11px] text-muted-foreground uppercase font-semibold">Quick Service (&lt;30m)</p>
                </div>
              </div>
              <div className="flex items-center gap-3" data-testid="kpi-avg">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-purple-100 shrink-0">
                  <Timer className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-900 leading-tight">{fmtHours(kpis.avgMin)}</div>
                  <p className="text-[11px] text-muted-foreground uppercase font-semibold">Tempo Médio Geral</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ─── 6.3 Tempo Médio de Corretivas ────────────────────── */}
        <Card className="shadow-sm border-border/50" data-testid="card-tempo-medio">
          <CardHeader>
            <div className="w-full text-center">
              <CardTitle className="text-base font-bold tracking-wide uppercase text-slate-800">
                TEMPO MÉDIO DE CORRETIVAS — {periodLabel}
              </CardTitle>
              <CardDescription className="mt-1">
                Cumprimento da meta diária. Linha pontilhada = meta de {META_MINUTOS} minutos. Vermelho = acima do limite.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {dailyData.every((d) => d.count === 0) ? (
              <p className="text-sm text-muted-foreground text-center py-12">Sem O.S. finalizadas no período.</p>
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={dailyData} margin={{ left: 10, right: 10, top: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="dayLabel" stroke="#64748b" fontSize={11} interval="preserveStartEnd" />
                  <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `${v}m`} />
                  <Tooltip
                    formatter={(v: any) => [`${Number(v).toFixed(0)} min`, "Tempo médio"]}
                    contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }}
                  />
                  <ReferenceLine
                    y={META_MINUTOS}
                    stroke="#1e3a8a"
                    strokeDasharray="4 4"
                    label={{ value: `Meta ${META_MINUTOS}m`, position: "right", fill: "#1e3a8a", fontSize: 11, fontWeight: 600 }}
                  />
                  <Bar dataKey="avg" radius={[4, 4, 0, 0]}>
                    {dailyData.map((d, i) => (
                      <Cell key={i} fill={d.avg > META_MINUTOS ? "#ef4444" : "#3b82f6"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
            <div className="flex gap-4 text-xs text-muted-foreground mt-3 justify-center">
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-blue-500" /> Dentro do prazo (≤120m)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-red-500" /> Acima do limite (&gt;120m)
              </span>
            </div>
          </CardContent>
        </Card>

        {/* ─── 6.4 Quantidade de Corretivas ─────────────────────── */}
        <Card className="shadow-sm border-border/50" data-testid="card-quantidade">
          <CardHeader>
            <div className="w-full text-center">
              <CardTitle className="text-base font-bold tracking-wide uppercase text-slate-800">
                QUANTIDADE DE CORRETIVAS E TEMPO DE ATENDIMENTO — {periodLabel}
              </CardTitle>
              <CardDescription className="mt-1">
                Volume diário de O.S. segmentado pela eficiência do atendimento.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {dailyData.every((d) => d.count === 0) ? (
              <p className="text-sm text-muted-foreground text-center py-12">Sem O.S. finalizadas no período.</p>
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={dailyData} margin={{ left: 10, right: 10, top: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="dayLabel" stroke="#64748b" fontSize={11} interval="preserveStartEnd" />
                  <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }}
                    formatter={(v, n) => {
                      const labels: Record<string, string> = {
                        quick: "Quick Service (<30m)",
                        ontime: "No Prazo (30–120m)",
                        late: "Fora do Prazo (>120m)",
                      };
                      return [v, labels[String(n)] || String(n)];
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 12 }}
                    formatter={(v) => {
                      const labels: Record<string, string> = {
                        quick: "Quick Service (<30m)",
                        ontime: "No Prazo (30–120m)",
                        late: "Fora do Prazo (>120m)",
                      };
                      return labels[v] || v;
                    }}
                  />
                  <Bar dataKey="quick" stackId="a" fill="#facc15" />
                  <Bar dataKey="ontime" stackId="a" fill="#22c55e" />
                  <Bar dataKey="late" stackId="a" fill="#ef4444" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2 justify-end text-xs text-muted-foreground">
        <Badge variant="outline" className="gap-1">
          <RefreshCcw className="w-3 h-3" /> Dados em tempo real
        </Badge>
      </div>
    </div>
  );
}
