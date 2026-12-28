import{createClient}from'https://esm.sh/@supabase/supabase-js@2';
/* Instancia unica: se este script for carregado duas vezes, a segunda
   copia nao monta nada (evita cards repetidos). */
if(window.__gpCobrarAgoraBoot){throw new Error('gpCobrarAgora ja iniciado')}
window.__gpCobrarAgoraBoot=true;
const sb=createClient('https://jbdjfmvdrwdfnuhqrprc.supabase.co','sb_publishable_3ABEFAwN_wzmSu13EyVOwQ_h5Xfmz80',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>'R$ '+Number(v||0).toFixed(2).replace('.',',');
const fmt=v=>{if(!v)return'—';const p=String(v).slice(0,10).split('-');return p[2]+'/'+p[1]+'/'+p[0]};
const days=v=>{if(!v)return null;const a=new Date();a.setHours(0,0,0,0);return Math.round((new Date(String(v).slice(0,10)+'T00:00:00')-a)/86400000)};
const DEF=[[-3,'Olá {nome}! Faltam 3 dias para sua assinatura vencer ({vencimento}). Valor: {valor}.'],[-2,'Olá {nome}! Faltam 2 dias para sua assinatura vencer ({vencimento}). Valor: {valor}.'],[-1,'Olá {nome}! Amanhã ({vencimento}) vence sua assinatura. Valor: {valor}.'],[0,'Olá {nome}! Hoje ({vencimento}) é o vencimento da sua assinatura. Valor: {valor}.'],[1,'Olá {nome}! Sua assinatura venceu ontem ({vencimento}). Valor: {valor}.'],[3,'Olá {nome}! Sua assinatura está vencida há 3 dias ({vencimento}). Valor: {valor}.']];
let clients=[],templates=[],serversById={},orgAtual=null;
const cfgKey='gpWhatsappQrConfig';
/* ============================================================
   SERVICO WHATSAPP QR — CONFIGURACAO (so o dono do painel mexe)
   Quando o servico (whatsapp-qr-service) estiver no ar, cole a
   URL dele UMA UNICA VEZ aqui embaixo e o token definido nele.
   O usuario final NAO ve esses campos: ele so escaneia o QR.
   Ex.: const SERVICO_WHATSAPP_URL='https://meu-app.fadehost.app';
   ============================================================ */
const SERVICO_WHATSAPP_URL='https://gestorpro-whatsapp.fadehost.app';
const SERVICO_WHATSAPP_TOKEN='';
const loadCfg=()=>{try{return JSON.parse(localStorage.getItem(cfgKey))||{}}catch{return{}}};
function msg(c){const d=days(c.due_date);const o=d<=-3?3:d===-1?1:d===0?0:d===1?-1:d===2?-2:-3;const t=templates.find(x=>Number(x.day_offset)===o)||templates.find(x=>Number(x.day_offset)===0);const m=t?String(t.message):(DEF.find(x=>x[0]===o)||DEF[3])[1];return m.replaceAll('{nome}',c.name||'').replaceAll('{vencimento}',fmt(c.due_date)).replaceAll('{valor}',money(c.value)).replaceAll('{plano}',c.plan||'')}
function waHref(c){let n=String(c.whatsapp||'').replace(/\D/g,'');if(!n)return'';if(!n.startsWith('55'))n='55'+n;return'https://wa.me/'+n+'?text='+encodeURIComponent(msg(c))}
function style(){if($('gpCobrarStyle'))return;const s=document.createElement('style');s.id='gpCobrarStyle';s.textContent=`
.gp-cobrar{margin:18px 0;padding:20px;border-radius:20px;background:linear-gradient(145deg,rgba(34,197,94,.14),rgba(139,92,246,.12));border:1px solid rgba(74,222,128,.45);box-shadow:0 0 24px rgba(34,197,94,.18);color:#fff}
.gp-cobrar h3{margin:0 0 4px;font-size:22px}.gp-cobrar p{margin:0 0 14px;opacity:.8}
.gp-cobrar-grupo{margin:12px 0}.gp-cobrar-grupo b{color:#4ade80}
.gp-cobrar-row{display:flex;align-items:center;gap:10px;justify-content:space-between;padding:10px 12px;margin:8px 0;border-radius:14px;background:rgba(0,0,0,.28)}
.gp-cobrar-btn{background:#22c55e;color:#04150a;font-weight:800;border:0;border-radius:999px;padding:10px 16px;cursor:pointer;white-space:nowrap}
.gp-qr{margin:18px 0;padding:20px;border-radius:20px;background:rgba(20,16,48,.92);border:1px solid rgba(139,92,246,.55);color:#fff}
.gp-qr label{display:block;margin:12px 0 4px;font-weight:700}.gp-qr input[type=text],.gp-qr input[type=password],.gp-qr input[type=time],.gp-qr input[type=number]{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #554b8a;background:#0d0b26;color:#fff}
.gp-qr .dias{display:flex;flex-wrap:wrap;gap:8px}.gp-qr .dias label{margin:0;padding:9px 12px;border:1px solid #554b8a;border-radius:999px;font-weight:600}
.gp-qr button{background:linear-gradient(90deg,#8b5cf6,#06b6d4);color:#fff;font-weight:800;border:0;border-radius:999px;padding:12px 18px;margin:14px 8px 0 0;cursor:pointer}
.gp-qr .aviso{margin-top:14px;padding:12px;border-radius:12px;background:rgba(59,130,246,.12);border:1px solid rgba(96,165,250,.45);color:#dbeafe;line-height:1.5}
.gp-qr-config-btn{display:block;width:100%;margin:14px 0 4px!important;padding:16px!important;font-size:17px;text-align:center;background:linear-gradient(90deg,#f59e0b,#f97316)!important;color:#1a1000!important}.gp-qr-campos{margin-top:10px;padding:14px;border-radius:14px;border:1px dashed rgba(245,158,11,.7);background:rgba(245,158,11,.08)}
#gpQrImg{max-width:280px;width:100%;background:#fff;padding:10px;border-radius:16px;margin-top:14px;display:none}`;document.head.appendChild(s)}
function row(c,label){const href=waHref(c);return`<div class="gp-cobrar-row"><span><b>${esc(c.name)}</b><br><small>${label} · ${fmt(c.due_date)} · ${money(c.value)}</small></span>${href?`<a href="${href}" target="_blank" rel="noopener"><button class="gp-cobrar-btn" type="button">💬 Cobrar</button></a>`:'<small>sem WhatsApp</small>'}</div>`}
/* ===== Instancia unica dos cards =====
   Antes, enquanto o card esperava o Dashboard moderno carregar para se
   ancorar, ele ainda nao estava na pagina; o observador via "sem card" e
   mandava montar outro. Cada tentativa criava um card novo e depois todos
   apareciam repetidos. Agora: um unico elemento guardado em memoria,
   reaproveitado sempre; duplicados sao removidos; conteudo so e
   reescrito quando os dados mudam. */
let cardEl=null,qrEl=null,montando=false,retryTimer=null,ultimaAssinatura='';
function removerDuplicados(seletor,manter){
 document.querySelectorAll(seletor).forEach(el=>{if(el!==manter)el.remove()});
}
function garantirCard(){
 if(!cardEl){
  cardEl=document.querySelector('#gpCobrarAgora')||document.createElement('div');
  cardEl.id='gpCobrarAgora';cardEl.className='gp-cobrar';
  if(!cardEl.innerHTML)cardEl.innerHTML='<h3>💰 Cobrar agora</h3><p>Carregando vencimentos…</p>';
 }
 removerDuplicados('#gpCobrarAgora,.gp-cobrar',cardEl);
 return cardEl;
}
function garantirQr(){
 if(!qrEl){
  qrEl=document.querySelector('#gpWhatsappQr')||document.createElement('div');
  qrEl.id='gpWhatsappQr';qrEl.className='gp-qr';
 }
 removerDuplicados('#gpWhatsappQr,.gp-qr',qrEl);
 return qrEl;
}
function posicionar(){
 /* Cobrar agora fica na Dashboard (slot apos os graficos);
    o card do WhatsApp QR mora na aba WhatsApp. */
 const card=garantirCard(),box=garantirQr();
 const slot=$('gpSlotCobrar');
 if(slot){
  if(card.parentElement!==slot)slot.appendChild(card);
 }else if(!card.isConnected){
  return false; /* Dashboard ainda carregando: espera, sem criar outro */
 }
 let abaWa=document.querySelector('section#whatsapp');
 if(!abaWa){abaWa=document.createElement('section');abaWa.id='whatsapp';abaWa.className='view';const w=document.querySelector('.wrap');if(w)w.appendChild(abaWa)}
 if(box.parentElement!==abaWa)abaWa.appendChild(box);
 return true;
}
function agendarPosicao(){
 if(retryTimer)return; /* um unico temporizador de espera */
 let tentativas=0;
 retryTimer=setInterval(()=>{
  if(posicionar()||++tentativas>60){
   clearInterval(retryTimer);retryTimer=null;
   if(cardEl&&!cardEl.isConnected){const dash=$('dash');if(dash)dash.appendChild(cardEl)}
  }
 },150);
}
function render(){
 if(montando)return;montando=true;
 try{
  style();const dash=$('dash');if(!dash)return;
  const card=garantirCard();
  renderQr();
  if(!posicionar())agendarPosicao();
  const hoje=clients.filter(c=>days(c.due_date)===0),amanha=clients.filter(c=>days(c.due_date)===1),vencidos=clients.filter(c=>days(c.due_date)<0).sort((a,b)=>days(a.due_date)-days(b.due_date));
  const assinatura=JSON.stringify([hoje,amanha,vencidos].map(g=>g.map(c=>[c.id,c.name,c.due_date,c.value,c.whatsapp])));
  if(assinatura===ultimaAssinatura&&card.dataset.pronto)return; /* nada mudou: nao reescreve */
  ultimaAssinatura=assinatura;card.dataset.pronto='1';
  card.innerHTML=`<h3>💰 Cobrar agora</h3><p>Um toque abre o WhatsApp com a mensagem pronta.</p>
 ${hoje.length?`<div class="gp-cobrar-grupo"><b>Vence hoje (${hoje.length})</b>${hoje.map(c=>row(c,'Hoje')).join('')}</div>`:''}
 ${amanha.length?`<div class="gp-cobrar-grupo"><b>Vence amanhã (${amanha.length})</b>${amanha.map(c=>row(c,'Amanhã')).join('')}</div>`:''}
 ${vencidos.length?`<div class="gp-cobrar-grupo"><b>Vencidos (${vencidos.length})</b>${vencidos.slice(0,20).map(c=>row(c,'Vencido há '+Math.abs(days(c.due_date))+' dia(s)')).join('')}</div>`:''}
 ${!hoje.length&&!amanha.length&&!vencidos.length?'<p>Tudo em dia por aqui 🎉</p>':''}`;
 }finally{montando=false}
}
function renderQr(){
 const box=garantirQr();const cfg=loadCfg();
 if(box.dataset.pronto)return; /* monta uma vez so; nao apaga o que o usuario digitou */
 box.dataset.pronto='1';
 box.innerHTML=`<h3>📱 WhatsApp por QR code</h3><p>Conecte escaneando o QR, igual ao WhatsApp Web, e ligue a cobrança automática se quiser.</p>
 <button id="gpQrConfigBtn" class="gp-qr-config-btn" type="button">⚙️ Configurar conexão (URL e token)</button>
 <div id="gpQrCampos" class="gp-qr-campos" style="display:${(cfg.token||SERVICO_WHATSAPP_TOKEN)?'none':'block'}">
 <label>Endereço do serviço (URL)</label><input id="gpQrUrl" type="text" placeholder="https://gestorpro-whatsapp.fadehost.app" value="${esc(cfg.url||SERVICO_WHATSAPP_URL)}">
 <label>Token (senha do serviço)</label><input id="gpQrToken" type="password" placeholder="Cole aqui o token" value="${esc(cfg.token||SERVICO_WHATSAPP_TOKEN)}">
 <p style="margin:8px 0 0;opacity:.85">A URL já vem preenchida. Cole o token e toque em <b>Salvar</b> abaixo.</p>
 </div>
 <button id="gpQrConnect" type="button">Conectar / mostrar QR</button><button id="gpQrStatusBtn" type="button">Ver status</button>
 <div id="gpQrStatus" style="margin-top:10px"></div><img id="gpQrImg" alt="QR code do WhatsApp">
 <label>Número para teste (com DDD)</label><input id="gpQrTestNumber" type="tel" inputmode="numeric" placeholder="Ex.: 82999998888" value="${esc(cfg.testNumber||'')}">
 <button id="gpQrTestBtn" type="button">📨 Enviar mensagem de teste</button>
 <div id="gpQrTestStatus" style="margin-top:8px"></div>
 <label><input id="gpQrEnabled" type="checkbox" ${cfg.enabled?'checked':''}> Ligar cobrança automática</label>
 <label>Dias de disparo</label><div class="dias">${[[-3,'3 dias antes'],[-2,'2 dias antes'],[-1,'1 dia antes'],[0,'No dia'],[1,'1 dia vencido'],[3,'3 dias vencido']].map(([v,l])=>`<label><input type="checkbox" class="gpQrDay" value="${v}" ${(cfg.days||[-1,0]).includes(v)?'checked':''}> ${l}</label>`).join('')}</div>
 <label>Hora do disparo</label><input id="gpQrHour" type="time" value="${esc(cfg.hour||'09:00')}">
 <label>Limite de mensagens por dia</label><input id="gpQrLimit" type="number" min="1" max="200" value="${Number(cfg.dailyLimit||30)}">
 <button id="gpQrSave" type="button">Salvar</button>
 <div class="aviso">💬 <b>Conexão pelo seu WhatsApp:</b> as mensagens saem do seu número, igual ao WhatsApp Web. Use com moderação e limite baixo para manter sua conta segura. A lista de clientes (com servidor e lista M3U) é atualizada no bot quando você abre o painel, salva um cliente ou salva aqui.</div>`;
 box.querySelector('#gpQrConfigBtn').onclick=()=>{const c=$('gpQrCampos');c.style.display=c.style.display==='none'?'block':'none'};box.querySelector('#gpQrConnect').onclick=()=>qrAction('connect');box.querySelector('#gpQrStatusBtn').onclick=()=>qrAction('status');box.querySelector('#gpQrSave').onclick=saveCfg;box.querySelector('#gpQrTestBtn').onclick=sendTest;
}
function currentCfg(){const salvo=loadCfg();if(!$('gpQrUrl'))return{url:String(salvo.url||SERVICO_WHATSAPP_URL).trim().replace(/\/$/,''),token:String(salvo.token||SERVICO_WHATSAPP_TOKEN).trim(),enabled:!!salvo.enabled,days:salvo.days||[-1,0],hour:salvo.hour||'09:00',dailyLimit:Number(salvo.dailyLimit||30),testNumber:String(salvo.testNumber||'').replace(/\D/g,'')};return{url:$('gpQrUrl').value.trim().replace(/\/$/,''),token:$('gpQrToken').value.trim(),enabled:$('gpQrEnabled').checked,days:[...document.querySelectorAll('.gpQrDay:checked')].map(x=>Number(x.value)),hour:$('gpQrHour').value||'09:00',dailyLimit:Number($('gpQrLimit').value||30),testNumber:$('gpQrTestNumber').value.replace(/\D/g,'')}}
async function api(path,opts={},cfg=currentCfg()){if(!cfg.token)throw new Error('Falta colar o token nas configurações da conexão.');if(!cfg.url)throw new Error('Falta preencher a URL nas configurações da conexão.');const r=await fetch(cfg.url+path,{...opts,headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.token,...(opts.headers||{})}});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('Erro '+r.status));return j}
/* ===== Sincronizacao com o bot (cobrança + atendimento) =====
   O bot reconhece o cliente pelo WhatsApp usando esta lista. Por isso
   ela vai completa: status, nome do servidor e a lista M3U exata
   salva no cadastro (history.m3u) — e e reenviada ao abrir o painel
   e logo depois de salvar/renovar/excluir cliente ou servidor, sem
   precisar salvar a configuracao do WhatsApp de novo. */
