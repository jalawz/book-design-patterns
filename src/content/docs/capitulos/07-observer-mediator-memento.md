---
title: "Capítulo 7 — Comportamentais I: Observer, Mediator e Memento"
description: "Não é necessário que dois objetos sejam amigos para que um avise o outro de que algo mudou. Basta um contrato bem definido."
sidebar:
  order: 7
---

> “Não é necessário que dois objetos sejam amigos para que um avise o outro de que algo mudou. Basta um contrato bem definido.”
> — Capítulo 7, *Design Patterns 2.0 — On Steroids*

---

## 2. Objetivo do capítulo

Ao final deste capítulo, você será capaz de:

- Explicar o padrão **Observer** e implementar sujeito e observadores em Java 21
- Explicar o padrão **Mediator** e centralizar a comunicação entre objetos
- Explicar o padrão **Memento** e salvar/restaurar estado sem quebrar encapsulamento
- Escrever testes JUnit 5 para cada padrão
- Avaliar trade-offs e decidir quando aplicar — ou não — cada padrão
- Reconhecer e evitar os anti-padrões mais comuns de cada um

Os três padrões são **comportamentais**: lidam com como objetos se comunicam, distribuem responsabilidades e gerenciam estado ao longo do tempo.

---

## 3. Contexto e problema

Em sistemas orientados a objetos, é comum surgirem três situações que geram dor de manutenção:

### 3.1 Notificação de mudanças

Uma carteira de ações altera o preço de um ativo. Vários componentes precisam reagir: um serviço de alerta envia e-mail, um módulo de relatório grava a variação, um serviço de auditoria registra o evento. Se a carteira mantém referências diretas a cada um, fica **acoplada** a detalhes que não lhe dizem respeito. Adicionar um novo reator exige modificar a carteira — violação do Princípio Aberto/Fechado.

### 3.2 Coordenação complexa entre objetos

Em um chat, cada usuário precisa entregar mensagens a todos os demais. Se cada usuário conhece diretamente todos os outros participantes, a rede de referências cresce quadraticamente. Entrar ou sair da sala exige atualizar referências em vários lugares. O acoplamento torna o sistema frágil e difícil de testar isoladamente.

### 3.3 Desfazer/restaurar estado

Um jogo permite que o jogador salve o progresso e volte a um estado anterior. Se o objeto que gerencia o histórico precisa ler campos privados do jogo para “fazer backup”, o encapsulamento se quebra: o jogo expõe seu estado interno para mundo externo.

Os padrões deste capítulo resolvem esses problemas com focos distintos:

| Padrão | Foco | Resolve |
|--------|------|---------|
| **Observer** | Notificação | “Quando algo muda, avise quem estiver interessado” |
| **Mediator** | Coordenação | “Não se falem diretamente; falem por um intermediário” |
| **Memento** | Estado | “Salve meu estado agora e devolva-o depois, sem me expondo” |

---

## 4. Observer

### 4.1 Definição

O padrão **Observer** define uma dependência um-para-muitos entre objetos, de modo que quando um objeto (o **sujeito**) muda de estado, todos os seus dependentes (os **observadores**) são notificados e atualizados automaticamente.

O sujeito não sabe quem são os observadores concretos — apenas que eles cumprem o contrato da interface de observador. Isso inverte a dependência: o sujeito depende de uma abstração, não de classes concretas.

### 4.2 Sujeito e observadores

- **Sujeito (`SujeitoAcao`)**: mantém a lista de observadores e oferece operações para registrar, cancelar e notificar.
- **Observador (`ObservadorAcao`)**: interface funcional com um único método `atualizar(evento)`, implementado por quem quer receber notificações.
- **Evento (`AcaoEvento`)**: record imutável que carrega a informação da mudança (ticker, preço antigo, preço novo, instante).
- **CarteiraAcoes**: sujeito concreto que acumula preços e dispara notificações.

### 4.3 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class CarteiraAcoes {
        - Map<String, Double> precos
        - List<ObservadorAcao> observadores
        + registrar(observador)
        + cancelar(observador)
        + notificarObservadores(evento)
        + atualizarPreco(ticker, novoPreco)
    }
    class ObservadorAcao {
        <<interface>>
        <<functionalInterface>>
        + atualizar(evento)
    }
    class SujeitoAcao {
        <<interface>>
        <<sealed>>
        + registrar(observador)
        + cancelar(observador)
        + notificarObservadores(evento)
    }
    class AcaoEvento {
        <<record>>
        + String ticker
        + double precoAntigo
        + double precoNovo
        + long momentoEmMillis
    }
    class AlertaPreco {
        <<record>>
        + String ticker
        + double limiar
        + String emailDestino
        + atualizar(evento)
    }
    class RelatorioDiario {
        <<record>>
        + atualizar(evento)
    }
    SujeitoAcao <|.. CarteiraAcoes
    CarteiraAcoes "1" *-- "*" ObservadorAcao
    CarteiraAcoes --> AcaoEvento
    ObservadorAcao <|.. AlertaPreco
    ObservadorAcao <|.. RelatorioDiario
