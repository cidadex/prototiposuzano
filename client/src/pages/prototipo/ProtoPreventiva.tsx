import { useState } from "react";
import {
  Calendar, CheckCircle2, Clock, Building2, ChevronRight,
  Check, X, Truck, Printer, ShieldCheck, FileText, Play,
  BarChart3,
} from "lucide-react";
import { MOCK_AGENDAMENTOS, EMPRESA, TRANSPORTADORAS, formatDate, type ProtoAgendamento } from "./ProtoData";
import { ProtoMap, ProtoPneuSVGMap, ProtoCatracasSVGMap } from "./ProtoMaps";

type PointStatus = "untouched" | "ok" | "manut";

const MAP_ORDER = ["borracharia", "mecanica", "eletrica", "estrutural", "catracas", "quintaRoda", "pneumatica"];
const MAP_LABELS: Record<string, string> = {
  borracharia: "Pneus e Rodas", mecanica: "Mecânica", eletrica: "Elétrica",
  estrutural: "Estrutural", catracas: "Catracas", quintaRoda: "5ª Roda", pneumatica: "Pneumática",
};

export interface ChecklistItem {
  id: string;
  mapa: string;
  label: string;
  acao: string;
  executado: boolean;
  aprovado: boolean;
  obs: string;
}

export function buildChecklist(intervalo: string): ChecklistItem[] {
  const base = [
    { id: "pneu-1", mapa: "borracharia", label: "Verificar calibragem de todos os pneus", acao: "Regular" },
    { id: "pneu-2", mapa: "borracharia", label: "Inspecionar desgaste dos pneus", acao: "Verificar" },
    { id: "pneu-3", mapa: "borracharia", label: "Verificar porcas de roda", acao: "Apertar" },
    { id: "mec-1", mapa: "mecanica", label: "Verificar folga dos cubos", acao: "Verificar" },
    { id: "mec-2", mapa: "mecanica", label: "Trocar graxa dos rolamentos", acao: "Lubrificar" },
    { id: "ele-1", mapa: "eletrica", label: "Testar luzes de sinalização", acao: "Verificar" },
    { id: "ele-2", mapa: "eletrica", label: "Verificar chicote elétrico", acao: "Inspecionar" },
    { id: "est-1", mapa: "estrutural", label: "Inspecionar chassi por trincas", acao: "Verificar" },
    { id: "est-2", mapa: "estrutural", label: "Verificar para-lamas e para-choques", acao: "Inspecionar" },
    { id: "catr-1", mapa: "catracas", label: "Lubrificar catracas L/E e L/D", acao: "Lubrificar" },
    { id: "catr-2", mapa: "catracas", label: "Verificar tensão das catracas", acao: "Regular" },
    { id: "qr-1", mapa: "quintaRoda", label: "Lubrificar pino-rei", acao: "Lubrificar" },
    { id: "qr-2", mapa: "quintaRoda", label: "Verificar folga da 5ª roda", acao: "Regular" },
    { id: "pne-1", mapa: "pneumatica", label: "Drenar acumuladores de ar", acao: "Dreno" },
    { id: "pne-2", mapa: "pneumatica", label: "Verificar mangueiras pneumáticas", acao: "Inspecionar" },
  ];

  const extra40 = [
    { id: "mec-3", mapa: "mecanica", label: "Trocar óleo dos hubs", acao: "Trocar" },
    { id: "ele-3", mapa: "eletrica", label: "Verificar sistema ABS", acao: "Testar" },
    { id: "est-3", mapa: "estrutural", label: "Inspecionar soldas do chassi", acao: "Verificar" },
  ];

  const extra60 = [
    { id: "mec-4", mapa: "mecanica", label: "Substituir pastilhas de freio", acao: "Trocar" },
    { id: "catr-3", mapa: "catracas", label: "Verificar parafusos de fixação", acao: "Apertar" },
    { id: "pneu-4", mapa: "borracharia", label: "Rodízio de pneus", acao: "Rodar" },
  ];

  const extra80 = [
    { id: "mec-5", mapa: "mecanica", label: "Overhaul completo do eixo", acao: "Revisar" },
    { id: "est-4", mapa: "estrutural", label: "Pintura anticorrosiva", acao: "Pintar" },
    { id: "ele-4", mapa: "eletrica", label: "Substituir chicotes desgastados", acao: "Trocar" },
    { id: "qr-3", mapa: "quintaRoda", label: "Substituir calço da 5ª roda", acao: "Trocar" },
  ];

  let items = [...base];
  if (intervalo === "40H" || intervalo === "60H" || intervalo === "80H") items = [...items, ...extra40];
  if (intervalo === "60H" || intervalo === "80H") items = [...items, ...extra60];
  if (intervalo === "80H") items = [...items, ...extra80];

  return items.map(i => ({ ...i, executado: false, aprovado: false, obs: "" }));
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border p-4 ${className}`}
      style={{ background: "#0d1b2a", borderColor: "#1e3a5f" }}>
      {children}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <div className="w-1 h-4 rounded-full" style={{ background: "#0ea5e9" }} />
      <span className="text-xs font-black uppercase tracking-widest text-cyan-400">{children}</span>
    </div>
  );
}

function PlacaBadge({ placa, label }: { placa: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <div className="rounded-lg overflow-hidden border-2" style={{ borderColor: "#1e3a5f" }}>
        <div className="px-1 py-0.5 text-[7px] font-black text-center" style={{ background: "#0ea5e9", color: "white" }}>
          MERCOSUL
        </div>
        <div className="px-2 py-1 font-black text-sm tracking-widest text-center" style={{ background: "#0d1b2a", color: "#e2e8f0" }}>
          {placa}
        </div>
      </div>
      <span className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">{label}</span>
    </div>
  );
}

const INTERVALO_COLORS: Record<string, string> = {
  "20H": "#06b6d4", "40H": "#8b5cf6", "60H": "#f59e0b", "80H": "#ef4444",
};

const STATUS_AG: Record<string, { label: string; color: string; bg: string }> = {
  agendada: { label: "Agendada", color: "text-sky-400", bg: "bg-sky-500/10 border-sky-500/30" },
  execucao: { label: "Em Execução", color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/30" },
  qualidade: { label: "Em Qualidade", color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/30" },
  concluida: { label: "Concluída", color: "text-green-400", bg: "bg-green-500/10 border-green-500/30" },
};

// ─── PREVENTIVA HOME ─────────────────────────────────────────────────────────

interface PreventivaHomeProps {
  onSelectAg: (ag: ProtoAgendamento) => void;
  onNovaAg: () => void;
}

export function PreventivaHome({ onSelectAg, onNovaAg }: PreventivaHomeProps) {
  const [filter, setFilter] = useState<string>("todos");

  const filtered = MOCK_AGENDAMENTOS.filter(a => filter === "todos" || a.status === filter);

  return (
    <div className="space-y-4">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "Agendadas Hoje", value: MOCK_AGENDAMENTOS.filter(a => a.status === "agendada").length, color: "#06b6d4" },
          { label: "Em Execução", value: MOCK_AGENDAMENTOS.filter(a => a.status === "execucao").length, color: "#f59e0b" },
          { label: "Em Qualidade", value: MOCK_AGENDAMENTOS.filter(a => a.status === "qualidade").length, color: "#3b82f6" },
          { label: "Concluídas", value: MOCK_AGENDAMENTOS.filter(a => a.status === "concluida").length, color: "#10b981" },
        ].map(k => (
          <div key={k.label} className="rounded-xl p-3 text-center"
            style={{ background: "#0d1b2a", border: "1px solid #1e3a5f" }}>
            <div className="text-2xl font-black" style={{ color: k.color }}>{k.value}</div>
            <div className="text-[10px] text-gray-500 font-semibold">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-1.5">
        {[["todos", "Todos"], ["agendada", "Agendadas"], ["execucao", "Em Execução"], ["qualidade", "Qualidade"], ["concluida", "Concluídas"]].map(([val, lbl]) => (
          <button key={val} onClick={() => setFilter(val)}
            className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all`}
            style={filter === val
              ? { background: "linear-gradient(135deg,#0ea5e9,#0891b2)", borderColor: "#0ea5e9", color: "white" }
              : { background: "#08111f", borderColor: "#1e3a5f", color: "#6b7280" }
            }>
            {lbl}
          </button>
        ))}
      </div>

      {/* New button */}
      <button onClick={onNovaAg} data-testid="btn-nova-preventiva"
        className="w-full rounded-xl py-3 flex items-center justify-center gap-2 font-bold text-sm text-white transition-all hover:opacity-90"
        style={{ background: "linear-gradient(135deg,#0ea5e9,#0891b2)", boxShadow: "0 4px 20px rgba(14,165,233,0.3)" }}>
        <Calendar className="w-4 h-4" />
        Agendar Nova Preventiva
      </button>

      {/* List */}
      <div className="space-y-3">
        {filtered.map(ag => {
          const st = STATUS_AG[ag.status];
          const intColor = INTERVALO_COLORS[ag.intervalo];
          const progress = ag.totalItens > 0 ? (ag.itensExecutados / ag.totalItens) * 100 : 0;
          return (
            <div key={ag.id} data-testid={`ag-card-${ag.id}`}
              className="rounded-2xl p-4 cursor-pointer hover:border-cyan-500/40 transition-all group"
              style={{ background: "#0d1b2a", border: "1px solid #1e3a5f" }}
              onClick={() => onSelectAg(ag)}>
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs"
                    style={{ background: `${intColor}20`, color: intColor, border: `1px solid ${intColor}40` }}>
                    {ag.intervalo}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-gray-100">{ag.transportadora}</div>
                    <div className="flex items-center gap-1 text-[10px] text-gray-500 mt-0.5">
                      <Calendar className="w-3 h-3" />
                      {ag.dataAgendada} às {ag.horaAgendada}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.bg} ${st.color}`}>
                    {st.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-cyan-400 transition-colors" />
                </div>
              </div>

              <div className="flex gap-2 mb-3">
                {[ag.placa1, ag.placa2, ag.placa3].map((p, i) => (
                  <div key={i} className="rounded-lg px-2 py-1 font-mono text-xs font-bold border"
                    style={{ background: "#08111f", borderColor: "#1e3a5f", color: "#94a3b8" }}>
                    {p}
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 rounded-full h-1.5 overflow-hidden" style={{ background: "#1e3a5f" }}>
                  <div className="h-full rounded-full transition-all"
                    style={{ background: `linear-gradient(90deg,${intColor},${intColor}99)`, width: `${progress}%` }} />
                </div>
                <span className="text-[10px] font-bold text-gray-500">
                  {ag.itensExecutados}/{ag.totalItens} itens
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── NOVA PREVENTIVA MODAL ───────────────────────────────────────────────────

export function NovaPreventiva({ onConfirm, onCancel }: {
  onConfirm: (ag: ProtoAgendamento) => void;
  onCancel: () => void;
}) {
  const [placa1, setPlaca1] = useState("");
  const [placa2, setPlaca2] = useState("");
  const [placa3, setPlaca3] = useState("");
  const [transportadora, setTransportadora] = useState("");
  const [intervalo, setIntervalo] = useState<"20H" | "40H" | "60H" | "80H">("20H");

  const canSubmit = placa1 && placa2 && placa3 && transportadora;
  const inputStyle = { background: "#08111f", borderColor: "#1e3a5f", color: "#e2e8f0" };
  const inputClass = "w-full rounded-xl px-4 py-3 text-sm font-semibold outline-none border focus:border-cyan-500 transition-all";

  function handleConfirm() {
    if (!canSubmit) return;
    onConfirm({
      id: Date.now(),
      placa1: placa1.toUpperCase(), placa2: placa2.toUpperCase(), placa3: placa3.toUpperCase(),
      transportadora, intervalo,
      dataAgendada: new Date().toLocaleDateString("pt-BR"),
      horaAgendada: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      status: "agendada", itensExecutados: 0,
      totalItens: { "20H": 15, "40H": 18, "60H": 21, "80H": 25 }[intervalo],
    });
  }

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle>Conjunto (Tritrem)</SectionTitle>
        <div className="space-y-3">
          {[
            { label: "Placa SR1 *", value: placa1, set: setPlaca1, id: "prev-placa1" },
            { label: "Placa SR2 *", value: placa2, set: setPlaca2, id: "prev-placa2" },
            { label: "Placa SR3 *", value: placa3, set: setPlaca3, id: "prev-placa3" },
          ].map(f => (
            <div key={f.id}>
              <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">{f.label}</label>
              <input type="text" value={f.value} onChange={e => f.set(e.target.value)} placeholder="Ex: ABD-1234"
                className={inputClass} style={inputStyle} data-testid={f.id} maxLength={10} />
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle>Dados do Agendamento</SectionTitle>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">Transportadora *</label>
            <select value={transportadora} onChange={e => setTransportadora(e.target.value)}
              className={inputClass} style={inputStyle} data-testid="prev-transportadora">
              <option value="">Selecionar...</option>
              {TRANSPORTADORAS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">Intervalo de Manutenção</label>
            <div className="grid grid-cols-4 gap-2">
              {(["20H", "40H", "60H", "80H"] as const).map(inv => {
                const c = INTERVALO_COLORS[inv];
                return (
                  <button key={inv} onClick={() => setIntervalo(inv)}
                    className="py-2.5 rounded-xl text-xs font-black border transition-all"
                    style={intervalo === inv
                      ? { background: `${c}20`, borderColor: c, color: c }
                      : { background: "#08111f", borderColor: "#1e3a5f", color: "#6b7280" }
                    }>
                    {inv}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Card>

      <div className="flex gap-3">
        <button onClick={onCancel}
          className="flex-1 py-3.5 rounded-xl font-bold text-sm border text-gray-400"
          style={{ background: "#08111f", borderColor: "#1e3a5f" }}>
          Cancelar
        </button>
        <button onClick={handleConfirm} disabled={!canSubmit} data-testid="btn-confirmar-preventiva"
          className="flex-[2] py-3.5 rounded-xl font-bold text-sm text-white disabled:opacity-40"
          style={canSubmit ? {
            background: "linear-gradient(135deg,#0ea5e9,#0891b2)",
            boxShadow: "0 4px 20px rgba(14,165,233,0.3)"
          } : { background: "#1e3a5f" }}>
          Confirmar Agendamento
        </button>
      </div>
    </div>
  );
}

// ─── PREVENTIVA EXECUÇÃO ─────────────────────────────────────────────────────

interface PrevExecProps {
  ag: ProtoAgendamento;
  onAdvance: (ag: ProtoAgendamento, items: ChecklistItem[]) => void;
}

export function PreventivaExecucao({ ag, onAdvance }: PrevExecProps) {
  const [activeMap, setActiveMap] = useState("borracharia");
  const [items, setItems] = useState<ChecklistItem[]>(() => buildChecklist(ag.intervalo));
  const [showItemModal, setShowItemModal] = useState<ChecklistItem | null>(null);
  const [obsModal, setObsModal] = useState("");
  const [pointStatus] = useState<Record<string, PointStatus>>({});

  const done = items.filter(i => i.executado).length;
  const total = items.length;
  const progress = total > 0 ? (done / total) * 100 : 0;

  const mapItems = items.filter(i => i.mapa === activeMap);
  const mapDone = mapItems.filter(i => i.executado).length;

  function confirmItem() {
    if (!showItemModal) return;
    setItems(prev => prev.map(i =>
      i.id === showItemModal.id ? { ...i, executado: true, obs: obsModal } : i
    ));
    setShowItemModal(null);
    setObsModal("");
  }

  function handleAdvance() {
    onAdvance({ ...ag, status: "qualidade", itensExecutados: done }, items);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="px-2 py-0.5 rounded-lg text-xs font-black"
                style={{
                  background: `${INTERVALO_COLORS[ag.intervalo]}20`,
                  color: INTERVALO_COLORS[ag.intervalo],
                  border: `1px solid ${INTERVALO_COLORS[ag.intervalo]}40`
                }}>
                {ag.intervalo}
              </div>
              <span className="text-sm font-bold text-gray-100">{ag.transportadora}</span>
            </div>
            <div className="text-xs text-gray-500">{ag.dataAgendada} às {ag.horaAgendada}</div>
          </div>
          <div className="w-12 h-12 rounded-full flex items-center justify-center relative"
            style={{ background: "#08111f", border: "1px solid #1e3a5f" }}>
            <svg className="w-12 h-12 absolute -rotate-90">
              <circle cx="24" cy="24" r="20" fill="none" stroke="#1e3a5f" strokeWidth="3" />
              <circle cx="24" cy="24" r="20" fill="none"
                stroke="#0ea5e9" strokeWidth="3"
                strokeDasharray={`${2 * Math.PI * 20}`}
                strokeDashoffset={`${2 * Math.PI * 20 * (1 - progress / 100)}`}
                strokeLinecap="round" />
            </svg>
            <span className="text-[10px] font-black text-cyan-400 z-10">{Math.round(progress)}%</span>
          </div>
        </div>
        <div className="flex gap-2 mb-3">
          {[ag.placa1, ag.placa2, ag.placa3].map((p, i) => (
            <PlacaBadge key={i} placa={p} label={`SR${i + 1}`} />
          ))}
        </div>
        <div className="text-xs text-gray-500 text-right">{done}/{total} itens executados</div>
      </Card>

      {/* Map category tabs */}
      <div className="flex flex-wrap gap-1.5">
        {MAP_ORDER.map(key => {
          const its = items.filter(i => i.mapa === key);
          const d = its.filter(i => i.executado).length;
          const isActive = activeMap === key;
          const allDone = its.length > 0 && d === its.length;
          return (
            <button key={key} onClick={() => setActiveMap(key)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5"
              style={isActive
                ? { background: "linear-gradient(135deg,#0ea5e9,#0891b2)", borderColor: "#0ea5e9", color: "white" }
                : allDone
                  ? { background: "#042f2e", borderColor: "#0f766e", color: "#2dd4bf" }
                  : { background: "#08111f", borderColor: "#1e3a5f", color: "#6b7280" }
              }>
              {MAP_LABELS[key]}
              {its.length > 0 && <span className="text-[10px] opacity-75">{d}/{its.length}</span>}
            </button>
          );
        })}
      </div>

      {/* Map visual reference */}
      <Card>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-1 h-4 rounded-full" style={{ background: "#0ea5e9" }} />
          <span className="text-xs font-black uppercase tracking-widest text-cyan-400">
            {MAP_LABELS[activeMap]} — Referência Visual
          </span>
          <span className="ml-auto text-xs font-bold text-gray-500">{mapDone}/{mapItems.length}</span>
        </div>
        {activeMap === "borracharia" && (
          <ProtoPneuSVGMap
            pointStatus={pointStatus}
            readOnly
            placas={{ sr1: ag.placa1, sr2: ag.placa2, sr3: ag.placa3 }}
          />
        )}
        {activeMap === "catracas" && (
          <ProtoCatracasSVGMap pointStatus={pointStatus} readOnly />
        )}
        {!["borracharia", "catracas"].includes(activeMap) && (
          <ProtoMap categoria={activeMap} pointStatus={pointStatus} readOnly />
        )}
      </Card>

      {/* Checklist items */}
      <Card>
        <SectionTitle>Checklist — {MAP_LABELS[activeMap]}</SectionTitle>
        {mapItems.length === 0 && (
          <p className="text-sm text-gray-500 text-center py-4">Nenhum item nesta categoria</p>
        )}
        <div className="space-y-2">
          {mapItems.map(item => (
            <div key={item.id} data-testid={`prev-exec-item-${item.id}`}
              className="flex items-center gap-3 rounded-xl px-3 py-3 border cursor-pointer transition-all"
              style={{
                background: "#08111f",
                borderColor: item.executado ? "#0f766e" : "#1e3a5f",
              }}
              onClick={() => !item.executado && setShowItemModal(item)}>
              <div className="w-6 h-6 rounded-lg flex items-center justify-center border-2 shrink-0 transition-all"
                style={item.executado
                  ? { background: "#0f766e", borderColor: "#0f766e" }
                  : { background: "transparent", borderColor: "#1e3a5f" }}>
                {item.executado && <Check className="w-3.5 h-3.5 text-white" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className={`text-sm font-semibold ${item.executado ? "text-teal-300" : "text-gray-100"}`}>
                  {item.label}
                </div>
                <div className="text-[10px] text-gray-500 mt-0.5">
                  {item.acao}
                  {item.obs && ` · ${item.obs}`}
                </div>
              </div>
              {!item.executado && (
                <Play className="w-4 h-4 text-gray-600 shrink-0" />
              )}
            </div>
          ))}
        </div>
      </Card>

      <button onClick={handleAdvance} data-testid="btn-prev-concluir"
        disabled={done < Math.ceil(total * 0.9)}
        className="w-full py-4 rounded-xl font-black text-sm text-white flex items-center justify-center gap-2 disabled:opacity-40"
        style={{ background: "linear-gradient(135deg,#3b82f6,#1d4ed8)", boxShadow: "0 4px 20px rgba(59,130,246,0.3)" }}>
        <ShieldCheck className="w-4 h-4" />
        Concluir Execução e Avançar para Qualidade
      </button>

      {/* Item execution modal */}
      {showItemModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.8)" }}>
          <div className="w-full max-w-sm rounded-2xl p-5 space-y-4"
            style={{ background: "#0d1b2a", border: "1px solid #1e3a5f" }}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-gray-100">Executar Item</h3>
              <button onClick={() => setShowItemModal(null)}>
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <div className="rounded-lg px-3 py-2.5" style={{ background: "#08111f" }}>
              <div className="text-xs font-black text-cyan-400 mb-0.5">{showItemModal.acao}</div>
              <div className="text-sm font-semibold text-gray-100">{showItemModal.label}</div>
            </div>
            <textarea value={obsModal} onChange={e => setObsModal(e.target.value)}
              placeholder="Observações sobre a execução (opcional)..."
              rows={3} className="w-full rounded-xl px-3 py-2 text-xs outline-none border resize-none"
              style={{ background: "#08111f", borderColor: "#1e3a5f", color: "#e2e8f0" }} />
            <button onClick={confirmItem} data-testid="btn-confirmar-exec-item"
              className="w-full py-3 rounded-xl font-black text-sm text-white"
              style={{ background: "linear-gradient(135deg,#10b981,#059669)" }}>
              ✓ Confirmar Execução
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── PREVENTIVA QUALIDADE ────────────────────────────────────────────────────

interface PrevQualProps {
  ag: ProtoAgendamento;
  items: ChecklistItem[];
  onAdvance: (ag: ProtoAgendamento, items: ChecklistItem[]) => void;
}

export function PreventivaQualidade({ ag, items: initialItems, onAdvance }: PrevQualProps) {
  const [items, setItems] = useState<ChecklistItem[]>(initialItems.map(i => ({ ...i, aprovado: false })));

  const approved = items.filter(i => i.aprovado).length;
  const total = items.length;

  function toggleAprov(id: string) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, aprovado: !i.aprovado } : i));
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-black text-cyan-400">{ag.intervalo} · {ag.transportadora}</span>
            <div className="text-xs text-gray-500 mt-0.5">Inspeção de qualidade</div>
          </div>
          <div className="text-right">
            <div className="text-xl font-black text-white">{approved}<span className="text-gray-600 text-sm">/{total}</span></div>
            <div className="text-[10px] text-gray-500">aprovados</div>
          </div>
        </div>
      </Card>

      <div className="space-y-2">
        {items.map(item => (
          <div key={item.id} data-testid={`prev-qual-item-${item.id}`}
            className="rounded-xl p-3 border flex items-center gap-3 cursor-pointer transition-all"
            style={{ background: "#0d1b2a", borderColor: item.aprovado ? "#0f766e" : "#1e3a5f" }}
            onClick={() => toggleAprov(item.id)}>
            <div className="w-6 h-6 rounded-lg flex items-center justify-center border-2 shrink-0"
              style={item.aprovado
                ? { background: "#0f766e", borderColor: "#0f766e" }
                : { background: "transparent", borderColor: "#374151" }}>
              {item.aprovado && <Check className="w-3.5 h-3.5 text-white" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-gray-100">{item.label}</div>
              <div className="text-[10px] text-gray-500">{MAP_LABELS[item.mapa]} · {item.acao}</div>
            </div>
            <span className={`text-[10px] font-bold ${item.aprovado ? "text-teal-400" : "text-gray-600"}`}>
              {item.aprovado ? "APROVADO" : "—"}
            </span>
          </div>
        ))}
      </div>

      <button onClick={() => onAdvance(ag, items)} data-testid="btn-prev-laudo"
        className="w-full py-4 rounded-xl font-black text-sm text-white flex items-center justify-center gap-2"
        style={{ background: "linear-gradient(135deg,#06b6d4,#0891b2)", boxShadow: "0 4px 20px rgba(6,182,212,0.3)" }}>
        <FileText className="w-4 h-4" />
        Emitir Laudo Preventiva
      </button>
    </div>
  );
}

// ─── PREVENTIVA LAUDO ────────────────────────────────────────────────────────

interface PrevLaudoProps {
  ag: ProtoAgendamento;
  items: ChecklistItem[];
  onFinalizar: () => void;
}

export function PreventivaLaudo({ ag, items, onFinalizar }: PrevLaudoProps) {
  const approved = items.filter(i => i.aprovado).length;
  const total = items.length;
  const byMap = MAP_ORDER.reduce<Record<string, ChecklistItem[]>>((acc, m) => {
    acc[m] = items.filter(i => i.mapa === m);
    return acc;
  }, {});
  const [activeMap, setActiveMap] = useState(MAP_ORDER.find(m => byMap[m].length > 0) ?? MAP_ORDER[0]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl overflow-hidden border" style={{ background: "#0d1b2a", borderColor: "#1e3a5f" }}>
        {/* Header */}
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "#1e3a5f" }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "linear-gradient(135deg,#0ea5e9,#0891b2)" }}>
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-500">Laudo Preventiva</div>
              <div className="text-sm font-black" style={{ color: INTERVALO_COLORS[ag.intervalo] }}>{ag.intervalo}</div>
            </div>
          </div>
          <button onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border"
            style={{ background: "#08111f", borderColor: "#1e3a5f", color: "#94a3b8" }}>
            <Printer className="w-3.5 h-3.5" />
            Imprimir
          </button>
        </div>

        {/* Placas */}
        <div className="px-5 py-4 border-b" style={{ borderColor: "#1e3a5f" }}>
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-600 mb-3">Conjunto Tritrem</div>
          <div className="flex flex-wrap gap-3">
            <PlacaBadge placa={ag.placa1} label="SR1" />
            <PlacaBadge placa={ag.placa2} label="SR2" />
            <PlacaBadge placa={ag.placa3} label="SR3" />
          </div>
        </div>

        {/* Info */}
        <div className="px-5 py-4 grid grid-cols-2 gap-3 border-b" style={{ borderColor: "#1e3a5f" }}>
          {[
            { label: "Empresa", value: EMPRESA, color: "#0ea5e9" },
            { label: "Transportadora", value: ag.transportadora, color: "#94a3b8" },
            { label: "Intervalo", value: ag.intervalo, color: INTERVALO_COLORS[ag.intervalo] },
            { label: "Data", value: `${ag.dataAgendada} ${ag.horaAgendada}`, color: "#94a3b8" },
          ].map(info => (
            <div key={info.label} className="rounded-xl p-3" style={{ background: "#08111f" }}>
              <div className="text-[9px] font-black uppercase text-gray-600">{info.label}</div>
              <div className="text-sm font-bold mt-0.5" style={{ color: info.color }}>{info.value}</div>
            </div>
          ))}
        </div>

        {/* KPIs */}
        <div className="px-5 py-4 grid grid-cols-3 gap-3 border-b" style={{ borderColor: "#1e3a5f" }}>
          {[
            { label: "Aprovados", value: `${approved}/${total}`, color: "#10b981" },
            { label: "Taxa", value: `${total > 0 ? Math.round(approved / total * 100) : 0}%`, color: "#0ea5e9" },
            { label: "Status", value: "Concluída", color: "#06b6d4" },
          ].map(k => (
            <div key={k.label} className="text-center rounded-xl p-3" style={{ background: "#08111f" }}>
              <div className="text-xl font-black" style={{ color: k.color }}>{k.value}</div>
              <div className="text-[9px] text-gray-600 font-semibold mt-0.5">{k.label}</div>
            </div>
          ))}
        </div>

        {/* Category tabs */}
        <div className="px-5 py-3 flex flex-wrap gap-1.5 border-b" style={{ borderColor: "#1e3a5f" }}>
          {MAP_ORDER.filter(m => byMap[m].length > 0).map(m => {
            const mapApproved = byMap[m].filter(i => i.aprovado).length;
            const allOk = mapApproved === byMap[m].length;
            return (
              <button key={m} onClick={() => setActiveMap(m)}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all"
                style={activeMap === m
                  ? { background: "#1e3a5f", borderColor: "#0ea5e9", color: "#0ea5e9" }
                  : allOk
                    ? { background: "#042f2e", borderColor: "#0f766e", color: "#2dd4bf" }
                    : { background: "#08111f", borderColor: "#1e3a5f", color: "#6b7280" }
                }>
                {MAP_LABELS[m]} ({mapApproved}/{byMap[m].length})
              </button>
            );
          })}
        </div>

        {/* Items */}
        <div className="px-5 py-4">
          <div className="space-y-1.5">
            {byMap[activeMap]?.map(item => (
              <div key={item.id} className="flex items-center gap-2 rounded-lg px-3 py-2"
                style={{ background: "#08111f" }}>
                <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${item.aprovado ? "bg-teal-600" : "bg-gray-800"}`}>
                  {item.aprovado
                    ? <Check className="w-3 h-3 text-white" />
                    : <X className="w-3 h-3 text-gray-600" />
                  }
                </div>
                <span className={`text-xs font-semibold flex-1 ${item.aprovado ? "text-gray-200" : "text-gray-500"}`}>
                  {item.label}
                </span>
                <span className="text-[10px] text-gray-600">{item.acao}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Signatures */}
      <Card>
        <SectionTitle>Assinaturas</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          {["Técnico Preventiva", "Resp. Qualidade"].map(role => (
            <div key={role}>
              <div className="text-[10px] text-gray-500 font-bold mb-2">{role}</div>
              <div className="border-b-2 h-10 rounded-t-lg" style={{ borderColor: "#1e3a5f", background: "#08111f" }} />
              <div className="text-[9px] text-gray-600 text-center mt-1">Assinatura</div>
            </div>
          ))}
        </div>
      </Card>

      <button onClick={onFinalizar} data-testid="btn-finalizar-preventiva"
        className="w-full py-4 rounded-xl font-black text-sm text-white flex items-center justify-center gap-2"
        style={{ background: "linear-gradient(135deg,#10b981,#059669)", boxShadow: "0 4px 20px rgba(16,185,129,0.3)" }}>
        <CheckCircle2 className="w-4 h-4" />
        Finalizar Manutenção Preventiva
      </button>
    </div>
  );
}
