import { useState } from "react";
import ProtoLayout from "./ProtoLayout";
import {
  CorretivaListagem, AberturaOS, DiagnosticoOS, ManutencaoOS, QualidadeOS, LaudoOS,
} from "./ProtoCorretiva";
import {
  PreventivaHome, NovaPreventiva, PreventivaExecucao, PreventivaQualidade, PreventivaLaudo,
  buildChecklist, type ChecklistItem,
} from "./ProtoPreventiva";
import { MOCK_OS_LIST, STATUS_INFO, type ProtoOS, type OSStatus, type ProtoAgendamento } from "./ProtoData";
import { CheckCircle2, Plus, Search, ClipboardList, Wrench, ShieldCheck, FileText, CheckSquare, Archive } from "lucide-react";

type View =
  | "home"
  | "corretiva-list"
  | "corretiva-abertura"
  | "corretiva-diagnostico"
  | "corretiva-manutencao"
  | "corretiva-qualidade"
  | "corretiva-laudo"
  | "corretiva-finalizada"
  | "preventiva-list"
  | "preventiva-nova"
  | "preventiva-exec"
  | "preventiva-qualidade"
  | "preventiva-laudo"
  | "preventiva-finalizada";

const CORRETIVA_STEPS = [
  { id: "corretiva-abertura", label: "Abertura" },
  { id: "corretiva-diagnostico", label: "Diagnóstico" },
  { id: "corretiva-manutencao", label: "Manutenção" },
  { id: "corretiva-qualidade", label: "Qualidade" },
  { id: "corretiva-laudo", label: "Laudo" },
];

const PREVENTIVA_STEPS = [
  { id: "preventiva-nova", label: "Agendamento" },
  { id: "preventiva-exec", label: "Execução" },
  { id: "preventiva-qualidade", label: "Qualidade" },
  { id: "preventiva-laudo", label: "Laudo" },
];

function buildSteps(view: View, steps: { id: string; label: string }[]) {
  const idx = steps.findIndex(s => s.id === view);
  return steps.map((s, i) => ({
    label: s.label,
    active: s.id === view,
    done: i < idx,
  }));
}

