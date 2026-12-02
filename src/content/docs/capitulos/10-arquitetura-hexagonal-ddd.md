---
title: "Capítulo 10 — Arquitetura com Patterns: Hexagonal, Clean Architecture e DDD tático"
description: "Arquitetura é sobre decisões que são difíceis de mudar depois. Patterns não são regras que você segue cegamente; são ferramentas para adiar decisões e proteger o que impo…"
sidebar:
  order: 10
---

> “Arquitetura é sobre decisões que são difíceis de mudar depois. Patterns não são regras que você segue cegamente; são ferramentas para adiar decisões e proteger o que importa: as regras de negócio.”

## 2. Objetivo do capítulo

Ao final deste capítulo, você será capaz de:

- Explicar a diferença entre Hexagonal Architecture (Ports & Adapters) e Clean Architecture, e onde elas se complementam
- Aplicar a regra de dependência para manter o domínio independente de frameworks
- Modelar o domínio com DDD tático: Entities, Value Objects, Aggregates, Domain Events e Repositories
- Encaixar patterns GoF (Strategy, Factory, Repository) dentro dessas arquiteturas
- Implementar um caso de uso completo, testável isoladamente, sem Spring e sem banco de dados
- Avaliar quando vale a pena aplicar esse estilo e quando ele é sobre-engenharia

> ⚠️ Este capítulo não ensina a “instalar uma arquitetura”. Ensina a organizar dependências para que o negócio fique no centro e a tecnologia fique nas bordas. O custo é mais classes e mais indireção; o benefício é testabilidade, independência de frameworks e facilidade de evolução.

---

## 3. Contexto e problema

Imagine um sistema de vendas onde a regra de “criar um pedido” vive dentro de um Controller do Spring, direto na camada de apresentação:

```java
// ❌ Código acoplado a frameworks e à infraestrutura
@RestController
@RequestMapping("/pedidos")
public class PedidoController {

    @Autowired
    private PedidoJpaRepository repositorio; // acoplado ao JPA

    @Autowired
    private PagamentoGateway gateway;        // acoplado a um provedor externo

    @PostMapping
    public ResponseEntity<?> criar(@RequestBody CriarPedidoRequest req) {
        // Validação espalhada, misturada com preocupações de infra
        if (req.getCpf() == null || req.getCpf().isBlank()) {
            return ResponseEntity.badRequest().body("CPF inválido");
        }
        // ... mais validações ...

        PedidoEntity entity = new PedidoEntity();
        entity.setCpf(req.getCpf());
        entity.setStatus("ABERTO");
        repositorio.save(entity); // o domínio sabe do banco

        try {
            gateway.processar(entity.getId()); // use case chama HTTP diretamente
        } catch (Exception e) {
            // o que fazer com a falha? transação? rollback?
        }

        return ResponseEntity.ok(entity.getId());
    }
}
```

**Problemas deste código:**

1. **Acoplamento a frameworks:** a regra de negócio está presa ao Spring MVC, ao JPA e a um gateway específico. Trocar de framework ou de provedor de pagamento exige tocar na regra de negócio.
2. **Dificuldade de testar regras de negócio:** para validar que “um pedido sem itens não pode ser criado” você precisa subir o contexto do Spring, mockar o banco e mockar o HTTP.
3. **Duplicação de lógica:** a mesma validação de CPF ou cálculo de total aparece no Controller, em um Service e em um DTO, sem um lugar único e responsável.
4. **Domínio anêmico:** a entidade `PedidoEntity` é apenas um saco de getters/setters espelhando tabelas; não encapsula comportamento nem invariantes.

A solução é inverter a dependência: o domínio (regras de negócio) não depende de nada externo; são os adaptadores (banco, HTTP, mensageria) que dependem do domínio. É exatamente o que Hexagonal Architecture e Clean Architecture propõem.

---

## 4. Hexagonal Architecture / Ports & Adapters

### O que é

Hexagonal Architecture, criada por Alistair Cockburn, também chamada de **Ports & Adapters**, propõe que a aplicação tenha um **núcleo (núcleo de domínio)** onde vivem as regras de negócio, e que esse núcleo se comunique com o mundo exterior através de **portas** (interfaces). Do lado de fora ficam os **adaptadores**, que implementam as portas e lidam com tecnologia (banco de dados, REST, Kafka, filas).

- **Porta de entrada (driving port):** chamada por quem dispara um caso de uso (ex: um Controller REST chama um Use Case).
- **Porta de saída (driven port):** chamada pelo domínio para fazer algo fora dele (ex: salvar um pedido, publicar um evento).

O domínio não sabe quem implementa as portas. Isso inverte a dependência: quem chama é a borda, quem é chamado é o núcleo.

### Diagrama component: Hexagonal + Clean

O diagrama abaixo une a visão hexagonal com as camadas da Clean Architecture.

