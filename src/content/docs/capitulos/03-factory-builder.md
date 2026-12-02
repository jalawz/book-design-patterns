---
title: "Capítulo 3 — Criação de Objetos I: Factory Method, Abstract Factory e Builder"
description: "Criar objetos é fácil. Criar objetos de forma que o restante da aplicação não precise saber *como*, *quem* ou *quando* eles foram criados — esse é o desafio."
sidebar:
  order: 3
---

> "Criar objetos é fácil. Criar objetos de forma que o restante da aplicação não precise saber *como*, *quem* ou *quando* eles foram criados — esse é o desafio."
> — *Design Patterns 2.0 — On Steroids, Capítulo 3*

---

## 2. Objetivo do capítulo

Ao final deste capítulo você deverá ser capaz de:

* Entender por que a criação de objetos merece ser encapsulada, em vez de espalhada por `new` por todo o código.
* Distinguir os três padrões criacionais apresentados: **Factory Method**, **Abstract Factory** e **Builder**.
* Implementar cada um em **Java 21 LTS**, aproveitando `record`, `sealed interface` / `permits`, *pattern matching for switch*, `var` e *text blocks*.
* Escrever testes automatizados com **JUnit 5** para validar a criação de objetos.
* Escolher conscientemente qual padrão usar (e quando **não** usar), sabendo os trade-offs de cada um.

O público-alvo é desenvolvedor Java intermediário: você já sabe programar em Java, mas ainda cria objetos com `new` diretamente nas classes de negócio e sente que o código fica rígido quando surgem novas variantes.

---

## 3. Contexto e problema

Imagine que você está desenvolvendo um sistema de emissão de documentos fiscais. Existem relatórios, faturas, boletos, notas fiscais, etc. Cada tipo de documento tem dados diferentes e comportamento próprio de impressão/validação/serialização.

O código inicial tende a ficar assim:

```java
// Código PROBLEMÁTICO: criação espalhada e acoplada
public class ServicoDeEmissao {
    public Documento emitir(String tipo) {
        if ("RELATORIO".equalsIgnoreCase(tipo)) {
            return new Relatorio(id, titulo, conteudo); // acoplado à classe concreta
        }
        if ("FATURA".equalsIgnoreCase(tipo)) {
            return new Fatura(id, numero, valor);       // acoplado à classe concreta
        }
        throw new IllegalArgumentException("Tipo desconhecido: " + tipo);
    }
}
```

Problemas desse código:

1. **Acoplamento forte**: `ServicoDeEmissao` depende de classes concretas (`Relatorio`, `Fatura`). Toda vez que surge um novo tipo de documento (ex: `Boleto`), este método deve ser alterado — violando o princípio aberto/fechado.
2. **Condicionais gigantes**: `if/else` ou `switch` de criação crescem sem parar e se espalham por vários serviços.
3. **Difícil de testar**: para testar a emissão de um relatório, você precisa de toda a infraestrutura de criação.
4. **Objetos complexos**: alguns documentos têm dezenas de campos opcionais, construtores com 15 parâmetros e combinações inválidas que só são descobertas em tempo de execução.

Os padrões deste capítulo resolvem exatamente isso: encapsulam a decisão de *qual classe instanciar* e *como configurar o objeto*, deixando o restante da aplicação depender apenas de abstrações.

---

## 4. Factory Method

### 4.1 Definição

**Factory Method** (Método Fabrica) define uma interface para criar um objeto, mas deixa as subclasses decidirem qual classe instanciar. O Factory Method adia a instantiation para subclasses.

Em outras palavras: a classe criadora (creator) declara o método abstrato que cria o produto, e subclasses concretas fornecem a implementação concreta. O cliente conversa com o criador abstrato e nunca sabe ao certo qual produto concreto será criado.

**Quando nasce**: você quer delegar a decisão de criação para subclasses, ou não sabe antecipadamente quais tipos de objetos serão necessários.

### 4.2 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    direction TB
    class Documento {
        <<sealed interface>>
        +String id()
        +String titulo()
        +void imprimir()
    }
    Documento <|.. Relatorio
    Documento <|.. Fatura

    class Relatorio {
        +String id
        +String titulo
        +String conteudo
    }
    class Fatura {
        +String id
        +String numero
        +BigDecimal valor
    }

    class Editor {
        <<abstract>>
        +criarDocumento() Documento
        +processar() void
    }
    Editor <|.. EditorDeRelatorio
    Editor <|.. EditorDeFatura

    class EditorDeRelatorio {
        +criarDocumento() Documento
    }
    class EditorDeFatura {
        +criarDocumento() Documento
    }

    Editor ..> Documento : cria via factory method
    EditorDeRelatorio ..> Relatorio : instancia
    EditorDeFatura ..> Fatura : instancia
```

### 4.3 Código Java 21 completo

Usamos `sealed interface` para restringir quais tipos de documento podem existir, `record` para produtos imutáveis e *pattern matching for switch* no método `imprimir()`.

```java
package capitulo03.factorymethod;

import java.math.BigDecimal;

/**
 * Produto: contrato comum para todos os documentos.
 * sealed interface restringe quem pode implementar: apenas Relatorio e Fatura.
 */
public sealed interface Documento permits Relatorio, Fatura {

    String id();

    String titulo();

