import { Truck, Wrench, Calendar, ChevronRight, ArrowLeft } from "lucide-react";
import { EMPRESA } from "./ProtoData";

interface ProtoLayoutProps {
  children: React.ReactNode;
  activeTab: "corretiva" | "preventiva" | "home";
  onTabChange: (t: "corretiva" | "preventiva") => void;
  onBack?: () => void;
  backLabel?: string;
  title?: string;
  subtitle?: string;
  steps?: { label: string; active: boolean; done: boolean }[];
}

export default function ProtoLayout({
  children, activeTab, onTabChange, onBack, backLabel, title, subtitle, steps,
}: ProtoLayoutProps) {
  return (
    <div className="min-h-screen" style={{ background: "#eef6ff", color: "#0f2744" }}>
      {/* Top bar - dark navy */}
      <header style={{ background: "#0f2744", borderBottom: "1px solid #1a3a6a" }}
        className="sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4">
          <div className="flex items-center gap-3 h-14">
            {/* Logo */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                style={{ background: "linear-gradient(135deg,#0ea5e9,#0891b2)" }}>
                <Truck className="w-4 h-4 text-white" />
              </div>
              <div className="hidden sm:block">
                <div className="text-xs font-black tracking-widest text-cyan-400 leading-none">FLEET</div>
                <div className="text-[9px] text-blue-300 leading-none font-semibold">{EMPRESA}</div>
              </div>
            </div>

            {/* Breadcrumb / back */}
            {onBack ? (
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <button onClick={onBack}
                  className="flex items-center gap-1 text-blue-300 hover:text-cyan-400 transition-colors shrink-0">
                  <ArrowLeft className="w-4 h-4" />
                  {backLabel && <span className="text-xs font-semibold hidden sm:inline">{backLabel}</span>}
                </button>
                {title && (
                  <>
                    <ChevronRight className="w-3 h-3 text-blue-700 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{title}</div>
                      {subtitle && <div className="text-[10px] text-blue-400 truncate">{subtitle}</div>}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex-1" />
            )}

            {/* Tab switcher */}
            <nav className="flex items-center gap-1 shrink-0"
              style={{ background: "#0a2040", borderRadius: 10, padding: "3px" }}>
              <TabBtn icon={Wrench} label="Corretiva"
                active={activeTab === "corretiva"} onClick={() => onTabChange("corretiva")} />
              <TabBtn icon={Calendar} label="Preventiva"
                active={activeTab === "preventiva"} onClick={() => onTabChange("preventiva")} />
            </nav>
          </div>
        </div>

        {/* Step indicator */}
        {steps && steps.length > 0 && (
          <div style={{ background: "#0a2040", borderTop: "1px solid #1a3a6a" }}>
            <div className="max-w-5xl mx-auto px-4 py-2 flex items-center gap-1 overflow-x-auto">
              {steps.map((step, i) => (
                <div key={i} className="flex items-center gap-1 shrink-0">
                  <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors ${
                    step.done
                      ? "text-cyan-400"
                      : step.active
                        ? "text-white"
                        : "text-blue-600"
                  }`}
                    style={step.active ? { background: "linear-gradient(135deg,#0ea5e9,#0891b2)", boxShadow: "0 0 12px rgba(14,165,233,0.4)" } : {}}>
                    {step.done && <span>✓</span>}
                    {step.label}
                  </div>
                  {i < steps.length - 1 && (
                    <ChevronRight className="w-3 h-3 text-blue-800 shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Content */}
      <main className="max-w-5xl mx-auto px-3 sm:px-4 py-4">
        {children}
      </main>
    </div>
  );
}

function TabBtn({ icon: Icon, label, active, onClick }: {
  icon: typeof Wrench; label: string; active: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
        active ? "text-white" : "text-blue-400 hover:text-blue-200"
      }`}
      style={active ? { background: "linear-gradient(135deg,#0ea5e9,#0891b2)", boxShadow: "0 0 10px rgba(14,165,233,0.3)" } : {}}
    >
      <Icon className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
