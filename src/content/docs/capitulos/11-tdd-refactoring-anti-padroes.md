---
title: "Capítulo 11 — Qualidade e Processo: TDD, Refactoring e Anti-padrões"
description: "Padrões de projeto não são receitas de bolo para serem copiadas antes de escrever uma linha de código. Eles emergem de testes que falham, de código que dói e de refactori…"
sidebar:
  order: 11
---

> "Padrões de projeto não são receitas de bolo para serem copiadas antes de escrever uma linha de código. Eles emergem de testes que falham, de código que dói e de refactorings feitos com coragem — e com rede de segurança."  
> — *Design Patterns 2.0 — On Steroids*

---

## 2. Objetivo do capítulo

Este capítulo une três práticas que, juntas, tornam o uso de padrões de projeto seguro e sustentável:

1. **TDD (Test-Driven Development)** — escrever o teste antes do código, deixando o padrão emergir naturalmente da necessidade, em vez de impô-lo a partir de um diagrama.
2. **Refactoring para patterns** — transformar código existente e ruim em código que usa padrões, sem quebrar o comportamento, com testes de segurança verdes o tempo todo.
3. **Anti-padrões** — reconhecer os erros mais comuns (deste e dos capítulos anteriores) e saber como evitá-los.

Ao final deste capítulo você será capaz de:

- Aplicar um padrão com confiança, sabendo **quando** e **por que** fazê-lo.
- Refatorar com segurança usando JUnit 5 como rede de segurança.
- Identificar code smells e escolher o padrão candidato correto.
- Saber quando **não** aplicar refactoring para padrão.

> **Aviso honesto:** padrões são ferramentas, não fins. Usá-los onde não há problema real gera over-engineering, código mais complexo e manutenção mais cara. Este capítulo é tão sobre quando **não** usar quanto sobre quando usar.

---

## 3. TDD com patterns

### O ciclo Red-Green-Refactor

O TDD é um ciclo curto e repetitivo:

1. **Red** — escreva um teste que falhe (não compile ou não passe na execução).
2. **Green** — escreva o **mínimo** de código para o teste passar, sem se preocupar com padrões ainda.
3. **Refactor** — limpe o código, extraia abstrações e **aí** introduza o padrão, mantendo os testes verdes.

O ponto-chave deste capítulo: **não escreva o padrão antes do teste**. O teste define o comportamento desejado; o padrão é apenas um meio de organizar a implementação para atingir esse comportamento de forma coesa.

### Escreva o teste antes do pattern

Suponha que precisamos calcular descontos por tipo de cliente. A postura errada é começar criando uma interface `EstrategiaDesconto` e várias implementações "por via das dúvidas". A postura TDD é começar pelo teste:

```java
package br.livro.capitulo11.tdd;

import java.math.BigDecimal;
import static org.junit.jupiter.api.Assertions.assertEquals;
import org.junit.jupiter.api.Test;

class TesteCalculadoraDesconto {

    @Test
    void deveAplicarSemDescontoParaClienteComum() {
        var calculadora = new CalculadoraDesconto();
        var desconto = calculadora.calcular(new Cliente("comum"), new BigDecimal("100.00"));
        assertEquals(new BigDecimal("0.00"), desconto);
    }

    @Test
    void deveAplicarDezPorcentoParaClientePremium() {
        var calculadora = new CalculadoraDesconto();
        var desconto = calculadora.calcular(new Cliente("premium"), new BigDecimal("100.00"));
        assertEquals(new BigDecimal("10.00"), desconto);
    }
}
```

O teste ainda **não sabe** que existe Strategy. Ele apenas especifica comportamento: dado um cliente e um valor, qual desconto esperar.

Depois de verde, no passo **Refactor**, extraímos a interface `EstrategiaDesconto` e as implementações `DescontoPadrao`, `DescontoPremium`, etc. O padrão **emerge** da necessidade de variar o desconto, não de um desejo antecipado de "usar Strategy".

### Como o pattern emerge naturalmente

O padrão não é imposto; ele aparece quando a duplicação ou a condicional cresce demais. No exemplo acima, ao adicionar o terceiro tipo de cliente (`vip`), o `if/else` dentro de `CalculadoraDesconto` começa a doer. É **neste momento** que introduzimos o Strategy — nunca antes.

**Regra de ouro:** se você não tem pelo menos dois testes que forçam a variação de comportamento, provavelmente não precisa ainda do padrão.

