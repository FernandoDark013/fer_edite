# UrsinhO_ArTs — Editor de Vídeo

Editor de vídeo em navegador feito com React, TypeScript, Tailwind CSS e `mediabunny`.

## Publicar no GitHub Pages (evitar tela branca)

Como este projeto usa **React + TypeScript + Vite**, o navegador não executa diretamente o arquivo `src/main.tsx`. Ele precisa ser compilado (`npm run build`).

1. No repositório do GitHub, vá em **Settings → Pages**.
2. Em **Build and deployment → Source**, selecione **GitHub Actions**.
3. O workflow `.github/workflows/deploy.yml` vai compilar automaticamente o projeto e publicar a pasta `dist/`.

## Rodar localmente

```bash
npm install
npm run dev
```

Para gerar a versão compilada de produção:

```bash
npm run build
npm run preview
```
