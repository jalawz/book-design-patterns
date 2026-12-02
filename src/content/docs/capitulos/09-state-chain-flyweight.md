---
title: "Capítulo 9 — Comportamentais III: State, Chain of Responsibility e Flyweight"
description: "Um objeto não deve ser um emaranhado de ifs. Quando o comportamento depende do estado, deixe o próprio estado decidir."
sidebar:
  order: 9
---

> "Um objeto não deve ser um emaranhado de `if`s. Quando o comportamento depende do estado, deixe o próprio estado decidir."
> — Epígrafe deste capítulo

## 2. Objetivo do capítulo

Neste capítulo você vai aprender três padrões que resolvem problemas bem diferentes, mas que compartilham uma ideia central: **desacoplar o "o quê" do "como/quando"**.

- **State**: permite que um objeto mude seu comportamento quando seu estado interno muda, sem espalhar condicionais gigantes pelo código.
- **Chain of Responsibility**: monta um pipeline de manipuladores desacoplados, onde cada um decide se trata a solicitação ou a encaminha adiante.
- **Flyweight**: economiza memória compartilhando objetos imutáveis (estado intrínseco) e separando o estado extrínseco que varia de uso para uso.

Ao final, você saberá quando aplicar cada um, quais são os custos e trade-offs, e quais armadilhas evitar.

Todos os exemplos estão em **Java 21 LTS**, usando `record`, `sealed interface`/`permits`, *pattern matching for switch*, `var` e *text blocks* onde fizer sentido, com testes em **JUnit 5**.

## 3. Contexto e problema

Três problemas motivam este capítulo:

1. **Máquina de estados com condicionais gigantes.** Imagine um `Pedido` que pode estar `EmAberto`, `Pago`, `Enviado`, `Cancelado` ou `Entregue`. Sem um padrão, o código fica cheio de `if (estado == PAGO)` espalhados por todos os métodos, difíceis de manter e propensos a esquecer uma transição.

2. **Processamento em pipeline com remetente e receptor desacoplados.** Um pedido de orçamento pode precisar de aprovação do gerente, do diretor ou do presidente, dependendo do valor. Quem dispara não deve saber quem vai aprovar nem quantos níveis existem.

3. **Economia de memória com objetos compartilhados.** Um editor de texto pode ter milhões de caracteres. Criar um objeto por caractere com fonte, tamanho e símbolo esgota a memória. A solução é compartilhar o que é igual (estado intrínseco) e guardar apenas o que varia por posição (estado extrínseco).

Os três padrões atacam esses problemas com a mesma filosofia: **composição em vez de condicionais** e **compartilhamento em vez de duplicação**.

---

## 4. State

### Definição

O padrão **State** permite que um objeto altere seu comportamento quando seu estado interno muda. Para o cliente, parece que o objeto mudou de classe.

Em vez de guardar um `enum` ou `String` de estado e decidir o que fazer com `if`/`switch` em cada método, o contexto delega a execução para um objeto de estado. Cada estado é uma classe própria que sabe quais operações são válidas e como fazer a transição para outro estado.

### Máquina de estados sem condicionais gigantes

Vamos modelar um `Pedido` com os estados:

- `EmAberto` — pode ser pago ou cancelado.
- `Pago` — pode ser enviado ou cancelado.
- `Enviado` — pode ser entregue.
- `Entregue` — estado final, nada mais ocorre.
- `Cancelado` — estado final.

Usamos uma **`sealed interface`** com `permits` para restringir quais estados existem, e **`record`** para cada estado, já que eles são imutáveis e (neste exemplo) sem dados próprios.

### classDiagram (State)

```mermaid
classDiagram
    class Pedido {
        - int id
        - String cliente
        - EstadoPedido estado
        + Pedido(int, String)
        + pagar()
        + enviar()
        + cancelar()
        + entregar()
        + EstadoPedido estado()
        + String toString()
    }
    class EstadoPedido {
        <<sealed interface>>
        + pagar(Pedido)
        + enviar(Pedido)
        + cancelar(Pedido)
        + entregar(Pedido)
    }
    EstadoPedido <|.. EmAberto
    EstadoPedido <|.. Pago
    EstadoPedido <|.. Enviado
    EstadoPedido <|.. Cancelado
    EstadoPedido <|.. Entregue
    Pedido "1" *-- "1" EstadoPedido : delega para
```

