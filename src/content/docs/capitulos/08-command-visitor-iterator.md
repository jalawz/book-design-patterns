---
title: "Capítulo 8 — Comportamentais II: Command, Visitor e Iterator"
description: "Entregar uma requisição como objeto é entregar o controle junto com a intenção. O invocador não precisa saber *como*, apenas *que* algo deve ser feito — e, se necessário,…"
sidebar:
  order: 8
---

> “Entregar uma requisição como objeto é entregar o controle junto com a intenção. O invocador não precisa saber *como*, apenas *que* algo deve ser feito — e, se necessário, como desfazê-lo.”
> — Capítulo 8, *Design Patterns 2.0 — On Steroids*

---

## 2. Objetivo do capítulo

Ao final deste capítulo, você será capaz de:

- Encapsular requisições como objetos com o padrão **Command**, incluindo suporte a desfazer/refazer.
- Adicionar novas operações a estruturas de objetos existentes sem modificar as classes dos elementos, com o padrão **Visitor** e dupla-dispatch.
- Percorrer coleções de forma independente da representação interna com o padrão **Iterator**, entendendo quando o `Iterable`/`Iterator` do Java já basta e quando implementar manualmente.
- Comparar Command, Visitor e Iterator e decidir, com critério, quando usar cada um — e quando **não** usar.
- Escrever código Java 21 válido (records, sealed classes, pattern matching for switch, `var`, text blocks) com testes JUnit 5 para cada padrão.

---

## 3. Contexto e problema

Três problemas distintos, mas que aparecem juntos em aplicações reais:

1. **Encapsular requisições como objetos.** Você quer passar operações como parâmetro, enfileirá-las, agendá-las, registrá-las em log e, principalmente, desfazê-las. Se a requisição é apenas uma chamada de método direta no receptor, tudo fica acoplado e não há como armazenar ou inverter a operação.

2. **Adicionar operações a estruturas sem modificá-las.** Você tem uma hierarquia de elementos estável (por exemplo, nós de um documento: parágrafo, imagem, tabela) e precisa gerar HTML, contar palavras, validar e exportar para PDF. Colocar cada operação dentro dos elementos polui as classes e as força a mudar toda vez que surge uma nova operação.

3. **Percorrer coleções sem expor a estrutura interna.** Você quer varrer uma coleção (lista, árvore, grafo, resultados paginados de API) sem que o cliente saiba se o armazenamento é um `ArrayList`, uma lista ligada ou um carregamento sob demanda. O cliente só precisa de “próximo elemento” e “tem próximo?”.

Este capítulo aborda os três padrões comportamentais da GoF que resolvem esses problemas, sempre com foco nos trade-offs: cada padrão ganha flexibilidade em troca de mais classes e indireção.

---

## 4. Command

### 4.1 Definição

**Command** encapsula uma requisição como um objeto. Dessa forma, você pode parametrizar outros objetos com diferentes requisições, enfileirar requisições, registrar histórico e suportar operações reversíveis (desfazer/refazer).

O padrão separa quem *pede* a operação (**Invocador**) de quem *executa* a operação (**Receptor**) por meio de um objeto intermediário (**Comando**).

### 4.2 Participantes

| Participante | Responsabilidade |
|--------------|------------------|
| `Comando` | Interface que declara o contrato de execução (e, opcionalmente, desfazer). |
| `ComandoConcreto` | Implementa `Comando`, guarda o receptor e os parâmetros, e chama o método certo no receptor. |
| `Receptor` | Sabe executar a operação de negócio real (ex.: um `Documento`). |
| `Invocador` | Pede ao comando que execute; pode manter histórico para desfazer/refazer. |
| `Cliente` | Cria os comandos concretos, associa ao receptor e passa ao invocador. |

### 4.3 Desfazer e refazer

O ponto forte do Command é a reversibilidade. Cada comando concreto guarda o estado necessário para reverter sua própria execução (momento típico de uso do padrão Memento, representado aqui por um `record` imutável).

O `Invocador` mantém duas pilhas:

- **Histórico de execução:** comandos executados, para desfazer na ordem inversa (LIFO).
- **Pilha de refazer:** comandos desfeitos, para refazer também na ordem inversa.

Limitação importante: desfazer/refazer funciona bem para operações com estado capturável. Operações irreversíveis (enviar e-mail, cobrar cartão) não devem ser modeladas como comandos desfazíveis.