---

## 4. Refactoring para patterns

A seguir, um catálogo de refactorings comuns com exemplos "antes" e "depois" em Java 21. Todos os exemplos incluem testes JUnit 5 antes e depois, para que a rede de segurança esteja sempre presente.

> **Princípio do refactoring seguro:** nunca refatore sem um teste que falhe se você quebrar algo. Se não existe teste, escreva o teste primeiro, depois refatore.

### 3.1 Extract Class → Strategy

**Problema:** uma única classe mistura cálculo de frete e aplicação de desconto, usando `switch` por tipo de cliente e região.

#### Antes

```java
package br.livro.capitulo11.refatoracao.antes;

import java.math.BigDecimal;

/**
 * Classe que faz tudo: calcula frete por região e desconto por tipo de cliente.
 * Difícil de testar isoladamente e de estender com novos tipos.
 */
public class CalculadoraFreteDesconto {

    public BigDecimal calcular(BigDecimal valor, String tipoCliente, String regiao) {
        BigDecimal frete = switch (regiao) {
            case "SUDESTE" -> new BigDecimal("15.00");
            case "SUL"     -> new BigDecimal("20.00");
            default        -> new BigDecimal("30.00");
        };

        BigDecimal desconto = switch (tipoCliente) {
            case "PREMIUM" -> valor.multiply(new BigDecimal("0.10"));
            case "VIP"     -> valor.multiply(new BigDecimal("0.20"));
            default        -> BigDecimal.ZERO;
        };

        return valor.add(frete).subtract(desconto);
    }
}
```

#### Teste de segurança (antes de refatorar)

```java
package br.livro.capitulo11.refatoracao.antes;

import java.math.BigDecimal;
import static org.junit.jupiter.api.Assertions.assertEquals;
import org.junit.jupiter.api.Test;

class TesteCalculadoraFreteDesconto {

    @Test
    void clienteComumRegiaoSudeste() {
        var c = new CalculadoraFreteDesconto();
        var total = c.calcular(new BigDecimal("100.00"), "COMUM", "SUDESTE");
        assertEquals(new BigDecimal("115.00"), total);
    }

    @Test
    void clientePremiumRegiaoSul() {
        var c = new CalculadoraFreteDesconto();
        var total = c.calcular(new BigDecimal("100.00"), "PREMIUM", "SUL");
        assertEquals(new BigDecimal("110.00"), total);
    }

    @Test
    void clienteVipRegiaoOutra() {
        var c = new CalculadoraFreteDesconto();
        var total = c.calcular(new BigDecimal("100.00"), "VIP", "NORTE");
        assertEquals(new BigDecimal("110.00"), total);
    }
}
```

#### Depois (Strategy)

Extraímos duas responsabilidades em interfaces próprias. O comportamento varia por composição, não por condicional.

```java
package br.livro.capitulo11.refatoracao.depois;

import java.math.BigDecimal;

/**
 * Pedido é um record imutável que carrega os dados de entrada.
 */
public record Pedido(BigDecimal valor, String tipoCliente, String regiao) {}

/**
 * Estratégia para cálculo de frete. Cada região ou regra de frete
 * pode ter sua própria implementação sem mexer nas outras.
 */
public interface EstrategiaFrete {
    BigDecimal calcular(String regiao);
}

public record FreteRegional() implements EstrategiaFrete {
    @Override
    public BigDecimal calcular(String regiao) {
        return switch (regiao) {
            case "SUDESTE" -> new BigDecimal("15.00");
            case "SUL"     -> new BigDecimal("20.00");
            default        -> new BigDecimal("30.00");
        };
    }
}

/**
 * Estratégia para cálculo de desconto. Cada tipo de cliente
 * pode ter sua própria regra de desconto.
 */
public interface EstrategiaDesconto {
    BigDecimal calcular(BigDecimal valor, String tipoCliente);
}

public record DescontoPorTipoCliente() implements EstrategiaDesconto {
    @Override
    public BigDecimal calcular(BigDecimal valor, String tipoCliente) {
        return switch (tipoCliente) {
            case "PREMIUM" -> valor.multiply(new BigDecimal("0.10"));
            case "VIP"     -> valor.multiply(new BigDecimal("0.20"));
            default        -> BigDecimal.ZERO;
        };
    }
}

/**
 * Calculadora composta por estratégias. Não conhece as regras
 * concretas; apenas delega.
 */
public record Calculadora(Pedido pedido, EstrategiaFrete frete, EstrategiaDesconto desconto) {

    public BigDecimal total() {
        return pedido.valor()
                .add(frete.calcular(pedido.regiao()))
                .subtract(desconto.calcular(pedido.valor(), pedido.tipoCliente()));
    }
}
```

