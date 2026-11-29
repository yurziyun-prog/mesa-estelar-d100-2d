# Sincronização 2D com Firestore

Proposta para um projeto Firebase exclusivo do 2D, com uma base Firestore e autenticação anônima habilitada. As regras deste diretório são um rascunho para esse projeto isolado. Publicá-las como arquivo completo no projeto da Mesa original substituiria suas regras atuais.

O modelo segue o mapa da Mesa original: o Mestre publica os documentos da campanha, e cada jogador escreve a posição do próprio personagem. Os participantes observam as mudanças pelo Firestore. O jogador entra com uma conta anônima criada em segundo plano e informa um código gerado pelo Mestre.

## Contrato da primeira etapa

- O Mestre inicia a campanha com uma conta autenticada e cria um documento de posição para cada personagem liberado.
- O navegador do Mestre gera um código de 192 bits com `crypto.getRandomValues`. O documento de convite é identificado pelo SHA-256 do código; deve ter validade definida. O código em texto puro nunca vai para o banco.
- O navegador do jogador autentica anonimamente, calcula o SHA-256 do código, lê apenas o convite correspondente e grava o vínculo do próprio UID com aquele personagem. As regras conferem o convite também a cada acesso à campanha.
- O cliente escuta as posições pelo Firestore. Envia a posição em lotes enquanto o personagem se move e grava a posição final quando ele para. Usa transação ou controle de revisão para lidar com dois clientes.
- O Mestre pode revogar o convite. As regras recusam novas gravações quando ele está revogado ou vencido.
- A primeira versão das regras trata somente acesso e posições em um mesmo andar. Os documentos de posição devem carregar apenas dados públicos da miniatura: as regras dão acesso de leitura ao documento inteiro para quem participa da campanha.

## Antes de ativar

Testar as regras com o emulador do Firestore, incluindo acesso sem convite, código revogado, tentativa de operar outro personagem, revisão concorrente e escuta depois de fechar o navegador do Mestre. Integrar o cliente 2D e testar em dois navegadores. Validar o tamanho, o recorte e a publicação do mapa e dos dados visíveis separadamente; não colocar o JSON privado do Mestre em documentos compartilhados.

Inventário, compras, combate e IA ainda exigem regras próprias. O Firestore permite validar leituras e gravações; ele não executa o atual laço do jogo quando o Mestre fecha a aba.

## Cliente 2D

O cliente já carrega a configuração de `firebase/campaign-config.js`. Com o valor `null`, continua usando o fluxo anterior. Para configurar o teste:

1. Use um projeto Firebase isolado no plano Spark. Habilite os provedores **E-mail/senha** e **Anônimo**. Crie a conta de Mestre e cadastre o domínio do site nos domínios autorizados de Authentication.
2. Valide e publique as regras deste diretório nesse projeto. Insira a configuração pública do aplicativo web em `campaign-config.js`.
3. No 2D, entre com a conta de Mestre em **Acesso de jogador**, clique em **Publicar na nuvem** e gere os códigos. Cada novo código invalida o anterior para aquele personagem e vence em sete dias.
4. Teste dois jogadores em perfis separados. Feche a aba do Mestre, mova um personagem e confirme a mudança no outro navegador. Reabra o link e confirme a posição salva. Depois gere um código novo e verifique que o anterior foi revogado.

O cliente publica o mapa e a ficha visível aos jogadores separadamente da posição. As posições são gravadas em transações, com intervalo mínimo de 900 ms, enquanto o movimento local continua fluido entre os envios. O Mestre inscrito no mapa recebe posições de jogadores sem importar o banco de novo. Para o protótipo, o estado compartilhado cobre apenas posições no mesmo andar. Ações como comprar ou atacar, troca de andar e NPCs autônomos ainda não foram conectadas ao Firestore. As posições são simuladas no cliente e as regras restringem autoria, campos, limites e revisão; elas não validam a colisão com paredes no servidor.