### 4.4 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class Documento {
        <<Receptor>>
        -StringBuilder conteudo
        +inserir(posicao: int, texto: String)
        +apagar(posicao: int, tamanho: int)
        +salvarEstado(): MementoDocumento
        +restaurarEstado(m: MementoDocumento)
        +getConteudo(): String
    }
    class MementoDocumento {
        <<record>>
        +String conteudo
    }
    class Comando {
        <<interface>>
        +executar()
        +desfazer()
    }
    class InserirTextoComando {
        <<record>>
        +Documento receptor
        +int posicao
        +String texto
        +MementoDocumento mementoAnterior
    }
    class ApagarTextoComando {
        <<record>>
        +Documento receptor
        +int posicao
        +int tamanho
        +String textoRemovido
        +MementoDocumento mementoAnterior
    }
    class EditorInvocador {
        <<Invocador>>
        -Deque~Comando~ historico
        -Deque~Comando~ pilhaRefazer
        +executar(c: Comando)
        +desfazer()
        +refazer()
        +podeDesfazer(): boolean
        +podeRefazer(): boolean
    }

    Comando <|.. InserirTextoComando
    Comando <|.. ApagarTextoComando
    Documento "1" <-- "1" InserirTextoComando : receptor
    Documento "1" <-- "1" ApagarTextoComando : receptor
    EditorInvocador o-- Comando : gerencia
    MementoDocumento ..> InserirTextoComando : guarda estado
    MementoDocumento ..> ApagarTextoComando : guarda estado
```

### 4.5 Diagrama de sequência (Mermaid)

O fluxo a seguir mostra a execução de um comando de inserção de texto e, em seguida, seu desfazer.

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuário / Cliente
    participant E as EditorInvocador
    participant C as InserirTextoComando
    participant D as Documento
    participant M as MementoDocumento

    U->>E: executar(comando)
    E->>C: executar()
    C->>D: salvarEstado()
    D-->>C: retorna memento (estado anterior)
    C->>D: inserir(posicao, texto)
    D-->>C: texto atualizado
    C-->>E: comando executado
    E-->>U: confirmação
    note over E: guarda comando no histórico

    U->>E: desfazer()
    E->>C: desfazer()
    C->>D: restaurarEstado(mementoAnterior)
    D-->>C: estado restaurado
    C-->>E: desfazido
    E-->>U: estado anterior restaurado
    note over E: move comando para pilha de refazer
```

### 4.6 Código Java 21 completo

```java
package capitulo08.command;

/**
 * Receptor: sabe executar a operação de negócio real (aqui, editar um documento de texto).
 */
class Documento {
    private final StringBuilder conteudo = new StringBuilder();

    String getConteudo() {
        return conteudo.toString();
    }

    void inserir(int posicao, String texto) {
        conteudo.insert(posicao, texto);
    }

    void apagar(int posicao, int tamanho) {
        conteudo.delete(posicao, posicao + tamanho);
    }

    /** Captura o estado atual em um memento imutável. */
    MementoDocumento salvarEstado() {
        return new MementoDocumento(getConteudo());
    }

    /** Restaura o documento para o estado capturado no memento. */
    void restaurarEstado(MementoDocumento memento) {
        conteudo.setLength(0);
        conteudo.append(memento.conteudo());
    }
}

/** Memento-like imutável: guarda o estado anterior do Documento para desfazer. */
record MementoDocumento(String conteudo) {}

/**
 * Comando: contrato de execução. Usamos sealed interface para restringir
 * implementações aos comandos concretos deste capítulo.
 */
sealed interface Comando permits InserirTextoComando, ApagarTextoComando {
    void executar();
    void desfazer();
}

/**
 * Comando concreto: insere texto em uma posição. O memento anterior é capturado
 * na construção, permitindo desfazer mesmo sem acesso posterior ao receptor.
 */
record InserirTextoComando(
        Documento receptor,
        int posicao,
        String texto,
        MementoDocumento mementoAnterior
) implements Comando {

    public InserirTextoComando(Documento receptor, int posicao, String texto) {
        this(receptor, posicao, texto, receptor.salvarEstado());
    }

    @Override
    public void executar() {
        receptor.inserir(posicao, texto);
    }

    @Override
    public void desfazer() {
        receptor.restaurarEstado(mementoAnterior);
    }
}

/**
 * Comando concreto: apaga um trecho do texto. Guarda o texto removido e o
 * memento anterior para possibilitar desfazer e refazer com fidelidade.
 */
record ApagarTextoComando(
        Documento receptor,
        int posicao,
        int tamanho,
        String textoRemovido,
        MementoDocumento mementoAnterior
) implements Comando {

    public ApagarTextoComando(Documento receptor, int posicao, int tamanho) {
        this(receptor, posicao, tamanho, receptor.getConteudo().substring(posicao, posicao + tamanho),
                receptor.salvarEstado());
    }

    @Override
    public void executar() {
        receptor.apagar(posicao, tamanho);
    }

    @Override
    public void desfazer() {
        receptor.restaurarEstado(mementoAnterior);
    }
}

/**
 * Invocador: executa comandos e gerencia o histórico para desfazer/refazer.
 * Não conhece a regra de negócio; apenas dispara comandos.
 */
class EditorInvocador {
    private final java.util.ArrayDeque<Comando> historico = new java.util.ArrayDeque<>();
    private final java.util.ArrayDeque<Comando> pilhaRefazer = new java.util.ArrayDeque<>();

    public void executar(Comando comando) {
        comando.executar();
        historico.push(comando);
        pilhaRefazer.clear(); // nova execução invalida o refazer
    }

    public void desfazer() {
        if (historico.isEmpty()) {
            throw new IllegalStateException("Não há comando para desfazer.");
        }
        Comando comando = historico.pop();
        comando.desfazer();
        pilhaRefazer.push(comando);
    }

    public void refazer() {
        if (pilhaRefazer.isEmpty()) {
            throw new IllegalStateException("Não há comando para refazer.");
        }
        Comando comando = pilhaRefazer.pop();
        comando.executar();
        historico.push(comando);
    }

    public boolean podeDesfazer() {
        return !historico.isEmpty();
    }

    public boolean podeRefazer() {
        return !pilhaRefazer.isEmpty();
    }
}
```