### stateDiagram (State)

```mermaid
stateDiagram-v2
    [*] --> EmAberto
    EmAberto --> Pago : pagar()
    EmAberto --> Cancelado : cancelar()
    Pago --> Enviado : enviar()
    Pago --> Cancelado : cancelar()
    Enviado --> Entregue : entregar()
    Enviado --> Cancelado : cancelar()
    Cancelado --> [*]
    Entregue --> [*]
```

### Implementação em Java 21 (State)

```java
package br.exemplo.cap09.state;

/**
 * Estado do pedido. É uma sealed interface para que o compilador restrinja
 * exatamente quais estados existem: EmAberto, Pago, Enviado, Cancelado, Entregue.
 */
public sealed interface EstadoPedido
        permits EmAberto, Pago, Enviado, Cancelado, Entregue {

    default void pagar(Pedido pedido) {
        throw new IllegalStateException(
                "Não é possível pagar um pedido em %s."
                        .formatted(pedido.estado().getClass().getSimpleName()));
    }

    default void enviar(Pedido pedido) {
        throw new IllegalStateException(
                "Não é possível enviar um pedido em %s."
                        .formatted(pedido.estado().getClass().getSimpleName()));
    }

    default void cancelar(Pedido pedido) {
        throw new IllegalStateException(
                "Não é possível cancelar um pedido em %s."
                        .formatted(pedido.estado().getClass().getSimpleName()));
    }

    default void entregar(Pedido pedido) {
        throw new IllegalStateException(
                "Não é possível entregar um pedido em %s."
                        .formatted(pedido.estado().getClass().getSimpleName()));
    }
}
```

```java
package br.exemplo.cap09.state;

public record EmAberto() implements EstadoPedido {

    @Override
    public void pagar(Pedido pedido) {
        pedido.transicionarPara(new Pago());
    }

    @Override
    public void cancelar(Pedido pedido) {
        pedido.transicionarPara(new Cancelado());
    }
}
```

```java
package br.exemplo.cap09.state;

public record Pago() implements EstadoPedido {

    @Override
    public void enviar(Pedido pedido) {
        pedido.transicionarPara(new Enviado());
    }

    @Override
    public void cancelar(Pedido pedido) {
        pedido.transicionarPara(new Cancelado());
    }
}
```

```java
package br.exemplo.cap09.state;

public record Enviado() implements EstadoPedido {

    @Override
    public void entregar(Pedido pedido) {
        pedido.transicionarPara(new Entregue());
    }

    @Override
    public void cancelar(Pedido pedido) {
        pedido.transicionarPara(new Cancelado());
    }
}
```

```java
package br.exemplo.cap09.state;

public record Cancelado() implements EstadoPedido {}
```

```java
package br.exemplo.cap09.state;

public record Entregue() implements EstadoPedido {}
```

```java
package br.exemplo.cap09.state;

/**
 * Contexto: mantém o estado atual e delega as operações para ele.
 */
public class Pedido {

    private final int id;
    private final String cliente;
    private EstadoPedido estado;

    public Pedido(int id, String cliente) {
        this.id = id;
        this.cliente = cliente;
        this.estado = new EmAberto();
    }

    public int id() {
        return id;
    }

    public String cliente() {
        return cliente;
    }

    public EstadoPedido estado() {
        return estado;
    }

    protected void transicionarPara(EstadoPedido novoEstado) {
        var anterior = this.estado;
        this.estado = novoEstado;
        System.out.printf(
                "Pedido %d (%s): %s → %s%n",
                id, cliente, anterior.getClass().getSimpleName(),
                novoEstado.getClass().getSimpleName());
    }

    public void pagar() {
        estado.pagar(this);
    }

    public void enviar() {
        estado.enviar(this);
    }

    public void cancelar() {
        estado.cancelar(this);
    }

    public void entregar() {
        estado.entregar(this);
    }

    @Override
    public String toString() {
        return "Pedido{id=%d, cliente='%s', estado=%s}".formatted(id, cliente, estado);
    }
}
```

### Testes JUnit 5 (State)

