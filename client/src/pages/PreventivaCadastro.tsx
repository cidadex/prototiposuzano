import { useState, useCallback, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from "@/components/ui/select";
import { ChevronDown, ChevronLeft, Save, Shield, Zap, Wrench, Layers, Link2, Wind, Circle, Settings2 } from "lucide-react";
import {
  type TipoConjunto, type MapKey, type PontoDef,
  MAP_CONFIG as BASE_MAP_CONFIG, getPointsForMap,
  ITENS_ADICIONAIS_POR_CATEGORIA, adicionalId,
} from "@/lib/preventivaMapPoints";

// ─── Types ────────────────────────────────────────────────────────────────────
type TipoPreventiva = "20" | "40" | "60" | "80";

const ACOES = [
  "checar", "trocar", "ajustar", "lubrificar", "limpar",
  "apertar", "calibrar", "inspecionar",
] as const;

interface ChecklistItem {
  tipo: string;
  tipoConjunto: string;
  mapa: string;
  pontoId: string;
  label: string;
  ativo: boolean;
  acao: string | null;
  observacao: string | null;
  tempo: number | null;
}

// ─── Map sections UI config ───────────────────────────────────────────────────
const MAP_UI: Record<MapKey, { icon: React.ElementType; color: string }> = {
  eletrica:    { icon: Zap,       color: "text-yellow-600" },
  estrutural:  { icon: Layers,    color: "text-blue-700" },
  catracas:    { icon: Settings2, color: "text-violet-700" },
  quintaRoda:  { icon: Link2,     color: "text-cyan-700" },
  pneumatica:  { icon: Wind,      color: "text-teal-700" },
  borracharia: { icon: Circle,    color: "text-orange-700" },
  mecanica:    { icon: Wrench,    color: "text-slate-700" },
};

// ─── Point state ─────────────────────────────────────────────────────────────
const TEMPOS_PRESET = [5, 10, 15, 20, 30, 45, 60, 90, 120] as const;
type PointState = { ativo: boolean; acao: string; observacao: string; tempo: string };
function makeDefault(): PointState { return { ativo: false, acao: "", observacao: "", tempo: "" }; }

// ─── PointRow — stable component outside render to avoid focus-loss on re-render
interface PointRowProps {
  id: string;
  label: string;
  ps: PointState;
  onToggle: (id: string) => void;
  onUpdate: (id: string, patch: Partial<PointState>) => void;
}
function PointRow({ id, label, ps, onToggle, onUpdate }: PointRowProps) {
  return (
    <div className={`px-4 py-2.5 transition-colors ${ps.ativo ? "bg-blue-50/40" : ""}`}>
      <label className="flex items-center gap-3 cursor-pointer select-none">
        <Switch
          checked={ps.ativo}
          onCheckedChange={() => onToggle(id)}
          data-testid={`switch-${id}`}
          className="data-[state=checked]:bg-blue-600 flex-shrink-0"
        />
        <span className={`text-sm flex-1 ${ps.ativo ? "text-slate-800 font-medium" : "text-slate-500"}`}>
          {label}
        </span>
      </label>
      {ps.ativo && (
        <div className="mt-2 ml-11 flex flex-col sm:flex-row gap-2">
          <Select value={ps.acao || ""} onValueChange={(v) => onUpdate(id, { acao: v })}>
            <SelectTrigger
              data-testid={`acao-${id}`}
              className="h-8 text-xs w-full sm:w-36 border-slate-300"
            >
              <SelectValue placeholder="Ação..." />
            </SelectTrigger>
            <SelectContent>
              {ACOES.map((a) => (
                <SelectItem key={a} value={a} className="text-xs capitalize">
                  {a.charAt(0).toUpperCase() + a.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={ps.tempo || ""} onValueChange={(v) => onUpdate(id, { tempo: v })}>
            <SelectTrigger
              data-testid={`tempo-${id}`}
              className="h-8 text-xs w-full sm:w-28 border-slate-300"
            >
              <SelectValue placeholder="Tempo..." />
            </SelectTrigger>
            <SelectContent>
              {TEMPOS_PRESET.map((t) => (
                <SelectItem key={t} value={String(t)} className="text-xs">
                  {t} min
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            data-testid={`obs-${id}`}
            value={ps.observacao}
            onChange={(e) => onUpdate(id, { observacao: e.target.value })}
            placeholder="Observação (opcional)"
            className="h-8 text-xs border-slate-300 flex-1"
          />
        </div>
      )}
    </div>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function PreventivaCadastro() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [tipoPreventiva, setTipoPreventiva] = useState<TipoPreventiva>("20");
  const [tipoConjunto, setTipoConjunto]     = useState<TipoConjunto>("bitrem");
  const [openSections, setOpenSections]     = useState<Record<string, boolean>>({});
  // Unified state keyed by pontoId (covers both map points and category adicionais)
  const [pointStates, setPointStates]       = useState<Record<string, PointState>>({});
  const [hasChanges, setHasChanges]         = useState(false);
  const skipNextEffect = useRef(false);

  const queryKey = ["/api/preventiva-checklist", tipoPreventiva, tipoConjunto];

  const { isLoading, data: checklistData } = useQuery<ChecklistItem[]>({
    queryKey,
    queryFn: async () => {
      const res = await fetch(
        `/api/preventiva-checklist?tipo=${tipoPreventiva}&tipoConjunto=${tipoConjunto}`
      );
      if (!res.ok) throw new Error("Erro ao carregar checklist");
      return res.json() as Promise<ChecklistItem[]>;
    },
  });

  // Sync fetched data into local editable state
  useEffect(() => {
    if (!checklistData) return;
    if (skipNextEffect.current) {
      skipNextEffect.current = false;
      return;
    }
    const newPS: Record<string, PointState> = {};
    checklistData.forEach((item) => {
      newPS[item.pontoId] = {
        ativo: item.ativo,
        acao: item.acao ?? "",
        observacao: item.observacao ?? "",
        tempo: item.tempo != null ? String(item.tempo) : "",
      };
    });
    setPointStates(newPS);
    setHasChanges(false);
  }, [checklistData]);

  // ── Helpers ──────────────────────────────────────────────────────────────────
  const getPS = useCallback(
    (id: string): PointState => pointStates[id] ?? makeDefault(),
    [pointStates]
  );

  const updatePS = (id: string, patch: Partial<PointState>) => {
    setPointStates((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? makeDefault()), ...patch },
    }));
    setHasChanges(true);
  };

  const toggleAllInMap = (mapKey: MapKey, value: boolean) => {
    const mapPoints  = getPointsForMap(mapKey, tipoConjunto);
    const addItems   = ITENS_ADICIONAIS_POR_CATEGORIA[mapKey];
    setPointStates((prev) => {
      const next = { ...prev };
      mapPoints.forEach((p) => { next[p.id] = { ...(next[p.id] ?? makeDefault()), ativo: value }; });
      addItems.forEach((item) => {
        const id = adicionalId(mapKey, item);
        next[id] = { ...(next[id] ?? makeDefault()), ativo: value };
      });
      return next;
    });
    setHasChanges(true);
  };

  // Count active items in map (map points + category adicionais)
  const countActiveInMap = (mapKey: MapKey) => {
    const mapPoints = getPointsForMap(mapKey, tipoConjunto).filter((p) => getPS(p.id).ativo).length;
    const addCount  = ITENS_ADICIONAIS_POR_CATEGORIA[mapKey].filter((item) => getPS(adicionalId(mapKey, item)).ativo).length;
    return mapPoints + addCount;
  };

  const totalInMap = (mapKey: MapKey) =>
    getPointsForMap(mapKey, tipoConjunto).length + ITENS_ADICIONAIS_POR_CATEGORIA[mapKey].length;

  const totalActive = BASE_MAP_CONFIG.reduce((s, m) => s + countActiveInMap(m.key), 0);

  // ── Save ──────────────────────────────────────────────────────────────────────
  const saveMutation = useMutation({
    mutationFn: async () => {
      const items: Omit<ChecklistItem, "id">[] = [];

      BASE_MAP_CONFIG.forEach(({ key }) => {
        // Map points
        getPointsForMap(key, tipoConjunto).forEach((p) => {
          const ps = getPS(p.id);
          items.push({
            tipo: tipoPreventiva, tipoConjunto,
            mapa: key,
            pontoId: p.id,
            label: p.label,
            ativo: ps.ativo,
            acao: ps.ativo ? (ps.acao || null) : null,
            observacao: ps.ativo ? (ps.observacao || null) : null,
            tempo: ps.ativo && ps.tempo ? Number(ps.tempo) : null,
          });
        });
        // Category additional items
        ITENS_ADICIONAIS_POR_CATEGORIA[key].forEach((item) => {
          const id = adicionalId(key, item);
          const ps = getPS(id);
          items.push({
            tipo: tipoPreventiva, tipoConjunto,
            mapa: `adicional-${key}`,
            pontoId: id,
            label: item,
            ativo: ps.ativo,
            acao: ps.ativo ? (ps.acao || null) : null,
            observacao: ps.ativo ? (ps.observacao || null) : null,
            tempo: ps.ativo && ps.tempo ? Number(ps.tempo) : null,
          });
        });
      });

      await apiRequest("POST", "/api/preventiva-checklist", {
        tipo: tipoPreventiva,
        tipoConjunto,
        items,
      });
    },
    onSuccess: () => {
      setHasChanges(false);
      skipNextEffect.current = true;
      queryClient.invalidateQueries({ queryKey });
      toast({
        title: "Salvo!",
        description: `Preventiva ${tipoPreventiva}H (${tipoConjunto}) configurada com sucesso.`,
      });
    },
    onError: () => {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    },
  });

  const resetState = () => { setPointStates({}); setHasChanges(false); };

  // Stable callbacks for PointRow (prevents focus loss on re-render)
  const handleToggle = useCallback((id: string) => {
    setPointStates((prev) => {
      const cur = prev[id] ?? makeDefault();
      return { ...prev, [id]: { ...cur, ativo: !cur.ativo } };
    });
    setHasChanges(true);
  }, []);

  const handleUpdate = useCallback((id: string, patch: Partial<PointState>) => {
    setPointStates((prev) => ({ ...prev, [id]: { ...(prev[id] ?? makeDefault()), ...patch } }));
    setHasChanges(true);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Standalone top bar */}
      <div className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => setLocation("/preventiva")}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-600"
            data-testid="button-voltar-preventiva-cadastro"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex-1">
            <h1 className="font-black text-slate-900 text-sm sm:text-base">Configuração de Intervalos</h1>
            <p className="text-xs text-slate-400">Configure os itens de cada tipo de preventiva</p>
          </div>
          <Badge variant="outline" className="text-slate-600 border-slate-300 hidden sm:flex">
            {totalActive} ativo{totalActive !== 1 ? "s" : ""}
          </Badge>
          <Button
            data-testid="button-salvar-checklist"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || !hasChanges}
            className="bg-blue-700 hover:bg-blue-800 text-white"
            size="sm"
          >
            <Save className="w-4 h-4 mr-1.5" />
            {saveMutation.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-4 md:p-6">
        {/* Header */}
        <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Shield className="w-5 h-5 text-blue-700" />
              <h1 className="text-xl font-bold text-slate-800">Pré-cadastro Preventiva</h1>
            </div>
            <p className="text-sm text-slate-500">
              Configure os itens que serão executados em cada tipo de preventiva.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="text-slate-600 border-slate-300">
              {totalActive} ativo{totalActive !== 1 ? "s" : ""}
            </Badge>
            <Button
              data-testid="button-salvar-checklist-2"
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !hasChanges}
              className="bg-blue-700 hover:bg-blue-800 text-white"
            >
              <Save className="w-4 h-4 mr-1.5" />
              {saveMutation.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </div>

        {/* Tipo conjunto toggle */}
        <div className="mb-5 flex gap-2">
          {(["bitrem", "tritrem"] as TipoConjunto[]).map((tc) => (
            <button
              key={tc}
              data-testid={`button-conjunto-${tc}`}
              onClick={() => { resetState(); setTipoConjunto(tc); }}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-all ${
                tipoConjunto === tc
                  ? "bg-blue-700 text-white border-blue-700"
                  : "bg-white text-slate-600 border-slate-300 hover:border-blue-400"
              }`}
            >
              {tc === "bitrem" ? "Bitrem" : "Tritrem"}
            </button>
          ))}
        </div>

        {/* Tabs 20H / 40H / 60H / 80H */}
        <Tabs
          value={tipoPreventiva}
          onValueChange={(v) => { resetState(); setTipoPreventiva(v as TipoPreventiva); }}
        >
          <TabsList className="mb-5 bg-white border border-slate-200 rounded-lg p-1 h-auto gap-1">
            {(["20", "40", "60", "80"] as TipoPreventiva[]).map((t) => (
              <TabsTrigger
                key={t}
                value={t}
                data-testid={`tab-preventiva-${t}`}
                className="rounded-md px-4 py-1.5 text-sm font-semibold data-[state=active]:bg-blue-700 data-[state=active]:text-white"
              >
                {t}H
              </TabsTrigger>
            ))}
          </TabsList>

          {(["20", "40", "60", "80"] as TipoPreventiva[]).map((t) => (
            <TabsContent key={t} value={t} className="mt-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-16 text-slate-400 text-sm">
                  Carregando...
                </div>
              ) : (
                <div className="space-y-3">
                  {BASE_MAP_CONFIG.map(({ key, label }) => {
                    const { icon: Icon, color } = MAP_UI[key];
                    const active  = countActiveInMap(key);
                    const total   = totalInMap(key);
                    const sKey    = `${t}-${key}`;
                    const isOpen  = openSections[sKey] ?? false;
                    const mapPoints  = getPointsForMap(key, tipoConjunto);
                    const addItems   = ITENS_ADICIONAIS_POR_CATEGORIA[key];

                    return (
                      <Collapsible
                        key={key}
                        open={isOpen}
                        onOpenChange={(v) => setOpenSections((p) => ({ ...p, [sKey]: v }))}
                      >
                        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                          {/* Section header */}
                          <div className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors">
                            <CollapsibleTrigger
                              data-testid={`section-${key}`}
                              className="flex items-center gap-3 flex-1 text-left min-w-0"
                            >
                              <Icon className={`w-4 h-4 flex-shrink-0 ${color}`} />
                              <span className="font-semibold text-slate-700 flex-1 text-left">{label}</span>
                              <span className={`text-xs font-medium ${active > 0 ? "text-blue-600" : "text-slate-400"}`}>
                                {active}/{total}
                              </span>
                            </CollapsibleTrigger>
                            <div className="flex gap-2 items-center ml-2 flex-shrink-0">
                              <button
                                data-testid={`button-all-${key}`}
                                onClick={() => toggleAllInMap(key, true)}
                                className="text-[10px] font-semibold text-blue-600 hover:underline"
                              >
                                Todos
                              </button>
                              <span className="text-slate-300">|</span>
                              <button
                                data-testid={`button-none-${key}`}
                                onClick={() => toggleAllInMap(key, false)}
                                className="text-[10px] font-semibold text-slate-400 hover:underline"
                              >
                                Nenhum
                              </button>
                            </div>
                            <CollapsibleTrigger className="flex-shrink-0 ml-1">
                              <ChevronDown
                                className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
                              />
                            </CollapsibleTrigger>
                          </div>

                          <CollapsibleContent>
                            <div className="border-t border-slate-100">
                              {/* Map points */}
                              <div className="divide-y divide-slate-50">
                                {mapPoints.map((pt: PontoDef) => (
                                  <PointRow
                                    key={pt.id}
                                    id={pt.id}
                                    label={pt.label}
                                    ps={getPS(pt.id)}
                                    onToggle={handleToggle}
                                    onUpdate={handleUpdate}
                                  />
                                ))}
                              </div>

                              {/* Itens adicionais per category */}
                              <div className="border-t border-dashed border-slate-200 bg-slate-50/50">
                                <div className="px-4 py-2 flex items-center gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Itens Adicionais
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    ({addItems.filter((item) => getPS(adicionalId(key, item)).ativo).length}/{addItems.length} ativos)
                                  </span>
                                </div>
                                <div className="divide-y divide-slate-100">
                                  {addItems.map((item) => {
                                    const addId = adicionalId(key, item);
                                    return (
                                      <PointRow
                                        key={item}
                                        id={addId}
                                        label={item}
                                        ps={getPS(addId)}
                                        onToggle={handleToggle}
                                        onUpdate={handleUpdate}
                                      />
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </CollapsibleContent>
                        </div>
                      </Collapsible>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </div>

      {/* Floating save */}
      {hasChanges && (
        <div className="fixed bottom-6 right-6 z-50">
          <Button
            data-testid="button-salvar-fixed"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="bg-blue-700 hover:bg-blue-800 text-white shadow-lg px-5 py-2.5"
          >
            <Save className="w-4 h-4 mr-1.5" />
            {saveMutation.isPending ? "Salvando..." : "Salvar alterações"}
          </Button>
        </div>
      )}
    </div>
  );
}
