# Campanha online do Mesa Estelar 2D

O servidor executa as regras do jogo em uma instância Chromium própria. Ele valida o código do personagem, encaminha as ações do jogador às regras existentes e grava a campanha em disco. O serviço segue atendendo os jogadores quando o Mestre fecha o navegador.

## Executar

Em um host com Node.js e suporte a Chromium:

```sh
cd server
npm install
npx playwright install --with-deps chromium
export MESA_ADMIN_KEY="$(openssl rand -hex 32)"
export MESA_DATA_DIRECTORY=/caminho/para/volume-persistente
npm start
```

Use proxy HTTPS para servir a porta 8787. Mantenha a chave do Mestre em segredo e preserve o volume entre reinicializações. Configure uma única instância por volume. O endereço HTTP local para teste é `http://127.0.0.1:8787/`.

## Testar o fluxo

1. Abra o endereço do servidor, importe uma cópia do JSON da campanha e entre no modo Mestre.
2. Em **Acesso de jogador**, informe a chave do Mestre e publique a campanha. Gere um código para cada personagem. Um código novo invalida o anterior para aquele personagem.
3. Em dois navegadores ou perfis distintos, abra o link de jogador indicado na tela e entre com os códigos. Feche a aba do Mestre. Mova um personagem e confira sua posição no segundo navegador. Abra a campanha de novo e confirme que a posição foi salva.
4. Para consultar a versão do servidor como Mestre, use **Baixar campanha**. O servidor rejeita uma publicação baseada em revisão antiga para preservar as ações que os jogadores já fizeram.

A prova automatizada do armazenamento e do controle por personagem roda com `npm test`. O teste de dois navegadores exige o Chromium e o servidor em execução.

Nesta etapa, a publicação e o download da campanha pelo Mestre são manuais. A simulação executa comandos de jogadores. O relógio e a autonomia dos NPCs ainda dependem do laço local do jogo e precisam de integração com o servidor. O endereço do GitHub Pages permanece no modo local até a integração com um servidor público.
