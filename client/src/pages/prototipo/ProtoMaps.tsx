import { MAP_POINTS } from "./ProtoData";

type PointStatus = "untouched" | "ok" | "manut";

interface MapProps {
  categoria: string;
  pointStatus: Record<string, PointStatus>;
  onPointClick?: (id: string, currentStatus: PointStatus) => void;
  readOnly?: boolean;
}

/* ─── Shared color helper ─────────────────────────────────────────────────── */
function mkC(id: string, ps: Record<string, PointStatus>) {
  const s = ps[id] ?? "untouched";
  if (s === "ok")    return { fill: "#ecfdf5", stroke: "#10b981", text: "#059669" };
  if (s === "manut") return { fill: "#f5f3ff", stroke: "#7c3aed", text: "#6d28d9" };
  return { fill: "#f8fafc", stroke: "#cbd5e1", text: "#94a3b8" };
}

/* ─── Shared vertical-body layout constants ───────────────────────────────── */
const SW = 280;   // SVG width
const BW = 100;   // body width
const BH = 85;    // body height
const BGAP = 34;  // gap between SR bodies
const BX = 90;    // body left x
const BY0 = 50;   // first body top y
const LX = 64;    // left-side circle center x
const RX = 216;   // right-side circle center x
const SH = BY0 + 3 * BH + 2 * BGAP + 55;  // ≈ 426

function bY(i: number) { return BY0 + i * (BH + BGAP); }

/* ─── Reusable point circle component ────────────────────────────────────── */
function Pt({ id, label, cx, cy, r = 8, ps, onClick, readOnly, la = "right" }: {
  id: string; label: string; cx: number; cy: number; r?: number;
  ps: Record<string, PointStatus>;
  onClick?: (id: string, s: PointStatus) => void;
  readOnly?: boolean;
  la?: "right" | "left" | "above" | "below";
}) {
  const c = mkC(id, ps);
  let lx = cx, ly = cy + 3.5, anchor: "start" | "end" | "middle" = "middle";
  if (la === "right")  { lx = cx + r + 3; ly = cy + 3.5; anchor = "start"; }
  if (la === "left")   { lx = cx - r - 3; ly = cy + 3.5; anchor = "end"; }
  if (la === "above")  { lx = cx; ly = cy - r - 4; anchor = "middle"; }
  if (la === "below")  { lx = cx; ly = cy + r + 9; anchor = "middle"; }
  return (
    <g onClick={() => !readOnly && onClick?.(id, ps[id] ?? "untouched")}
      style={{ cursor: readOnly ? "default" : "pointer" }}>
      <circle cx={cx} cy={cy} r={r} fill={c.fill} stroke={c.stroke} strokeWidth={1.5} />
      <text x={lx} y={ly} textAnchor={anchor} fill={c.text}
        fontSize={6.5} fontFamily="monospace" fontWeight="bold">{label}</text>
    </g>
  );
}

/* ─── Reusable SR bodies component ───────────────────────────────────────── */
function SRBodies({ labels }: { labels?: [string, string, string] }) {
  const lbs = labels ?? ["SR1", "SR2", "SR3"];
  return (
    <>
      {[0, 1, 2].map(i => {
        const y = bY(i);
        return (
          <g key={i}>
            <rect x={BX} y={y} width={BW} height={BH} rx={5}
              fill="#f0f7ff" stroke="#93c5fd" strokeWidth={1.5} />
            <text x={BX + BW / 2} y={y + BH / 2 - 4} textAnchor="middle"
              fill="#1e40af" fontSize={11} fontWeight="bold" fontFamily="monospace">
              SR{i + 1}
            </text>
            <text x={BX + BW / 2} y={y + BH / 2 + 10} textAnchor="middle"
              fill="#93c5fd" fontSize={7} fontFamily="monospace">{lbs[i]}</text>
            {i < 2 && (
              <line x1={BX + BW / 2} y1={y + BH}
                x2={BX + BW / 2} y2={y + BH + BGAP}
                stroke="#93c5fd" strokeWidth={2} strokeDasharray="4,3" />
            )}
          </g>
        );
      })}
    </>
  );
}