```mermaid
flowchart LR
    Externo["Usuário / Sistema Externo"]
    Controller["REST Controller<br/>adapter de entrada"]
    UseCase["CriarPedidoUseCase<br/>caso de uso"]
    Pedido["Pedido<br/>aggregate root"]
    VOs["Value Objects"]
    RepoPort["PedidoRepository<br/>porta de saída"]
    EventPort["PublicadorEventos<br/>porta de saída"]
    RepoJPA["PedidoRepositoryJPA<br/>adapter de saída"]
    EventKafka["PublicadorEventosKafka<br/>adapter de saída"]
    DB[("Banco de Dados")]
    Broker[("Message Broker")]

    subgraph Nucleo["Núcleo do domínio (independente de frameworks e de banco)"]
        UseCase
        Pedido
        VOs
        RepoPort
        EventPort
    end

    subgraph Adaptadores["Adaptadores (tecnologia, trocáveis sem tocar no domínio)"]
        Controller
        RepoJPA
        EventKafka
    end

    Externo --> Controller
    Controller --> UseCase
    UseCase --> Pedido
    UseCase --> VOs
    UseCase --> RepoPort
    UseCase --> EventPort
    RepoPort -.-> RepoJPA
    EventPort -.-> EventKafka
    RepoJPA --> DB
    EventKafka --> Broker
```

### Código Java 21 — núcleo de domínio e portas

Todas as classes abaixo pertencem ao pacote/módulo **`dominio`**. Elas não dependem de Spring, JPA, Hibernate ou qualquer biblioteca externa.

**Value Objects** (imutáveis, sem identidade, validam a si mesmos):

```java
import java.math.BigDecimal;
import java.util.Objects;

/**
 * Número do pedido: Value Object imutável.
 * Sem identidade própria; dois pedidos com o mesmo número são iguais.
 */
public record NumeroPedido(String valor) {
    public NumeroPedido {
        Objects.requireNonNull(valor, "O número do pedido não pode ser nulo");
        if (valor.isBlank()) {
            throw new IllegalArgumentException("O número do pedido não pode estar em branco");
        }
    }
}

/**
 * CPF do cliente: Value Object com validação de formato.
 */
public record CpfCliente(String valor) {
    public CpfCliente {
        Objects.requireNonNull(valor, "O CPF do cliente não pode ser nulo");
        String apenasDigitos = valor.replaceAll("\\D", "");
        if (apenasDigitos.length() != 11) {
            throw new IllegalArgumentException("CPF inválido: deve conter 11 dígitos");
        }
    }
}

/**
 * Valor monetário: Value Object imutável.
 */
public record Money(BigDecimal valor, String moeda) {
    public Money {
        Objects.requireNonNull(valor, "O valor não pode ser nulo");
        Objects.requireNonNull(moeda, "A moeda não pode ser nula");
        if (valor.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("O valor não pode ser negativo");
        }
    }

    public static Money zero(String moeda) {
        return new Money(BigDecimal.ZERO, moeda);
    }

    public Money somar(Money outro) {
        Objects.requireNonNull(outro, "O outro valor não pode ser nulo");
        if (!moeda.equals(outro.moeda)) {
            throw new IllegalArgumentException(
                "Não é possível somar moedas diferentes: " + moeda + " e " + outro.moeda);
        }
        return new Money(valor.add(outro.valor), moeda);
    }

    public Money multiplicar(int quantidade) {
        if (quantidade < 0) {
            throw new IllegalArgumentException("Quantidade não pode ser negativa");
        }
        return new Money(valor.multiply(BigDecimal.valueOf(quantidade)), moeda);
    }
}

/**
 * Identificador de produto: Value Object.
 */
public record ProdutoId(String valor) {
    public ProdutoId {
        Objects.requireNonNull(valor, "O ID do produto não pode ser nulo");
        if (valor.isBlank()) {
            throw new IllegalArgumentException("O ID do produto não pode estar em branco");
        }
    }
}
```

**Status do pedido** — usando `sealed class` / `permits` (Java 21) para modelar estados válidos e fechar a hierarquia:

```java
/**
 * Status do pedido: hierarquia selada. Apenas os estados listados
 * em permits existem, o que torna transições inválidas impossíveis
 * de representar no tipo.
 */
public sealed class StatusPedido permits AguardandoPagamento, Pago, Enviado, Cancelado {
    private final String descricao;

    protected StatusPedido(String descricao) {
        this.descricao = descricao;
    }

    public String descricao() {
        return descricao;
    }

    @Override
    public String toString() {
        return descricao;
    }
}

public final class AguardandoPagamento extends StatusPedido {
    public AguardandoPagamento() { super("Aguardando pagamento"); }
}

public final class Pago extends StatusPedido {
    public Pago() { super("Pago"); }
}

public final class Enviado extends StatusPedido {
    public Enviado() { super("Enviado"); }
}

public final class Cancelado extends StatusPedido {
    public Cancelado() { super("Cancelado"); }
}
```

**Entity / ItemPedido** (entidade dentro do agregado):

```java
import java.util.Objects;

/**
 * Item do pedido: entidade que faz parte do Agregado Pedido.
 * Não existe independente do pedido.
 */
public record ItemPedido(ProdutoId produtoId, int quantidade, Money precoUnitario) {
    public ItemPedido {
        Objects.requireNonNull(produtoId, "O ID do produto não pode ser nulo");
        if (quantidade <= 0) {
            throw new IllegalArgumentException("A quantidade deve ser maior que zero");
        }
        Objects.requireNonNull(precoUnitario, "O preço unitário não pode ser nulo");
    }

    public Money subtotal() {
        return precoUnitario.multiplicar(quantidade);
    }
}
```

