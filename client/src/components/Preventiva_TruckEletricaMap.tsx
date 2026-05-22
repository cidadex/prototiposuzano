import { CheckCircle2, RefreshCw, Wrench, Droplets, Gauge, Trash2, Eye, Settings2 } from "lucide-react";
import ZoomableMap from "./ZoomableMap";

const BW = 80;
const BH = 180;
const TOP_CONN_H = 30;
const SVG_PAD_X = 5;
const SVG_PAD_Y = 4;
const SVG_W = BW + SVG_PAD_X * 2;

const ROW = {
  vigsup: 22, vigam: 70, luzplaca: 100, lanterna: 153, vigverm: 112, bottom: 170,
};

const RECTS_SR1 = [
  { x: 0,  y: 8,   w: 13, h: 28, stroke: "#C41E3A" },
  { x: 67, y: 8,   w: 13, h: 28, stroke: "#C41E3A" },
  { x: 0,  y: 48,  w: 13, h: 44, stroke: "#C41E3A" },
  { x: 67, y: 48,  w: 13, h: 44, stroke: "#C41E3A" },
  { x: 0,  y: 140, w: 13, h: 28, stroke: "#C41E3A" },
  { x: 67, y: 140, w: 13, h: 28, stroke: "#C41E3A" },
];
const RECTS_SR2 = [
  { x: 0,  y: 48,  w: 13, h: 44, stroke: "#C41E3A" },
  { x: 67, y: 48,  w: 13, h: 44, stroke: "#C41E3A" },
  { x: 0,  y: 140, w: 13, h: 28, stroke: "#C41E3A" },
  { x: 67, y: 140, w: 13, h: 28, stroke: "#C41E3A" },
];
const RECTS_SR3 = [
  { x: 0,  y: 46,  w: 13, h: 42, stroke: "#C41E3A" },
  { x: 67, y: 46,  w: 13, h: 42, stroke: "#C41E3A" },
  { x: 0,  y: 98,  w: 13, h: 32, stroke: "#C41E3A" },
  { x: 67, y: 98,  w: 13, h: 32, stroke: "#C41E3A" },
  { x: 0,  y: 140, w: 13, h: 28, stroke: "#C41E3A" },
  { x: 67, y: 140, w: 13, h: 28, stroke: "#C41E3A" },
  { x: 47, y: 160, w: 26, h: 20, stroke: "#C41E3A" },
];

type PointDef = { suffix: string; dx: number; dy: number; left: string | null; right: string | null; aboveBody?: boolean };
type SectionKey = "sr1" | "sr2" | "sr3";

const POINTS_SR1: PointDef[] = [
  { suffix: "vigsup-le",   dx: 6,  dy: ROW.vigsup,   left: "VIGA SUP. L/E",    right: null },
  { suffix: "vigsup-ld",   dx: 74, dy: ROW.vigsup,   left: null,               right: "VIGA SUP. L/D" },
  { suffix: "vigam-le",    dx: 6,  dy: ROW.vigam,    left: "VIGA AMARELO L/E", right: null },
  { suffix: "vigam-ld",    dx: 74, dy: ROW.vigam,    left: null,               right: "VIGA AMARELO L/D" },
  { suffix: "chicote",     dx: 6,  dy: ROW.luzplaca, left: "CHICOTE",          right: null },
  { suffix: "luzplaca",    dx: 74, dy: ROW.luzplaca, left: null,               right: "LUZ DE PLACA" },
  { suffix: "lanterna-le", dx: 6,  dy: ROW.lanterna, left: "LANTERNA L/E",     right: null },
  { suffix: "lanterna-ld", dx: 74, dy: ROW.lanterna, left: null,               right: "LANTERNA L/D" },
];
const POINTS_SR2: PointDef[] = [
  { suffix: "chicote",     dx: 6,  dy: 16,           left: "CHICOTE",          right: null, aboveBody: true },
  { suffix: "vigam-le",    dx: 6,  dy: ROW.vigam,    left: "VIGA AMARELO L/E", right: null },
  { suffix: "vigam-ld",    dx: 74, dy: ROW.vigam,    left: null,               right: "VIGA AMARELO L/D" },
  { suffix: "luzplaca",    dx: 74, dy: ROW.luzplaca, left: null,               right: "LUZ DE PLACA" },
  { suffix: "lanterna-le", dx: 6,  dy: ROW.lanterna, left: "LANTERNA L/E",     right: null },
  { suffix: "lanterna-ld", dx: 74, dy: ROW.lanterna, left: null,               right: "LANTERNA L/D" },
];
const POINTS_SR3: PointDef[] = [
  { suffix: "chicote",        dx: 6,  dy: 16,           left: "CHICOTE",           right: null, aboveBody: true },
  { suffix: "vigam-le",       dx: 6,  dy: ROW.vigam,    left: "VIGA AMARELO L/E",  right: null },
  { suffix: "vigam-ld",       dx: 74, dy: ROW.vigam,    left: null,                right: "VIGA AMARELO L/D" },
  { suffix: "vigvermelho-le", dx: 6,  dy: ROW.vigverm,  left: "VIGA VERMELHO L/E", right: null },
  { suffix: "vigvermelho-ld", dx: 74, dy: ROW.vigverm,  left: null,                right: "VIGA VERMELHO L/D" },
  { suffix: "lanterna-le",    dx: 6,  dy: ROW.lanterna, left: "LANTERNA L/E",      right: null },
  { suffix: "lanterna-ld",    dx: 74, dy: ROW.lanterna, left: null,                right: "LANTERNA L/D" },
  { suffix: "luzplaca",       dx: 20, dy: ROW.bottom,   left: "LUZ DE PLACA",      right: null },
  { suffix: "sirene",         dx: 60, dy: ROW.bottom,   left: null,                right: "SIRENE DO RÉ" },
];

