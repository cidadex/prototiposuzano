import { CheckCircle2, RefreshCw, Wrench, Droplets, Gauge, Trash2, Eye, Settings2 } from "lucide-react";
import ZoomableMap from "./ZoomableMap";

const BW = 90;
const SVG_PADX = 4;
const SVG_PADY = 6;
const SVG_W = BW + SVG_PADX * 2;
const LEFT_X = SVG_PADX + 14;
const RIGHT_X = SVG_PADX + BW - 14;
const CX = SVG_PADX + BW / 2;
const CONN_H = 12;
const DOT_R = 9;
const ROW_H = 34;
const ROW_GAP = 4;
const SIDE_W = 44;

function bodyHeight(nRows: number) { return SVG_PADY + nRows * ROW_H + (nRows - 1) * ROW_GAP + SVG_PADY; }
function rowCY(i: number) { return SVG_PADY + i * (ROW_H + ROW_GAP) + ROW_H / 2; }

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

export interface Preventiva_TruckBorrachariaMapProps {
  tipo: "bitrem" | "tritrem";
  activePontoIds: ReadonlySet<string>;
  confirmedPontoIds: ReadonlySet<string>;
  reprovadoPontoIds?: ReadonlySet<string>;
  onPointClick: (id: string) => void;
  readOnly?: boolean;
  showIcons?: boolean;
  acaoByPontoId?: Record<string, string | null>;
  onNonActivePointClick?: (pontoId: string) => void;
  statusByPontoId?: Record<string, "peca" | "autorizacao" | null>;
}

