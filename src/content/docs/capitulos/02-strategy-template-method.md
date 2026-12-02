---
title: "Capítulo 2 — Strategy e Template Method"
description: "Prefira injetar o que varia a herdar o que varia. Se o algoritmo muda mais vezes que o objeto, extraia-o para fora. Se a sequência é fixa, mas alguns passos variam, deixe…"
sidebar:
  order: 2
---

> “Prefira injetar o que varia a herdar o que varia. Se o algoritmo muda mais vezes que o objeto, extraia-o para fora. Se a sequência é fixa, mas alguns passos variam, deixe a estrutura no lugar e permita sobrescrita nos pontos certos.”

---

## 2. Objetivo do capítulo

Ao final deste capítulo, você deverá ser capaz de:

- Explicar com palavras próprias o que faz o padrão **Strategy** e o que faz o **Template Method**.
- Identificar que ambos resolvem “quero variar um algoritmo”, mas de maneiras opostas: Strategy por **composição** e Template Method por **herança**.
- Implementar ambos em **Java 21 LTS**, aproveitando `record`, `sealed interface` / `sealed class`, `permits`, `var`, pattern matching for switch e text blocks quando fizer sentido.
- Escrever testes automatizados com **JUnit 5** que validem comportamento e não apenas estrutura.
- Escolher conscientemente entre composição (Strategy) e herança (Template Method), conhecendo os trade-offs de cada um.
- Reconhecer anti-padrões comuns e saber quando **não** usar cada padrão.

O público-alvo é desenvolvedor Java intermediário: você já sabe programar em Java, mas sente dificuldade quando o comportamento de uma classe começa a mudar com frequência e o código fica cheio de `if/else` ou `switch`.

---

## 3. Contexto e problema

Imagine que você está desenvolvendo o sistema de checkout de uma loja virtual de livros. O domínio central é o `Pedido`:

- Um pedido tem identificação, cliente, itens e um valor total.
- Dois requisitos geram variação de algoritmo:

1. **Descontos**: hoje vale 10% para clientes VIP, amanhã vale R$ 50 de desconto fixo acima de R$ 200, depois surge uma promoção sazonal… A regra de desconto muda com frequência e independentemente do próprio pedido.
2. **Processamento do pedido**: validar, calcular desconto, aplicar desconto, salvar no banco de dados e enviar notificação de confirmação. A sequência é sempre a mesma, mas alguns passos variam por tipo de pedido (ex: validação de CPF para pessoa física, CNPJ para pessoa jurídica; envio por e-mail com código de rastreio para físicos, link de download para digitais).

Se você colocar `if/else` ou `switch` dentro de `Pedido` para cada tipo de desconto, a classe fica inchada, difícil de testar e viola o princípio Aberto/Fechado: toda nova regra de desconto exige alterar `Pedido`. Se você copiar e colar o fluxo de processamento em várias subclasses, duplica a estrutura do algoritmo e cria acoplamento rígido.

Os padrões **Strategy** e **Template Method** atacam exatamente esses dois problemas, um por composição e outro por herança.

---

## 4. O padrão Strategy

### 4.1 Definição

O padrão **Strategy** define uma família de algoritmos, encapsula cada um em um objeto separado e os torna intercambiáveis. O cliente — chamado de *contexto* — não herda o algoritmo: ele **compoe** uma instância da estratégia e pode trocá-la em tempo de execução.

Em Java 21, uma estratégia é tipicamente uma interface com um único método abstrato. Quando queremos restringir quem pode implementá-la, usamos uma `sealed interface` com `permits`. Cada variação é uma implementação — frequentemente um `record`, já que estratégias são, na prática, imutáveis e com pouco ou nenhum estado.

**Quando usar Strategy:**

- O comportamento varia com frequência e independente do contexto.
- Você precisa trocar o algoritmo em tempo de execução.
- Quer evitar condicionais gigantes (`if/else` ou `switch` espalhados).
- Deseja testar cada algoritmo isoladamente.

### 4.2 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    direction TB
    class EstrategiaDesconto {
        <<sealed interface>>
        +calcular(BigDecimal valorTotal) BigDecimal
        +descricao() String
    }
    EstrategiaDesconto <|.. DescontoPercentual
    EstrategiaDesconto <|.. DescontoValorFixo
    EstrategiaDesconto <|.. SemDesconto

    class DescontoPercentual {
        -BigDecimal percentual
    }
    class DescontoValorFixo {
        -BigDecimal valor
    }
    class SemDesconto

    class Pedido {
        -String id
        -String cliente
        -List~ItemPedido~ itens
        -EstrategiaDesconto estrategiaDesconto
        +comEstrategiaDesconto(EstrategiaDesconto) Pedido
        +valorTotal() BigDecimal
        +valorDesconto() BigDecimal
        +valorFinal() BigDecimal
    }
    class ItemPedido {
        -String sku
        -BigDecimal precoUnitario
        -int quantidade
        +subtotal() BigDecimal
    }

    Pedido *-- EstrategiaDesconto
    Pedido o-- ItemPedido
