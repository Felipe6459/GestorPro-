import{createClient}from'https://esm.sh/@supabase/supabase-js@2';
/* Dashboard enxuta (pedido do Felipe, 2026-12-13): só saudação, 8 cards,
   gráfico de crescimento do ano, faturamento dos últimos 7 dias,
   Cobrar agora (card do cobrar-agora-whatsapp-qr.js, ancorado no
   #gpSlotCobrar), Clientes por plano e cadastro rápido de despesa.
   O que saiu daqui (meia-lua da carteira, próximos vencimentos detalhado,
   resumo financeiro com créditos/lucro) foi para "Relatórios", dentro da
   aba Financeiro — nada foi apagado. */
const sb=createClient('https://jbdjfmvdrwdfnuhqrprc.supabase.co','sb_publishable_3ABEFAwN_wzmSu13EyVOwQ_h5Xfmz80',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id);
const money=v=>'R$ '+Number(v||0).toFixed(2).replace('.',',');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
let org='',timer=0,built=false;
function style(){
 if($('gpDashboardModernStyle'))return;
 const s=document.createElement('style');s.id='gpDashboardModernStyle';s.textContent=`
#gpHero{display:none!important}
#gpDashboardModern{margin-top:0;color:#f5f3f8}
#gpDashboardModern .gpd-ola{font-size:24px;font-weight:800;letter-spacing:-.5px}
#gpDashboardModern .gpd-sub{font-size:12px;color:#8e8998;margin:3px 0 16px}
#gpDashboardModern .gpd-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
#gpDashboardModern .gpd-card{background:linear-gradient(145deg,#15131b,#0f0e13);border:1px solid #282431;border-radius:16px;padding:16px;min-width:0}
#gpDashboardModern .gpd-label{font-size:11px;color:#8f8998}
#gpDashboardModern .gpd-value{font-size:22px;font-weight:800;letter-spacing:-.5px;margin-top:4px;color:#fff}
#gpDashboardModern .gpd-value.green{color:#34d399}
#gpDashboardModern .gpd-value.orange{color:#fbbf24}
#gpDashboardModern .gpd-value.red{color:#fb7185}
#gpDashboardModern .gpd-meta{font-size:10px;color:#716c78;margin-top:5px}
#gpDashboardModern .gpd-section{margin-top:12px}
#gpDashboardModern .gpd-title{font-size:14px;font-weight:750}
#gpDashboardModern .gpd-desc{font-size:11px;color:#797381;margin:3px 0 12px}
#gpDashboardModern .gpd-chart svg{display:block;width:100%;height:210px}
#gpDashboardModern .gpd-labels{display:grid;gap:2px;margin-top:5px}
#gpDashboardModern .gpd-labels span{text-align:center;font-size:9px;color:#706b77}
#gpDashboardModern .gpd-plan{display:flex;justify-content:space-between;gap:10px;padding:10px 4px;border-bottom:1px solid #211e27;font-size:13px}
#gpDashboardModern .gpd-plan:last-child{border-bottom:0}
#gpDashboardModern .gpd-empty{padding:22px 10px;text-align:center;color:#77717e;font-size:12px}
#gpDashboardModern .gpd-form{display:grid;grid-template-columns:2fr 1fr 1fr auto;gap:10px;align-items:end}
#gpDashboardModern .gpd-form label{display:block;font-size:11px;color:#8f8998;margin-bottom:5px}
#gpDashboardModern .gpd-form input{width:100%;box-sizing:border-box;padding:11px;border-radius:11px;border:1px solid #322c40;background:#0d0b14;color:#fff}
#gpDashboardModern .gpd-form button{padding:12px 18px;border-radius:11px;border:0;font-weight:800;cursor:pointer;background:linear-gradient(90deg,#8b5cf6,#06b6d4);color:#fff;white-space:nowrap}
#gpDashboardModern .gpd-msg{font-size:12px;margin-top:9px;color:#8e8998}
#gpDespesaCard{border-color:#7c3aed;box-shadow:0 0 0 1px rgba(139,92,246,.35),0 10px 28px rgba(0,0,0,.35)}
#gpDespesaCard .gpd-title{font-size:16px}
#gpDashboardModern .gpd-msg.ok{color:#34d399;font-weight:700}
#gpRelatorios{margin-top:16px}
#gpRelatorios .gpr-title{font-size:16px;font-weight:800;margin:6px 0 12px}
#gpRelatorios .gpr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
#gpRelatorios .gpr-card{background:linear-gradient(145deg,#15131b,#0f0e13);border:1px solid #282431;border-radius:16px;padding:18px;color:#f5f3f8;min-width:0}
#gpRelatorios .gpr-card h4{margin:0 0 4px;font-size:14px}
#gpRelatorios .gpr-desc{font-size:11px;color:#797381;margin-bottom:12px}
#gpRelatorios .gpm-gauge-wrap{display:flex;flex-direction:column;align-items:center;gap:6px}
#gpRelatorios .gpm-gauge{width:280px;max-width:100%;height:auto}
#gpRelatorios .gpm-gauge-pct{font-size:44px;font-weight:900;fill:#fff}
#gpRelatorios .gpm-gauge-label{font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;fill:#8f97bd}
#gpRelatorios .gpm-gauge-end{font-size:10px;fill:#697196;font-weight:700}
#gpRelatorios .gpm-gauge-total{font-size:12.5px;color:#aab2d5}
#gpRelatorios .gpm-legend{display:flex;flex-direction:column;gap:8px;width:280px;max-width:100%;margin-top:10px}
#gpRelatorios .gpm-legend-row{display:flex;align-items:center;gap:9px;font-size:12.5px;color:#c3c7e6;background:rgba(30,32,68,.55);border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:8px 12px}
#gpRelatorios .gpm-dot{width:10px;height:10px;border-radius:50%;background:#64748b;flex:none}
#gpRelatorios .gpm-dot.green{background:#34d399}#gpRelatorios .gpm-dot.red{background:#fb4d6d}#gpRelatorios .gpm-dot.gray{background:#8b93b8}
#gpRelatorios .gpm-legend-pct{color:#8f97bd;font-size:11px;margin-left:auto}
#gpRelatorios .gpr-row{display:flex;justify-content:space-between;gap:10px;padding:9px 4px;border-bottom:1px solid #211e27;font-size:12.5px}
#gpRelatorios .gpr-row:last-child{border-bottom:0}
#gpRelatorios .gpr-small{color:#77717e;font-size:11px}
#gpRelatorios .gpr-fin{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#gpRelatorios .gpr-fin-item{padding:13px;border-radius:12px;background:#121117;border:1px solid #24212a}
#gpRelatorios .gpr-fin-label{font-size:10px;color:#77717e}
#gpRelatorios .gpr-fin-value{font-size:16px;font-weight:750;color:#f3f0f6;margin-top:3px}
#gpRelatorios .gpr-fin-value.green{color:#6ee7b7}#gpRelatorios .gpr-fin-value.red{color:#fb7185}
@media(max-width:1050px){#gpDashboardModern .gpd-grid{grid-template-columns:repeat(2,1fr)}}
@media(max-width:620px){#gpDashboardModern .gpd-grid{grid-template-columns:1fr 1fr;gap:9px}#gpDashboardModern .gpd-value{font-size:19px}#gpDashboardModern .gpd-form{grid-template-columns:1fr 1fr}}
`;document.head.appendChild(s)
}
async function getOrg(){
 const q=await sb.auth.getSession(),u=q.data?.session?.user;if(!u)return null;
 const p=await sb.from('profiles').select('organization_id').eq('id',u.id).maybeSingle();return p.data?.organization_id||null
}
const dia=v=>v?new Date(String(v).slice(0,10)+'T00:00:00'):null;
async function data(){
 const now=new Date(),ano=now.getFullYear();
 const desde=new Date(ano-1,11,1); /* dez. do ano anterior p/ comparar janeiro */
 const [c,p]=await Promise.all([
  sb.from('clients').select('id,name,plan,value,due_date,status,created_at,start_date').eq('organization_id',org),
  sb.from('payments').select('amount,paid_at,payment_status').eq('organization_id',org).eq('payment_status','paid').gte('paid_at',desde.toISOString())
 ]);
 const clients=c.data||[],payments=(p.data||[]).map(x=>({amount:Number(x.amount||0),d:new Date(x.paid_at)}));
 const hoje=new Date();hoje.setHours(0,0,0,0);
 const emDias=n=>{const d=new Date(hoje);d.setDate(d.getDate()+n);return d};
 const ativos=clients.filter(x=>x.status==='active'&&dia(x.due_date)&&dia(x.due_date)>=hoje);
 const vencendo7=clients.filter(x=>dia(x.due_date)&&dia(x.due_date)>=hoje&&dia(x.due_date)<=emDias(7));
 const vencidos=clients.filter(x=>dia(x.due_date)&&dia(x.due_date)<hoje);
 const somaPag=f=>payments.filter(f).reduce((a,x)=>a+x.amount,0);
 const noMes=(d,m,a)=>d.getMonth()===m&&d.getFullYear()===a;
 const fatMes=somaPag(x=>noMes(x.d,now.getMonth(),ano));
 const ant=new Date(ano,now.getMonth()-1,1);
 const fatAnt=somaPag(x=>noMes(x.d,ant.getMonth(),ant.getFullYear()));
 const temAnt=payments.some(x=>noMes(x.d,ant.getMonth(),ant.getFullYear()));
 const ult7=somaPag(x=>x.d>=emDias(-6));
 const totalAno=somaPag(x=>x.d.getFullYear()===ano);
 const renovMes=payments.filter(x=>noMes(x.d,now.getMonth(),ano)).length;
 const novosMes=clients.filter(x=>{const d=dia(x.created_at)||dia(x.start_date);return d&&noMes(d,now.getMonth(),ano)}).length;
 const previsao=clients.filter(x=>dia(x.due_date)&&dia(x.due_date)>=hoje&&dia(x.due_date)<=emDias(30)).reduce((a,x)=>a+Number(x.value||0),0);
 const meses=Array.from({length:12},(_,m)=>somaPag(x=>noMes(x.d,m,ano)));
 const dias7=Array.from({length:7},(_,i)=>{const d=emDias(i-6);return{label:String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0'),valor:somaPag(x=>x.d.getFullYear()===d.getFullYear()&&x.d.getMonth()===d.getMonth()&&x.d.getDate()===d.getDate())}});
 const planos={};for(const x of clients){const k=(x.plan||'').trim()||'Sem plano';planos[k]=(planos[k]||0)+1}
 const porPlano=Object.entries(planos).sort((a,b)=>b[1]-a[1]);
 const proximos=[...vencendo7].sort((a,b)=>dia(a.due_date)-dia(b.due_date)).slice(0,10);
 return{total:clients.length,ativos:ativos.length,vencendo7:vencendo7.length,vencidos:vencidos.length,fatMes,fatAnt,temAnt,ult7,totalAno,renovMes,novosMes,previsao,meses,dias7,porPlano,proximos,ano}
}
function build(){
 const dash=$('dash');if(!dash)return false;
 if(built&&$('gpDashboardModern')&&$('gpDespesaCard')){document.querySelectorAll('#gpDespesaCard').forEach((x,i)=>{if(i)x.remove()});return true}
 built=false;
 document.querySelectorAll('#gpCreditChart,#gpSalesGrowth,#gpHero').forEach(x=>x.style.display='none');
 let root=$('gpDashboardModern');
 if(!root){root=document.createElement('div');root.id='gpDashboardModern';dash.prepend(root)}
 root.innerHTML=`
 <div class="gpd-ola">Olá, Felipe</div>
 <div class="gpd-sub">Resumo das suas vendas e cobranças.</div>
 <div class="gpd-grid">
  <div class="gpd-card"><div class="gpd-label">Faturamento do mês</div><div class="gpd-value green" id="gpdFatMes">—</div><div class="gpd-meta" id="gpdFatMesMeta"></div></div>
  <div class="gpd-card"><div class="gpd-label">Últimos 7 dias</div><div class="gpd-value" id="gpdUlt7">—</div><div class="gpd-meta" id="gpdUlt7Meta"></div></div>
  <div class="gpd-card"><div class="gpd-label">Clientes ativos</div><div class="gpd-value" id="gpdAtivos">—</div><div class="gpd-meta" id="gpdAtivosMeta"></div></div>
  <div class="gpd-card"><div class="gpd-label">Previsão 30 dias</div><div class="gpd-value" id="gpdPrevisao">—</div><div class="gpd-meta">vencimentos a receber</div></div>
  <div class="gpd-card"><div class="gpd-label">Vencendo em 7 dias</div><div class="gpd-value orange" id="gpdVencendo">—</div></div>
  <div class="gpd-card"><div class="gpd-label">Vencidos</div><div class="gpd-value red" id="gpdVencidos">—</div></div>
  <div class="gpd-card"><div class="gpd-label">Renovações no mês</div><div class="gpd-value" id="gpdRenov">—</div></div>
  <div class="gpd-card"><div class="gpd-label">Total de clientes</div><div class="gpd-value" id="gpdTotal">—</div></div>
 </div>
 <div class="gpd-card gpd-section"><div class="gpd-title" id="gpdGrowthTitle">Crescimento</div><div class="gpd-desc">Faturamento por mês</div><div class="gpd-chart" id="gpdGrowth"></div></div>
 <div class="gpd-card gpd-section"><div class="gpd-title">Faturamento — últimos 7 dias</div><div class="gpd-desc" id="gpd7Desc"></div><div class="gpd-chart" id="gpd7"></div></div>
 <div id="gpSlotCobrar"></div>
 <div class="gpd-card gpd-section" id="gpDespesaCard"><div class="gpd-title">💸 Cadastrar despesa</div><div class="gpd-desc">Cadastre a despesa aqui na Dashboard. A lista de despesas cadastradas fica na aba Financeiro.</div>
  <form class="gpd-form" id="gpdExpenseForm">
   <div><label>Descrição *</label><input id="gpdExpDesc" required placeholder="Ex.: Internet"></div>
   <div><label>Valor *</label><input id="gpdExpAmount" type="number" step="0.01" min="0" required placeholder="0,00"></div>
   <div><label>Data</label><input id="gpdExpDate" type="date"></div>
   <button type="submit">Salvar despesa</button>
  </form><div class="gpd-msg" id="gpdExpMsg"></div></div>
 <div class="gpd-card gpd-section"><div class="gpd-title">Clientes por plano</div><div id="gpdPlanos" style="margin-top:8px"></div></div>
`;
 $('gpdExpDate').value=new Date().toISOString().slice(0,10);
 $('gpdExpenseForm').onsubmit=async e=>{
  e.preventDefault();const msg=$('gpdExpMsg');msg.className='gpd-msg';msg.textContent='Salvando…';
  const r=await sb.from('expenses').insert({description:$('gpdExpDesc').value.trim(),amount:Number($('gpdExpAmount').value||0),category:'Outros',incurred_at:$('gpdExpDate').value||new Date().toISOString().slice(0,10),organization_id:org});
  if(r.error){msg.textContent='Não foi possível salvar: '+r.error.message;return}
  e.target.reset();$('gpdExpDate').value=new Date().toISOString().slice(0,10);
  msg.className='gpd-msg ok';msg.textContent='✅ Despesa salva! Veja no Financeiro.';
  paint(await data());
 };
 /* Relatórios dentro do Financeiro: recebe o que saiu da Dashboard. */
 const fin=$('finance');
 if(fin&&!$('gpRelatorios')){
  const rel=document.createElement('div');rel.id='gpRelatorios';
  rel.innerHTML=`<div class="gpr-title">Relatórios</div><div class="gpr-grid">
   <div class="gpr-card"><h4>Carteira de clientes</h4><div class="gpr-desc">Distribuição atual</div><div id="gprGauge"></div></div>
   <div class="gpr-card"><h4>Próximos vencimentos</h4><div class="gpr-desc">Vencendo nos próximos 7 dias</div><div id="gprProximos"></div></div>
   <div class="gpr-card"><h4>Resumo financeiro</h4><div class="gpr-desc">Fechamento de caixa do período</div><div class="gpr-fin">
    <div class="gpr-fin-item"><div class="gpr-fin-label">Receita (recebido)</div><div class="gpr-fin-value" data-gp-fin="received">${window.__gpFinance?money(window.__gpFinance.received):'—'}</div></div>
    <div class="gpr-fin-item"><div class="gpr-fin-label">Despesas</div><div class="gpr-fin-value red" data-gp-fin="expense">${window.__gpFinance?money(window.__gpFinance.expense):'—'}</div></div>
    <div class="gpr-fin-item"><div class="gpr-fin-label">Créditos consumidos</div><div class="gpr-fin-value" data-gp-fin="credit">${window.__gpFinance?money(window.__gpFinance.credit):'—'}</div></div>
    <div class="gpr-fin-item"><div class="gpr-fin-label">Lucro real</div><div class="gpr-fin-value green" data-gp-fin="result">${window.__gpFinance?money(window.__gpFinance.result):'—'}</div></div>
   </div></div>
  </div><div id="gprOwnerSlot"></div>`;
  fin.appendChild(rel);
 }
 built=true;return true;
}
function lineChart(meses){
 const max=Math.max(...meses,1),w=720,top=18,bottom=185;
 const pts=meses.map((v,i)=>[(i*(w/11)).toFixed(1),(bottom-(v/max)*(bottom-top)).toFixed(1)]);
 const line=pts.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]).join(' ');
 const rot=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
 return `<svg viewBox="0 0 720 210" preserveAspectRatio="none" role="img" aria-label="Faturamento por mês">
 <defs><linearGradient id="gpdFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#34d399" stop-opacity=".28"/><stop offset="100%" stop-color="#34d399" stop-opacity="0"/></linearGradient></defs>
 ${[0,.33,.66,1].map(f=>{const y=(bottom-f*(bottom-top)).toFixed(1);return `<line x1="0" x2="720" y1="${y}" y2="${y}" stroke="#211e27"/><text x="2" y="${y-4}" font-size="10" fill="#706b77">R$ ${Math.round(max*f)}</text>`}).join('')}
 <path d="${line} L720 ${bottom} L0 ${bottom} Z" fill="url(#gpdFill)"/>
 <path d="${line}" fill="none" stroke="#34d399" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
 ${pts.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#a7f3d0" stroke="#0f0e13" stroke-width="2"><title>${rot[i]} — ${money(meses[i])}</title></circle>`).join('')}
 </svg><div class="gpd-labels" style="grid-template-columns:repeat(12,1fr)">${rot.map(r=>`<span>${r}</span>`).join('')}</div>`;
}
function barChart(dias){
 const max=Math.max(...dias.map(x=>x.valor),1),w=720,bottom=185,top=18,bw=56;
 const passo=w/7;
 return `<svg viewBox="0 0 720 210" preserveAspectRatio="none" role="img" aria-label="Faturamento dos últimos 7 dias">
 ${[0,.5,1].map(f=>{const y=(bottom-f*(bottom-top)).toFixed(1);return `<line x1="0" x2="720" y1="${y}" y2="${y}" stroke="#211e27"/><text x="2" y="${y-4}" font-size="10" fill="#706b77">R$ ${Math.round(max*f)}</text>`}).join('')}
 ${dias.map((x,i)=>{const h=Math.max(2,(x.valor/max)*(bottom-top)),cx=passo*i+passo/2;return `<rect x="${(cx-bw/2).toFixed(1)}" y="${(bottom-h).toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="6" fill="${i===6?'#34d399':'#3f3a52'}"><title>${x.label} — ${money(x.valor)}</title></rect>`}).join('')}
 </svg><div class="gpd-labels" style="grid-template-columns:repeat(7,1fr)">${dias.map(x=>`<span>${x.label}</span>`).join('')}</div>`;
}
function paint(d){
 if(!build())return;
 const set=(id,v)=>{const el=$(id);if(el&&el.textContent!==String(v))el.textContent=v};
 set('gpdFatMes',money(d.fatMes));
 set('gpdFatMesMeta',d.temAnt?(d.fatAnt>0?((d.fatMes>=d.fatAnt?'▲ ':'▼ ')+Math.abs(Math.round((d.fatMes-d.fatAnt)/d.fatAnt*100))+'% vs. mês anterior'):'mês anterior: '+money(d.fatAnt)):'sem base no mês anterior');
 set('gpdUlt7',money(d.ult7));set('gpdUlt7Meta',money(d.totalAno)+' no ano');
 set('gpdAtivos',d.ativos);set('gpdAtivosMeta',d.novosMes+(d.novosMes===1?' novo este mês':' novos este mês'));
 set('gpdPrevisao',money(d.previsao));
 set('gpdVencendo',d.vencendo7);set('gpdVencidos',d.vencidos);
 set('gpdRenov',d.renovMes);set('gpdTotal',d.total);
 set('gpdGrowthTitle','Crescimento em '+d.ano);
 $('gpdGrowth').innerHTML=lineChart(d.meses);
 set('gpd7Desc',money(d.ult7)+' nos últimos 7 dias');
 $('gpd7').innerHTML=barChart(d.dias7);
 $('gpdPlanos').innerHTML=d.porPlano.length?d.porPlano.map(([nome,n])=>`<div class="gpd-plan"><span>${esc(nome)}</span><b>${n}</b></div>`).join(''):'<div class="gpd-empty">Sem dados ainda.</div>';
 /* Relatórios (Financeiro) */
 const gauge=$('gprGauge');
 if(gauge){
  const total=d.total,ativos=d.ativos,venc=d.vencidos,outros=Math.max(0,total-ativos-venc);
  const pct=n=>total?Math.round(n/total*100)+'%':'0%';
  const saude=total?ativos/total:0,arco=Math.PI*105,cheio=Math.max(0,Math.min(1,saude))*arco;
  const ang=Math.PI*(1-Math.max(0,Math.min(1,saude)));
  const px=(130+105*Math.cos(ang)).toFixed(1),py=(130-105*Math.sin(ang)).toFixed(1);
  gauge.innerHTML=`<div class="gpm-gauge-wrap"><svg class="gpm-gauge" viewBox="0 0 260 152" role="img" aria-label="Saúde da carteira: ${pct(ativos)} de clientes ativos"><defs><linearGradient id="gprGaugeGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#059669"/><stop offset=".55" stop-color="#34d399"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><path d="M25 130 A105 105 0 0 1 235 130" fill="none" stroke="rgba(148,163,255,.16)" stroke-width="26" stroke-linecap="round"/><path d="M25 130 A105 105 0 0 1 235 130" fill="none" stroke="url(#gprGaugeGrad)" stroke-width="26" stroke-linecap="round" stroke-dasharray="${cheio.toFixed(1)} ${arco.toFixed(1)}"/><circle cx="${px}" cy="${py}" r="9" fill="#ecfeff" stroke="#22d3ee" stroke-width="4"/><text class="gpm-gauge-pct" x="130" y="112" text-anchor="middle">${pct(ativos)}</text><text class="gpm-gauge-label" x="130" y="134" text-anchor="middle">clientes ativos</text><text class="gpm-gauge-end" x="25" y="150" text-anchor="middle">0%</text><text class="gpm-gauge-end" x="235" y="150" text-anchor="middle">100%</text></svg><div class="gpm-gauge-total"><b>${total}</b> clientes no total</div><div class="gpm-legend"><div class="gpm-legend-row"><span class="gpm-dot green"></span>Ativos <span class="gpm-legend-pct">${pct(ativos)}</span><b>${ativos}</b></div><div class="gpm-legend-row"><span class="gpm-dot red"></span>Vencidos <span class="gpm-legend-pct">${pct(venc)}</span><b>${venc}</b></div><div class="gpm-legend-row"><span class="gpm-dot gray"></span>Outros <span class="gpm-legend-pct">${pct(outros)}</span><b>${outros}</b></div></div></div>`;
 }
 const prox=$('gprProximos');
 if(prox)prox.innerHTML=d.proximos.length?d.proximos.map(x=>`<div class="gpr-row"><span>${esc(x.name)}<br><span class="gpr-small">${esc(x.plan||'Assinatura')}</span></span><span>${String(x.due_date).slice(8,10)}/${String(x.due_date).slice(5,7)}<br><span class="gpr-small">${money(x.value)}</span></span></div>`).join(''):'<div class="gpd-empty">Nenhum vencimento nos próximos 7 dias.</div>';
 /* Cards do dono (plataforma) saem da Dashboard e vão para Relatórios. */
 const owner=$('gpOwnerDashboard'),slot=$('gprOwnerSlot');
 if(owner&&slot&&owner.parentElement!==slot)slot.appendChild(owner);
 document.querySelectorAll('#dash>.cards,#dash>.panel').forEach(x=>x.style.display='none');
 $('dash')?.classList.add('gp-modern-ready');
}
window.addEventListener('gp:finance',e=>{const f=e.detail||{};document.querySelectorAll('[data-gp-fin]').forEach(el=>{const v=money(f[el.dataset.gpFin]);if(el.textContent!==v)el.textContent=v})});
let vigia=0;
function vigiar(){
 if(vigia)return;
 const checar=async()=>{if(org&&(!$('gpDashboardModern')||!$('gpDespesaCard')))paint(await data())};
 vigia=setInterval(checar,3000);
 new MutationObserver(()=>{if(org&&!$('gpDespesaCard'))setTimeout(checar,300)}).observe(document.body,{childList:true,subtree:true});
}
async function boot(){
 style();
 for(let i=0;i<10&&!org;i++){org=await getOrg();if(!org)await new Promise(r=>setTimeout(r,1500))}
 if(!org)return;paint(await data());vigiar();
 clearInterval(timer);timer=setInterval(async()=>paint(await data()),60000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,1400));else setTimeout(boot,1400);