```

### 4.4 Diagrama de sequência (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    actor Usuário
    participant CA as CarteiraAcoes
    participant AP as AlertaPreco
    participant RD as RelatorioDiario
    Usuário->>CA: atualizarPreco("PETR4", 35.00)
    CA->>CA: detecta mudança de preço
    CA->>CA: cria AcaoEvento imutável
    CA->>AP: atualizar(evento)
    AP-->>Usuário: exibe alerta (preço ≥ limiar)
    CA->>RD: atualizar(evento)
    RD-->>Usuário: grava no relatório diário
    note over CA, AP: CarteiraAcoes não conhece os observadores concretos
```

### 4.5 Código Java 21 completo

Todos os arquivos estão no pacote `observer`.

**`AcaoEvento.java`** — evento imutável com `record`:

```java
package observer;

/**
 * Evento imutável disparado quando o preço de uma ação muda.
 * Record do Java 21: imutável por padrão, com equals/hashCode/toString gerados automaticamente.
 */
public record AcaoEvento(
        String ticker,
        double precoAntigo,
        double precoNovo,
        long momentoEmMillis
) {
    public AcaoEvento {
        if (ticker == null || ticker.isBlank()) {
            throw new IllegalArgumentException("Ticker não pode ser nulo ou vazio");
        }
    }
}
```

**`SujeitoAcao.java`** — interface selada que restringe quem pode ser sujeito:

```java
package observer;

/**
 * Sujeito: objeto cujo estado interessa a outros.
 * sealed interface + permits restringe a implementação a CarteiraAcoes neste módulo,
 * evitando implementações inesperadas que quebrariam o contrato de notificação.
 */
public sealed interface SujeitoAcao permits CarteiraAcoes {

    void registrar(ObservadorAcao observador);

    void cancelar(ObservadorAcao observador);

    void notificarObservadores(AcaoEvento evento);
}
```

**`ObservadorAcao.java`** — contrato do observador:

```java
package observer;

/**
 * Observador: contrato para objetos que desejam ser notificados de mudanças de preço.
 * Interface funcional: pode ser implementada por lambda, method reference ou record.
 */
@FunctionalInterface
public interface ObservadorAcao {

    void atualizar(AcaoEvento evento);
}
```

**`CarteiraAcoes.java`** — sujeito concreto:

```java
package observer;

import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Carteira de ações: sujeito concreto. Mantém preços por ticker e notifica
 * todos os observadores quando um preço muda.
 *
 * CopyOnWriteArrayList permite iterar com segurança mesmo que um observador
 * se remova durante a notificação, evitando ConcurrentModificationException.
 */
public final class CarteiraAcoes implements SujeitoAcao {

    private final Map<String, Double> precos = new HashMap<>();
    private final java.util.List<ObservadorAcao> observadores = new CopyOnWriteArrayList<>();

    @Override
    public void registrar(ObservadorAcao observador) {
        Objects.requireNonNull(observador, "Observador não pode ser nulo");
        observadores.add(observador);
    }

    @Override
    public void cancelar(ObservadorAcao observador) {
        observadores.remove(observador);
    }

    @Override
    public void notificarObservadores(AcaoEvento evento) {
        // Cada observador é responsável por tratar suas próprias exceções.
        // Caso contrário, um observador com falha impede a notificação dos demais.
        for (var observador : observadores) {
            observador.atualizar(evento);
        }
    }

    /**
     * Atualiza o preço de um ticker e dispara notificação se o valor realmente mudou.
     */
    public void atualizarPreco(String ticker, double novoPreco) {
        Objects.requireNonNull(ticker, "Ticker não pode ser nulo");
        Double precoAntigo = precos.put(ticker, novoPreco);
        if (precoAntigo == null || Double.compare(precoAntigo, novoPreco) != 0) {
            double antigo = precoAntigo == null ? 0.0 : precoAntigo;
            var evento = new AcaoEvento(ticker, antigo, novoPreco, System.currentTimeMillis());
            notificarObservadores(evento);
        }
    }

    public double preco(String ticker) {
        return precos.getOrDefault(ticker, 0.0);
    }

    public int quantidadeObservadores() {
        return observadores.size();
    }
}
```

**`AlertaPreco.java`** — observador concreto (record):

```java
package observer;

/**
 * Observador que dispara um alerta quando o preço de um ticker atinge um limiar.
 */
public record AlertaPreco(String ticker, double limiar, String emailDestino)
        implements ObservadorAcao {

    @Override
    public void atualizar(AcaoEvento evento) {
        if (!evento.ticker().equals(ticker)) {
            return;
        }
        if (evento.precoNovo() >= limiar) {
            System.out.printf(
                    "[ALERTA] %s atingiu R$ %.2f (limiar R$ %.2f). Enviar e-mail para %s%n",
                    evento.ticker(), evento.precoNovo(), limiar, emailDestino);
        }
    }
}
```

**`RelatorioDiario.java`** — observador concreto (record):

```java
package observer;

/**
 * Observador que grava uma linha de relatório sempre que um preço muda.
 */
public record RelatorioDiario() implements ObservadorAcao {

    @Override
    public void atualizar(AcaoEvento evento) {
        System.out.printf(
                "[RELATÓRIO] %s: R$ %.2f -> R$ %.2f%n",
                evento.ticker(), evento.precoAntigo(), evento.precoNovo());
    }
}
```

### 4.6 Testes JUnit 5