/* ─── Common SVG legend ───────────────────────────────────────────────────── */
function Legend({ y }: { y: number }) {
  return (
    <g transform={`translate(8,${y})`}>
      <circle cx={5} cy={4} r={5} fill="#ecfdf5" stroke="#10b981" strokeWidth={1} />
      <text x={13} y={7.5} fill="#059669" fontSize={6.5} fontFamily="monospace">OK</text>
      <circle cx={35} cy={4} r={5} fill="#f5f3ff" stroke="#7c3aed" strokeWidth={1} />
      <text x={43} y={7.5} fill="#6d28d9" fontSize={6.5} fontFamily="monospace">MANUT</text>
      <circle cx={75} cy={4} r={5} fill="#f8fafc" stroke="#cbd5e1" strokeWidth={1} />
      <text x={83} y={7.5} fill="#94a3b8" fontSize={6.5} fontFamily="monospace">Pendente</text>
    </g>
  );
}

/* ─── GRID TILE MAP (fallback, kept for compatibility) ───────────────────── */
function statusStyle(s: PointStatus, readOnly?: boolean) {
  const base = "transition-all duration-150 select-none font-mono text-[10px] font-bold";
  const cursor = readOnly ? "cursor-default" : "cursor-pointer";
  if (s === "ok") return `${base} ${cursor} bg-emerald-50 border border-emerald-400 text-emerald-700 shadow-sm`;
  if (s === "manut") return `${base} ${cursor} bg-violet-50 border border-violet-400 text-violet-700 shadow-sm`;
  return `${base} ${cursor} bg-slate-50 border border-slate-200 text-slate-400 hover:border-slate-400 hover:text-slate-600`;
}

function PointTile({ id, label, status, onPointClick, readOnly }: {
  id: string; label: string; status: PointStatus;
  onPointClick?: (id: string, s: PointStatus) => void; readOnly?: boolean;
}) {
  return (
    <button
      data-testid={`map-point-${id}`}
      className={`${statusStyle(status, readOnly)} rounded-lg px-2 py-1.5 flex flex-col items-center gap-0.5 w-full`}
      onClick={() => !readOnly && onPointClick?.(id, status)}
      disabled={readOnly}
    >
      <span className="text-[9px] font-bold uppercase tracking-widest opacity-60 leading-none">{id.split("-").slice(0, 2).join("-")}</span>
      <span className="text-[11px] font-semibold leading-tight text-center normal-case font-sans">{label}</span>
      {status === "ok" && <span className="text-[8px] text-emerald-600 font-bold">✓ OK</span>}
      {status === "manut" && <span className="text-[8px] text-violet-600 font-bold">⚠ MANUT</span>}
    </button>
  );
}

function SRSection({ srLabel, points, pointStatus, onPointClick, readOnly }: {
  srLabel: string;
  points: { id: string; label: string; sr: string }[];
  pointStatus: Record<string, PointStatus>;
  onPointClick?: (id: string, s: PointStatus) => void;
  readOnly?: boolean;
}) {
  const srPoints = points.filter(p => p.sr === srLabel);
  if (srPoints.length === 0) return null;
  const done = srPoints.filter(p => pointStatus[p.id] !== "untouched").length;
  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden">
      <div className="bg-slate-50 px-3 py-1.5 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-600 tracking-widest uppercase">{srLabel}</span>
        <span className={`text-[10px] font-bold ${done === srPoints.length ? "text-emerald-600" : "text-slate-400"}`}>{done}/{srPoints.length}</span>
      </div>
      <div className="p-2 grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-white">
        {srPoints.map(p => (
          <PointTile key={p.id} id={p.id} label={p.label}
            status={pointStatus[p.id] ?? "untouched"}
            onPointClick={onPointClick} readOnly={readOnly} />
        ))}
      </div>
    </div>
  );
}