export default function Prototipo() {
  const [view, setView] = useState<View>("home");
  const [activeTab, setActiveTab] = useState<"corretiva" | "preventiva" | "home">("corretiva");
  const [currentOS, setCurrentOS] = useState<ProtoOS | null>(null);
  const [currentAg, setCurrentAg] = useState<ProtoAgendamento | null>(null);
  const [prevItems, setPrevItems] = useState<ChecklistItem[]>([]);

  function switchTab(t: "corretiva" | "preventiva") {
    setActiveTab(t);
    setView(t === "corretiva" ? "corretiva-list" : "preventiva-list");
  }

  function goHome() {
    setActiveTab("corretiva");
    setView("home");
    setCurrentOS(null);
    setCurrentAg(null);
  }

  function handleSelectOS(os: ProtoOS, target: OSStatus) {
    setCurrentOS(os);
    const viewMap: Record<OSStatus, View> = {
      abertura: "corretiva-abertura",
      diagnostico: "corretiva-diagnostico",
      manutencao: "corretiva-manutencao",
      qualidade: "corretiva-qualidade",
      laudo: "corretiva-laudo",
      finalizada: "corretiva-laudo",
    };
    setView(viewMap[target] ?? "corretiva-diagnostico");
  }

  const isCorretivaFlow = ["corretiva-abertura", "corretiva-diagnostico", "corretiva-manutencao", "corretiva-qualidade", "corretiva-laudo"].includes(view);
  const isPreventivaFlow = ["preventiva-nova", "preventiva-exec", "preventiva-qualidade", "preventiva-laudo"].includes(view);

  const steps = isCorretivaFlow
    ? buildSteps(view, CORRETIVA_STEPS)
    : isPreventivaFlow
      ? buildSteps(view, PREVENTIVA_STEPS)
      : undefined;

  function getBackInfo(): { label: string; onBack: () => void } | undefined {
    if (view === "corretiva-list") return { label: "Início", onBack: goHome };
    if (view === "corretiva-abertura") return { label: "Corretiva", onBack: () => setView("corretiva-list") };
    if (view === "corretiva-diagnostico" && currentOS) return { label: currentOS.numero, onBack: () => setView("corretiva-list") };
    if (view === "corretiva-manutencao" && currentOS) return { label: "Diagnóstico", onBack: () => setView("corretiva-diagnostico") };
    if (view === "corretiva-qualidade" && currentOS) return { label: "Manutenção", onBack: () => setView("corretiva-manutencao") };
    if (view === "corretiva-laudo" && currentOS) return { label: "Qualidade", onBack: () => setView("corretiva-qualidade") };
    if (view === "preventiva-list") return { label: "Início", onBack: goHome };
    if (view === "preventiva-nova") return { label: "Preventiva", onBack: () => setView("preventiva-list") };
    if (view === "preventiva-exec" && currentAg) return { label: "Preventiva", onBack: () => setView("preventiva-list") };
    if (view === "preventiva-qualidade") return { label: "Execução", onBack: () => setView("preventiva-exec") };
    if (view === "preventiva-laudo") return { label: "Qualidade", onBack: () => setView("preventiva-qualidade") };
    return undefined;
  }

  const backInfo = getBackInfo();
  const title = currentOS && isCorretivaFlow ? currentOS.numero : currentAg && isPreventivaFlow ? `${currentAg.intervalo} — ${currentAg.transportadora}` : undefined;
  const subtitle = currentOS && isCorretivaFlow
    ? `${currentOS.placa1} · ${currentOS.placa2} · ${currentOS.placa3}`
    : currentAg && isPreventivaFlow
      ? `${currentAg.placa1} · ${currentAg.placa2} · ${currentAg.placa3}`
      : undefined;

  return (
    <ProtoLayout
      activeTab={activeTab}
      onTabChange={switchTab}
      onBack={backInfo?.onBack}
      backLabel={backInfo?.label}
      title={title}
      subtitle={subtitle}
      steps={steps}
    >
      {/* ── HOME DASHBOARD ── */}
      {view === "home" && (
        <ProtoDashboard
          onNewOS={() => setView("corretiva-abertura")}
          onFilter={(status) => {
            setActiveTab("corretiva");
            setView("corretiva-list");
          }}
          onPreventiva={() => {
            setActiveTab("preventiva");
            setView("preventiva-list");
          }}
        />
      )}

      {/* ── CORRETIVA ── */}
      {view === "corretiva-list" && (
        <CorretivaListagem
          onSelectOS={handleSelectOS}
          onNewOS={() => setView("corretiva-abertura")}
        />
      )}

      {view === "corretiva-abertura" && (
        <AberturaOS
          onConfirm={os => {
            setCurrentOS(os);
            setView("corretiva-diagnostico");
          }}
          onCancel={() => setView("corretiva-list")}
        />
      )}

      {view === "corretiva-diagnostico" && currentOS && (
        <DiagnosticoOS
          os={currentOS}
          onAdvance={updated => {
            setCurrentOS(updated);
            setView("corretiva-manutencao");
          }}
        />
      )}

      {view === "corretiva-manutencao" && currentOS && (
        <ManutencaoOS
          os={currentOS}
          onAdvance={updated => {
            setCurrentOS(updated);
            setView("corretiva-qualidade");
          }}
        />
      )}

      {view === "corretiva-qualidade" && currentOS && (
        <QualidadeOS
          os={currentOS}
          onAdvance={updated => {
            setCurrentOS(updated);
            setView("corretiva-laudo");
          }}
        />
      )}

      {view === "corretiva-laudo" && currentOS && (
        <LaudoOS
          os={currentOS}
          onFinalizar={() => setView("corretiva-finalizada")}
        />
      )}

      {view === "corretiva-finalizada" && (
        <FinalizedScreen
          title="O.S. Finalizada!"
          message="A ordem de serviço foi concluída e o laudo emitido com sucesso."
          onBack={() => {
            setCurrentOS(null);
            setView("corretiva-list");
          }}
        />
      )}

      {/* ── PREVENTIVA ── */}
      {view === "preventiva-list" && (
        <PreventivaHome
          onSelectAg={ag => {
            setCurrentAg(ag);
            const isConcluida = ag.status === "concluida";
            const isQualidade = ag.status === "qualidade";
            if (isQualidade || isConcluida) {
              const seeded = buildChecklist(ag.intervalo).map(item => ({
                ...item,
                executado: true,
                aprovado: isConcluida,
              }));
              setPrevItems(seeded);
            }
            const viewMap: Record<string, View> = {
              agendada: "preventiva-exec",
              execucao: "preventiva-exec",
              qualidade: "preventiva-qualidade",
              concluida: "preventiva-laudo",
            };
            setView(viewMap[ag.status] ?? "preventiva-exec");
          }}
          onNovaAg={() => setView("preventiva-nova")}
        />
      )}

      {view === "preventiva-nova" && (
        <NovaPreventiva
          onConfirm={ag => {
            setCurrentAg(ag);
            setView("preventiva-exec");
          }}
          onCancel={() => setView("preventiva-list")}
        />
      )}

      {view === "preventiva-exec" && currentAg && (
        <PreventivaExecucao
          ag={currentAg}
          onAdvance={(updated, items) => {
            setCurrentAg(updated);
            setPrevItems(items);
            setView("preventiva-qualidade");
          }}
        />
      )}

      {view === "preventiva-qualidade" && currentAg && (
        <PreventivaQualidade
          ag={currentAg}
          items={prevItems.length > 0 ? prevItems : []}
          onAdvance={(updated, items) => {
            setCurrentAg(updated);
            setPrevItems(items);
            setView("preventiva-laudo");
          }}
        />
      )}

      {view === "preventiva-laudo" && currentAg && (
        <PreventivaLaudo
          ag={currentAg}
          items={prevItems}
          onFinalizar={() => setView("preventiva-finalizada")}
        />
      )}

      {view === "preventiva-finalizada" && (
        <FinalizedScreen
          title="Preventiva Concluída!"
          message="A manutenção preventiva foi concluída e o laudo emitido com sucesso."
          onBack={() => {
            setCurrentAg(null);
            setPrevItems([]);
            setView("preventiva-list");
          }}
        />
      )}
    </ProtoLayout>
  );
}

