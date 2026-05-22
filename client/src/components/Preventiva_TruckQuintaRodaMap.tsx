import { CheckCircle2, RefreshCw, Wrench, Droplets, Gauge, Trash2, Eye, Settings2 } from "lucide-react";
import ZoomableMap from "./ZoomableMap";

const BW = 90;
const SVG_PADX = 4;
const SVG_PADY = 6;
const SVG_W = BW + SVG_PADX * 2;
const CX = SVG_PADX + BW / 2;
const ROW_H = 30;
const ROW_GAP = 6;
const CONN_H = 12;
const LABEL_W = 88;

function bodyHeight(nPts: number) { return SVG_PADY + nPts * ROW_H + (nPts - 1) * ROW_GAP + SVG_PADY; }
function rowCY(i: number) { return SVG_PADY + i * (ROW_H + ROW_GAP) + ROW_H / 2; }

type PointDef = { id: string; label: string };
type SRDef = { key: "sr1" | "sr2" | "sr3"; points: PointDef[] };

function getSections(tipoConjunto: "bitrem" | "tritrem"): SRDef[] {
  if (tipoConjunto === "bitrem") {
    return [
      { key: "sr1", points: [{ id: "qr-sr1-frente", label: "PONTO FRENTE" }, { id: "qr-sr1-tras", label: "5ª RODA" }] },
      { key: "sr2", points: [{ id: "qr-sr2-frente", label: "PONTO FRENTE" }] },
    ];
  }
  return [
    { key: "sr1", points: [{ id: "qr-sr1-frente", label: "PONTO FRENTE" }, { id: "qr-sr1-tras", label: "5ª RODA" }] },
    { key: "sr2", points: [{ id: "qr-sr2-frente", label: "PONTO FRENTE" }, { id: "qr-sr2-tras", label: "5ª RODA" }] },
    { key: "sr3", points: [{ id: "qr-sr3-frente", label: "PONTO FRENTE" }] },
  ];
}

function ActionIcon({ acao, onClick }: { acao: string | null | undefined; onClick?: () => void }) {
  const a = (acao || "").toLowerCase();
  if (a.includes("trocar") || a.includes("troca")) return <button type="button" onClick={onClick} className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 touch-manipulation bg-orange-100 text-orange-600"><RefreshCw className="w-2.5 h-2.5" /></button>;
  if (a.includes("ajust")) return <button type="button" onClick={onClick} className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 touch-manipulation bg-blue-100 text-blue-600"><Wrench className="w-2.5 h-2.5" /></button>;
  if (a.includes("lubrif")) return <button type="button" onClick={onClick} className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 touch-manipulation bg-yellow-100 text-yellow-600"><Droplets className="w-2.5 h-2.5" /></button>;
  if (a.includes("regular")) return <button type="button" onClick={onClick} className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 touch-manipulation bg-violet-100 text-violet-600"><Gauge className="w-2.5 h-2.5" /></button>;
  if (a.includes("limpar")) return <button type="button" onClick={onClick} className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 touch-manipulation bg-teal-100 text-teal-600"><Trash2 className="w-2.5 h-2.5" /></button>;
  if (a.includes("verif")) return <button type="button" onClick={onClick} className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 touch-manipulation bg-slate-100 text-slate-500"><Eye className="w-2.5 h-2.5" /></button>;
  if (!acao) return null;
  return <button type="button" onClick={onClick} className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 touch-manipulation bg-slate-100 text-slate-500"><Settings2 className="w-2.5 h-2.5" /></button>;
}

export interface Preventiva_TruckQuintaRodaMapProps {
  tipoConjunto: "bitrem" | "tritrem";
  activePontoIds: ReadonlySet<string>;
  confirmedPontoIds: ReadonlySet<string>;
  reprovadoPontoIds?: ReadonlySet<string>;
  onPointClick: (id: string) => void;
  readOnly?: boolean;
  showIcons?: boolean;
  acaoByPontoId?: Record<string, string | null>;
}