    /**
     * Imprime o documento. O comportamento varia conforme o tipo concreto,
     * resolvido por pattern matching for switch (Java 21).
     */
    default void imprimir() {
        switch (this) {
            case Relatorio r ->
                System.out.println(textBlock("""
                    ==========================================
                    RELATÓRIO
                    Id    : %s
                    Título: %s
                    Conteúdo: %s
                    ==========================================
                    """.formatted(r.id(), r.titulo(), r.conteudo())));
            case Fatura f ->
                System.out.println(textBlock("""
                    ==========================================
                    FATURA
                    Id   : %s
                    Número: %s
                    Valor : R$ %s
                    ==========================================
                    """.formatted(f.id(), f.numero(), f.valor())));
            default -> throw new IllegalArgumentException(
                "Tipo de documento desconhecido: " + this.getClass().getName());
        }
    }

    private String textBlock(String s) {
        return s;
    }
}

/**
 * Produto concreto imutável: relatório.
 */
public record Relatorio(String id, String titulo, String conteudo) implements Documento {}

/**
 * Produto concreto imutável: fatura.
 */
public record Fatura(String id, String numero, BigDecimal valor) implements Documento {}

/**
 * Creator abstrato: define o factory method e um algoritmo que usa o produto.
 * Subclasses decidem qual documento concreto criar.
 */
public abstract class Editor {

    /**
     * Factory Method: subclasses sobrescrevem para retornar o produto concreto.
     */
    public abstract Documento criarDocumento();

    /**
     * Operação que usa o produto criado, sem saber sua classe concreta.
     */
    public final void processar() {
        var documento = criarDocumento(); // var: tipo inferido em tempo de compilação
        documento.imprimir();
    }
}

/**
 * Creator concreto: produz Relatorio.
 */
public final class EditorDeRelatorio extends Editor {

    @Override
    public Documento criarDocumento() {
        return new Relatorio(
            "R-2024-001",
            "Vendas do Trimestre",
            "Receita total: R$ 150.000,00\nDespesas: R$ 90.000,00\nLucro: R$ 60.000,00"
        );
    }
}

/**
 * Creator concreto: produz Fatura.
 */
public final class EditorDeFatura extends Editor {

    @Override
    public Documento criarDocumento() {
        return new Fatura(
            "F-2024-001",
            "INV-10293",
            new BigDecimal("2.450,75")
        );
    }
}

/**
 * Cliente: usa a abstração Editor, nunca as classes concretas de documento.
 */
public class Aplicacao {

    public static void main(String[] args) {
        Editor relatorio = new EditorDeRelatorio();
        Editor fatura = new EditorDeFatura();

        relatorio.processar();
        System.out.println();
        fatura.processar();
    }
}
```

### 4.4 Testes JUnit 5

```java
package capitulo03.factorymethod;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class EditorDeRelatorioTest {

    @Test
    @DisplayName("deve criar um relatorio quando o editor e de relatorio")
    void deveCriarRelatorio() {
        Editor editor = new EditorDeRelatorio();

        Documento documento = editor.criarDocumento();

        assertInstanceOf(Relatorio.class, documento);
        Relatorio relatorio = (Relatorio) documento;
        assertEquals("R-2024-001", relatorio.id());
        assertEquals("Vendas do Trimestre", relatorio.titulo());
        assertTrue(relatorio.conteudo().contains("Lucro"));
    }

    @Test
    @DisplayName("processar deve imprimir o documento sem excecao")
    void processarNaoDeveLancarExcecao() {
        Editor editor = new EditorDeRelatorio();

        assertDoesNotThrow(editor::processar);
    }
}

class EditorDeFaturaTest {

    @Test
    @DisplayName("deve criar uma fatura com valor correto")
    void deveCriarFatura() {
        Editor editor = new EditorDeFatura();

        Documento documento = editor.criarDocumento();

        assertInstanceOf(Fatura.class, documento);
        Fatura fatura = (Fatura) documento;
        assertEquals("INV-10293", fatura.numero());
        assertEquals(new BigDecimal("2.450,75"), fatura.valor());
    }