```

### 4.3 Diagrama de sequência (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    actor Cliente
    participant Pedido
    participant ED as EstrategiaDesconto
    participant DP as DescontoPercentual

    Cliente->>Pedido: checkout()
    Pedido->>ED: calcular(valorTotal)
    ED->>DP: calcular(valorTotal)
    DP-->>ED: valor do desconto
    ED-->>Pedido: desconto
    Pedido-->>Cliente: confirmação com valor final
```

### 4.4 Código Java 21 completo

**`br/livraria/checkout/desconto/EstrategiaDesconto.java`**

```java
package br.livraria.checkout.desconto;

import java.math.BigDecimal;

/**
 * Estratégia de desconto: encapsula um algoritmo de cálculo de desconto.
 *
 * <p>É uma {@code sealed interface} para que apenas as implementações conhecidas
 * possam implementá-la. Isso torna exaustiva a análise com pattern matching for
 * switch, sem necessidade de cláusula {@code default}.
 */
public sealed interface EstrategiaDesconto
        permits DescontoPercentual, DescontoValorFixo, SemDesconto {

    /**
     * Calcula o valor do desconto sobre o total informado.
     *
     * @param valorTotal valor total do pedido, nunca {@code null}
     * @return valor do desconto (sempre >= 0 e <= valorTotal)
     */
    BigDecimal calcular(BigDecimal valorTotal);

    /**
     * Descrição legível da estratégia (útil para logs e interface com o usuário).
     */
    default String descricao() {
        return "estratégia de desconto";
    }
}
```

**`br/livraria/checkout/desconto/DescontoPercentual.java`**

```java
package br.livraria.checkout.desconto;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Desconto percentual (ex: 10% sobre o total).
 * É um record porque é imutável e carrega apenas o dado do percentual.
 */
public record DescontoPercentual(BigDecimal percentual) implements EstrategiaDesconto {

    public DescontoPercentual {
        if (percentual == null) {
            throw new NullPointerException("percentual não pode ser null");
        }
        if (percentual.compareTo(BigDecimal.ZERO) < 0
                || percentual.compareTo(new BigDecimal("100")) > 0) {
            throw new IllegalArgumentException("percentual deve estar entre 0 e 100");
        }
    }

    @Override
    public BigDecimal calcular(BigDecimal valorTotal) {
        return valorTotal
                .multiply(percentual)
                .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
    }

    @Override
    public String descricao() {
        return "desconto percentual de " + percentual + "%";
    }
}
```

**`br/livraria/checkout/desconto/DescontoValorFixo.java`**

```java
package br.livraria.checkout.desconto;

import java.math.BigDecimal;

/**
 * Desconto de valor fixo (ex: R$ 50 de desconto).
 * O desconto nunca excede o total do pedido.
 */
public record DescontoValorFixo(BigDecimal valor) implements EstrategiaDesconto {

    public DescontoValorFixo {
        if (valor == null) {
            throw new NullPointerException("valor não pode ser null");
        }
        if (valor.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("valor do desconto não pode ser negativo");
        }
    }

    @Override
    public BigDecimal calcular(BigDecimal valorTotal) {
        return valor.min(valorTotal);
    }

    @Override
    public String descricao() {
        return "desconto fixo de R$ " + valor;
    }
}
```

**`br/livraria/checkout/desconto/SemDesconto.java`**

```java
package br.livraria.checkout.desconto;

import java.math.BigDecimal;

/**
 * Estratégia nula (Null Object): não aplica desconto.
 * Evita verificações de null no contexto.
 */
public record SemDesconto() implements EstrategiaDesconto {

    @Override
    public BigDecimal calcular(BigDecimal valorTotal) {
        return BigDecimal.ZERO;
    }
}
```

**`br/livraria/checkout/ItemPedido.java`**