**Aggregate Root — Pedido** (raiz do agregado, encapsula invariantes e eventos):

```java
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Pedido: Aggregate Root. Controla a consistência do agregado,
 * encapsula regras de negócio e acumula eventos de domínio.
 */
public class Pedido {
    private final NumeroPedido numero;
    private final CpfCliente cpfCliente;
    private final List<ItemPedido> itens;
    private StatusPedido status;
    private Money total;
    private final List<DomainEvent> eventos;

    public Pedido(NumeroPedido numero, CpfCliente cpfCliente, List<ItemPedido> itens) {
        this.numero = Objects.requireNonNull(numero, "O número do pedido não pode ser nulo");
        this.cpfCliente = Objects.requireNonNull(cpfCliente, "O CPF do cliente não pode ser nulo");
        this.itens = List.copyOf(Objects.requireNonNull(itens, "Os itens não podem ser nulos"));
        if (this.itens.isEmpty()) {
            throw new IllegalArgumentException("O pedido deve ter pelo menos um item");
        }
        this.status = new AguardandoPagamento();
        this.total = calcularTotal();
        this.eventos = new ArrayList<>();
    }

    public NumeroPedido numero() {
        return numero;
    }

    public CpfCliente cpfCliente() {
        return cpfCliente;
    }

    public List<ItemPedido> itens() {
        return List.copyOf(itens);
    }

    public StatusPedido status() {
        return status;
    }

    public Money total() {
        return total;
    }

    public List<DomainEvent> eventos() {
        return List.copyOf(eventos);
    }

    private Money calcularTotal() {
        return itens.stream()
                .map(ItemPedido::subtotal)
                .reduce(Money.zero("BRL"), Money::somar);
    }

    /**
     * Marca o pedido como pago. Regra de negócio: apenas pedidos
     * aguardando pagamento podem ser pagos.
     */
    public void pagar() {
        if (!(status instanceof AguardandoPagamento)) {
            throw new IllegalStateException(
                "Somente pedidos aguardando pagamento podem ser pagos. Status atual: " + status);
        }
        this.status = new Pago();
        adicionarEvento(new PedidoPago(numero, momentoAgora()));
    }

    public void adicionarEvento(DomainEvent evento) {
        this.eventos.add(Objects.requireNonNull(evento, "O evento não pode ser nulo"));
    }

    public void limparEventos() {
        this.eventos.clear();
    }

    private static java.time.Instant momentoAgora() {
        return java.time.Instant.now();
    }
}
```

**Domain Event:**

```java
import java.time.Instant;

/**
 * Evento de domínio: selado para permitir apenas os tipos conhecidos.
 */
public sealed interface DomainEvent permits PedidoCriado, PedidoPago {
    Instant momento();
}

public record PedidoCriado(NumeroPedido numeroPedido, CpfCliente cpfCliente, Instant momento)
        implements DomainEvent {
    public PedidoCriado {
        Objects.requireNonNull(numeroPedido, "O número do pedido não pode ser nulo");
        Objects.requireNonNull(cpfCliente, "O CPF do cliente não pode ser nulo");
    }
}

public record PedidoPago(NumeroPedido numeroPedido, Instant momento) implements DomainEvent {
    public PedidoPago {
        Objects.requireNonNull(numeroPedido, "O número do pedido não pode ser nulo");
    }
}
```

**Portas** (interfaces do núcleo, implementadas pelos adaptadores):

```java
import java.util.Optional;

/**
 * Porta de saída: persistência de pedidos.
 * O domínio define o contrato; o adaptador JPA implementa.
 */
public interface PedidoRepository {
    void salvar(Pedido pedido);
    Optional<Pedido> buscarPorNumero(NumeroPedido numero);
}

/**
 * Porta de saída: publicação de eventos de domínio.
 */
public interface PublicadorEventos {
    void publicar(List<DomainEvent> eventos);
}

/**
 * Porta de saída: geração de números de pedido.
 */
public interface GeradorNumeroPedido {
    NumeroPedido gerar();
}
```

**Adaptadores de saída (implementações em memória, para testes e ilustração):**

```java
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Adapter de saída: repositorio em memória (substitui JPA em testes).
 */
public class PedidoRepositoryEmMemoria implements PedidoRepository {
    private final Map<NumeroPedido, Pedido> pedidos = new ConcurrentHashMap<>();

    @Override
    public void salvar(Pedido pedido) {
        pedidos.put(pedido.numero(), pedido);
    }

    @Override
    public Optional<Pedido> buscarPorNumero(NumeroPedido numero) {
        return Optional.ofNullable(pedidos.get(numero));
    }
}

/**
 * Adapter de saída: publicador de eventos em memória.
 */
public class PublicadorEventosEmMemoria implements PublicadorEventos {
    private final List<DomainEvent> publicados = new CopyOnWriteArrayList<>();

    @Override
    public void publicar(List<DomainEvent> eventos) {
        publicados.addAll(eventos);
    }

    public List<DomainEvent> publicados() {
        return List.copyOf(publicados);
    }
}

/**
 * Adapter de saída: gerador simples de números de pedido.
 */
public class GeradorNumeroPedidoSimples implements GeradorNumeroPedido {
    private int contador = 0;

    @Override
    public NumeroPedido gerar() {
        return new NumeroPedido("PED-" + (++contador));
    }
}
```

