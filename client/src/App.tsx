import { useState, useEffect } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/Dashboard";
import Inspection from "@/pages/Inspection";
import CreateChecklistLayout from "@/pages/CreateChecklistLayout";
import PreventiveMaintenance from "@/pages/PreventiveMaintenance";
import Vehicles from "@/pages/Vehicles";
import Reports from "@/pages/Reports";
import Users from "@/pages/Users";
import Corretiva from "@/pages/Corretiva";
import AberturaOS from "@/pages/AberturaOS";
import EmpresaAcompanhamento from "@/pages/EmpresaAcompanhamento";
import ManutencaoCorretiva from "@/pages/ManutencaoCorretiva";
import MainLayout from "@/components/layout/MainLayout";
import Login from "@/pages/Login";
import MenuProducao from "@/pages/MenuProducao";
import MenuSuzano from "@/pages/MenuSuzano";
import MenuMotorista from "@/pages/MenuMotorista";
import PreventivaCadastro from "@/pages/PreventivaCadastro";
import PlacasPreCadastro from "@/pages/PlacasPreCadastro";
import AgendarPreventiva from "@/pages/AgendarPreventiva";
import PreventivaExecucao from "@/pages/PreventivaExecucao";
import PreventivaQualidade from "@/pages/PreventivaQualidade";
import PreventivaLaudo from "@/pages/PreventivaLaudo";
import PreventivaHome from "@/pages/PreventivaHome";
import PainelTV from "@/pages/PainelTV";
import MenuAjusteTimer from "@/pages/MenuAjusteTimer";
import SosCentral from "@/pages/SosCentral";
import SosSocorrista from "@/pages/SosSocorrista";
import PainelSuzanoPage from "@/pages/PainelSuzano";
import RelatorioConjuntos from "@/pages/RelatorioConjuntos";
import DashboardsCorretiva from "@/pages/DashboardsCorretiva";
import WhatsappConfig from "@/pages/WhatsappConfig";
import AdminSeed from "@/pages/AdminSeed";
import Prototipo from "@/pages/prototipo/index";

function Router({ onLogout }: { onLogout: () => void }) {
  return (
    <Switch>
      {/* Protótipo de apresentação — sem autenticação */}
      <Route path="/prototipo" component={Prototipo} />

      {/* Standalone pages without sidebar - Caminhoneiro, Empresa, Manutenção */}
      <Route path="/menu-producao" component={MenuProducao} />
      <Route path="/menu-suzano" component={MenuSuzano} />
      <Route path="/menu-motorista" component={MenuMotorista} />
      <Route path="/corretiva/motorista-os">
        <Corretiva step="motorista" mode="caminhoneiro" exitRoute="/menu-motorista" />
      </Route>
      <Route path="/corretiva/motorista">
        <Corretiva mode="caminhoneiro" exitRoute="/menu-motorista" />
      </Route>
      <Route path="/corretiva/empresa">
        <Corretiva mode="empresa" step="acompanhamento" exitRoute="/empresa-panel" />
      </Route>
      <Route path="/corretiva/diagnostico">
        <Corretiva step="diagnostico" exitRoute="/menu-producao" />
      </Route>
      <Route path="/corretiva/qualidade">
        <Corretiva step="qualidade" exitRoute="/menu-producao" />
      </Route>
      <Route path="/corretiva/acompanhamento">
        <Corretiva step="acompanhamento" exitRoute="/menu-producao" />
      </Route>
      <Route path="/corretiva/acompanhar-todas">
        <Corretiva step="acompanhar" exitRoute="/menu-producao" />
      </Route>
      <Route path="/corretiva/:step?">
        {(params) => <Corretiva step={params.step as any} />}
      </Route>
      <Route path="/abertura-os" component={AberturaOS} />
      <Route path="/empresa-panel" component={EmpresaAcompanhamento} />
      <Route path="/manutencao-corretiva" component={ManutencaoCorretiva} />

      {/* Preventiva standalone pages */}
      <Route path="/preventiva" component={PreventivaHome} />
      <Route path="/preventiva/:id/execucao" component={PreventivaExecucao} />
      <Route path="/preventiva/:id/qualidade" component={PreventivaQualidade} />
      <Route path="/preventiva/:id/laudo" component={PreventivaLaudo} />
      <Route path="/agendar-preventiva" component={AgendarPreventiva} />
      <Route path="/preventiva-cadastro" component={PreventivaCadastro} />
      <Route path="/placas-pre-cadastro" component={PlacasPreCadastro} />
      <Route path="/painel-tv" component={PainelTV} />
      <Route path="/menu" component={MenuAjusteTimer} />
      <Route path="/sos/socorrista" component={SosSocorrista} />
      <Route path="/painel-suzano" component={PainelSuzanoPage} />
      <Route path="/seed-db" component={AdminSeed} />

      {/* Admin pages with sidebar */}
      <Route>
        <MainLayout onLogout={onLogout}>
          <Switch>
            <Route path="/" component={Vehicles}/>
            <Route path="/preventive-maintenance" component={PreventiveMaintenance}/>
            <Route path="/create-checklist-layout" component={CreateChecklistLayout}/>
            <Route path="/inspection" component={Inspection}/>
            <Route path="/reports" component={Reports}/>
            <Route path="/relatorio-conjuntos" component={RelatorioConjuntos}/>
            <Route path="/dashboards-corretiva" component={DashboardsCorretiva}/>
            <Route path="/whatsapp-config" component={WhatsappConfig}/>
            <Route path="/users" component={Users}/>
            <Route path="/sos" component={SosCentral}/>
            <Route component={NotFound} />
          </Switch>
        </MainLayout>
      </Route>
    </Switch>
  );
}