export default function Preventiva_TruckBorrachariaMap({
  tipo,
  activePontoIds,
  confirmedPontoIds,
  reprovadoPontoIds,
  onPointClick,
  readOnly = false,
  showIcons = true,
  acaoByPontoId,
  onNonActivePointClick,
  statusByPontoId,
}: Preventiva_TruckBorrachariaMapProps) {
  const isBitrem = tipo === "bitrem";
  const axlePerSR = isBitrem ? 3 : 2;
  const srs = isBitrem ? ["sr1", "sr2"] : ["sr1", "sr2", "sr3"];
  const srCount = srs.length;
  const totalLeft = axlePerSR * srCount;
  const containerW = SVG_W + SIDE_W * 2;

  type AxleDef = { left: string; right: string; leftNum: number; rightNum: number };

  const srAxles = (srPrefix: string, srIdx: number): AxleDef[] =>
    Array.from({ length: axlePerSR }, (_, i) => ({
      left: `${srPrefix}-e${i + 1}-esq`,
      right: `${srPrefix}-e${i + 1}-dir`,
      leftNum: srIdx * axlePerSR + i + 1,
      rightNum: totalLeft + (srCount - 1 - srIdx) * axlePerSR + (axlePerSR - i),
    }));

  const dotColor = (id: string) => {
    if (!activePontoIds.has(id)) return "#94a3b8";
    if (reprovadoPontoIds?.has(id)) return "#ef4444";
    if (confirmedPontoIds.has(id)) return "#22c55e";
    return "#eab308";
  };

  const handleDot = (id: string) => {
    if (readOnly) return;
    if (activePontoIds.has(id)) onPointClick(id);
    else if (onNonActivePointClick) onNonActivePointClick(id);
  };

  const BodySection = ({ axles, estepeId }: { axles: AxleDef[]; estepeId?: string }) => {
    const nRows = axles.length + (estepeId ? 1 : 0);
    const BH = bodyHeight(nRows);
    const axleOffset = estepeId ? 1 : 0;

    return (
      <div style={{ position: "relative", width: containerW, height: BH }}>
        <div style={{ position: "absolute", left: SIDE_W, top: 0 }}>
          <svg width={SVG_W} height={BH} style={{ overflow: "visible" }}>
            <rect x={SVG_PADX} y={SVG_PADY / 2} width={BW} height={BH - SVG_PADY} fill="none" stroke="#2c5aa0" strokeWidth={2} rx={3} />
            <line x1={LEFT_X} y1={rowCY(0)} x2={LEFT_X} y2={rowCY(nRows - 1)} stroke="#2c5aa0" strokeWidth={1.5} />
            <line x1={RIGHT_X} y1={rowCY(0)} x2={RIGHT_X} y2={rowCY(nRows - 1)} stroke="#2c5aa0" strokeWidth={1.5} />
            {estepeId && (() => {
              const cy = rowCY(0);
              const fill = dotColor(estepeId);
              const isActive = activePontoIds.has(estepeId);
              return (
                <g>
                  <rect x={CX - 12} y={cy - 10} width={24} height={20} fill="white" stroke="#2c5aa0" strokeWidth={1.2} rx={2} />
                  <circle cx={CX} cy={cy} r={isActive ? DOT_R + 2 : DOT_R} fill={fill} stroke="#2c5aa0" strokeWidth={1}
                    style={{ cursor: (!readOnly && isActive) ? "pointer" : "default" }}
                    onClick={() => handleDot(estepeId)} />
                  <text x={CX} y={cy + 3.5} textAnchor="middle" fontSize={7} fontWeight="bold" fill="white" style={{ pointerEvents: "none" }}>E</text>
                </g>
              );
            })()}
            {axles.map(({ left, right, leftNum, rightNum }, i) => {
              const cy = rowCY(i + axleOffset);
              const lFill = dotColor(left);
              const rFill = dotColor(right);
              const isLeftActive = activePontoIds.has(left);
              const isRightActive = activePontoIds.has(right);
              return (
                <g key={i}>
                  <rect x={SVG_PADX} y={cy - 10} width={LEFT_X - SVG_PADX + 8} height={20} fill="white" stroke="#2c5aa0" strokeWidth={1.2} rx={2} />
                  <circle cx={LEFT_X} cy={cy} r={isLeftActive ? DOT_R + 2 : DOT_R} fill={lFill} stroke="#2c5aa0" strokeWidth={1}
                    style={{ cursor: (!readOnly && isLeftActive) ? "pointer" : "default" }}
                    onClick={() => handleDot(left)} />
                  <text x={LEFT_X} y={cy + 3.5} textAnchor="middle" fontSize={leftNum >= 10 ? 6 : 7} fontWeight="bold" fill="white" style={{ pointerEvents: "none" }}>{leftNum}</text>
                  <rect x={RIGHT_X - 8} y={cy - 10} width={SVG_PADX + BW - RIGHT_X + 8} height={20} fill="white" stroke="#2c5aa0" strokeWidth={1.2} rx={2} />
                  <circle cx={RIGHT_X} cy={cy} r={isRightActive ? DOT_R + 2 : DOT_R} fill={rFill} stroke="#2c5aa0" strokeWidth={1}
                    style={{ cursor: (!readOnly && isRightActive) ? "pointer" : "default" }}
                    onClick={() => handleDot(right)} />
                  <text x={RIGHT_X} y={cy + 3.5} textAnchor="middle" fontSize={rightNum >= 10 ? 6 : 7} fontWeight="bold" fill="white" style={{ pointerEvents: "none" }}>{rightNum}</text>
                </g>
              );
            })}
          </svg>
        </div>
        {/* Left icons */}
        <div style={{ position: "absolute", left: 0, top: 0, width: SIDE_W, height: BH }}>
          {showIcons && estepeId && activePontoIds.has(estepeId) && (
            <div style={{ position: "absolute", top: rowCY(0) - 10, left: 2 }} className="flex flex-col items-center gap-0.5">
              {confirmedPontoIds.has(estepeId)
                ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                : <ActionIcon acao={acaoByPontoId?.[estepeId]} onClick={() => handleDot(estepeId)} />}
            </div>
          )}
          {axles.map(({ left }, i) => (
            <div key={i} style={{ position: "absolute", top: rowCY(i + axleOffset) - 10, left: 2 }} className="flex flex-col items-center gap-0.5">
              {showIcons && activePontoIds.has(left) && (
                confirmedPontoIds.has(left)
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  : <ActionIcon acao={acaoByPontoId?.[left]} onClick={() => handleDot(left)} />
              )}
            </div>
          ))}
        </div>
        {/* Right icons */}
        <div style={{ position: "absolute", left: SIDE_W + SVG_W, top: 0, width: SIDE_W, height: BH }}>
          {axles.map(({ right }, i) => (
            <div key={i} style={{ position: "absolute", top: rowCY(i + axleOffset) - 10, left: 2 }} className="flex flex-col items-center gap-0.5">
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

  const activeCount = [...activePontoIds].filter(id =>
    (id.startsWith("sr") && id.includes("-e")) || id.endsWith("-estepe")
  ).length;
  const confirmedCount = [...confirmedPontoIds].filter(id =>
    (id.startsWith("sr") && id.includes("-e")) || id.endsWith("-estepe")
  ).length;

  return (
    <ZoomableMap>
      <div className="w-full select-none" data-testid="preventiva-borracharia-map">
        <div className="text-center mb-3">
          <p className="text-sm font-semibold text-slate-700">Mapa de Rodas (Borracharia)</p>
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
              <BodySection axles={srAxles(sr, idx)} estepeId={sr === "sr1" ? "sr1-estepe" : undefined} />
              {idx < srs.length - 1 && (
                <div style={{ position: "relative", width: containerW, height: CONN_H }}>
                  <div style={{ position: "absolute", left: SIDE_W, top: 0 }}>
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