function getSectionLayout(_sr: SectionKey) {
  return { svgH: BH + SVG_PAD_Y * 2 + TOP_CONN_H, bY: SVG_PAD_Y + TOP_CONN_H };
}
function getSectionRects(sr: SectionKey) {
  return sr === "sr1" ? RECTS_SR1 : sr === "sr2" ? RECTS_SR2 : RECTS_SR3;
}
function getSectionPoints(sr: SectionKey) {
  return sr === "sr1" ? POINTS_SR1 : sr === "sr2" ? POINTS_SR2 : POINTS_SR3;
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

export interface Preventiva_TruckEletricaMapProps {
  tipoConjunto: "bitrem" | "tritrem";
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

export default function Preventiva_TruckEletricaMap({
  tipoConjunto,
  activePontoIds,
  confirmedPontoIds,
  reprovadoPontoIds,
  onPointClick,
  readOnly = false,
  showIcons = true,
  acaoByPontoId,
  onNonActivePointClick,
  statusByPontoId,
}: Preventiva_TruckEletricaMapProps) {
  const sectionKeys: SectionKey[] = tipoConjunto === "tritrem" ? ["sr1", "sr2", "sr3"] : ["sr1", "sr2"];
  const LABEL_W = 86;
  const colW = LABEL_W + 28;
  const containerW = colW + SVG_W + colW;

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

  const ConnRow = ({ id, label, side }: { id: string; label: string; side: "left" | "right" }) => {
    const isActive = activePontoIds.has(id);
    const isConfirmed = confirmedPontoIds.has(id);
    const fill = dotColor(id);
    return (
      <div style={{ width: containerW, margin: "0 auto" }}
        className={`flex items-center ${side === "right" ? "justify-end" : "justify-start"} py-1 gap-1`}>
        <div
          className={`border flex items-center gap-2 px-2 py-0.5 ${isActive ? "cursor-pointer border-yellow-500 bg-yellow-50" : "border-slate-200 bg-slate-50"}`}
          style={{ minWidth: 120 }}
          onClick={() => { if (!readOnly) { if (isActive) onPointClick(id); else if (onNonActivePointClick) onNonActivePointClick(id); } }}
        >
          {side === "left" && <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: fill }} />}
          <span className={`text-[7.5px] font-bold uppercase whitespace-nowrap ${isActive ? "text-yellow-700" : "text-slate-400"}`}>{label}</span>
          {side === "right" && <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: fill }} />}
        </div>
        {showIcons && isActive && (isConfirmed ? <CheckCircle2 className="w-3 h-3 text-emerald-500" /> : <ActionIcon acao={acaoByPontoId?.[id]} onClick={() => handleDot(id)} />)}
      </div>
    );
  };

  const renderSection = (sr: SectionKey) => {
    const { svgH, bY } = getSectionLayout(sr);
    const bX = SVG_PAD_X;
    const rects = getSectionRects(sr);
    const points = getSectionPoints(sr);

    return (
      <div key={sr} className="mb-2">
        <div className="flex items-center justify-center mb-1">
          <span className="text-[10px] font-bold text-slate-600 uppercase">{sr.toUpperCase()}</span>
        </div>
        <div style={{ position: "relative", width: containerW, margin: "0 auto", height: svgH }}>
          <div style={{ position: "absolute", left: colW, top: 0 }}>
            <svg width={SVG_W} height={svgH} style={{ overflow: "visible" }}>
              <rect x={bX + 28} y={SVG_PAD_Y} width={BW - 56} height={TOP_CONN_H - 6} fill="none" stroke="#C41E3A" strokeWidth={1.5} />
              <line x1={bX + 40} y1={SVG_PAD_Y + TOP_CONN_H - 6} x2={bX + 40} y2={bY} stroke="#C41E3A" strokeWidth={2} />
              <line x1={bX + 40} y1={bY} x2={bX + 40} y2={bY + BH} stroke="#C41E3A" strokeWidth={2} />
              <rect x={bX} y={bY} width={BW} height={BH} fill="#f8fafc" stroke="#2E5090" strokeWidth={2} />
              {rects.map((r, i) => (
                <rect key={i} x={bX + r.x} y={bY + r.y} width={r.w} height={r.h} fill="none" stroke={r.stroke} strokeWidth={1.5} />
              ))}
              {points.map((pt) => {
                const id = `ele-${sr}-${pt.suffix}`;
                const fill = dotColor(id);
                const cx = bX + pt.dx;
                const cy = pt.aboveBody ? pt.dy : bY + pt.dy;
                const isActive = activePontoIds.has(id);
                return (
                  <g key={`${sr}-${pt.suffix}`}>
                    {pt.left !== null && !pt.aboveBody && <line x1={cx} y1={cy} x2={bX} y2={cy} stroke="#2E5090" strokeWidth={1.2} />}
                    {pt.right !== null && !pt.aboveBody && <line x1={cx} y1={cy} x2={bX + BW} y2={cy} stroke="#2E5090" strokeWidth={1.2} />}
                    {pt.aboveBody && <line x1={cx} y1={cy} x2={bX + 28} y2={cy} stroke="#2E5090" strokeWidth={1.2} />}
                    <circle cx={cx} cy={cy} r={isActive ? 5.5 : 4.5} fill={fill}
                      onClick={() => handleDot(id)}
                      style={{ cursor: (!readOnly && isActive) ? "pointer" : "default" }}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
          {/* LEFT labels */}
          <div style={{ position: "absolute", left: 0, top: 0, width: colW, height: svgH }}>
            {points.filter(pt => pt.left !== null).map((pt) => {
              const id = `ele-${sr}-${pt.suffix}`;
              const cy = pt.aboveBody ? pt.dy : bY + pt.dy;
              const isActive = activePontoIds.has(id);
              const isConf = confirmedPontoIds.has(id);
              return (
                <div key={`L-${pt.suffix}`} style={{ position: "absolute", top: cy - 10, right: 0 }}
                  className="flex items-center justify-end gap-1">
                  {showIcons && isActive && (isConf ? <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" /> : <ActionIcon acao={acaoByPontoId?.[id]} onClick={() => handleDot(id)} />)}
                  <div
                    className={`border flex items-center justify-end px-1 ${isActive ? "border-[#2E5090] bg-white cursor-pointer" : "border-slate-200 bg-slate-50"}`}
                    style={{ width: LABEL_W - 4, height: 20 }}
                    onClick={() => handleDot(id)}
                  >
                    <span className={`text-[7px] font-bold uppercase leading-tight text-right ${isActive ? "text-[#2E5090]" : "text-slate-300"}`} style={{ lineHeight: "1.1" }}>
                      {pt.left}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          {/* RIGHT labels */}
          <div style={{ position: "absolute", left: colW + SVG_W, top: 0, width: colW, height: svgH }}>
            {points.filter(pt => pt.right !== null).map((pt) => {
              const id = `ele-${sr}-${pt.suffix}`;
              const cy = pt.aboveBody ? pt.dy : bY + pt.dy;
              const isActive = activePontoIds.has(id);
              const isConf = confirmedPontoIds.has(id);
              return (
                <div key={`R-${pt.suffix}`} style={{ position: "absolute", top: cy - 10, left: 0 }}
                  className="flex items-center gap-1">
                  <div
                    className={`border flex items-center justify-start px-1 ${isActive ? "border-[#2E5090] bg-white cursor-pointer" : "border-slate-200 bg-slate-50"}`}
                    style={{ width: LABEL_W - 4, height: 20 }}
                    onClick={() => handleDot(id)}
                  >
                    <span className={`text-[7px] font-bold uppercase leading-tight ${isActive ? "text-[#2E5090]" : "text-slate-300"}`} style={{ lineHeight: "1.1" }}>
                      {pt.right}
                    </span>
                  </div>
                  {showIcons && isActive && (isConf ? <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" /> : <ActionIcon acao={acaoByPontoId?.[id]} onClick={() => handleDot(id)} />)}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const activeCount = [...activePontoIds].filter(id => id.startsWith("ele-")).length;
  const confirmedCount = [...confirmedPontoIds].filter(id => id.startsWith("ele-")).length;

  return (
    <ZoomableMap>
      <div className="w-full select-none" data-testid="preventiva-eletrica-map">
        <div className="text-center mb-2">
          <p className="text-sm font-semibold text-slate-700">Mapa Elétrica</p>
          {activeCount > 0 && (
            <span className={`inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full ${confirmedCount === activeCount ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
              {confirmedCount}/{activeCount} confirmados
            </span>
          )}
        </div>
        <ConnRow id="ele-conexao-cav-sr1" label="CONEXÃO CAVALO PARA SR1" side="left" />
        <div className="flex flex-col items-center">
          {sectionKeys.map((sr) => (
            <div key={sr} className="w-full">
              {renderSection(sr)}
              {sr === "sr1" && <ConnRow id="ele-conexao-sr1-sr2" label="CONEXÃO SR1 PARA SR2" side="right" />}
              {sr === "sr2" && tipoConjunto === "tritrem" && <ConnRow id="ele-conexao-sr2-sr3" label="CONEXÃO SR2 PARA SR3" side="right" />}
            </div>
          ))}
        </div>
      </div>
    </ZoomableMap>
  );
}