### 4.7 Testes JUnit 5

```java
package capitulo08.command;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class EditorInvocadorTest {

    private Documento documento;
    private EditorInvocador editor;

    @BeforeEach
    void setUp() {
        documento = new Documento();
        editor = new EditorInvocador();
    }

    @Test
    void executarEDesfazerInsercaoDeTexto() {
        editor.executar(new InserirTextoComando(documento, 0, "Olá, mundo!"));
        assertEquals("Olá, mundo!", documento.getConteudo());
        assertTrue(editor.podeDesfazer());
        assertFalse(editor.podeRefazer());

        editor.desfazer();
        assertEquals("", documento.getConteudo());
        assertTrue(editor.podeRefazer());
        assertFalse(editor.podeDesfazer());

        editor.refazer();
        assertEquals("Olá, mundo!", documento.getConteudo());
        assertTrue(editor.podeDesfazer());
        assertFalse(editor.podeRefazer());
    }

    @Test
    void executarEDesfazerApagacaoDeTexto() {
        editor.executar(new InserirTextoComando(documento, 0, "Design Patterns"));
        editor.executar(new ApagarTextoComando(documento, 7, 8)); // remove "Patterns"

        assertEquals("Design ", documento.getConteudo());

        editor.desfazer();
        assertEquals("Design Patterns", documento.getConteudo());

        editor.refazer();
        assertEquals("Design ", documento.getConteudo());
    }

    @Test
    void novaExecucaoInvalidaPilhaDeRefazer() {
        editor.executar(new InserirTextoComando(documento, 0, "A"));
        editor.executar(new InserirTextoComando(documento, 1, "B"));
        editor.desfazer();
        editor.desfazer();

        assertEquals("", documento.getConteudo());
        assertTrue(editor.podeRefazer());

        editor.executar(new InserirTextoComando(documento, 0, "C"));
        assertEquals("C", documento.getConteudo());
        assertFalse(editor.podeRefazer()); // nova execução zera o refazer
    }

    @Test
    void desfazerSemHistoricoLancaExcecao() {
        assertThrows(IllegalStateException.class, editor::desfazer);
    }

    @Test
    void refazerSemHistoricoLancaExcecao() {
        assertThrows(IllegalStateException.class, editor::refazer);
    }
}
```

---

## 5. Visitor

### 5.1 Definição

**Visitor** representa uma operação a ser realizada sobre os elementos de uma estrutura de objetos. O Visitor permite definir uma nova operação sem alterar as classes dos elementos sobre os quais opera.

É útil quando a estrutura de objetos é estável (pouco muda), mas as operações sobre ela são muitas e variadas (exportar para HTML, contar palavras, validar, gerar PDF, serializar).

### 5.2 Dupla-dispatch

A chave do Visitor é a **dupla-dispatch**: a execução depende dos tipos em tempo de execução de dois objetos ao mesmo tempo — o elemento visitado e o visitante.

1. O cliente chama `elemento.aceitar(visitante)`.
   - O método `aceitar` é implementado em cada elemento concreto e chama de volta o visitante, passando `this`.
   - Essa primeira chamada resolve o tipo do elemento (polimorfismo simples).

2. O visitante recebe o elemento e executa o método específico para esse tipo (`visitarParagrafo`, `visitarImagem`, etc.).
   - Essa segunda chamada resolve o tipo do visitante.

Resultado: a operação executada depende da combinação `(tipo do elemento, tipo do visitante)` — daí “dupla-dispatch”.

### 5.3 Estrutura Java 21

Usamos uma `sealed interface Elemento` para que o compilador conheça todos os tipos possíveis, permitindo `switch` com pattern matching exaustivo como alternativa ao Visitor (veja a comparação mais adiante).

### 5.4 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class Elemento {
        <<sealed interface>>
        +aceitar(v: Visitante)
    }
    class Paragrafo {
        <<record>>
        +String texto
    }
    class Imagem {
        <<record>>
        +String nome
        +int largura
        +int altura
    }
    class Tabela {
        <<record>>
        +String titulo
        +int linhas
        +int colunas
    }
    class Visitante {
        <<interface>>
        +visitarParagrafo(p: Paragrafo)
        +visitarImagem(i: Imagem)
        +visitarTabela(t: Tabela)
    }
    class ExportadorHtmlVisitor {
        <<record>>
        +resultado(): String
    }
    class ContadorPalavrasVisitor {
        <<record>>
        +total(): int
    }

    Elemento <|-- Paragrafo
    Elemento <|-- Imagem
    Elemento <|-- Tabela
    Visitante <|.. ExportadorHtmlVisitor
    Visitante <|.. ContadorPalavrasVisitor
    Paragrafo ..> Visitante : aceitar chama de volta
    Imagem ..> Visitante : aceitar chama de volta
    Tabela ..> Visitante : aceitar chama de volta