#### Testes depois do refactoring

```java
package br.livro.capitulo11.refatoracao.depois;

import java.math.BigDecimal;
import static org.junit.jupiter.api.Assertions.assertEquals;
import org.junit.jupiter.api.Test;

class TesteCalculadora {

    @Test
    void clienteComumRegiaoSudeste() {
        var pedido = new Pedido(new BigDecimal("100.00"), "COMUM", "SUDESTE");
        var calc = new Calculadora(pedido, new FreteRegional(), new DescontoPorTipoCliente());
        assertEquals(new BigDecimal("115.00"), calc.total());
    }

    @Test
    void clientePremiumRegiaoSul() {
        var pedido = new Pedido(new BigDecimal("100.00"), "PREMIUM", "SUL");
        var calc = new Calculadora(pedido, new FreteRegional(), new DescontoPorTipoCliente());
        assertEquals(new BigDecimal("110.00"), calc.total());
    }

    @Test
    void clienteVipRegiaoOutra() {
        var pedido = new Pedido(new BigDecimal("100.00"), "VIP", "NORTE");
        var calc = new Calculadora(pedido, new FreteRegional(), new DescontoPorTipoCliente());
        assertEquals(new BigDecimal("110.00"), calc.total());
    }
}
```

**Trade-off:** o Strategy adiciona mais classes e indireção. Vale a pena apenas quando a regra de frete ou desconto varia e precisa ser estendida sem modificar a classe principal. Para um único caso fixo, o `switch` simples era suficiente.

---

### 3.2 Replace Conditional with Polymorphism → State

**Problema:** `Pedido` armazena o status como `String` e espalha `if/else` por todo o código para decidir o que é permitido em cada estado.

#### Antes

```java
package br.livro.capitulo11.refatoracao.antes;

import java.math.BigDecimal;

/**
 * Pedido com status modelado como String. As regras de transição
 * e permissões estão espalhadas em condicionais frágeis.
 */
public class Pedido {

    private final String codigo;
    private final BigDecimal valor;
    private String status; // PENDENTE, PAGO, ENVIADO, CANCELADO

    public Pedido(String codigo, BigDecimal valor, String status) {
        this.codigo = codigo;
        this.valor = valor;
        this.status = status;
    }

    public void avancar() {
        if ("PENDENTE".equals(status)) {
            this.status = "PAGO";
        } else if ("PAGO".equals(status)) {
            this.status = "ENVIADO";
        }
        // ENVIADO e CANCELADO não avançam
    }

    public boolean podeEnviar() {
        return "PAGO".equals(status);
    }

    public boolean podeCancelar() {
        return !"CANCELADO".equals(status) && !"ENVIADO".equals(status);
    }

    public String status() { return status; }
    public BigDecimal valor() { return valor; }
    public String codigo() { return codigo; }
}
```

#### Depois (State com sealed classes + pattern matching for switch)

Usamos uma interface `sealed` para fechar a hierarquia de estados e `pattern matching for switch` para tratar cada estado de forma explícita e segura em tempo de compilação.

```java
package br.livro.capitulo11.refatoracao.depois;

import java.math.BigDecimal;

/**
 * Estado do pedido. É sealed: apenas os estados listados podem implementá-la,
 * o que impede estados inválidos e torna o switch exaustivo.
 */
public sealed interface StatusPedido
        permits Pendente, Pago, Enviado, Cancelado {

    StatusPedido avancar();

    default boolean podeEnviar() {
        return false;
    }

    default boolean podeCancelar() {
        return true;
    }
}

public record Pendente() implements StatusPedido {
    @Override
    public StatusPedido avancar() {
        return new Pago();
    }
}

public record Pago() implements StatusPedido {
    @Override
    public StatusPedido avancar() {
        return new Enviado();
    }

    @Override
    public boolean podeEnviar() {
        return true;
    }
}

public record Enviado() implements StatusPedido {
    @Override
    public StatusPedido avancar() {
        return this;
    }

    @Override
    public boolean podeCancelar() {
        return false;
    }
}

public record Cancelado() implements StatusPedido {
    @Override
    public StatusPedido avancar() {
        return this;
    }

    @Override
    public boolean podeCancelar() {
        return false;
    }
}

/**
 * Pedido imutável. Cada avanço devolve um novo Pedido com o próximo estado.
 */
public record Pedido(String codigo, BigDecimal valor, StatusPedido status) {

    public Pedido avancar() {
        return new Pedido(codigo, valor, status.avancar());
    }

    public boolean podeEnviar() {
        return switch (status) {
            case Pago p -> true;
            default     -> false;
        };
    }

    public boolean podeCancelar() {
        return switch (status) {
            case Enviado e, Cancelado c -> false;
            default                     -> true;
        };
    }
}
```