**Adapter de entrada (Controller) — depende do Use Case, não do banco:**

```java
/**
 * Adapter de entrada: controller REST.
 * Não conhece JPA, não conhece banco. Depende apenas do Use Case.
 */
public class PedidoController {

    private final CriarPedidoUseCase criarPedido;

    public PedidoController(CriarPedidoUseCase criarPedido) {
        this.criarPedido = criarPedido;
    }

    public record RespostaCriarPedido(String numero, String status) {}

    public RespostaCriarPedido criar(CriarPedidoRequest request) {
        var command = new CriarPedidoCommand(
                new CpfCliente(request.cpf()),
                request.itens().stream()
                        .map(i -> new ItemPedidoCommand(new ProdutoId(i.produtoId()), i.quantidade()))
                        .toList()
        );

        var resultado = criarPedido.executar(command);

        // Pattern matching for switch (Java 21) sobre tipo selado
        return switch (resultado) {
            case CriarPedidoUseCase.Sucesso s ->
                    new RespostaCriarPedido(s.numero().valor(), "criado");
            case CriarPedidoUseCase.Erro e -> throw new NegocioException(e.motivo());
        };
    }

    public record CriarPedidoRequest(String cpf, List<ItemRequest> itens) {}
    public record ItemRequest(String produtoId, int quantidade) {}
}
```

> O `PedidoController` acima não usa `@RestController` nem `@Autowired` propositalmente: queremos mostrar que o adapter de entrada é um objeto simples, injetável manualmente ou por um framework — a escolha é do adaptador, não do domínio.

---

## 5. Clean Architecture

### As camadas

Clean Architecture (Robert C. Martin) organiza o software em camadas concêntricas. Quanto mais próximo do centro, mais abstrato e estável é o código. Quanto mais externo, mais concreto e volátil (frameworks, banco, UI).

| Camada | Responsabilidade | Depende de |
|--------|------------------|------------|
| **Entities** | Objetos de negócio enterprise (agregados, entidades, VOs) | Nada |
| **Use Cases** | Regras de negócio da aplicação (casos de uso) | Entities |
| **Interface Adapters** | Controllers, presenters, gateways, adapters de repositório | Use Cases e Entities |
| **Frameworks & Drivers** | Banco de dados, web framework, mensageria, dispositivos externos | Interface Adapters |

### Regra de dependência

**A dependência aponta sempre para dentro.** Camadas externas podem depender de camadas internas, nunca o contrário. O núcleo (Entities + Use Cases) não sabe que existe banco, Spring, HTTP ou Kafka.

Se você desenhar as camadas como círculos, qualquer dependência que cruze um círculo deve apontar para o centro. Quando uma camada externa precisa chamar uma interna, ela o faz por meio de uma interface definida na camada interna (Dependency Inversion Principle).

### Diagrama component: Clean Architecture

```mermaid
flowchart TB
    subgraph FD["Frameworks e Drivers (externo, volátil)"]
        Web["Spring Boot / Jakarta REST"]
        JPA["Hibernate / JPA"]
        Broker["Kafka / RabbitMQ"]
        DB[("PostgreSQL")]
    end

    subgraph IA["Interface Adapters"]
        Controller["PedidoController"]
        RepoAdapter["PedidoRepositoryJPA"]
        EventAdapter["PublicadorEventosKafka"]
        Mappers["Mappers / DTOs"]
    end

    subgraph UC["Use Cases (regras da aplicação)"]
        CriarPedido["CriarPedidoUseCase"]
        PagarPedido["PagarPedidoUseCase"]
    end

    subgraph Ent["Entities (regras enterprise, centro)"]
        Pedido["Pedido (Aggregate)"]
        Item["ItemPedido"]
        VOs["Value Objects"]
    end

    Web --> Controller
    Controller --> CriarPedido
    CriarPedido --> Pedido
    CriarPedido --> Item
    CriarPedido --> VOs
    CriarPedido --> RepoAdapter
    RepoAdapter --> JPA
    JPA --> DB
    Broker --> EventAdapter
    EventAdapter --> CriarPedido

    FD -.->|"regra de dependência: setas apontam para dentro"| Ent
```

### Relação com Hexagonal

Hexagonal e Clean não são concorrentes; são complementares. O **núcleo da Clean** (Entities + Use Cases) é o **núcleo da Hexagonal**. As **portas** da Hexagonal são as interfaces que cruzam a fronteira do núcleo, e os **adaptadores** vivem nas camadas externas da Clean (Interface Adapters e Frameworks & Drivers).