```

### 5.5 Código Java 21 completo

```java
package capitulo08.visitor;

import java.util.List;

/**
 * Elemento: estrutura de objetos estável. sealed para que o compilador
 * conheça todos os tipos e permita switch exaustivo com pattern matching.
 */
sealed interface Elemento permits Paragrafo, Imagem, Tabela {
    void aceitar(Visitante visitante);
}

/** Elemento concreto: um parágrafo de texto. */
record Paragrafo(String texto) implements Elemento {
    @Override
    public void aceitar(Visitante visitante) {
        visitante.visitarParagrafo(this);
    }
}

/** Elemento concreto: uma imagem. */
record Imagem(String nome, int largura, int altura) implements Elemento {
    @Override
    public void aceitar(Visitante visitante) {
        visitante.visitarImagem(this);
    }
}

/** Elemento concreto: uma tabela. */
record Tabela(String titulo, int linhas, int colunas) implements Elemento {
    @Override
    public void aceitar(Visitante visitante) {
        visitante.visitarTabela(this);
    }
}

/** Visitante: declara uma operação por tipo de elemento. */
interface Visitante {
    void visitarParagrafo(Paragrafo paragrafo);
    void visitarImagem(Imagem imagem);
    void visitarTabela(Tabela tabela);
}

/**
 * Visitante concreto: exporta a estrutura de elementos para HTML.
 * Cada visita adiciona um fragmento ao resultado interno.
 */
record ExportadorHtmlVisitor implements Visitante {
    private final StringBuilder sb = new StringBuilder();

    @Override
    public void visitarParagrafo(Paragrafo paragrafo) {
        sb.append("<p>").append(escapeHtml(paragrafo.texto())).append("</p>\n");
    }

    @Override
    public void visitarImagem(Imagem imagem) {
        sb.append("<img src=\"")
          .append(escapeHtml(imagem.nome()))
          .append("\" width=\"").append(imagem.largura())
          .append("\" height=\"").append(imagem.altura())
          .append("\" alt=\"\">\n");
    }

    @Override
    public void visitarTabela(Tabela tabela) {
        sb.append("<table>\n")
          .append("<caption>").append(escapeHtml(tabela.titulo())).append("</caption>\n")
          .append("<tbody>")
          .append("<!-- ").append(tabela.linhas()).append("x").append(tabela.colunas())
          .append(" células -->")
          .append("</tbody>\n")
          .append("</table>\n");
    }

    String resultado() {
        return sb.toString();
    }

    private static String escapeHtml(String texto) {
        return texto.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}

/**
 * Visitante concreto: conta palavras apenas nos parágrafos.
 * Imagens e tabelas não contribuem para a contagem neste exemplo.
 */
record ContadorPalavrasVisitor implements Visitante {
    private int total = 0;

    @Override
    public void visitarParagrafo(Paragrafo paragrafo) {
        String[] palavras = paragrafo.texto().trim().isEmpty()
                ? new String[0]
                : paragrafo.texto().split("\\s+");
        total += palavras.length;
    }

    @Override
    public void visitarImagem(Imagem imagem) {
        // imagens não contêm palavras neste modelo
    }

    @Override
    public void visitarTabela(Tabela tabela) {
        // tabelas: apenas o título é contado, se desejado
        if (tabela.titulo() != null && !tabela.titulo().isBlank()) {
            total += tabela.titulo().split("\\s+").length;
        }
    }

    int total() {
        return total;
    }
}

/**
 * Cliente: monta a estrutura de elementos e aplica diferentes visitantes
 * sobre a mesma estrutura, sem modificar nenhuma classe de elemento.
 */
class DocumentoEditor {
    private final List<Elemento> elementos = new java.util.ArrayList<>();

    void adicionar(Elemento elemento) {
        elementos.add(elemento);
    }

    String exportarHtml() {
        Visitante html = new ExportadorHtmlVisitor();
        for (Elemento elemento : elementos) {
            elemento.aceitar(html);
        }
        return ((ExportadorHtmlVisitor) html).resultado();
    }

