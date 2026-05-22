import { useState } from "react";
import {
  Plus, ClipboardList, Wrench, ShieldCheck, FileText, CheckCircle2,
  Clock, Truck, Building2, ChevronDown, ChevronRight, X, Check,
  Package, ThumbsUp, Printer,
} from "lucide-react";
import {
  TRANSPORTADORAS, EMPRESA, MOCK_OS_LIST, MAP_POINTS, STATUS_INFO, CATEGORIAS,
  formatDate, formatTime, type ProtoOS, type ProtoOSItem, type ItemAcao, type OSStatus,
} from "./ProtoData";
import {
  ProtoMap,
  ProtoPneuSVGMap,
  ProtoCatracasSVGMap,
  ProtoMecanicaSVGMap,
  ProtoEletricaSVGMap,
  ProtoEstruturalSVGMap,
  ProtoQuintaRodaSVGMap,
  ProtoPneumaticaSVGMap,
} from "./ProtoMaps";

type PointStatus = "untouched" | "ok" | "manut";

const CORRETIVA_STEPS = [
  { id: "abertura", label: "Abertura" },
  { id: "diagnostico", label: "Diagnóstico" },
  { id: "manutencao", label: "Manutenção" },
  { id: "qualidade", label: "Qualidade" },
  { id: "laudo", label: "Laudo" },
];

function buildSteps(currentStatus: OSStatus) {
  const order: OSStatus[] = ["abertura", "diagnostico", "manutencao", "qualidade", "laudo"];
  const idx = order.indexOf(currentStatus);
  return CORRETIVA_STEPS.map((s, i) => ({
    label: s.label,
    active: order[i] === currentStatus,
    done: i < idx,
  }));
}

function PlacaBadge({ placa, label }: { placa: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <div className="rounded-lg overflow-hidden border-2" style={{ borderColor: "#93c5fd" }}>
        <div className="px-1 py-0.5 text-[7px] font-black text-center" style={{ background: "#0ea5e9", color: "white" }}>
          MERCOSUL
        </div>
        <div className="px-2 py-1 font-black text-sm tracking-widest text-center" style={{ background: "#dbeafe", color: "#1e40af" }}>
          {placa}
        </div>
      </div>
      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{label}</span>
    </div>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border p-4 ${className}`}
      style={{ background: "#ffffff", borderColor: "#c8dff5" }}>
      {children}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <div className="w-1 h-4 rounded-full" style={{ background: "#0ea5e9" }} />
      <span className="text-xs font-black uppercase tracking-widest text-cyan-600">{children}</span>
    </div>
  );
}

function StatusBadge({ status }: { status: OSStatus }) {
  const info = STATUS_INFO[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${info.bg} ${info.color}`}>
      {info.label}
    </span>
  );
}

// ─── CORRETIVA DASHBOARD ────────────────────────────────────────────────────

interface CorretivaProps {
  onSelectOS: (os: ProtoOS, target: OSStatus) => void;
  onNewOS: () => void;
  steps?: never;
}

