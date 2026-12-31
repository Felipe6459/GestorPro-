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
  /* Correcao 2026-12-31: o token so existia no localStorage se o
     dono ja tivesse salvado/testado na aba WhatsApp NESTE aparelho;
     sem isso o aviso morria em silencio. Agora cai para o campo de
     token ja preenchido na aba WhatsApp (mesma conexao do painel). */
  try{
   const c=JSON.parse(localStorage.getItem('gpWhatsappQrConfig'))||{};
   const campo=document.getElementById('gpQrToken');
   const token=String(c.token||(campo?campo.value:'')||'').trim();
   return{url:String(c.url||URL_PADRAO).trim().replace(/\/$/,''),token};
  }catch{return{url:URL_PADRAO,token:''}}
 }
 function falhou(motivo){
  console.warn('[Aviso renovacao]',motivo);
  alert('⚠️ A renovação foi salva, mas o aviso no WhatsApp NÃO foi enviado ('+motivo+'). Confira a aba WhatsApp do painel e avise o cliente manualmente se precisar.');
  return false;
 }
 window.__gpAvisoRenovacao=async function(clientId,dueDate){
  try{
   const cfg=cfgSalva();
   if(!cfg.token||!cfg.url)return falhou('conexão do WhatsApp não configurada neste aparelho');
   if(!clientId||!dueDate)return falhou('dados da renovação incompletos');
   const{data:c,error}=await sb.from('clients').select('id,name,whatsapp,due_date').eq('id',clientId).maybeSingle();
   if(error)return falhou('não consegui ler o cliente no banco');
   if(!c||!c.whatsapp)return falhou('cliente sem WhatsApp cadastrado');
   const due=String(dueDate).slice(0,10);
   const r=await fetch(cfg.url+'/bot/renewal-notice',{
    method:'POST',
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.token},
    body:JSON.stringify({whatsapp:c.whatsapp,name:c.name||'',due_date:due,eventId:String(c.id)+':'+due})
   });
   if(!r.ok)return falhou('o serviço do WhatsApp respondeu erro '+r.status);
   const j=await r.json().catch(()=>({}));
   if(j.sent===false)return falhou('o bot não confirmou o envio (número inválido, duplicado ou WhatsApp desconectado)');
   return true;
  }catch(e){return falhou('falha de conexão com o serviço do WhatsApp')}
 };
}
