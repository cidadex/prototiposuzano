import { CheckCircle2, RefreshCw, Wrench, Droplets, Gauge, Trash2, Eye, Settings2 } from "lucide-react";
import ZoomableMap from "./ZoomableMap";

const BW = 90;
const SVG_PADX = 4;
const SVG_PADY = 6;
const SVG_W = BW + SVG_PADX * 2;
const LEFT_X = SVG_PADX + 16;
const RIGHT_X = SVG_PADX + BW - 16;
const CONN_H = 12;
const DOT_R = 7;
const ROW_H = 32;
const ROW_GAP = 4;
const SIDE_W = 44;

function bodyHeight(nRows: number) { return SVG_PADY + nRows * ROW_H + (nRows - 1) * ROW_GAP + SVG_PADY; }
function rowCY(i: number) { return SVG_PADY + i * (ROW_H + ROW_GAP) + ROW_H / 2; }
function makeCatracaIds(sr: string, srIdx: number) {
  return [1, 2, 3, 4].map(n => ({
    left: `catr-${sr}-l${n}`,
    right: `catr-${sr}-r${n}`,
    globalNum: srIdx * 4 + n,
  }));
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

export interface Preventiva_TruckCatracasMapProps {
  tipoConjunto: "bitrem" | "tritrem";
  activePontoIds: ReadonlySet<string>;
  confirmedPontoIds: ReadonlySet<string>;
  reprovadoPontoIds?: ReadonlySet<string>;
  onPointClick: (id: string) => void;
  readOnly?: boolean;
  showIcons?: boolean;
  acaoByPontoId?: Record<string, string | null>;
}

export default function Preventiva_TruckCatracasMap({
  tipoConjunto,
  activePontoIds,
  confirmedPontoIds,
  reprovadoPontoIds,
  onPointClick,
  readOnly = false,
  showIcons = true,
  acaoByPontoId,
}: Preventiva_TruckCatracasMapProps) {
  const srs = tipoConjunto === "bitrem" ? ["sr1", "sr2"] : ["sr1", "sr2", "sr3"];
  const containerW = SVG_W + SIDE_W * 2;

  const dotColor = (id: string) => {
    if (!activePontoIds.has(id)) return "#94a3b8";
    if (reprovadoPontoIds?.has(id)) return "#ef4444";
    if (confirmedPontoIds.has(id)) return "#22c55e";
    return "#eab308";
  };

  const handleDot = (id: string) => {
    if (!readOnly && activePontoIds.has(id)) onPointClick(id);
  };

  const SRSection = ({ sr, srIdx }: { sr: string; srIdx: number }) => {
    const rows = makeCatracaIds(sr, srIdx);
    const nRows = rows.length;
    const BH = bodyHeight(nRows);
    const headerH = 16;

    return (
      <div style={{ position: "relative", width: containerW, height: BH + headerH }}>
        <div style={{ position: "absolute", left: SIDE_W, top: 0, width: SVG_W }} className="flex justify-between px-1">
          <span className="text-[7px] font-black text-slate-500 uppercase tracking-widest" style={{ marginLeft: LEFT_X - SVG_PADX - 10 }}>ESQ</span>
          <span className="text-[7px] font-black text-slate-500 uppercase tracking-widest" style={{ marginRight: SVG_PADX + BW - RIGHT_X - 10 }}>DIR</span>
        </div>
        <div style={{ position: "absolute", left: SIDE_W, top: headerH }}>
          <svg width={SVG_W} height={BH} style={{ overflow: "visible" }}>
            <rect x={SVG_PADX} y={SVG_PADY / 2} width={BW} height={BH - SVG_PADY} fill="none" stroke="#2c5aa0" strokeWidth={2} rx={3} />
            <line x1={LEFT_X} y1={rowCY(0)} x2={LEFT_X} y2={rowCY(nRows - 1)} stroke="#2c5aa0" strokeWidth={1.5} />
            <line x1={RIGHT_X} y1={rowCY(0)} x2={RIGHT_X} y2={rowCY(nRows - 1)} stroke="#2c5aa0" strokeWidth={1.5} />
            {rows.map(({ left, right, globalNum }, i) => {
              const cy = rowCY(i);
              const lColor = dotColor(left);
              const rColor = dotColor(right);
              const numStr = String(globalNum);
              const fontSize = numStr.length >= 2 ? 5 : 6;
              const isLeftActive = activePontoIds.has(left);
              const isRightActive = activePontoIds.has(right);
              return (
                <g key={i}>
                  <rect x={SVG_PADX} y={cy - 10} width={LEFT_X - SVG_PADX + 10} height={20} fill="white" stroke="#2c5aa0" strokeWidth={1.2} rx={2} />
                  <circle cx={LEFT_X} cy={cy} r={isLeftActive ? DOT_R + 2 : DOT_R} fill={lColor}
                    style={{ cursor: (!readOnly && isLeftActive) ? "pointer" : "default" }}
                    onClick={() => handleDot(left)} />
                  <text x={LEFT_X} y={cy + 2.5} textAnchor="middle" fontSize={fontSize} fontWeight="bold" fill="white" style={{ pointerEvents: "none" }}>E{numStr}</text>
                  <rect x={RIGHT_X - 10} y={cy - 10} width={SVG_PADX + BW - RIGHT_X + 10} height={20} fill="white" stroke="#2c5aa0" strokeWidth={1.2} rx={2} />
                  <circle cx={RIGHT_X} cy={cy} r={isRightActive ? DOT_R + 2 : DOT_R} fill={rColor}
                    style={{ cursor: (!readOnly && isRightActive) ? "pointer" : "default" }}
                    onClick={() => handleDot(right)} />
                  <text x={RIGHT_X} y={cy + 2.5} textAnchor="middle" fontSize={fontSize} fontWeight="bold" fill="white" style={{ pointerEvents: "none" }}>D{numStr}</text>
                </g>
              );
            })}
          </svg>
        </div>
        {/* Left icons */}
        <div style={{ position: "absolute", left: 0, top: headerH, width: SIDE_W, height: BH }}>
          {rows.map(({ left }, i) => (
            <div key={i} style={{ position: "absolute", top: rowCY(i) - 10, left: 2 }} className="flex flex-col items-center gap-0.5">
              {showIcons && activePontoIds.has(left) && (
                confirmedPontoIds.has(left)
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  : <ActionIcon acao={acaoByPontoId?.[left]} onClick={() => handleDot(left)} />
              )}
            </div>
          ))}
        </div>
        {/* Right icons */}
        <div style={{ position: "absolute", left: SIDE_W + SVG_W, top: headerH, width: SIDE_W, height: BH }}>
          {rows.map(({ right }, i) => (
            <div key={i} style={{ position: "absolute", top: rowCY(i) - 10, left: 2 }} className="flex flex-col items-center gap-0.5">
              {showIcons && activePontoIds.has(right) && (
                confirmedPontoIds.has(right)
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  : <ActionIcon acao={acaoByPontoId?.[right]} onClick={() => handleDot(right)} />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const activeCount = [...activePontoIds].filter(id => id.startsWith("catr-")).length;
  const confirmedCount = [...confirmedPontoIds].filter(id => id.startsWith("catr-")).length;

  return (
    <ZoomableMap>
      <div className="w-full select-none" data-testid="preventiva-catracas-map">
        <div className="text-center mb-3">
          <p className="text-sm font-semibold text-slate-700">Mapa de Catracas</p>
          {activeCount > 0 && (
            <span className={`inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full ${confirmedCount === activeCount ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
              {confirmedCount}/{activeCount} confirmados
            </span>
          )}
        </div>
        <div style={{ width: containerW, margin: "0 auto" }}>
          {srs.map((sr, idx) => (
            <div key={sr}>
              <div style={{ width: containerW }} className="flex items-center justify-center mb-1">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest bg-slate-100 px-2 py-0.5 rounded">{sr.toUpperCase()}</span>
              </div>
              <SRSection sr={sr} srIdx={idx} />
              {idx < srs.length - 1 && (
                <div style={{ position: "relative", width: containerW, height: CONN_H }}>
                  <div style={{ position: "absolute", left: SIDE_W, top: 0 }}>
                    <svg width={SVG_W} height={CONN_H}>
                      <line x1={SVG_PADX + BW / 2} y1={0} x2={SVG_PADX + BW / 2} y2={CONN_H} stroke="#2c5aa0" strokeWidth={2} />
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