```java
package br.exemplo.cap09.state;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PedidoTest {

    @Test
    @DisplayName("Pedido começa em EmAberto")
    void comecaEmAberto() {
        var pedido = new Pedido(1, "Ana");
        assertThat(pedido.estado()).isInstanceOf(EmAberto.class);
    }

    @Test
    @DisplayName("Fluxo feliz: EmAberto → Pago → Enviado → Entregue")
    void fluxoFeliz() {
        var pedido = new Pedido(2, "Bruno");

        pedido.pagar();
        assertThat(pedido.estado()).isInstanceOf(Pago.class);

        pedido.enviar();
        assertThat(pedido.estado()).isInstanceOf(Enviado.class);

        pedido.entregar();
        assertThat(pedido.estado()).isInstanceOf(Entregue.class);
    }

    @Test
    @DisplayName("Cancelar do estado EmAberto vai para Cancelado")
    void cancelarDoAberto() {
        var pedido = new Pedido(3, "Carla");
        pedido.cancelar();
        assertThat(pedido.estado()).isInstanceOf(Cancelado.class);
    }

    @Test
    @DisplayName("Não é possível pagar um pedido já pago")
    void naoPagaPago() {
        var pedido = new Pedido(4, "Diana");
        pedido.pagar();
        assertThatThrownBy(pedido::pagar)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Pago");
    }

    @Test
    @DisplayName("Não é possível entregar um pedido em aberto")
    void naoEntregaAberto() {
        var pedido = new Pedido(5, "Eduardo");
        assertThatThrownBy(pedido::entregar)
                .isInstanceOf(IllegalStateException.class);
    }
}
```

---

## 5. Chain of Responsibility

### Definição

O padrão **Chain of Responsibility** evita o acoplamento entre o remetente de uma solicitação e seu receptor, dando a mais de um objeto a chance de tratá-la. Os objetos são encadeados, e a solicitação percorre a cadeia até que algum objeto a trate ou ela chegue ao fim sem ser atendida.

Cada elo da cadeia decide: **eu trato isso, ou encaminho para o próximo?**

### Pipeline de processamento e desacoplamento

Vamos modelar um fluxo de aprovação de pedidos:

- `GerenteAprovador` aprova pedidos até R$ 5.000,00.
- `DiretorAprovador` aprova pedidos até R$ 50.000,00.
- `PresidenteAprovador` aprova qualquer valor.

O cliente apenas cria o pedido e dispara a aprovação; não sabe quem vai aprovar nem quantos níveis existem.

### classDiagram (Chain of Responsibility)

```mermaid
classDiagram
    class Aprovador {
        <<abstract>>
        - Aprovador proximo
        + setProximo(Aprovador) Aprovador
        + ResultadoAprovacao aprovar(Pedido)
        + ResultadoAprovacao encaminhar(Pedido)
    }
    class GerenteAprovador {
        + ResultadoAprovacao aprovar(Pedido)
    }
    class DiretorAprovador {
        + ResultadoAprovacao aprovar(Pedido)
    }
    class PresidenteAprovador {
        + ResultadoAprovacao aprovar(Pedido)
    }
    class Pedido {
        <<record>>
        - int id
        - String cliente
        - java.math.BigDecimal valor
    }
    class ResultadoAprovacao {
        <<record>>
        - boolean aprovado
        - String aprovador
        - String justificativa
    }
    Aprovador <|-- GerenteAprovador
    Aprovador <|-- DiretorAprovador
    Aprovador <|-- PresidenteAprovador
    Aprovador "1" o-- "0..1" Aprovador : proximo
```

### sequenceDiagram (Chain of Responsibility)

```mermaid
sequenceDiagram
    autonumber
    actor Cliente
    participant Pipeline as Pipeline de Aprovação
    participant G as GerenteAprovador
    participant D as DiretorAprovador
    participant P as PresidenteAprovador

    Cliente->>Pipeline: aprovar(pedido, valor=12.000)
    Pipeline->>G: aprovar(pedido)
    G->>G: valor <= 5.000? não
    G->>D: aprovar(pedido)
    D->>D: valor <= 50.000? sim
    D-->>G: Resultado(aprovado=true, "Diretor")
    G-->>Pipeline: Resultado
    Pipeline-->>Cliente: Resultado
```

### Implementação em Java 21 (Chain of Responsibility)