function FinalizedScreen({ title, message, onBack }: { title: string; message: string; onBack: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center px-6">
      <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6"
        style={{ background: "linear-gradient(135deg,#10b981,#059669)", boxShadow: "0 0 40px rgba(16,185,129,0.3)" }}>
        <CheckCircle2 className="w-10 h-10 text-white" />
      </div>
      <h2 className="text-2xl font-black text-slate-800 mb-3">{title}</h2>
      <p className="text-slate-400 text-sm max-w-sm">{message}</p>
      <button
        onClick={onBack}
        className="mt-8 px-8 py-3 rounded-xl font-bold text-sm text-white"
        style={{ background: "linear-gradient(135deg,#0ea5e9,#0891b2)", boxShadow: "0 4px 20px rgba(14,165,233,0.3)" }}>
        Voltar ao Início
      </button>
    </div>
  );
}

/* ── HOME DASHBOARD ── */
function ProtoDashboard({
  onNewOS, onFilter, onPreventiva,
}: {
  onNewOS: () => void;
  onFilter: (status: OSStatus) => void;
  onPreventiva: () => void;
}) {
  const counts: Partial<Record<OSStatus, number>> = {};
  for (const os of MOCK_OS_LIST) counts[os.status] = (counts[os.status] || 0) + 1;

  const statusCards: {
    status: OSStatus;
    label: string;
    icon: typeof ClipboardList;
    color: string;
    bg: string;
    border: string;
  }[] = [
    { status: "diagnostico", label: "Diagnóstico", icon: Search, color: "#7c3aed", bg: "#faf5ff", border: "#ddd6fe" },
    { status: "manutencao", label: "Manutenção", icon: Wrench, color: "#d97706", bg: "#fffbeb", border: "#fde68a" },
    { status: "qualidade", label: "Qualidade", icon: ShieldCheck, color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe" },
    { status: "laudo", label: "Laudo", icon: FileText, color: "#0891b2", bg: "#ecfeff", border: "#a5f3fc" },
    { status: "finalizada", label: "Finalizadas", icon: Archive, color: "#059669", bg: "#f0fdf4", border: "#bbf7d0" },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="rounded-2xl p-5" style={{ background: "linear-gradient(135deg,#0f2744,#1e3a6e)", boxShadow: "0 4px 24px rgba(15,39,68,0.15)" }}>
        <div className="text-xs font-bold text-cyan-400 uppercase tracking-widest mb-1">Suzano S.A.</div>
        <h1 className="text-xl font-black text-white mb-1">Gestão de Frotas</h1>
        <p className="text-blue-300 text-sm">Sistema de manutenção corretiva e preventiva · Tritrem</p>
      </div>

      {/* Abrir OS — destaque */}
      <button
        onClick={onNewOS}
        data-testid="btn-home-nova-os"
        className="w-full rounded-2xl py-4 flex items-center justify-center gap-3 font-black text-base text-white transition-all hover:opacity-90 shadow-lg"
        style={{ background: "linear-gradient(135deg,#0ea5e9,#0891b2)", boxShadow: "0 6px 24px rgba(14,165,233,0.35)" }}>
        <Plus className="w-5 h-5" />
        Abrir Nova Ordem de Serviço
      </button>

      {/* Status cards */}
      <div>
        <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Ordens em Andamento</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {statusCards.map(card => {
            const Icon = card.icon;
            const count = counts[card.status] ?? 0;
            return (
              <button
                key={card.status}
                data-testid={`home-card-${card.status}`}
                onClick={() => onFilter(card.status)}
                className="rounded-2xl p-4 text-left transition-all hover:shadow-md hover:-translate-y-0.5 active:translate-y-0"
                style={{ background: card.bg, border: `1.5px solid ${card.border}` }}>
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-xl flex items-center justify-center"
                    style={{ background: card.color + "20" }}>
                    <Icon className="w-4 h-4" style={{ color: card.color }} />
                  </div>
                  <span className="text-3xl font-black" style={{ color: card.color }}>{count}</span>
                </div>
                <div className="text-xs font-bold text-slate-600">{card.label}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">Ver todas →</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Preventiva shortcut */}
      <button
        onClick={onPreventiva}
        data-testid="btn-home-preventiva"
        className="w-full rounded-2xl p-4 flex items-center gap-4 text-left transition-all hover:shadow-md"
        style={{ background: "#ffffff", border: "1.5px solid #c8dff5" }}>
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
          style={{ background: "linear-gradient(135deg,#0ea5e9,#0891b2)" }}>
          <CheckSquare className="w-6 h-6 text-white" />
        </div>
        <div className="flex-1">
          <div className="font-black text-slate-700 text-sm">Manutenção Preventiva</div>
          <div className="text-xs text-slate-400 mt-0.5">Agendar e executar check-lists de 20H / 40H / 60H / 80H</div>
        </div>
        <ClipboardList className="w-5 h-5 text-slate-300 shrink-0" />
      </button>
    </div>
  );
}
