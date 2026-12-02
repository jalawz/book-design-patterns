---
title: "Prefácio"
description: "Todo desenvolvedor já escreveu um if que, seis meses depois, virou um labirinto."
sidebar:
  order: 2
---

> “Todo desenvolvedor já escreveu um `if` que, seis meses depois, virou um labirinto.”

Existe uma piada antiga entre programadores: design patterns são aquelas soluções que você aprende na entrevista, usa uma vez no trabalho e nunca mais lembra o nome. A piada é engraçada porque é quase verdade — e o motivo não é falta de estudo, é falta de contexto.

A maioria dos livros e cursos ensina padrões como um catálogo: aqui está o nome, aqui está o diagrama, aqui está o código. Você memoriza vinte e três nomes, faz a prova, passa. E continua sem saber responder à pergunta que realmente importa no dia a dia: **isto deveria ser um padrão, ou estou complicando um problema simples?**

Este livro nasceu de uma inconformidade com essa abordagem.

## Por que mais um livro sobre padrões?

Porque o que separa um desenvolvedor que conhece padrões de um que projeta bem não é o catálogo — é o **critério**. Saber que Strategy existe é fácil. Difícil é perceber, no meio de um código que já funciona, que aquele `switch` vai crescer, que aquele acoplamento vai doer, e que existe uma solução consolidada para exatamente aquele problema. Mais difícil ainda é reconhecer o contrário: que ali, apesar da vontade de "aplicar um padrão", a resposta certa é não aplicar nada.

Por isso cada capítulo deste livro trata três coisas que quase nunca aparecem juntas:

- **o problema antes da solução** — o contexto em que o padrão faz sentido;
- **as consequências dos dois lados** — o que você ganha e o que você paga;
- **quando não usar** — porque todo padrão aplicado no lugar errado se transforma em sobre-engenharia.

Um padrão não é uma medalha. É uma ferramenta com preço.

## O que você vai encontrar aqui

O livro cobre os **21 padrões** que realmente aparecem no código de produção — os clássicos do GoF organizados por família, mais uma parte final que os conecta a arquitetura e a processo:

- **Fundamentos** — o que é (e o que não é) um padrão, e como avaliar trade-offs.
- **Padrões de criação** — como e quando encapsular a construção de objetos.
- **Padrões estruturais** — como compor objetos sem criar um emaranhado de dependências.
- **Padrões comportamentais** — como distribuir responsabilidades e comunicação.
- **Arquitetura e processo** — arquitetura hexagonal, Clean Architecture, DDD tático, TDD, refactoring e anti-padrões.

Todos os exemplos são escritos em **Java 21 LTS**, aproveitando o que a linguagem oferece hoje: `record`, `sealed interface`, *pattern matching* para `switch`, `var` e *text blocks*. Você verá testes com **JUnit 5** ao lado da implementação, porque um padrão que não pode ser testado é um padrão que você não entendeu.

E todos os diagramas são feitos em **Mermaid**, para que você possa copiá-los, editá-los e usá-los na documentação do seu próprio projeto.

## Para quem é este livro

Este livro foi escrito para quem **já programa em Java** e quer dar o próximo passo: sair do código que apenas funciona para o código que continua funcionando daqui a dois anos.

Ele **não** é uma introdução à linguagem. Se você ainda está aprendendo orientação a objetos, os capítulos vão fazer sentido, mas o proveito será maior depois de alguns meses escrevendo código de verdade.

Também não é um livro de receitas para decorar. Se você procura "copie este código e resolva", vai se frustrar: cada capítulo termina com a pergunta que importa — *isto resolve o meu problema?*

## Como ler

Você pode ler de duas formas.

**Linearmente**, do começo ao fim, se quiser construir a base conceitual na ordem em que ela foi pensada: fundamentos, criação, estrutura, comportamento, arquitetura.

**Como referência**, se já tem um problema em mãos: vá direto ao capítulo do padrão, leia o contexto e, principalmente, a seção "quando não usar". O sumário e a matriz de decisão do capítulo final existem exatamente para isso.

Em qualquer um dos casos, sugiro uma coisa: **abra o editor**. Leia o código, rode os testes, quebre alguma coisa de propósito. Padrão que não passa pelos dedos não vira conhecimento.

## Sobre o código

Todo o código deste livro é original, escrito especificamente para ele, e pensado para ser pequeno o bastante para caber na página e completo o bastante para compilar. Não há dependências além do JDK e do JUnit 5, para que você possa reproduzir qualquer exemplo sem montar um projeto inteiro.

Os nomes de classes e métodos estão em português sempre que isso ajuda a leitura — `Pedido`, `CalculadoraFrete`, `EstrategiaDesconto` — porque a intenção pedagógica vale mais do que a convenção de mercado. Em código de produção, use o idioma que o seu time usa.

## Uma palavra final

Design patterns não vão fazer você escrever menos código. Vão fazer você escrever o código certo, no lugar certo, pelo motivo certo — e, com sorte, apagar um pouco do que já estava errado.

Se este livro conseguir mudar a pergunta que você faz diante de um problema de design, de *"qual padrão eu uso aqui?"* para *"isto precisa mesmo de um padrão?"*, ele já terá valido a pena.

Boa leitura — e bom código.

*Paulo Roberto Menezes*