```java
package br.exemplo.cap09.chain;

import java.math.BigDecimal;

public record Pedido(int id, String cliente, BigDecimal valor) {}
```

```java
package br.exemplo.cap09.chain;

public record ResultadoAprovacao(boolean aprovado, String aprovador, String justificativa) {}
```

```java
package br.exemplo.cap09.chain;

/**
 * Classe base da cadeia. Cada aprovador conhece o próximo elo e decide se
 * trata a solicitação ou a encaminha.
 */
public abstract class Aprovador {

    protected Aprovador proximo;

    public Aprovador setProximo(Aprovador proximo) {
        this.proximo = proximo;
        return proximo;
    }

    public abstract ResultadoAprovacao aprovar(Pedido pedido);

    protected ResultadoAprovacao encaminhar(Pedido pedido) {
        if (proximo == null) {
            return new ResultadoAprovacao(false, null,
                    "Não há aprovador disponível para este pedido.");
        }
        return proximo.aprovar(pedido);
    }
}
```

```java
package br.exemplo.cap09.chain;

import java.math.BigDecimal;

public class GerenteAprovador extends Aprovador {

    private static final BigDecimal LIMITE = new BigDecimal("5000.00");

    @Override
    public ResultadoAprovacao aprovar(Pedido pedido) {
        if (pedido.valor().compareTo(LIMITE) <= 0) {
            return new ResultadoAprovacao(true, "Gerente",
                    "Valor dentro do limite do gerente.");
        }
        return encaminhar(pedido);
    }
}
```

```java
package br.exemplo.cap09.chain;

import java.math.BigDecimal;

public class DiretorAprovador extends Aprovador {

    private static final BigDecimal LIMITE = new BigDecimal("50000.00");

    @Override
    public ResultadoAprovacao aprovar(Pedido pedido) {
        if (pedido.valor().compareTo(LIMITE) <= 0) {
            return new ResultadoAprovacao(true, "Diretor",
                    "Valor dentro do limite do diretor.");
        }
        return encaminhar(pedido);
    }
}
```

```java
package br.exemplo.cap09.chain;

public class PresidenteAprovador extends Aprovador {

    @Override
    public ResultadoAprovacao aprovar(Pedido pedido) {
        return new ResultadoAprovacao(true, "Presidente",
                "Presidente aprova qualquer valor.");
    }
}
```

```java
package br.exemplo.cap09.chain;

public class PipelineAprovacao {

    private final Aprovador primeiro;

    public PipelineAprovacao(Aprovador primeiro) {
        this.primeiro = primeiro;
    }

    public ResultadoAprovacao executar(Pedido pedido) {
        return primeiro.aprovar(pedido);
    }
}
```

### Testes JUnit 5 (Chain of Responsibility)

```java
package br.exemplo.cap09.chain;

import java.math.BigDecimal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class PipelineAprovacaoTest {

    private PipelineAprovacao pipeline() {
        var gerente = new GerenteAprovador();
        var diretor = new DiretorAprovador();
        var presidente = new PresidenteAprovador();
        gerente.setProximo(diretor).setProximo(presidente);
        return new PipelineAprovacao(gerente);
    }

    @Test
    @DisplayName("Gerente aprova pedido abaixo do seu limite")
    void gerenteAprobaAteLimite() {
        var pedido = new Pedido(1, "Ana", new BigDecimal("3000.00"));
        var resultado = pipeline().executar(pedido);
        assertThat(resultado.aprovado()).isTrue();
        assertThat(resultado.aprovador()).isEqualTo("Gerente");
    }

    @Test
    @DisplayName("Pedido acima do limite do gerente vai para o diretor")
    void diretorAprobaPedidoMedio() {
        var pedido = new Pedido(2, "Bruno", new BigDecimal("20000.00"));
        var resultado = pipeline().executar(pedido);
        assertThat(resultado.aprovado()).isTrue();
        assertThat(resultado.aprovador()).isEqualTo("Diretor");
    }

    @Test
    @DisplayName("Pedido acima do limite do diretor vai para o presidente")
    void presidenteAprobaPedidoGrande() {
        var pedido = new Pedido(3, "Carla", new BigDecimal("200000.00"));
        var resultado = pipeline().executar(pedido);
        assertThat(resultado.aprovado()).isTrue();
        assertThat(resultado.aprovador()).isEqualTo("Presidente");
    }

    @Test
    @DisplayName("Sem cadeia completa, pedido não aprovado é rejeitado")
    void semAprovadorDisponivel() {
        var gerente = new GerenteAprovador();
        var pipeline = new PipelineAprovacao(gerente);
        var pedido = new Pedido(4, "Diana", new BigDecimal("9000.00"));
        var resultado = pipeline.executar(pedido);
        assertThat(resultado.aprovado()).isFalse();
        assertThat(resultado.justificativa()).contains("Não há aprovador");
    }
}
```