#### Testes depois do refactoring

```java
package br.livro.capitulo11.refatoracao.depois;

import java.math.BigDecimal;
import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;

class TestePedido {

    @Test
    void pendenteAvancaParaPago() {
        var pedido = new Pedido("1", new BigDecimal("100"), new Pendente());
        var proximo = pedido.avancar();
        assertTrue(proximo.status() instanceof Pago);
    }

    @Test
    void pagoPodeEnviar() {
        var pedido = new Pedido("1", new BigDecimal("100"), new Pago());
        assertTrue(pedido.podeEnviar());
    }

    @Test
    void enviadoNaoPodeCancelar() {
        var pedido = new Pedido("1", new BigDecimal("100"), new Enviado());
        assertFalse(pedido.podeCancelar());
    }

    @Test
    void canceladoNaoAvança() {
        var pedido = new Pedido("1", new BigDecimal("100"), new Cancelado());
        assertSame(pedido.status(), pedido.avancar().status());
    }
}
```

**Trade-off:** a solução com `sealed` + `record` é mais verbosa que uma `String`, mas elimina estados inválidos, torna as transições explícitas e move erros de tempo de execução para tempo de compilação.

#### Diagramas Mermaid: antes e depois

**Antes — modelo anêmico com status como String:**

```mermaid
classDiagram
    class Pedido {
        +String codigo
        +BigDecimal valor
        +String status
        +avancar()
        +podeEnviar() boolean
        +podeCancelar() boolean
    }
```

**Depois — State com sealed classes:**

```mermaid
classDiagram
    class Pedido {
        +String codigo
        +BigDecimal valor
        +StatusPedido status
        +avancar() Pedido
        +podeEnviar() boolean
        +podeCancelar() boolean
    }
    class StatusPedido {
        <<interface>>
    }
    StatusPedido <|.. Pendente
    StatusPedido <|.. Pago
    StatusPedido <|.. Enviado
    StatusPedido <|.. Cancelado
    Pedido --> StatusPedido
```

---

### 3.3 Fluxo do ciclo TDD (Mermaid)

```mermaid
flowchart TD
    A[Escrever teste — Red] -->|falha| B[Escrever código mínimo — Green]
    B -->|teste passa| C[Refatorar e introduzir padrão]
    C -->|todos os testes verdes?| D{Verde?}
    D -->|Não| C
    D -->|Sim| E[Novo comportamento necessário?]
    E -->|Sim| A
    E -->|Não| F[Concluir]
```

---

## 5. Anti-padrões consolidados (capítulos 2–10)

A tabela abaixo compila os anti-padrões mais recorrentes encontrados nos capítulos anteriores deste livro (apresentados de forma ilustrativa; adapte os números de capítulo à sua edição).