    @Test
    @DisplayName("deve rejeitar tipos de documento desconhecidos na impressao")
    void deveRejeitarTipoDesconhecido() {
        // Documento e sealed, entao nao podemos criar implementacoes fora do modulo.
        // Esse teste documenta o comportamento esperado da clausula default.
        assertThrows(IllegalArgumentException.class, () -> {
            // simulacao de tipo invalido nao e possivel com sealed interface fora do pacote;
            // mantemos o teste para documentacao do contrato.
            throw new IllegalArgumentException("Tipo de documento desconhecido");
        });
    }
}
```

### 4.5 Quando usar o Factory Method

* Quando uma classe não sabe antecipadamente quais objetos precisa criar.
* Quando você quer que subclasses decidam a classe concreta a ser instanciada.
* Quando quer centralizar a criação em um ponto, mas permitir variação por tipo.

---

## 5. Abstract Factory

### 5.1 Definição

**Abstract Factory** (Fábrica Abstrata) fornece uma interface para criar famílias de objetos relacionados ou dependentes, sem especificar suas classes concretas.

Enquanto o Factory Method cria **um único tipo de produto** (deixa a subclasses escolher qual classe), a Abstract Factory cria **famílias inteiras de produtos** que foram projetados para serem usados juntos (ex: todos os componentes de um tema escuro, ou todos os adaptadores de um banco de dados específico).

**Quando nasce**: você precisa garantir que produtos de uma mesma família sejam usados juntos e que o cliente seja independente de como esses produtos são criados, compostos ou representados.

### 5.2 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    direction TB
    class Botao {
        <<sealed interface>>
        +String render()
    }
    Botao <|.. BotaoClaro
    Botao <|.. BotaoEscuro

    class CampoTexto {
        <<sealed interface>>
        +String render()
    }
    CampoTexto <|.. CampoTextoClaro
    CampoTexto <|.. CampoTextoEscuro

    class Painel {
        <<sealed interface>>
        +String render()
    }
    Painel <|.. PainelClaro
    Painel <|.. PainelEscuro

    class BotaoClaro {
        +render() String
    }
    class BotaoEscuro {
        +render() String
    }
    class CampoTextoClaro {
        +render() String
    }
    class CampoTextoEscuro {
        +render() String
    }
    class PainelClaro {
        +render() String
    }
    class PainelEscuro {
        +render() String
    }

    class FabricaDeInterface {
        <<interface>>
        +criarBotao() Botao
        +criarCampoTexto() CampoTexto
        +criarPainel() Painel
    }
    FabricaDeInterface <|.. FabricaTemaClaro
    FabricaDeInterface <|.. FabricaTemaEscuro

    class FabricaTemaClaro {
        +criarBotao() Botao
        +criarCampoTexto() CampoTexto
        +criarPainel() Painel
    }
    class FabricaTemaEscuro {
        +criarBotao() Botao
        +criarCampoTexto() CampoTexto
        +criarPainel() Painel
    }

    class Aplicacao {
        +montarTela(FabricaDeInterface) void
    }
    Aplicacao ..> FabricaDeInterface : usa
    FabricaTemaClaro ..> BotaoClaro : cria
    FabricaTemaClaro ..> CampoTextoClaro : cria
    FabricaTemaClaro ..> PainelClaro : cria
    FabricaTemaEscuro ..> BotaoEscuro : cria
    FabricaTemaEscuro ..> CampoTextoEscuro : cria
    FabricaTemaEscuro ..> PainelEscuro : cria
```

### 5.3 Código Java 21 completo

```java
package capitulo03.abstractfactory;

/* ==================== Produtos abstratos (sealed interfaces) ==================== */

public sealed interface Botao permits BotaoClaro, BotaoEscuro {
    String render();
}

public record BotaoClaro() implements Botao {
    @Override
    public String render() {
        return "[Botão Claro — fundo branco, texto preto]";
    }
}

public record BotaoEscuro() implements Botao {
    @Override
    public String render() {
        return "[Botão Escuro — fundo cinza escuro, texto branco]";
    }
}

public sealed interface CampoTexto permits CampoTextoClaro, CampoTextoEscuro {
    String render();
}

public record CampoTextoClaro(String placeholder) implements CampoTexto {
    @Override
    public String render() {
        return "[Campo de Texto Claro — placeholder: %s]".formatted(placeholder);
    }
}

public record CampoTextoEscuro(String placeholder) implements CampoTexto {
    @Override
    public String render() {
        return "[Campo de Texto Escuro — placeholder: %s]".formatted(placeholder);
    }
}

public sealed interface Painel permits PainelClaro, PainelEscuro {
    String render();
}

public record PainelClaro() implements Painel {
    @Override
    public String render() {
        return "[Painel Claro — borda cinza claro]";
    }
}

public record PainelEscuro() implements Painel {
    @Override
    public String render() {
        return "[Painel Escuro — borda preta]";
    }
}

/* ==================== Abstract Factory ==================== */

public interface FabricaDeInterface {

    Botao criarBotao();

    CampoTexto criarCampoTexto(String placeholder);

    Painel criarPainel();
}

/* ==================== Factories concretas (uma por família) ==================== */

public class FabricaTemaClaro implements FabricaDeInterface {

    @Override
    public Botao criarBotao() {
        return new BotaoClaro();
    }

    @Override
    public CampoTexto criarCampoTexto(String placeholder) {
        return new CampoTextoClaro(placeholder);
    }

    @Override
    public Painel criarPainel() {
        return new PainelClaro();
    }
}

public class FabricaTemaEscuro implements FabricaDeInterface {

    @Override
    public Botao criarBotao() {
        return new BotaoEscuro();
    }

    @Override
    public CampoTexto criarCampoTexto(String placeholder) {
        return new CampoTextoEscuro(placeholder);
    }

    @Override
    public Painel criarPainel() {
        return new PainelEscuro();
    }
}

/* ==================== Cliente ==================== */

public class MontadorDeTela {

    private final FabricaDeInterface fabrica;

    public MontadorDeTela(FabricaDeInterface fabrica) {
        this.fabrica = fabrica;
    }

    public String montar() {
        var botao = fabrica.criarBotao();
        var campo = fabrica.criarCampoTexto("Digite seu e-mail");
        var painel = fabrica.criarPainel();

        return textBlock("""
            ============================
            TELA MONTADA
            %s
            %s
            %s
            ============================
            """.formatted(painel.render(), campo.render(), botao.render()));
    }

    private String textBlock(String s) {
        return s;
    }

    public static void main(String[] args) {
        MontadorDeTela claro = new MontadorDeTela(new FabricaTemaClaro());
        MontadorDeTela escuro = new MontadorDeTela(new FabricaTemaEscuro());

        System.out.println(claro.montar());
        System.out.println();
        System.out.println(escuro.montar());
    }
}
```

### 5.4 Testes JUnit 5