---

## 6. Flyweight

### Definição

O padrão **Flyweight** (peso-leve) minimiza o uso de memória compartilhando objetos imutáveis que representam dados repetidos. Ele divide o estado de um objeto em:

- **Estado intrínseco**: dados que não variam de contexto e podem ser compartilhados (ex.: símbolo, fonte e tamanho de um caractere).
- **Estado extrínseco**: dados que dependem do contexto de uso e são passados para o flyweight no momento da operação (ex.: posição x, y e cor na tela).

O cliente não cria flyweights diretamente; ele pede para uma **fábrica** (flyweight factory), que mantém um cache e retorna a mesma instância sempre que o estado intrínseco for igual.

### Economia de memória

Sem Flyweight: 1 milhão de caracteres × objeto próprio com símbolo/fonte/tamanho/posição/cor = milhões de objetos.

Com Flyweight: poucos objetos únicos de caractere (ex. "A" em Arial 12) compartilhados, mais um objeto leve de posição por ocorrência.

### classDiagram (Flyweight)

```mermaid
classDiagram
    class Caractere {
        <<flyweight, imutável>>
        - char simbolo
        - String fonte
        - int tamanho
        + Caractere(char, String, int)
        + void desenhar(int x, int y, String cor)
    }
    class FabricaCaracteres {
        - Map<String, Caractere> cache
        + Caractere obter(char, String, int)
        + int totalDistintos()
    }
    class Documento {
        - List<Caractere> caracteres
        - List<Posicao> posicoes
        - FabricaCaracteres fabrica
        + void adicionar(char, String, int, int, int, String)
        + void renderizar()
    }
    class Posicao {
        <<extrinsic, imutável>>
        - int x
        - int y
        - String cor
        + Posicao(int, int, String)
    }
    FabricaCaracteres "1" *-- "many" Caractere : cache
    Documento "1" *-- "many" Caractere
    Documento "1" *-- "many" Posicao
```

### Implementação em Java 21 (Flyweight)

```java
package br.exemplo.cap09.flyweight;

/**
 * Flyweight: estado intrínseco (simbolo, fonte, tamanho) é imutável e
 * compartilhado. O estado extrínseco (x, y, cor) é passado por argumento.
 */
public record Caractere(char simbolo, String fonte, int tamanho) {

    public void desenhar(int x, int y, String cor) {
        System.out.printf(
                "Desenhando '%c' [fonte=%s, tamanho=%d] em (%d, %d) cor=%s%n",
                simbolo, fonte, tamanho, x, y, cor);
    }
}
```

```java
package br.exemplo.cap09.flyweight;

import java.util.concurrent.ConcurrentHashMap;
import java.util.Map;

/**
 * Fábrica de flyweights: mantém um cache para retornar a mesma instância
 * sempre que o estado intrínseco for igual.
 */
public class FabricaCaracteres {

    private final Map<String, Caractere> cache = new ConcurrentHashMap<>();

    public Caractere obter(char simbolo, String fonte, int tamanho) {
        var chave = "%c|%s|%d".formatted(simbolo, fonte, tamanho);
        return cache.computeIfAbsent(chave, k -> new Caractere(simbolo, fonte, tamanho));
    }

    public int totalDistintos() {
        return cache.size();
    }
}
```

```java
package br.exemplo.cap09.flyweight;

/**
 * Estado extrínseco: varia de ocorrência para ocorrência, por isso não
 * vive dentro do Caractere (flyweight).
 */
public record Posicao(int x, int y, String cor) {}
```

