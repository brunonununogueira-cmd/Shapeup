# ShapeUp Mobile — pagamentos Apple e Google

Este pacote parte do `index.html` enviado pelo usuário. A interface continua em HTML/CSS/JavaScript; o Capacitor cria os projetos nativos Android/iOS e o RevenueCat integra StoreKit (Apple) e Google Play Billing.

## O que já foi preparado no código

- Aba Premium na navegação.
- Tela de assinatura com compra mensal, restauração e atualização de status.
- Integração com RevenueCat usando o ID autenticado do Supabase como `appUserID`.
- Entitlement esperado: `shapeup_premium`.
- Pacote mensal esperado na Offering atual do RevenueCat.
- Treinos intermediários e avançados bloqueados para quem não tem Premium; os treinos iniciantes continuam gratuitos.
- O preço é lido do produto retornado pela loja; não é inventado nem fixado no HTML.

**Ainda não está pronto para cobrar dinheiro real.** Faltam as chaves públicas de cada app RevenueCat, os produtos configurados nas lojas, as contas de desenvolvedor e a geração/assinatura dos projetos nativos.

## 1. Identificadores

O Capacitor está configurado com `com.shapeup.app`. Use exatamente o mesmo identificador (package name / bundle ID) ao criar os apps nas lojas e no RevenueCat. Se já criou os apps com outro identificador, altere `appId` em `capacitor.config.ts` antes de adicionar as plataformas.

## 2. Configurar RevenueCat

1. Crie uma conta/projeto no RevenueCat.
2. Adicione um app Android com o package name e um app iOS com o bundle ID do Capacitor.
3. Crie um Entitlement com o identificador exato `shapeup_premium`.
4. Crie uma Offering chamada `default` e marque-a como Current.
5. Adicione à Offering um pacote mensal (package type Monthly) ligado ao produto de assinatura mensal de cada loja.
6. Copie as **public SDK keys** de Android e iOS do RevenueCat.
7. Copie `.env.example` para `.env.local` e preencha `VITE_RC_APPLE_API_KEY` e `VITE_RC_GOOGLE_API_KEY`.

Não use Secret API Keys do RevenueCat no aplicativo. Não publique o arquivo `.env.local` em repositórios públicos.

## 3. Criar produtos nas lojas

Use um identificador consistente, por exemplo `shapeup_premium_monthly`, em cada loja, respeitando o cadastro individual de cada plataforma.

- **Google Play Console:** crie a assinatura e pelo menos um base plan mensal, defina o preço nos países disponíveis e ative o produto para testes.
- **App Store Connect:** crie uma assinatura auto-renovável mensal dentro de um grupo de assinaturas, defina o preço, localização, nome e descrição. O contrato de apps pagos e os dados bancários/fiscais precisam estar ativos para vender.
- Vincule os produtos de loja aos produtos correspondentes no RevenueCat e ao entitlement `shapeup_premium`.

O valor final mostrado no app será o preço localizado devolvido pela loja. Configure R$ 29,90 (ou o valor escolhido) no painel de cada loja; o app não consegue impor esse preço por código.

## 4. Instalar e gerar projetos nativos

Requisitos: Node.js compatível com Vite 7 (Node 20.19+ ou 22.12+ recomendado), npm, Android Studio para Android e macOS com Xcode para iOS.

```bash
npm install
npm run build
npx cap add android
npx cap add ios
npx cap sync
```

Para abrir os projetos:

```bash
npx cap open android
npx cap open ios
```

A plataforma iOS só pode ser criada/compilada e assinada com macOS e Xcode.

## 5. Ajustes nativos obrigatórios

### Android

No `AndroidManifest.xml`, confirme que a Activity principal usa `android:launchMode="standard"` ou `singleTop`. O template Capacitor pode criar `singleTask`; altere conforme a documentação RevenueCat para evitar cancelamento do fluxo de compra quando o usuário alternar para o app do banco.

### iOS

No Xcode, selecione o target do app e habilite a capability **In-App Purchase**. Use Swift 5 ou superior. O projeto Capacitor 8 usa Swift Package Manager para as dependências do RevenueCat.

## 6. Testes

- Configure usuários de teste/sandbox nas lojas e teste compras sem cobrança real.
- Também é possível começar com o RevenueCat Test Store, mas use as chaves reais de cada loja em builds de produção. Nunca envie um app para as lojas com uma Test Store API key.
- Teste compra nova, compra cancelada pelo usuário, compra pendente, restauração, expiração, renovação, falha de cobrança e troca de aparelho com a mesma conta ShapeUp.
- Teste com o mesmo usuário Supabase em Android e iOS para confirmar o entitlement multiplataforma.

## 7. Observações de segurança e publicação

- O estado Premium não é gravado como uma flag confiável no `localStorage`; ele é consultado no RevenueCat após login.
- O app associa o usuário Supabase ao RevenueCat por UUID para reconhecer a assinatura em diferentes aparelhos.
- Se futuramente endpoints ou conteúdo no backend precisarem de proteção Premium, implemente webhook RevenueCat com validação no servidor e autorização no Supabase. Nunca aceite do cliente um simples `isPremium: true`.
- Inclua no app links/fluxos claros para termos, política de privacidade, suporte, restauração e gerenciamento/cancelamento da assinatura.
- Assinaturas de funcionalidades digitais dentro dos apps devem seguir as regras de cobrança das lojas. A Apple exige que a oferta de assinatura seja funcional, transparente e tenha valor contínuo.
- Antes de publicar, revise os treinos e conteúdos de alimentação com profissionais qualificados e conclua a revisão de privacidade/LGPD.

## Documentação oficial

- RevenueCat Capacitor: https://www.revenuecat.com/docs/getting-started/installation/capacitor
- RevenueCat Quickstart: https://www.revenuecat.com/docs/getting-started/quickstart
- Google Play Billing: https://developer.android.com/google/play/billing/integrate
- Apple App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- Apple subscriptions: https://developer.apple.com/app-store/subscriptions/


## 8. Checkout PIX (versão web)

Foi adicionada a página `pix-premium.html`, aberta pelo botão da aba Premium. Ela exibe o QR Code e o código PIX informado pelo responsável pelo app, no valor de R$ 19,90.

**Limitação importante:** este é um PIX estático. O HTML apenas mostra o código e permite copiá-lo; ele não recebe confirmação do banco, não verifica pagamento e não libera o Premium automaticamente. Não existe segurança em liberar acesso com base em um botão "já paguei". Para automatizar, será necessário integrar uma API de pagamentos (por exemplo, Mercado Pago) com um backend/webhook que valide a transação e atualize o usuário no Supabase. Até isso ser implementado, a conferência e liberação precisam ser manuais.
