import{createClient}from'https://esm.sh/@supabase/supabase-js@2';const U='https://jbdjfmvdrwdfnuhqrprc.supabase.co',K='sb_publishable_3ABEFAwN_wzmSu13EyVOwQ_h5Xfmz80',s=createClient(U,K,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}),$=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#039;'}[c])),money=v=>'R$ '+Number(v||0).toFixed(2).replace('.',','),fmt=v=>v?new Date(v).toLocaleDateString('pt-BR'):'—';
function dateInput(v){const d=v?new Date(v):new Date();if(!v)d.setDate(d.getDate()+30);return d.toISOString().slice(0,10)}
const normRole=r=>String(r||'').trim().toLowerCase();
const isManagerRole=r=>['owner','master','admin','dono'].includes(normRole(r));
let ctxCache=null;
async function ctx(){if(ctxCache)return ctxCache;const{data:{user}}=await s.auth.getUser();if(!user)return null;const{data:p}=await s.from('profiles').select('organization_id,role,full_name').eq('id',user.id).maybeSingle();const{data:m}=await s.from('organization_members').select('*').eq('user_id',user.id).maybeSingle();ctxCache={user,p,m};return ctxCache}
async function isManager(){const c=await ctx();return !!(c&&(isManagerRole(c.p?.role)||isManagerRole(c.m?.role)))}
function addTab(){const c=document.querySelector('.tabs');if(!c||$('gpBillingTab'))return;const b=document.createElement('button');b.id='gpBillingTab';b.textContent='💳 Minha assinatura';b.onclick=()=>{document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));$('gpBillingView').classList.add('active');loadBilling()};c.appendChild(b);b.style.display='none'}
function addView(){if($('gpBillingView'))return;const w=document.querySelector('.wrap');if(!w)return;w.insertAdjacentHTML('beforeend',`<section id="gpBillingView" class="view"><div class="panel"><h2>💳 Minha assinatura</h2><div id="gpBillStatus">Carregando...</div><div class="grid"><div class="field"><label>CPF/CNPJ</label><input id="gpBillCpf" placeholder="Somente números"></div><div class="field"><label>Valor mensal</label><input id="gpBillPrice" disabled></div></div><div class="row" style="margin-top:10px"><button id="gpBillPay">Pagar mensalidade via Pix</button><button id="gpBillRefresh" class="secondary">Atualizar</button></div><div id="gpBillResult" class="panel" style="display:none"></div></div></section>`);$('gpBillPay').onclick=pay;$('gpBillRefresh').onclick=loadBilling}
let billPoll=0,billObserver=null;
function setExpiredBlock(expired,exp){
 document.body.classList.toggle('gp-subscription-expired',!!expired);
 let st=$('gpExpiredStyle');
 if(expired&&!st){st=document.createElement('style');st.id='gpExpiredStyle';st.textContent='body.gp-subscription-expired .tabs button:not(#gpBillingTab){display:none!important}body.gp-subscription-expired .view:not(#gpBillingView){display:none!important}body.gp-subscription-expired #gpBillingView{display:block!important}body.gp-subscription-expired #refresh{display:none!important}';document.head.appendChild(st)}
 if(expired){
  addTab();addView();
  const tab=$('gpBillingTab');if(tab)tab.style.display='';
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id==='gpBillingView'));
  if(!billObserver){billObserver=new MutationObserver(()=>{if(document.body.classList.contains('gp-subscription-expired')){document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id==='gpBillingView'));const t=$('gpBillingTab');if(t)t.style.display=''}});billObserver.observe(document.body,{childList:true,subtree:true})}
  if(!billPoll)billPoll=setInterval(loadBilling,10000);
 }else{
  if(billPoll){clearInterval(billPoll);billPoll=0}
  if(billObserver){billObserver.disconnect();billObserver=null}
 }
}
async function loadBilling(){
 if(await isManager()){setExpiredBlock(false);return}
 const r=await s.functions.invoke('vendor-billing',{body:{action:'status'}});
 if(r.error){if($('gpBillStatus'))$('gpBillStatus').textContent='Erro: '+r.error.message;return}
 const x=r.data||{};
 if($('gpBillPrice'))$('gpBillPrice').value=money(x.monthly_price);
 const exp=x.billing_status==='trial'?x.trial_expires_at:x.subscription_expires_at;
 const known=['active','trial','pending_payment'].includes(x.billing_status);
 const expired=!!(known&&exp&&new Date(exp).getTime()<Date.now());
 const label=expired?'Vencida — aguardando pagamento':x.billing_status==='trial'?'Teste gratuito':x.billing_status==='active'?'Ativo':'Aguardando pagamento';
 if($('gpBillStatus'))$('gpBillStatus').innerHTML='<p><b>Status:</b> '+esc(label)+'</p><p><b>Válido até:</b> '+fmt(exp)+'</p>'+(expired?'<p class="muted">Sua assinatura venceu em '+fmt(exp)+'. Pague a mensalidade via Pix abaixo para liberar o painel. O acesso volta automaticamente após a confirmação.</p>':x.billing_status==='trial'?'<p class="muted">Seu teste dura 7 dias. Após o pagamento, serão adicionados 30 dias.</p>':'');
 setExpiredBlock(expired,exp);
}
async function pay(){const b=$('gpBillPay'),cpf=$('gpBillCpf').value.trim();b.disabled=true;b.textContent='Gerando Pix...';try{const r=await s.functions.invoke('vendor-billing',{body:{action:'create_pix',cpfCnpj:cpf}});if(r.error||r.data?.error)throw Error(r.error?.message||r.data?.error||'Falha');const x=r.data,z=$('gpBillResult');z.style.display='block';z.innerHTML='<h3>Pagamento</h3><p><b>Valor:</b> '+money(x.amount)+'</p>'+(x.qrCode?'<img style="max-width:240px;background:#fff;padding:8px" src="data:image/png;base64,'+x.qrCode+'">':'')+'<p><b>Pix copia e cola:</b></p><textarea readonly>'+esc(x.pixCopyPaste||'')+'</textarea>'+(x.invoiceUrl?'<p><a href="'+esc(x.invoiceUrl)+'" target="_blank"><button>Abrir fatura Asaas</button></a></p>':'')+'<p class="muted">O acesso será atualizado automaticamente após o pagamento confirmado pelo Asaas.</p>'}catch(e){$('gpBillResult').style.display='block';$('gpBillResult').textContent='Erro: '+e.message}finally{b.disabled=false;b.textContent='Pagar mensalidade via Pix'}}