export function ProtoMap({ categoria, pointStatus, onPointClick, readOnly }: MapProps) {
  const points = MAP_POINTS[categoria] ?? [];
  const srLabels = Array.from(new Set(points.map(p => p.sr)));
  const generalPoints = points.filter(p => p.sr === "Geral");
  return (
    <div className="space-y-2">
      {generalPoints.length > 0 && (
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <div className="bg-slate-50 px-3 py-1.5">
            <span className="text-xs font-bold text-slate-600 tracking-widest uppercase">Geral</span>
          </div>
          <div className="p-2 grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-white">
            {generalPoints.map(p => (
              <PointTile key={p.id} id={p.id} label={p.label}
                status={pointStatus[p.id] ?? "untouched"}
                onPointClick={onPointClick} readOnly={readOnly} />
            ))}
          </div>
        </div>
      )}
      {srLabels.filter(l => l !== "Geral").map(sr => (
        <SRSection key={sr} srLabel={sr} points={points}
          pointStatus={pointStatus} onPointClick={onPointClick} readOnly={readOnly} />
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. BORRACHARIA / PNEUS — vista frontal vertical
═══════════════════════════════════════════════════════════════════════════ */
export function ProtoPneuSVGMap({ pointStatus, onPointClick, readOnly, placas }: {
  pointStatus: Record<string, PointStatus>;
  onPointClick?: (id: string, s: PointStatus) => void;
  readOnly?: boolean;
  placas?: { sr1: string; sr2: string; sr3: string };
}) {
  const srs = ["sr1", "sr2", "sr3"];
  const srLabels = [placas?.sr1 || "SR1", placas?.sr2 || "SR2", placas?.sr3 || "SR3"];
  const wW = 22, wH = 13, wOff = 6;

  return (
    <div className="w-full flex justify-center">
      <svg viewBox={`0 0 ${SW} ${SH}`} style={{ width: "100%", maxWidth: 240 }}>
        <text x={SW / 2} y={16} textAnchor="middle" fill="#64748b" fontSize={8}
          fontFamily="monospace" fontWeight="bold" letterSpacing={1.5}>BORRACHARIA — VISTA FRONTAL</text>
        <text x={SW - 10} y={BY0 + 10} textAnchor="middle" fill="#94a3b8" fontSize={9}>▲</text>
        <text x={SW - 10} y={BY0 + 20} textAnchor="middle" fill="#94a3b8" fontSize={6} fontFamily="monospace">FRENTE</text>

        <text x={LX - 2} y={BY0 + SH / 3} textAnchor="end" fill="#64748b" fontSize={7} fontFamily="monospace" fontWeight="bold">L/E</text>
        <text x={RX + wW + 4} y={BY0 + SH / 3} textAnchor="start" fill="#64748b" fontSize={7} fontFamily="monospace" fontWeight="bold">L/D</text>

        {srs.map((sr, i) => {
          const bodyY = bY(i);
          const a1Y = bodyY + 16, a2Y = bodyY + BH - 16 - wH;
          const ids = { e1esq: `${sr}-e1-esq`, e2esq: `${sr}-e2-esq`, e1dir: `${sr}-e1-dir`, e2dir: `${sr}-e2-dir`, estepe: `${sr}-estepe` };
          const lwX = BX - wW - wOff, rwX = BX + BW + wOff;

          function wC(id: string) {
            const s = pointStatus[id] ?? "untouched";
            if (s === "ok")    return { fill: "#ecfdf5", stroke: "#10b981", text: "#059669" };
            if (s === "manut") return { fill: "#f5f3ff", stroke: "#7c3aed", text: "#6d28d9" };
            return { fill: "#f8fafc", stroke: "#cbd5e1", text: "#94a3b8" };
          }

          return (
            <g key={sr}>
              <rect x={BX} y={bodyY} width={BW} height={BH} rx={5} fill="#f0f7ff" stroke="#93c5fd" strokeWidth={1.5} />
              <text x={BX + BW / 2} y={bodyY + BH / 2 - 4} textAnchor="middle" fill="#1e40af" fontSize={11} fontWeight="bold" fontFamily="monospace">{sr.toUpperCase()}</text>
              <text x={BX + BW / 2} y={bodyY + BH / 2 + 10} textAnchor="middle" fill="#93c5fd" fontSize={7} fontFamily="monospace">{srLabels[i]}</text>
              <line x1={BX + 4} y1={a1Y + wH / 2} x2={BX + BW - 4} y2={a1Y + wH / 2} stroke="#bfdbfe" strokeWidth={0.8} strokeDasharray="3,2" />
              <line x1={BX + 4} y1={a2Y + wH / 2} x2={BX + BW - 4} y2={a2Y + wH / 2} stroke="#bfdbfe" strokeWidth={0.8} strokeDasharray="3,2" />
              <line x1={BX} y1={a1Y + wH / 2} x2={lwX + wW} y2={a1Y + wH / 2} stroke="#bfdbfe" strokeWidth={1} />
              <line x1={BX + BW} y1={a1Y + wH / 2} x2={rwX} y2={a1Y + wH / 2} stroke="#bfdbfe" strokeWidth={1} />
              <line x1={BX} y1={a2Y + wH / 2} x2={lwX + wW} y2={a2Y + wH / 2} stroke="#bfdbfe" strokeWidth={1} />
              <line x1={BX + BW} y1={a2Y + wH / 2} x2={rwX} y2={a2Y + wH / 2} stroke="#bfdbfe" strokeWidth={1} />
              {([{ id: ids.e1esq, y: a1Y, n: "e1" }, { id: ids.e2esq, y: a2Y, n: "e2" }]).map(w => {
                const c = wC(w.id);
                return (
                  <g key={w.id} onClick={() => !readOnly && onPointClick?.(w.id, pointStatus[w.id] ?? "untouched")} style={{ cursor: readOnly ? "default" : "pointer" }}>
                    <rect x={lwX} y={w.y} width={wW} height={wH} rx={3} fill={c.fill} stroke={c.stroke} strokeWidth={1.5} />
                    <text x={lwX + wW / 2} y={w.y + wH / 2 + 3.5} textAnchor="middle" fill={c.text} fontSize={6} fontWeight="bold" fontFamily="monospace">{w.n}</text>
                  </g>
                );
              })}
              {([{ id: ids.e1dir, y: a1Y, n: "e1" }, { id: ids.e2dir, y: a2Y, n: "e2" }]).map(w => {
                const c = wC(w.id);
                return (
                  <g key={w.id} onClick={() => !readOnly && onPointClick?.(w.id, pointStatus[w.id] ?? "untouched")} style={{ cursor: readOnly ? "default" : "pointer" }}>
                    <rect x={rwX} y={w.y} width={wW} height={wH} rx={3} fill={c.fill} stroke={c.stroke} strokeWidth={1.5} />
                    <text x={rwX + wW / 2} y={w.y + wH / 2 + 3.5} textAnchor="middle" fill={c.text} fontSize={6} fontWeight="bold" fontFamily="monospace">{w.n}</text>
                  </g>
                );
              })}
              {(() => {
                const c = wC(ids.estepe);
                const ex = BX + BW / 2 - 10, ey = bodyY + BH + 8;
                return i === srs.length - 1 ? (
                  <g onClick={() => !readOnly && onPointClick?.(ids.estepe, pointStatus[ids.estepe] ?? "untouched")} style={{ cursor: readOnly ? "default" : "pointer" }}>
                    <rect x={ex} y={ey} width={20} height={14} rx={7} fill={c.fill} stroke={c.stroke} strokeWidth={1.5} />
                    <text x={ex + 10} y={ey + 9} textAnchor="middle" fill={c.text} fontSize={6} fontWeight="bold" fontFamily="monospace">EST</text>
                  </g>
                ) : null;
              })()}
              {i < 2 && <line x1={BX + BW / 2} y1={bodyY + BH} x2={BX + BW / 2} y2={bodyY + BH + BGAP} stroke="#93c5fd" strokeWidth={2} strokeDasharray="4,3" />}
            </g>
          );
        })}
        <Legend y={SH - 16} />
      </svg>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. MECÂNICA — eixos e mancais
═══════════════════════════════════════════════════════════════════════════ */
export function ProtoMecanicaSVGMap({ pointStatus, onPointClick, readOnly }: {
  pointStatus: Record<string, PointStatus>;
  onPointClick?: (id: string, s: PointStatus) => void;
  readOnly?: boolean;
}) {
  const srs = ["sr1", "sr2", "sr3"];
  const a1 = 20, a2 = 65; // axle offsets within body

  return (
    <div className="w-full flex justify-center">
      <svg viewBox={`0 0 ${SW} ${SH}`} style={{ width: "100%", maxWidth: 240 }}>
        <text x={SW / 2} y={16} textAnchor="middle" fill="#64748b" fontSize={8}
          fontFamily="monospace" fontWeight="bold" letterSpacing={1.5}>MECÂNICA — EIXOS (VISTA FRONTAL)</text>

        <text x={LX} y={BY0 - 12} textAnchor="middle" fill="#64748b" fontSize={7} fontFamily="monospace" fontWeight="bold">L/E</text>
        <text x={RX} y={BY0 - 12} textAnchor="middle" fill="#64748b" fontSize={7} fontFamily="monospace" fontWeight="bold">L/D</text>

        <SRBodies />

        {srs.map((sr, i) => {
          const y = bY(i);
          const pts = [
            { id: `${sr}-p1-esq`, cx: LX, cy: y + a1, la: "left" as const, label: "Eixo 1" },
            { id: `${sr}-p1-dir`, cx: RX, cy: y + a1, la: "right" as const, label: "Eixo 1" },
            { id: `${sr}-p2-esq`, cx: LX, cy: y + a2, la: "left" as const, label: "Eixo 2" },
            { id: `${sr}-p2-dir`, cx: RX, cy: y + a2, la: "right" as const, label: "Eixo 2" },
          ];
          return (
            <g key={sr}>
              {/* Axle dashed lines */}
              <line x1={LX + 8} y1={y + a1} x2={RX - 8} y2={y + a1} stroke="#bfdbfe" strokeWidth={1} strokeDasharray="4,3" />
              <line x1={LX + 8} y1={y + a2} x2={RX - 8} y2={y + a2} stroke="#bfdbfe" strokeWidth={1} strokeDasharray="4,3" />
              {pts.map(p => (
                <Pt key={p.id} id={p.id} label={p.label} cx={p.cx} cy={p.cy}
                  ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la={p.la} />
              ))}
            </g>
          );
        })}
        <Legend y={SH - 16} />
      </svg>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. ELÉTRICA — iluminação e conexões
═══════════════════════════════════════════════════════════════════════════ */
export function ProtoEletricaSVGMap({ pointStatus, onPointClick, readOnly }: {
  pointStatus: Record<string, PointStatus>;
  onPointClick?: (id: string, s: PointStatus) => void;
  readOnly?: boolean;
}) {
  const SH2 = SH + 10;
  const topY = BY0 - 30; // general connection above SR1

  return (
    <div className="w-full flex justify-center">
      <svg viewBox={`0 0 ${SW} ${SH2}`} style={{ width: "100%", maxWidth: 240 }}>
        <text x={SW / 2} y={16} textAnchor="middle" fill="#64748b" fontSize={8}
          fontFamily="monospace" fontWeight="bold" letterSpacing={1.5}>SISTEMA ELÉTRICO — TRITREM</text>

        {/* General — conexão cab→SR1 */}
        <Pt id="ele-conexao-cav-sr1" label="Conex.Cab" cx={BX + BW / 2} cy={topY}
          ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" r={7} />
        <line x1={BX + BW / 2} y1={topY + 7} x2={BX + BW / 2} y2={BY0 - 15}
          stroke="#bfdbfe" strokeWidth={1} strokeDasharray="3,2" />

        <SRBodies />

        {/* SR1 — 6 points */}
        {(() => {
          const y = bY(0);
          return (
            <g>
              {/* Front lights — above body */}
              <Pt id="ele-sr1-lanterna-le" label="Lant.L/E" cx={BX + 14} cy={y - 14} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="left" />
              <Pt id="ele-sr1-luzplaca"    label="Luz Placa" cx={BX + 50} cy={y - 14} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="above" />
              <Pt id="ele-sr1-lanterna-ld" label="Lant.L/D" cx={BX + 86} cy={y - 14} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              {/* Side — vigia superior */}
              <Pt id="ele-sr1-vigsup-le"   label="Vig.Sup" cx={LX} cy={y + 28} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="left" />
              <Pt id="ele-sr1-vigsup-ld"   label="Vig.Sup" cx={RX} cy={y + 28} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              {/* Internal */}
              <Pt id="ele-sr1-chicote"     label="Chicote" cx={BX + 28} cy={y + 58} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
            </g>
          );
        })()}

        {/* SR2 — 4 points */}
        {(() => {
          const y = bY(1);
          return (
            <g>
              <Pt id="ele-sr2-lanterna-le" label="Lant.L/E" cx={BX + 14} cy={y - 14} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="left" />
              <Pt id="ele-sr2-luzplaca"    label="Luz Placa" cx={BX + 50} cy={y - 14} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="above" />
              <Pt id="ele-sr2-lanterna-ld" label="Lant.L/D" cx={BX + 86} cy={y - 14} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="ele-sr2-chicote"     label="Chicote" cx={BX + 28} cy={y + 58} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
            </g>
          );
        })()}

        {/* SR3 — 5 points */}
        {(() => {
          const y = bY(2);
          return (
            <g>
              <Pt id="ele-sr3-lanterna-le" label="Lant.L/E" cx={BX + 14} cy={y - 14} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="left" />
              <Pt id="ele-sr3-luzplaca"    label="Luz Placa" cx={BX + 50} cy={y - 14} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="above" />
              <Pt id="ele-sr3-lanterna-ld" label="Lant.L/D" cx={BX + 86} cy={y - 14} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="ele-sr3-chicote"     label="Chicote" cx={BX + 28} cy={y + 45} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              {/* Sirene below SR3 */}
              <Pt id="ele-sr3-sirene"      label="Sirene Ré" cx={BX + 80} cy={y + BH + 14} r={7} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
            </g>
          );
        })()}
        <Legend y={SH2 - 16} />
      </svg>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. ESTRUTURAL — chassi, para-lamas, protetores
═══════════════════════════════════════════════════════════════════════════ */
export function ProtoEstruturalSVGMap({ pointStatus, onPointClick, readOnly }: {
  pointStatus: Record<string, PointStatus>;
  onPointClick?: (id: string, s: PointStatus) => void;
  readOnly?: boolean;
}) {
  const r = 7; // smaller radius for density

  return (
    <div className="w-full flex justify-center">
      <svg viewBox={`0 0 ${SW} ${SH}`} style={{ width: "100%", maxWidth: 240 }}>
        <text x={SW / 2} y={16} textAnchor="middle" fill="#64748b" fontSize={8}
          fontFamily="monospace" fontWeight="bold" letterSpacing={1.5}>ESTRUTURAL — VISTA FRONTAL</text>

        <SRBodies />

        {/* SR1 — parachoque (top), mesa5roda (bottom), + per-body */}
        {(() => {
          const y = bY(0);
          return (
            <g>
              <Pt id="est-sr1-parachoque"  label="Parachoque" cx={BX + 50} cy={y - 13} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr1-paralama-le" label="Para-lama"  cx={LX} cy={y + 20} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="left" />
              <Pt id="est-sr1-paralama-ld" label="Para-lama"  cx={RX} cy={y + 20} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr1-chassi"      label="Chassi"     cx={BX + 50} cy={y + 30} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr1-protetor-le" label="Protetor"   cx={LX} cy={y + 55} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="left" />
              <Pt id="est-sr1-protetor-ld" label="Protetor"   cx={RX} cy={y + 55} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr1-assoalho"    label="Assoalho"   cx={BX + 50} cy={y + 73} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr1-mesa5roda"   label="Mesa 5ªR"   cx={BX + 50} cy={y + BH + 14} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
            </g>
          );
        })()}

        {/* Malhal dianteiro (gap SR1→SR2) */}
        <Pt id="est-malhal-dianteiro" label="Malhal Diant." cx={BX + 20} cy={bY(0) + BH + BGAP / 2}
          r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />

        {/* SR2 */}
        {(() => {
          const y = bY(1);
          return (
            <g>
              <Pt id="est-sr2-paralama-le" label="Para-lama"  cx={LX} cy={y + 20} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="left" />
              <Pt id="est-sr2-paralama-ld" label="Para-lama"  cx={RX} cy={y + 20} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr2-chassi"      label="Chassi"     cx={BX + 50} cy={y + 30} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr2-protetor-le" label="Protetor"   cx={LX} cy={y + 55} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="left" />
              <Pt id="est-sr2-protetor-ld" label="Protetor"   cx={RX} cy={y + 55} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr2-assoalho"    label="Assoalho"   cx={BX + 50} cy={y + 73} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              {/* Placa veículo longo on right side of SR2 */}
              <Pt id="est-placa-veiculo"   label="Pl.Veículo"  cx={RX + 20} cy={y + 42} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
            </g>
          );
        })()}

        {/* Malhal traseiro (gap SR2→SR3) */}
        <Pt id="est-malhal-traseiro" label="Malhal Tras." cx={BX + 20} cy={bY(1) + BH + BGAP / 2}
          r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />

        {/* SR3 — parachoque at bottom */}
        {(() => {
          const y = bY(2);
          return (
            <g>
              <Pt id="est-sr3-paralama-le" label="Para-lama"  cx={LX} cy={y + 20} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="left" />
              <Pt id="est-sr3-paralama-ld" label="Para-lama"  cx={RX} cy={y + 20} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr3-chassi"      label="Chassi"     cx={BX + 50} cy={y + 30} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr3-protetor-le" label="Protetor"   cx={LX} cy={y + 55} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="left" />
              <Pt id="est-sr3-protetor-ld" label="Protetor"   cx={RX} cy={y + 55} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr3-assoalho"    label="Assoalho"   cx={BX + 50} cy={y + 73} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id="est-sr3-parachoque"  label="Parachoque" cx={BX + 50} cy={y + BH + 13} r={r} ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
            </g>
          );
        })()}
        <Legend y={SH - 16} />
      </svg>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. CATRACAS — sistema de catracas
═══════════════════════════════════════════════════════════════════════════ */
export function ProtoCatracasSVGMap({ pointStatus, onPointClick, readOnly }: {
  pointStatus: Record<string, PointStatus>;
  onPointClick?: (id: string, s: PointStatus) => void;
  readOnly?: boolean;
}) {
  const srs = ["sr1", "sr2", "sr3"];
  const cols = 4, tW = 28, tH = 20, tG = 4;
  const srW = cols * (tW + tG) - tG, srH = 2 * (tH + tG) + 10;
  const srGap = 16, padX = 10, padY = 20;
  const svgW = padX * 2 + srs.length * (srW + srGap) - srGap;
  const svgH = padY + srH + 30;

  function tC(id: string) {
    const s = pointStatus[id] ?? "untouched";
    if (s === "ok")    return { fill: "#ecfdf5", stroke: "#10b981", text: "#059669" };
    if (s === "manut") return { fill: "#f5f3ff", stroke: "#7c3aed", text: "#6d28d9" };
    return { fill: "#f8fafc", stroke: "#cbd5e1", text: "#94a3b8" };
  }

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full max-w-lg mx-auto" style={{ minWidth: 280 }}>
        <text x={svgW / 2} y={12} textAnchor="middle" fill="#64748b" fontSize={8}
          fontFamily="monospace" fontWeight="bold" letterSpacing={2}>SISTEMA DE CATRACAS — TRITREM</text>
        {srs.map((sr, srIdx) => {
          const bX = padX + srIdx * (srW + srGap);
          const bY2 = padY;
          return (
            <g key={sr}>
              <text x={bX + srW / 2} y={bY2 - 2} textAnchor="middle" fill="#1e40af" fontSize={8} fontWeight="bold" fontFamily="monospace">{sr.toUpperCase()}</text>
              {["l", "r"].map((side, sIdx) => (
                <g key={side}>
                  <text x={bX - 2} y={bY2 + sIdx * (tH + tG) + tH / 2 + 4} textAnchor="end" fill="#64748b" fontSize={6} fontFamily="monospace">{sIdx === 0 ? "L/E" : "L/D"}</text>
                  {[1, 2, 3, 4].map(num => {
                    const id = `catr-${sr}-${side}${num}`;
                    const c = tC(id);
                    const tx = bX + (num - 1) * (tW + tG);
                    const ty = bY2 + sIdx * (tH + tG + 2);
                    return (
                      <g key={id} onClick={() => !readOnly && onPointClick?.(id, pointStatus[id] ?? "untouched")} style={{ cursor: readOnly ? "default" : "pointer" }}>
                        <rect x={tx} y={ty} width={tW} height={tH} rx={3} fill={c.fill} stroke={c.stroke} strokeWidth={1} />
                        <text x={tx + tW / 2} y={ty + tH / 2 + 3.5} textAnchor="middle" fill={c.text} fontSize={7} fontWeight="bold" fontFamily="monospace">{num}</text>
                      </g>
                    );
                  })}
                </g>
              ))}
              <line x1={bX} y1={bY2 + tH + 3} x2={bX + srW} y2={bY2 + tH + 3} stroke="#e2e8f0" strokeWidth={0.5} strokeDasharray="2,2" />
            </g>
          );
        })}
        <g transform={`translate(6,${svgH - 14})`}>
          <rect x={0} y={0} width={8} height={8} rx={1} fill="#ecfdf5" stroke="#10b981" strokeWidth={1} />
          <text x={11} y={7} fill="#059669" fontSize={6} fontFamily="monospace">OK</text>
          <rect x={24} y={0} width={8} height={8} rx={1} fill="#f5f3ff" stroke="#7c3aed" strokeWidth={1} />
          <text x={35} y={7} fill="#6d28d9" fontSize={6} fontFamily="monospace">MANUT</text>
        </g>
      </svg>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   6. 5ª RODA / PINO-REI — acoplamentos
═══════════════════════════════════════════════════════════════════════════ */
export function ProtoQuintaRodaSVGMap({ pointStatus, onPointClick, readOnly }: {
  pointStatus: Record<string, PointStatus>;
  onPointClick?: (id: string, s: PointStatus) => void;
  readOnly?: boolean;
}) {
  const srs = ["sr1", "sr2", "sr3"];
  const r = 11; // larger circles to highlight coupling

  return (
    <div className="w-full flex justify-center">
      <svg viewBox={`0 0 ${SW} ${SH}`} style={{ width: "100%", maxWidth: 240 }}>
        <text x={SW / 2} y={16} textAnchor="middle" fill="#64748b" fontSize={8}
          fontFamily="monospace" fontWeight="bold" letterSpacing={1.5}>5ª RODA / PINO-REI — ACOPLAMENTOS</text>

        <SRBodies />

        {srs.map((sr, i) => {
          const y = bY(i);
          const cx = BX + BW / 2;
          const fY = y + 16; // frente (pino-rei) near top
          const tY = y + BH - 16; // tras (5ª roda) near bottom

          return (
            <g key={sr}>
              {/* Vertical coupling line inside body */}
              <line x1={cx} y1={fY + r} x2={cx} y2={tY - r} stroke="#c4b5fd" strokeWidth={1.5} strokeDasharray="4,3" />

              <Pt id={`qr-${sr}-frente`} label="Pino-Rei" cx={cx} cy={fY} r={r}
                ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              <Pt id={`qr-${sr}-tras`} label="5ª Roda" cx={cx} cy={tY} r={r}
                ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
            </g>
          );
        })}
        <Legend y={SH - 16} />
      </svg>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   7. PNEUMÁTICA — drenos e rodados
═══════════════════════════════════════════════════════════════════════════ */
export function ProtoPneumaticaSVGMap({ pointStatus, onPointClick, readOnly }: {
  pointStatus: Record<string, PointStatus>;
  onPointClick?: (id: string, s: PointStatus) => void;
  readOnly?: boolean;
}) {
  const SH3 = SH + 65; // extra space for rodados section
  const srs = ["sr1", "sr2", "sr3"];
  const rodadoY = SH - 10; // y for rodados section
  const rodadoXs = [BX + 10, BX + 50, BX + 90];
  const rodadoIds = ["pneu-rodado-1", "pneu-rodado-2", "pneu-rodado-3"];
  const rodadoLbls = ["Rodado 1", "Rodado 2", "Rodado 3"];

  return (
    <div className="w-full flex justify-center">
      <svg viewBox={`0 0 ${SW} ${SH3}`} style={{ width: "100%", maxWidth: 240 }}>
        <text x={SW / 2} y={16} textAnchor="middle" fill="#64748b" fontSize={8}
          fontFamily="monospace" fontWeight="bold" letterSpacing={1.5}>SISTEMA PNEUMÁTICO — TRITREM</text>

        <SRBodies />

        {srs.map((sr, i) => {
          const y = bY(i);
          return (
            <g key={sr}>
              {/* Drenos at bottom corners of each SR body */}
              <Pt id={`pneu-${sr}-dreno1`} label="Dreno 1" cx={BX + 18} cy={y + BH - 10} r={8}
                ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="left" />
              <Pt id={`pneu-${sr}-dreno2`} label="Dreno 2" cx={BX + 82} cy={y + BH - 10} r={8}
                ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="right" />
              {/* Air lines from drenos down */}
              {i < 2 && (
                <>
                  <line x1={BX + 18} y1={y + BH - 2} x2={BX + 18} y2={y + BH + BGAP}
                    stroke="#bae6fd" strokeWidth={1} strokeDasharray="3,2" />
                  <line x1={BX + 82} y1={y + BH - 2} x2={BX + 82} y2={y + BH + BGAP}
                    stroke="#bae6fd" strokeWidth={1} strokeDasharray="3,2" />
                </>
              )}
            </g>
          );
        })}

        {/* GERAL — Rodados section */}
        <text x={SW / 2} y={rodadoY - 12} textAnchor="middle" fill="#94a3b8" fontSize={7}
          fontFamily="monospace" fontWeight="bold" letterSpacing={1}>GERAL — RESERVATÓRIOS</text>
        <line x1={20} y1={rodadoY - 10} x2={SW - 20} y2={rodadoY - 10}
          stroke="#e2e8f0" strokeWidth={0.8} />
        {rodadoIds.map((id, i) => (
          <Pt key={id} id={id} label={rodadoLbls[i]} cx={rodadoXs[i]} cy={rodadoY + 8} r={9}
            ps={pointStatus} onClick={onPointClick} readOnly={readOnly} la="below" />
        ))}

        <Legend y={SH3 - 16} />
      </svg>
    </div>
  );
}