function clientsPayload(){return clients.map(c=>({id:c.id,name:c.name,whatsapp:c.whatsapp,value:c.value,plan:c.plan,screens:c.screens,due_date:c.due_date,status:c.status||'',server_name:(serversById[c.server_id]||{}).name||'',m3u:(c.history&&typeof c.history==='object'&&!Array.isArray(c.history)&&typeof c.history.m3u==='string')?c.history.m3u:''}))}
function templatesPayload(){return templates.length?templates:DEF.map(([day_offset,message])=>({day_offset,message}))}
async function recarregarClientes(){
 if(!orgAtual){const{data:{user}}=await sb.auth.getUser();if(!user)return false;const{data:p}=await sb.from('profiles').select('organization_id').eq('id',user.id).maybeSingle();orgAtual=p?.organization_id;if(!orgAtual)return false}
 const[a,sv,t]=await Promise.all([
  sb.from('clients').select('id,name,whatsapp,value,plan,screens,due_date,status,server_id,history').eq('organization_id',orgAtual),
  sb.from('servers').select('id,name').eq('organization_id',orgAtual),
  sb.from('whatsapp_templates').select('day_offset,message').eq('organization_id',orgAtual)]);
 if(a.error)throw a.error;
 clients=a.data||[];serversById=Object.fromEntries((sv.data||[]).map(x=>[x.id,x]));templates=t.data||[];
 return true;
}
let sincronizandoBot=false,syncBotPendente=false;
async function sincronizarBot(){
 const salvo=loadCfg();
 const cfg={url:String(salvo.url||SERVICO_WHATSAPP_URL).trim().replace(/\/$/,''),token:String(salvo.token||SERVICO_WHATSAPP_TOKEN).trim()};
 if(!cfg.token||!cfg.url)return false; /* sem token neste aparelho: nada a sincronizar */
 if(sincronizandoBot){syncBotPendente=true;return false}
 sincronizandoBot=true;
 try{
  if(!await recarregarClientes())return false;
  render();
  /* Preserva liga/desliga, dias, hora e limite que ja estao no
     servidor: a sincronizacao automatica so atualiza os clientes,
     nunca muda a cobranca por conta propria. */
  let servidor=null;try{servidor=await api('/config',{},cfg)}catch{}
  const base=(servidor&&typeof servidor==='object')?servidor:salvo;
  await api('/config',{method:'POST',body:JSON.stringify({enabled:!!base.enabled,days:base.days||salvo.days||[-1,0],hour:base.hour||salvo.hour||'09:00',dailyLimit:Number(base.dailyLimit||salvo.dailyLimit||30),clients:clientsPayload(),templates:templatesPayload()})},cfg);
  return true;
 }finally{sincronizandoBot=false;if(syncBotPendente){syncBotPendente=false;agendarSyncBot()}}
}
let syncBotTimer=null;
function agendarSyncBot(){if(syncBotTimer)clearTimeout(syncBotTimer);syncBotTimer=setTimeout(()=>{syncBotTimer=null;sincronizarBot().catch(e=>console.warn('[Bot sync]',e))},1500)}
window.__gpSincronizarBot=sincronizarBot;
/* Salvar/renovar/excluir cliente (ou servidor) grava na tabela do
   Supabase: logo depois de uma gravacao que deu certo, manda a lista
   nova p/ o bot. Leitura (GET) nao dispara nada. */
