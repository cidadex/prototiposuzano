import { CheckCircle2, RefreshCw, Wrench, Droplets, Gauge, Trash2, Eye, Settings2 } from "lucide-react";
import ZoomableMap from "./ZoomableMap";

const BW = 80;
const BH = 220;
const ROW_Y = { mesa: 24, protetor: 68, fueiro: 108, assoalho: 140, chassi: 170, bottom: 206 };
const BODY_RECTS = [
  { x: 4,  y: 10,  w: 72, h: 28, stroke: "#C41E3A" },
  { x: 0,  y: 40,  w: 15, h: 55, stroke: "#C41E3A" },
  { x: 65, y: 40,  w: 15, h: 55, stroke: "#C41E3A" },
  { x: 15, y: 97,  w: 50, h: 22, stroke: "#2E5090" },
  { x: 5,  y: 121, w: 70, h: 28, stroke: "#C41E3A" },
  { x: 13, y: 151, w: 54, h: 24, stroke: "#2E5090" },
];

type PointDef = { suffix: string; dx: number; dy: number; left: string | null; right: string | null };

const SECTION_POINTS: Record<"sr1" | "sr2" | "sr3", PointDef[]> = {
  sr1: [
    { suffix: "mesa5roda",   dx: 16, dy: ROW_Y.mesa,     left: "MESA 5ª RODA",               right: null },
    { suffix: "protetor-le", dx: 7,  dy: ROW_Y.protetor,  left: "PROTETOR L/E",               right: null },
    { suffix: "protetor-ld", dx: 73, dy: ROW_Y.protetor,  left: null,                         right: "PROTETOR L/D" },
    { suffix: "base-fueiro", dx: 16, dy: ROW_Y.fueiro,    left: "BASE E FUEIRO",              right: null },
    { suffix: "assoalho",    dx: 64, dy: ROW_Y.fueiro,    left: null,                         right: "ASSOALHO" },
    { suffix: "paralama-le", dx: 16, dy: ROW_Y.assoalho,  left: "PARA-LAMA / PARA-BARRO L/E", right: null },
    { suffix: "chassi",      dx: 64, dy: ROW_Y.assoalho,  left: null,                         right: "CHASSI" },
    { suffix: "paralama-ld", dx: 64, dy: ROW_Y.chassi,    left: null,                         right: "PARA-LAMA / PARA-BARRO L/D" },
    { suffix: "parachoque",  dx: 20, dy: ROW_Y.bottom,    left: "PARA-CHOQUE",                right: null },
  ],
  sr2: [
    { suffix: "mesa5roda",   dx: 64, dy: ROW_Y.mesa,     left: null,                         right: "MESA 5ª RODA" },
    { suffix: "protetor-le", dx: 7,  dy: ROW_Y.protetor,  left: "PROTETOR L/E",               right: null },
    { suffix: "protetor-ld", dx: 73, dy: ROW_Y.protetor,  left: null,                         right: "PROTETOR L/D" },
    { suffix: "assoalho",    dx: 16, dy: ROW_Y.fueiro,    left: "ASSOALHO",                   right: null },
    { suffix: "base-fueiro", dx: 64, dy: ROW_Y.fueiro,    left: null,                         right: "FUEIRO E BASE" },
    { suffix: "paralama-le", dx: 16, dy: ROW_Y.assoalho,  left: "PARA-LAMA / PARA-BARRO L/E", right: null },
    { suffix: "chassi",      dx: 64, dy: ROW_Y.assoalho,  left: null,                         right: "CHASSI" },
    { suffix: "paralama-ld", dx: 64, dy: ROW_Y.chassi,    left: null,                         right: "PARA-LAMA / PARA-BARRO L/D" },
    { suffix: "parachoque",  dx: 20, dy: ROW_Y.bottom,    left: "PARA-CHOQUE",                right: null },
  ],
  sr3: [
    { suffix: "mesa5roda",   dx: 16, dy: ROW_Y.mesa,     left: "MESA 5ª RODA",               right: null },
    { suffix: "protetor-le", dx: 7,  dy: ROW_Y.protetor,  left: "PROTETOR L/E",               right: null },
    { suffix: "protetor-ld", dx: 73, dy: ROW_Y.protetor,  left: null,                         right: "PROTETOR L/D" },
    { suffix: "base-fueiro", dx: 64, dy: ROW_Y.fueiro,    left: null,                         right: "FUEIRO E BASE" },
    { suffix: "assoalho",    dx: 64, dy: ROW_Y.assoalho,  left: null,                         right: "ASSOALHO" },
    { suffix: "chassi",      dx: 16, dy: ROW_Y.assoalho,  left: "CHASSI",                     right: null },
    { suffix: "paralama-le", dx: 16, dy: ROW_Y.chassi,    left: "PARA-LAMA / PARA-BARRO L/E", right: null },
    { suffix: "paralama-ld", dx: 64, dy: ROW_Y.chassi,    left: null,                         right: "PARA-LAMA / PARA-BARRO L/D" },
    { suffix: "parachoque",  dx: 20, dy: ROW_Y.bottom,    left: "PAINEL TRASEIRO",             right: null },
    { suffix: "placa",       dx: 60, dy: ROW_Y.bottom,    left: null,                         right: "PLACA DE VEÍCULO LONGO" },
  ],
};

