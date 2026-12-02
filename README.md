# O Padrão Certo — site do livro

![Capa do livro O Padrão Certo](src/assets/cover.png)

Site de **O Padrão Certo — Padrões de projeto em Java 21: quando usar, quando
evitar e por quê**, de **Paulo Roberto Menezes**.

Feito com [Astro](https://astro.build) + [Starlight](https://starlight.astro.build):
12 capítulos, dedicatória, prefácio, busca em português, tema claro/escuro e
download do PDF completo.

## Requisitos

- Node.js 20+ (`node -v`)
- Sem Docker: o PDF continua sendo gerado pelo projeto do livro

## Rodar localmente

```bash
npm install
npm run dev      # http://localhost:4321
```

## Estrutura

```
src/content/docs/
  index.mdx              # capa / home
  dedicatoria.md         # gerado a partir de design_patterns_20/frontmatter/
  prefacio.md
  capitulos/*.md         # os 12 capítulos
public/
  downloads/o-padrao-certo.pdf
  scripts/mermaid.js     # renderiza os diagramas no navegador
scripts/sync-conteudo.py # re-sincroniza tudo a partir do livro
astro.config.mjs         # título, sidebar, base e URLs
```

## Conteúdo é sincronizado, não editado aqui

A **fonte única de verdade** é o projeto do livro
(`../design_patterns_20/capitulos/*.md`). Depois de mudar um capítulo lá:

```bash
python3 scripts/sync-conteudo.py   # copia capítulos, prefácio, dedicatória, capa e PDF
npm run build
```

Não edite `src/content/docs/capitulos/` à mão — as alterações serão
sobrescritas na próxima sincronização.

## Publicar no GitHub Pages

1. Crie o repositório `book-design-patterns` no GitHub e envie este projeto:
   ```bash
   git init
   git add .
   git commit -m "Livro O Padrão Certo — primeira publicação"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/book-design-patterns.git
   git push -u origin main
   ```
2. No repositório: **Settings → Pages → Build and deployment → Source:
   GitHub Actions**.
3. Troque `SEU-USUARIO` em `astro.config.mjs` (aparece em `SITE` e `REPO`).
4. A cada `git push` o workflow `.github/workflows/deploy.yml` builda e publica.

Se o site for para um domínio próprio, troque `BASE` por `''` em
`astro.config.mjs` e atualize os links absolutos do herói em
`src/content/docs/index.mdx`.

### Rodando o build manualmente

```bash
npm run build     # gera dist/
npm run preview   # serve dist/ em http://localhost:4321
```

## Licença

- **Texto**: CC BY-SA 4.0 — pode copiar e adaptar, citando a autoria e
  mantendo a mesma licença.
- **Código**: MIT.