```java
package br.livraria.checkout;

import java.math.BigDecimal;

/**
 * Item de um pedido. Imutável (record).
 */
public record ItemPedido(String sku, String descricao, BigDecimal precoUnitario, int quantidade) {

    public ItemPedido {
        if (sku == null || sku.isBlank()) {
            throw new IllegalArgumentException("SKU é obrigatório");
        }
        if (precoUnitario == null || precoUnitario.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Preço unitário inválido");
        }
        if (quantidade <= 0) {
            throw new IllegalArgumentException("Quantidade deve ser positiva");
        }
    }

    public BigDecimal subtotal() {
        return precoUnitario.multiply(new BigDecimal(quantidade));
    }
}
```

**`br/livraria/checkout/Pedido.java`**

```java
package br.livraria.checkout;

import br.livraria.checkout.desconto.EstrategiaDesconto;
import br.livraria.checkout.desconto.SemDesconto;
import java.math.BigDecimal;
import java.util.List;

/**
 * Pedido: contexto do padrão Strategy.
 *
 * <p>É imutável (record). Para "trocar" a estratégia, retorna-se uma cópia com
 * a nova estratégia injetada — composição sem efeitos colaterais.
 */
public record Pedido(String id, String cliente,
                     List<ItemPedido> itens, EstrategiaDesconto estrategiaDesconto) {

    public Pedido {
        if (id == null || id.isBlank()) {
            throw new IllegalArgumentException("ID do pedido é obrigatório");
        }
        itens = List.copyOf(itens);
        estrategiaDesconto = estrategiaDesconto != null ? estrategiaDesconto : new SemDesconto();
    }

    /** Retorna um novo pedido com outra estratégia de desconto. */
    public Pedido comEstrategiaDesconto(EstrategiaDesconto estrategia) {
        return new Pedido(id, cliente, itens, estrategia);
    }

    public BigDecimal valorTotal() {
        return itens.stream()
                .map(ItemPedido::subtotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    public BigDecimal valorDesconto() {
        return estrategiaDesconto.calcular(valorTotal());
    }

    public BigDecimal valorFinal() {
        return valorTotal().subtract(valorDesconto());
    }
}
```

**Bonus: pattern matching for switch em Java 21**

Como `EstrategiaDesconto` é sealed e suas implementações são conhecidas, podemos escrever um switch exaustivo sem `default`:

**`br/livraria/checkout/desconto/RelatorioDesconto.java`**

```java
package br.livraria.checkout.desconto;

public class RelatorioDesconto {

    public String descrever(EstrategiaDesconto estrategia) {
        var texto = switch (estrategia) {
            case DescontoPercentual p -> "Desconto percentual de " + p.percentual() + "%";
            case DescontoValorFixo v  -> "Desconto fixo de R$ " + v.valor();
            case SemDesconto _        -> "Sem desconto aplicado";
        };
        return texto;
    }
}
```

### 4.5 Testes JUnit 5

**`br/livraria/checkout/desconto/EstrategiaDescontoTest.java`**

```java
package br.livraria.checkout.desconto;

import br.livraria.checkout.ItemPedido;
import br.livraria.checkout.Pedido;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class EstrategiaDescontoTest {

    @Nested
    @DisplayName("DescontoPercentual")
    class DescontoPercentualTest {

        @Test
        @DisplayName("deve calcular 20% de 100,00 = 20,00")
        void calculaVintePorCento() {
            EstrategiaDesconto estrategia = new DescontoPercentual(new BigDecimal("20"));
            BigDecimal desconto = estrategia.calcular(new BigDecimal("100.00"));
            assertEquals(new BigDecimal("20.00"), desconto);
        }

        @Test
        @DisplayName("deve rejeitar percentual fora de 0 a 100")
        void rejeitaPercentualInvalido() {
            assertThrows(IllegalArgumentException.class,
                    () -> new DescontoPercentual(new BigDecimal("110")));
            assertThrows(IllegalArgumentException.class,
                    () -> new DescontoPercentual(new BigDecimal("-5")));
            assertThrows(NullPointerException.class,
                    () -> new DescontoPercentual(null));
        }
    }

    @Nested
    @DisplayName("DescontoValorFixo")
    class DescontoValorFixoTest {

        @Test
        @DisplayName("desconto fixo nunca excede o total do pedido")
        void naoExcedeTotalDoPedido() {
            EstrategiaDesconto estrategia = new DescontoValorFixo(new BigDecimal("200.00"));
            BigDecimal desconto = estrategia.calcular(new BigDecimal("150.00"));
            assertEquals(new BigDecimal("150.00"), desconto);
        }
    }

    @Nested
    @DisplayName("SemDesconto")
    class SemDescontoTest {

        @Test
        @DisplayName("retorna zero independente do total")
        void retornaZero() {
            EstrategiaDesconto estrategia = new SemDesconto();
            assertEquals(BigDecimal.ZERO, estrategia.calcular(new BigDecimal("9999.00")));
        }
    }

    @Nested
    @DisplayName("Pedido com estratégia injetada")
    class PedidoIntegracaoTest {

        @Test
        @DisplayName("trocar estratégia muda o valor final sem alterar o pedido original")
        void trocaEstrategiaSemEfeitosColaterais() {
            Pedido pedido = new Pedido(
                    "P-001",
                    "Paulo",
                    List.of(new ItemPedido("LIV-001", "Design Patterns 2.0",
                            new BigDecimal("100.00"), 1)),
                    new SemDesconto()
            );

            assertEquals(new BigDecimal("100.00"), pedido.valorFinal());

            Pedido comDesconto = pedido.comEstrategiaDesconto(
                    new DescontoPercentual(new BigDecimal("10")));

            // Imutabilidade: o pedido original não mudou.
            assertEquals(new BigDecimal("100.00"), pedido.valorFinal());
            // O novo pedido reflete a nova estratégia.
            assertEquals(new BigDecimal("90.00"), comDesconto.valorFinal());
        }

        @Test
        @DisplayName("pattern matching for switch descreve cada estratégia")
        void descricaoComPatternMatching() {
            RelatorioDesconto relatorio = new RelatorioDesconto();
            assertEquals("Desconto percentual de 15%",
                    relatorio.descrever(new DescontoPercentual(new BigDecimal("15"))));
            assertEquals("Desconto fixo de R$ 10",
                    relatorio.descrever(new DescontoValorFixo(new BigDecimal("10"))));
            assertEquals("Sem desconto aplicado",
                    relatorio.descrever(new SemDesconto()));
        }
    }
}
```

