import { db } from "./db";
import { funcionarios, empresas, transportadoras } from "@shared/schema";
import { sql } from "drizzle-orm";

const funcionariosData = [
  { nome: "ACÁCIO DOS SANTOS", pin: "2197", cargo: "Auxiliar Mecânico", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "CARLOS HENRIQUE PEREIRA CAVALCANTE", pin: "2449", cargo: "Auxiliar Mecânico", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "CLAUDIO TATTERO", pin: "2942", cargo: "Auxiliar Mecânico", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "GILSON BARBOSA", pin: "2773", cargo: "Auxiliar Mecânico", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "JOSÉ GERMANO DA SILVA", pin: "2096", cargo: "Auxiliar Mecânico", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "LUCAS PRADO DOS SANTOS", pin: "2857", cargo: "Auxiliar Mecânico", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "MAURICIO GERONIMO DA SILVA JUNIOR", pin: "2918", cargo: "Auxiliar Mecânico", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "RICHARD ALBERTO MORENO DA SILVA", pin: "2088", cargo: "Auxiliar Mecânico", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "WISLASH KAYSON COSTA SILVA", pin: "2190", cargo: "Auxiliar Mecânico", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "WLISSYS GUILHERME DOS REIS RIBEIRO", pin: "2867", cargo: "Auxiliar Mecânico", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "BRUNO BARBOSA DE ALMEIDA", pin: "2457", cargo: "Auxiliar Mecânico", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "CARLOS ANDERSON SILVA MOURA", pin: "3287", cargo: "Borracheiro", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "MARCOS DA MATA", pin: "3347", cargo: "Borracheiro", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "DOUGLAS ALVES MARCONDES", pin: "4665", cargo: "Eletricista", permNovaOs: true, permDiagnostico: false, permManutencao: true, permQualidade: false, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "MATHEUS RODRIGUES DA SILVA", pin: "5678", cargo: "QUALIDADE", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "JAIR RAMOS DOS SANTOS", pin: "5909", cargo: "QUALIDADE", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "CLAUDIO DA CONCEICAO SANTANA", pin: "6756", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "DIEGO CESAR SANTOS NEVES", pin: "6506", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "EVERSON APARECIDO GARCIA", pin: "6380", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "FRANCISCO EMERSON FERREIRA DE OLIVEIRA", pin: "6189", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "GABRIEL PIRES DE MORAIS", pin: "6807", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "JOSIMAR MARTINS DE MORAES", pin: "6741", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "MANOEL CARLOS PAULINO NETO", pin: "6407", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "MAURO CESAR DE OLIVEIRA SIQUEIRA", pin: "6506", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "MICHAEL VINICIUS LOPES COSTA", pin: "6842", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "THIAGO VILAS BOAS", pin: "6798", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "WELTMAN ALVES DE ARAUJO", pin: "6811", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "EVANDRO LIMA SANTOS", pin: "6023", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "YEINER ALFONSO MORA PAJOY", pin: "6946", cargo: "Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "ANDREIVIS AUGUSTO DOS SANTOS", pin: "7893", cargo: "Soldador Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "CARLOS ROBERTO SILVA COSTA", pin: "7457", cargo: "Soldador Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "JOSE VALNEI DA CONCEICAO REIS", pin: "7424", cargo: "Soldador Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "WILSON DE OLIVEIRA LAVRAS", pin: "7354", cargo: "Soldador Mecânico", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "ARLI GALDINO GALVÃO", pin: "8077", cargo: "Soldador", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "ADONIAS DE SOUZA LIMA", pin: "8409", cargo: "Soldador", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "FLÁVIO DOS SANTOS SANTIAGO", pin: "8709", cargo: "Soldador", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "JULIANO HENRIQUE NEVES", pin: "8957", cargo: "Soldador", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "RICHARD DOS SANTOS", pin: "8631", cargo: "Soldador", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: false },
  { nome: "DANIEL GISOLFI", pin: "1911", cargo: "Analista", permNovaOs: true, permDiagnostico: true, permManutencao: true, permQualidade: true, permAguardandoPeca: true, permAguardandoAprovacao: true, permAcompanharOs: true, permLaudoTecnico: true },
  { nome: "PAULO CESAR ZANINI", pin: "1286", cargo: "TÉCNICO ATRUCK", permNovaOs: false, permDiagnostico: false, permManutencao: false, permQualidade: false, permAguardandoPeca: false, permAguardandoAprovacao: false, permAcompanharOs: false, permLaudoTecnico: true },
  { nome: "NILSON FARIA NETTO", pin: "1024", cargo: "TÉCNICO SUZANO", permNovaOs: false, permDiagnostico: false, permManutencao: false, permQualidade: false, permAguardandoPeca: false, permAguardandoAprovacao: false, permAcompanharOs: false, permLaudoTecnico: true },
];

const listaEmpresas = ["SUZANO", "LIBRELATO", "TKA", "PHD", "MANOS", "IBERO", "OUTRA EMPRESA"];
const listaTransportadoras = [
  "LIBRELATO", "RODOBEPE", "JVM LOG", "NACIONAL", "BOOMERANG", "3 PINHEIROS",
  "RCR", "DGI", "VALE MIX", "BRL TRANSPORTES", "NELGER", "SOARES",
  "PRADO MENDES", "DIVINO", "LB PRADO", "BRANCO", "ENFOQUE"
];

export async function runSeedIfNeeded() {
  try {
    const countResult = await db.execute(sql`SELECT COUNT(*) as count FROM funcionarios`);
    const count = Number(countResult.rows[0]?.count || 0);

    if (count >= funcionariosData.length) {
      console.log(`Seed: ${count} funcionários já existem, pulando.`);
      return;
    }

    console.log(`Seed: ${count} funcionários encontrados, inserindo dados...`);

    for (const f of funcionariosData) {
      try {
        await db.insert(funcionarios).values({ ...f, ativo: true }).onConflictDoNothing();
      } catch {}
    }

    for (const nome of listaEmpresas) {
      try {
        await db.insert(empresas).values({ nome, ativo: true }).onConflictDoNothing();
      } catch {}
    }

    for (const nome of listaTransportadoras) {
      try {
        await db.insert(transportadoras).values({ nome, ativo: true }).onConflictDoNothing();
      } catch {}
    }

    console.log("Seed concluído com sucesso!");
  } catch (error) {
    console.error("Erro no seed:", error);
  }
}
