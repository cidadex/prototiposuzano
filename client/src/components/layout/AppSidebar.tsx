import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarFooter,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
} from "@/components/ui/sidebar";
import { NAV_ITEMS } from "@/lib/data";
import { Link, useLocation } from "wouter";
import { ChevronRight, Activity, CheckCircle, ClipboardList, Wrench, FileText, Building2, Shield, Settings, Truck, CalendarClock, LayoutGrid, ShieldCheck, BarChart3, Tv2, LayoutDashboard, Smartphone, Globe, Leaf, Layers, MessageSquare } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function AppSidebar() {
  const [location] = useLocation();

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <SidebarHeader className="h-16 flex items-center justify-center border-b border-sidebar-border/50">
        <div className="flex items-center gap-2 font-bold text-xl text-primary-foreground">
            <div className="size-8 rounded bg-primary flex items-center justify-center">
                A
            </div>
            <span className="group-data-[collapsible=icon]:hidden">ATRUCK</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/50">Menu Principal</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => {
                const isCorretiva = item.title === "Corretivas";
                const isPreventiva = item.title === "Preventivas";
                const isAcompanhamento = item.title === "Acompanhamento";
                const isRelatorios = item.title === "Relatórios";

                if (isPreventiva) {
                  return (
                    <Collapsible key={item.title} asChild defaultOpen className="group/collapsible">
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton
                            tooltip={item.title}
                            className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-primary data-[active=true]:text-primary-foreground transition-all duration-200"
                          >
                            <item.icon className="size-5" />
                            <span>{item.title}</span>
                            <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <SidebarMenuSub>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/placas-pre-cadastro"}>
                                <Link href="/placas-pre-cadastro">
                                  <Truck className="size-4 mr-2" />
                                  <span>Pré-cadastro de Placas</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/agendar-preventiva"}>
                                <Link href="/agendar-preventiva">
                                  <CalendarClock className="size-4 mr-2" />
                                  <span>Agendamentos</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/preventiva-cadastro"}>
                                <Link href="/preventiva-cadastro">
                                  <Settings className="size-4 mr-2" />
                                  <span>Config. Intervalos</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/preventiva" && !window.location.search}>
                                <Link href="/preventiva">
                                  <LayoutGrid className="size-4 mr-2" />
                                  <span>Painel Operacional</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/preventiva" && window.location.search.includes("step=manutencao")}>
                                <Link href="/preventiva?step=manutencao">
                                  <Wrench className="size-4 mr-2" />
                                  <span>Manutenção</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/preventiva" && window.location.search.includes("step=qualidade")}>
                                <Link href="/preventiva?step=qualidade">
                                  <ShieldCheck className="size-4 mr-2" />
                                  <span>Qualidade</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/preventiva" && window.location.search.includes("step=laudo")}>
                                <Link href="/preventiva?step=laudo">
                                  <FileText className="size-4 mr-2" />
                                  <span>Laudo</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          </SidebarMenuSub>
                        </CollapsibleContent>
                      </SidebarMenuItem>
                    </Collapsible>
                  );
                }

                const isSOS = item.title === "S.O.S";

                if (isSOS) {
                  return (
                    <Collapsible key={item.title} asChild defaultOpen className="group/collapsible">
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton
                            tooltip={item.title}
                            className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-primary data-[active=true]:text-primary-foreground transition-all duration-200"
                          >
                            <item.icon className="size-5 text-red-500" />
                            <span className="font-semibold">S.O.S</span>
                            <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <SidebarMenuSub>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/sos"}>
                                <Link href="/sos">
                                  <LayoutDashboard className="size-4 mr-2" />
                                  <span>Central S.O.S</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/sos/socorrista"}>
                                <Link href="/sos/socorrista">
                                  <Smartphone className="size-4 mr-2" />
                                  <span>App Socorrista</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          </SidebarMenuSub>
                        </CollapsibleContent>
                      </SidebarMenuItem>
                    </Collapsible>
                  );
                }

                if (isAcompanhamento) {
                  return (
                    <Collapsible key={item.title} asChild defaultOpen className="group/collapsible">
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton
                            tooltip={item.title}
                            className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-primary data-[active=true]:text-primary-foreground transition-all duration-200"
                          >
                            <item.icon className="size-5" />
                            <span>{item.title}</span>
                            <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <SidebarMenuSub>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/empresa-panel"}>
                                <Link href="/empresa-panel">
                                  <Globe className="size-4 mr-2" />
                                  <span>Geral</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/painel-suzano"}>
                                <Link href="/painel-suzano">
                                  <Leaf className="size-4 mr-2 text-emerald-500" />
                                  <span>Suzano</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          </SidebarMenuSub>
                        </CollapsibleContent>
                      </SidebarMenuItem>
                    </Collapsible>
                  );
                }

                if (isRelatorios) {
                  return (
                    <Collapsible key={item.title} asChild defaultOpen className="group/collapsible">
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton
                            tooltip={item.title}
                            className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-primary data-[active=true]:text-primary-foreground transition-all duration-200"
                          >
                            <item.icon className="size-5" />
                            <span>{item.title}</span>
                            <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <SidebarMenuSub>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/reports"}>
                                <Link href="/reports">
                                  <BarChart3 className="size-4 mr-2" />
                                  <span>Geral</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/relatorio-conjuntos"}>
                                <Link href="/relatorio-conjuntos">
                                  <Layers className="size-4 mr-2" />
                                  <span>Por Conjuntos</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/dashboards-corretiva"}>
                                <Link href="/dashboards-corretiva">
                                  <LayoutDashboard className="size-4 mr-2" />
                                  <span>Dashboards Corretiva</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/whatsapp-config"}>
                                <Link href="/whatsapp-config">
                                  <MessageSquare className="size-4 mr-2" />
                                  <span>Notificações WhatsApp</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          </SidebarMenuSub>
                        </CollapsibleContent>
                      </SidebarMenuItem>
                    </Collapsible>
                  );
                }

                if (isCorretiva) {
                  return (
                    <Collapsible key={item.title} asChild defaultOpen className="group/collapsible">
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton
                            tooltip={item.title}
                            className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-primary data-[active=true]:text-primary-foreground transition-all duration-200"
                          >
                            <item.icon className="size-5" />
                            <span>{item.title}</span>
                            <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <SidebarMenuSub>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/corretiva/nova"}>
                                <Link href="/corretiva/nova">
                                  <ClipboardList className="size-4 mr-2" />
                                  <span>Nova OS</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/corretiva/diagnostico"}>
                                <Link href="/corretiva/diagnostico">
                                  <Activity className="size-4 mr-2" />
                                  <span>Diagnóstico</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/corretiva/manutencao"}>
                                <Link href="/corretiva/manutencao">
                                  <Wrench className="size-4 mr-2" />
                                  <span>Manutenção</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/corretiva/qualidade"}>
                                <Link href="/corretiva/qualidade">
                                  <CheckCircle className="size-4 mr-2" />
                                  <span>Qualidade</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/corretiva/laudo"}>
                                <Link href="/corretiva/laudo">
                                  <FileText className="size-4 mr-2" />
                                  <span>Laudo Técnico</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton asChild isActive={location === "/corretiva/acompanhamento"}>
                                <Link href="/corretiva/acompanhamento">
                                  <Building2 className="size-4 mr-2" />
                                  <span>Acompanhamento</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          </SidebarMenuSub>
                        </CollapsibleContent>
                      </SidebarMenuItem>
                    </Collapsible>
                  );
                }

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={location === item.url}
                      tooltip={item.title}
                      className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-primary data-[active=true]:text-primary-foreground transition-all duration-200"
                    >
                      <Link href={item.url}>
                        <item.icon className="size-5" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border/50 p-4">
        <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
            <Avatar className="size-8 border border-sidebar-border">
                <AvatarImage src="https://github.com/shadcn.png" />
                <AvatarFallback>AD</AvatarFallback>
            </Avatar>
            <div className="flex flex-col group-data-[collapsible=icon]:hidden">
                <span className="text-sm font-medium">Admin User</span>
                <span className="text-xs text-muted-foreground">Gestor de Frota</span>
            </div>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