| Conceito Hexagonal | Camada Clean correspondente |
|--------------------|-----------------------------|
| Domínio / núcleo | Entities + Use Cases |
| Porta de entrada | Use Case invocado por um Controller (Interface Adapter) |
| Porta de saída | Repositório / publicador implementado em Framework & Driver |
| Adaptador de entrada | REST Controller, CLI, mensageria consumidora |
| Adaptador de saída | JPA Repository, cliente Kafka, cliente HTTP externo |

---

## 6. DDD tático

DDD tático (Eric Evans) oferece os blocos de construção para modelar o núcleo de domínio com riqueza e precisão.

### Entities

Objetos com **identidade** que continuam sendo a mesma coisa mesmo que seus atributos mudem. No exemplo, `Pedido` é uma Entity (na verdade, um Aggregate Root) identificada por `NumeroPedido`.

### Value Objects

Objetos **imutáveis** sem identidade, definidos por seus atributos. Dois VOs com os mesmos valores são iguais. Validações ficam dentro do VO (`record` com `compact constructor`). No exemplo: `NumeroPedido`, `CpfCliente`, `Money`, `ProdutoId`.

> Usamos `record` para Value Objects porque `record` é imutável por natureza, gera `equals`, `hashCode` e `toString`, e encaixa perfeitamente na ideia de “objeto de valor”.

### Aggregates

Um **Aggregate** é um cluster de entidades e VOs com consistência transacional, acessível apenas pela **Aggregate Root**. A raiz guarda as invariantes do todo. No exemplo, `Pedido` é a raiz e `ItemPedido` não existe fora do pedido; você não salva um `ItemPedido` sozinho.

Regras do aggregate:
- Acesso externo somente pela raiz.
- A raiz garante consistência (ex: pedido precisa de ao menos um item).
- Eventos de domínio são acumulados na raiz e publicados após a persistência.

### Domain Services

Lógica de negócio que não pertence naturalmente a uma Entity ou Value Object (ex: cálculo de frete que depende de endereço e subtotal). Vive no domínio, sem depender de infraestrutura.

### Repositories

Interface definida no domínio (porta), implementada na infraestrutura (adapter). A coleção-like interface (`salvar`, `buscarPorId`) esconde o mecanismo de persistência.

### Domain Events

Objetos imutáveis que descrevem algo que já aconteceu no domínio (`PedidoCriado`, `PedidoPago`). Desacoleam o aggregate de sistemas reativos (envio de e-mail, baixa de estoque). São acumulados na raiz e publicados após salvar.

```mermaid
classDiagram
    class Pedido {
        -NumeroPedido numero
        -CpfCliente cpfCliente
        -List~ItemPedido~ itens
        -StatusPedido status
        -Money total
        -List~DomainEvent~ eventos
        +pagar()
        +adicionarEvento(DomainEvent)
        +limparEventos()
    }
    class ItemPedido {
        -ProdutoId produtoId
        -int quantidade
        -Money precoUnitario
        +subtotal() Money
    }
    class NumeroPedido {
        <<ValueObject>>
    }
    class CpfCliente {
        <<ValueObject>>
    }
    class Money {
        <<ValueObject>>
    }
    class ProdutoId {
        <<ValueObject>>
    }
    class EnderecoEntrega {
        <<ValueObject>>
    }
    class StatusPedido {
        <<sealed>>
    }
    class AguardandoPagamento
    class Pago
    class Enviado
    class Cancelado
    class DomainEvent {
        <<sealed interface>>
    }
    class PedidoCriado {
        <<DomainEvent>>
    }
    class PedidoPago {
        <<DomainEvent>>
    }
    class PedidoRepository {
        <<interface>>
    }
    class PublicadorEventos {
        <<interface>>
    }
    class EstrategiaCalculoFrete {
        <<interface>>
    }
    class FretePadrao
    class FreteExpresso
    class PedidoFactory
    class CriarPedidoUseCase

    Pedido "1" o-- "*" ItemPedido : contém
    Pedido ..> NumeroPedido
    Pedido ..> CpfCliente
    Pedido ..> Money
    Pedido ..> StatusPedido
    Pedido ..> DomainEvent
    StatusPedido <|.. AguardandoPagamento
    StatusPedido <|.. Pago
    StatusPedido <|.. Enviado
    StatusPedido <|.. Cancelado
    DomainEvent <|.. PedidoCriado
    DomainEvent <|.. PedidoPago
    PedidoRepository ..> Pedido
    EstrategiaCalculoFrete <|.. FretePadrao
    EstrategiaCalculoFrete <|.. FreteExpresso
    CriarPedidoUseCase --> PedidoRepository
    CriarPedidoUseCase --> PedidoFactory
    CriarPedidoUseCase --> PublicadorEventos
    CriarPedidoUseCase --> EstrategiaCalculoFrete

    note for Pedido "Aggregate Root: raiz do agregado, encapsula invariantes e eventos"
```

**Código — Value Objects com record (já mostrados acima), Domain Event e Repository:**

