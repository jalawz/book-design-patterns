/* Renderiza os blocos ```mermaid com Mermaid v11 (carregado via CDN).

   O Starlight usa o Expressive Code, que transforma os blocos em
   `<pre data-language="mermaid"><code><div class="ec-line">…`.
   Por isso lemos o código linha a linha e o reconstruímos antes de renderizar.
*/
import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';

mermaid.initialize({
  startOnLoad: false,
  theme: 'neutral',
  securityLevel: 'loose',
  fontFamily: 'inherit',
  themeVariables: {
    fontSize: '15px',
    primaryColor: '#eef3f9',
    primaryBorderColor: '#1f3a5f',
    primaryTextColor: '#1b2430',
    lineColor: '#5c6b7f',
  },
});

let seq = 0;

/** Reconstrói o código-fonte original de um bloco do Expressive Code. */
function fonteDe(pre) {
  const linhas = Array.from(pre.querySelectorAll('.ec-line'));
  if (linhas.length > 0) {
    return linhas
      .map((linha) => (linha.querySelector('.code') ?? linha).textContent ?? '')
      .join('\n');
  }
  const codigo = pre.querySelector('code');
  return (codigo ?? pre).textContent ?? '';
}

async function renderAll() {
  const blocos = document.querySelectorAll(
    'pre[data-language="mermaid"], code.language-mermaid, pre.language-mermaid'
  );

  for (const pre of blocos) {
    const alvo = pre.closest('figure') ?? pre.parentElement ?? pre;
    if (alvo.dataset.mermaid === 'ok') continue;
    alvo.dataset.mermaid = 'ok';

    const fonte = fonteDe(pre);
    const holder = document.createElement('div');
    holder.className = 'mermaid-diagram';
    alvo.replaceWith(holder);

    try {
      const { svg } = await mermaid.render(`mmd-${seq++}`, fonte);
      holder.innerHTML = svg;
    } catch (erro) {
      // Em caso de falha, devolve o bloco original: melhor ver o código do que nada.
      holder.replaceWith(alvo);
      delete alvo.dataset.mermaid;
      console.error('Falha ao renderizar diagrama Mermaid:', erro);
    }
  }
}

function aoTrocarPagina() {
  renderAll();
}

// Com View Transitions o DOM inteiro troca: roda de novo a cada navegação.
document.addEventListener('astro:page-load', aoTrocarPagina);
document.addEventListener('astro:after-swap', aoTrocarPagina);
renderAll();
