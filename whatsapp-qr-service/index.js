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

const log = (...a) => console.log(new Date().toISOString(), ...a);
const logErr = (...a) => console.error(new Date().toISOString(), ...a);

// ---------- estado da conexão ----------
let sock = null;
let connected = false;
let lastQr = null;          // data URL da imagem do QR
let lastQrAt = 0;           // quando o QR atual foi gerado
let state = 'parado';       // parado | conectando | aguardando-qr | conectado | reconectando
let lastError = null;
let attempts = 0;
let generation = 0;         // invalida eventos de sockets antigos
let connectingSince = 0;
let reconnectTimer = null;

let config = { enabled: false, days: [-1, 0], hour: '09:00', dailyLimit: 30, clients: [], templates: [] };
try { config = { ...config, ...JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) }; } catch {}
let sent = {};
try { sent = JSON.parse(fs.readFileSync(SENT_FILE, 'utf8')); } catch {}
const saveJson = (f, v) => { try { fs.writeFileSync(f, JSON.stringify(v, null, 2)); } catch (e) { logErr('Falha ao salvar', f, e.message); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

process.on('unhandledRejection', e => logErr('unhandledRejection:', e && e.message || e));
process.on('uncaughtException', e => logErr('uncaughtException:', e && e.message || e));

// Sessão corrompida (ex.: app dormiu no meio da gravação) trava o pareamento
// para sempre. Se creds.json não for JSON válido com os campos mínimos,
// arquiva a pasta e começa uma sessão nova (gera QR de novo).
function validateAuthDir() {
  const credsFile = path.join(AUTH_DIR, 'creds.json');
  if (!fs.existsSync(credsFile)) return;
  try {
    const creds = JSON.parse(fs.readFileSync(credsFile, 'utf8'));
    if (!creds || typeof creds !== 'object' || !creds.noiseKey || !creds.signedIdentityKey) {
      throw new Error('creds.json sem campos mínimos');
    }
  } catch (e) {
    const backup = AUTH_DIR + '-corrompida-' + Date.now();
    logErr('Sessão inválida (' + e.message + '). Arquivando em', backup, 'e começando do zero.');
    try { fs.renameSync(AUTH_DIR, backup); } catch { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); }
    fs.mkdirSync(AUTH_DIR, { recursive: true });
  }
}

function clearAuthDir(reason) {
  log('Limpando sessão (' + reason + ') para gerar um QR novo.');
  try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch (e) { logErr('Falha ao limpar sessão:', e.message); }
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  lastQr = null; lastQrAt = 0;
}

function stopSocket() {
  generation++; // eventos do socket antigo passam a ser ignorados
  if (sock) {
    try { sock.ev.removeAllListeners(); } catch {}
    try { sock.ws && sock.ws.close(); } catch {}
    try { sock.end && sock.end(undefined); } catch {}
    sock = null;
  }
  connected = false;
}

function scheduleReconnect(delayMs, reason) {
  if (reconnectTimer) return;
  state = 'reconectando';
  log('Reconectando em ' + Math.round(delayMs / 1000) + 's (' + reason + ')…');
  reconnectTimer = setTimeout(() => { reconnectTimer = null; connect(); }, delayMs);
  if (reconnectTimer.unref) reconnectTimer.unref();
}

const backoffMs = () => Math.min(30000, 2000 * Math.pow(2, Math.min(attempts, 4))); // 2s,4s,8s,16s,30s

async function connect() {
  if (connected) return;
  if (state === 'conectando' || state === 'aguardando-qr') return; // já há tentativa viva; watchdog destrava
  state = 'conectando';
  connectingSince = Date.now();
  attempts++;
  const gen = ++generation;
  try {
    validateAuthDir();
    const baileys = await import('@whiskeysockets/baileys');
    const makeWASocket = baileys.default;
    const { useMultiFileAuthState, DisconnectReason, fetchLatestWaWebVersion, Browsers, makeCacheableSignalKeyStore } = baileys;
    const pino = (await import('pino')).default;
    const logger = pino({ level: process.env.LOG_LEVEL || 'warn' });

    // Versão atual do WhatsApp Web: versão velha faz o servidor recusar a
    // conexão (405) e nenhum QR é gerado. Se a busca falhar, segue sem versão.
    let version;
    try {
      const v = await Promise.race([
        fetchLatestWaWebVersion(),
        sleep(8000).then(() => { throw new Error('timeout'); }),
      ]);
      version = v && v.version;
      log('Versão do WhatsApp Web:', JSON.stringify(version), v && v.isLatest ? '(atual)' : '');
    } catch (e) { logErr('Não consegui buscar a versão do WhatsApp Web:', e.message, '— seguindo com a padrão da biblioteca.'); }

    const { state: authState, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    if (gen !== generation) return; // outra tentativa assumiu
    sock = makeWASocket({
      auth: { creds: authState.creds, keys: makeCacheableSignalKeyStore(authState.keys, logger) },
      version,
      logger,
      printQRInTerminal: false,
      browser: Browsers.ubuntu('Chrome'),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      connectTimeoutMs: 30000,
      qrTimeout: 60000,
      keepAliveIntervalMs: 25000,
      retryRequestDelayMs: 250,
      generateHighQualityLinkPreview: false,
    });
    log('Tentativa de conexão #' + attempts + ' iniciada. Aguardando QR ou sessão salva…');
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', async (u) => {
      if (gen !== generation) return; // socket antigo
      if (u.qr) {
        try {
          lastQr = await QRCode.toDataURL(u.qr, { width: 320, margin: 2 });
          lastQrAt = Date.now();
          state = 'aguardando-qr';
          lastError = null;
          log('QR code gerado — aguardando escaneamento.');
        } catch (e) { logErr('Falha ao gerar imagem do QR:', e.message); }
      }
      if (u.connection === 'connecting') log('Conectando ao WhatsApp…');
      if (u.connection === 'open') {
        connected = true; lastQr = null; lastQrAt = 0; attempts = 0; lastError = null;
        state = 'conectado';
        log('✅ WhatsApp conectado.');
      }
      if (u.connection === 'close') {
        const err = u.lastDisconnect && u.lastDisconnect.error;
        const code = err && err.output && err.output.statusCode;
        connected = false; lastQr = null; lastQrAt = 0;
        lastError = 'Conexão fechada' + (code ? ' (código ' + code + ')' : '') + (err && err.message ? ': ' + err.message : '');
        logErr(lastError);
        stopSocketKeepGeneration(gen);
        if (code === DisconnectReason.loggedOut || code === 401) {
          // Sessão encerrada no celular: sem limpar, nunca gera QR novo.
          clearAuthDir('sessão deslogada');
          attempts = 0;
          scheduleReconnect(2000, 'sessão nova após logout');
        } else if (code === DisconnectReason.restartRequired || code === 515) {
          scheduleReconnect(1000, 'reinício pedido pelo WhatsApp');
        } else if (code === 403) {
          lastError = 'WhatsApp recusou a conexão (403). Pode ser bloqueio temporário do número/IP; tentando de novo em 60s.';
          logErr(lastError);
          scheduleReconnect(60000, 'recusa 403');
        } else {
          scheduleReconnect(backoffMs(), 'queda de conexão');
        }
      }
    });
  } catch (e) {
    if (gen !== generation) return;
    lastError = 'Erro ao conectar: ' + e.message;
    logErr(lastError);
    state = 'reconectando';
    scheduleReconnect(backoffMs(), 'erro ao iniciar');
  }
}