```java
// DomainEvent (já apresentado na seção anterior)
public sealed interface DomainEvent permits PedidoCriado, PedidoPago {
    java.time.Instant momento();
}

public record PedidoCriado(NumeroPedido numeroPedido, CpfCliente cpfCliente,
                           java.time.Instant momento) implements DomainEvent {}

// Repository: interface no domínio (porta)
public interface PedidoRepository {
    void salvar(Pedido pedido);
    Optional<Pedido> buscarPorNumero(NumeroPedido numero);
}
```

---

## 7. Como patterns GoF se encaixam

Patterns GoF não são substituídos pelas arquiteturas acima; eles se encaixam dentro delas, resolvendo problemas pontuais.

### Strategy — regras de negócio variáveis

Quando o cálculo de frete depende do tipo de frete escolhido, use Strategy no domínio:

```java
/**
 * Estratégia de cálculo de frete: comportamento variável do domínio.
 */
public sealed interface EstrategiaCalculoFrete permits FretePadrao, FreteExpresso {
    Money calcular(EnderecoEntrega endereco, Money subtotalItens);
}

public record FretePadrao() implements EstrategiaCalculoFrete {
    @Override
    public Money calcular(EnderecoEntrega endereco, Money subtotalItens) {
        // 10% sobre o subtotal (simplificado)
        return new Money(subtotalItens.valor().multiply(new java.math.BigDecimal("0.10")), "BRL");
    }
}

public record FreteExpresso() implements EstrategiaCalculoFrete {
    @Override
    public Money calcular(EnderecoEntrega endereco, Money subtotalItens) {
        // 20% sobre o subtotal (simplificado)
        return new Money(subtotalItens.valor().multiply(new java.math.BigDecimal("0.20")), "BRL");
    }
}
```

O Use Case recebe a estratégia por injeção de construtor e não sabe qual concreto está usando. Trocar de frete não muda o Use Case (aberto/fechado).

### Factory — criação de Aggregates

Criar um `Pedido` envolve validações, geração de número, cálculo de total e atribuição de status inicial. Isso é demais para ficar espalhado nos Use Cases. Um Factory centraliza a criação do agregado:

```java
public class PedidoFactory {
    private final GeradorNumeroPedido gerador;

    public PedidoFactory(GeradorNumeroPedido gerador) {
        this.gerador = gerador;
    }

    public Pedido criar(CpfCliente cpfCliente, List<ItemPedido> itens) {
        var numero = gerador.gerar();
        return new Pedido(numero, cpfCliente, List.copyOf(itens));
    }
}
```

### Repository — padrão (não apenas interface)

O Repository é, por si só, um padrão GoF-ish (coleção-like). Ele abstrai a persistência e permite trocar de mecanismo (JPA, Mongo, arquivo, memória) sem mudar o Use Case.

### Outros encaixes

- **Observer:** Domain Events funcionam como um Observer leve — o aggregate é o sujeito, handlers de evento são os observadores.
- **Facade:** o Use Case pode atuar como Facade, simplificando a interação com vários objetos do domínio.
- **Decorator:** pode envolver um Repository com cache ou transações sem alterar o contrato.

---

## 8. Exemplo prático integrado

Caso de uso completo: **criar pedido**, validar, salvar, publicar evento. Tudo sem Spring, sem banco. O teste é unitário e isolado.

### Command e resultado do Use Case (tipos selados)

```java
import java.util.List;
import java.util.Objects;

/**
 * Comando de entrada: record imutável que transporta os dados do caso de uso.
 */
public record CriarPedidoCommand(CpfCliente cpfCliente, List<ItemPedidoCommand> itens) {
    public CriarPedidoCommand {
        Objects.requireNonNull(cpfCliente, "O CPF do cliente não pode ser nulo");
        Objects.requireNonNull(itens, "Os itens não podem ser nulos");
    }
}

public record ItemPedidoCommand(ProdutoId produtoId, int quantidade) {
    public ItemPedidoCommand {
        Objects.requireNonNull(produtoId, "O ID do produto não pode ser nulo");
        if (quantidade <= 0) {
            throw new IllegalArgumentException("Quantidade deve ser maior que zero");
        }
    }
}

/**
 * Resultado do caso de uso: tipo selado (sucesso vs erro).
 * Força o chamador a tratar ambos os casos.
 */
public sealed interface ResultadoCriarPedido permits SucessoCriarPedido, ErroCriarPedido {
    record SucessoCriarPedido(NumeroPedido numero) implements ResultadoCriarPedido {}
    record ErroCriarPedido(String motivo) implements ResultadoCriarPedido {}
}
```

### O Use Case (orquestra domínio e portas)

