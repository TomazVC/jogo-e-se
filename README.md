# E se...?

Jogo de perguntas para jogar com amigos: crie uma sala, mande o link, respondam ao mesmo tempo e reajam às respostas.

- 90 perguntas em 6 categorias, 5 a 10 por partida (ou quantidade surpresa), sem repetir na mesma sala enquanto houver inéditas
- Tempo para responder (10 s a 3 min) e para ler (5 s a 2 min) configuráveis
- Até 12 pessoas, várias partidas na mesma sala
- `/presencial`: a versão original, para jogar em um celular só

## Publicar na Vercel

Importe este repositório em https://vercel.com/new e clique em **Deploy**. Não há build, variável de ambiente nem banco: o `vercel.json` já diz tudo. Cada push na `main` publica de novo.

## Como funciona sem servidor

A Vercel só entrega os arquivos. Os navegadores conversam por três brokers MQTT públicos (EMQX, HiveMQ e shiftr.io) ao mesmo tempo; basta um estar no ar.

- As mensagens são cifradas (AES-GCM) com uma chave derivada do código da sala. O código fica depois do `#` no link e não é enviado à Vercel nem aos brokers. Quem tem o link entra na sala.
- Um dos navegadores coordena a partida. Se ele sai ou dorme, outro assume.
- Nada é gravado em servidor. Quando todos fecham o jogo, a sala acaba. Recarregar a página mantém a sessão da aba.
- Os brokers são gratuitos e sem garantia de disponibilidade. Para trocar, edite `BROKERS` em `public/src/net.js` e o `connect-src` do `vercel.json`.
- É um jogo entre amigos: alguém com conhecimento técnico na sala conseguiria ver respostas antes da hora.

## Desenvolver

Sem dependências; precisa do Node 22 ou mais novo.

```
npm start      # http://localhost:4173
npm test       # regras da sala, com rede e relógio simulados
npm run e2e    # partida real com 3 navegadores (Chrome instalado, npm start rodando)
```

Perguntas em `public/src/questions.js`, regras em `room.js`, rede em `net.js`, telas em `app.js`.