// Fecha o socket sem invalidar a geração atual (usado no evento close).
function stopSocketKeepGeneration(gen) {
  if (sock) {
    try { sock.ev.removeAllListeners(); } catch {}
    try { sock.ws && sock.ws.close(); } catch {}
    sock = null;
  }
  if (gen === generation) generation++;
  connected = false;
  if (state !== 'reconectando') state = 'parado';
}

// Watchdog: se ficar "conectando" sem QR e sem abrir, ou com QR velho que
// nunca renova, mata o socket e tenta de novo. Era isso que deixava a tela
// eternamente em "Gerando o QR code…".
setInterval(() => {
  if (connected || process.env.WHATSAPP_AUTOCONNECT === '0') return;
  const now = Date.now();
  const stuckConnecting = (state === 'conectando') && now - connectingSince > 50000;
  const staleQr = (state === 'aguardando-qr') && lastQrAt && now - lastQrAt > 90000;
  const idle = (state === 'parado') && !reconnectTimer;
  if (stuckConnecting || staleQr || idle) {
    logErr('Watchdog: ' + (stuckConnecting ? 'preso conectando sem QR' : staleQr ? 'QR velho sem renovar' : 'parado sem reconexão') + ' — reiniciando a conexão.');
    lastError = 'Conexão travou e foi reiniciada automaticamente.';
    stopSocket();
    lastQr = null; lastQrAt = 0;
    state = 'parado';
    scheduleReconnect(1000, 'watchdog');
  }
}, 10000);

