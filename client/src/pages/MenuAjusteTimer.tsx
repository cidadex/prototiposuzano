import { useState } from "react";
import { Clock, Search, CheckCircle, AlertCircle, ChevronLeft, Timer, Loader2, RefreshCw, Trash2 } from "lucide-react";

type OSItem = {
  id: number;
  categoria: string;
  descricao: string;
  item: string | null;
  inicioTimer: number | null;
  timerPausado: boolean;
  totalPausa: number | null;
  executado: boolean;
};

type OS = {
  id: number;
  numero: number;
  placa: string;
  conjunto: string;
  empresa: string;
  status: string;
  itens: OSItem[];
};

function formatElapsed(ms: number) {
  if (ms < 0) ms = 0;
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

function getElapsedMs(item: OSItem): number {
  if (!item.inicioTimer) return 0;
  return Date.now() - item.inicioTimer - (item.totalPausa || 0);
}

export default function MenuAjusteTimer() {
  const [pin, setPin] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState(false);
  const [pinValidating, setPinValidating] = useState(false);

  const [numero, setNumero] = useState("");
  const [loading, setLoading] = useState(false);
  const [os, setOs] = useState<OS | null>(null);
  const [searchError, setSearchError] = useState("");

  const [editMap, setEditMap] = useState<Record<number, { horas: string; minutos: string }>>({});
  const [saving, setSaving] = useState<Record<number, boolean>>({});
  const [saved, setSaved] = useState<Record<number, boolean>>({});
  const [saveError, setSaveError] = useState<Record<number, string>>({});

  const [fixando, setFixando] = useState(false);
  const [fixResult, setFixResult] = useState<{ duplicatasRemovidas: number; timersZerados: number } | null>(null);
  const [fixError, setFixError] = useState("");

  async function handlePinInput(digit: string) {
    if (pin.length >= 4 || pinValidating) return;
    const next = pin + digit;
    setPin(next);
    setPinError(false);
    if (next.length === 4) {
      setPinValidating(true);
      try {
        const res = await fetch("/api/admin/validate-pin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: next }),
        });
        if (res.ok) {
          setUnlocked(true);
        } else {
          setPinError(true);
          setTimeout(() => setPin(""), 700);
        }
      } catch {
        setPinError(true);
        setTimeout(() => setPin(""), 700);
      } finally {
        setPinValidating(false);
      }
    }
  }

  function handlePinBackspace() {
    setPin(p => p.slice(0, -1));
    setPinError(false);
  }

  async function buscarOS() {
    if (!numero.trim()) return;
    setLoading(true);
    setOs(null);
    setSearchError("");
    setEditMap({});
    setSaved({});
    setSaveError({});
    try {
      const res = await fetch(`/api/os?numero=${encodeURIComponent(numero.trim())}`);
      if (!res.ok) throw new Error("Erro ao buscar");
      const lista: OS[] = await res.json();
      const found = lista[0] || null;
      if (!found) {
        setSearchError(`OS ${numero.trim()} não encontrada.`);
      } else {
        setOs(found);
        const map: Record<number, { horas: string; minutos: string }> = {};
        for (const item of found.itens) {
          if (item.inicioTimer && !item.executado) {
            const elMs = getElapsedMs(item);
            const h = Math.floor(elMs / 3600000);
            const m = Math.floor((elMs % 3600000) / 60000);
            map[item.id] = { horas: String(h), minutos: String(m) };
          }
        }
        setEditMap(map);
      }
    } catch {
      setSearchError("Falha ao buscar OS. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  async function salvarItem(osId: number, item: OSItem) {
    const edit = editMap[item.id];
    if (!edit) return;
    const horas = parseInt(edit.horas) || 0;
    const minutos = parseInt(edit.minutos) || 0;
    const novoElapsedMs = (horas * 3600 + minutos * 60) * 1000;
    if (novoElapsedMs <= 0) {
      setSaveError(p => ({ ...p, [item.id]: "Tempo deve ser maior que zero." }));
      return;
    }
    const novoInicioTimer = Date.now() - novoElapsedMs - (item.totalPausa || 0);

    setSaving(p => ({ ...p, [item.id]: true }));
    setSaveError(p => ({ ...p, [item.id]: "" }));
    try {
      const res = await fetch(`/api/os/${osId}/itens/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inicioTimer: novoInicioTimer }),
      });
      if (!res.ok) throw new Error("Erro ao salvar");
      setSaved(p => ({ ...p, [item.id]: true }));
      setTimeout(() => setSaved(p => ({ ...p, [item.id]: false })), 3000);
    } catch {
      setSaveError(p => ({ ...p, [item.id]: "Falha ao salvar. Tente novamente." }));
    } finally {
      setSaving(p => ({ ...p, [item.id]: false }));
    }
  }

  async function fixarOS(osId: number) {
    setFixando(true);
    setFixResult(null);
    setFixError("");
    try {
      const res = await fetch(`/api/admin/fix-os-itens/${osId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (!res.ok) throw new Error("Erro ao corrigir");
      const data = await res.json();
      setFixResult({ duplicatasRemovidas: data.duplicatasRemovidas, timersZerados: data.timersZerados });
      // Recarrega os dados da OS
      await buscarOS();
    } catch {
      setFixError("Falha ao corrigir. Tente novamente.");
    } finally {
      setFixando(false);
    }
  }

  function resetBusca() {
    setOs(null);
    setNumero("");
    setSearchError("");
    setEditMap({});
    setSaved({});
    setSaveError({});
  }

  const itensAtivos = os ? os.itens.filter(i => i.inicioTimer && !i.executado) : [];

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#0f1419] flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-xs">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 mb-4">
              <Timer className="w-8 h-8 text-amber-400" />
            </div>
            <h1 className="text-xl font-bold text-white">Ajuste de Timer</h1>
            <p className="text-slate-400 text-sm mt-1">Acesso restrito — insira o PIN</p>
          </div>

          <div className="flex justify-center gap-3 mb-6">
            {[0, 1, 2, 3].map(i => (
              <div
                key={i}
                className={`w-4 h-4 rounded-full transition-all ${
                  i < pin.length
                    ? pinError ? "bg-red-500" : "bg-amber-400"
                    : "bg-slate-600"
                }`}
              />
            ))}
          </div>

          {pinError && (
            <p className="text-center text-red-400 text-xs mb-4">PIN incorreto</p>
          )}

          <div className="grid grid-cols-3 gap-3">
            {["1","2","3","4","5","6","7","8","9","←","0","✓"].map((d) => (
              <button
                key={d}
                data-testid={`pin-btn-${d}`}
                onClick={() => {
                  if (d === "←") handlePinBackspace();
                  else if (d === "✓") {
                    if (pin === PIN_DANIEL) setUnlocked(true);
                    else { setPinError(true); setTimeout(() => setPin(""), 700); }
                  } else handlePinInput(d);
                }}
                className={`h-14 rounded-2xl text-xl font-bold transition-all active:scale-95 ${
                  d === "←" || d === "✓"
                    ? "bg-slate-700 text-slate-300 hover:bg-slate-600"
                    : "bg-slate-800 text-white hover:bg-slate-700 border border-slate-700"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <div className="bg-white shadow-sm border-b sticky top-0 z-10">
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            onClick={() => { setUnlocked(false); setPin(""); resetBusca(); }}
            className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
            data-testid="btn-voltar-menu"
          >
            <ChevronLeft className="w-5 h-5 text-slate-600" />
          </button>
          <div className="flex items-center gap-2">
            <Timer className="w-5 h-5 text-amber-500" />
            <h1 className="text-base font-bold text-slate-800">Ajuste de Timer — O.S.</h1>
          </div>
          <div className="ml-auto text-xs text-slate-400 font-medium">Acesso Restrito</div>
        </div>
      </div>

      <div className="flex-1 p-4 max-w-lg mx-auto w-full">
        {!os ? (
          <div className="mt-8">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <p className="text-sm text-slate-500 mb-4 text-center">
                Informe o número da O.S. para ajustar o tempo corrido dos itens.
              </p>
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="Número da O.S. (ex: 1224)"
                  value={numero}
                  onChange={e => { setNumero(e.target.value); setSearchError(""); }}
                  onKeyDown={e => e.key === "Enter" && buscarOS()}
                  className="flex-1 border border-slate-300 rounded-xl px-4 py-3 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm"
                  data-testid="input-numero-os"
                />
                <button
                  onClick={buscarOS}
                  disabled={loading || !numero.trim()}
                  className="px-4 py-3 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl font-bold transition-all active:scale-95"
                  data-testid="btn-buscar-os"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                </button>
              </div>
              {searchError && (
                <div className="mt-3 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {searchError}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-slate-800">OS #{os.numero}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      os.status === "aberta" ? "bg-blue-100 text-blue-700" :
                      os.status === "diagnostico" ? "bg-orange-100 text-orange-700" :
                      os.status === "manutencao" ? "bg-amber-100 text-amber-700" :
                      os.status === "qualidade" ? "bg-purple-100 text-purple-700" :
                      "bg-slate-100 text-slate-600"
                    }`}>{os.status}</span>
                  </div>
                  <p className="text-sm text-slate-500 mt-0.5">{os.placa} · {os.conjunto}</p>
                  <p className="text-xs text-slate-400">{os.empresa}</p>
                </div>
                <button
                  onClick={resetBusca}
                  className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 text-xs font-medium transition-all active:scale-95"
                  data-testid="btn-nova-busca"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Nova busca
                </button>
              </div>
            </div>

            {/* Seção: Corrigir duplicatas e timers presos */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
              <p className="text-xs font-bold text-slate-600 mb-2">Correção de itens</p>
              <p className="text-xs text-slate-400 mb-3">
                Remove itens duplicados e zera timers presos de itens não executados desta O.S.
              </p>
              {fixResult && (
                <div className="mb-3 flex items-center gap-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-xs">
                  <CheckCircle className="w-4 h-4 flex-shrink-0" />
                  <span>Feito! {fixResult.duplicatasRemovidas} duplicata(s) removida(s), {fixResult.timersZerados} timer(s) zerado(s).</span>
                </div>
              )}
              {fixError && (
                <div className="mb-3 flex items-center gap-2 p-2.5 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {fixError}
                </div>
              )}
              <button
                onClick={() => fixarOS(os.id)}
                disabled={fixando}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-red-500 hover:bg-red-600 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl font-bold text-sm transition-all active:scale-95"
                data-testid="btn-corrigir-os"
              >
                {fixando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {fixando ? "Corrigindo..." : "Corrigir duplicatas e timers"}
              </button>
            </div>

            {itensAtivos.length === 0 ? (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
                <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
                <p className="text-slate-600 font-medium">Nenhum timer ativo</p>
                <p className="text-slate-400 text-sm mt-1">
                  Esta O.S. não possui itens com timer em andamento.
                </p>
              </div>
            ) : (
              <>
                <p className="text-xs text-slate-500 font-medium px-1">
                  {itensAtivos.length} {itensAtivos.length === 1 ? "item com timer ativo" : "itens com timer ativo"}
                </p>
                {itensAtivos.map(item => {
                  const elMs = getElapsedMs(item);
                  const edit = editMap[item.id] || { horas: "0", minutos: "0" };
                  const isSaving = saving[item.id];
                  const isSaved = saved[item.id];
                  const err = saveError[item.id];
                  return (
                    <div
                      key={item.id}
                      className={`bg-white rounded-2xl shadow-sm border p-4 transition-all ${
                        isSaved ? "border-emerald-300" : "border-slate-200"
                      }`}
                      data-testid={`card-item-${item.id}`}
                    >
                      <div className="flex items-start gap-2 mb-3">
                        <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse mt-1.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-800 truncate">
                            {item.item || item.descricao}
                          </p>
                          <p className="text-xs text-slate-400 capitalize">{item.categoria}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 mb-4 text-xs">
                        <div className="bg-slate-50 rounded-xl p-3">
                          <p className="text-slate-400 mb-1">Iniciado em</p>
                          <p className="text-slate-700 font-medium">
                            {item.inicioTimer ? formatDateTime(item.inicioTimer) : "—"}
                          </p>
                        </div>
                        <div className="bg-orange-50 rounded-xl p-3">
                          <p className="text-orange-400 mb-1 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Tempo corrido
                          </p>
                          <p className="text-orange-700 font-bold">{formatElapsed(elMs)}</p>
                          {(item.totalPausa || 0) > 0 && (
                            <p className="text-orange-300 text-xs mt-0.5">
                              (pausa: {formatElapsed(item.totalPausa || 0)})
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-3">
                        <p className="text-xs font-semibold text-slate-600 mb-2">
                          Definir tempo corrido correto:
                        </p>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1 flex-1">
                            <input
                              type="number"
                              min="0"
                              max="99"
                              value={edit.horas}
                              onChange={e => setEditMap(p => ({ ...p, [item.id]: { ...edit, horas: e.target.value } }))}
                              className="w-16 border border-slate-300 rounded-lg px-2 py-2 text-center text-slate-800 font-bold focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm"
                              data-testid={`input-horas-${item.id}`}
                            />
                            <span className="text-slate-500 text-sm font-medium">h</span>
                            <input
                              type="number"
                              min="0"
                              max="59"
                              value={edit.minutos}
                              onChange={e => setEditMap(p => ({ ...p, [item.id]: { ...edit, minutos: e.target.value } }))}
                              className="w-16 border border-slate-300 rounded-lg px-2 py-2 text-center text-slate-800 font-bold focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm"
                              data-testid={`input-minutos-${item.id}`}
                            />
                            <span className="text-slate-500 text-sm font-medium">min</span>
                          </div>
                          <button
                            onClick={() => salvarItem(os.id, item)}
                            disabled={isSaving}
                            className={`px-4 py-2 rounded-xl font-bold text-sm transition-all active:scale-95 flex items-center gap-1.5 ${
                              isSaved
                                ? "bg-emerald-500 text-white"
                                : "bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 text-white"
                            }`}
                            data-testid={`btn-salvar-${item.id}`}
                          >
                            {isSaving ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : isSaved ? (
                              <><CheckCircle className="w-4 h-4" /> Salvo!</>
                            ) : (
                              "Salvar"
                            )}
                          </button>
                        </div>
                        {err && (
                          <p className="text-red-500 text-xs mt-2 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />{err}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