---

## 5. O padrão Template Method

### 5.1 Definição

O padrão **Template Method** define o esqueleto de um algoritmo em uma operação, remetendo algumas etapas para subclasses. O método que define a sequência (o *template method*) é declarado `final`, de modo que subclasses não podem alterar a ordem nem pular etapas. As subclasses preenchem apenas os pontos de extensão:

- **Operações primitivas abstratas**: devem ser implementadas por toda subclasse concreta.
- **Ganchos (hooks)**: métodos com implementação padrão (geralmente vazia) que podem ser sobrescritos opcionalmente.

Em Java 21, usamos uma `sealed abstract class` quando queremos restringir quais tipos existem no domínio, e o template method é `final`.

**Quando usar Template Method:**

- A sequência de passos é fixa e comum a várias variantes.
- Algumas etapas variam por tipo, mas a ordem geral não pode mudar.
- Você quer evitar duplicar a estrutura do algoritmo em várias classes.
- Deseja forçar subclasses a implementarem passos obrigatórios.

### 5.2 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    direction TB

    class ProcessadorPedido {
        <<sealed abstract class>>
        +final processar(Pedido) void
        #abstract validar(Pedido) void
        #abstract calcularDesconto(Pedido) BigDecimal
        ~aplicarDesconto(Pedido, BigDecimal) void
        ~salvar(Pedido) void
        ~notificar(Pedido) void
        +List~String~ eventos
    }
    ProcessadorPedido <|-- ProcessadorPedidoFisico
    ProcessadorPedido <|-- ProcessadorPedidoDigital

    class ProcessadorPedidoFisico
    class ProcessadorPedidoDigital

    class Pedido
    ProcessadorPedido o-- Pedido : processa
```

### 5.3 Diagrama de sequência (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    participant Servico
    participant PP as ProcessadorPedido
    participant PF as ProcessadorPedidoFisico

    Servico->>PP: processar(pedido)
    PP->>PP: validar(pedido) <<sobrescrito em PF>>
    PP->>PP: calcularDesconto(pedido) <<sobrescrito em PF>>
    PP->>PP: aplicarDesconto(pedido, d) <<gancho>>
    PP->>PP: salvar(pedido) <<sobrescrito em PF>>
    PP->>PP: notificar(pedido) <<sobrescrito em PF>>
    PP-->>Servico: processo concluído
```

### 5.4 Código Java 21 completo

**`br/livraria/checkout/processamento/ProcessadorPedido.java`**