const money = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
const fmt = v => { const p = String(v).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; };
// O horário programado no painel é SEMPRE o de Brasília (America/Sao_Paulo),
// independente do fuso do servidor (a FadeHost roda em UTC: sem isto, 09:00
// programado disparava às 06:00 de Brasília).
const TZ = 'America/Sao_Paulo';
function nowInSaoPaulo(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hhmm: `${p.hour}:${p.minute}` };
}
const daysUntil = v => {
  const today = nowInSaoPaulo().date;
  return Math.round((Date.parse(String(v).slice(0, 10) + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
};
function buildMessage(c, offset) {
  const t = (config.templates || []).find(x => Number(x.day_offset) === offset)
    || { message: 'Olá {nome}! Sua assinatura vence em {vencimento}. Valor: {valor}.' };
  return String(t.message).replaceAll('{nome}', c.name || '').replaceAll('{vencimento}', fmt(c.due_date))
    .replaceAll('{valor}', money(c.value)).replaceAll('{plano}', c.plan || '');
}
// Resolve o JID real do número no WhatsApp. No Brasil, muitos números antigos
// estão registrados SEM o nono dígito (55 + DDD + 8 dígitos): enviar para o
// JID com o 9 a mais "aceita" no sendMessage mas a mensagem nunca chega.
// Por isso testamos as duas formas no onWhatsApp e usamos o JID que existir.
async function resolveJid(number) {
  let n = String(number || '').replace(/\D/g, '');
  if (!n.startsWith('55')) n = '55' + n;
  const candidatos = [n];
  if (n.length === 13 && n[4] === '9') candidatos.push(n.slice(0, 4) + n.slice(5)); // sem o nono dígito
  if (n.length === 12) candidatos.push(n.slice(0, 4) + '9' + n.slice(4));            // com o nono dígito
  let resultados = [];
  try { resultados = await sock.onWhatsApp(...candidatos) || []; }
  catch (e) { logErr('onWhatsApp falhou para', n, '-', e.message); }
  const achado = resultados.find(r => r && r.exists && r.jid);
  if (achado) return achado.jid;
  throw new Error('Esse número não tem WhatsApp (ou está incorreto). Confira o DDD e o número.');
}
async function sendText(number, text) {
  if (!connected || !sock) throw new Error('WhatsApp não conectado');
  const jid = await resolveJid(number);
  const msg = await sock.sendMessage(jid, { text });
  const id = msg && msg.key && msg.key.id;
  if (!id) throw new Error('O WhatsApp não confirmou o envio. Tente de novo em alguns instantes.');
  log('Mensagem enviada para', jid, '- id', id);
  return { jid, id };
}

let lastRunMinute = '';
async function scheduler() {
  const { date: today, hhmm } = nowInSaoPaulo();
  const minuteKey = today + ' ' + hhmm;
  if (!config.enabled || hhmm !== config.hour || lastRunMinute === minuteKey) return;
  lastRunMinute = minuteKey;
  if (!connected) { log('Hora do disparo (' + hhmm + ' Brasília), mas WhatsApp desconectado.'); return; }
  log('Disparo da cobrança automática às ' + hhmm + ' (Brasília).');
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
      log('Cobrança enviada para', c.name);
      await sleep(8000 + Math.random() * 7000); // intervalo p/ reduzir risco de ban
    } catch (e) { logErr('Falha ao enviar para', c.name, e.message); }
  }
}
setInterval(scheduler, 30000);

function statusObj() {
  return {
    connected,
    qr: connected ? null : lastQr,
    state,
    lastError,
    attempts,
    qrAgeSeconds: lastQrAt ? Math.round((Date.now() - lastQrAt) / 1000) : null,
    timezone: TZ,
    nowSaoPaulo: nowInSaoPaulo(),
  };
}

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' });
  res.end(JSON.stringify(obj));
}
const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return json(res, 200, {});
  const url = String(req.url || '').split('?')[0];
  if (url === '/' || url === '/health') return json(res, 200, { ok: true, service: 'gestorpro-whatsapp-qr', connected, state, lastError, timezone: TZ, nowSaoPaulo: nowInSaoPaulo() });
  if (TOKEN && req.headers.authorization !== 'Bearer ' + TOKEN) return json(res, 401, { error: 'Token inválido' });
  let body = '';
  req.on('data', d => body += d);
  req.on('end', async () => {
    let data = {};
    try { data = body ? JSON.parse(body) : {}; } catch {}
    try {
      if (url === '/status') {
        // Se estiver parado sem reconexão agendada, acorda a conexão.
        if (!connected && state === 'parado' && !reconnectTimer) connect();
        return json(res, 200, statusObj());
      }
      if (url === '/connect' && req.method === 'POST') {
        if (!connected) {
          const stuck = (state === 'conectando' && Date.now() - connectingSince > 20000) || (state === 'aguardando-qr' && !lastQr);
          if (stuck) { logErr('/connect: conexão travada, reiniciando.'); stopSocket(); state = 'parado'; }
          if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; state = 'parado'; }
          connect();
          // Espera um pouco pelo QR para responder já com ele, se der.
          for (let i = 0; i < 24 && !connected && !lastQr; i++) await sleep(500);
        }
        return json(res, 200, statusObj());
      }
      if (url === '/reset' && req.method === 'POST') {
        // Apaga a sessão e gera um QR novo (útil se deslogou no celular).
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
        stopSocket();
        clearAuthDir('reset pedido pelo painel');
        attempts = 0; state = 'parado'; lastError = null;
        connect();
        for (let i = 0; i < 24 && !connected && !lastQr; i++) await sleep(500);
        return json(res, 200, statusObj());
      }
      if (url === '/send' && req.method === 'POST') { const r = await sendText(data.number, data.text); return json(res, 200, { ok: true, jid: r.jid, id: r.id }); }
      if (url === '/config' && req.method === 'POST') {
        config = { ...config, enabled: !!data.enabled, days: data.days || config.days, hour: data.hour || config.hour, dailyLimit: Number(data.dailyLimit || 30), clients: data.clients || [], templates: data.templates || [] };
        saveJson(CONFIG_FILE, config);
        return json(res, 200, { ok: true, clients: config.clients.length });
      }
      if (url === '/config') return json(res, 200, { enabled: config.enabled, days: config.days, hour: config.hour, dailyLimit: config.dailyLimit, clients: (config.clients || []).length, connected });
      return json(res, 404, { error: 'Rota não encontrada' });
    } catch (e) { return json(res, 500, { error: e.message }); }
  });
});
server.listen(PORT, '0.0.0.0', () => log('Serviço WhatsApp QR na porta', PORT));
if (process.env.WHATSAPP_AUTOCONNECT !== '0') connect();
else log('WHATSAPP_AUTOCONNECT=0: subindo só o HTTP, sem conectar no WhatsApp.');
