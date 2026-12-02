// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// Caminho base do site (GitHub Pages de projeto: /book-design-patterns/).
// Se publicar num domínio próprio, troque por ''.
const BASE = '/book-design-patterns';

// TODO: troque SEU-USUARIO pelo seu usuário do GitHub.
const SITE = `https://SEU-USUARIO.github.io${BASE}`;
const REPO = 'https://github.com/SEU-USUARIO/book-design-patterns';

export default defineConfig({
  base: BASE,
  site: SITE,
  integrations: [
    starlight({
      title: 'O Padrão Certo',
      locales: { root: { label: 'Português', lang: 'pt-BR' } },
      description:
        'Padrões de projeto em Java 21: quando usar, quando evitar e por quê. 21 padrões, trade-offs honestos e arquitetura.',
      logo: {
        src: './src/assets/cover.png',
        alt: 'Capa de O Padrão Certo',
      },
      social: [{ icon: 'github', label: 'GitHub', href: REPO }],
      head: [
        {
          tag: 'script',
          attrs: { type: 'module', src: `${BASE}/scripts/mermaid.js` },
        },
      ],
      sidebar: [
        {
          label: 'Comece por aqui',
          items: [
            { label: 'Dedicatória', slug: 'dedicatoria' },
            { label: 'Prefácio', slug: 'prefacio' },
          ],
        },
        {
          label: 'Capítulos',
          autogenerate: { directory: 'capitulos' },
        },
        {
          label: 'Leia offline',
          items: [
            {
              label: 'Baixar o PDF',
              link: `${BASE}/downloads/o-padrao-certo.pdf`,
            },
          ],
        },
      ],
      editLink: { baseUrl: `${REPO}/edit/main/` },
      customCss: ['./src/styles/custom.css'],
      lastUpdated: true,
    }),
  ],
});