```java
package br.exemplo.cap09.flyweight;

import java.util.ArrayList;
import java.util.List;

/**
 * Documento guarda a sequência de caracteres (referências compartilhadas)
 * e as posições extrínsecas de cada ocorrência.
 */
public class Documento {

    private final FabricaCaracteres fabrica;
    private final List<Caractere> caracteres = new ArrayList<>();
    private final List<Posicao> posicoes = new ArrayList<>();

    public Documento(FabricaCaracteres fabrica) {
        this.fabrica = fabrica;
    }

    public void adicionar(char simbolo, String fonte, int tamanho, int x, int y, String cor) {
        var caractere = fabrica.obter(simbolo, fonte, tamanho);
        caracteres.add(caractere);
        posicoes.add(new Posicao(x, y, cor));
    }

    public void renderizar() {
        for (var i = 0; i < caracteres.size(); i++) {
            var posicao = posicoes.get(i);
            caracteres.get(i).desenhar(posicao.x(), posicao.y(), posicao.cor());
        }
    }

    public int totalCaracteres() {
        return caracteres.size();
    }

    public int totalDistintos() {
        return fabrica.totalDistintos();
    }
}
```

### Testes JUnit 5 (Flyweight)

```java
package br.exemplo.cap09.flyweight;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertSame;

class DocumentoTest {

    @Test
    @DisplayName("Caractere com mesmo estado intrínseco é a mesma instância (compartilhado)")
    void mesmoCaractereEhCompartilhado() {
        var fabrica = new FabricaCaracteres();
        var a1 = fabrica.obter('A', "Arial", 12);
        var a2 = fabrica.obter('A', "Arial", 12);
        assertSame(a1, a2);
        assertThat(fabrica.totalDistintos()).isEqualTo(1);
    }

    @Test
    @DisplayName("Caractere com fonte diferente é instância distinta")
    void fonteDiferenteEhInstanciaDistinta() {
        var fabrica = new FabricaCaracteres();
        var arial12 = fabrica.obter('A', "Arial", 12);
        var times12 = fabrica.obter('A', "Times New Roman", 12);
        assertThat(arial12).isNotSameAs(times12);
        assertThat(fabrica.totalDistintos()).isEqualTo(2);
    }

    @Test
    @DisplayName("Documento com milhares de caracteres cria poucos objetos distintos")
    void documentoEconomizaMemoria() {
        var fabrica = new FabricaCaracteres();
        var documento = new Documento(fabrica);

        // 100.000 ocorrências de apenas 3 caracteres distintos
        for (var i = 0; i < 100_000; i++) {
            var c = "ABC".charAt(i % 3);
            documento.adicionar(c, "Arial", 12, i, 0, "preto");
        }

        assertThat(documento.totalCaracteres()).isEqualTo(100_000);
        assertThat(documento.totalDistintos()).isEqualTo(3);
    }

    @Test
    @DisplayName("Renderização usa estado extrínseco de cada posição")
    void renderizacaoUsaPosicaoExtrinseca() {
        var fabrica = new FabricaCaracteres();
        var documento = new Documento(fabrica);
        documento.adicionar('X', "Arial", 12, 10, 20, "vermelho");
        documento.adicionar('X', "Arial", 12, 30, 40, "azul");
        // Mesmo caractere 'X' compartilhado, posições diferentes
        assertThat(documento.totalDistintos()).isEqualTo(1);
        assertThat(documento.totalCaracteres()).isEqualTo(2);
    }
}
```

---

## 7. Comparação: State vs Chain vs Flyweight

| Aspecto | State | Chain of Responsibility | Flyweight |
|---------|-------|-------------------------|-----------|
| **Intenção** | Mudar comportamento com o estado | Desacoplar remetente de receptor via pipeline | Economizar memória compartilhando objetos |
| **O que varia** | O estado interno do contexto | Qual manipulador trata a requisição | O contexto (estado extrínseco) |
| **Estrutura principal** | Contexto delega para objeto Estado | Cadeia de manipuladores encadeados | Fábrica + pool de flyweights imutáveis |
| **Objetos compartilhados?** | Não obrigatório (pode, se stateless) | Não | Sim, é o ponto central |
| **Condicionais** | Elimina `if/switch` de estado | Substitui `if` de quem trata por cadeia | Não elimina condicionais de negócio |
| **Exemplo neste capítulo** | Pedido com estados do ciclo de vida | Pipeline de aprovação de pedidos | Caracteres de um documento |

