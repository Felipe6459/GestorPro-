// GestorPro — serviço WhatsApp por QR code (tipo WhatsApp Web, via Baileys).
// ATENÇÃO: conexão não oficial. O WhatsApp pode banir o número usado.
// Rode 24h num servidor (FadeHost para testar 1 sessão; VPS para vários revendedores).
const http = require('http');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');

const PORT = Number(process.env.PORT || 8080);
const TOKEN = process.env.SERVICE_TOKEN || '';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const AUTH_DIR = path.join(DATA_DIR, 'auth');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
const SENT_FILE = path.join(DATA_DIR, 'sent.json');
fs.mkdirSync(AUTH_DIR, { recursive: true });

let sock = null, connected = false, lastQr = null, connecting = false;
let config = { enabled: false, days: [-1, 0], hour: '09:00', dailyLimit: 30, clients: [], templates: [] };
try { config = { ...config, ...JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) }; } catch {}
let sent = {};
try { sent = JSON.parse(fs.readFileSync(SENT_FILE, 'utf8')); } catch {}
const saveJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function connect() {
  if (connecting || connected) return;
  connecting = true;
  try {
    const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = await import('@whiskeysockets/baileys');
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    sock = makeWASocket({ auth: state, printQRInTerminal: false });
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', async (u) => {
      if (u.qr) lastQr = await QRCode.toDataURL(u.qr);
      if (u.connection === 'open') { connected = true; lastQr = null; connecting = false; console.log('WhatsApp conectado'); }
      if (u.connection === 'close') {
        connected = false; connecting = false;
        const code = u.lastDisconnect?.error?.output?.statusCode;
        if (code === DisconnectReason.loggedOut) {
          console.log('Sessão deslogada. Apague a pasta data/auth e conecte de novo.');
        } else { console.log('Conexão caiu, reconectando em 5s…'); setTimeout(connect, 5000); }
      }
    });
  } catch (e) { connecting = false; console.error('Erro ao conectar:', e.message); }
}

const money = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
const fmt = v => { const p = String(v).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; };
const daysUntil = v => { const a = new Date(); a.setHours(0, 0, 0, 0); return Math.round((new Date(String(v).slice(0, 10) + 'T00:00:00') - a) / 86400000); };
function buildMessage(c, offset) {
  const t = (config.templates || []).find(x => Number(x.day_offset) === offset)
    || { message: 'Olá {nome}! Sua assinatura vence em {vencimento}. Valor: {valor}.' };
  return String(t.message).replaceAll('{nome}', c.name || '').replaceAll('{vencimento}', fmt(c.due_date))
    .replaceAll('{valor}', money(c.value)).replaceAll('{plano}', c.plan || '');
}
async function sendText(number, text) {
  if (!connected || !sock) throw new Error('WhatsApp não conectado');
  let n = String(number).replace(/\D/g, '');
  if (!n.startsWith('55')) n = '55' + n;
  await sock.sendMessage(n + '@s.whatsapp.net', { text });
}

let lastRunMinute = '';
async function scheduler() {
  const now = new Date();
  const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  const minuteKey = now.toISOString().slice(0, 10) + ' ' + hhmm;
  if (!config.enabled || hhmm !== config.hour || lastRunMinute === minuteKey) return;
  lastRunMinute = minuteKey;
  if (!connected) { console.log('Hora do disparo, mas WhatsApp desconectado.'); return; }
  const today = now.toISOString().slice(0, 10);
  let count = Object.keys(sent).filter(k => k.startsWith(today)).length;
  for (const c of config.clients || []) {
    if (count >= Number(config.dailyLimit || 30)) break;
    if (!c.whatsapp || !c.due_date) continue;
    const offset = -daysUntil(c.due_date); // -1 = vence amanhã, 0 = hoje, 1 = vencido há 1 dia
    if (!(config.days || []).map(Number).includes(offset)) continue;
    const key = `${today}:${c.id}:${offset}`;
    if (sent[key]) continue;
    try {
      await sendText(c.whatsapp, buildMessage(c, offset));
      sent[key] = new Date().toISOString(); saveJson(SENT_FILE, sent); count++;
      console.log('Cobrança enviada para', c.name);
      await sleep(8000 + Math.random() * 7000); // intervalo p/ reduzir risco de ban
    } catch (e) { console.error('Falha ao enviar para', c.name, e.message); }
  }
}
setInterval(scheduler, 30000);

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' });
  res.end(JSON.stringify(obj));
}
const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return json(res, 200, {});
  if (req.url === '/' || req.url === '/health') return json(res, 200, { ok: true, service: 'gestorpro-whatsapp-qr', connected });
  if (TOKEN && req.headers.authorization !== 'Bearer ' + TOKEN) return json(res, 401, { error: 'Token inválido' });
  let body = '';
  req.on('data', d => body += d);
  req.on('end', async () => {
    let data = {};
    try { data = body ? JSON.parse(body) : {}; } catch {}
    try {
      if (req.url === '/status') return json(res, 200, { connected, qr: lastQr });
      if (req.url === '/connect' && req.method === 'POST') { await connect(); await sleep(1500); return json(res, 200, { connected, qr: lastQr }); }
      if (req.url === '/send' && req.method === 'POST') { await sendText(data.number, data.text); return json(res, 200, { ok: true }); }
      if (req.url === '/config' && req.method === 'POST') {
        config = { ...config, enabled: !!data.enabled, days: data.days || config.days, hour: data.hour || config.hour, dailyLimit: Number(data.dailyLimit || 30), clients: data.clients || [], templates: data.templates || [] };
        saveJson(CONFIG_FILE, config);
        return json(res, 200, { ok: true, clients: config.clients.length });
      }
      if (req.url === '/config') return json(res, 200, { enabled: config.enabled, days: config.days, hour: config.hour, dailyLimit: config.dailyLimit, clients: (config.clients || []).length, connected });
      return json(res, 404, { error: 'Rota não encontrada' });
    } catch (e) { return json(res, 500, { error: e.message }); }
  });
});
server.listen(PORT, '0.0.0.0', () => console.log('Serviço WhatsApp QR na porta', PORT));
if (process.env.WHATSAPP_AUTOCONNECT !== '0') connect();
