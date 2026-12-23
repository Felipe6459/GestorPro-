import{createClient}from'https://esm.sh/@supabase/supabase-js@2';
/* Link M3U por cliente + mudar M3U em massa por servidor.
   O link de cada cliente e montado do endereco (host) do servidor dele
   + usuario/senha ja cadastrados no cliente. Trocar o endereco do
   servidor atualiza o link de TODOS os clientes daquele servidor de
   uma vez, sem mexer no usuario/senha de ninguem.
   So painel: nao mexe no servidor WhatsApp nem no bot. */
if(window.__gpM3uBoot){throw new Error('gpM3u ja iniciado')}
window.__gpM3uBoot=true;
const sb=createClient('https://jbdjfmvdrwdfnuhqrprc.supabase.co','sb_publishable_3ABEFAwN_wzmSu13EyVOwQ_h5Xfmz80',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let servidores=[],clientes=[],carregado=false;

/* ---------- montagem do link ---------- */
function baseServidor(s){
  let h=String((s&&s.host)||'').trim();
  if(!h)return'';
  if(!/^https?:\/\//i.test(h))h='http://'+h;
  h=h.replace(/\/+$/,'');
  try{
    const u=new URL(h);
    if(s&&s.port&&!u.port)u.port=String(s.port);
    return u.toString().replace(/\/+$/,'');
  }catch{return h}
}
function linkM3u(servidor,usuario,senha){
  const base=baseServidor(servidor);
  const user=String(usuario||'').trim(),pass=String(senha||'');
  if(!base||!user||!pass)return'';
  /* Se o endereco ja for um modelo com {usuario}/{senha}, respeita. */
  if(/\{usuario\}|\{senha\}|\{username\}|\{password\}/i.test(base)){
    return base.replace(/\{usuario\}|\{username\}/gi,encodeURIComponent(user))
               .replace(/\{senha\}|\{password\}/gi,encodeURIComponent(pass));
  }
  if(/get\.php/i.test(base)){
    const sep=base.includes('?')?'&':'?';
    return base+sep+'username='+encodeURIComponent(user)+'&password='+encodeURIComponent(pass)+'&type=m3u_plus&output=mpegts';
  }
  return base+'/get.php?username='+encodeURIComponent(user)+'&password='+encodeURIComponent(pass)+'&type=m3u_plus&output=mpegts';
}
function extrairDoLink(link){
  try{
    const u=new URL(String(link||'').trim());
    return{base:u.origin+(u.pathname&&u.pathname!=='/'?u.pathname.replace(/\/get\.php$/i,''):'' ),
           usuario:u.searchParams.get('username')||'',senha:u.searchParams.get('password')||''};
  }catch{return{base:'',usuario:'',senha:''}}
}
window.__gpM3u={linkM3u,extrairDoLink,baseServidor};
function aplicarM3uImportada(link){
  const m3u=String(link||'').trim();if(!m3u||!garantirCampoCliente())return false;
  const inp=$('gpM3uCliente');inp.value=m3u;inp.dataset.importada='1';
  /* Casa o servidor do cliente pelo endereco da lista importada. */
  try{
    const origem=new URL(m3u).origin;
    const match=servidores.find(sv=>{try{return new URL(baseServidor(sv)).origin===origem}catch{return false}});
    if(match&&$('server'))$('server').value=match.id;
  }catch{}
  const dica=$('gpM3uClienteDica');
  if(dica)dica.textContent='✅ Lista M3U preenchida automaticamente da importação do Sigma.';
  return true;
}
window.addEventListener('gp-sigma-m3u',e=>{aplicarM3uImportada(e.detail&&e.detail.m3u)});

/* ---------- dados ---------- */
async function carregar(){
  const[s,c]=await Promise.all([
    sb.from('servers').select('id,name,host,port,active').order('name'),
    sb.from('clients').select('id,name,whatsapp,status,server_id,username,password').order('name')
  ]);
  if(s.error||c.error){status('Erro ao carregar: '+((s.error||c.error).message));return}
  servidores=s.data||[];clientes=c.data||[];carregado=true;
  renderServidores();renderLista();atualizarCampoCliente();
}
function servidorSelecionado(){return servidores.find(s=>String(s.id)===String(($('gpM3uServidor')||{}).value||''))}
function clientesDoServidor(id){return clientes.filter(c=>String(c.server_id||'')===String(id||''))}
function status(m){const e=$('gpM3uStatus');if(e)e.textContent=m||''}

/* ---------- card na aba Servidores ---------- */
function style(){
  if($('gpM3uStyle'))return;
  const s=document.createElement('style');s.id='gpM3uStyle';
  s.textContent=`
.gp-m3u{margin:18px 0;padding:20px;border-radius:20px;background:linear-gradient(145deg,rgba(34,197,94,.13),rgba(59,130,246,.12));border:1px solid rgba(74,222,128,.5);color:#fff}
.gp-m3u h3{margin:0 0 4px;font-size:22px}.gp-m3u p{margin:0 0 12px;opacity:.88;line-height:1.5}
.gp-m3u label{display:block;margin:12px 0 4px;font-weight:700}
.gp-m3u select,.gp-m3u input{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #3f5a4a;background:#0b1f16;color:#fff;font-size:15px}
.gp-m3u button{background:linear-gradient(90deg,#22c55e,#16a34a);color:#04150a;font-weight:800;border:0;border-radius:999px;padding:13px 20px;margin:14px 8px 0 0;cursor:pointer;font-size:15px}
.gp-m3u button.sec{background:#1f2b24;color:#fff;padding:9px 14px;margin:0;font-size:13px}
.gp-m3u button:disabled{opacity:.5}
.gp-m3u-row{display:flex;align-items:center;gap:10px;padding:10px 12px;margin:8px 0;border-radius:14px;background:rgba(0,0,0,.28)}
.gp-m3u-row .info{flex:1;min-width:0}.gp-m3u-row small{display:block;opacity:.75;word-break:break-all}
#gpM3uStatus{margin-top:12px;line-height:1.6;white-space:pre-wrap}`;
  document.head.appendChild(s);
}
function garantirCard(){
  style();
  let card=$('gpM3uCard');
  if(!card){card=document.createElement('div');card.id='gpM3uCard';card.className='gp-m3u'}
  const aba=document.querySelector('section#servers');
  if(aba&&card.parentElement!==aba)aba.appendChild(card);
  if(card.dataset.pronto)return card;
  card.dataset.pronto='1';
  card.innerHTML=`<h3>🔗 Link M3U dos clientes</h3>
  <p>O link de cada cliente é montado com o endereço do servidor + o usuário e a senha dele. Se o servidor trocar de endereço, mude aqui uma vez e o link de <b>todos os clientes desse servidor</b> atualiza junto — o usuário e a senha de cada um continuam os mesmos.</p>
  <label>Servidor</label>
  <select id="gpM3uServidor"></select>
  <label>Endereço atual do servidor (base do link M3U)</label>
  <input id="gpM3uBase" placeholder="Ex.: http://servidor.exemplo.com:8080" autocomplete="off" spellcheck="false">
  <p id="gpM3uQtd" style="margin-top:10px"></p>
  <button type="button" id="gpM3uMassa">🔄 Mudar M3U em massa deste servidor</button>
  <div id="gpM3uStatus"></div>
  <label style="margin-top:18px">Clientes deste servidor e o link de cada um</label>
  <div id="gpM3uLista"></div>`;
  $('gpM3uServidor').onchange=()=>{preencherBase();renderLista()};
  $('gpM3uMassa').onclick=mudarEmMassa;
  return card;
}
function renderServidores(){
  garantirCard();
  const sel=$('gpM3uServidor');if(!sel)return;
  const atual=sel.value;
  sel.innerHTML=servidores.length
    ?servidores.map(s=>`<option value="${esc(s.id)}">${esc(s.name)} (${clientesDoServidor(s.id).length} cliente(s))</option>`).join('')
    :'<option value="">Nenhum servidor cadastrado</option>';
  if(atual&&servidores.some(s=>String(s.id)===String(atual)))sel.value=atual;
  preencherBase();
}
function preencherBase(){
  const s=servidorSelecionado(),inp=$('gpM3uBase');
  if(inp&&document.activeElement!==inp)inp.value=s?baseServidor(s):'';
}
function renderLista(){
  const lista=$('gpM3uLista'),qtd=$('gpM3uQtd');if(!lista)return;
  const s=servidorSelecionado();
  if(!s){lista.innerHTML='<p>Nenhum servidor selecionado.</p>';if(qtd)qtd.textContent='';return}
  const cs=clientesDoServidor(s.id);
  const comLink=cs.filter(c=>linkM3u(s,c.username,c.password)).length;
  if(qtd)qtd.textContent=cs.length
    ?cs.length+' cliente(s) neste servidor · '+comLink+' com link M3U pronto'+(cs.length-comLink?' · '+(cs.length-comLink)+' sem usuário/senha cadastrado(s)':'')+'.'
    :'Nenhum cliente neste servidor ainda.';
  lista.innerHTML=cs.length?cs.map(c=>{
    const link=linkM3u(s,c.username,c.password);
    return `<div class="gp-m3u-row"><span class="info"><b>${esc(c.name||'Cliente')}</b><small>${link?esc(link):'⚠️ Sem usuário/senha cadastrados — edite o cliente e preencha Usuário Sigma e Senha Sigma.'}</small></span>${link?`<button type="button" class="sec" data-gp-m3u-copiar="${esc(link)}">Copiar link</button>`:''}</div>`;
  }).join(''):'<p>Nenhum cliente neste servidor.</p>';
  lista.querySelectorAll('[data-gp-m3u-copiar]').forEach(b=>b.onclick=()=>copiar(b.dataset.gpM3uCopiar,b));
}
async function copiar(texto,btn){
  try{await navigator.clipboard.writeText(texto);if(btn){const t=btn.textContent;btn.textContent='✅ Copiado';setTimeout(()=>btn.textContent=t,1800)}}
  catch{prompt('Copie o link M3U:',texto)}
}
async function mudarEmMassa(){
  const s=servidorSelecionado();
  if(!s)return status('Escolha um servidor primeiro.');
  const novaBase=String($('gpM3uBase').value||'').trim();
  if(!novaBase)return status('Cole o novo endereço do servidor antes de mudar em massa.');
  const cs=clientesDoServidor(s.id);
  const comCred=cs.filter(c=>c.username&&c.password).length;
  const exemplo=cs.find(c=>c.username&&c.password);
  const antes=exemplo?linkM3u(s,exemplo.username,exemplo.password):'';
  const depois=exemplo?linkM3u({host:novaBase,port:null},exemplo.username,exemplo.password):'';
  const ok=confirm('Mudar o M3U em massa do servidor "'+s.name+'"?\n\n'
    +cs.length+' cliente(s) usam este servidor ('+comCred+' com usuário/senha).\n'
    +'Só o endereço do servidor muda. O usuário e a senha de cada cliente continuam os mesmos.\n'
    +(exemplo?'\nExemplo ('+exemplo.name+'):\nAntes: '+antes+'\nDepois: '+depois+'\n':'')
    +'\nConfirmar?');
  if(!ok)return;
  const btn=$('gpM3uMassa');btn.disabled=true;status('Mudando o endereço do servidor...');
  /* Grava so o host do servidor: o link de todos os clientes dele
     passa a ser montado com o novo endereco. Usuario/senha intactos. */
  const r=await sb.from('servers').update({host:novaBase}).eq('id',s.id);
  btn.disabled=false;
  if(r.error)return status('Não foi possível mudar: '+r.error.message);
  await carregar();
  status('✅ M3U mudado em massa no servidor "'+s.name+'".\n'
    +comCred+' cliente(s) já estão com o link novo (mesmo usuário e senha de cada um). Confira na lista abaixo e copie o link de quem precisar.');
}

/* ---------- campo no cadastro do cliente ---------- */
function garantirCampoCliente(){
  const form=$('clientForm');if(!form)return false;
  if($('gpM3uCliente'))return true;
  const grid=form.querySelector('.grid');if(!grid)return false;
  const wrap=document.createElement('div');wrap.className='field';wrap.style.gridColumn='1 / -1';
  wrap.innerHTML=`<label for="gpM3uCliente">🔗 Link M3U do cliente</label>
  <div style="display:flex;gap:8px"><input id="gpM3uCliente" placeholder="Cole o link M3U aqui, ou preencha servidor + usuário/senha que ele monta sozinho" autocomplete="off" spellcheck="false" style="flex:1;min-width:0">
  <button type="button" class="secondary" id="gpM3uClienteCopiar">Copiar</button></div>
  <small class="muted" id="gpM3uClienteDica">Montado do endereço do servidor + usuário/senha deste cliente. Se colar um link pronto, eu separo o usuário e a senha dele.</small>`;
  grid.appendChild(wrap);
  const inp=$('gpM3uCliente');
  inp.addEventListener('change',()=>{
    const x=extrairDoLink(inp.value);
    if(x.usuario&&$('sigmaUser'))$('sigmaUser').value=x.usuario;
    if(x.senha&&$('sigmaPass'))$('sigmaPass').value=x.senha;
    if(x.usuario||x.senha){
      $('gpM3uClienteDica').textContent='✅ Usuário e senha separados do link colado. Confira o servidor selecionado: é o endereço dele que monta o link final ao salvar.';
      atualizarCampoCliente(true);
    }
  });
  $('gpM3uClienteCopiar').onclick=()=>{if(inp.value)copiar(inp.value,$('gpM3uClienteCopiar'))};
  ['server','sigmaUser','sigmaPass'].forEach(id=>{
    const el=$(id);if(el&&!el.dataset.gpM3uBound){el.dataset.gpM3uBound='1';const manual=()=>{const c=$('gpM3uCliente');if(c&&document.activeElement===el)delete c.dataset.importada;atualizarCampoCliente()};el.addEventListener('input',manual);el.addEventListener('change',manual)}
  });
  return true;
}
function atualizarCampoCliente(forcar){
  if(!garantirCampoCliente())return;
  const inp=$('gpM3uCliente');
  if(inp.dataset.importada==='1'&&inp.value)return;
  if(!forcar&&document.activeElement===inp)return;
  const sid=($('server')||{}).value||'';
  const s=servidores.find(x=>String(x.id)===String(sid));
  const link=s?linkM3u(s,($('sigmaUser')||{}).value,($('sigmaPass')||{}).value):'';
  inp.value=link;
  const dica=$('gpM3uClienteDica');
  if(dica&&!link)dica.textContent=s
    ?'Preencha Usuário Sigma e Senha Sigma que o link M3U monta sozinho aqui.'
    :'Escolha o servidor do cliente e preencha usuário/senha que o link M3U monta sozinho aqui. Ou cole um link pronto.';
  else if(dica)dica.textContent='✅ Link montado do servidor "'+(s?s.name:'')+'" + usuário/senha deste cliente. Se o servidor mudar de endereço, este link atualiza junto na troca em massa.';
}

/* ---------- boot ---------- */
function boot(){
  garantirCard();garantirCampoCliente();
  if(!carregado)carregar();else atualizarCampoCliente();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,900));
else setTimeout(boot,900);
/* O formulario do cliente e os campos Sigma nascem depois; vigia leve. */
let tentativas=0;
const vigia=setInterval(()=>{
  tentativas++;
  const okCard=!!$('gpM3uCard')&&$('gpM3uCard').parentElement===document.querySelector('section#servers');
  const okCampo=garantirCampoCliente();
  if(!okCard)garantirCard();
  if(okCampo&&window.__gpSigmaM3uImportada&&!($('gpM3uCliente')||{}).value)aplicarM3uImportada(window.__gpSigmaM3uImportada);
  if(okCampo)atualizarCampoCliente();
  if(tentativas>40)clearInterval(vigia);
},1500);
document.addEventListener('click',e=>{
  if(e.target.closest('[data-v="servers"],[data-v="clients"],[data-edit]'))setTimeout(()=>{carregar()},600);
});