| Anti-padrão | Cap. | Descrição | Como evitar |
|---|---:|---|---|
| **Singleton abusivo** (estado global oculto) | 2 | Única instância compartilhada em toda a aplicação, dificultando testes e acoplando tudo. | Preferir injeção de dependência; limitar escopo do Singleton ao estritamente necessário. |
| **Factory com switch gigante** | 3 | `FactoryMethod` que decide a criação por uma longa cadeia de `if/else` ou `switch`. | Substituir por polimorfismo, `Map` de construtores ou registro de tipos. |
| **Abstract Factory para famílias que não existem** | 4 | Criar famílias de produtos quando só há uma variante na prática. | Começar simples; adicionar família apenas quando houver duas ou mais variantes reais. |
| **Builder telescópico** (20+ parâmetros opcionais) | 5 | Builder que expõe todos os campos como métodos separados, virando bagunça. | Validar cedo; agrupar parâmetros relacionados em `record`s de configuração. |
| **Clone raso que quebra encapsulamento** | 6 | `Prototype` que copia referências em vez de objetos, afetando o original. | Usar `record`s imutáveis ou implementar clone profundo explícito. |
| **Adapter que vaza a implementação concreta** | 7 | O adaptador expõe classes concretas do adaptado, acoplando o cliente. | O Adapter deve expor apenas a interface alvo; esconder o adaptado por completo. |
| **Bridge que acopla abstração e implementação** | 8 | A abstração conhece detalhes da implementação, anulando a separação. | Abstração não deve importar ou instanciar implementações concretas. |
| **Composite sem tipo seguro entre folha e nó** | 9 | Tratar folhas e nós da mesma forma sem distinguir operações válidas a cada um. | Usar `sealed classes` ou Visitor para diferenciar folha e nó em tempo de compilação. |
| **Decorator em cadeia infinita / Facade "deus"** | 10 | Camadas de Decorator sem fim, ou Facade que sabe e faz de tudo. | Limitar a profundidade da cadeia; Facade deve orquestrar, não implementar regras de negócio. |

**Como usar esta tabela:** quando sentir dor no código, procure o sintoma nesta tabela e aplique a ação de prevenção correspondente antes de introduzir qualquer padrão novo.

---

## 6. Code smells e qual pattern pode ajudar

A tabela mapeia cheiros de código comuns ao padrão candidato que costuma ajudar. Não é uma regra absoluta; é um ponto de partida para investigar.

| Code smell | Padrão candidato | Por que ajuda |
|---|---|---|
| Long Method + `switch` por tipo de objeto | **Strategy** | Encapsula cada variação em uma classe própria. |
| Condicional complexo que depende do estado do objeto | **State** | Move o comportamento para o estado atual. |
| Duplicação de lógica de criação de objetos | **Factory Method** / **Builder** | Centraliza a criação em um único ponto. |
| Classe depende de classes concretas de outra camada | **Adapter** / **Bridge** | Isola a camada da implementação concreta. |
| Muitos `if/else` para montar objetos semelhantes | **Builder** | Constrói o objeto passo a passo, com validação no final. |
| Objeto anêmico (getters/setters) com lógica espalhada em serviços | **Domain Model** / **Strategy** | Move a lógica de volta para o objeto de domínio. |
| Classe que faz de tudo (God Class) | **Facade** + **Extract Class** | Divide responsabilidades e expõe uma interface simples. |
| Muitos decorators encadeados, difíceis de rastrear | **Decorator** (com cuidado) / **Facade** | Facade simplifica o uso; Decorator só onde a adição de responsabilidade é genuína. |
| `null` retornado em vez de objeto vazio | **Null Object** | Elimina verificações de `null` espalhadas. |

**Dica:** um code smell não é um erro garantido, nem um padrão é a cura obrigatória. Avalie o custo da introdução do padrão contra o benefício real no seu contexto.

---

## 7. Exemplo prático de refactoring

Agora um exemplo completo, do código ruim ao código limpo, aplicando TDD e introduzindo padrões.

### Cenário

Um `ServicoFrete` calcula o valor do frete com base em região e tipo de entrega. Começa com condicionais misturados, sem testes, e difícil de estender.

### Passo 1 — Escrever o teste primeiro (Red)

```java
package br.livro.capitulo11.pratico;

import java.math.BigDecimal;
import static org.junit.jupiter.api.Assertions.assertEquals;
import org.junit.jupiter.api.Test;

class TesteServicoFrete {

    @Test
    void entregaPadraoSudesteCustaQuinzeReais() {
        var servico = new ServicoFrete();
        var frete = servico.calcular("SUDESTE", "PADRAO");
        assertEquals(new BigDecimal("15.00"), frete);
    }

    @Test
    void entregaExpressaCustaCinquentaPorcentoAMais() {
        var servico = new ServicoFrete();
        var frete = servico.calcular("SUDESTE", "EXPRESSA");
        assertEquals(new BigDecimal("22.50"), frete);
    }
}
```

O teste não compila ainda (`ServicoFrete` não existe). **Red confirmado.**

### Passo 2 — Código mínimo para passar (Green)

