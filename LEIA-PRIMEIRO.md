# ShapeUp — pacote preparado para GitHub Pages

## Como colocar pelo celular

1. No repositório `Shapeup`, envie a pasta `shapeup-mobile` e a pasta `.github`, mantendo essa estrutura na raiz do repositório.
2. Faça commit na branch `main`.
3. No GitHub, abra **Settings → Pages**.
4. Em **Build and deployment → Source**, selecione **GitHub Actions**.
5. Abra a aba **Actions** e aguarde o fluxo **Build and deploy ShapeUp to GitHub Pages** terminar com sucesso.
6. Abra `https://brunonununogueira-cmd.github.io/Shapeup/`.

## Importante

- O Vite usa `base: './'` para gerar caminhos relativos, compatíveis com `/Shapeup/` e com Capacitor.
- O workflow compila `shapeup-mobile` e publica `shapeup-mobile/dist`.
- Publicar o site **não gera nem atualiza o APK Android**. O APK exige uma compilação Android separada.
- Não publique `.env.local` nem chaves privadas. As chaves públicas RevenueCat devem ser configuradas separadamente.
- Este workflow espera que a pasta `shapeup-mobile` fique na raiz do repositório. Preserve os outros arquivos que já existirem.