    int contarPalavras() {
        Visitante contador = new ContadorPalavrasVisitor();
        for (Elemento elemento : elementos) {
            elemento.aceitar(contador);
        }
        return ((ContadorPalavrasVisitor) contador).total();
    }
}
```

### 5.6 Testes JUnit 5

```java
package capitulo08.visitor;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class DocumentoEditorTest {

    @Test
    void exportarHtmlIncluiTodosOsElementos() {
        DocumentoEditor editor = new DocumentoEditor();
        editor.adicionar(new Paragrafo("Bem-vindo ao Design Patterns 2.0"));
        editor.adicionar(new Imagem("capa.png", 800, 600));
        editor.adicionar(new Tabela("Resultados", 3, 4));

        String html = editor.exportarHtml();

        assertTrue(html.contains("<p>Bem-vindo ao Design Patterns 2.0</p>"));
        assertTrue(html.contains("capa.png"));
        assertTrue(html.contains("width=\"800\""));
        assertTrue(html.contains("Resultados"));
        assertTrue(html.contains("<table>"));
    }

    @Test
    void contarPalavrasSomaApenasParagrafosETituloDaTabela() {
        DocumentoEditor editor = new DocumentoEditor();
        editor.adicionar(new Paragrafo("um dois tres"));
        editor.adicionar(new Imagem("foto.jpg", 100, 100));
        editor.adicionar(new Paragrafo("quatro cinco"));
        editor.adicionar(new Tabela("Resumo Mensal", 2, 2));

        assertEquals(3 + 2 + 2, editor.contarPalavras()); // 7
    }

    @Test
    void mesmoElementoAceitaDiferentesVisitantes() {
        Paragrafo paragrafo = new Paragrafo("texto de exemplo");

        ExportadorHtmlVisitor html = new ExportadorHtmlVisitor();
        paragrafo.aceitar(html);
        assertTrue(html.resultado().contains("texto de exemplo"));

        ContadorPalavrasVisitor contador = new ContadorPalavrasVisitor();
        paragrafo.aceitar(contador);
        assertEquals(2, contador.total());
    }
}
```

**Nota sobre o cast nos testes:** No exemplo acima, `DocumentoEditor` devolve o resultado via cast porque cada visitante expõe um método próprio (`resultado()`, `total()`). Em cenários maiores, prefira definir um método comum na interface `Visitante` (ex.: `getResultado()`) ou devolva o visitante próprio para evitar casts. Isso é um trade-off do Visitor em linguagens com tipagem estática.

---

## 6. Iterator

### 6.1 Definição

**Iterator** fornece uma maneira de acessar os elementos de um objeto agregado sequencialmente, sem expor sua representação interna. O cliente não precisa saber se a coleção é um `ArrayList`, uma lista ligada, uma árvore ou dados carregados de uma API paginada.

Em Java, o padrão já está incorporado na plataforma:

- `java.lang.Iterable<T>` — oferece `iterator()`.
- `java.util.Iterator<T>` — oferece `hasNext()`, `next()` e `remove()` opcional.

O `for-each` (`for (T item : colecao)`) é açúcar sintático sobre `Iterable.iterator()`.

### 6.2 Quando implementar manualmente

Você deve implementar `Iterable`/`Iterator` manualmente quando:

- Criar uma coleção própria (ex.: `Playlist`, `BufferCircular`, `ArvoreB`) e quiser que ela seja percorrível com `for-each` e Streams.
- Precisar de uma travessia personalizada (ordem específica, paginação, carregamento preguiçoso/lazy, árvores, grafos).
- Precisar remover elementos durante a iteração com controle explícito sobre a concorrência.

Não implemente manualmente se uma coleção padrão do Java (`List`, `Set`, `Map`) já atender — reutilizar `ArrayList.iterator()` é menos código e menos bugs.

### 6.3 Comparação: for-each vs Stream API vs Iterator manual

| Abordagem | Quando usar | Limitação |
|-----------|-------------|-----------|
| `for-each` | Iteração simples, lado a lado, sem transformação funcional | Não remove com segurança (exceto via iterator explícito) |
| Stream API | Filtro, mapeamento, redução, paralelismo, código declarativo | Mais custoso para iteração simples; não é feito para mutação durante o fluxo |
| Iterator manual | Controle total, remoção durante iteração, travessia customizada | Mais verboso, mais fácil de errar (ex.: `ConcurrentModificationException`) |

### 6.4 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class Iterable~T~ {
        <<interface>> Java
        +iterator(): Iterator~T~
    }
    class Iterator~T~ {
        <<interface>> Java
        +hasNext(): boolean
        +next(): T
        +remove()
    }
    class Playlist {
        -List~Musica~ musicas
        +adicionar(m: Musica)
        +tamanho(): int
        +iterator(): Iterator~Musica~
    }
    class MusicaIterator {
        <<internal>>
        +hasNext(): boolean
        +next(): Musica
        +remove()
    }
    class Musica {
        <<record>>
        +String titulo
        +String artista
        +int duracaoSegundos
    }

    Iterable <|.. Playlist
    Iterator <|.. MusicaIterator
    Playlist o-- MusicaIterator : cria (privado)
    Musica "1..*" o-- Playlist : contém
```

### 6.5 Código Java 21 completo

```java
package capitulo08.iterator;

import java.util.ArrayList;
import java.util.List;
import java.util.NoSuchElementException;

/** Elemento da coleção. */
record Musica(String titulo, String artista, int duracaoSegundos) {}

/**
 * Coleção própria que implementa Iterable, permitindo for-each e Stream API.
 * A representação interna (ArrayList) fica encapsulada.
 */
class Playlist implements Iterable<Musica> {
    private final List<Musica> musicas = new ArrayList<>();

    void adicionar(Musica musica) {
        musicas.add(musica);
    }

    int tamanho() {
        return musicas.size();
    }

    @Override
    public java.util.Iterator<Musica> iterator() {
        return new MusicaIterator(this);
    }

    /** Iterator interno (private). Acesse apenas via iterator(). */
    private static class MusicaIterator implements java.util.Iterator<Musica> {
        private final Playlist playlist;
        private int indice = 0;
        private int ultimoRetornado = -1;

        MusicaIterator(Playlist playlist) {
            this.playlist = playlist;
        }

        @Override
        public boolean hasNext() {
            return indice < playlist.musicas.size();
        }

        @Override
        public Musica next() {
            if (!hasNext()) {
                throw new NoSuchElementException("Não há mais músicas na playlist.");
            }
            ultimoRetornado = indice;
            return playlist.musicas.get(indice++);
        }

        @Override
        public void remove() {
            if (ultimoRetornado < 0) {
                throw new IllegalStateException("Chame next() antes de remove().");
            }
            playlist.musicas.remove(ultimoRetornado);
            indice = ultimoRetornado;
            ultimoRetornado = -1;
        }
    }
}

/** Exemplo de uso do Iterator manualmente, sem for-each. */
class ReprodutorMusical {
    void tocarTodas(Playlist playlist) {
        java.util.Iterator<Musica> it = playlist.iterator();
        while (it.hasNext()) {
            Musica musica = it.next();
            System.out.println("Tocando: " + musica.titulo() + " — " + musica.artista());
        }
    }

    /** Remove músicas longas usando o Iterator, com segurança durante a iteração. */
    void removerLongas(Playlist playlist, int limiteSegundos) {
        java.util.Iterator<Musica> it = playlist.iterator();
        while (it.hasNext()) {
            if (it.next().duracaoSegundos() > limiteSegundos) {
                it.remove();
            }
        }
    }
}
```

### 6.6 Testes JUnit 5

```java
package capitulo08.iterator;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class PlaylistTest {

    @Test
    void iterarComForEach() {
        Playlist playlist = new Playlist();
        playlist.adicionar(new Musica("Águas de Março", "Tom Jobim", 240));
        playlist.adicionar(new Musica("Samba de Uma Nota Só", "Tom Jobim", 190));

        StringBuilder sb = new StringBuilder();
        for (Musica musica : playlist) { // for-each usa Iterable.iterator() por baixo
            sb.append(musica.titulo()).append(" - ").append(musica.artista()).append("; ");
        }

        assertTrue(sb.toString().contains("Águas de Março - Tom Jobim"));
        assertTrue(sb.toString().contains("Samba de Uma Nota Só - Tom Jobim"));
    }

    @Test
    void usarStreamApiSobreIterable() {
        Playlist playlist = new Playlist();
        playlist.adicionar(new Musica("Curta", "Artista A", 120));
        playlist.adicionar(new Musica("Longa", "Artista B", 300));

        List<String> longas = playlist.stream() // Iterable.stream() existe desde Java 8
                .filter(m -> m.duracaoSegundos() > 200)
                .map(Musica::titulo)
                .toList();

        assertEquals(List.of("Longa"), longas);
    }

    @Test
    void iteratorManualRemoveDuranteIteracao() {
        Playlist playlist = new Playlist();
        playlist.adicionar(new Musica("A", "X", 100));
        playlist.adicionar(new Musica("B", "X", 300));
        playlist.adicionar(new Musica("C", "X", 100));

        new ReprodutorMusical().removerLongas(playlist, 200);

        assertEquals(2, playlist.tamanho());
        boolean contemB = false;
        for (Musica m : playlist) {
            if ("B".equals(m.titulo())) contemB = true;
        }
        assertFalse(contemB);
    }

    @Test
    void nextAposFimLancaNoSuchElementException() {
        Playlist playlist = new Playlist();
        playlist.adicionar(new Musica("Unica", "X", 100));
        java.util.Iterator<Musica> it = playlist.iterator();
        it.next();
        assertThrows(NoSuchElementException.class, it::next);
    }

    @Test
    void removeSemNextAntesLancaIllegalStateException() {
        Playlist playlist = new Playlist();
        playlist.adicionar(new Musica("Unica", "X", 100));
        java.util.Iterator<Musica> it = playlist.iterator();
        assertThrows(IllegalStateException.class, it::remove);
    }
}
```

---

## 7. Comparação: Command vs Visitor vs Iterator

| Dimensão | Command | Visitor | Iterator |
|----------|---------|---------|----------|
| **Essência** | Requisição como objeto | Operação externa sobre estrutura | Navegação sobre coleção |
| **O que encapsula** | Uma ação (o que fazer e, opcionalmente, desfazer) | Uma operação aplicável a vários tipos | O mecanismo de “próximo elemento” |
| **Quem varia** | As requisições/comandos | As operações sobre elementos estáveis | A forma de percorrer a coleção |
| **Acoplamento** | Desacopla invocador de receptor | Desacopla operação dos elementos | Desacopla cliente da estrutura interna |
| **Java 21 típico** | `record` Comando + `sealed interface` | `sealed interface Elemento` + `interface Visitante` | `Iterable<T>` / `Iterator<T>` |
| **Custo principal** | Mais classes (um comando por ação) | Novos elementos exigem alterar todos os visitantes | Mais código para coleções simples |

**Resumo da distinção:**

- Use **Command** quando o foco é *requisição como objeto*: enfileirar, agendar, logar, desfazer/refazer.
- Use **Visitor** quando o foco é *operação externa*: adicionar comportamentos a uma estrutura estável sem tocar nas classes dos elementos.
- Use **Iterator** quando o foco é *navegação*: varrer uma coleção sem expor como ela armazena os dados.

---

## 8. Consequências positivas de cada um

### Command

- **Desacoplamento:** o invocador não conhece o receptor nem a regra de negócio.
- **Composição e fila:** comandos podem ser enfileirados, agendados, executados em filas ou threads.
- **Desfazer/refazer:** natural ao armazenar estado (memento) em cada comando.
- **Testabilidade:** cada comando é uma unidade pequena e isolada, fácil de testar.

### Visitor

- **Adição de operações sem modificar elementos:** você cria um novo visitante e não toca nas classes `Paragrafo`, `Imagem`, `Tabela`.
- **Coesão:** operações relacionadas ficam agrupadas em um visitante, espalhadas por vários elementos.
- **Dupla-dispatch:** resolve corretamente a operação com base nos tipos em tempo de execução de ambos os lados.
- **sealed + pattern matching:** em Java 21, `sealed interface` torna a estrutura exaustiva e segura em tempo de compilação.

### Iterator

- **Encapsulamento da representação:** o cliente não sabe se é lista, árvore ou API remota.
- **Reutilização:** `for-each` e Stream API funcionam sobre qualquer `Iterable`.
- **Iteração múltipla:** vários iteradores podem percorrer a mesma coleção simultaneamente, cada um em seu próprio estado.
- **Remoção controlada:** `Iterator.remove()` permite excluir durante a iteração sem `ConcurrentModificationException` (quando implementado corretamente).

---

## 9. Consequências negativas de cada um

### Command

- **Explosão de classes:** cada ação vira uma classe de comando (mais arquivos para manter).
- **Estado e memória:** comandos que suportam desfazer precisam guardar mementos, aumentando o uso de memória.
- **Complexidade para operações simples:** para um “salvar arquivo” sem desfazer, Command é sobre-engenharia.
- **Operações irreversíveis:** nem toda requisição pode ser desfeita (envio de e-mail, pagamento); forçar desfazer cria falsas expectativas.

### Visitor

- **Quebra de encapsulamento:** o visitante acessa o estado interno dos elementos (precisa de getters ou campos públicos/package-private).
- **Difícil adicionar novos elementos:** cada novo tipo de elemento exige alterar a interface `Visitante` e todos os visitantes existentes — viola o Aberto/Fechado no eixo dos elementos.
- **Cast no cliente:** em Java, obter resultados específicos de cada visitante costuma exigir cast ou um método comum genérico.
- **Sobre-engenharia se houver poucas operações:** se você só precisa de uma operação, coloque um método nos elementos.

### Iterator

- **Mais código para coleções triviais:** implementar `Iterator` à mão é verboso e propenso a erros (`off-by-one`, estado inconsistente).
- **Sem segurança de concorrência automática:** modificar a coleção enquanto itera (fora do `Iterator.remove()`) lança `ConcurrentModificationException` em coleções padrão.
- **Não expressa intenção funcional:** para filtros e transformações, Stream API é mais legível que um `while` com `Iterator`.

---

## 10. Quando NÃO usar cada um

### Não use Command quando

- A operação é simples, única e nunca precisa ser enfileirada, logada ou desfeita. Chame o método do receptor diretamente.
- A operação é irreversível (ex.: enviar notificação, processar pagamento) e você tenta forçar um `desfazer()` sem sentido.
- Você quer apenas passar um comportamento como parâmetro: em Java 21, use uma expressão lambda ou `java.util.function` (`Runnable`, `Consumer`, `Function`) em vez de uma classe de comando completa.

### Não use Visitor quando

- A estrutura de elementos muda com frequência (novos tipos surgem o tempo todo): cada novo elemento rompe todos os visitantes.
- Você precisa de apenas uma operação sobre os elementos: adicione o método direto nas classes.
- Você quer evitar quebrar encapsulamento e os elementos expõem pouco estado.

### Não use Iterator quando

- Uma coleção padrão do Java (`ArrayList`, `LinkedHashSet`, etc.) já resolve: reutilize o `iterator` dela.
- Você só precisa de `for-each` simples sobre uma `List` existente: não implemente `Iterable` só por enfeite.
- A intenção é filtrar/mapear/reduzir: prefira Stream API, que declara o *o quê* em vez do *como*.

---

## 11. Anti-padrões comuns

1. **Command “onipotente”:** uma única classe de comando que faz tudo com `if/else` ou `switch` no `executar()`. Isso anula o polimorfismo do Command. Crie uma classe por comando.

2. **Visitor que expõe tudo:** tornar todos os campos dos elementos públicos só para o visitante acessar. Prefira getters restritos ou um pacote dedicado (`visitor` com acesso package-private quando adequado).

3. **Iterator que modifica a coleção fora do `remove()`:** adicionar ou remover elementos da coleção subjacente enquanto itera com `for-each` ou `Iterator` próprio (sem usar `Iterator.remove()`), causando `ConcurrentModificationException` ou iteração pulando elementos.

4. **Desfazer sem estado suficiente:** tentar desfazer um comando que não guardou o estado anterior, resultando em comportamento silenciosamente incorreto.

5. **Usar Visitor para lógica que pertence ao elemento:** se a operação é intrínseca ao elemento (ex.: `Paragrafo.getNumeroDePalavras()`), não crie um visitante só para isso. Visitor serve para operações *externas* e *variáveis*.

6. **Command sem interface:** criar comandos concretos sem uma interface/base comum, impedindo que o invocador trate todos uniformemente.

---

## 12. Exemplo prático adicional

Uma loja online precisa aceitar pedidos, enfileirá-los para processamento posterior, registrar cada ação em log e permitir cancelamento (desfazer) de pedidos ainda não processados. Este é um cenário clássico de **Command** combinado com fila.

```java
package capitulo08.command.exemplo;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;

/** Receptor: processa o pedido de fato. */
class ProcessadorDePedidos {
    void processar(Pedido pedido) {
        pedido.marcarComoProcessado();
        System.out.println("[Processador] Pedido " + pedido.id() + " processado em " + Instant.now());
    }
    void cancelar(Pedido pedido) {
        pedido.marcarComoCancelado();
        System.out.println("[Processador] Pedido " + pedido.id() + " cancelado em " + Instant.now());
    }
}

/** Pedido: entidade de negócio (simplificada). */
record Pedido(String id, String cliente, double valor) {
    Pedido marcarComoProcessado() { return this; } // simplificado
    Pedido marcarComoCancelado() { return this; }
}

/** Comando: colocar um pedido na fila de processamento. */
record ProcessarPedidoComando(ProcessadorDePedidos processador, Pedido pedido) implements Comando {
    @Override public void executar() { processador.processar(pedido); }
    @Override public void desfazer() { processador.cancelar(pedido); }
}

/** Invocador com fila: enfileira comandos e processa em ordem. */
class FilaDePedidos {
    private final Deque<Comando> fila = new ArrayDeque<>();

    void enfileirar(Comando comando) {
        comando.executar();
        fila.addLast(comando);
    }

    void cancelarUltimo() {
        if (fila.isEmpty()) throw new IllegalStateException("Fila vazia.");
        Comando ultimo = fila.removeLast();
        ultimo.desfazer();
    }

    int tamanho() {
        return fila.size();
    }
}
```

Teste JUnit 5:

```java
package capitulo08.command.exemplo;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class FilaDePedidosTest {

    @Test
    void enfileiraECancelaUltimoPedido() {
        ProcessadorDePedidos processador = new ProcessadorDePedidos();
        FilaDePedidos fila = new FilaDePedidos();

        Pedido p1 = new Pedido("001", "Ana", 100.0);
        Pedido p2 = new Pedido("002", "Bruno", 250.0);

        fila.enfileirar(new ProcessarPedidoComando(processador, p1));
        fila.enfileirar(new ProcessarPedidoComando(processador, p2));
        assertEquals(2, fila.tamanho());

        fila.cancelarUltimo();
        assertEquals(1, fila.tamanho());
    }

    @Test
    void cancelarFilaVaziaLancaExcecao() {
        FilaDePedidos fila = new FilaDePedidos();
        assertThrows(IllegalStateException.class, fila::cancelarUltimo);
    }
}
```

> Observação: este exemplo é intencionalmente simplificado (o `Pedido` é um `record` imutável, então “marcar como processado” não altera estado real). Em produção, use uma classe mutável ou retorne um novo `Pedido` com o status atualizado. O foco aqui é ilustrar o Command, não a modelagem completa de pedidos.

---

## 13. Resumo rápido

- **Command:** encapsula requisições como objetos. Bom para enfileirar, logar e desfazer/refazer. Custo: mais classes e uso de memória para guardar estado.
- **Visitor:** dupla-dispatch para adicionar operações a estruturas estáveis sem alterar os elementos. Custo: difícil adicionar novos elementos; quebra encapsulamento.
- **Iterator:** percorre coleções sem expor a representação. Já está no Java (`Iterable`/`Iterator`, `for-each`, Stream API). Implemente manualmente apenas quando precisar de travessia customizada.
- **Não são intercambiáveis:** Command foca em *ação*, Visitor em *operação externa*, Iterator em *navegação*.
- **Java 21:** use `record` para comandos e mementos imutáveis, `sealed interface` para elementos do Visitor, `var` para reduzir cerimônia e text blocks para strings multilinha (SQL, HTML, JSON) quando houver sentido.
- **Regra de ouro:** aplique o pattern quando houver dor real (duplicação, rigidez, dificuldade de testar), não por antecipação.

---

## 14. Referências

- Gamma, E., Helm, R., Johnson, R., Vlissides, J. *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley, 1994. (Command, Visitor, Iterator — GoF)
- Oracle. *Java Platform, Standard Edition 21 API Specification*. `java.lang.Iterable`, `java.util.Iterator`.
- Bloch, J. *Effective Java*, 3ª ed. (Item 42: prefira lambdas a classes anônimas; Item 66: use `Iterable` para expor coleções.)