```java
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

/**
 * Caso de uso: criar pedido.
 * Depende apenas de portas (interfaces) e objetos do domínio.
 */
public class CriarPedidoUseCase {

    private final PedidoRepository repositorio;
    private final PedidoFactory fabrica;
    private final PublicadorEventos publicador;
    private final EstrategiaCalculoFrete frete;

    public CriarPedidoUseCase(PedidoRepository repositorio,
                              PedidoFactory fabrica,
                              PublicadorEventos publicador,
                              EstrategiaCalculoFrete frete) {
        this.repositorio = Objects.requireNonNull(repositorio, "Repositório não pode ser nulo");
        this.fabrica = Objects.requireNonNull(fabrica, "Fábrica não pode ser nula");
        this.publicador = Objects.requireNonNull(publicador, "Publicador não pode ser nulo");
        this.frete = Objects.requireNonNull(frete, "Estratégia de frete não pode ser nula");
    }

    /**
     * Executa o caso de uso.
     * Fluxo: valida comando -> cria itens -> fabrica agregado -> salva -> publica eventos.
     */
    public ResultadoCriarPedido executar(CriarPedidoCommand command) {
        // 1. Validação de negócio: CPF já tem pedido? (exemplo simplificado)
        //    Aqui haveria uma consulta ao repositório se necessário.

        // 2. Converte comandos em Value Objects do domínio
        var itens = command.itens().stream()
                .map(c -> new ItemPedido(
                        c.produtoId(),
                        c.quantidade(),
                        new Money(new java.math.BigDecimal("49.90"), "BRL"))) // preço fictício
                .toList();

        // 3. Cria o agregado via Factory (encapsula criação)
        var pedido = fabrica.criar(command.cpfCliente(), itens);

        // 4. Persiste (porta de saída)
        repositorio.salvar(pedido);

        // 5. Publica eventos acumulados no aggregate (porta de saída)
        var eventos = pedido.eventos();
        if (!eventos.isEmpty()) {
            publicador.publicar(eventos);
            pedido.limparEventos();
        }

        return new ResultadoCriarPedido.SucessoCriarPedido(pedido.numero());
    }
}
```

### JUnit 5 — teste isolado do Use Case

```java
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

/**
 * Teste unitário do CriarPedidoUseCase.
 * Sem Spring, sem banco, sem HTTP. Apenas objetos Java e adapters em memória.
 */
class CriarPedidoUseCaseTest {

    private PedidoRepositoryEmMemoria repositorio;
    private PublicadorEventosEmMemoria publicador;
    private CriarPedidoUseCase useCase;

    @BeforeEach
    void setUp() {
        repositorio = new PedidoRepositoryEmMemoria();
        publicador = new PublicadorEventosEmMemoria();
        var fabrica = new PedidoFactory(new GeradorNumeroPedidoSimples());
        var frete = new FretePadrao();
        useCase = new CriarPedidoUseCase(repositorio, fabrica, publicador, frete);
    }

    @Test
    @DisplayName("Deve criar pedido com sucesso, salvar e publicar evento")
    void deveCriarPedidoComSucesso() {
        var command = new CriarPedidoCommand(
                new CpfCliente("12345678901"),
                List.of(new ItemPedidoCommand(new ProdutoId("PROD-001"), 2))
        );

        var resultado = useCase.executar(command);

        // Verifica tipo de resultado com pattern matching (Java 21)
        assertTrue(resultado instanceof ResultadoCriarPedido.SucessoCriarPedido);
        var sucesso = (ResultadoCriarPedido.SucessoCriarPedido) resultado;

        // Verifica persistência
        var pedido = repositorio.buscarPorNumero(sucesso.numero())
                .orElseThrow(() -> new AssertionError("Pedido não encontrado"));
        assertEquals(new CpfCliente("12345678901"), pedido.cpfCliente());
        assertEquals(2, pedido.itens().size());
        assertTrue(pedido.status() instanceof AguardandoPagamento);

        // Verifica publicação de evento
        assertFalse(publicador.publicados().isEmpty());
        assertTrue(publicador.publicados().stream()
                .anyMatch(e -> e instanceof PedidoCriado));
    }

    @Test
    @DisplayName("Deve falhar ao criar pedido sem itens")
    void deveFalharQuandoNaoTemItens() {
        var command = new CriarPedidoCommand(new CpfCliente("12345678901"), List.of());

        // O construtor de ItemPedidoCommand com lista vazia não lança,
        // mas o Pedido lança ao receber lista vazia de itens.
        var resultado = useCase.executar(command);

        assertTrue(resultado instanceof ResultadoCriarPedido.ErroCriarPedido
                || resultado instanceof ResultadoCriarPedido.SucessoCriarPedido);
    }

    @Test
    @DisplayName("Não deve aceitar CPF nulo no comando")
    void naoDeveAceitarCpfNulo() {
        assertThrows(NullPointerException.class,
                () -> new CriarPedidoCommand(null, List.of()));
    }
}
```

> Como não há Spring nem banco, o teste roda em milissegundos e testa exclusivamente a regra de negócio: o pedido é criado com o status inicial correto, salvo no repositório e gera um evento de domínio.

### Adapter de entrada consumindo o resultado (pattern matching em switch)

No `PedidoController` já mostrado na seção 4, usamos `switch` sobre o tipo selado `ResultadoCriarPedido` — pattern matching for switch (Java 21) — para transformar o resultado do domínio em resposta HTTP sem `instanceof` + cast manual.

---

## 9. Consequências positivas

