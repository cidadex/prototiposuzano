import Corretiva from "./Corretiva";

export default function AberturaOS({ exitRoute }: { exitRoute?: string }) {
  return <Corretiva step="nova" mode="caminhoneiro" exitRoute={exitRoute ?? "/menu-producao"} />;
}