Em poucas palavras:

- Use **State** quando o comportamento de um objeto depende do estado em que ele se encontra.
- Use **Chain of Responsibility** quando vários objetos podem tratar uma solicitação e você não quer acionar um `if` gigante para decidir quem.
- Use **Flyweight** quando há muitos objetos semelhantes e a memória importa, desde que você consiga separar estado intrínseco do extrínseco.

---

## 8. Consequências positivas de cada um

### State

- **Localização do comportamento:** cada estado encapsula suas próprias regras e transições; não há um método gigante com `if` para todos os estados.
- **Transições explícitas:** é fácil ver para onde um estado pode ir, facilitando manutenção e testes.
- **Estados imutáveis:** com `record` e `sealed interface`, os estados são seguros e restritos pelo compilador.
- **Open/Closed:** para adicionar um novo estado, você cria um novo `record` e altera as transições relevantes, sem modificar os estados existentes (na maior parte dos casos).

### Chain of Responsibility

- **Desacoplamento:** remetente não conhece o receptor concreto nem o tamanho da cadeia.
- **Flexibilidade:** você pode reordenar, adicionar ou remover elo da cadeia em tempo de execução sem mudar o cliente.
- **Responsabilidade única:** cada elo sabe apenas sua própria regra de negócio.
- **Simplifica o cliente:** o cliente dispara uma única chamada; a cadeia cuida do resto.

### Flyweight

- **Economia de memória drástica:** milhares de ocorrências podem compartilhar poucas instâncias imutáveis.
- **Imutabilidade segura:** flyweights como `record` podem ser compartilhados livremente entre threads sem risco de corromper estado.
- **Separação clara:** estado intrínseco (compartilhado) vs. extrínseco (passado por chamada) deixa explícito o que é imutável e o que varia.

---

## 9. Consequências negativas de cada um

### State

- **Mais classes:** cada vira um tipo próprio, o que pode inflar o código se houver muitos estados.
- **Transições espalhadas:** a lógica de transição vive dentro dos estados; mudar o fluxo pode exigir tocar em vários arquivos.
- **Estado compartilhado com cuidado:** se um estado tiver dados mutáveis e for compartilhado entre contextos, você terá bugs de concorrência. Neste capítulo usamos records sem dados, então é seguro.
- **Overkill para poucos estados:** se o objeto tem apenas dois estados e nunca cresce, um `boolean` ou `enum` simples pode ser suficiente.

### Chain of Responsibility

- **Não garantido que alguém trate:** a requisição pode chegar ao fim da cadeia sem ser atendida (como no teste de "sem aprovador disponível").
- **Dificuldade de depuração:** quando algo falha, não é óbvio qual elo processou (ou ignorou) a requisição; logs são essenciais.
- **Desempenho em cadeias longas:** cada elo adiciona uma chamada de método; cadeias muito longas podem encadear muitas atribuições.
- **Risco de cadeia infinita:** se um elo encaminhar para si mesmo (ou criar ciclo), você entra em loop infinito.

### Flyweight

- **Complexidade extra:** você precisa gerenciar fábrica, cache e separar intrínseco/extrínseco corretamente.
- **Vazamento de memória no cache:** a fábrica mantém referências fortes a todos os flyweights criados; se nunca forem removidos, a memória cresce (use `WeakHashMap` ou limites se necessário).
- **Estado extrínseco fora do objeto:** quem chama precisa montar e passar o estado extrínseco, o que pode poluir o código do cliente.
- **Não vale para poucos objetos:** se você tem poucas instâncias, o custo da fábrica e do cache supera a economia.

---

## 10. Quando NÃO usar cada um

- **State NÃO:** quando o comportamento não depende de estado, ou quando há apenas dois estados estáveis e nunca haverá mais. Não use para substituir todo `if` do sistema — só onde o estado realmente muda o comportamento.
- **Chain of Responsibility NÃO:** quando só um objeto específico deve tratar a requisição (use injeção de dependência direta), ou quando a ordem de tratamento é rígida e fixa demais para uma cadeia genérica. Também evite se a depuração já é difícil no sistema.
- **Flyweight NÃO:** quando os objetos são mutáveis, quando cada instância é única de qualquer forma, ou quando a economia de memória é irrelevante comparada à complexidade adicionada. Não force compartilhamento onde não há repetição.