const PUBLIC_PATH_PREFIXES = [
  "/menu-producao",
  "/menu-motorista",
  "/menu-suzano",
  "/corretiva/motorista",
  "/corretiva/empresa",
  "/corretiva/diagnostico",
  "/corretiva/qualidade",
  "/corretiva/acompanhamento",
  "/corretiva/acompanhar-todas",
  "/manutencao-corretiva",
  "/abertura-os",
  "/empresa-panel",
  "/preventiva",
  "/agendar-preventiva",
  "/preventiva-cadastro",
  "/placas-pre-cadastro",
  "/painel-tv",
  "/menu",
  "/sos/socorrista",
  "/painel-suzano",
  "/seed-db",
  "/prototipo",
];

function isPublicPath(path: string): boolean {
  return PUBLIC_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(prefix + "/")
  );
}

function App() {
  const currentPath = window.location.pathname;
  const publicRoute = isPublicPath(currentPath);

  const [authState, setAuthState] = useState<{
    checking: boolean;
    authenticated: boolean;
    user: { id: string; username: string } | null;
  }>({ checking: !publicRoute, authenticated: false, user: null });

  useEffect(() => {
    if (publicRoute) return;

    const token = localStorage.getItem("atruck_token");
    if (!token) {
      setAuthState({ checking: false, authenticated: false, user: null });
      return;
    }

    fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Invalid token");
        return res.json();
      })
      .then((data) => {
        setAuthState({ checking: false, authenticated: true, user: data.user });
      })
      .catch(() => {
        localStorage.removeItem("atruck_token");
        setAuthState({ checking: false, authenticated: false, user: null });
      });
  }, []);

  const handleLogin = (token: string, user: { id: string; username: string }) => {
    localStorage.setItem("atruck_token", token);
    setAuthState({ checking: false, authenticated: true, user });
  };

  const handleLogout = () => {
    localStorage.removeItem("atruck_token");
    setAuthState({ checking: false, authenticated: false, user: null });
  };

  if (publicRoute) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Router onLogout={handleLogout} />
        </TooltipProvider>
      </QueryClientProvider>
    );
  }

  if (authState.checking) {
    return (
      <div className="min-h-screen bg-[#0f1419] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500" />
      </div>
    );
  }

  if (!authState.authenticated) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router onLogout={handleLogout} />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
