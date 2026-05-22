import twilio from "twilio";
import { storage } from "./storage";
import type { OrdemServico, OSItem, WhatsappDestinatario } from "@shared/schema";

const META_MINUTOS = 120;

function getClient() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) return null;
  try {
    return twilio(sid, token);
  } catch (e) {
    console.error("[WhatsApp] erro ao criar cliente Twilio:", e);
    return null;
  }
}

export function isWhatsappConfigured(): boolean {
  return !!(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_WHATSAPP_FROM
  );
}

function sanitizePhone(raw: string): string | null {
  if (!raw) return null;
  let p = raw.replace(/[^0-9+]/g, "");
  if (!p) return null;
  if (!p.startsWith("+")) {
    if (p.length === 11 || p.length === 10) {
      p = "+55" + p;
    } else if (p.startsWith("55")) {
      p = "+" + p;
    } else {
      p = "+" + p;
    }
  }
  return p;
}

function formatDuration(min: number): string {
  if (min < 60) return `${Math.round(min)} min`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

export function buildEntradaMessage(os: OrdemServico, tempoEstimadoMin: number): string {
  const linhas: string[] = [];
  linhas.push("🚛 *ATRUCK — CARRETA EM MANUTENÇÃO*");
  linhas.push("");
  linhas.push(`*Placa:* ${os.placa}`);
  if (os.placa2) linhas.push(`*Placa 2:* ${os.placa2}`);
  if (os.placa3) linhas.push(`*Placa 3:* ${os.placa3}`);
  linhas.push(`*Empresa:* ${os.empresa}`);
  linhas.push(`*OS Nº:* ${os.numero}`);
  linhas.push("");
  linhas.push(`⏱️ *Tempo Estimado:* ${formatDuration(tempoEstimadoMin)}`);
  if (tempoEstimadoMin > META_MINUTOS) {
    linhas.push(`⚠️ Acima da meta de ${META_MINUTOS} minutos.`);
  } else {
    linhas.push(`✅ Dentro da meta de ${META_MINUTOS} minutos.`);
  }
  return linhas.join("\n");
}

export function buildSaidaMessage(os: OrdemServico, tempoRealMin: number): string {
  const linhas: string[] = [];
  linhas.push("✅ *ATRUCK — CARRETA LIBERADA*");
  linhas.push("");
  linhas.push(`*Placa:* ${os.placa}`);
  if (os.placa2) linhas.push(`*Placa 2:* ${os.placa2}`);
  if (os.placa3) linhas.push(`*Placa 3:* ${os.placa3}`);
  linhas.push(`*Empresa:* ${os.empresa}`);
  linhas.push(`*OS Nº:* ${os.numero}`);
  linhas.push("");
  linhas.push(`⏱️ *Tempo Total Real:* ${formatDuration(tempoRealMin)}`);
  if (tempoRealMin > META_MINUTOS) {
    linhas.push(`⚠️ Acima da meta de ${META_MINUTOS} minutos.`);
  } else {
    linhas.push(`✅ Dentro da meta de ${META_MINUTOS} minutos.`);
  }
  return linhas.join("\n");
}

async function sendOne(
  toRaw: string,
  body: string,
): Promise<{ ok: boolean; sid?: string; error?: string }> {
  const client = getClient();
  if (!client) return { ok: false, error: "Twilio não configurado" };
  const from = process.env.TWILIO_WHATSAPP_FROM;
  if (!from) return { ok: false, error: "TWILIO_WHATSAPP_FROM ausente" };
  const to = sanitizePhone(toRaw);
  if (!to) return { ok: false, error: "Telefone inválido" };
  try {
    const fromAddr = from.startsWith("whatsapp:") ? from : `whatsapp:${from}`;
    const toAddr = `whatsapp:${to}`;
    const msg = await client.messages.create({ from: fromAddr, to: toAddr, body });
    return { ok: true, sid: msg.sid };
  } catch (e: any) {
    const errMsg = e?.message || String(e);
    return { ok: false, error: errMsg };
  }
}

export async function sendTestMessage(
  telefone: string,
): Promise<{ ok: boolean; error?: string; sid?: string }> {
  const body =
    "🚛 *ATRUCK — Teste de Notificação*\n\nEsta é uma mensagem de teste do sistema de notificações automáticas. Se você recebeu, está tudo certo!";
  const r = await sendOne(telefone, body);
  await storage.createWhatsappLog({
    evento: "teste",
    destinatarioTelefone: telefone,
    destinatarioNome: null,
    mensagem: body,
    status: r.ok ? "enviado" : "erro",
    erro: r.error || null,
    osId: null,
    osNumero: null,
    placa: null,
  });
  return r;
}

async function sendToAll(
  destinatarios: WhatsappDestinatario[],
  body: string,
  ctx: { osId: number; osNumero: number; placa: string; evento: string },
) {
  for (const d of destinatarios) {
    const r = await sendOne(d.telefone, body);
    await storage.createWhatsappLog({
      evento: ctx.evento,
      osId: ctx.osId,
      osNumero: ctx.osNumero,
      placa: ctx.placa,
      destinatarioTelefone: d.telefone,
      destinatarioNome: d.nome,
      mensagem: body,
      status: r.ok ? "enviado" : "erro",
      erro: r.error || null,
    });
  }
}

export async function notifyEntrada(os: OrdemServico, itens: OSItem[]) {
  try {
    if (!isWhatsappConfigured()) {
      console.log("[WhatsApp] entrada não enviada: integração não configurada");
      return;
    }
    const tempoEstimado = itens.reduce((acc, it) => acc + (it.tempoEstimado || 0), 0);
    const all = await storage.getAllWhatsappDestinatarios();
    const targets = all.filter(
      (d) =>
        d.ativo &&
        d.notificarEntrada &&
        (!d.empresa || d.empresa.trim() === "" || d.empresa === os.empresa),
    );
    if (targets.length === 0) {
      console.log("[WhatsApp] entrada: sem destinatários configurados");
      return;
    }
    const body = buildEntradaMessage(os, tempoEstimado);
    await sendToAll(targets, body, {
      osId: os.id,
      osNumero: os.numero,
      placa: os.placa,
      evento: "entrada",
    });
    console.log(`[WhatsApp] entrada OS ${os.numero} enviada para ${targets.length} destinatários`);
  } catch (e) {
    console.error("[WhatsApp] erro em notifyEntrada:", e);
  }
}

export async function notifySaida(os: OrdemServico) {
  try {
    if (!isWhatsappConfigured()) {
      console.log("[WhatsApp] saída não enviada: integração não configurada");
      return;
    }
    let tempoReal = 0;
    if (os.inicioManutencao && os.fimManutencao) {
      tempoReal =
        (new Date(os.fimManutencao).getTime() - new Date(os.inicioManutencao).getTime()) / 60000;
    } else if (os.dataCriacao && os.dataFinalizacao) {
      tempoReal =
        (new Date(os.dataFinalizacao).getTime() - new Date(os.dataCriacao).getTime()) / 60000;
    }
    const all = await storage.getAllWhatsappDestinatarios();
    const targets = all.filter(
      (d) =>
        d.ativo &&
        d.notificarSaida &&
        (!d.empresa || d.empresa.trim() === "" || d.empresa === os.empresa),
    );
    if (targets.length === 0) {
      console.log("[WhatsApp] saída: sem destinatários configurados");
      return;
    }
    const body = buildSaidaMessage(os, tempoReal);
    await sendToAll(targets, body, {
      osId: os.id,
      osNumero: os.numero,
      placa: os.placa,
      evento: "saida",
    });
    console.log(`[WhatsApp] saída OS ${os.numero} enviada para ${targets.length} destinatários`);
  } catch (e) {
    console.error("[WhatsApp] erro em notifySaida:", e);
  }
}