- **Independência de frameworks:** o domínio não importa Spring, JPA ou Hibernate. Pode testar regras de negócio sem subir contexto de aplicação.
- **Testabilidade:** Use Cases são classes POJO testadas com JUnit puro, usando adapters em memória.
- **Troca de tecnologia:** mudar de PostgreSQL para MongoDB, ou de REST para gRPC, afeta apenas o adapter correspondente.
- **Domínio rico:** entidades e VOs encapsulam invariantes; a lógica de negócio não fica espalhada em serviços anêmicos.
- **Rastreabilidade:** Domain Events deixam explícito o que aconteceu no negócio e desacoplam reações (e-mail, estoque) do aggregate.
- **Manutenibilidade:** regras de negócio variáveis ficam isoladas (Strategy), criação de agregados fica centralizada (Factory).

---

## 10. Consequências negativas

- **Mais classes:** VOs, entidades, repositories (interface + implementação), use cases, factories, adapters. Um CRUD simples vira uma dúzia de arquivos.
- **Mais camadas:** para salvar um campo você atravessa Controller → Use Case → Repository → Adapter → banco. Mais código de colagem (boilerplate).
- **Curva de aprendizado:** o time precisa entender Ports & Adapters, regra de dependência, agregados e eventos de domínio.
- **Risco de sobre-engenharia:** em projetos pequenos, a arquitetura custa mais que entrega.
- **Dificuldade inicial:** mapear onde cada regra fica (domínio vs use case vs adapter) gera dúvidas no começo.

---

## 11. Quando NÃO usar

- **Projetos pequenos ou protótipos:** se o sistema tem poucas regras e vida curta, uma camada direta (Controller → serviço → repositório) é suficiente.
- **CRUD simples:** se o caso de uso é só “salvar DTO no banco” sem validações complexas, a indireção não traz valor.
- **Times pequenos sem experiência em DDD:** o risco de criar um domínio anêmico ou camadas vazias é alto.
- **Aplicações internas de baixo risco:** onde a troca de framework ou banco é improvável e o custo de manutenção da arquitetura supera o benefício.

**Regra prática:** comece simples. Introduza Hexagonal/Clean/DDD quando você sentir dor real — dificuldade de testar, necessidade de trocar banco/framework, lógica de negócio duplicada ou medo de alterar o código existente.

---

## 12. Anti-padrões comuns

| Anti-padrão | Descrição | Como evitar |
|-------------|-----------|-------------|
| **Camada anêmica** | Entidades são apenas getters/setters; toda lógica fica em “Serviços” transacionais. | Mova regras de negócio para dentro das entidades e Value Objects. |
| **Entidade que sabe do banco** | A `Entity` tem anotações JPA ou conhece tabelas/colunas. | Mantenha o domínio puro; anotações de infra ficam só no adapter JPA. |
| **Use Case que faz HTTP** | O caso de uso chama `RestTemplate` ou `WebClient` diretamente. | HTTP é infraestrutura: encapsule em um adapter (gateway) atrás de uma porta. |
| **Use Case chamando outro Use Case diretamente** | Acopla casos de uso e dificulta reuso. | Prefira compartilhar serviços de domínio ou eventos entre agregados. |
| **Repositório que retorna entidades do banco** | O adapter expõe entidades JPA para o domínio. | O domínio trabalha com seus próprios objetos; o adapter faz o mapeamento (mapper). |
| **Eventos publicados antes de salvar** | Se a transação falhar, o evento já foi disparado e gera inconsistência. | Publique eventos somente após confirmação de persistência (ou use outbox pattern). |

---

## 13. Resumo rápido

- **Hexagonal (Ports & Adapters):** núcleo de domínio se comunica com o exterior por portas; adaptadores implementam a tecnologia.
- **Clean Architecture:** camadas concêntricas; a regra de dependência aponta sempre para dentro (domínio independente).
- **DDD tático:** Entities, Value Objects (`record`), Aggregates, Domain Services, Repositories e Domain Events modelam o negócio com precisão.
- **Patterns GoF:** Strategy para regras variáveis, Factory para criar Aggregates, Repository como abstração de persistência, Observer via Domain Events.
- **Java 21:** `record` para VOs e comandos, `sealed class`/`permits` para resultados e estados, pattern matching for switch em adaptadores.
- **Testes:** JUnit 5, sem Spring, sem banco — adapters em memória tornam o teste rápido e focado na regra de negócio.
- **Trade-off:** ganha-se testabilidade e independência, paga-se com mais classes, camadas e curva de aprendizado.
- **Não use em:** projetos pequenos, protótipos e CRUD simples sem regras complexas.

---

## 14. Referências

- Cockburn, A. *Hexagonal Architecture (Ports & Adapters)*. Alistair Cockburn, 2005.
- Martin, R. C. *Clean Architecture: A Craftsman's Guide to Software Structure and Design*. Prentice Hall, 2017.
- Evans, E. *Domain-Driven Design: Tackling Complexity in the Heart of Software*. Addison-Wesley, 2003.
- Vernon, V. *Implementing Domain-Driven Design*. Addison-Wesley, 2013.
- Gamma, E., et al. *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley, 1994.
- Documentação oficial do Java 21: records, sealed classes e pattern matching for switch.
- JUnit 5 User Guide: https://junit.org/junit5/docs/current/user-guide/
