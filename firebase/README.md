# Mesa Estelar 2D no Firebase compartilhado

A integração reutiliza as contas e a propriedade das fichas de `d100-mesa-estelar`. As regras para publicar nesse projeto estão em `shared-project/firestore.rules`. Elas foram montadas a partir das regras completas copiadas do Console e acrescentam as coleções do 2D. O arquivo `firestore.rules` deste diretório é o rascunho anterior de um projeto isolado e não se aplica ao projeto compartilhado.

## Ativação

1. No projeto `d100-mesa-estelar`, confira que **E-mail/senha** está habilitado em Authentication e que o domínio do site consta em **Domínios autorizados**. O fluxo atual usa as contas já cadastradas.
2. Compare `shared-project/firestore.rules` com as regras que estão publicadas na aba **Firestore → Regras**. Valide no simulador o acesso do dono e a recusa de outra conta. O Storage fica com suas regras atuais.
3. Publique as regras combinadas e configure `campaign-config.js` com a configuração web pública de `d100-mesa-estelar`. Com o valor `null`, o site mantém o fluxo anterior.
4. Importe as fichas da Mesa original no 2D, coloque os personagens no mapa e use **Acesso de jogador → Publicar na nuvem** com a conta do Mestre.
5. Teste com duas contas em perfis de navegador diferentes. Cada conta deve receber só a própria ficha. Feche a aba do Mestre, mova um personagem e confirme a mudança na outra conta. Saia e volte para conferir a posição salva.

O vínculo usa o ID da ficha importada para consultar o campo `dono` no documento original do Firestore. O jogador não escolhe um proprietário e as regras verificam o dono original a cada leitura da ficha do 2D e gravação da posição. Personagens criados apenas no 2D ficam fora da publicação até existir um vínculo explícito. Com mais de uma ficha publicada para a mesma conta, o jogador escolhe entre as próprias fichas.

As posições são atualizadas por transação, com intervalo mínimo de 900 ms durante o movimento. O Mestre recebe as posições sem importar o banco novamente. A primeira etapa sincroniza o movimento no mesmo andar; compras, ataques, escadas e NPCs autônomos ainda não estão conectados. As regras validam autoria, campos, limites e revisão. A colisão com paredes é simulada pelo cliente.