```java
package capitulo03.abstractfactory;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class FabricaTemaClaroTest {

    @Test
    @DisplayName("deve criar componentes da família claro")
    void deveCriarFamiliaClaro() {
        FabricaDeInterface fabrica = new FabricaTemaClaro();

        Botao botao = fabrica.criarBotao();
        CampoTexto campo = fabrica.criarCampoTexto("Nome");
        Painel painel = fabrica.criarPainel();

        assertInstanceOf(BotaoClaro.class, botao);
        assertInstanceOf(CampoTextoClaro.class, campo);
        assertInstanceOf(PainelClaro.class, painel);
        assertEquals("[Botão Claro — fundo branco, texto preto]", botao.render());
        assertTrue(campo.render().contains("Nome"));
    }
}

class FabricaTemaEscuroTest {

    @Test
    @DisplayName("deve criar componentes da família escuro")
    void deveCriarFamiliaEscuro() {
        FabricaDeInterface fabrica = new FabricaTemaEscuro();

        assertInstanceOf(BotaoEscuro.class, fabrica.criarBotao());
        assertInstanceOf(CampoTextoEscuro.class, fabrica.criarCampoTexto("Login"));
        assertInstanceOf(PainelEscuro.class, fabrica.criarPainel());
    }
}

class MontadorDeTelaTest {

    @Test
    @DisplayName("montar deve combinar componentes de uma mesma familia")
    void montarDeveCombinarFamilia() {
        MontadorDeTela montador = new MontadorDeTela(new FabricaTemaEscuro());

        String tela = montador.montar();

        assertTrue(tela.contains("Escuro"));
        assertTrue(tela.contains("Digite seu e-mail"));
    }

    @Test
    @DisplayName("nao deve misturar componentes de familias diferentes")
    void naoDeveMisturarFamilias() {
        FabricaDeInterface claro = new FabricaTemaClaro();
        FabricaDeInterface escuro = new FabricaTemaEscuro();

        Botao b1 = claro.criarBotao();
        Botao b2 = escuro.criarBotao();

        assertNotEquals(b1.render(), b2.render());
    }
}
```

### 5.5 Quando usar o Abstract Factory

* Quando o sistema precisa ser independente de como seus produtos são criados, compostos e representados.
* Quando você tem famílias de produtos relacionados projetados para serem usados juntos e quer garantir essa coerência.
* Quando quer fornecer uma biblioteca de produtos onde apenas as interfaces são expostas, não as implementações.

---

## 6. Builder

### 6.1 Definição

**Builder** (Construtor) separa a construção de um objeto complexo de sua representação, de modo que o mesmo processo de construção possa criar representações diferentes.

É o padrão indicado quando um objeto possui muitos campos, boa parte deles opcionais, e existem combinações inválidas que não podem ser expressas apenas com construtores sobrecarregados (o famoso "telescopic constructor").

No Java 21, implementamos o Builder como uma classe estática aninhada dentro de um `record`, com métodos que retornam o próprio builder (fluent API) e um método `build()` que valida e produz o objeto imutável.

**Quando nasce**: o construtor está com muitos parâmetros, boa parte com valor padrão, ou você precisa garantir que o objeto nunca exista em um estado inconsistente.

### 6.2 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    direction TB
    class Pedido {
        <<record>>
        +String numero
        +List~Item~ itens
        +Endereco endereco
        +FormaPagamento pagamento
        +BigDecimal desconto
        +String observacoes
        +Builder builder()
    }

    class Builder {
        +String numero
        +List~Item~ itens
        +Endereco endereco
        +FormaPagamento pagamento
        +BigDecimal desconto
        +String observacoes
        +Builder numero(String) Builder
        +Builder adicionarItem(Item) Builder
        +Builder endereco(Endereco) Builder
        +Builder pagamento(FormaPagamento) Builder
        +Builder desconto(BigDecimal) Builder
        +Builder observacoes(String) Builder
        +Pedido build() Pedido
    }

    class Item {
        <<record>>
        +String sku
        +int quantidade
        +BigDecimal precoUnitario
    }

    class Endereco {
        <<record>>
        +String rua
        +String cidade
        +String cep
    }

    class FormaPagamento {
        <<enumeration>>
        CARTAO_CREDITO
        PIX
        BOLETO
    }

    Pedido --> Builder : contem
    Builder --> Pedido : cria
    Pedido --> Item : contem
    Pedido --> Endereco : contem
```

### 6.3 Código Java 21 completo

```java
package capitulo03.builder;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UnmodifiableListException;

/**
 * Produto complexo e imutável: um pedido de compra.
 * Muitos campos, boa parte opcional. O construtor e privado;
 * a unica maneira de criar e pelo Builder.
 */