const SVG_PAD_X = 5;
const SVG_PAD_Y = 4;
const HATCH_H = 16;
const SVG_W = BW + SVG_PAD_X * 2;
function svgHeight(isFirst: boolean) { return BH + SVG_PAD_Y * 2 + (isFirst ? HATCH_H + 4 : 0); }
function bodyY(isFirst: boolean) { return SVG_PAD_Y + (isFirst ? HATCH_H + 4 : 0); }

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

export interface Preventiva_TruckEstruturalMapProps {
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

export default function Preventiva_TruckEstruturalMap({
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
}: Preventiva_TruckEstruturalMapProps) {
  const sectionKeys: Array<"sr1" | "sr2" | "sr3"> = tipoConjunto === "tritrem" ? ["sr1", "sr2", "sr3"] : ["sr1", "sr2"];
  const LABEL_W = 82;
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

  const GlobalRow = ({ id, label }: { id: string; label: string }) => {
    const isActive = activePontoIds.has(id);
    const isConf = confirmedPontoIds.has(id);
    return (
      <div className="flex items-center gap-1.5">
        <div className={`border px-2 py-0.5 flex items-center gap-2 ${isActive ? "border-[#2E5090] bg-white cursor-pointer" : "border-slate-200 bg-slate-50"}`}
          onClick={() => handleDot(id)}>
          <span className={`text-[7.5px] font-bold uppercase ${isActive ? "text-[#2E5090]" : "text-slate-300"}`}>{label}</span>
          <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: dotColor(id) }} />
        </div>
        {showIcons && isActive && (isConf ? <CheckCircle2 className="w-3 h-3 text-emerald-500" /> : <ActionIcon acao={acaoByPontoId?.[id]} onClick={() => handleDot(id)} />)}
      </div>
    );
  };

  const renderSection = (sr: "sr1" | "sr2" | "sr3", sIdx: number) => {
    const isFirst = sIdx === 0;
    const isLast = sr === sectionKeys[sectionKeys.length - 1];
    const points = SECTION_POINTS[sr];
    const svgH = svgHeight(isFirst);
    const bY = bodyY(isFirst);
    const bX = SVG_PAD_X;

    return (
      <div key={sr} className="mb-4">
        <div className="flex items-center justify-center mb-1">
          <span className="text-[10px] font-bold text-slate-600 uppercase">{sr.toUpperCase()}</span>
        </div>
        <div style={{ position: "relative", width: containerW, margin: "0 auto", height: svgH }}>
          <div style={{ position: "absolute", left: colW, top: 0 }}>
            <svg width={SVG_W} height={svgH} style={{ overflow: "visible" }}>
              <defs>
                <pattern id={`ht-${sr}`} width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="0" y2="6" stroke="#2E5090" strokeWidth="1.5" />
                </pattern>
                <pattern id={`hb-${sr}`} width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="0" y2="6" stroke="#C41E3A" strokeWidth="1.5" />
                </pattern>
              </defs>
              {isFirst && <rect x={bX} y={SVG_PAD_Y} width={BW} height={HATCH_H} fill={`url(#ht-${sr})`} stroke="#2E5090" strokeWidth={1.5} />}
              {isLast && <rect x={bX} y={bY + BH - 26} width={BW} height={26} fill={`url(#hb-${sr})`} stroke="#C41E3A" strokeWidth={1.5} />}
              <rect x={bX} y={bY} width={BW} height={BH} fill="#f8fafc" stroke="#2E5090" strokeWidth={2} />
              {BODY_RECTS.map((r, i) => (
                <rect key={i} x={bX + r.x} y={bY + r.y} width={r.w} height={r.h} fill="none" stroke={r.stroke} strokeWidth={1.5} />
              ))}
              {points.map((pt) => {
                const id = `est-${sr}-${pt.suffix}`;
                const fill = dotColor(id);
                const cx = bX + pt.dx;
                const cy = bY + pt.dy;
                const isActive = activePontoIds.has(id);
                return (
                  <g key={`${sr}-${pt.suffix}-${pt.dx}`}>
                    {pt.left !== null && <line x1={cx} y1={cy} x2={bX} y2={cy} stroke="#2E5090" strokeWidth={1.2} />}
                    {pt.right !== null && <line x1={cx} y1={cy} x2={bX + BW} y2={cy} stroke="#2E5090" strokeWidth={1.2} />}
                    <circle cx={cx} cy={cy} r={isActive ? 5.5 : 4.5} fill={fill}
                      onClick={() => handleDot(id)}
                      style={{ cursor: (!readOnly && isActive) ? "pointer" : "default" }} />
                  </g>
                );
              })}
            </svg>
          </div>
          {/* LEFT */}
          <div style={{ position: "absolute", left: 0, top: 0, width: colW, height: svgH }}>
            {points.filter(pt => pt.left !== null).map((pt) => {
              const id = `est-${sr}-${pt.suffix}`;
              const cy = bY + pt.dy;
              const isActive = activePontoIds.has(id);
              const isConf = confirmedPontoIds.has(id);
              return (
                <div key={`L-${pt.suffix}`} style={{ position: "absolute", top: cy - 10, right: 0 }} className="flex items-center justify-end gap-1">
                  {showIcons && isActive && (isConf ? <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" /> : <ActionIcon acao={acaoByPontoId?.[id]} onClick={() => handleDot(id)} />)}
                  <div className={`border flex items-center justify-end px-1 ${isActive ? "border-[#2E5090] bg-white cursor-pointer" : "border-slate-200 bg-slate-50"}`}
                    style={{ width: LABEL_W - 4, height: 20 }} onClick={() => handleDot(id)}>
                    <span className={`text-[7px] font-bold uppercase leading-tight text-right ${isActive ? "text-[#2E5090]" : "text-slate-300"}`} style={{ lineHeight: "1.1" }}>{pt.left}</span>
                  </div>
                </div>
              );
            })}
          </div>
          {/* RIGHT */}
          <div style={{ position: "absolute", left: colW + SVG_W, top: 0, width: colW, height: svgH }}>
            {points.filter(pt => pt.right !== null).map((pt) => {
              const id = `est-${sr}-${pt.suffix}`;
              const cy = bY + pt.dy;
              const isActive = activePontoIds.has(id);
              const isConf = confirmedPontoIds.has(id);
              return (
                <div key={`R-${pt.suffix}`} style={{ position: "absolute", top: cy - 10, left: 0 }} className="flex items-center gap-1">
                  <div className={`border flex items-center justify-start px-1 ${isActive ? "border-[#2E5090] bg-white cursor-pointer" : "border-slate-200 bg-slate-50"}`}
                    style={{ width: LABEL_W - 4, height: 20 }} onClick={() => handleDot(id)}>
                    <span className={`text-[7px] font-bold uppercase leading-tight ${isActive ? "text-[#2E5090]" : "text-slate-300"}`} style={{ lineHeight: "1.1" }}>{pt.right}</span>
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

  const activeCount = [...activePontoIds].filter(id => id.startsWith("est-")).length;
  const confirmedCount = [...confirmedPontoIds].filter(id => id.startsWith("est-")).length;

  return (
    <ZoomableMap>
      <div className="w-full select-none" data-testid="preventiva-estrutural-map">
        <div className="text-center mb-2">
          <p className="text-sm font-semibold text-slate-700">Mapa Estrutural</p>
          {activeCount > 0 && (
            <span className={`inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full ${confirmedCount === activeCount ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
              {confirmedCount}/{activeCount} confirmados
            </span>
          )}
        </div>
        <div className="flex justify-center mb-3">
          <GlobalRow id="est-malhal-dianteiro" label="MALHAL DIANTEIRO" />
        </div>
        <div className="flex flex-col items-center">
          {sectionKeys.map((sr, sIdx) => renderSection(sr, sIdx))}
        </div>
        {tipoConjunto === "bitrem" && (
          <div className="flex flex-wrap justify-center gap-3 mt-2">
            <GlobalRow id="est-malhal-traseiro" label="MALHAL TRASEIRO" />
            <GlobalRow id="est-placa-veiculo" label="PLACA DO VEÍCULO CONJ." />
          </div>
        )}
      </div>
    </ZoomableMap>
  );
}