/* Renovação de cliente sem trava de crédito de servidor (2026-12-13):
   servidor é só informativo (qual servidor o cliente usa).
   Novo vencimento = max(hoje, vencimento atual) + 30 dias. */
async function gpRenewClientDirect(clientId){
  const {data:c,error:e1}=await s.from('clients').select('id,due_date,status').eq('id',clientId).maybeSingle();
  if(e1)throw Error(e1.message);
  if(!c)throw Error('Cliente não encontrado. Atualize a lista e tente de novo.');
  const today=new Date();today.setHours(0,0,0,0);
  const due=c.due_date?new Date(String(c.due_date).slice(0,10)+'T00:00:00'):today;
  const base=due>today?due:today;
  base.setDate(base.getDate()+30);
  const iso=base.getFullYear()+'-'+String(base.getMonth()+1).padStart(2,'0')+'-'+String(base.getDate()).padStart(2,'0');
  const {data:u,error:e2}=await s.from('clients').update({due_date:iso,status:'active'}).eq('id',clientId).select('id,due_date').maybeSingle();
  if(e2)throw Error(e2.message);
  if(!u)throw Error('Não foi possível renovar (sem permissão para este cliente).');
  return u;
}
async function renewButtons(){const rows=$('clientRows');if(!rows)return;rows.querySelectorAll('tr').forEach(tr=>{if(tr.querySelector('.gpRenew'))return;const edit=[...tr.querySelectorAll('button[data-id]')][0];if(!edit)return;const b=document.createElement('button');b.className='gpRenew';b.dataset.id=edit.dataset.id;b.textContent='Renovar +30d';b.onclick=async()=>{b.disabled=true;try{const u=await gpRenewClientDirect(b.dataset.id);if(window.__gpAvisoRenovacao&&u?.due_date)window.__gpAvisoRenovacao(b.dataset.id,u.due_date);b.textContent='Renovado';document.getElementById('refresh')?.click()}catch(e){alert(e.message)}b.disabled=false};edit.parentElement.appendChild(b)})}
async function ownerPanel(){if(!(await isManager()))return;const view=$('gpVendorsView');if(!view||$('gpVendorBillingExtra'))return;const p=document.createElement('div');p.id='gpVendorBillingExtra';p.className='panel';p.innerHTML='<h3>💼 Mensalidade dos vendedores</h3><p class="muted">Defina quanto cada vendedor paga pelo próprio painel. Se o vendedor pagar diretamente a você (fora do Asaas), clique em <b>Renovar manualmente</b>, escolha o período e confirme — o acesso dele é liberado na hora.</p><div id="gpSignupInfo"></div><div class="table"><table><thead><tr><th>Vendedor</th><th>Mensalidade</th><th>Teste</th><th>Validade</th><th>Status</th><th>Ação</th></tr></thead><tbody id="gpVendorBillingRows"></tbody></table></div><h3>🔔 Novos cadastros</h3><div id="gpSignupRequests">Carregando...</div>';view.appendChild(p);loadOwnerBilling()}
async function loadOwnerBilling(){const c=await ctx();if(!c||!c.p?.organization_id)return;const o=await s.from('organizations').select('id,vendor_signup_code').eq('id',c.p.organization_id).maybeSingle();if(o.data)$('gpSignupInfo').innerHTML='<p><b>Código para cadastro de vendedores:</b> <code>'+esc(o.data.vendor_signup_code)+'</code></p><p class="muted">Compartilhe este código com quem deseja criar um painel de vendedor.</p>';const r=await s.from('organization_members').select('id,user_id,role,status,monthly_price,billing_status,trial_expires_at,subscription_expires_at').eq('organization_id',c.p.organization_id).neq('role','owner');if(r.error){$('gpVendorBillingRows').innerHTML='<tr><td colspan="6">Erro: '+esc(r.error.message)+'</td></tr>';return}const ids=(r.data||[]).map(v=>v.user_id).filter(Boolean),names={};if(ids.length){const pr=await s.from('profiles').select('id,full_name').in('id',ids);if(!pr.error)(pr.data||[]).forEach(x=>names[x.id]=x.full_name||'Vendedor')}$('gpVendorBillingRows').innerHTML=(r.data||[]).map(v=>'<tr><td>'+esc(names[v.user_id]||'Vendedor')+'</td><td><input class="gpPrice" data-id="'+v.id+'" type="number" step="0.01" min="0" value="'+Number(v.monthly_price||0)+'"></td><td>'+fmt(v.trial_expires_at)+'</td><td>'+fmt(v.subscription_expires_at)+'</td><td>'+esc((()=>{const e=v.billing_status==='trial'?v.trial_expires_at:v.subscription_expires_at;return e&&['active','trial','pending_payment'].includes(v.billing_status)&&new Date(e)<new Date()?'Vencido':(v.billing_status||v.status)})())+'</td><td><div class="row"><button class="gpSavePrice" data-id="'+v.id+'">Salvar</button><button class="gpRenewVendor" data-id="'+v.id+'">🔄 Renovar manualmente</button></div></td></tr>').join('')||'<tr><td colspan="6">Nenhum vendedor.</td></tr>';
document.querySelectorAll('.gpSavePrice').forEach(b=>b.onclick=async()=>{const v=b.dataset.id,price=Number(document.querySelector('.gpPrice[data-id="'+v+'"]')?.value||0),r=await s.from('organization_members').update({monthly_price:price}).eq('id',v).eq('organization_id',c.p.organization_id);b.textContent=r.error?'Erro':'Salvo';setTimeout(()=>b.textContent='Salvar',1000)});
const byId={};(r.data||[]).forEach(v=>byId[v.id]={...v,name:names[v.user_id]||'Vendedor'});
document.querySelectorAll('.gpRenewVendor').forEach(b=>b.onclick=()=>openRenewVendor(byId[b.dataset.id],async()=>{await loadOwnerBilling()}));
const q=await s.from('vendor_signup_requests').select('id,full_name,email,status,requested_at').eq('organization_id',c.p.organization_id).order('requested_at',{ascending:false}).limit(10);$('gpSignupRequests').innerHTML=(q.data||[]).map(x=>'<div class="panel"><b>'+esc(x.full_name)+'</b> · '+esc(x.email)+'<br><span class="muted">'+fmt(x.requested_at)+' · '+esc(x.status)+'</span></div>').join('')||'<p class="muted">Nenhuma solicitação.</p>'}
function boot(){ctx().then(c=>{if(!c)return;if(!(isManagerRole(c.p?.role)||isManagerRole(c.m?.role))){addTab();addView();loadBilling()}});renewButtons();ownerPanel();let obsTimer=0;new MutationObserver(()=>{clearTimeout(obsTimer);obsTimer=setTimeout(()=>{renewButtons();ownerPanel()},350)}).observe(document.body,{childList:true,subtree:true})}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,700));else setTimeout(boot,700);