export default function Preventiva_TruckQuintaRodaMap({
  tipoConjunto,
  activePontoIds,
  confirmedPontoIds,
  reprovadoPontoIds,
  onPointClick,
  readOnly = false,
  showIcons = true,
  acaoByPontoId,
}: Preventiva_TruckQuintaRodaMapProps) {
  const sections = getSections(tipoConjunto);
  const colW = LABEL_W + 28;
  const containerW = colW + SVG_W + 32;

  const dotColor = (id: string) => {
    if (!activePontoIds.has(id)) return "#94a3b8";
    if (reprovadoPontoIds?.has(id)) return "#ef4444";
    if (confirmedPontoIds.has(id)) return "#22c55e";
    return "#eab308";
  };

  const handleDot = (id: string) => {
    if (!readOnly && activePontoIds.has(id)) onPointClick(id);
  };

  const SRSection = ({ sr }: { sr: SRDef }) => {
    const nPts = sr.points.length;
    const BH = bodyHeight(nPts);

    return (
      <div style={{ position: "relative", width: containerW, height: BH }}>
        <div style={{ position: "absolute", left: colW, top: 0 }}>
          <svg width={SVG_W} height={BH} style={{ overflow: "visible" }}>
            <rect x={SVG_PADX} y={SVG_PADY / 2} width={BW} height={BH - SVG_PADY} fill="none" stroke="#2c5aa0" strokeWidth={2} rx={3} />
            {nPts > 1 && <line x1={CX} y1={rowCY(0)} x2={CX} y2={rowCY(nPts - 1)} stroke="#2c5aa0" strokeWidth={1.5} />}
            {sr.points.map((pt, i) => {
              const cy = rowCY(i);
              const isActive = activePontoIds.has(pt.id);
              return (
                <g key={pt.id}>
                  <rect x={CX - 14} y={cy - 11} width={28} height={22} fill="white" stroke="#2c5aa0" strokeWidth={1.2} rx={2} />
                  <circle cx={CX} cy={cy} r={isActive ? 7 : 5} fill={dotColor(pt.id)}
                    style={{ cursor: (!readOnly && isActive) ? "pointer" : "default" }}
                    onClick={() => handleDot(pt.id)} />
                </g>
              );
            })}
          </svg>
        </div>
        {/* LEFT column labels */}
        <div style={{ position: "absolute", left: 0, top: 0, width: colW, height: BH }}>
          {sr.points.map((pt, i) => {
            const cy = rowCY(i);
            const isActive = activePontoIds.has(pt.id);
            const isConf = confirmedPontoIds.has(pt.id);
            return (
              <div key={pt.id} style={{ position: "absolute", top: cy - 10, right: 0 }} className="flex items-center justify-end gap-1">
                {showIcons && isActive && (isConf ? <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" /> : <ActionIcon acao={acaoByPontoId?.[pt.id]} onClick={() => handleDot(pt.id)} />)}
                <div className={`border flex items-center justify-end px-1 ${isActive ? "border-[#2c5aa0] bg-white cursor-pointer" : "border-slate-200 bg-slate-50"}`}
                  style={{ width: LABEL_W - 4, height: 20 }}
                  onClick={() => handleDot(pt.id)}>
                  <span className={`text-[7px] font-bold uppercase ${isActive ? "text-[#2c5aa0]" : "text-slate-300"}`}>{pt.label}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const activeCount = [...activePontoIds].filter(id => id.startsWith("qr-")).length;
  const confirmedCount = [...confirmedPontoIds].filter(id => id.startsWith("qr-")).length;

  return (
    <ZoomableMap>
      <div className="w-full select-none" data-testid="preventiva-quinta-roda-map">
        <div className="text-center mb-3">
          <p className="text-sm font-semibold text-slate-700">Mapa de 5ª Roda</p>
          {activeCount > 0 && (
            <span className={`inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full ${confirmedCount === activeCount ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
              {confirmedCount}/{activeCount} confirmados
            </span>
          )}
        </div>
        <div style={{ width: containerW, margin: "0 auto" }}>
          {sections.map((sr, idx) => (
            <div key={sr.key}>
              <div style={{ width: containerW }} className="flex items-center justify-center mb-1">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest bg-slate-100 px-2 py-0.5 rounded">{sr.key.toUpperCase()}</span>
              </div>
              <SRSection sr={sr} />
              {idx < sections.length - 1 && (
                <div style={{ position: "relative", width: containerW, height: CONN_H }}>
                  <div style={{ position: "absolute", left: colW, top: 0 }}>
                    <svg width={SVG_W} height={CONN_H}>
                      <line x1={CX} y1={0} x2={CX} y2={CONN_H} stroke="#2c5aa0" strokeWidth={2} />
                    </svg>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </ZoomableMap>
  );
}