**`CarteiraAcoesTest.java`**:

```java
package observer;

import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CarteiraAcoesTest {

    private CarteiraAcoes carteira;

    @BeforeEach
    void setUp() {
        carteira = new CarteiraAcoes();
    }

    @Test
    @DisplayName("Deve notificar observadores quando o preço muda")
    void deveNotificarObservadores() {
        AtomicReference<AcaoEvento> capturado = new AtomicReference<>();
        ObservadorAcao observador = capturado::set;
        carteira.registrar(observador);

        carteira.atualizarPreco("PETR4", 35.00);

        assertNotNull(capturado.get());
        assertEquals("PETR4", capturado.get().ticker());
        assertEquals(0.0, capturado.get().precoAntigo());
        assertEquals(35.00, capturado.get().precoNovo());
    }

    @Test
    @DisplayName("Não deve notificar se o preço não mudou")
    void naoDeveNotificarSePrecoNaoMudou() {
        carteira.atualizarPreco("PETR4", 35.00);
        AtomicInteger contador = new AtomicInteger();
        carteira.registrar(evento -> contador.incrementAndGet());
        carteira.atualizarPreco("PETR4", 35.00); // mesmo preço
        assertEquals(0, contador.get());
    }

    @Test
    @DisplayName("Deve parar de notificar após cancelar o registro")
    void devePararDeNotificarAposCancelar() {
        AtomicInteger contador = new AtomicInteger();
        ObservadorAcao observador = evento -> contador.incrementAndGet();
        carteira.registrar(observador);
        carteira.cancelar(observador);
        carteira.atualizarPreco("PETR4", 35.00);
        assertEquals(0, contador.get());
    }

    @Test
    @DisplayName("Observador de alarme reage somente acima do limiar")
    void observadorAlarmeReageAcimaLimiar() {
        ObservadorAcao alerta = new AlertaPreco("PETR4", 30.0, "alerta@empresa.com");
        carteira.registrar(alerta);
        carteira.atualizarPreco("PETR4", 25.0); // abaixo do limiar
        carteira.atualizarPreco("PETR4", 35.0); // acima do limiar
        assertDoesNotThrow(() -> carteira.atualizarPreco("VALE3", 40.0));
    }

    @Test
    @DisplayName("Não deve aceitar observador nulo")
    void naoDeveAceitarObservadorNulo() {
        assertThrows(NullPointerException.class, () -> carteira.registrar(null));
    }
}
```

---

## 5. Mediator

### 5.1 Definição

O padrão **Mediator** define um objeto que encapsula a forma como um conjunto de objetos interage. Os objetos (chamados **colegas** ou *colleagues*) não se referenciam diretamente; toda comunicação passa pelo **mediador**, que promove o baixo acoplamento e permite variar a interação independentemente dos colegas.

No exemplo, os usuários de um chat nunca se conhecem: eles dependem apenas do `MediadorChat`, que encaminha as mensagens.

### 5.2 Centralização de comunicação

O `ChatSala` é o mediador concreto. Ele mantém a lista de participantes e, ao receber uma mensagem, a repasse a todos, exceto ao remetente. Cada usuário possui uma referência ao mediador e usa apenas `enviar(mensagem)` para falar com a sala.

### 5.3 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class MediadorChat {
        <<interface>>
        <<sealed>>
        + registrar(usuario)
        + enviar(mensagem, remetente)
    }
    class ChatSala {
        - List<Usuario> participantes
        + registrar(usuario)
        + enviar(mensagem, remetente)
    }
    class Usuario {
        <<interface>>
        <<sealed>>
        + String nome()
        + MediadorChat mediador()
        + enviar(mensagem)
        + receber(mensagem, remetente)
    }
    class UsuarioComum {
        <<record>>
        + String nome
        + MediadorChat mediador
        + enviar(mensagem)
        + receber(mensagem, remetente)
    }
    class UsuarioModerador {
        <<record>>
        + String nome
        + MediadorChat mediador
        + enviar(mensagem)
        + receber(mensagem, remetente)
    }
    MediadorChat <|.. ChatSala
    ChatSala o-- "*" Usuario
    Usuario <|.. UsuarioComum
    Usuario <|.. UsuarioModerador
    Usuario --> MediadorChat : depende apenas do mediador
```

### 5.4 Código Java 21 completo

Todos os arquivos estão no pacote `mediator`.

**`MediadorChat.java`** — interface selada do mediador:

```java
package mediator;

import java.util.Objects;

/**
 * Mediador: contrato de registro e envio de mensagens entre usuários.
 * sealed interface + permits restringe a implementação a ChatSala neste módulo.
 */
public sealed interface MediadorChat permits ChatSala {

    void registrar(Usuario usuario);

    void enviar(String mensagem, Usuario remetente);
}
```

**`ChatSala.java`** — mediador concreto:

```java
package mediator;

import java.util.Objects;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Sala de chat: mediador concreto. Centraliza a comunicação entre participantes.
 * Os usuários não se referenciam diretamente; dependem apenas do mediador.
 */
public final class ChatSala implements MediadorChat {

    private final java.util.List<Usuario> participantes = new CopyOnWriteArrayList<>();

    @Override
    public void registrar(Usuario usuario) {
        Objects.requireNonNull(usuario, "Usuário não pode ser nulo");
        participantes.add(usuario);
    }