---

## 11. Anti-padrões comuns

1. **State como `enum` com `switch` gigante.** Criar um `enum Estado` e colocar `switch (estado)` em cada método do contexto é o anti-padrão que o State quer eliminar. Se você faz isso, não está usando State, está apenas renomeando variáveis.
2. **Cadeia sem fim.** Elo que encaminha para si mesmo ou cria ciclo causa `StackOverflowError` ou loop infinito. Teste sempre o fim da cadeia.
3. **Flyweight com estado extrínseco guardado dentro do flyweight.** Se você coloca posição ou cor dentro do `Caractere`, ele deixa de ser compartilhável e o padrão se desfaz. Mantenha o flyweight estritamente imutável e intrínseco.
4. **Cache de flyweights que nunca é limpo.** Em aplicações longas, o mapa da fábrica cresce para sempre. Considere `WeakHashMap`, TTL ou número máximo de entradas.
5. **Mudar estado do contexto dentro do estado de forma escondida.** Transições devem ser explícitas (`transicionarPara`), não efeitos colaterais silenciosos que quebram a previsibilidade.

---

## 12. Exemplo prático adicional

Vamos ver os três padrões colaborando em um cenário simples: um sistema de **pedidos de e-commerce** onde o pedido passa por estados (State), precisa de aprovação antes de ser processado (Chain of Responsibility) e o catálogo de produtos compartilha descrições comuns (Flyweight).

```java
package br.exemplo.cap09.pratico;

import br.exemplo.cap09.chain.*;
import br.exemplo.cap09.flyweight.*;
import br.exemplo.cap09.state.*;
import java.math.BigDecimal;

public class SistemaPedidos {

    public static void main(String[] args) {
        // 1. Flyweight: catálogo compartilha descrições de produtos
        var fabrica = new FabricaCaracteres(); // reusamos a ideia; em produto real seria FabricaProduto
        System.out.println("--- Catálogo (Flyweight) ---");

        // 2. Chain: aprovação do pedido
        var gerente = new GerenteAprovador();
        var diretor = new DiretorAprovador();
        gerente.setProximo(diretor);
        var pipeline = new PipelineAprovacao(gerente);

        var pedido = new Pedido(100, "Paulo", new BigDecimal("15000.00"));
        System.out.println("--- Aprovação (Chain of Responsibility) ---");
        var resultado = pipeline.executar(pedido);
        System.out.println("Aprovado: " + resultado.aprovado() + " por " + resultado.aprovador());

        // 3. State: ciclo de vida do pedido
        System.out.println("--- Ciclo de vida (State) ---");
        var pedidoEstado = new br.exemplo.cap09.state.Pedido(100, "Paulo");
        pedidoEstado.pagar();
        pedidoEstado.enviar();
        pedidoEstado.entregar();
        System.out.println("Estado final: " + pedidoEstado.estado());
    }
}
```

> Nota: este exemplo é ilustrativo para mostrar os padrões lado a lado; em um projeto real, cada domínio mereceria seus próprios pacotes e nomes mais específicos.

---

## 13. Resumo rápido

- **State:** objeto muda de comportamento conforme muda de estado. Use `sealed interface` + `records` para estados. Elimina condicionais gigantes de estado.
- **Chain of Responsibility:** requisição percorre uma cadeia de manipuladores; cada um trata ou encaminha. Desacopla remetente de receptor.
- **Flyweight:** compartilha objetos imutáveis (estado intrínseco) e separa o estado extrínseco. Economia de memória em grande escala.
- **Trade-offs:** mais classes (State), requisição pode não ser tratada (Chain), complexidade de fábrica/cache (Flyweight).
- **Nunca use** um padrão só porque ele é "elegante"; use quando o problema dele for o seu problema.

---

## 14. Referências

- Gamma, E. et al. *Padrões de Projeto: Soluções Reutilizáveis de Software Orientado a Objetos*. (GoF)
- Oracle. *Java 21 Documentation — Records, Sealed Classes, Pattern Matching for Switch*.
- JUnit 5 — *JUnit 5 User Guide*.
- Refactoring Guru — Design Patterns (consultado para estrutura conceitual, não cópia de texto).