```java
package br.livro.capitulo11.pratico;

import java.math.BigDecimal;

public class ServicoFrete {

    public BigDecimal calcular(String regiao, String tipoEntrega) {
        BigDecimal base = switch (regiao) {
            case "SUDESTE" -> new BigDecimal("15.00");
            case "SUL"     -> new BigDecimal("20.00");
            default        -> new BigDecimal("30.00");
        };

        if ("EXPRESSA".equalsIgnoreCase(tipoEntrega)) {
            base = base.multiply(new BigDecimal("1.5"));
        }
        return base;
    }
}
```

Testes verdes. **Green confirmado.** Ainda sem padrão: apenas o suficiente para o comportamento especificado.

### Passo 3 — Refatorar e introduzir Strategy (Refactor)

A regra de frete varia por região; o multiplicador de entrega expressa é uma política separada. Introduzemos Strategy para ambas.

```java
package br.livro.capitulo11.pratico;

import java.math.BigDecimal;

/**
 * Tipo de entrega. Usamos enum para fechar o domínio.
 */
public enum TipoEntrega { PADRAO, EXPRESSA }

/**
 * Região. Usamos enum para evitar strings mágicas.
 */
public enum Regiao { SUDESTE, SUL, NORTE, NORDESTE, CENTRO_OESTE }

/**
 * Estratégia de cálculo de frete base por região.
 */
public interface EstrategioFreteBase {
    BigDecimal calcular(Regiao regiao);
}

public record FreteBaseRegional() implements EstrategioFreteBase {

    private static final java.math.BigDecimal[] TABELA = {
            new java.math.BigDecimal("15.00"), // SUDESTE
            new java.math.BigDecimal("20.00"), // SUL
            new java.math.BigDecimal("30.00"), // NORTE
            new java.math.BigDecimal("30.00"), // NORDESTE
            new java.math.BigDecimal("30.00")  // CENTRO_OESTE
    };

    @Override
    public BigDecimal calcular(Regiao regiao) {
        return TABELA[regiao.ordinal()];
    }
}

/**
 * Política de multiplicador por tipo de entrega.
 */
public interface MultiplicadorEntrega {
    BigDecimal aplicar(TipoEntrega tipo);
}

public record MultiplicadorPadrao() implements MultiplicadorEntrega {

    @Override
    public BigDecimal aplicar(TipoEntrega tipo) {
        return switch (tipo) {
            case EXPRESSA -> new BigDecimal("1.5");
            case PADRAO   -> BigDecimal.ONE;
        };
    }
}

/**
 * Serviço composto por estratégias. Não conhece as regras concretas.
 */
public record ServicoFrete(EstrategioFreteBase freteBase,
                           MultiplicadorEntrega multiplicador) {

    public BigDecimal calcular(Regiao regiao, TipoEntrega tipo) {
        return freteBase.calcular(regiao)
                .multiply(multiplicador.aplicar(tipo));
    }
}
```

Testes atualizados (ainda verdes):

```java
package br.livro.capitulo11.pratico;

import java.math.BigDecimal;
import static org.junit.jupiter.api.Assertions.assertEquals;
import org.junit.jupiter.api.Test;

class TesteServicoFrete {

    @Test
    void entregaPadraoSudesteCustaQuinzeReais() {
        var servico = new ServicoFrete(new FreteBaseRegional(), new MultiplicadorPadrao());
        assertEquals(new BigDecimal("15.00"), servico.calcular(Regiao.SUDESTE, TipoEntrega.PADRAO));
    }

    @Test
    void entregaExpressaCustaCinquentaPorcentoAMais() {
        var servico = new ServicoFrete(new FreteBaseRegional(), new MultiplicadorPadrao());
        assertEquals(new BigDecimal("22.50"), servico.calcular(Regiao.SUDESTE, TipoEntrega.EXPRESSA));
    }
}
```

### Passo 4 — Código limpo final

O serviço final está coeso, imutável e fácil de estender:

- Quer adicionar uma nova região? Crie uma nova implementação de `EstrategioFreteBase` ou atualize a tabela; não toque em `ServicoFrete`.
- Quer adicionar um novo tipo de entrega? Crie uma nova implementação de `MultiplicadorEntrega`.
- Os testes continuam validando o comportamento, servindo de rede de segurança para qualquer mudança futura.

> Nota: usei `text block` aqui apenas como ilustração de recurso Java 21; neste exemplo específico não houve ganho de legibilidade com blocos de texto. Use `text blocks` quando o valor agregar, como em consultas SQL ou mensagens longas, não por obrigação.

