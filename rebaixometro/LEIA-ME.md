# Rebaixômetro 2026

Site estático (um único `index.html`) para o GitHub Pages. Sincronização em tempo real e login do organizador via Firebase (plano gratuito).

## Testar agora, sem configurar nada
Abra `index.html` (ou publique) com `FIREBASE_CONFIG.apiKey` vazio: o site roda em **modo local**. Para entrar como organizador, clique em "Área do organizador" no rodapé (ou acesse `#admin`). As alterações ficam só no seu navegador (e nas abas dele). Para ensaiar o início automático: `?kickoff=2026-12-02T18:00:00-03:00`.

## Publicar de verdade (≈10 minutos)
1. **Firebase**: em https://console.firebase.google.com crie um projeto (Analytics pode ficar desligado).
2. **Firestore**: *Build > Firestore Database > Criar banco de dados* (modo produção). Aba **Regras**: cole o conteúdo de `firestore.rules` e publique.
3. **Autenticação**: *Build > Authentication > Começar*. Ative **Google** (e/ou E-mail/senha). Em *Settings > Authorized domains* adicione `SEU-USUARIO.github.io`.
4. **App web**: *Configurações do projeto > Seus apps > </>* e copie o objeto `firebaseConfig`. Cole em `FIREBASE_CONFIG` no topo do script `app` do `index.html`.
5. **Organizador**: entre uma vez no site (`#admin`) com sua conta; ela será recusada. Em *Authentication > Users* copie o **UID**. Em Firestore crie a coleção `admins` com um documento cujo **ID é o seu UID** (pode ter um campo qualquer, ex.: `ok: true`). Recarregue e entre de novo.
6. **GitHub Pages**: suba `index.html` e a pasta `escudos/` num repositório; *Settings > Pages > Deploy from a branch*.
7. **Reinicie a rodada** no painel do organizador (botão "Reiniciar rodada") antes de divulgar, para gravar o estado inicial.

> A chave `apiKey` do Firebase é pública por desenho; quem protege os dados são as regras do Firestore (somente quem tem `admins/<uid>` grava).

## Escudos
Coloque os arquivos em `escudos/<id>.svg` ou `.png` (sem distorção). Ids: flamengo, palmeiras, cruzeiro, fluminense, athletico, bahia, santos, atletico-mg, bragantino, vasco, saopaulo, coritiba, corinthians, mirassol, vitoria, botafogo, internacional, gremio, remo, chapecoense. Sem o arquivo, o site mostra um escudo genérico com as cores e a sigla do clube (não é o escudo oficial). Use imagens de que você tenha direito de uso.

## Operação durante os jogos
- Às 21h30 (Brasília) todos os cartões começam sozinhos em 00:00 (1º tempo).
- Por jogo: **ZERO** (parado em 00:00), **1T** (começa agora), **INTERVALO**, **2T** (começa em 45:00), **ENCERRAR**. Gols com − / + ou digitando.
- Acima de 45:00 / 90:00 o relógio mostra os acréscimos (`45:00 +2:10`).
- O relógio usa a hora do servidor (cabeçalho `Date` do próprio site), então celulares com hora errada não desalinham.
- "Classificação e probabilidades" permite corrigir pontos, vitórias, gols e cartões, e as probabilidades pré-jogo.

## Antes de divulgar: conferir
- Classificação após a 37ª rodada (padrão do código: fonte secundária; **conferir com a CBF**).
- Jogos, mandos e horário da 38ª rodada.
- Probabilidades pré-jogo (transcritas da especificação; conferir no site da UFMG).

## Limites do modelo
- Ao vivo: Poisson com médias ajustadas às probabilidades 1×2 da UFMG, aplicadas ao tempo restante. **Não calibrado com dados históricos**; não modela cartões, escalação nem efeito do placar. Por isso o site chama os números de "estimativa própria".
- Desempate: pontos, vitórias, saldo, gols pró, cartões (se preenchidos), sorteio. **Confronto direto não está implementado** (exigiria os resultados dos jogos do turno e returno entre os clubes empatados).