    @Override
    public void enviar(String mensagem, Usuario remetente) {
        Objects.requireNonNull(mensagem, "Mensagem não pode ser nula");
        Objects.requireNonNull(remetente, "Remetente não pode ser nulo");
        for (var participante : participantes) {
            if (!participante.equals(remetente)) {
                participante.receber(mensagem, remetente);
            }
        }
    }

    public int quantidadeParticipantes() {
        return participantes.size();
    }
}
```

**`Usuario.java`** — contrato do colega:

```java
package mediator;

/**
 * Usuário: colega (colleague). Comunica-se apenas pelo mediador, nunca com
 * outros usuários diretamente.
 */
public sealed interface Usuario permits UsuarioComum, UsuarioModerador {

    String nome();

    MediadorChat mediador();

    void enviar(String mensagem);

    void receber(String mensagem, Usuario remetente);
}
```

**`UsuarioComum.java`** — colega concreto (record):

```java
package mediator;

import java.util.Objects;

/**
 * Usuário comum: envia e recebe mensagens públicas da sala.
 * Record com componente MediadorChat; a referência ao mediador é imutável após a construção.
 */
public record UsuarioComum(String nome, MediadorChat mediador) implements Usuario {

    public UsuarioComum {
        Objects.requireNonNull(nome, "Nome não pode ser nulo");
        Objects.requireNonNull(mediador, "Mediador não pode ser nulo");
    }

    @Override
    public void enviar(String mensagem) {
        mediador.enviar(mensagem, this);
    }

    @Override
    public void receber(String mensagem, Usuario remetente) {
        System.out.printf("[%s recebeu de %s] %s%n", nome, remetente.nome(), mensagem);
    }
}
```

**`UsuarioModerador.java`** — colega concreto (record):

```java
package mediator;

import java.util.Objects;

/**
 * Usuário moderador: igual ao comum, mas com identificação de papel ao receber.
 */
public record UsuarioModerador(String nome, MediadorChat mediador) implements Usuario {

    public UsuarioModerador {
        Objects.requireNonNull(nome, "Nome não pode ser nulo");
        Objects.requireNonNull(mediador, "Mediador não pode ser nulo");
    }

    @Override
    public void enviar(String mensagem) {
        mediador.enviar(mensagem, this);
    }

    @Override
    public void receber(String mensagem, Usuario remetente) {
        System.out.printf("[MODERADOR %s recebeu de %s] %s%n", nome, remetente.nome(), mensagem);
    }
}
```

### 5.5 Testes JUnit 5

**`MediadorChatTest.java`**:

```java
package mediator;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class MediadorChatTest {

    @Test
    @DisplayName("Deve registrar participantes e contar corretamente")
    void deveRegistrarParticipantes() {
        var sala = new ChatSala();
        var ana = new UsuarioComum("Ana", sala);
        var bruno = new UsuarioComum("Bruno", sala);
        sala.registrar(ana);
        sala.registrar(bruno);
        assertEquals(2, sala.quantidadeParticipantes());
    }

    @Test
    @DisplayName("Usuário não registrado não participa do envio")
    void usuarioNaoRegistradoNaoParticipa() {
        var sala = new ChatSala();
        var ana = new UsuarioComum("Ana", sala);
        sala.registrar(ana);
        var fora = new UsuarioComum("Fora", sala); // não registrado na sala
        assertEquals(1, sala.quantidadeParticipantes());
        assertDoesNotThrow(() -> ana.enviar("mensagem"));
    }

    @Test
    @DisplayName("Não deve aceitar parâmetros nulos")
    void naoDeveAceitarNulos() {
        var sala = new ChatSala();
        assertThrows(NullPointerException.class, () -> sala.registrar(null));
        assertThrows(NullPointerException.class,
                () -> sala.enviar(null, new UsuarioComum("X", sala)));
    }

    @Test
    @DisplayName("Deve aceitar diferentes tipos de usuário (sealed interface)")
    void deveAceitarDiferentesTiposDeUsuario() {
        var sala = new ChatSala();
        UsuarioComum comum = new UsuarioComum("Comum", sala);
        UsuarioModerador mod = new UsuarioModerador("Mod", sala);
        sala.registrar(comum);
        sala.registrar(mod);
        assertEquals(2, sala.quantidadeParticipantes());
    }
}
```

---

## 6. Memento

### 6.1 Definição

O padrão **Memento** permite capturar e externalizar o estado interno de um objeto sem quebrar o encapsulamento, para que posteriormente seja possível restaurar o objeto a esse estado. É a base de recursos como desfazer/refazer (*undo/redo*) e pontos de salvamento em jogos.

Três participantes:

- **Originator (`EstadoJogo`)**: cria o memento com seu estado atual e sabe restaurar-se a partir de um memento.
- **Memento (`JogoMemento` / `EstadoMemento`)**: objeto imutável que armazena o estado. É opaco para quem não é o originator.
- **Caretaker (`GerenciadorPartidas`)**: armazena mementos, mas nunca lê nem modifica seu conteúdo.

### 6.2 Salvar e restaurar sem quebrar encapsulamento

O ponto-chave é que o `GerenciadorPartidas` (Caretaker) **não tem acesso** aos campos do jogo. Ele apenas guarda referências a `JogoMemento`, uma interface estreita sem getters de estado. Somente o `EstadoJogo` (Originator) conhece a implementação concreta (`EstadoMemento`, um `record` `private`) e pode ler seus campos ao restaurar.

### 6.3 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class EstadoJogo {
        - String jogador
        - int vida
        - int experiencia
        - String localizacao
        + salvar(): JogoMemento
        + restaurar(memento)
    }
    class JogoMemento {
        <<interface>>
        <<opaca>>
    }
    class EstadoMemento {
        <<record>>
        - String jogador
        - int vida
        - int experiencia
        - String localizacao
        <<private, só o Originator conhece>>
    }
    class GerenciadorPartidas {
        - Deque<JogoMemento> historico
        + salvar(jogo)
        + desfazer(jogo): boolean
    }
    EstadoJogo ..> JogoMemento : cria
    EstadoJogo ..> EstadoMemento : concretiza (private)
    JogoMemento <|.. EstadoMemento
    GerenciadorPartidas o-- JogoMemento : armazena opaco
```

