import { type PreventivaItem } from "@shared/schema";
import { type MapKey } from "@/lib/preventivaMapPoints";
import Preventiva_TruckEletricaMap from "./Preventiva_TruckEletricaMap";
import Preventiva_TruckPneumaticaMap from "./Preventiva_TruckPneumaticaMap";
import Preventiva_TruckEstruturalMap from "./Preventiva_TruckEstruturalMap";
import Preventiva_TruckMecanicaMap from "./Preventiva_TruckMecanicaMap";
import Preventiva_TruckCatracasMap from "./Preventiva_TruckCatracasMap";
import Preventiva_TruckBorrachariaMap from "./Preventiva_TruckBorrachariaMap";
import Preventiva_TruckQuintaRodaMap from "./Preventiva_TruckQuintaRodaMap";

export interface PreventivaMapViewProps {
  mapa: MapKey;
  tipoConjunto: "bitrem" | "tritrem";
  items: PreventivaItem[];
  onPointClick?: (pontoId: string, item: PreventivaItem) => void;
  readOnly?: boolean;
  mode?: "execucao" | "qualidade" | "laudo";
}

export default function PreventivaMapView({
  mapa,
  tipoConjunto,
  items,
  onPointClick,
  readOnly = false,
  mode = "execucao",
}: PreventivaMapViewProps) {
  if (items.length === 0) return null;

  const activePontoIds: ReadonlySet<string> = new Set(items.map(i => i.pontoId));

  const confirmedPontoIds: ReadonlySet<string> = new Set(
    items
      .filter(i => {
        if (mode === "execucao") return i.executado;
        if (mode === "qualidade") return i.aprovado === true;
        return i.aprovado === true;
      })
      .map(i => i.pontoId)
  );

  const reprovadoPontoIds: ReadonlySet<string> = new Set(
    items.filter(i => i.aprovado === false).map(i => i.pontoId)
  );

  const acaoByPontoId: Record<string, string | null> = {};
  for (const item of items) {
    acaoByPontoId[item.pontoId] = item.acao ?? null;
  }

  const handlePointClick = (pontoId: string) => {
    const item = items.find(i => i.pontoId === pontoId);
    if (item && onPointClick) {
      onPointClick(pontoId, item);
    }
  };

  const mapReadOnly = readOnly || mode === "laudo";
  const mapShowIcons = mode !== "laudo";

  const mapProps = {
    activePontoIds,
    confirmedPontoIds,
    reprovadoPontoIds,
    onPointClick: handlePointClick,
    readOnly: mapReadOnly,
    showIcons: mapShowIcons,
    acaoByPontoId,
  };

  if (mapa === "eletrica") {
    return <Preventiva_TruckEletricaMap tipoConjunto={tipoConjunto} {...mapProps} />;
  }
  if (mapa === "pneumatica") {
    return <Preventiva_TruckPneumaticaMap tipoConjunto={tipoConjunto} {...mapProps} />;
  }
  if (mapa === "estrutural") {
    return <Preventiva_TruckEstruturalMap tipoConjunto={tipoConjunto} {...mapProps} />;
  }
  if (mapa === "mecanica") {
    return <Preventiva_TruckMecanicaMap tipo={tipoConjunto} {...mapProps} />;
  }
  if (mapa === "catracas") {
    return <Preventiva_TruckCatracasMap tipoConjunto={tipoConjunto} {...mapProps} />;
  }
  if (mapa === "borracharia") {
    return <Preventiva_TruckBorrachariaMap tipo={tipoConjunto} {...mapProps} />;
  }
  if (mapa === "quintaRoda") {
    return <Preventiva_TruckQuintaRodaMap tipoConjunto={tipoConjunto} {...mapProps} />;
  }

  return null;
}