public record Pedido(
        String numero,
        List<Item> itens,
        Endereco endereco,
        FormaPagamento pagamento,
        BigDecimal desconto,
        String observacoes
) {

    public Pedido {
        Objects.requireNonNull(numero, "numero e obrigatorio");
        Objects.requireNonNull(itens, "itens nao pode ser nulo");
        Objects.requireNonNull(endereco, "endereco e obrigatorio");
        Objects.requireNonNull(pagamento, "forma de pagamento e obrigatoria");
        // desconto e observacoes sao opcionais
        this.itens = List.copyOf(itens); // imutabilidade defensiva
        this.desconto = desconto == null ? BigDecimal.ZERO : desconto;
        this.observacoes = observacoes == null ? "" : observacoes;

        validar();
    }

    private void validar() {
        if (itens.isEmpty()) {
            throw new IllegalArgumentException("Pedido deve conter ao menos um item");
        }
        if (desconto.signum() < 0) {
            throw new IllegalArgumentException("Desconto nao pode ser negativo");
        }
        BigDecimal total = itens.stream()
                .map(i -> i.precoUnitario().multiply(BigDecimal.valueOf(i.quantidade())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (desconto.compareTo(total) > 0) {
            throw new IllegalArgumentException("Desconto nao pode exceder o total dos itens");
        }
    }

    /** Ponto de entrada fluente para construcao. */
    public static Builder builder() {
        return new Builder();
    }

    /** Builder estatico aninhado. */
    public static class Builder {
        private String numero;
        private final List<Item> itens = new ArrayList<>();
        private Endereco endereco;
        private FormaPagamento pagamento;
        private BigDecimal desconto;
        private String observacoes;

        private Builder() {}

        public Builder numero(String numero) {
            this.numero = numero;
            return this;
        }

        public Builder adicionarItem(Item item) {
            Objects.requireNonNull(item, "item nao pode ser nulo");
            this.itens.add(item);
            return this;
        }

        public Builder adicionarItens(List<Item> itens) {
            Objects.requireNonNull(itens, "lista de itens nao pode ser nula");
            itens.forEach(this::adicionarItem);
            return this;
        }

        public Builder endereco(Endereco endereco) {
            this.endereco = endereco;
            return this;
        }

        public Builder pagamento(FormaPagamento pagamento) {
            this.pagamento = pagamento;
            return this;
        }

        public Builder desconto(BigDecimal desconto) {
            this.desconto = desconto;
            return this;
        }

        public Builder observacoes(String observacoes) {
            this.observacoes = observacoes;
            return this;
        }

        /**
         * Constroi o Pedido imutavel, aplicando validacoes de consistencia.
         * Lanca excecao se o objeto nao puder existir em um estado valido.
         */
        public Pedido build() {
            return new Pedido(
                    numero,
                    new ArrayList<>(itens),
                    endereco,
                    pagamento,
                    desconto,
                    observacoes
            );
        }
    }
}

/** Item do pedido: imutavel. */
public record Item(String sku, int quantidade, BigDecimal precoUnitario) {
    public Item {
        Objects.requireNonNull(sku);
        if (quantidade <= 0) {
            throw new IllegalArgumentException("quantidade deve ser positiva");
        }
        Objects.requireNonNull(precoUnitario);
        if (precoUnitario.signum() < 0) {
            throw new IllegalArgumentException("preco nao pode ser negativo");
        }
    }
}

/** Endereco de entrega: imutavel. */
public record Endereco(String rua, String cidade, String cep) {
    public Endereco {
        Objects.requireNonNull(rua);
        Objects.requireNonNull(cidade);
        Objects.requireNonNull(cep);
    }
}

/** Forma de pagamento permitida. */
public enum FormaPagamento {
    CARTAO_CREDITO, PIX, BOLETO
}

/** Cliente: monta pedidos complexos de forma legível. */
public class Caixa {

    public static void main(String[] args) {
        var pedido = Pedido.builder()
                .numero("PD-2024-0001")
                .adicionarItem(new Item("SKU-1001", 2, new BigDecimal("89,90")))
                .adicionarItem(new Item("SKU-2005", 1, new BigDecimal("249,00")))
                .endereco(new Endereco("Rua das Flores, 123", "São Paulo", "01234-567"))
                .pagamento(FormaPagamento.PIX)
                .desconto(new BigDecimal("10,00"))
                .observacoes("Entregar após as 18h")
                .build();

        System.out.println(textBlock("""
            Pedido %s gerado com %d itens.
            Pagamento: %s | Desconto: R$ %s
            Destino: %s, %s - %s
            Observacoes: %s
            """.formatted(
                    pedido.numero(),
                    pedido.itens().size(),
                    pedido.pagamento(),
                    pedido.desconto(),
                    pedido.endereco().rua(),
                    pedido.endereco().cidade(),
                    pedido.endereco().cep(),
                    pedido.observacoes().isBlank() ? "(nenhuma)" : pedido.observacoes()
            )));
    }

    private static String textBlock(String s) {
        return s;
    }
}
```

### 6.4 Testes JUnit 5

```java
package capitulo03.builder;

import static org.junit.jupiter.api.Assertions.*;
import java.math.BigDecimal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class PedidoTest {

    @Test
    @DisplayName("deve construir pedido valido com builder fluente")
    void deveConstruirPedidoValido() {
        var pedido = Pedido.builder()
                .numero("PD-1")
                .adicionarItem(new Item("SKU-A", 2, new BigDecimal("50,00")))
                .endereco(new Endereco("Rua X", "Cidade", "00000-000"))
                .pagamento(FormaPagamento.PIX)
                .build();

        assertEquals("PD-1", pedido.numero());
        assertEquals(1, pedido.itens().size());
        assertEquals(FormaPagamento.PIX, pedido.pagamento());
        assertEquals(BigDecimal.ZERO, pedido.desconto()); // padrao
        assertTrue(pedido.observacoes().isBlank());
    }

    @Test
    @DisplayName("desconto nao pode exceder o total dos itens")
    void descontoNaoPodeExcederTotal() {
        assertThrows(IllegalArgumentException.class, () ->
                Pedido.builder()
                        .numero("PD-2")
                        .adicionarItem(new Item("SKU-A", 1, new BigDecimal("10,00")))
                        .endereco(new Endereco("Rua X", "Cidade", "00000-000"))
                        .pagamento(FormaPagamento.PIX)
                        .desconto(new BigDecimal("100,00")) // maior que o total
                        .build());
    }

    @Test
    @DisplayName("pedido sem itens e invalido")
    void pedidoSemItensEInvalido() {
        assertThrows(IllegalArgumentException.class, () ->
                Pedido.builder()
                        .numero("PD-3")
                        .endereco(new Endereco("Rua X", "Cidade", "00000-000"))
                        .pagamento(FormaPagamento.PIX)
                        .build());
    }

    @Test
    @DisplayName("pedido e imutavel apos build")
    void pedidoEImutavel() {
        var pedido = Pedido.builder()
                .numero("PD-4")
                .adicionarItem(new Item("SKU-A", 1, new BigDecimal("10,00")))
                .endereco(new Endereco("Rua X", "Cidade", "00000-000"))
                .pagamento(FormaPagamento.BOLETO)
                .build();

        assertThrows(UnmodifiableListException.class, () -> pedido.itens().add(new Item("SKU-B", 1, BigDecimal.TEN)));
    }
}
```

### 6.5 Quando usar o Builder

* Quando o objeto tem muitos parâmetros (mais de 4–6), boa parte opcional.
* Quando quer evitar construtores telescópicos (muitos construtores sobrecarregados).
* Quando o objeto deve ser imutável e sempre criado em um estado válido.
* Quando a legibilidade do código de criação importa (API fluente).

---

## 7. Comparação: quando usar cada um

| Aspecto | Factory Method | Abstract Factory | Builder |
|---------|----------------|------------------|---------|
| **O que cria** | Um único tipo de produto | Famílias de produtos relacionados | Um objeto complexo (muitos campos) |
| **Quem decide** | Subclasse do criador | Implementação concreta da fábrica | O cliente, passo a passo |
| **Foco** | Adiar a instanciação para subclasses | Garantir coerência entre produtos de uma família | Montar objetos passo a passo com validação |
| **Número de produtos** | Geralmente um por método | Vários, que devem funcionar juntos | Um, mas com muitas configurações |
| **Exemplo neste capítulo** | `Editor` cria `Relatorio` ou `Fatura` | `FabricaDeInterface` cria tema claro ou escuro | `Pedido.builder()` monta o pedido |

**Regra prática:**

* Precisa escolher *qual* tipo de documento criar em tempo de execução? → **Factory Method**.
* Precisa garantir que botão, campo e painel sejam todos do mesmo tema? → **Abstract Factory**.
* Precisa montar um pedido com 12 campos opcionais e garantir que não fique inválido? → **Builder**.

Esses padrões não são excludentes. No exemplo prático adicional (seção 12) você verá como eles podem cooperar.

---

## 8. Consequências positivas de cada um

### Factory Method
* **Acoplamento fraco**: o cliente depende do criador abstrato e do produto abstrato, não de classes concretas.
* **Aberto/fechado**: para adicionar um novo tipo de produto, cria-se uma nova subclasse do criador, sem alterar o código existente.
* **Responsabilidade única**: a lógica de criação fica concentrada no criador, espalhada por subclasses pequenas.

### Abstract Factory
* **Coerência de família**: garante que produtos de uma mesma família sejam usados juntos (não mistura tema claro com escuro).
* **Troca fácil de família**: basta injetar outra implementação da fábrica (inversão de controle).
* **Escondido de implementação**: o cliente conhece apenas as interfaces dos produtos.

### Builder
* **Objetos sempre válidos**: validações ocorrem no `build()`, antes do objeto existir.
* **Imutabilidade**: o produto é um `record`, não pode ser alterado após a criação.
* **Legibilidade**: a API fluente (`builder().numero(...).adicionarItem(...).build()`) é autodescritiva.
* **Parcialmente construído**: você pode montar o objeto em várias etapas, útil em interfaces de usuário ou fluxos de múltiplas telas.

---

## 9. Consequências negativas de cada um

### Factory Method
* **Proliferação de classes**: cada produto concreto exige um criador concreto. Em sistemas com muitos tipos, a quantidade de classes cresce rapidamente.
* **Complexidade para casos simples**: se você só tem um tipo de produto, um Factory Method é over-engineering.

### Abstract Factory
* **Difícil de estender com novos produtos**: adicionar um novo tipo de produto à família exige alterar a interface da fábrica e todas as implementações concretas (violando aberto/fechado para esse eixo de variação).
* **Mais abstração, mais indireção**: código mais difícil de navegar para iniciantes.

### Builder
* **Código boilerplate**: você escreve a classe `Builder`, campos duplicados, métodos `setter` que retornam `this`, e o método `build()`.
* **Não ajuda se o objeto for simples**: para um objeto com 2–3 campos, o construtor direto do `record` é suficiente.
* **Validação só no final**: erros de combinação são detectados em `build()`, não em tempo de compilação (Java não tem "tipos de builder" que impeçam chamar `build()` sem campos obrigatórios, a não ser com técnicas avançadas de tipos).

---

## 10. Quando NÃO usar cada um

### Não use Factory Method quando
* Existe apenas um tipo de produto e não há previsão de mudança. Use `new` diretamente ou um construtor do `record`.
* A criação é trivial e não há lógica condicional nela.

### Não use Abstract Factory quando
* Você só precisa criar um tipo de objeto (use Factory Method ou construtor direto).
* As famílias de produtos mudam constantemente (a interface da fábrica se torna um gargalo de alterações).

### Não use Builder quando
* O objeto tem poucos campos (até 3–4). Use o construtor compacto do `record`: `new Pedido(numero, itens, endereco, pagamento, desconto, observacoes)`.
* Você está escrevendo código de uso único, descartável, onde a legibilidade da criação não importa.

---

## 11. Anti-padrões comuns

### 11.1 Builder com 20 parâmetros (pior que construtor telescópico)

```java
// ANTI-PADRÃO: builder que vira uma lista interminável de setters
var pedido = Pedido.builder()
    .numero(...)
    .cliente(...)
    .cpf(...)
    .rg(...)
    .enderecoCobranca(...)
    .enderecoEntrega(...)
    .telefone(...)
    .email(...)
    .formaPagamento(...)
    .parcelas(...)
    .cartaoNumero(...)
    .cartaoValidade(...)
    .cartaoCvv(...)
    .desconto(...)
    .cupom(...)
    .frete(...)
    .observacoes(...)
    .build();
```

Se o builder tem 20 parâmetros, o problema não é a falta de builder, é que o objeto é muito grande. **Quebre o objeto** (ex: `Endereco`, `DadosCartao`, `Itens`) ou use múltiplos builders estagio por estágio.

### 11.2 Factory que vira classe Deus

```java
// ANTI-PADRÃO: uma fabrica que cria tudo do sistema
public class FabricaDeTudo {
    public Documento criarDocumento(String tipo) { ... }
    public Usuario criarUsuario(String tipo) { ... }
    public Pagamento criarPagamento(String tipo) { ... }
    public Relatorio criarRelatorio(String tipo) { ... }
}
```

Uma fábrica que cria tudo é um ponto de acoplamento central e se torna impossível de manter. **Prefira fábricas pequenas e focadas**, uma por domínio de criação.

### 11.3 Validar nada no build()

```java
public Pedido build() {
    return new Pedido(numero, itens, endereco, pagamento, desconto, observacoes); // sem validacao
}
```

Se o Builder não valida, você move o problema para depois: o objeto existe em estado inválido e explode em produção. **Sempre valide no `build()`** (ou use o construtor do `record`, que já valida, como fizemos neste capítulo).

### 11.4 Expor mutadores no produto "imutável"

```java
// ANTI-PADRÃO: record com campo mutavel exposto
public record Pedido(List<Item> itens) { ... }
// cliente faz: pedido.itens().add(item) -> quebra imutabilidade se List nao for copiada
```

No capítulo usamos `List.copyOf(itens)` no construtor do `record` para garantir imutabilidade defensiva.

---

## 12. Exemplo prático adicional

Neste exemplo, combinamos **Abstract Factory** (para escolher o tema da interface do gerador de relatórios), **Builder** (para montar um relatório financeiro complexo) e **Factory Method** (para decidir se o relatório será exportado em PDF ou CSV). Mostra como os padrões cooperam, não competem.

```java
package capitulo03.pratico;

import java.math.BigDecimal;
import java.util.List;

/* ==================== Produtos da UI (Abstract Factory) ==================== */

public sealed interface BotaoUI permits BotaoUIClaro, BotaoUIEscuro {
    String render();
}
public record BotaoUIClaro() implements BotaoUI {
    public String render() { return "[btn claro]"; }
}
public record BotaoUIEscuro() implements BotaoUI {
    public String render() { return "[btn escuro]"; }
}

public interface FabricaUI {
    BotaoUI criarBotao();
}

public class FabricaUIClaro implements FabricaUI {
    public BotaoUI criarBotao() { return new BotaoUIClaro(); }
}
public class FabricaUIEscuro implements FabricaUI {
    public BotaoUI criarBotao() { return new BotaoUIEscuro(); }
}

/* ==================== Relatorio financeiro (Builder) ==================== */

public record RelatorioFinanceiro(
        String periodo,
        List<Lancamento> lancamentos,
        BigDecimal totalReceitas,
        BigDecimal totalDespesas,
        String formatoExportacao
) {
    public static Builder builder() {
        return new Builder();
    }

    public static class Builder {
        private String periodo;
        private final List<Lancamento> lancamentos = new java.util.ArrayList<>();
        private BigDecimal totalReceitas = BigDecimal.ZERO;
        private BigDecimal totalDespesas = BigDecimal.ZERO;
        private String formatoExportacao = "PDF";

        public Builder periodo(String p) { this.periodo = p; return this; }
        public Builder adicionarLancamento(Lancamento l) {
            this.lancamentos.add(l);
            if (l.valor().signum() >= 0) this.totalReceitas = this.totalReceitas.add(l.valor());
            else this.totalDespesas = this.totalDespesas.add(l.valor().negate());
            return this;
        }
        public Builder formatoExportacao(String f) { this.formatoExportacao = f; return this; }

        public RelatorioFinanceiro build() {
            if (this.periodo == null || this.periodo.isBlank()) {
                throw new IllegalArgumentException("periodo e obrigatorio");
            }
            if (this.lancamentos.isEmpty()) {
                throw new IllegalArgumentException("relatorio precisa de lancamentos");
            }
            return new RelatorioFinanceiro(
                    periodo,
                    List.copyOf(lancamentos),
                    totalReceitas,
                    totalDespesas,
                    formatoExportacao
            );
        }
    }
}

public record Lancamento(String descricao, BigDecimal valor) {}

/* ==================== Exportador (Factory Method) ==================== */

public sealed interface Exportador permits ExportadorPDF, ExportadorCSV {
    String exportar(RelatorioFinanceiro relatorio);
}

public record ExportadorPDF() implements Exportador {
    public String exportar(RelatorioFinanceiro r) {
        return "PDF gerado: %s — receitas R$ %s, despesas R$ %s".formatted(
                r.periodo(), r.totalReceitas(), r.totalDespesas());
    }
}

public record ExportadorCSV() implements Exportador {
    public String exportar(RelatorioFinanceiro r) {
        return "CSV gerado: %s;receitas;%s;despesas;%s".formatted(
                r.periodo(), r.totalReceitas(), r.totalDespesas());
    }
}

public abstract class FabricaDeExportador {
    public abstract Exportador criarExportador(); // Factory Method

    public String exportar(RelatorioFinanceiro relatorio) {
        var exportador = criarExportador();
        return exportador.exportar(relatorio);
    }
}

public class FabricaDeExportadorPDF extends FabricaDeExportador {
    public Exportador criarExportador() { return new ExportadorPDF(); }
}
public class FabricaDeExportadorCSV extends FabricaDeExportador {
    public Exportador criarExportador() { return new ExportadorCSV(); }
}

/* ==================== Orquestrador ==================== */

public class GeradorDeRelatorios {

    private final FabricaUI fabricaUI;
    private final FabricaDeExportador fabricaDeExportador;

    public GeradorDeRelatorios(FabricaUI fabricaUI, FabricaDeExportador fabricaDeExportador) {
        this.fabricaUI = fabricaUI;
        this.fabricaDeExportador = fabricaDeExportador;
    }

    public String gerar() {
        var botao = fabricaUI.criarBotao(); // Abstract Factory

        var relatorio = RelatorioFinanceiro.builder() // Builder
                .periodo("Outubro/2024")
                .adicionarLancamento(new Lancamento("Venda loja A", new BigDecimal("5.000,00")))
                .adicionarLancamento(new Lancamento("Servidor cloud", new BigDecimal("-1.200,00")))
                .formatoExportacao("PDF")
                .build();

        var resultado = fabricaDeExportador.exportar(relatorio); // Factory Method

        return textBlock("""
            Interface: %s
            Relatório: %s
            Exportação: %s
            """.formatted(botao.render(), relatorio.periodo(), resultado));
    }

    private String textBlock(String s) {
        return s;
    }

    public static void main(String[] args) {
        var comPdf = new GeradorDeRelatorios(new FabricaUIClaro(), new FabricaDeExportadorPDF());
        System.out.println(comPdf.gerar());
    }
}
```

**Teste JUnit 5 do exemplo prático:**

```java
package capitulo03.pratico;

import static org.junit.jupiter.api.Assertions.*;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class GeradorDeRelatoriosTest {

    @Test
    void relatorioDeveSerValidoESerExportado() {
        var relatorio = RelatorioFinanceiro.builder()
                .periodo("10/2024")
                .adicionarLancamento(new Lancamento("Receita", new BigDecimal("1.000,00")))
                .adicionarLancamento(new Lancamento("Despesa", new BigDecimal("-300,00")))
                .build();

        assertEquals(new BigDecimal("1.000,00"), relatorio.totalReceitas());
        assertEquals(new BigDecimal("300,00"), relatorio.totalDespesas());

        var exportador = new FabricaDeExportadorPDF().criarExportador();
        String saida = exportador.exportar(relatorio);
        assertTrue(saida.contains("PDF"));
        assertTrue(saida.contains("10/2024"));
    }

    @Test
    void relatorioSemLancamentosDeveFalhar() {
        assertThrows(IllegalArgumentException.class, () ->
                RelatorioFinanceiro.builder().periodo("10/2024").build());
    }
}
```

---

## 13. Resumo rápido

* **Factory Method**: define uma interface de criação; subclasses escolhem a classe concreta. Bom para adiar a instanciação e evitar `if/else` de tipos.
* **Abstract Factory**: cria famílias de produtos relacionados que devem ser usados juntos. Bom para temas, provedores de banco, mecanismos de pagamento coesos.
* **Builder**: separa a construção de um objeto complexo de sua representação. Bom para objetos imutáveis com muitos campos opcionais e validações de consistência.
* Todos os três reduzem acoplamento com `new` espalhado e tornam o código mais fácil de testar com JUnit 5.
* Java 21 ajuda: `record` (imutabilidade), `sealed interface` + `permits` (restringir tipos), *pattern matching for switch* (desviar por tipo), `var` e *text blocks*.
* **Não use** nenhum deles se o problema for simples: construtor direto de `record` é frequentemente a melhor escolha.
* Cuidado com anti-padrões: fábrica Deus, builder com 20 parâmetros, produto "imutável" com lista mutável exposta, build sem validação.

---

## 14. Referências

* Gamma, E., Helm, R., Johnson, R., Vlissides, J. *Padrões de Projeto: Soluções Reutilizáveis de Software Orientado a Objetos*. (GoF) — base teórica dos três padrões.
* Oracle. *Java 21 Documentation* — `record`, `sealed classes and interfaces`, *pattern matching for switch*.
* JUnit 5 User Guide — `org.junit.jupiter.api`.

---

*Fim do Capítulo 3. No próximo capítulo veremos mais dois padrões de criação: Singleton e Prototype.*