export function CorretivaListagem({ onSelectOS, onNewOS }: CorretivaProps) {
  const [filter, setFilter] = useState<OSStatus | "todas">("todas");
  const statusOrder: OSStatus[] = ["abertura", "diagnostico", "manutencao", "qualidade", "laudo", "finalizada"];

  const filtered = MOCK_OS_LIST.filter(os =>
    filter === "todas" || os.status === filter
  );

  const counts: Record<string, number> = {};
  for (const os of MOCK_OS_LIST) counts[os.status] = (counts[os.status] || 0) + 1;

  return (
    <div className="space-y-4">
      {/* Header KPIs */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Em Diagnóstico", value: counts["diagnostico"] || 0, color: "#7c3aed", bg: "#f5f3ff", border: "#ddd6fe" },
          { label: "Em Manutenção", value: counts["manutencao"] || 0, color: "#d97706", bg: "#fffbeb", border: "#fde68a" },
          { label: "Em Qualidade", value: counts["qualidade"] || 0, color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe" },
        ].map(k => (
          <div key={k.label} className="rounded-xl p-3 text-center"
            style={{ background: k.bg, border: `1px solid ${k.border}` }}>
            <div className="text-2xl font-black" style={{ color: k.color }}>{k.value}</div>
            <div className="text-[10px] text-slate-500 font-semibold leading-tight">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-1.5">
        {([
          ["todas" as OSStatus | "todas", "Todas"] as const,
          ...statusOrder.map(s => [s, STATUS_INFO[s].label] as [OSStatus, string]),
        ]).map(([val, lbl]) => (
          <button
            key={val}
            onClick={() => setFilter(val)}
            className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${
              filter === val
                ? "text-white border-cyan-500"
                : "text-slate-500 border-slate-200 hover:border-slate-400"
            }`}
            style={filter === val ? { background: "linear-gradient(135deg,#0ea5e9,#0891b2)" } : { background: "#f0f7ff" }}
          >
            {lbl}{val !== "todas" && counts[val] ? ` (${counts[val]})` : ""}
          </button>
        ))}
      </div>

      {/* New OS button */}
      <button
        onClick={onNewOS}
        data-testid="btn-nova-os"
        className="w-full rounded-xl py-3 flex items-center justify-center gap-2 font-bold text-sm text-white transition-all hover:opacity-90"
        style={{ background: "linear-gradient(135deg,#0ea5e9,#0891b2)", boxShadow: "0 4px 20px rgba(14,165,233,0.3)" }}>
        <Plus className="w-4 h-4" />
        Nova Ordem de Serviço
      </button>

      {/* OS list */}
      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="rounded-2xl p-8 text-center" style={{ background: "#ffffff", border: "1px solid #c8dff5" }}>
            <ClipboardList className="w-10 h-10 mx-auto mb-3 text-slate-300" />
            <p className="text-slate-400 text-sm">Nenhuma O.S. encontrada</p>
          </div>
        )}
        {filtered.map(os => (
          <div
            key={os.id}
            data-testid={`os-card-${os.id}`}
            className="rounded-2xl p-4 cursor-pointer hover:border-cyan-400 transition-all group shadow-sm"
            style={{ background: "#ffffff", border: "1px solid #c8dff5" }}
            onClick={() => onSelectOS(os, os.status)}
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-black text-cyan-600 font-mono">{os.numero}</span>
                  <StatusBadge status={os.status} />
                </div>
                <div className="flex items-center gap-1 text-slate-400 text-xs">
                  <Building2 className="w-3 h-3" />
                  <span>{os.transportadora}</span>
                  <span className="text-slate-300">·</span>
                  <Clock className="w-3 h-3" />
                  <span>{formatDate(os.dataCriacao)} {formatTime(os.dataCriacao)}</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-cyan-500 transition-colors mt-1" />
            </div>

            {/* Placas */}
            <div className="flex gap-2 mb-3">
              {[os.placa1, os.placa2, os.placa3].filter(Boolean).map((p, i) => (
                <div key={i} className="rounded-lg px-2 py-1 font-mono text-xs font-bold border"
                  style={{ background: "#eff6ff", borderColor: "#bfdbfe", color: "#1e40af" }}>
                  {p}
                </div>
              ))}
            </div>

            {/* Progress */}
            {os.itens.length > 0 && (
              <div className="flex items-center gap-2">
                <div className="flex-1 rounded-full h-1.5 overflow-hidden" style={{ background: "#dbeafe" }}>
                  <div className="h-full rounded-full transition-all"
                    style={{
                      background: "linear-gradient(90deg,#0ea5e9,#06b6d4)",
                      width: `${(os.itens.filter(i => i.executado).length / os.itens.length) * 100}%`
                    }} />
                </div>
                <span className="text-[10px] font-bold text-slate-400">
                  {os.itens.filter(i => i.executado).length}/{os.itens.length} itens
                </span>
              </div>
            )}

            {os.observacao && (
              <p className="mt-2 text-xs text-slate-400 truncate">{os.observacao}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── ABERTURA OS ────────────────────────────────────────────────────────────

interface AberturaProps {
  onConfirm: (os: ProtoOS) => void;
  onCancel: () => void;
}

export function AberturaOS({ onConfirm, onCancel }: AberturaProps) {
  const [transportadora, setTransportadora] = useState("");
  const [placa1, setPlaca1] = useState("");
  const [placa2, setPlaca2] = useState("");
  const [placa3, setPlaca3] = useState("");
  const [tipo, setTipo] = useState("Corretiva");
  const [observacao, setObservacao] = useState("");

  const canSubmit = transportadora && placa1 && placa2 && placa3;

  function handleSubmit() {
    if (!canSubmit) return;
    const newOS: ProtoOS = {
      id: Date.now(),
      numero: `OS-2025-${String(Math.floor(Math.random() * 900) + 100)}`,
      placa1: placa1.toUpperCase(),
      placa2: placa2.toUpperCase(),
      placa3: placa3.toUpperCase(),
      transportadora,
      status: "diagnostico",
      tipo,
      observacao,
      dataCriacao: new Date(),
      itens: [],
    };
    onConfirm(newOS);
  }

  const inputClass = "w-full rounded-xl px-4 py-3 text-sm font-semibold outline-none transition-all border focus:border-cyan-400";
  const inputStyle = { background: "#f0f7ff", borderColor: "#c8dff5", color: "#0f2744" };

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle>Dados da Empresa</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase tracking-wider">Empresa</label>
            <div className="rounded-xl px-4 py-3 text-sm font-bold border"
              style={{ background: "#eff6ff", borderColor: "#bfdbfe", color: "#1d4ed8" }}>
              {EMPRESA}
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">Transportadora *</label>
            <select
              value={transportadora}
              onChange={e => setTransportadora(e.target.value)}
              className={inputClass}
              style={inputStyle}
              data-testid="select-transportadora"
            >
              <option value="">Selecionar...</option>
              {TRANSPORTADORAS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle>Conjunto (Tritrem)</SectionTitle>
        <div className="space-y-3">
          {[
            { label: "Placa SR1 *", value: placa1, set: setPlaca1, test: "input-placa1", hint: "Ex: ABD-1234" },
            { label: "Placa SR2 *", value: placa2, set: setPlaca2, test: "input-placa2", hint: "Ex: EFG-5678" },
            { label: "Placa SR3 *", value: placa3, set: setPlaca3, test: "input-placa3", hint: "Ex: HIJ-9012" },
          ].map(field => (
            <div key={field.test}>
              <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">
                {field.label}
              </label>
              <input
                type="text"
                value={field.value}
                onChange={e => field.set(e.target.value)}
                placeholder={field.hint}
                className={inputClass}
                style={inputStyle}
                data-testid={field.test}
                maxLength={10}
              />
            </div>
          ))}
        </div>
        {placa1 && placa2 && placa3 && (
          <div className="flex gap-3 mt-4 pt-4 border-t justify-center" style={{ borderColor: "#c8dff5" }}>
            <PlacaBadge placa={placa1.toUpperCase() || "---"} label="SR1" />
            <PlacaBadge placa={placa2.toUpperCase() || "---"} label="SR2" />
            <PlacaBadge placa={placa3.toUpperCase() || "---"} label="SR3" />
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle>Detalhes do Serviço</SectionTitle>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">Tipo</label>
            <div className="flex gap-2">
              {["Corretiva", "Preventiva"].map(t => (
                <button key={t} onClick={() => setTipo(t)}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-bold border transition-all ${
                    tipo === t ? "text-white border-cyan-500" : "text-slate-500 border-slate-200"
                  }`}
                  style={tipo === t ? { background: "linear-gradient(135deg,#0ea5e9,#0891b2)" } : { background: "#f0f7ff" }}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">Observações</label>
            <textarea
              value={observacao}
              onChange={e => setObservacao(e.target.value)}
              placeholder="Descreva o problema ou motivo da O.S."
              rows={3}
              className={`${inputClass} resize-none`}
              style={inputStyle}
              data-testid="textarea-observacao"
            />
          </div>
        </div>
      </Card>

      <div className="flex gap-3">
        <button onClick={onCancel}
          className="flex-1 py-3.5 rounded-xl font-bold text-sm border transition-all text-slate-500 hover:text-slate-700"
          style={{ background: "#f0f7ff", borderColor: "#c8dff5" }}>
          Cancelar
        </button>
        <button onClick={handleSubmit} disabled={!canSubmit}
          data-testid="btn-abrir-os"
          className="flex-2 flex-grow-[2] py-3.5 rounded-xl font-bold text-sm text-white transition-all disabled:opacity-40"
          style={canSubmit ? {
            background: "linear-gradient(135deg,#0ea5e9,#0891b2)",
            boxShadow: "0 4px 20px rgba(14,165,233,0.3)"
          } : { background: "#bfdbfe" }}>
          Abrir O.S. e Iniciar Diagnóstico
        </button>
      </div>
    </div>
  );
}

// ─── DIAGNÓSTICO ────────────────────────────────────────────────────────────

interface DiagnosticoProps {
  os: ProtoOS;
  onAdvance: (os: ProtoOS) => void;
}

type PointDecision = { acao: ItemAcao; tempo: number; obs: string; categoria: string };

export function DiagnosticoOS({ os, onAdvance }: DiagnosticoProps) {
  const [activeCategoria, setActiveCategoria] = useState("borracharia");
  const [pointStatus, setPointStatus] = useState<Record<string, PointStatus>>({});
  const [pointDecisions, setPointDecisions] = useState<Record<string, PointDecision>>({});
  const [showModal, setShowModal] = useState<string | null>(null);
  const [acaoSelecionada, setAcaoSelecionada] = useState<ItemAcao>("trocar");
  const [tempoPrev, setTempoPrev] = useState(30);
  const [obsModal, setObsModal] = useState("");

  const catPoints = MAP_POINTS[activeCategoria] ?? [];
  void catPoints;

  const allPoints = Object.values(MAP_POINTS).flat();
  const totalGlobal = allPoints.filter(p => pointStatus[p.id] !== undefined && pointStatus[p.id] !== "untouched").length;
  const manutPoints = allPoints.filter(p => pointStatus[p.id] === "manut");

  function handlePointClick(id: string, current: PointStatus) {
    if (current === "untouched") {
      setAcaoSelecionada("trocar");
      setTempoPrev(30);
      setObsModal("");
      setShowModal(id);
    } else {
      setPointStatus(prev => ({ ...prev, [id]: "untouched" }));
      setPointDecisions(prev => { const n = { ...prev }; delete n[id]; return n; });
    }
  }

  function confirmModal() {
    if (!showModal) return;
    const isOk = acaoSelecionada === "ok";
    const catOfPoint = Object.entries(MAP_POINTS).find(([, pts]) => pts.some(p => p.id === showModal))?.[0] ?? "geral";
    setPointStatus(prev => ({ ...prev, [showModal]: isOk ? "ok" : "manut" }));
    if (!isOk) {
      setPointDecisions(prev => ({
        ...prev,
        [showModal]: { acao: acaoSelecionada, tempo: tempoPrev, obs: obsModal, categoria: catOfPoint },
      }));
    }
    setShowModal(null);
    setObsModal("");
  }

  function handleAdvance() {
    const items: ProtoOSItem[] = manutPoints.map((p, i) => {
      const decision = pointDecisions[p.id];
      return {
        id: i + 1,
        categoria: decision?.categoria ?? "geral",
        pontoId: p.id,
        descricao: p.label,
        acao: decision?.acao ?? "trocar",
        executado: false,
        aprovado: false,
        tempoEstimado: decision?.tempo ?? 30,
        observacao: decision?.obs ?? "",
      };
    });
    onAdvance({ ...os, status: "manutencao", itens: items });
  }

  const cat = CATEGORIAS.find(c => c.id === activeCategoria);

  return (
    <div className="space-y-4">
      {/* OS info */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <div>
            <span className="text-xs font-black text-cyan-600 font-mono">{os.numero}</span>
            <div className="text-xs text-slate-400 mt-0.5">{os.transportadora}</div>
          </div>
          <div className="text-right">
            <div className="text-xs font-bold text-slate-500">{totalGlobal} ponto(s) diagnosticado(s)</div>
            <div className="text-xs text-violet-600 font-bold">{manutPoints.length} precisa(m) de manutenção</div>
          </div>
        </div>
        <div className="flex gap-2">
          <PlacaBadge placa={os.placa1} label="SR1" />
          <PlacaBadge placa={os.placa2} label="SR2" />
          <PlacaBadge placa={os.placa3} label="SR3" />
        </div>
      </Card>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIAS.map(cat => {
          const pts = MAP_POINTS[cat.id] ?? [];
          const done = pts.filter(p => pointStatus[p.id] !== "untouched" && pointStatus[p.id] !== undefined).length;
          const hasManut = pts.some(p => pointStatus[p.id] === "manut");
          const isActive = activeCategoria === cat.id;
          return (
            <button key={cat.id} onClick={() => setActiveCategoria(cat.id)}
              data-testid={`tab-cat-${cat.id}`}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5`}
              style={isActive
                ? { background: "linear-gradient(135deg,#0ea5e9,#0891b2)", borderColor: "#0ea5e9", color: "white" }
                : hasManut
                  ? { background: "#faf5ff", borderColor: "#c4b5fd", color: "#7c3aed" }
                  : done > 0
                    ? { background: "#f0fdf4", borderColor: "#86efac", color: "#16a34a" }
                    : { background: "#f0f7ff", borderColor: "#c8dff5", color: "#64748b" }
              }>
              {cat.label}
              {done > 0 && <span className="text-[10px] opacity-75">{done}/{pts.length}</span>}
            </button>
          );
        })}
      </div>

      {/* Map area */}
      <Card>
        <SectionTitle>{cat?.label ?? activeCategoria}</SectionTitle>
        <p className="text-xs text-slate-400 mb-3">
          Toque em cada ponto para registrar o diagnóstico. Pontos em <span className="text-emerald-600 font-bold">verde</span> = OK · <span className="text-violet-600 font-bold">violeta</span> = Manutenção Necessária
        </p>

        {activeCategoria === "borracharia" ? (
          <ProtoPneuSVGMap
            pointStatus={pointStatus}
            onPointClick={handlePointClick}
            placas={{ sr1: os.placa1, sr2: os.placa2, sr3: os.placa3 }}
          />
        ) : activeCategoria === "catracas" ? (
          <ProtoCatracasSVGMap pointStatus={pointStatus} onPointClick={handlePointClick} />
        ) : activeCategoria === "mecanica" ? (
          <ProtoMecanicaSVGMap pointStatus={pointStatus} onPointClick={handlePointClick} />
        ) : activeCategoria === "eletrica" ? (
          <ProtoEletricaSVGMap pointStatus={pointStatus} onPointClick={handlePointClick} />
        ) : activeCategoria === "estrutural" ? (
          <ProtoEstruturalSVGMap pointStatus={pointStatus} onPointClick={handlePointClick} />
        ) : activeCategoria === "quintaRoda" ? (
          <ProtoQuintaRodaSVGMap pointStatus={pointStatus} onPointClick={handlePointClick} />
        ) : activeCategoria === "pneumatica" ? (
          <ProtoPneumaticaSVGMap pointStatus={pointStatus} onPointClick={handlePointClick} />
        ) : (
          <ProtoMap categoria={activeCategoria} pointStatus={pointStatus} onPointClick={handlePointClick} />
        )}
      </Card>

      {/* Advance button */}
      <button
        onClick={handleAdvance}
        data-testid="btn-avancar-manutencao"
        className="w-full py-4 rounded-xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:opacity-90"
        style={{ background: "linear-gradient(135deg,#8b5cf6,#6d28d9)", boxShadow: "0 4px 20px rgba(109,40,217,0.3)" }}>
        <Wrench className="w-4 h-4" />
        Concluir Diagnóstico e Avançar para Manutenção
      </button>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.8)" }}>
          <div className="w-full max-w-sm rounded-2xl p-5 space-y-4"
            style={{ background: "#0d1b2a", border: "1px solid #1e3a5f" }}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-gray-100">Diagnóstico do Ponto</h3>
              <button onClick={() => setShowModal(null)}>
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <div className="rounded-lg px-3 py-2 font-mono text-xs font-bold text-cyan-400"
              style={{ background: "#08111f" }}>
              {showModal}
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wider">Resultado</label>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { val: "ok", label: "OK — Normal", color: "#06b6d4" },
                  { val: "trocar", label: "Trocar", color: "#8b5cf6" },
                  { val: "ajustar", label: "Ajustar", color: "#8b5cf6" },
                  { val: "soldar", label: "Soldar", color: "#8b5cf6" },
                ] as { val: ItemAcao; label: string; color: string }[]).map(opt => (
                  <button key={opt.val} onClick={() => setAcaoSelecionada(opt.val)}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition-all`}
                    style={acaoSelecionada === opt.val
                      ? { background: `${opt.color}20`, borderColor: opt.color, color: opt.color }
                      : { background: "#08111f", borderColor: "#1e3a5f", color: "#6b7280" }
                    }>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            {acaoSelecionada !== "ok" && (
              <div className="grid grid-cols-3 gap-2">
                {[15, 30, 45, 60, 90, 120].map(t => (
                  <button key={t} onClick={() => setTempoPrev(t)}
                    className={`py-2 rounded-lg text-xs font-bold border transition-all`}
                    style={tempoPrev === t
                      ? { background: "#1e3a5f", borderColor: "#0ea5e9", color: "#0ea5e9" }
                      : { background: "#08111f", borderColor: "#1e3a5f", color: "#6b7280" }
                    }>
                    {t}min
                  </button>
                ))}
              </div>
            )}
            <textarea value={obsModal} onChange={e => setObsModal(e.target.value)}
              placeholder="Observação (opcional)"
              rows={2} className="w-full rounded-xl px-3 py-2 text-xs outline-none border resize-none"
              style={{ background: "#08111f", borderColor: "#1e3a5f", color: "#e2e8f0" }} />
            <button onClick={confirmModal}
              data-testid="btn-confirmar-diagnostico"
              className="w-full py-3 rounded-xl font-black text-sm text-white"
              style={{ background: "linear-gradient(135deg,#0ea5e9,#0891b2)" }}>
              Confirmar Diagnóstico
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── MANUTENÇÃO ─────────────────────────────────────────────────────────────

interface ManutencaoProps {
  os: ProtoOS;
  onAdvance: (os: ProtoOS) => void;
}

export function ManutencaoOS({ os, onAdvance }: ManutencaoProps) {
  const [items, setItems] = useState<ProtoOSItem[]>(os.itens);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [obsMap, setObsMap] = useState<Record<number, string>>({});

  const done = items.filter(i => i.executado).length;
  const progress = items.length > 0 ? (done / items.length) * 100 : 0;

  function toggleItem(id: number) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, executado: !i.executado } : i));
  }

  function handleAdvance() {
    onAdvance({ ...os, status: "qualidade", itens: items });
  }

  const catColors: Record<string, string> = {
    borracharia: "#f59e0b", mecanica: "#3b82f6", eletrica: "#eab308",
    estrutural: "#ef4444", catracas: "#8b5cf6", quintaRoda: "#06b6d4", pneumatica: "#10b981",
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <div>
            <span className="text-xs font-black text-cyan-400 font-mono">{os.numero}</span>
            <div className="text-xs text-gray-500 mt-0.5">{os.transportadora}</div>
          </div>
          <div className="text-right">
            <div className="text-lg font-black text-white">{done}<span className="text-gray-600 text-sm">/{items.length}</span></div>
            <div className="text-[10px] text-gray-500">executados</div>
          </div>
        </div>
        <div className="rounded-full overflow-hidden h-2" style={{ background: "#1e3a5f" }}>
          <div className="h-full rounded-full transition-all"
            style={{ background: "linear-gradient(90deg,#0ea5e9,#06b6d4)", width: `${progress}%` }} />
        </div>
      </Card>

      {/* Items */}
      {items.length === 0 && (
        <Card>
          <p className="text-center text-gray-500 text-sm py-4">Nenhum item para manutenção</p>
        </Card>
      )}

      {items.map(item => (
        <div key={item.id} data-testid={`manut-item-${item.id}`}
          className="rounded-2xl overflow-hidden border transition-all"
          style={{
            background: "#0d1b2a",
            borderColor: item.executado ? "#0f766e" : "#1e3a5f",
          }}>
          <div className="p-4">
            <div className="flex items-start gap-3">
              <button
                onClick={() => toggleItem(item.id)}
                data-testid={`btn-toggle-item-${item.id}`}
                className="mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center border-2 shrink-0 transition-all"
                style={item.executado
                  ? { background: "#0f766e", borderColor: "#0f766e" }
                  : { background: "transparent", borderColor: "#1e3a5f" }}>
                {item.executado && <Check className="w-3.5 h-3.5 text-white" />}
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-sm font-bold ${item.executado ? "text-teal-300 line-through" : "text-gray-100"}`}>
                    {item.descricao}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      background: `${catColors[item.categoria] || "#6b7280"}15`,
                      color: catColors[item.categoria] || "#6b7280",
                      border: `1px solid ${catColors[item.categoria] || "#6b7280"}40`,
                    }}>
                    {item.categoria}
                  </span>
                  {item.acao && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{ background: "#4c1d9540", color: "#a78bfa", border: "1px solid #4c1d95" }}>
                      {item.acao}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-[10px] font-mono text-gray-600">{item.pontoId}</span>
                  {item.tempoEstimado > 0 && (
                    <span className="text-[10px] text-gray-500 flex items-center gap-0.5">
                      <Clock className="w-3 h-3" />
                      {item.tempoEstimado}min
                    </span>
                  )}
                </div>
              </div>
              <button onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                className="shrink-0 text-gray-600 hover:text-gray-400 transition-colors">
                <ChevronDown className={`w-4 h-4 transition-transform ${expandedId === item.id ? "rotate-180" : ""}`} />
              </button>
            </div>
          </div>

          {expandedId === item.id && (
            <div className="px-4 pb-4 pt-0 space-y-2 border-t" style={{ borderColor: "#1e3a5f" }}>
              <textarea
                value={obsMap[item.id] || ""}
                onChange={e => setObsMap(prev => ({ ...prev, [item.id]: e.target.value }))}
                placeholder="Observações sobre a execução..."
                rows={2}
                className="w-full rounded-xl px-3 py-2 text-xs outline-none border resize-none mt-3"
                style={{ background: "#08111f", borderColor: "#1e3a5f", color: "#e2e8f0" }}
              />
              <div className="flex gap-2">
                <button className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all"
                  style={{ background: "#08111f", borderColor: "#1e3a5f", color: "#f59e0b" }}>
                  <Package className="w-3 h-3" /> Aguardar Peça
                </button>
                <button className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all"
                  style={{ background: "#08111f", borderColor: "#1e3a5f", color: "#3b82f6" }}>
                  <ThumbsUp className="w-3 h-3" /> Aprovação
                </button>
              </div>
            </div>
          )}
        </div>
      ))}

      <button
        onClick={handleAdvance}
        data-testid="btn-avancar-qualidade"
        disabled={done === 0}
        className="w-full py-4 rounded-xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all disabled:opacity-40"
        style={{ background: "linear-gradient(135deg,#3b82f6,#1d4ed8)", boxShadow: "0 4px 20px rgba(59,130,246,0.3)" }}>
        <ShieldCheck className="w-4 h-4" />
        Concluir Manutenção e Avançar para Qualidade
      </button>
    </div>
  );
}

// ─── QUALIDADE ───────────────────────────────────────────────────────────────

interface QualidadeProps {
  os: ProtoOS;
  onAdvance: (os: ProtoOS) => void;
}

export function QualidadeOS({ os, onAdvance }: QualidadeProps) {
  const [items, setItems] = useState<ProtoOSItem[]>(
    os.itens.map(i => ({ ...i, aprovado: false }))
  );
  const [obsReprov, setObsReprov] = useState<Record<number, string>>({});

  const approved = items.filter(i => i.aprovado).length;

  function toggleAprov(id: number) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, aprovado: !i.aprovado } : i));
  }

  function handleAdvance() {
    onAdvance({ ...os, status: "laudo", itens: items });
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-center justify-between mb-2">
          <div>
            <span className="text-xs font-black text-cyan-400 font-mono">{os.numero}</span>
            <div className="text-xs text-gray-500 mt-0.5">Inspeção de qualidade</div>
          </div>
          <div className="text-right">
            <div className="text-lg font-black text-white">{approved}<span className="text-gray-600 text-sm">/{items.length}</span></div>
            <div className="text-[10px] text-gray-500">aprovados</div>
          </div>
        </div>
        <div className="rounded-full overflow-hidden h-2" style={{ background: "#1e3a5f" }}>
          <div className="h-full rounded-full transition-all"
            style={{ background: "linear-gradient(90deg,#10b981,#059669)", width: items.length > 0 ? `${(approved / items.length) * 100}%` : "0%" }} />
        </div>
      </Card>

      {items.length === 0 && (
        <Card>
          <div className="py-8 text-center">
            <ShieldCheck className="w-10 h-10 mx-auto mb-3 text-gray-700" />
            <p className="text-gray-500 text-sm">Nenhum item para aprovar</p>
            <p className="text-gray-600 text-xs mt-1">Você pode avançar para o laudo</p>
          </div>
        </Card>
      )}

      {items.map(item => (
        <div key={item.id} data-testid={`qual-item-${item.id}`}
          className="rounded-2xl p-4 border transition-all"
          style={{
            background: "#0d1b2a",
            borderColor: item.aprovado ? "#0f766e" : "#1e3a5f",
          }}>
          <div className="flex items-start gap-3">
            <button
              onClick={() => toggleAprov(item.id)}
              data-testid={`btn-aprovar-item-${item.id}`}
              className="mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center border-2 shrink-0 transition-all"
              style={item.aprovado
                ? { background: "#0f766e", borderColor: "#0f766e" }
                : { background: "transparent", borderColor: "#ef4444" }}>
              {item.aprovado
                ? <Check className="w-4 h-4 text-white" />
                : <X className="w-4 h-4 text-red-400" />
              }
            </button>
            <div className="flex-1">
              <div className="text-sm font-bold text-gray-100">{item.descricao}</div>
              <div className="text-xs text-gray-500 mt-0.5">{item.acao} · {item.pontoId}</div>
              {!item.aprovado && (
                <textarea
                  value={obsReprov[item.id] || ""}
                  onChange={e => setObsReprov(prev => ({ ...prev, [item.id]: e.target.value }))}
                  placeholder="Motivo da reprovação..."
                  rows={1}
                  className="w-full rounded-lg px-2 py-1.5 text-xs outline-none border resize-none mt-2"
                  style={{ background: "#08111f", borderColor: "#7f1d1d", color: "#e2e8f0" }}
                />
              )}
            </div>
            <div className={`shrink-0 text-xs font-bold ${item.aprovado ? "text-teal-400" : "text-red-400"}`}>
              {item.aprovado ? "APROVADO" : "REPROVADO"}
            </div>
          </div>
        </div>
      ))}

      <button
        onClick={handleAdvance}
        data-testid="btn-avancar-laudo"
        className="w-full py-4 rounded-xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:opacity-90"
        style={{ background: "linear-gradient(135deg,#06b6d4,#0891b2)", boxShadow: "0 4px 20px rgba(6,182,212,0.3)" }}>
        <FileText className="w-4 h-4" />
        Concluir Qualidade e Emitir Laudo
      </button>
    </div>
  );
}

// ─── LAUDO ───────────────────────────────────────────────────────────────────

interface LaudoProps {
  os: ProtoOS;
  onFinalizar: () => void;
}

export function LaudoOS({ os, onFinalizar }: LaudoProps) {
  const approved = os.itens.filter(i => i.aprovado).length;
  const total = os.itens.length;
  const tempoTotal = os.itens.reduce((sum, i) => sum + i.tempoEstimado, 0);

  return (
    <div className="space-y-4">
      {/* Header laudo */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "linear-gradient(135deg,#0d1b2a,#0a1628)", border: "1px solid #1e3a5f" }}>
        <div className="px-5 py-4 flex items-center justify-between border-b" style={{ borderColor: "#1e3a5f" }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "linear-gradient(135deg,#0ea5e9,#0891b2)" }}>
              <Truck className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-500">Laudo Técnico</div>
              <div className="text-sm font-black text-cyan-400 font-mono">{os.numero}</div>
            </div>
          </div>
          <button onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all"
            style={{ background: "#08111f", borderColor: "#1e3a5f", color: "#94a3b8" }}>
            <Printer className="w-3.5 h-3.5" />
            Imprimir
          </button>
        </div>

        {/* Placas */}
        <div className="px-5 py-4 border-b" style={{ borderColor: "#1e3a5f" }}>
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-600 mb-3">Conjunto — Tritrem</div>
          <div className="flex flex-wrap gap-3">
            <PlacaBadge placa={os.placa1} label="SR1" />
            <PlacaBadge placa={os.placa2} label="SR2" />
            <PlacaBadge placa={os.placa3} label="SR3" />
          </div>
        </div>

        {/* Info grid */}
        <div className="px-5 py-4 grid grid-cols-2 gap-3 border-b" style={{ borderColor: "#1e3a5f" }}>
          {[
            { label: "Empresa", value: EMPRESA, color: "#0ea5e9" },
            { label: "Transportadora", value: os.transportadora, color: "#94a3b8" },
            { label: "Data de Abertura", value: `${formatDate(os.dataCriacao)}`, color: "#94a3b8" },
            { label: "Hora", value: formatTime(os.dataCriacao), color: "#94a3b8" },
          ].map(info => (
            <div key={info.label} className="rounded-xl p-3" style={{ background: "#08111f" }}>
              <div className="text-[9px] font-black uppercase tracking-wider text-gray-600">{info.label}</div>
              <div className="text-sm font-bold mt-0.5" style={{ color: info.color }}>{info.value}</div>
            </div>
          ))}
        </div>

        {/* KPIs */}
        <div className="px-5 py-4 grid grid-cols-3 gap-3 border-b" style={{ borderColor: "#1e3a5f" }}>
          {[
            { label: "Itens Aprovados", value: `${approved}/${total}`, color: "#10b981" },
            { label: "Tempo Total", value: `${tempoTotal}min`, color: "#0ea5e9" },
            { label: "Status Final", value: "Aprovado", color: "#06b6d4" },
          ].map(k => (
            <div key={k.label} className="text-center rounded-xl p-3" style={{ background: "#08111f" }}>
              <div className="text-xl font-black" style={{ color: k.color }}>{k.value}</div>
              <div className="text-[9px] text-gray-600 font-semibold mt-0.5">{k.label}</div>
            </div>
          ))}
        </div>

        {/* Items list */}
        {os.itens.length > 0 && (
          <div className="px-5 py-4">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-600 mb-3">Itens Executados</div>
            <div className="space-y-2">
              {os.itens.map(item => (
                <div key={item.id} className="flex items-center gap-3 rounded-lg px-3 py-2"
                  style={{ background: "#08111f" }}>
                  <div className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${item.aprovado ? "bg-teal-600" : "bg-red-900"}`}>
                    {item.aprovado ? <Check className="w-3 h-3 text-white" /> : <X className="w-3 h-3 text-red-400" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-gray-200">{item.descricao}</div>
                    <div className="text-[10px] text-gray-600 font-mono">{item.pontoId}</div>
                  </div>
                  <div className="shrink-0 text-[10px] font-bold text-gray-500">{item.acao}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sign & finalize */}
      <Card>
        <SectionTitle>Assinaturas</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          {["Mecânico Responsável", "Inspetor de Qualidade"].map(role => (
            <div key={role}>
              <div className="text-[10px] text-gray-500 font-bold mb-2">{role}</div>
              <div className="border-b-2 h-12 rounded-t-lg" style={{ borderColor: "#1e3a5f", background: "#08111f" }} />
              <div className="text-[9px] text-gray-600 text-center mt-1">Assinatura</div>
            </div>
          ))}
        </div>
      </Card>

      <button
        onClick={onFinalizar}
        data-testid="btn-finalizar-os"
        className="w-full py-4 rounded-xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:opacity-90"
        style={{ background: "linear-gradient(135deg,#10b981,#059669)", boxShadow: "0 4px 20px rgba(16,185,129,0.3)" }}>
        <CheckCircle2 className="w-4 h-4" />
        Finalizar Ordem de Serviço
      </button>
    </div>
  );
}
