# Visão do Manuel — prova de compatibilidade Meta
Protótipo isolado no ramo experimental/meta-gen3. Não modifica a versão web nem usa a Groq, não grava fotografias nem envia pixels para o servidor. Usa o SDK oficial Meta Wearables Device Access Toolkit 1.1.1 e desativa a análise de utilização opcional do SDK. O SDK e a Meta AI continuam a precisar de ligação à internet e autorização do utilizador para registo. O SDK não é um acesso genérico de câmara Bluetooth.

## Compilação
Gradle 8.14.1, JDK 17 e Android SDK 36. Executar no diretório android-prototipo-meta:
`gradle :app:testDebugUnitTest :app:assembleDebug`.
O APK debug resultante estará em app/build/outputs/apk/debug/app-debug.apk. Identificador pt.visaodomanuel.probe. Apenas instalação de teste, não publicação na Play Store.

## Teste em dispositivo real
1. Emparelhar os Ray-Ban Meta Gen 3 com a aplicação Meta AI oficial e atualizar firmware/app.
2. Ativar Modo de programador na Meta AI, segundo a documentação oficial. Os placeholders 0 permitem teste local; a produção exige projeto e credenciais próprias no Wearables Developer Center.
3. Instalar o APK compilado e abrir Visão do Manuel — Teste Meta. Com TalkBack, navegar pelos botões Ligar à Meta, Testar câmara dos óculos, Parar teste e Ouvir estado. Autorizar dispositivos próximos e depois a câmara dentro da Meta AI.
4. Sucesso: a app recebe pelo menos cinco fotogramas descodificados distintos (com dimensões e dados plausíveis), anuncia a resolução e fecha a sessão. Usa a configuração LOW, 7 fps. Não pede a câmara do telefone.
5. Se o teste não funcionar, registar a mensagem exata, modelo e versão de firmware. Nenhum dispositivo disponível, recusa de autorização, timeout e erros de stream são diferentes e não demonstram por si só incompatibilidade. Confirmar também que o dispositivo selecionado é efetivamente o Gen 3 e que o telefone não está ligado a outros óculos.
6. Só depois de receber imagens reais dos Gen 3 avançar para seleção independente da origem e integração segura do motor de descrição da versão web.

A aplicação não é auxílio de navegação. Não deve ser utilizada como substituto de bengala/cão-guia. A Meta documenta o streaming para vários modelos mas a FAQ à data de 15/12/2026 não enumera expressamente os Gen 3: a receção real é imprescindível. O teste unitário verifica apenas os critérios de evidência, não hardware. O modo local não envia imagens para a Groq; a SDK pode estabelecer comunicações necessárias à Meta.

Referências oficiais:
- https://developers.meta.com/wearables/faq/
- https://github.com/meta/meta-wearables-dat-android
- https://wearables.developer.meta.com/docs/develop/dat/