```java
package br.livraria.checkout.processamento;

import br.livraria.checkout.Pedido;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Processador de pedidos com Template Method.
 *
 * <p>{@link #processar(Pedido)} é o template method: define a sequência fixa de
 * passos do algoritmo e é declarado {@code final} para que subclasses não
 * possam alterar a ordem nem pular etapas. Subclasses preenchem apenas os
 * pontos de extensão (operações primitivas abstratas e ganchos opcionais).
 *
 * <p>É uma {@code sealed abstract class} para restringir quais processadores
 * existem no domínio.
 */
public sealed abstract class ProcessadorPedido
        permits ProcessadorPedidoFisico, ProcessadorPedidoDigital {

    protected final List<String> eventos = new ArrayList<>();

    /**
     * Template method: esqueleto do algoritmo. Final por intenção.
     */
    public final void processar(Pedido pedido) {
        eventos.clear();
        eventos.add("1.inicio");

        validar(pedido);
        eventos.add("2.pos_validacao");

        BigDecimal desconto = calcularDesconto(pedido);
        eventos.add("3.pos_calculo_desconto");

        aplicarDesconto(pedido, desconto);
        eventos.add("4.pos_aplicacao_desconto");

        salvar(pedido);
        eventos.add("5.pos_salvamento");

        notificar(pedido);
        eventos.add("6.fim");
    }

    /** Operação primitiva abstrata: obrigatória em toda subclasse concreta. */
    protected abstract void validar(Pedido pedido);

    /** Operação primitiva abstrata: obrigatória em toda subclasse concreta. */
    protected abstract BigDecimal calcularDesconto(Pedido pedido);

    /** Gancho opcional com implementação padrão vazia. */
    protected void aplicarDesconto(Pedido pedido, BigDecimal desconto) {
        // sem ação por padrão
    }

    /** Gancho opcional com implementação padrão vazia. */
    protected void salvar(Pedido pedido) {
        // sem ação por padrão
    }

    /** Gancho opcional com implementação padrão vazia. */
    protected void notificar(Pedido pedido) {
        // sem ação por padrão
    }
}
```

**`br/livraria/checkout/processamento/ProcessadorPedidoFisico.java`**

```java
package br.livraria.checkout.processamento;

import br.livraria.checkout.Pedido;
import java.math.BigDecimal;

/**
 * Processador para pedidos físicos: valida valor, não dá desconto,
 * salva com endereço de entrega e notifica com código de rastreio.
 */
public final class ProcessadorPedidoFisico extends ProcessadorPedido {

    @Override
    protected void validar(Pedido pedido) {
        if (pedido.valorTotal().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(
                    "Pedido físico deve ter valor total positivo");
        }
        eventos.add("fisico.validacao_ok");
    }

    @Override
    protected BigDecimal calcularDesconto(Pedido pedido) {
        return BigDecimal.ZERO;
    }

    @Override
    protected void salvar(Pedido pedido) {
        eventos.add("fisico.salvo_com_endereco_entrega");
    }

    @Override
    protected void notificar(Pedido pedido) {
        eventos.add("fisico.notificado_por_email_com_codigo_rastreio");
    }
}
```

**`br/livraria/checkout/processamento/ProcessadorPedidoDigital.java`**

```java
package br.livraria.checkout.processamento;

import br.livraria.checkout.Pedido;
import java.math.BigDecimal;

/**
 * Processador para pedidos digitais: valida itens, aplica desconto fixo
 * e notifica com link de download.
 */
public final class ProcessadorPedidoDigital extends ProcessadorPedido {

    @Override
    protected void validar(Pedido pedido) {
        if (pedido.itens().isEmpty()) {
            throw new IllegalArgumentException(
                    "Pedido digital deve conter ao menos um item");
        }
        eventos.add("digital.validacao_ok");
    }

    @Override
    protected BigDecimal calcularDesconto(Pedido pedido) {
        return new BigDecimal("5.00");
    }

    @Override
    protected void notificar(Pedido pedido) {
        eventos.add("digital.notificado_por_email_com_link_download");
    }
}
```

**Bonus: pattern matching for switch em Java 21**

Como `ProcessadorPedido` é sealed, o switch abaixo é exaustivo — não precisa de `default`.

**`br/livraria/checkout/processamento/ClassificadorProcessador.java`**

```java
package br.livraria.checkout.processamento;

public class ClassificadorProcessador {

    public String classificar(ProcessadorPedido processador) {
        var tipo = switch (processador) {
            case ProcessadorPedidoFisico _  ->
                "processamento físico (com frete e rastreio)";
            case ProcessadorPedidoDigital _ ->
                "processamento digital (entrega imediata)";
        };
        return tipo;
    }
}
```

### 5.5 Testes JUnit 5

**`br/livraria/checkout/processamento/ProcessadorPedidoTest.java`**

