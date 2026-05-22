import { FileCheck, Building2, BarChart2, RefreshCw } from "lucide-react";

const buttons = [
  {
    id: "laudo-tecnico",
    label: "Laudo Técnico",
    icon: FileCheck,
    color: "from-indigo-500 to-indigo-600",
    shadow: "shadow-indigo-500/30",
    route: "/corretiva/laudo",
  },
  {
    id: "acompanhamento-empresa",
    label: "Acompanhamento Empresa",
    icon: Building2,
    color: "from-purple-500 to-purple-600",
    shadow: "shadow-purple-500/30",
    route: "/corretiva/empresa",
  },
  {
    id: "exportar-relatorios",
    label: "Exportar Relatórios",
    icon: BarChart2,
    color: "from-emerald-500 to-green-600",
    shadow: "shadow-green-500/30",
    route: "/reports",
  },
];

export default function MenuSuzano() {

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex flex-col">
      <div className="bg-white shadow-sm border-b">
        <div className="flex items-center justify-between py-4 px-4">
          <div className="flex items-center gap-3 flex-1 justify-center">
            <img src="/images/logo-atruck.png" alt="ATRUCK" className="h-8 object-contain" />
            <div className="h-6 w-px bg-slate-300" />
            <h1 className="text-lg font-bold text-slate-800">Suzano</h1>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-600 rounded-lg text-xs font-bold transition-all flex-shrink-0"
            data-testid="btn-atualizar-suzano"
            title="Atualizar dados"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Atualizar
          </button>
        </div>
      </div>

      <div className="flex-1 p-4 pb-8">
        <div className="text-center py-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-medium">
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
            Operação Normal
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 max-w-md mx-auto">
          {buttons.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.id}
                data-testid={`btn-menu-suzano-${btn.id}`}
                onClick={() => { window.location.href = btn.route; }}
                className={`w-full bg-gradient-to-r ${btn.color} text-white font-bold py-4 px-5 rounded-xl shadow-lg ${btn.shadow} transition-all active:scale-[0.98] hover:opacity-95 flex items-center gap-4`}
              >
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-left text-base">{btn.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