/* ===== Renovação manual de assinatura do vendedor (dono/master) =====
   Pagamento recebido por fora do Asaas (Pix direto, dinheiro etc.).
   Novo vencimento = max(hoje, vencimento atual) + período escolhido.
   Grava pelo mesmo RPC já usado pelo painel: gestorpro_activate_vendor_manual. */
function gpRenewBase(member){
  const now=new Date();
  const dates=[member?.subscription_expires_at,member?.trial_expires_at]
    .map(v=>v?new Date(v):null).filter(d=>d&&!isNaN(d));
  const current=dates.length?new Date(Math.max(...dates.map(d=>d.getTime()))):null;
  return {now,current,base:current&&current>now?current:now};
}
function gpRenewNewExpiry(member,days){
  const {base}=gpRenewBase(member);
  const d=new Date(base);d.setDate(d.getDate()+Number(days||30));d.setHours(23,59,59,0);
  return d;
}
function gpLocalDateTime(d){
  const p=n=>String(n).padStart(2,'0');
  return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T23:59:59';
}
let gpRenewState=null;
function gpRenewModal(){
  let ov=$('gpRenewOverlay');
  if(ov)return ov;
  ov=document.createElement('div');ov.id='gpRenewOverlay';
  ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
  ov.style.cssText='position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(3,3,16,.72);backdrop-filter:blur(6px)';
  ov.innerHTML=`
  <div style="width:100%;max-width:440px;max-height:92vh;overflow:auto;border-radius:22px;padding:22px;color:var(--gp-text,#f2f4ff);background:linear-gradient(160deg,rgba(38,40,84,.92),rgba(14,15,40,.96));border:1px solid var(--gp-line,rgba(139,92,246,.35));box-shadow:0 0 0 1px rgba(34,211,238,.15),0 24px 60px rgba(0,0,0,.55),0 0 42px rgba(124,58,237,.35)">
    <h3 style="margin:0 0 4px;font-size:20px">🔄 Renovar manualmente</h3>
    <p class="muted" style="margin:0 0 14px">Pagamento recebido fora do Asaas. O acesso do vendedor é liberado assim que você confirmar.</p>
    <div id="gpRenewWho" style="margin-bottom:14px"></div>
    <label style="display:block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--gp-muted,#a5a9c9);margin-bottom:8px">Período</label>
    <div id="gpRenewPeriods" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px">
      <button type="button" data-days="30">+30 dias</button>
      <button type="button" data-days="90">+3 meses</button>
      <button type="button" data-days="180">+6 meses</button>
      <button type="button" data-days="365">+12 meses</button>
    </div>
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">
      <div class="field"><label>Ou dias personalizados</label><input id="gpRenewDays" type="number" min="1" max="3650" step="1" placeholder="Ex.: 45"></div>
      <div class="field"><label>Forma de pagamento</label>
        <select id="gpRenewMethod">
          <option>Pix direto</option><option>Dinheiro</option>
          <option>Transferência</option><option>Outro</option>
        </select></div>
    </div>
    <div id="gpRenewSummary" class="panel" style="margin:14px 0;padding:12px 14px"></div>
    <p id="gpRenewMsg" class="msg" style="min-height:20px"></p>
    <div class="row" style="gap:10px">
      <button type="button" id="gpRenewConfirm" style="flex:1;min-height:48px">Confirmar renovação</button>
      <button type="button" id="gpRenewCancel" class="secondary" style="min-height:48px">Cancelar</button>
    </div>
  </div>`;
  document.body.appendChild(ov);
  const close=()=>{ov.style.display='none';gpRenewState=null};
  ov.addEventListener('click',e=>{if(e.target===ov)close()});
  $('gpRenewCancel').onclick=close;
  ov.querySelectorAll('#gpRenewPeriods button').forEach(b=>b.onclick=()=>{
    if(!gpRenewState)return;
    gpRenewState.days=Number(b.dataset.days);
    $('gpRenewDays').value='';
    gpRenewPaint();
  });
  $('gpRenewDays').oninput=e=>{
    if(!gpRenewState)return;
    const v=Number(e.target.value);
    if(v>0)gpRenewState.days=Math.min(3650,Math.floor(v));
    gpRenewPaint();
  };
  $('gpRenewMethod').onchange=gpRenewPaint;
  $('gpRenewConfirm').onclick=gpRenewConfirm;
  return ov;
}
function gpRenewPaint(){
  if(!gpRenewState)return;
  const {member,days}=gpRenewState;
  document.querySelectorAll('#gpRenewPeriods button').forEach(b=>{
    const on=Number(b.dataset.days)===days&&!$('gpRenewDays').value;
    b.classList.toggle('secondary',!on);
    b.style.boxShadow=on?'0 0 18px rgba(34,211,238,.45)':'';
  });
  const {current}=gpRenewBase(member);
  const expired=current&&current<new Date();
  const price=Number(member.monthly_price||0);
  const months=days/30;
  const estimate=price>0?money(price*months):null;
  $('gpRenewWho').innerHTML='<b style="font-size:17px">'+esc(member.name||'Vendedor')+'</b><br>'
    +'<span class="muted">Vencimento atual: '+(current?fmt(current):'sem vencimento')
    +(expired?' <b style="color:var(--gp-danger,#fb4d6d)">(vencido)</b>':'')
    +' · Mensalidade: '+money(price)+'</span>';
  $('gpRenewSummary').innerHTML=
    '<b>Novo vencimento: '+fmt(gpRenewNewExpiry(member,days))+'</b> (+'+days+' dias'
    +(expired?', contando de hoje':current?', somando ao vencimento atual':'')+')'
    +(estimate?'<br><span class="muted">Valor estimado: '+estimate+' via '+esc($('gpRenewMethod').value)+'</span>':'');
}
async function gpRenewConfirm(){
  if(!gpRenewState)return;
  const {member,days,onDone}=gpRenewState;
  const btn=$('gpRenewConfirm'),msg=$('gpRenewMsg');
  btn.disabled=true;btn.textContent='Renovando...';msg.textContent='';msg.className='msg';
  try{
    const expires=gpLocalDateTime(gpRenewNewExpiry(member,days));
    const r=await s.rpc('gestorpro_activate_vendor_manual',{p_member_id:member.id,p_expires_at:expires});
    if(r.error||r.data?.ok!==true)throw Error(r.error?.message||r.data?.error||'Não foi possível renovar');
    const until=r.data.subscription_expires_at||expires;
    msg.textContent='✅ Assinatura de '+(member.name||'vendedor')+' renovada até '+fmt(until)+' ('+$('gpRenewMethod').value+'). Acesso liberado.';
    msg.className='msg ok';
    document.dispatchEvent(new CustomEvent('gp:vendor-renewed',{detail:{memberId:member.id,expiresAt:until}}));
    if(onDone)await onDone();
    setTimeout(()=>{const ov=$('gpRenewOverlay');if(ov)ov.style.display='none';gpRenewState=null},1600);
  }catch(e){
    msg.textContent='Erro ao renovar: '+e.message;
    msg.className='msg';
  }finally{
    btn.disabled=false;btn.textContent='Confirmar renovação';
  }
}
function openRenewVendor(member,onDone){
  if(!member||!member.id){alert('Vendedor não identificado. Atualize a lista e tente de novo.');return}
  gpRenewState={member,days:30,onDone};
  const ov=gpRenewModal();
  $('gpRenewDays').value='';$('gpRenewMethod').value='Pix direto';
  $('gpRenewMsg').textContent='';
  ov.style.display='flex';
  gpRenewPaint();
}
window.GestorProRenewVendor=openRenewVendor;