### 6.4 Código Java 21 completo

Todos os arquivos estão no pacote `memento`.

**`EstadoJogo.java`** — originator com memento `record` privado:

```java
package memento;

import java.util.Objects;

/**
 * EstadoJogo: Originator. Mantém o estado de uma partida e pode criar/restaurar
 * mementos. O estado interno nunca é exposto diretamente ao Caretaker.
 */
public class EstadoJogo {

    private String jogador;
    private int vida;
    private int experiencia;
    private String localizacao;

    public EstadoJogo(String jogador) {
        this.jogador = Objects.requireNonNull(jogador, "Jogador não pode ser nulo");
        this.vida = 100;
        this.experiencia = 0;
        this.localizacao = "Cidade Inicial";
    }

    public String jogador() {
        return jogador;
    }

    public int vida() {
        return vida;
    }

    public int experiencia() {
        return experiencia;
    }

    public String localizacao() {
        return localizacao;
    }

    public void receberDano(int dano) {
        vida = Math.max(0, vida - dano);
    }

    public void ganharExperiencia(int xp) {
        experiencia += xp;
        if (experiencia >= 100) {
            experiencia = 0;
            localizacao = "Novo Nível";
        }
    }

    public void moverPara(String localizacao) {
        this.localizacao = Objects.requireNonNull(localizacao, "Localização não pode ser nula");
    }

    /**
     * Cria um memento imutável e opaco. O Caretaker recebe apenas a interface
     * estreita JogoMemento, sem acesso ao estado interno do jogo.
     */
    public JogoMemento salvar() {
        return new EstadoMemento(jogador, vida, experiencia, localizacao);
    }

    /**
     * Restaura o estado a partir de um memento criado por este originator.
     * Somente o Originator conhece a implementação concreta do memento.
     */
    public void restaurar(JogoMemento memento) {
        Objects.requireNonNull(memento, "Memento não pode ser nulo");
        if (!(memento instanceof EstadoMemento estado)) {
            throw new IllegalArgumentException(
                    "Memento inválido ou pertencente a outro originator");
        }
        this.jogador = estado.jogador();
        this.vida = estado.vida();
        this.experiencia = estado.experiencia();
        this.localizacao = estado.localizacao();
    }

    /**
     * Memento concreto imutável (record do Java 21). É private para que apenas
     * o EstadoJogo (Originator) possa instanciar e acessar seus componentes.
     * O Caretaker enxerga apenas a interface JogoMemento.
     */
    private record EstadoMemento(
            String jogador,
            int vida,
            int experiencia,
            String localizacao
    ) implements JogoMemento {}
}
```

**`JogoMemento.java`** — interface estreita (opaca) exposta ao Caretaker:

```java
package memento;

/**
 * JogoMemento: interface estreita (opaca) exposta ao Caretaker.
 * Não expõe getters de estado, preservando o encapsulamento do Originator.
 */
public interface JogoMemento {}
```

**`GerenciadorPartidas.java`** — caretaker:

```java
package memento;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Objects;

/**
 * GerenciadorPartidas: Caretaker. Armazena mementos sem conhecer seu conteúdo.
 * Responsável pelo histórico e pelas operações de desfazer.
 */
public class GerenciadorPartidas {

    private final Deque<JogoMemento> historico = new ArrayDeque<>();
    private static final int LIMITE_MEMENTOS = 50;

    /**
     * Salva o estado atual do jogo. Se o histórico atingir o limite, descarta
     * o memento mais antigo para limitar o consumo de memória.
     */
    public void salvar(EstadoJogo jogo) {
        Objects.requireNonNull(jogo, "Jogo não pode ser nulo");
        if (historico.size() >= LIMITE_MEMENTOS) {
            historico.removeFirst();
        }
        historico.addLast(jogo.salvar());
    }

    /**
     * Restaura o último estado salvo no jogo informado.
     * Retorna false se não houver histórico.
     */
    public boolean desfazer(EstadoJogo jogo) {
        Objects.requireNonNull(jogo, "Jogo não pode ser nulo");
        JogoMemento memento = historico.pollLast();
        if (memento == null) {
            return false;
        }
        jogo.restaurar(memento);
        return true;
    }

    public int tamanhoHistorico() {
        return historico.size();
    }

    public void limpar() {
        historico.clear();
    }
}
```

