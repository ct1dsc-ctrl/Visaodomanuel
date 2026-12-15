# Visão do Manuel — 0.4 experimental (Groq)
Aplicação web independente da Bisca. Câmara traseira, deteção local de alterações de imagem, descrição automática por IA e síntese de voz do navegador em português de Portugal. Não é um sistema de navegação ou segurança. Não usar em deslocações como substituto da bengala/cão-guia.

## Executar
Node.js 22 ou superior, sem dependências externas. Definir `GROQ_API_KEY` de uma conta Groq no plano gratuito sem faturação ativa e `ACCESS_CODE` (código privado forte e aleatório). Nunca publicar estes valores no GitHub. Modelo fixo qwen/qwen3.8-27b. Máximo de 60 pedidos por dia (pode reduzir com MAX_REQUESTS_PER_DAY); contador em memória reinicia com o processo, não é limite financeiro garantido. A quota do fornecedor prevalece. Intervalo mínimo de 25 segundos. Se a Groq responder 429, interrompe a análise, sem serviço pago de reserva. Executar npm start. Render gratuito, HTTPS, build npm install && npm test. O plano da conta Groq deve permanecer gratuito; não ativar faturação. A chave e a quota reais ainda necessitam validação.

## Testar
`npm test`. No telemóvel Android: abrir HTTPS no Chrome, introduzir código, iniciar, autorizar câmara, aguardar descrição, rodar lentamente a câmara num local seguro, verificar se fala quando muda o cenário e se evita repetições, repetir a última descrição sem um novo pedido à IA, desligar a câmara para verificar o aviso, parar e verificar que câmara e fala param. Confirmar navegação TalkBack, idioma e foco. O protótipo ainda não foi ensaiado com hardware Android ou API real. Nesta versão a IA descreve apenas a imagem atual; a deteção de mudanças continua a ser local, sem enviar a imagem anterior. A deteção é por alteração visual, não por sensor de rotação; não é vídeo em tempo real. O limiar e os intervalos são experimentais.

## Privacidade
Sem armazenamento de imagens no servidor da aplicação; uma imagem selecionada de cada vez são enviadas à API Groq, sujeitas às políticas de tratamento de dados do fornecedor. Consultar https://console.groq.com/docs/your-data e os controlos de privacidade da conta. Evitar imagens pessoais, documentos e terceiros; utilizar objetos domésticos para os testes. A aplicação não pede microfone. As imagens anteriores ficam em memória até parar. Não usar com dados confidenciais; evitar pessoas sem autorização. A página é pública se alojada publicamente, mas o endpoint da API exige um código privado. Para testes pessoais apenas; não é uma arquitetura de produção. Parar ao sair da página. Sem integração Ray-Ban Meta.

## Alterações 0.2
Botão para repetir a última descrição sem consumir um pedido à API; aviso de espera pela primeira descrição; interrupção quando a câmara é desligada; limpeza da descrição ao parar. Configuração Render Blueprint incluída, ainda não publicada.

## Alterações 0.3
Foco exclusivo na descrição do ambiente, sem modo de leitura de texto. Durante a fala ou um pedido de descrição, um toque, foco ou ativação recebido pela página cancela a síntese de voz e suspende a descrição automática durante oito segundos. Interações durante a pausa renovam o intervalo. A câmara continua ativa. Uma resposta de IA iniciada antes da interrupção não é lida automaticamente, mas pode ser repetida manualmente. O botão Silenciar voz fornece alternativa explícita. O TalkBack pode consumir gestos antes de chegarem à página; confirmar no Android real. Se o navegador não disponibilizar síntese de voz, não é possível garantir o cancelamento de uma leitura feita pelo próprio leitor de ecrã.

## Alterações 0.4
Motor Groq visual, sem fallback pago; limite de 60 pedidos por dia e intervalo de 25 segundos. A versão 0.3 está preservada no histórico Git. Mantém os controlos TalkBack, interrupção de voz e pausa de oito segundos; não inclui leitura de textos. API real e telemóvel ainda por testar.
