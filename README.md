# Visão do Manuel — 0.3 experimental
Aplicação web independente da Bisca. Câmara traseira, deteção local de alterações de imagem, descrição automática por IA e síntese de voz do navegador em português de Portugal. Não é um sistema de navegação ou segurança. Não usar em deslocações como substituto da bengala/cão-guia.

## Executar
Node.js 22 ou superior, sem dependências externas. Definir as variáveis de ambiente `OPENAI_API_KEY` (chave de API, nunca no navegador) e `ACCESS_CODE` (código privado forte e aleatório). `OPENAI_MODEL` opcional (por defeito gpt-4.1-mini, confirmar disponibilidade na conta), `MAX_REQUESTS_PER_DAY` opcional (por defeito 120 pedidos, contador em memória por processo, reinicia ao reiniciar o servidor; não é limite financeiro garantido). Executar `npm start`. Localmente, abrir `http://localhost:3000`. Num telemóvel remoto usar um alojamento HTTPS, por exemplo Render. Build: `npm install`; start: `npm start`. Não publicar a chave ou o código de acesso no GitHub. A API é faturada separadamente da assinatura ChatGPT; configurar limites/alertas de despesa na conta de API.

## Testar
`npm test`. No telemóvel Android: abrir HTTPS no Chrome, introduzir código, iniciar, autorizar câmara, aguardar descrição, rodar lentamente a câmara num local seguro, verificar se fala quando muda o cenário e se evita repetições, repetir a última descrição sem um novo pedido à IA, desligar a câmara para verificar o aviso, parar e verificar que câmara e fala param. Confirmar navegação TalkBack, idioma e foco. O protótipo ainda não foi ensaiado com hardware Android ou API real. A deteção é por alteração visual, não por sensor de rotação; não é vídeo em tempo real. O limiar e os intervalos são experimentais.

## Privacidade
Sem armazenamento de imagens no servidor da aplicação; as imagens selecionadas e uma anterior são enviadas à API OpenAI, sujeitas às políticas do fornecedor; `store:false` não significa ausência absoluta de retenção. A aplicação não pede microfone. As imagens anteriores ficam em memória até parar. Não usar com dados confidenciais; evitar pessoas sem autorização. A página é pública se alojada publicamente, mas o endpoint da API exige um código privado. Para testes pessoais apenas; não é uma arquitetura de produção. Parar ao sair da página. Sem integração Ray-Ban Meta.

## Alterações 0.2
Botão para repetir a última descrição sem consumir um pedido à API; aviso de espera pela primeira descrição; interrupção quando a câmara é desligada; limpeza da descrição ao parar. Configuração Render Blueprint incluída, ainda não publicada.

## Alterações 0.3
Foco exclusivo na descrição do ambiente, sem modo de leitura de texto. Durante a fala ou um pedido de descrição, um toque, foco ou ativação recebido pela página cancela a síntese de voz e suspende a descrição automática durante oito segundos. Interações durante a pausa renovam o intervalo. A câmara continua ativa. Uma resposta de IA iniciada antes da interrupção não é lida automaticamente, mas pode ser repetida manualmente. O botão Silenciar voz fornece alternativa explícita. O TalkBack pode consumir gestos antes de chegarem à página; confirmar no Android real. Se o navegador não disponibilizar síntese de voz, não é possível garantir o cancelamento de uma leitura feita pelo próprio leitor de ecrã.
