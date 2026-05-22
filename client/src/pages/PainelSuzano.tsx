import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Delete } from "lucide-react";

const SUZANO_PIN = "1234";
const SESSION_KEY = "suzano_pin_ok";

export default function PainelSuzano() {
  const [, setLocation] = useLocation();
  const [digits, setDigits] = useState<string[]>([]);
  const [error, setError] = useState(false);
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(SESSION_KEY) === "1") {
      setLocation("/empresa-panel?empresa=SUZANO");
    }
  }, []);

  function handleDigit(d: string) {
    if (digits.length >= 4) return;
    const next = [...digits, d];
    setDigits(next);
    setError(false);

    if (next.length === 4) {
      const pin = next.join("");
      if (pin === SUZANO_PIN) {
        sessionStorage.setItem(SESSION_KEY, "1");
        setTimeout(() => setLocation("/empresa-panel?empresa=SUZANO"), 300);
      } else {
        setShake(true);
        setTimeout(() => {
          setDigits([]);
          setError(true);
          setShake(false);
        }, 600);
      }
    }
  }

  function handleDelete() {
    setDigits(prev => prev.slice(0, -1));
    setError(false);
  }

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

  return (
    <div className="min-h-screen bg-emerald-950 flex flex-col items-center justify-center px-4">
      {/* Logo */}
      <div className="flex items-center gap-3 mb-10">
        <div className="h-12 w-12 rounded-xl bg-amber-400 flex items-center justify-center font-black text-black text-2xl shadow-lg">
          A
        </div>
        <div>
          <p className="font-black text-white text-2xl leading-none tracking-widest">ATRUCK</p>
          <p className="text-emerald-400 text-xs leading-none uppercase tracking-wider mt-0.5">Painel Suzano</p>
        </div>
      </div>

      {/* PIN card */}
      <div className="bg-emerald-900 rounded-2xl shadow-2xl p-8 w-full max-w-xs border border-emerald-800">
        <p className="text-center text-emerald-200 text-sm font-semibold mb-6 uppercase tracking-widest">
          Digite o PIN de acesso
        </p>

        {/* Dots */}
        <div
          className={`flex justify-center gap-4 mb-8 transition-transform ${shake ? "animate-[shake_0.5s_ease-in-out]" : ""}`}
        >
          {[0, 1, 2, 3].map(i => (
            <div
              key={i}
              className={`h-4 w-4 rounded-full border-2 transition-all duration-150 ${
                digits.length > i
                  ? error
                    ? "bg-red-500 border-red-500"
                    : "bg-amber-400 border-amber-400"
                  : "bg-transparent border-emerald-600"
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-center text-red-400 text-xs font-semibold mb-4 -mt-4">
            PIN incorreto. Tente novamente.
          </p>
        )}

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-3">
          {keys.map((key, idx) => {
            if (key === "") return <div key={idx} />;
            if (key === "⌫") {
              return (
                <button
                  key={idx}
                  onClick={handleDelete}
                  data-testid="pin-delete"
                  className="h-14 rounded-xl bg-emerald-800 hover:bg-emerald-700 active:bg-emerald-600 text-white flex items-center justify-center transition-colors"
                >
                  <Delete className="h-5 w-5 text-emerald-300" />
                </button>
              );
            }
            return (
              <button
                key={idx}
                onClick={() => handleDigit(key)}
                data-testid={`pin-key-${key}`}
                className="h-14 rounded-xl bg-emerald-800 hover:bg-emerald-700 active:bg-amber-500 text-white font-black text-xl transition-colors select-none"
              >
                {key}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-emerald-700 text-xs mt-8 text-center">
        Acesso restrito — Suzano Papel e Celulose
      </p>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          15% { transform: translateX(-8px); }
          30% { transform: translateX(8px); }
          45% { transform: translateX(-6px); }
          60% { transform: translateX(6px); }
          75% { transform: translateX(-4px); }
          90% { transform: translateX(4px); }
        }
      `}</style>
    </div>
  );
}