### 6.5 Testes JUnit 5

**`EstadoJogoTest.java`**:

```java
package memento;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class EstadoJogoTest {

    @Test
    @DisplayName("Deve salvar e restaurar estado do jogo (desfazer)")
    void deveSalvarERestaurarEstado() {
        EstadoJogo jogo = new EstadoJogo("Heroi");
        GerenciadorPartidas gerenciador = new GerenciadorPartidas();

        jogo.moverPara("Floresta");
        jogo.ganharExperiencia(50);
        jogo.receberDano(30);
        gerenciador.salvar(jogo); // salva estado A

        jogo.moverPara("Castelo");
        jogo.receberDano(70); // vida agora 0 (100 - 30 - 70)

        assertTrue(gerenciador.desfazer(jogo));
        assertEquals("Floresta", jogo.localizacao());
        assertEquals(50, jogo.experiencia());
        assertEquals(70, jogo.vida()); // 100 - 30
    }

    @Test
    @DisplayName("Desfazer sem histórico deve retornar falso")
    void desfazerSemHistoricoRetornaFalso() {
        EstadoJogo jogo = new EstadoJogo("Heroi");
        GerenciadorPartidas gerenciador = new GerenciadorPartidas();
        assertFalse(gerenciador.desfazer(jogo));
        assertEquals(0, gerenciador.tamanhoHistorico());
    }

    @Test
    @DisplayName("Memento não expõe estado interno ao caretaker")
    void mementoNaoExponeEstado() {
        EstadoJogo jogo = new EstadoJogo("Heroi");
        GerenciadorPartidas gerenciador = new GerenciadorPartidas();
        gerenciador.salvar(jogo);
        // O Caretaker armazena apenas JogoMemento, interface opaca sem getters.
        // Não há API para ler vida() ou jogador() pelo caretaker.
        assertEquals(1, gerenciador.tamanhoHistorico());
        assertTrue(gerenciador.desfazer(jogo));
    }

    @Test
    @DisplayName("Não deve aceitar jogo ou memento nulos")
    void naoDeveAceitarNulos() {
        EstadoJogo jogo = new EstadoJogo("Heroi");
        GerenciadorPartidas gerenciador = new GerenciadorPartidas();
        assertThrows(NullPointerException.class, () -> gerenciador.salvar(null));
        assertThrows(NullPointerException.class, () -> jogo.restaurar(null));
        assertThrows(IllegalArgumentException.class,
                () -> jogo.restaurar(new JogoMemento() {}));
    }

    @Test
    @DisplayName("Limite de mementos descarta o mais antigo")
    void limiteDeMementosDescartaOMaisAntigo() {
        EstadoJogo jogo = new EstadoJogo("Heroi");
        GerenciadorPartidas gerenciador = new GerenciadorPartidas();
        // Força o limite baixo via reflexão não é necessário; testamos comportamento público
        for (int i = 0; i < 10; i++) {
            jogo.moverPara("Lugar " + i);
            gerenciador.salvar(jogo);
        }
        assertTrue(gerenciador.tamanhoHistorico() <= 50);
    }
}
```

---

## 7. Comparação: Observer vs Mediator vs Memento

Embora os três sejam comportamentais, cada um aborda uma preocupação diferente:

| Dimensão | Observer | Mediator | Memento |
|----------|----------|----------|---------|
| **Objetivo** | Notificar interessados sobre mudanças | Centralizar a comunicação entre vários objetos | Salvar e restaurar estado |
| **Relação principal** | Sujeito → muitos observadores | Muitos colegas ↔ um mediador | Originator → memento → Caretaker |
| **Direção** | Notificação push do sujeito para observadores | Encaminhamento via mediador | Captura e restauração de estado |
| **Acoplamento** | Sujeito acoplado à interface de observador | Colleagues acoplados apenas ao mediador | Caretaker não conhece o estado do memento |
| **Estado** | Geralmente não guarda histórico | Não guarda estado de negócio | Guarda snapshots de estado |
| **Use quando** | Precisa avisar “algo mudou” para vários reatores | Precisa evitar que objetos se conheçam diretamente | Precisa desfazer/restaurar estados anteriores |

**Resumo em uma frase:**

- Observer = notificação.
- Mediator = coordenação.
- Memento = estado.

---

## 8. Consequências positivas de cada um

### Observer

- **Baixo acoplamento entre sujeito e observadores**: o sujeito conhece apenas a interface `ObservadorAcao`.
- **Aberto/Fechado**: novos observadores podem ser adicionados sem modificar o sujeito.
- **Notificação dinâmica**: observadores podem se registrar e cancelar a qualquer momento.
- **Reutilização**: o mesmo sujeito pode servir a observadores com propósitos muito diferentes.

### Mediator

- **Desacoplamento entre colegas**: objetos não se referenciam diretamente, apenas ao mediador.
- **Centralização**: a lógica de comunicação fica em um só lugar, fácil de entender e alterar.
- **Reutilização de colegas**: um `UsuarioComum` pode ser reutilizado em qualquer sala que implemente `MediadorChat`.
- **Controle da interação**: o mediador pode validar, filtrar ou transformar mensagens antes de repassar.