---

## 8. Consequências positivas

- **Rede de segurança:** testes JUnit 5 permitem refatorar com confiança; se algo quebrar, um teste falha imediatamente.
- **Código coeso e de baixo acoplamento:** cada padrão isola uma responsabilidade; classes ficam menores e mais fáceis de entender.
- **Padrões emergem por necessidade:** não há design upfront excessivo; o padrão aparece quando a dor justifica.
- **Manutenção mais barata:** comportamento varia por composição, não por edição de condicionais gigantes.
- **Documentação viva:** os testes servem de especificação executável do que o código faz.

---

## 9. Consequências negativas (trade-offs honestos)

- **Velocidade inicial mais lenta:** escrever testes antes do código parece devagar no começo; compensa a médio e longo prazo.
- **Risco de over-engineering:** aplicar um padrão "porque é um padrão" cria camadas desnecessárias e indireção sem benefício.
- **Curva de aprendizado:** sealed classes, pattern matching e Strategy exigem que a equipe conheça os recursos.
- **Refactoring pode quebrar APIs públicas:** mudar assinaturas exige atualizar chamadores; avalie o impacto antes de refatorar bibliotecas públicas.

---

## 10. Quando NÃO aplicar refactoring para pattern

Não refatore para padrão em todos os casos. Evite quando:

1. **Não há teste e não vale a pena criar:** se o código é descartável ou de uso único, o custo dos testes não se justifica.
2. **A mudança é cosmética:** renomear um método não precisa de padrão.
3. **Prazo crítico sem cobertura:** refatorar sob pressão e sem testes é arriscado; escreva testes primeiro ou adie.
4. **YAGNI:** você não precisa da variabilidade agora; o padrão adiciona complexidade para um "talvez" futuro.
5. **O padrão não resolve o problema real:** se a dor é de desempenho, não de organização, um padrão de projeto não é a solução.

---

## 11. Anti-padrões comuns neste capítulo

Mesmo boas práticas podem ser aplicadas de forma errada. Cuidado com:

| Anti-padrão | Descrição | Como evitar |
|---|---|---|
| **TDD que vira teste de implementação** | O teste acopla-se a campos privados, métodos internos ou ordem de chamadas, em vez de comportamento público. | Teste a API pública e o resultado esperado; evite espionar internos. |
| **Refactoring sem teste de segurança** | Alterar código sem um teste que falhe se algo quebrar. | Escreva o teste de caracterização antes de refatorar código legado. |
| **Introduzir o pattern antes do teste** | Criar a hierarquia de classes primeiro e só depois escrever testes. | Inversão da ordem do TDD; o pattern vira objetivo, não meio. |
| **One big refactoring** | Refatorar todo o sistema de uma vez em um único commit grande. | Refatore em pequenos passos, com commits frequentes e testes verdes a cada passo. |
| **Pattern por vaidade** | Usar Strategy, State, Visitor etc. para mostrar que conhece o padrão, não porque o problema exige. | Pergunte: "sem este padrão, o código fica difícil de manter?" Se não, não use. |

---

## 12. Resumo rápido

- TDD segue o ciclo **Red → Green → Refactor**; o padrão entra apenas no passo Refactor.
- Escreva o teste **antes** do padrão; o teste especifica o comportamento.
- Refactorings comuns: **Extract Class → Strategy**, **Replace Conditional with Polymorphism → State**.
- Use `record`s imutáveis, `sealed classes` e **pattern matching for switch** do Java 21 para modelar estados e variações com segurança.
- Mantenha sempre testes JUnit 5 verdes como rede de segurança durante o refactoring.
- Consulte a tabela de anti-padrões consolidados e a tabela de code smells antes de decidir aplicar um padrão.
- Não aplique refactoring para padrão sem necessidade real; evite over-engineering.
- Nunca refatore código legado sem um teste de segurança.

---

## 13. Referências

- Beck, Kent. *Test Driven Development: By Example*. Addison-Wesley.
- Fowler, Martin. *Refactoring: Improving the Design of Existing Code*. Addison-Wesley.
- Gamma, E.; Helm, R.; Johnson, R.; Vlissides, J. *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley.
- Oracle. *Java Language Specification — Java 21*. Seções sobre records, sealed classes e pattern matching.
- JUnit 5 User Guide. https://junit.org/junit5/docs/current/user-guide/
