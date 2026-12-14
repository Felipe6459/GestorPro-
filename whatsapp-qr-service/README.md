# WhatsApp por QR code — GestorPro

Serviço que conecta um número de WhatsApp escaneando QR code (igual ao WhatsApp Web)
e envia a cobrança automática nos dias e na hora que você escolher no painel.

> ⚠️ **Risco de banimento:** essa conexão é **não oficial**. O WhatsApp pode banir
> o número usado, principalmente com muitas mensagens iguais. Use por sua conta e
> risco, com limite diário baixo. Quem usa o painel decide ligar ou não.

## Como funciona

1. Este serviço roda **24h num servidor** e mantém a sessão do WhatsApp aberta.
2. No painel GestorPro (Dashboard → "WhatsApp por QR code"), você cola a **URL do
   serviço** e o **token**, toca em **Conectar** e escaneia o QR com o celular
   (WhatsApp → Aparelhos conectados → Conectar aparelho).
3. Você escolhe os dias (ex.: 1 dia antes e no dia), a **hora do disparo** e liga
   a cobrança automática. Ao salvar (e ao abrir o painel), a lista de clientes é
   enviada ao serviço, que dispara na hora marcada, com intervalo entre mensagens
   e limite diário. Cada cliente recebe no máximo 1 mensagem por dia por regra.

**Limitação honesta:** a lista de clientes no serviço é a da última vez que o
painel foi aberto/salvo. Cliente novo cadastrado depois entra no próximo salvamento.

## Subir na FadeHost (para testar a sua sessão)

1. Crie um app Node na FadeHost e envie os arquivos desta pasta
   (`index.js`, `package.json`, `package-lock.json`, este README).
2. Comando de start: `npm install && npm start`
   (se a FadeHost já instala as dependências, só `npm start`).
3. Variáveis de ambiente:
   - `SERVICE_TOKEN` = um token secreto inventado por você (ex.: uma senha longa).
     É esse token que você cola no painel. **Não compartilhe.**
   - `PORT` = a porta que a FadeHost indicar (se ela definir sozinha, não mexa).
   - `DATA_DIR` = pasta persistente, se a FadeHost oferecer disco (ex.: `/data`).
     Sem disco persistente, a sessão cai a cada reinício e precisa escanear de novo.
4. Pegue a URL pública do app e cole no painel junto com o token.

## Vários revendedores

O plano grátis aguenta testar **uma** sessão. Para vários revendedores, cada um
precisa da sua sessão: rode uma cópia deste serviço por revendedor ou contrate um
VPS (a partir de ~R$ 25–50/mês) e rode várias cópias com portas/tokens diferentes.

## Se o QR não aparecer

- Veja os logs do app na FadeHost: cada etapa é registrada com horário
  (versão do WhatsApp Web, tentativa, QR gerado, código de queda).
- O serviço se recupera sozinho: reconecta com espera crescente, um watchdog
  reinicia a conexão se ela travar sem QR, e sessão deslogada/corrompida é
  limpa automaticamente para gerar um QR novo.
- Rota `POST /reset` (com o token) apaga a sessão e força um QR novo.
- `GET /status` (com o token) mostra estado, último erro e idade do QR.