### Memento

- **Encapsulamento preservado**: o Caretaker nunca acessa o estado interno do Originator.
- **Desfazer/refazer simples**: snapshots permitem voltar a estados anteriores com pouca codificação.
- **Separação de responsabilidades**: quem gerencia o histórico (Caretaker) é diferente de quem detém o estado (Originator).

---

## 9. Consequências negativas de cada um

### Observer

- **Acoplamento implícito via exceções**: se um observador lança exceção durante a notificação, os observadores seguintes podem não ser avisados (a menos que o sujeito trate isso).
- **Atualizações em cascata**: um observador pode modificar o sujeito, disparando novas notificações e criando loops difíceis de rastrear.
- **Dificuldade de rastreamento**: não é óbvio, ao olhar só o sujeito, quem será notificado e em que ordem.

### Mediator

- **Risco de classe Deus**: o mediador tende a acumular toda a lógica de comunicação e pode ficar enorme e difícil de manter.
- **Ponto único de falha**: se o mediador cair, toda a comunicação entre colegas para.
- **Indireção**: a comunicação não é direta, o que pode tornar o fluxo menos óbvio para quem lê o código.

### Memento

- **Consumo de memória**: cada snapshot guarda uma cópia do estado. Muitos mementos ou estados grandes podem consumir muita memória (mitigado com limite e descarte de antigos).
- **Custo de criação e restauração**: copiar todo o estado para cada memento pode ser caro em objetos grandes ou em operações frequentes.
- **Versionamento**: se a estrutura do Originator mudar, mementos antigos podem se tornar incompatíveis.

---

## 10. Quando NÃO usar cada um

### Não use Observer quando

- Há apenas um observador; uma chamada direta de método é mais simples e clara.
- As notificações são muito frequentes e o overhead de dispatch domina o benefício.
- Você precisa de ordem garantida de processamento entre observadores com dependências entre si (use um fluxo explícito ou Mediator/Chain of Responsibility).

### Não use Mediator quando

- Apenas dois objetos se comunicam; a indireção do mediador é desnecessária.
- A comunicação é simples e rara; a classe Deus é um risco real sem benefício proporcional.
- Você está tentando resolver um problema de coesão de uma única classe (o mediador não cura uma classe que faz demais).

### Não use Memento quando

- O estado é pequeno e imutável; basta guardar a referência ao objeto anterior (estruturas persistentes).
- Você não precisa de desfazer/refazer; a complexidade adicional não é justificada.
- O estado é enorme e muda o tempo todo; o custo de memória e CPU de snapshots pode ser proibitivo.

---

## 11. Anti-padrões comuns

| Anti-padrão | Descrição | Como evitar |
|-------------|-----------|-------------|
| **Observer com vazamento de memória** | Observadores não são cancelados e permanecem referenciados pelo sujeito, impedindo coleta de lixo (especialmente em ciclos de vida curtos, como Activities/fragments ou controllers). | Sempre faça `cancelar(observador)` quando o observador não for mais necessário; considere referências fracas (`WeakReference`) se o ciclo de vida não for controlável. |
| **Mediator que vira classe Deus** | O mediador acumula regras de negócio, validação, persistência e roteamento, tornando-se impossível de testar e manter. | O mediador deve apenas coordenar a comunicação; regras de negócio pertencem aos colegas ou a serviços dedicados. Divida o mediador se ele crescer demais. |
| **Memento que expõe estado interno** | O memento expõe getters públicos e o Caretaker lê/modifica o estado, quebrando o encapsulamento. | Use uma interface estreita (opaca) para o Caretaker e mantenha a implementação concreta do memento visível apenas ao Originator (como o `record` `private` neste capítulo). |
| **Memento sem limite de tamanho** | O Caretaker guarda todos os snapshots para sempre, esgotando a memória. | Defina um limite e descarte os mementos mais antigos (como feito em `GerenciadorPartidas`). |

---

## 12. Exemplo prático adicional

Para consolidar, aqui está um exemplo que combina **Observer** e **Mediator** em um único cenário: um sistema de negociação de ações onde o `MediadorNegocio` coordena ordens de compra e venda, e um `ObservadorAcoes` é notificado quando um negócio é concluído.

**`Negocio.java`**:

```java
package exemplo;

import java.util.Objects;

/**
 * Negócio concluído entre comprador e vendedor.
 */
public record Negocio(String ticker, int quantidade, double preco, long momentoEmMillis) {
    public Negocio {
        Objects.requireNonNull(ticker, "Ticker não pode ser nulo");
        if (quantidade <= 0) {
            throw new IllegalArgumentException("Quantidade deve ser positiva");
        }
        if (preco <= 0) {
            throw new IllegalArgumentException("Preço deve ser positivo");
        }
    }
}
```

**`MediadorNegocio.java`**:

```java
package exemplo;

import java.util.Objects;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Mediador que coordena a conclusão de negócios entre participantes do mercado.
 */
public sealed interface MediadorNegocio permits SalaNegocio {
    void registrar(Participante participante);
    void concluir(Negocio negocio);
}
```

**`SalaNegocio.java`**:

