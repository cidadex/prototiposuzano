import { useState } from "react";

export default function AdminSeed() {
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleSeed() {
    const confirm = window.confirm(
      "Isso vai inserir TODOS os dados do seed.sql na base atual.\n\nTem certeza?"
    );
    if (!confirm) return;

    setStatus("loading");
    setMessage("");

    try {
      const res = await fetch("/api/admin/seed", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setStatus("ok");
        setMessage(data.message ?? "Concluído!");
      } else {
        setStatus("error");
        setMessage(data.error ?? "Erro desconhecido");
      }
    } catch (e: any) {
      setStatus("error");
      setMessage(e.message ?? "Falha na requisição");
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0f1419", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#1a2332", borderRadius: 12, padding: "48px 56px", maxWidth: 480, width: "100%", textAlign: "center", boxShadow: "0 8px 32px rgba(0,0,0,0.4)" }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🗄️</div>
        <h1 style={{ color: "#f59e0b", fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Popular Banco de Dados</h1>
        <p style={{ color: "#8b9ab0", fontSize: 14, marginBottom: 32 }}>
          Executa o <code style={{ color: "#f59e0b", background: "#0f1419", padding: "2px 6px", borderRadius: 4 }}>seed.sql</code> na base atual.
          Use apenas em produção com banco vazio.
        </p>

        <button
          onClick={handleSeed}
          disabled={status === "loading"}
          style={{
            background: status === "loading" ? "#4a5568" : "#f59e0b",
            color: status === "loading" ? "#a0aec0" : "#000",
            border: "none",
            borderRadius: 8,
            padding: "14px 40px",
            fontSize: 16,
            fontWeight: 700,
            cursor: status === "loading" ? "not-allowed" : "pointer",
            width: "100%",
            marginBottom: 24,
            transition: "background 0.2s",
          }}
        >
          {status === "loading" ? "Executando..." : "Executar Seed"}
        </button>

        {status === "ok" && (
          <div style={{ background: "#064e3b", border: "1px solid #059669", borderRadius: 8, padding: "12px 16px", color: "#6ee7b7", fontSize: 14 }}>
            ✅ {message}
          </div>
        )}

        {status === "error" && (
          <div style={{ background: "#450a0a", border: "1px solid #dc2626", borderRadius: 8, padding: "12px 16px", color: "#fca5a5", fontSize: 14, wordBreak: "break-all" }}>
            ❌ {message}
          </div>
        )}
      </div>
    </div>
  );
}
