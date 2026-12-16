import{createClient}from'https://esm.sh/@supabase/supabase-js@2';
/* Recuperar clientes antigos: envio manual, quando o Felipe quiser,
   para quem esta vencido ha muito tempo. Sem link de pagamento.
   Nao mexe na cobranca automatica nem no servidor: usa o mesmo
   servico WhatsApp QR ja configurado no painel (URL/token salvos). */
if(window.__gpRecuperarBoot){throw new Error('gpRecuperar ja iniciado')}
window.__gpRecuperarBoot=true;
const sb=createClient('https://jbdjfmvdrwdfnuhqrprc.supabase.co','sb_publishable_3ABEFAwN_wzmSu13EyVOwQ_h5Xfmz80',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>'R$ '+Number(v||0).toFixed(2).replace('.',',');
const fmt=v=>{if(!v)return'—';const p=String(v).slice(0,10).split('-');return p[2]+'/'+p[1]+'/'+p[0]};
const diasVencido=v=>{if(!v)return null;const a=new Date();a.setHours(0,0,0,0);return Math.round((a-new Date(String(v).slice(0,10)+'T00:00:00'))/86400000)};
const PADRAO='Olá {nome}! Aqui é o Felipe, da Cine Player Pro 😊 Sentimos sua falta por aqui! Sua assinatura venceu em {vencimento} e queremos você de volta. Reative hoje por {valor} e volte a aproveitar tudo. É só responder esta mensagem que eu te ajudo. 📺';
let clientes=[],enviando=false;
function cfgServico(){try{return JSON.parse(localStorage.getItem('gpWhatsappQrConfig'))||{}}catch{return{}}}
function antigos(){const min=Number(($('gpRecDias')||{}).value||15);return clientes.filter(c=>{const d=diasVencido(c.due_date);return d!==null&&d>=min&&String(c.whatsapp||'').replace(/\D/g,'').length>=10}).sort((a,b)=>diasVencido(b.due_date)-diasVencido(a.due_date))}
function montarMsg(c){const t=($('gpRecTexto')||{}).value||PADRAO;return t.replaceAll('{nome}',c.name||'').replaceAll('{valor}',money(c.value)).replaceAll('{vencimento}',fmt(c.due_date)).replaceAll('{plano}',c.plan||'')}
function selecionados(){const ids=new Set([...document.querySelectorAll('.gpRecCheck:checked')].map(x=>x.value));return antigos().filter(c=>ids.has(String(c.id)))}
function style(){if($('gpRecStyle'))return;const s=document.createElement('style');s.id='gpRecStyle';s.textContent=`
.gp-rec{margin:18px 0;padding:20px;border-radius:20px;background:linear-gradient(145deg,rgba(245,158,11,.14),rgba(139,92,246,.12));border:1px solid rgba(245,158,11,.5);color:#fff}
.gp-rec h3{margin:0 0 4px;font-size:22px}.gp-rec p{margin:0 0 12px;opacity:.85;line-height:1.5}
.gp-rec label{display:block;margin:12px 0 4px;font-weight:700}
.gp-rec select,.gp-rec textarea{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #554b8a;background:#0d0b26;color:#fff;font-size:15px}
.gp-rec-row{display:flex;align-items:center;gap:10px;padding:10px 12px;margin:8px 0;border-radius:14px;background:rgba(0,0,0,.28)}
.gp-rec-row input{width:22px;height:22px;flex:none}
.gp-rec button{background:linear-gradient(90deg,#f59e0b,#f97316);color:#1a1000;font-weight:800;border:0;border-radius:999px;padding:13px 20px;margin:14px 8px 0 0;cursor:pointer;font-size:15px}
.gp-rec button.sec{background:#29233b;color:#fff}
.gp-rec button:disabled{opacity:.5}
.gp-rec-previa{margin-top:12px;padding:12px;border-radius:12px;background:rgba(34,197,94,.1);border:1px solid rgba(74,222,128,.4);white-space:pre-wrap;line-height:1.5}
#gpRecStatus{margin-top:12px;line-height:1.6}`;document.head.appendChild(s)}
let cardEl=null;
function garantirCard(){
 if(!cardEl){cardEl=document.querySelector('#gpRecuperar')||document.createElement('div');cardEl.id='gpRecuperar';cardEl.className='gp-rec'}
 document.querySelectorAll('#gpRecuperar').forEach(el=>{if(el!==cardEl)el.remove()});
 return cardEl;
}
function posicionar(){
 const card=garantirCard();
 let aba=document.querySelector('section#whatsapp');
 if(!aba){aba=document.createElement('section');aba.id='whatsapp';aba.className='view';const w=document.querySelector('.wrap');if(!w)return false;w.appendChild(aba)}
 if(card.parentElement!==aba)aba.appendChild(card);
 return true;
}
function renderLista(){
 const lista=$('gpRecLista');if(!lista)return;
 const listaAntigos=antigos();
 $('gpRecQtd').textContent=listaAntigos.length?listaAntigos.length+' cliente(s) vencido(s) nesse período. Marque quem vai receber:':'Nenhum cliente vencido nesse período com WhatsApp cadastrado. 🎉';
 lista.innerHTML=listaAntigos.map(c=>`<div class="gp-rec-row"><input type="checkbox" class="gpRecCheck" value="${esc(c.id)}"><span><b>${esc(c.name)}</b><br><small>📱 ${esc(c.whatsapp)} · venceu em ${fmt(c.due_date)} (há ${diasVencido(c.due_date)} dias) · ${money(c.value)}</small></span></div>`).join('');
 lista.querySelectorAll('.gpRecCheck').forEach(x=>x.onchange=atualizarPrevia);
 atualizarPrevia();
}
function atualizarPrevia(){
 const sel=selecionados();const p=$('gpRecPrevia');if(!p)return;
 p.textContent=sel.length?('Prévia para '+sel[0].name+':\n'+montarMsg(sel[0])):'Marque pelo menos um cliente para ver a prévia da mensagem.';
 const b=$('gpRecEnviar');if(b)b.textContent='📨 Enviar para selecionados ('+sel.length+')';
}
function render(){
 style();const card=garantirCard();posicionar();
 if(card.dataset.pronto){renderLista();return}
 card.dataset.pronto='1';
 card.innerHTML=`<h3>🔄 Recuperar clientes antigos</h3>
 <p>Envie uma mensagem de volta para quem está vencido há muito tempo. Você escolhe quando mandar e quem recebe — nada é enviado sozinho.</p>
 <label>Vencidos há pelo menos</label>
 <select id="gpRecDias"><option value="15" selected>15 dias</option><option value="30">30 dias</option><option value="60">60 dias</option><option value="90">90 dias</option></select>
 <p id="gpRecQtd" style="margin-top:12px"></p>
 <div id="gpRecLista"></div>
 <button id="gpRecTodos" class="sec" type="button">Marcar todos</button><button id="gpRecNenhum" class="sec" type="button">Desmarcar todos</button>
 <label>Mensagem (pode editar — {nome}, {valor} e {vencimento} são trocados sozinhos)</label>
 <textarea id="gpRecTexto" rows="4">${esc(PADRAO)}</textarea>
 <div id="gpRecPrevia" class="gp-rec-previa"></div>
 <button id="gpRecEnviar" type="button">📨 Enviar para selecionados (0)</button>
 <div id="gpRecStatus"></div>`;
 $('gpRecDias').onchange=renderLista;
 $('gpRecTexto').oninput=atualizarPrevia;
 $('gpRecTodos').onclick=()=>{document.querySelectorAll('.gpRecCheck').forEach(x=>x.checked=true);atualizarPrevia()};
 $('gpRecNenhum').onclick=()=>{document.querySelectorAll('.gpRecCheck').forEach(x=>x.checked=false);atualizarPrevia()};
 $('gpRecEnviar').onclick=enviar;
 renderLista();
}
async function enviar(){
 if(enviando)return;
 const sel=selecionados();const st=$('gpRecStatus');const btn=$('gpRecEnviar');
 if(!sel.length){st.textContent='❌ Marque pelo menos um cliente.';return}
 const cfg=cfgServico();
 const url=String(cfg.url||'https://gestorpro-whatsapp.fadehost.app').replace(/\/$/,'');
 if(!cfg.token){st.textContent='❌ Falta conectar o WhatsApp: no card acima, toque em ⚙️ Configurar conexão, cole o token e salve.';return}
 if(!confirm('Enviar a mensagem de recuperação para '+sel.length+' cliente(s) pelo seu WhatsApp?\n\nConfira a prévia antes. Nada de link de pagamento vai na mensagem.'))return;
 enviando=true;btn.disabled=true;
 let ok=0;const falhas=[];
 for(let i=0;i<sel.length;i++){
  const c=sel[i];
  st.textContent='📨 Enviando '+(i+1)+' de '+sel.length+' — '+c.name+'…';
  try{
   const r=await fetch(url+'/send',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.token},body:JSON.stringify({number:String(c.whatsapp).replace(/\D/g,''),text:montarMsg(c)})});
   const j=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(j.error||('Erro '+r.status));
   ok++;
  }catch(e){falhas.push(c.name+' ('+e.message+')')}
  if(i<sel.length-1)await new Promise(r=>setTimeout(r,1500));
 }
 enviando=false;btn.disabled=false;
 st.innerHTML='✅ Enviadas: <b>'+ok+'</b> de '+sel.length+'.'+(falhas.length?'<br>❌ Não foram: '+esc(falhas.join(', '))+'<br>Confira se o WhatsApp está conectado no card acima e tente de novo só para esses.':'');
}
async function load(){
 try{
  const{data:{user}}=await sb.auth.getUser();if(!user)return;
  const{data:p}=await sb.from('profiles').select('organization_id').eq('id',user.id).maybeSingle();
  const org=p?.organization_id;if(!org)return;
  const a=await sb.from('clients').select('id,name,whatsapp,value,plan,due_date').eq('organization_id',org);
  clientes=a.data||[];render();
 }catch(e){console.warn('[Recuperar clientes]',e)}
}
let observando=false;
function boot(){
 load();
 if(observando)return;observando=true;
 let pendente=null;
 new MutationObserver(muts=>{
  const relevante=muts.some(m=>!(m.target.closest&&m.target.closest('#gpRecuperar')));
  if(!relevante||pendente)return;
  pendente=setTimeout(()=>{pendente=null;if(cardEl&&(!cardEl.isConnected||cardEl.parentElement!==$('whatsapp')))posicionar()},300);
 }).observe(document.body,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