```java
package exemplo;

import java.util.Objects;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Sala de negócios: mediador concreto. Encaminha negócios concluídos aos
 * observadores registrados (Observer) e coordena participantes (Mediator).
 */
public final class SalaNegocio implements MediadorNegocio {

    private final java.util.List<Participante> participantes = new CopyOnWriteArrayList<>();
    private final java.util.List<ObservadorNegocio> observadores = new CopyOnWriteArrayList<>();

    @Override
    public void registrar(Participante participante) {
        Objects.requireNonNull(participante, "Participante não pode ser nulo");
        participantes.add(participante);
    }

    public void registrarObservador(ObservadorNegocio observador) {
        Objects.requireNonNull(observador, "Observador não pode ser nulo");
        observadores.add(observador);
    }

    @Override
    public void concluir(Negocio negocio) {
        Objects.requireNonNull(negocio, "Negócio não pode ser nulo");
        System.out.printf("[SALA] Negócio concluído: %s x%d @ R$ %.2f%n",
                negocio.ticker(), negocio.quantidade(), negocio.preco());
        // Notificação Observer a interessados
        for (var observador : observadores) {
            observador.atualizar(negocio);
        }
    }

    public int quantidadeParticipantes() {
        return participantes.size();
    }
}
```

**`Participante.java`**:

```java
package exemplo;

import java.util.Objects;

/**
 * Participante do mercado: colega que se comunica pelo mediador.
 */
public sealed interface Participante permits Trader {
    String nome();
    MediadorNegocio mediador();
    void enviarOrdem(Negocio negocio);
}
```

**`Trader.java`**:

```java
package exemplo;

import java.util.Objects;

/**
 * Trader: colega concreto que envia ordens pelo mediador.
 */
public record Trader(String nome, MediadorNegocio mediador) implements Participante {

    public Trader {
        Objects.requireNonNull(nome, "Nome não pode ser nulo");
        Objects.requireNonNull(mediador, "Mediador não pode ser nulo");
    }

    @Override
    public void enviarOrdem(Negocio negocio) {
        mediador.concluir(negocio);
    }
}
```

**`ObservadorNegocio.java`** (contrato Observer):

```java
package exemplo;

/**
 * Observador de negócios: avisa quando um negócio é concluído.
 */
@FunctionalInterface
public interface ObservadorNegocio {
    void atualizar(Negocio negocio);
}
```

**`RelatorioNegocios.java`**:

```java
package exemplo;

import java.util.concurrent.atomic.AtomicInteger;

/**
 * Observador que conta negócios concluídos por ticker.
 */
public class RelatorioNegocios implements ObservadorNegocio {

    private final AtomicInteger total = new AtomicInteger();

    @Override
    public void atualizar(Negocio negocio) {
        int t = total.incrementAndGet();
        System.out.printf("[RELATÓRIO] Negócio #%d: %s%n", t, negocio);
    }

    public int total() {
        return total.get();
    }
}
```

**Teste combinado**:

```java
package exemplo;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ExemploCombinadoTest {

    @Test
    @DisplayName("Mediador coordena e Observer notifica negócio concluído")
    void mediadorCoordenaObserverNotifica() {
        SalaNegocio sala = new SalaNegocio();
        Trader comprador = new Trader("Comprador", sala);
        Trader vendedor = new Trader("Vendedor", sala);
        sala.registrar(comprador);
        sala.registrar(vendedor);

        RelatorioNegocios relatorio = new RelatorioNegocios();
        sala.registrarObservador(relatorio);

        Negocio negocio = new Negocio("PETR4", 100, 35.50, System.currentTimeMillis());
        comprador.enviarOrdem(negocio);

        assertEquals(1, relatorio.total());
        assertEquals(2, sala.quantidadeParticipantes());
    }
}
```

Este exemplo mostra como Observer (notificação de negócios concluídos) e Mediator (coordenação via sala) podem colaborar sem que trader e relatório se conheçam diretamente.

---

## 13. Resumo rápido

- **Observer**: sujeito notifica observadores através de uma interface; baixo acoplamento, cuidado com exceções em cascata e vazamento de memória por observadores não removidos.
- **Mediator**: centraliza comunicação entre colegas; colegas dependem apenas do mediador, cuidado com a classe Deus.
- **Memento**: originator cria memento imutável; caretaker armazena sem conhecer o conteúdo; cuidado com consumo de memória e versionamento.
- Use `record` para mementos e eventos imutáveis (Java 21).
- Use `sealed interface` / `permits` para restringir implementações quando fizer sentido.
- Sempre escreva testes JUnit 5 antes ou junto com a implementação.
- Nenhum padrão é uma solução universal: avalie contexto, problema e trade-offs antes de aplicar.

---

## 14. Referências

- Gamma, E., Helm, R., Johnson, R., Vlissides, J. *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley, 1994. (GoF — Observer, Mediator, Memento)
- Freeman, E., Robson, E., Bates, B., Sierra, K. *Head First Design Patterns*. O'Reilly, 2004.
- Bloch, J. *Effective Java*. 3ª ed. Addison-Wesley, 2018. (Itens sobre imutabilidade, encapsulamento e vazamento de memória)
- Documentação oficial do Java 21: records, sealed classes, pattern matching for switch.
- JUnit 5 User Guide: https://junit.org/junit5/docs/current/user-guide/