if(!window.__gpBotSyncFetch){
 window.__gpBotSyncFetch=true;
 const fetchOriginal=window.fetch.bind(window);
 window.fetch=async(...args)=>{
  const resp=await fetchOriginal(...args);
  try{
   const req=args[0];
   const url=typeof req==='string'?req:((req&&req.url)||'');
   const method=String((args[1]&&args[1].method)||(req&&req.method)||'GET').toUpperCase();
   if(resp&&resp.ok&&['POST','PATCH','PUT','DELETE'].includes(method)&&/\/rest\/v1\/(clients|servers)(\?|$)/.test(url))agendarSyncBot();
  }catch{}
  return resp;
 };
}
let qrPollId=0;
async function qrAction(kind){const st=$('gpQrStatus');const img=$('gpQrImg');const meu=++qrPollId;st.textContent='Consultando serviço…';try{let j=await api(kind==='connect'?'/connect':'/status',{method:kind==='connect'?'POST':'GET'});for(let i=0;i<90&&meu===qrPollId;i++){if(j.connected){st.textContent='✅ WhatsApp conectado.';img.style.display='none';return}if(j.qr){if(img.src!==j.qr)img.src=j.qr;img.style.display='block';st.textContent='📷 Escaneie o QR abaixo no WhatsApp (Aparelhos conectados → Conectar aparelho). Ele se renova sozinho.'}else{img.style.display='none';st.textContent='⏳ Gerando o QR code… aguarde alguns segundos.'}await new Promise(r=>setTimeout(r,2000));if(meu!==qrPollId)return;j=await api('/status');if(i>0&&i%15===0&&!j.qr&&!j.connected)j=await api('/connect',{method:'POST'})}if(meu===qrPollId)st.textContent='⏳ Ainda aguardando. Toque em Conectar / mostrar QR de novo.'}catch(e){if(meu===qrPollId)st.textContent='❌ '+e.message+(e.message.includes('token')?' Toque no botão laranja ⚙️ Configurar conexão, cole o token e salve.':' Tente de novo em alguns instantes.')}}
async function sendTest(){const st=$('gpQrTestStatus');const btn=$('gpQrTestBtn');const number=$('gpQrTestNumber').value.replace(/\D/g,'');if(number.length<10||number.length>13){st.textContent='❌ Digite o número com DDD, ex.: 82999998888.';return}btn.disabled=true;st.textContent='📨 Enviando mensagem de teste…';try{const r=await api('/send',{method:'POST',body:JSON.stringify({number,text:'✅ Mensagem de teste do GestorPro. Se você recebeu esta mensagem, o WhatsApp do painel está funcionando!'})});const cfg=currentCfg();localStorage.setItem(cfgKey,JSON.stringify(cfg));st.textContent='✅ Mensagem de teste enviada para '+(r.jid?('+'+r.jid.split('@')[0]):number)+'! Confira seu WhatsApp.'}catch(e){st.textContent='❌ '+e.message+(e.message.includes('token')?' Toque no botão laranja ⚙️ Configurar conexão, cole o token e salve.':e.message.includes('não conectado')?' Conecte escaneando o QR primeiro.':' Tente de novo em alguns instantes.')}finally{btn.disabled=false}}
async function saveCfg(){const cfg=currentCfg();localStorage.setItem(cfgKey,JSON.stringify(cfg));const st=$('gpQrStatus');try{await recarregarClientes();await api('/config',{method:'POST',body:JSON.stringify({enabled:cfg.enabled,days:cfg.days,hour:cfg.hour,dailyLimit:cfg.dailyLimit,clients:clientsPayload(),templates:templatesPayload()})});st.textContent='✅ Salvo.'}catch(e){st.textContent='⚠️ Preferências salvas neste aparelho. A conexão será ativada quando o serviço estiver no ar.'}}
async function load(){try{if(!await recarregarClientes())return;render();const cfg=loadCfg();if((cfg.url||SERVICO_WHATSAPP_URL)&&cfg.token){/* atualiza lista no bot ao abrir o painel (mesmo com a cobranca desligada: o atendimento usa a lista) */setTimeout(()=>{sincronizarBot().catch(e=>console.warn('[Bot sync]',e))},800)}}catch(e){console.warn('[Cobrar agora]',e)}}
let observando=false;
function boot(){
 load();
 if(observando)return;observando=true;
 let pendente=null;
 new MutationObserver(muts=>{
  /* ignora o que acontece dentro dos proprios cards */
  const relevante=muts.some(m=>!(m.target.closest&&m.target.closest('#gpCobrarAgora,#gpWhatsappQr')));
  if(!relevante||pendente)return;
  pendente=setTimeout(()=>{
   pendente=null;
   const cards=document.querySelectorAll('#gpCobrarAgora,.gp-cobrar');
   const qrs=document.querySelectorAll('#gpWhatsappQr,.gp-qr');
   /* so age se sumiu, duplicou ou saiu do lugar */
   if($('dash')&&(cards.length!==1||qrs.length!==1||!cardEl||!cardEl.isConnected||!qrEl||!qrEl.isConnected))render();
   else if(cardEl&&qrEl&&(!qrEl.isConnected||qrEl.parentElement!==$('whatsapp')||($('gpSlotCobrar')&&cardEl.parentElement!==$('gpSlotCobrar'))))posicionar();
  },200);
 }).observe(document.body,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