```java
package br.livraria.checkout.processamento;

import br.livraria.checkout.ItemPedido;
import br.livraria.checkout.Pedido;
import br.livraria.checkout.desconto.SemDesconto;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class ProcessadorPedidoTest {

    @Test
    @DisplayName("template method executa os passos na ordem fixa")
    void executaPassosNaOrdemFixa() {
        Pedido pedido = new Pedido(
                "P-002",
                "Ana",
                List.of(new ItemPedido("LIV-002", "Clean Architecture",
                        new BigDecimal("150.00"), 1)),
                new SemDesconto()
        );

        ProcessadorPedido processador = new ProcessadorPedidoFisico();
        processador.processar(pedido);

        assertEquals(List.of(
                "1.inicio",
                "fisico.validacao_ok",
                "2.pos_validacao",
                "3.pos_calculo_desconto",
                "4.pos_aplicacao_desconto",
                "fisico.salvo_com_endereco_entrega",
                "5.pos_salvamento",
                "fisico.notificado_por_email_com_codigo_rastreio",
                "6.fim"
        ), processador.eventos);
    }

    @Test
    @DisplayName("pedido físico inválido falha na validação e não prossegue")
    void falhaValidacaoFisica() {
        Pedido pedido = new Pedido(
                "P-003",
                "Bruno",
                List.of(),
                new SemDesconto()
        );

        ProcessadorPedido processador = new ProcessadorPedidoFisico();
        assertThrows(IllegalArgumentException.class,
                () -> processador.processar(pedido));

        // Como a exceção estourou antes, os passos posteriores não executaram.
        assertFalse(processador.eventos.contains("fisico.salvo_com_endereco_entrega"));
        assertFalse(processador.eventos.contains("6.fim"));
    }

    @Test
    @DisplayName("pedido digital aplica desconto fixo e notifica de forma diferente")
    void processaPedidoDigital() {
        Pedido pedido = new Pedido(
                "P-004",
                "Carla",
                List.of(new ItemPedido("LIV-003", "Domain-Driven Design",
                        new BigDecimal("200.00"), 1)),
                new SemDesconto()
        );

        ProcessadorPedido processador = new ProcessadorPedidoDigital();
        processador.processar(pedido);

        assertTrue(processador.eventos.contains("digital.validacao_ok"));
        assertTrue(processador.eventos.contains(
                "digital.notificado_por_email_com_link_download"));
        assertFalse(processador.eventos.contains("fisico.salvo_com_endereco_entrega"));
    }

    @Test
    @DisplayName("pattern matching for switch classifica o processador")
    void classificaProcessador() {
        ClassificadorProcessador classificador = new ClassificadorProcessador();
        assertEquals("processamento físico (com frete e rastreio)",
                classificador.classificar(new ProcessadorPedidoFisico()));
        assertEquals("processamento digital (entrega imediata)",
                classificador.classificar(new ProcessadorPedidoDigital()));
    }
}
```

---

## 6. Comparação: quando usar Strategy vs Template Method

Ambos resolvem “quero variar um algoritmo”, mas de maneiras opostas. A tabela a seguir ajuda a decidir.

| Critério | Strategy | Template Method |
|---|---|---|
| **Mecanismo de variação** | Composição: injeta um objeto estratégia no contexto. | Herança: subclasses sobrescrevem passos do algoritmo. |
| **Troca em tempo de execução** | Sim. O contexto pode trocar a estratégia a qualquer momento. | Não. O algoritmo é fixo pela classe concreta instantiada. |
| **Estrutura do algoritmo** | Cada estratégia é independente; não há sequência compartilhada. | Esqueleto fixo definido na superclasse; ordem não muda. |
| **Estado** | A estratégia pode ter seu próprio estado. | O estado fica na subclasse ou no contexto compartilhado. |
| **Acesso a dados internos** | O contexto expor dados para a estratégia (risco de quebrar encapsulamento). | Subclasses acessam membros `protected` da superclasse diretamente. |
| **Herança múltipla** | Não sofre com isso (Java não tem herança múltipla de classes). | Sofre: uma classe só pode estender uma superclasse template. |
| **Java 21 idiomático** | `sealed interface` + `record`s + injeção. | `sealed abstract class` + `final` template method + hooks. |
| **Princípio relevante** | Composição sobre herança. | Herança controlada para especialização de pontos de extensão. |

**Regra prática:**

- Precisa trocar o algoritmo **em tempo de execução** ou reutilizá-lo em contextos diferentes? → **Strategy**.
- A sequência é fixa e só alguns pontos variam por tipo? → **Template Method**.
- Não tem certeza? Comece por **Strategy**; é mais fácil de refatorar para herança depois (se realmente fizer sentido) do que o inverso.

