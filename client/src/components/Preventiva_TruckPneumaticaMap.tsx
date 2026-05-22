import { CheckCircle2, RefreshCw, Wrench, Droplets, Gauge, Trash2, Eye, Settings2 } from "lucide-react";
import ZoomableMap from "./ZoomableMap";

const BW = 90;
const SVG_PADX = 4;
const SVG_PADY = 4;
const SVG_W = BW + SVG_PADX * 2;
const CX = SVG_PADX + BW / 2;
const LEFT_X = SVG_PADX + 16;
const RIGHT_X = SVG_PADX + BW - 16;
const DRENO_ROW_H = 32;
const DRENO_Y = SVG_PADY + DRENO_ROW_H / 2;
const ROW_H = 28;
const RODADO_START = SVG_PADY + DRENO_ROW_H + 6;
const CONN_H = 12;
const LABEL_W = 88;

function bodyHeight(nRows: number) {
  return SVG_PADY + DRENO_ROW_H + 6 + nRows * ROW_H + SVG_PADY;
}
function rodadoY(i: number) {
  return RODADO_START + i * ROW_H + ROW_H / 2;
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

export interface Preventiva_TruckPneumaticaMapProps {
  tipoConjunto: "bitrem" | "tritrem";
  activePontoIds: ReadonlySet<string>;
  confirmedPontoIds: ReadonlySet<string>;
  reprovadoPontoIds?: ReadonlySet<string>;
  onPointClick: (id: string) => void;
  readOnly?: boolean;
  showIcons?: boolean;
  acaoByPontoId?: Record<string, string | null>;
}

export default function Preventiva_TruckPneumaticaMap({
  tipoConjunto,
  activePontoIds,
  confirmedPontoIds,
  reprovadoPontoIds,
  onPointClick,
  readOnly = false,
  showIcons = true,
  acaoByPontoId,
}: Preventiva_TruckPneumaticaMapProps) {
  const isBitrem = tipoConjunto === "bitrem";
  const rowsPerSR = isBitrem ? 3 : 2;
  const srCount = isBitrem ? 2 : 3;
  const totalRodados = 12;
  const colW = LABEL_W + 28;
  const containerW = colW + SVG_W + colW;
  const BH = bodyHeight(rowsPerSR);

  function srRodadoNums(srIdx: number) {
    const leftStart = srIdx * rowsPerSR + 1;
    const rightStart = totalRodados - srIdx * rowsPerSR;
    const leftNums: number[] = [];
    const rightNums: number[] = [];
    for (let r = 0; r < rowsPerSR; r++) {
      leftNums.push(leftStart + r);
      rightNums.push(rightStart - r);
    }
    return { leftNums, rightNums };
  }

  const dotColor = (id: string) => {
    if (!activePontoIds.has(id)) return "#94a3b8";
    if (reprovadoPontoIds?.has(id)) return "#ef4444";
    if (confirmedPontoIds.has(id)) return "#22c55e";
    return "#eab308";
  };

  const handleDot = (id: string) => {
    if (!readOnly && activePontoIds.has(id)) onPointClick(id);
  };

  const LabelBox = ({ id, label, side }: { id: string; label: string; side: "left" | "right" }) => {
    const isActive = activePontoIds.has(id);
    const isConf = confirmedPontoIds.has(id);
    return (
      <div className="flex items-center gap-1">
        {showIcons && side === "left" && isActive && (isConf ? <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500 flex-shrink-0" /> : <ActionIcon acao={acaoByPontoId?.[id]} onClick={() => handleDot(id)} />)}
        <div className={`border flex items-center px-1 ${isActive ? "border-[#2c5aa0] bg-white cursor-pointer" : "border-slate-200 bg-slate-50"}`}
          style={{ width: LABEL_W - 4, height: 20, justifyContent: side === "left" ? "flex-end" : "flex-start" }}
          onClick={() => handleDot(id)}>
          <span className={`text-[7px] font-bold uppercase ${isActive ? "text-[#2c5aa0]" : "text-slate-300"}`}>{label}</span>
        </div>
        {showIcons && side === "right" && isActive && (isConf ? <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500 flex-shrink-0" /> : <ActionIcon acao={acaoByPontoId?.[id]} onClick={() => handleDot(id)} />)}
      </div>
    );
  };

  const SRSection = ({ srIdx }: { srIdx: number }) => {
    const d1Id = `pneu-sr${srIdx + 1}-dreno1`;
    const d2Id = `pneu-sr${srIdx + 1}-dreno2`;
    const { leftNums, rightNums } = srRodadoNums(srIdx);
    const d1x = CX - 18;
    const d2x = CX + 18;

    return (
      <div style={{ position: "relative", width: containerW, height: BH }}>
        <div style={{ position: "absolute", left: colW, top: 0 }}>
          <svg width={SVG_W} height={BH} style={{ overflow: "visible" }}>
            <rect x={SVG_PADX} y={SVG_PADY} width={BW} height={BH - SVG_PADY * 2} fill="none" stroke="#2c5aa0" strokeWidth={2} rx={3} />
            <line x1={SVG_PADX} y1={SVG_PADY + DRENO_ROW_H} x2={SVG_PADX + BW} y2={SVG_PADY + DRENO_ROW_H} stroke="#2c5aa0" strokeWidth={1} strokeDasharray="3,2" />
            <text x={CX} y={SVG_PADY + DRENO_ROW_H - 3} textAnchor="middle" fontSize={6} fill="#2c5aa0" fontWeight="bold">DRENOS</text>
            <rect x={d1x - 12} y={SVG_PADY + 4} width={24} height={16} fill="white" stroke="#2c5aa0" strokeWidth={1.5} rx={2} />
            <circle cx={d1x} cy={DRENO_Y} r={activePontoIds.has(d1Id) ? 5 : 4} fill={dotColor(d1Id)}
              style={{ cursor: (!readOnly && activePontoIds.has(d1Id)) ? "pointer" : "default" }}
              onClick={() => handleDot(d1Id)} />
            <rect x={d2x - 12} y={SVG_PADY + 4} width={24} height={16} fill="white" stroke="#2c5aa0" strokeWidth={1.5} rx={2} />
            <circle cx={d2x} cy={DRENO_Y} r={activePontoIds.has(d2Id) ? 5 : 4} fill={dotColor(d2Id)}
              style={{ cursor: (!readOnly && activePontoIds.has(d2Id)) ? "pointer" : "default" }}
              onClick={() => handleDot(d2Id)} />
            {rowsPerSR > 1 && (
              <>
                <line x1={LEFT_X} y1={rodadoY(0)} x2={LEFT_X} y2={rodadoY(rowsPerSR - 1)} stroke="#2c5aa0" strokeWidth={1.5} />
                <line x1={RIGHT_X} y1={rodadoY(0)} x2={RIGHT_X} y2={rodadoY(rowsPerSR - 1)} stroke="#2c5aa0" strokeWidth={1.5} />
              </>
            )}
            {leftNums.map((n, i) => {
              const rId = `pneu-rodado-${n}`;
              const cy = rodadoY(i);
              return (
                <g key={rId}>
                  <rect x={SVG_PADX} y={cy - 10} width={LEFT_X - SVG_PADX + 8} height={20} fill="white" stroke="#2c5aa0" strokeWidth={1.2} rx={2} />
                  <circle cx={LEFT_X} cy={cy} r={activePontoIds.has(rId) ? 5 : 4} fill={dotColor(rId)}
                    style={{ cursor: (!readOnly && activePontoIds.has(rId)) ? "pointer" : "default" }}
                    onClick={() => handleDot(rId)} />
                </g>
              );
            })}
            {rightNums.map((n, i) => {
              const rId = `pneu-rodado-${n}`;
              const cy = rodadoY(i);
              return (
                <g key={rId}>
                  <rect x={RIGHT_X - 8} y={cy - 10} width={SVG_PADX + BW - RIGHT_X + 8} height={20} fill="white" stroke="#2c5aa0" strokeWidth={1.2} rx={2} />
                  <circle cx={RIGHT_X} cy={cy} r={activePontoIds.has(rId) ? 5 : 4} fill={dotColor(rId)}
                    style={{ cursor: (!readOnly && activePontoIds.has(rId)) ? "pointer" : "default" }}
                    onClick={() => handleDot(rId)} />
                </g>
              );
            })}
          </svg>
        </div>
        {/* LEFT column */}
        <div style={{ position: "absolute", left: 0, top: 0, width: colW, height: BH }}>
          <div style={{ position: "absolute", top: DRENO_Y - 10, right: 0 }} className="flex items-center justify-end">
            <LabelBox id={d1Id} label="DRENO 1" side="left" />
          </div>
          {leftNums.map((n, i) => {
            const rId = `pneu-rodado-${n}`;
            return (
              <div key={rId} style={{ position: "absolute", top: rodadoY(i) - 10, right: 0 }} className="flex items-center justify-end">
                <LabelBox id={rId} label={`RODADO ${n}`} side="left" />
              </div>
            );
          })}
        </div>
        {/* RIGHT column */}
        <div style={{ position: "absolute", left: colW + SVG_W, top: 0, width: colW, height: BH }}>
          <div style={{ position: "absolute", top: DRENO_Y - 10, left: 0 }} className="flex items-center">
            <LabelBox id={d2Id} label="DRENO 2" side="right" />
          </div>
          {rightNums.map((n, i) => {
            const rId = `pneu-rodado-${n}`;
            return (
              <div key={rId} style={{ position: "absolute", top: rodadoY(i) - 10, left: 0 }} className="flex items-center">
                <LabelBox id={rId} label={`RODADO ${n}`} side="right" />
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const srs = Array.from({ length: srCount }, (_, i) => i);
  const activeCount = [...activePontoIds].filter(id => id.startsWith("pneu-")).length;
  const confirmedCount = [...confirmedPontoIds].filter(id => id.startsWith("pneu-")).length;

  return (
    <ZoomableMap>
      <div className="w-full select-none" data-testid="preventiva-pneumatica-map">
        <div className="text-center mb-3">
          <p className="text-sm font-semibold text-slate-700">Mapa Pneumático</p>
          {activeCount > 0 && (
            <span className={`inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full ${confirmedCount === activeCount ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
              {confirmedCount}/{activeCount} confirmados
            </span>
          )}
        </div>
        <div style={{ width: containerW, margin: "0 auto" }}>
          {srs.map((srIdx) => (
            <div key={srIdx}>
              <div style={{ width: containerW }} className="flex items-center justify-center mb-1">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest bg-slate-100 px-2 py-0.5 rounded">SR{srIdx + 1}</span>
              </div>
              <SRSection srIdx={srIdx} />
              {srIdx < srCount - 1 && (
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
