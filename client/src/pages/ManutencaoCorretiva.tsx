import Corretiva from "./Corretiva";

export default function ManutencaoCorretiva({ exitRoute }: { exitRoute?: string }) {
  return <Corretiva step="manutencao" mode="manutencao" exitRoute={exitRoute ?? "/menu-producao"} />;
}