---

## 7. Consequências positivas

### Strategy

- **Aberto/Fechado**: novas estratégias podem ser adicionadas sem modificar o contexto nem as estratégias existentes.
- **Flexibilidade em tempo de execução**: a estratégia pode ser escolhida com base em configuração, usuário, solicitação etc.
- **Reutilização**: a mesma estratégia pode ser compartilhada por vários contextos.
- **Testabilidade**: cada estratégia é uma classe pequena, isolada e fácil de testar unitariamente.
- **Elimina condicionais**: substitui `if/else` e `switch` grandes por polimorfismo.

### Template Method

- **Evita duplicação**: a estrutura do algoritmo está escrita uma única vez na superclasse.
- **Controle da sequência**: como o template method é `final`, subclasses não podem reordenar ou pular etapas — o algoritmo permanece consistente.
- **Pontos de extensão claros**: fica óbvio para quem estende a classe quais métodos são obrigatórios (abstratos) e quais são opcionais (ganchos).
- **Fácil adicionar variantes**: novas subclasses implementam apenas os métodos abstratos.

---

## 8. Consequências negativas

### Strategy

- **Mais classes e objetos**: cada variação vira uma classe, aumentando o número de tipos no sistema.
- **Indireção**: o contexto depende de uma abstração; quem ler o código precisa pular para a implementação para entender o comportamento.
- **Exposição de estado**: se a estratégia precisa de dados internos do contexto, você acaba expondo mais do que gostaria (quebra de encapsulamento).
- **Pode ser overkill**: para um algoritmo simples que nunca muda, criar uma interface e várias implementações é engenharia desnecessária.

### Template Method

- **Herança é rígida**: subclasses estão acopladas à superclasse; mudanças no template method afetam todas as subclasses.
- **Fragile base class**: alterar a superclasse pode quebrar subclasses de formas sutis.
- **Não permite troca em tempo de execução**: o algoritmo varia por tipo de classe, não por instância.
- **Herança única em Java**: se sua classe já estende outra, não pode usar um template de outra hierarquia.
- **Hierarquias profundas ficam difíceis de manter**: “explosão de subclasses” quando cada combinação de passos vira uma classe.

---

## 9. Quando NÃO usar cada um

### Não use Strategy quando…

- O algoritmo nunca muda ou muda raríssimo (YAGNI: você não vai precisar disso).
- A diferença entre as variações é mínima; um parâmetro ou método privado resolve.
- Não há quem escolha/injete a estratégia — e você acaba criando um `switch` gigante só para selecionar qual estratégia instanciar. Nesse caso, um factory simples pode ser suficiente sem o pattern completo.

### Não use Template Method quando…

- Subclasses precisam alterar a **ordem** dos passos ou pular etapas (herança não serve para isso; considere Strategy ou um pipeline de comandos).
- Só existe **uma** subclasse concreta (não há variação real).
- A variação é ortogonal e independente — prefira composição com Strategy.
- Você precisa herdar de mais de uma fonte de template (Java permite apenas uma superclasse).

---

## 10. Anti-padrões comuns

1. **Strategy com switch dentro do contexto.**  
   O contexto escolhe a estratégia com `if/else` ou `switch` baseado em tipo. Isso anula o padrão: a decisão de criação fica acoplada ao contexto. Use um factory ou injeção de dependência para resolver a estratégia.

2. **Estratégia que depende de estado interno exposto do contexto.**  
   Se a estratégia precisa de getters de tudo no `Pedido`, o encapsulamento foi jogado fora. Prefira passar apenas os dados necessários como parâmetro do método da estratégia.

3. **Template method não declarado `final`.**  
   Se uma subclass pode sobrescrever o método que orquestra a sequência, a estrutura do algoritmo deixa de ser garantida.

4. **Gancho que faz tudo e operação primitiva vazia.**  
   Confundir gancho (opcional, com padrão) com operação primitiva obrigatória (abstrata) gera subclasses que esquecem de implementar o essencial.

5. **Hierarquia de Template Method profunda (“explosão de subclasses”).**  
   Cada combinação de passos vira uma classe. Nesse ponto, o problema pede composição, não herança.

6. **Usar Template Method só porque “tudo aqui é herança”.  
   Herança por herança acopla desnecessariamente. Se a variação pode ser um objeto injetado, use Strategy.

---

## 11. Exemplo prático adicional: checkout com ambos os padrões

Para fechar, veja como os dois padrões podem colaborar no mesmo fluxo: o `Pedido` usa **Strategy** para o desconto (variável em tempo de execução) e o processamento usa **Template Method** para a sequência fixa de validação, salvamento e notificação.

