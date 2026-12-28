import{createClient}from'https://esm.sh/@supabase/supabase-js@2';
/* Aviso de renovacao no WhatsApp (2026-12-27).
   Chamado SOMENTE apos renovacao de verdade no painel
   ("Receber + renovar" e "Renovar +30d"). Edicao manual de data
   nao chama esta funcao, entao nao gera aviso.
   Usa a mesma conexao ja salva neste aparelho (URL + token do
   servico WhatsApp). Sem token salvo, nao faz nada.
   O bot tem dedupe por eventId: chamar duas vezes com o mesmo
   cliente e vencimento nao manda a mensagem de novo. */
if(!window.__gpAvisoRenovacaoBoot){
 window.__gpAvisoRenovacaoBoot=true;
 const sb=createClient('https://jbdjfmvdrwdfnuhqrprc.supabase.co','sb_publishable_3ABEFAwN_wzmSu13EyVOwQ_h5Xfmz80',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 const URL_PADRAO='https://gestorpro-whatsapp.fadehost.app';
 function cfgSalva(){
  try{
   const c=JSON.parse(localStorage.getItem('gpWhatsappQrConfig'))||{};
   return{url:String(c.url||URL_PADRAO).trim().replace(/\/$/,''),token:String(c.token||'').trim()};
  }catch{return{url:URL_PADRAO,token:''}}
 }
 window.__gpAvisoRenovacao=async function(clientId,dueDate){
  try{
   const cfg=cfgSalva();
   if(!cfg.token||!cfg.url||!clientId||!dueDate)return false;
   const{data:c,error}=await sb.from('clients').select('id,name,whatsapp,due_date').eq('id',clientId).maybeSingle();
   if(error||!c||!c.whatsapp)return false;
   const due=String(dueDate).slice(0,10);
   const r=await fetch(cfg.url+'/bot/renewal-notice',{
    method:'POST',
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.token},
    body:JSON.stringify({whatsapp:c.whatsapp,name:c.name||'',due_date:due,eventId:String(c.id)+':'+due})
   });
   return r.ok;
  }catch(e){console.warn('[Aviso renovacao]',e);return false}
 };
}