**`br/livraria/checkout/ServicoCheckout.java`**

```java
package br.livraria.checkout;

import br.livraria.checkout.desconto.EstrategiaDesconto;
import br.livraria.checkout.processamento.ProcessadorPedido;
import br.livraria.checkout.processamento.ProcessadorPedidoFisico;
import java.math.BigDecimal;
import java.util.List;

/**
 * Serviço de checkout que combina Strategy (desconto) e
 * Template Method (processamento do pedido).
 */
public final class ServicoCheckout {

    public void finalizar(Pedido pedido,
                          EstrategiaDesconto estrategiaDesconto,
                          ProcessadorPedido processador) {
        // 1. Aplica a estratégia de desconto escolhida (composição)
        Pedido comDesconto = pedido.comEstrategiaDesconto(estrategiaDesconto);

        var resumo = """
                Pedido: %s
                Cliente: %s
                Valor total: R$ %s
                Desconto: R$ %s
                Valor final: R$ %s
                """.formatted(
                comDesconto.id(),
                comDesconto.cliente(),
                comDesconto.valorTotal(),
                comDesconto.valorDesconto(),
                comDesconto.valorFinal()
        );
        System.out.println(resumo);

        // 2. Processa com a sequência fixa (herança controlada)
        processador.processar(comDesconto);
    }
}
```

**Teste de integração**

```java
package br.livraria.checkout;

import br.livraria.checkout.desconto.DescontoPercentual;
import br.livraria.checkout.desconto.SemDesconto;
import br.livraria.checkout.processamento.ProcessadorPedido;
import br.livraria.checkout.processamento.ProcessadorPedidoDigital;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class ServicoCheckoutTest {

    @Test
    @DisplayName("checkout aplica desconto via Strategy e processa via Template Method")
    void checkoutCombinado() {
        Pedido pedido = new Pedido(
                "P-005",
                "Beatriz",
                List.of(new ItemPedido("LIV-004", "Refactoring",
                        new BigDecimal("120.00"), 1)),
                new SemDesconto()
        );

        ServicoCheckout servico = new ServicoCheckout();
        ProcessadorPedido processador = new ProcessadorPedidoDigital();

        // stdout não é assertado aqui; em produção usaria logger ou notificador injetado.
        assertDoesNotThrow(() -> servico.finalizar(
                pedido, new DescontoPercentual(new BigDecimal("10")), processador));

        // O pedido original permanece imutável (sem desconto aplicado nele)
        assertEquals(new BigDecimal("120.00"), pedido.valorFinal());
        // O processador executou a sequência do digital
        assertTrue(processador.eventos.contains("digital.notificado_por_email_com_link_download"));
    }
}
```

> ⚠️ `System.out.println` e text blocks (`"""`) aparecem acima apenas para didática. Em produção, substitua saída padrão por log estruturado e injete notificadores/repositórios em vez de imprimir no console.

---

## 12. Resumo rápido

- **Strategy**: família de algoritmos encapsulados em objetos intercambiáveis; o contexto **compoe** a estratégia e pode trocá-la em tempo de execução. Use `sealed interface` + `record`s em Java 21.
- **Template Method**: esqueleto de algoritmo fixo definido na superclasse; subclasses preenchem apenas pontos de extensão. O template method é `final`. Use `sealed abstract class` quando quiser restringir as variantes.
- **Escolha Strategy** quando precisa trocar o algoritmo em tempo de execução ou reutilizá-lo em vários contextos.
- **Escolha Template Method** quando a sequência é fixa e só alguns passos variam por tipo.
- **Trade-offs**: Strategy cria mais classes e indireção; Template Method acopla via herança e não permite troca em tempo de execução.
- **Java 21**: aproveite `var`, pattern matching for switch (exaustivo com `sealed`), text blocks e imutabilidade com `record`.
- Nunca use nenhum dos dois só porque “é pattern”. Aplique quando houver dor real: duplicação, rigidez ou condicionais que crescem sem parar.

---

## 13. Referências

- Gamma, E., Helm, R., Johnson, R., Vlissides, J. *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley, 1994. (Padrões Strategy e Template Method — definições originais.)
- Oracle. *Java Language Specification, Java 21 Edition*. (Sealed classes/interfaces, records, pattern matching for switch, text blocks.)
- JUnit 5 User Guide. https://junit.org/junit5/docs/current/user-guide/
- Bloch, J. *Effective Java*, 3ª ed. (Item: favoreça composição sobre herança.)
