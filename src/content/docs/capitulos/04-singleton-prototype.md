---
title: "Capítulo 4 — Criação de Objetos II: Singleton e Prototype"
description: "Não é porque você pode ter apenas uma instância que deve ter apenas uma instância."
sidebar:
  order: 4
---

> "Não é porque você pode ter apenas uma instância que deve ter apenas uma instância."
> — Anônimo (provavelmente um desenvolvedor frustrado com testes unitários)

---

## 2. Objetivo do capítulo

Ao final deste capítulo, você deverá ser capaz de:

- Implementar o padrão **Singleton** de forma segura em Java 21, entendendo quando ele é útil e, mais importante, quando evitá-lo.
- Implementar o padrão **Prototype** para criar novos objetos clonando um modelo existente, distinguindo cópia rasa de cópia profunda.
- Avaliar trade-offs entre Singleton e injeção de dependência (DI), especialmente no que diz respeito à testabilidade.
- Reconhecer anti-padrões comuns, como Singleton com estado mutável e Prototype com `clone()` raso perigoso.

O foco está em Java 21 LTS: `record`, classes sealed, pattern matching for switch, `var` e blocos de texto (text blocks) quando fizerem sentido.

---

## 3. Contexto e problema

Em muitos sistemas surgem duas necessidades opostas, mas relacionadas:

1. **Uma única instância:** alguma parte do aplicativo deve garantir que exista exatamente um objeto de certo tipo — por exemplo, uma configuração global, um pool de conexões, um logger ou um cache. Criar várias instâncias desperdiça memória ou pior, causa inconsistência de estado.
2. **Criar objetos a partir de um modelo:** às vezes é mais barato ou mais conveniente copiar um objeto já existente do que construir um do zero — por exemplo, um documento complexo com centenas de campos, um modelo de relatório pré-configurado ou um objeto de domínio com estado caro de montar.

O padrão **Singleton** atende a primeira necessidade. O padrão **Prototype** atende a segunda.

---

## 4. Singleton

### 4.1 Definição

Singleton é um padrão criacional que garante que uma classe tenha **exatamente uma instância** e fornece um **ponto de acesso global** a ela.

A classe é responsável por:
- Impedir a criação de novas instâncias por terceiros (construtor privado).
- Criar e armazenar sua própria instância única.
- Expor um método estático de acesso.

### 4.2 Implementação segura em Java 21

Existem duas abordagens recomendadas em Java 21. A primeira, usando `enum`, é a preferida pelo *Effective Java* (Joshua Bloch) porque é imune a problemas de serialização e reflexão. A segunda, usando `static final` com classe interna estática (Holder), é útil quando você precisa de uma classe comum (não `enum`) ou de lazy initialization mais explícita.

#### Abordagem A: `enum` (recomendada)

```java
package br.livro.cap04.singleton;

/**
 * Configuracao implementa Singleton via enum.
 *
 * Vantagens do enum em Java:
 * - Instância única garantida pela JVM.
 * - Serialização automática e segura (não recria instancia ao desserializar).
 * - Proteção contra reflexão (não permite instanciar outro objeto via Constructors.newInstance).
 * - Thread-safe por padrão.
 */
public enum Configuracao {

    INSTANCIA;

    private String ambiente;
    private int timeoutSegundos;

    Configuracao() {
        this.ambiente = "producao";
        this.timeoutSegundos = 30;
    }

    public String getAmbiente() {
        return ambiente;
    }

    public void setAmbiente(String ambiente) {
        this.ambiente = ambiente;
    }

    public int getTimeoutSegundos() {
        return timeoutSegundos;
    }

    public void setTimeoutSegundos(int timeoutSegundos) {
        this.timeoutSegundos = timeoutSegundos;
    }
}
```

Uso:

```java
Configuracao cfg = Configuracao.INSTANCIA;
cfg.setAmbiente("homologacao");
```

#### Abordagem B: `static final` com classe Holder (lazy initialization)

```java
package br.livro.cap04.singleton;

/**
 * ConexaoBanco implementa Singleton com lazy initialization
 * usando a idiomática classe Holder (initialization-on-demand holder).
 *
 * A instancia eh criada apenas na primeira chamada a getInstancia(),
 * e a inicializacao da classe Holder eh garantida thread-safe pela JVM.
 */
public final class ConexaoBanco {

    private ConexaoBanco() {
        // simulacao de inicializacao cara (abertura de pool, etc.)
    }

    private static final class Holder {
        static final ConexaoBanco INSTANCIA = new ConexaoBanco();
    }

    public static ConexaoBanco getInstancia() {
        return Holder.INSTANCIA;
    }

    public void executarQuery(String sql) {
        System.out.println("Executando: " + sql);
    }
}
```

**Por que não usar `synchronized` no método `getInstance()`?** Funciona, mas impõe um custo de sincronização em todas as chamadas, mesmo depois da instância já existir. O Holder elimina esse custo.

**Por que não usar `Double-Checked Locking`?** Em Java 21 ainda funciona se feito corretamente com `volatile`, mas é mais fácil de errar e não traz vantagem real sobre o Holder.

### 4.3 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class Configuracao {
        <<enum>>
        INSTANCIA
        -String ambiente
        -int timeoutSegundos
        +Configuracao()
        +getAmbiente() String
        +setAmbiente(String)
        +getTimeoutSegundos() int
        +setTimeoutSegundos(int)
    }
    class ConexaoBanco {
        <<singleton>>
        -ConexaoBanco()
        +static getInstancia() ConexaoBanco
        +executarQuery(String)
    }
    class Holder {
        <<static inner class>>
        +static final ConexaoBanco INSTANCIA
    }
    Holder --> ConexaoBanco : cria
```

### 4.4 Testes JUnit 5

```java
package br.livro.cap04.singleton;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ConfiguracaoTest {

    @Test
    @DisplayName("Deve retornar sempre a mesma instancia (enum)")
    void deveRetornarMesmaInstancia() {
        Configuracao c1 = Configuracao.INSTANCIA;
        Configuracao c2 = Configuracao.INSTANCIA;
        assertSame(c1, c2, "Singleton deve retornar a mesma referencia");
    }

    @Test
    @DisplayName("Estado eh compartilhado entre todas as referencias")
    void estadoCompartilhadoEntreReferencias() {
        Configuracao c1 = Configuracao.INSTANCIA;
        c1.setAmbiente("homologacao");

        Configuracao c2 = Configuracao.INSTANCIA;
        assertEquals("homologacao", c2.getAmbiente(),
                     "Alteracao em uma referencia reflete em todas, pois eh a mesma instancia");
    }

    @Test
    @DisplayName("Nao deve ser possivel instanciar diretamente (enum nao tem construtor publico)")
    void naoPermiteInstanciaDireta() {
        // Compilacao falharia se tentassemos 'new Configuracao()'.
        // Apenas verificamos que INSTANCIa nao eh null.
        assertNotNull(Configuracao.INSTANCIA);
    }
}
```

```java
package br.livro.cap04.singleton;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ConexaoBancoTest {

    @Test
    @DisplayName("getInstancia() deve retornar a mesma instancia")
    void deveRetornarMesmaInstancia() {
        ConexaoBanco c1 = ConexaoBanco.getInstancia();
        ConexaoBanco c2 = ConexaoBanco.getInstancia();
        assertSame(c1, c2);
    }

    @Test
    @DisplayName("Construtor eh privado, nao e acessivel externamente")
    void construtorPrivado() {
        // Nao eh possivel chamar 'new ConexaoBanco()' de fora da classe.
        // Apenas verificamos que a instancia existe.
        assertNotNull(ConexaoBanco.getInstancia());
    }
}
```

---

## 5. Prototype

### 5.1 Definição

Prototype é um padrão criacional que cria **novos objetos copiando um objeto existente** (o protótipo), em vez de instanciar diretamente por construtor. É útil quando:

- O custo de criar um objeto do zero é alto (ex: consulta a banco, leitura de arquivo, validação complexa).
- Você quer variações de um objeto já configurado, mantendo a estrutura base.
- O tipo exato do objeto a ser criado só é conhecido em tempo de execução.

### 5.2 `clone()` vs cópia manual

Em Java, a interface `Cloneable` e o método `Object.clone()` existem, mas são amplamente considerados **quebrados e verbosos**:

- `clone()` retorna `Object`, exigindo cast.
- `CloneNotSupportedException` é checked, embora rara.
- Cópia feita por `clone()` é **rasa (shallow)**: campos de referência apontam para os mesmos objetos do original, o que pode gerar bugs difíceis de rastrear.

A abordagem moderna em Java 21 é preferir **cópia manual** via:
- **Construtor de cópia** (copy constructor): `Documento(Documento outro)`.
- **Método estático fábrica**: `static Documento copiar(Documento outro)`.
- **Método de instância com `record`**: `comTitulo(...)` (estilo wither), que retorna uma nova instância com um campo alterado.

Quando precisar de `clone()` (ex: compatibilidade com frameworks legais), sobrescreva-o fazendo **cópia profunda (deep copy)** dos campos mutáveis.

### 5.3 Código Java 21 completo

Abaixo, um exemplo com `record` imutável (cópia trivial e segura) e uma classe mutável com cópia profunda manual.

```java
package br.livro.cap04.prototype;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Interface Prototipo: contrato para clonagem.
 * O parametro de tipo T permite retorno tipado sem cast.
 */
public interface Prototipo<T> {

    /**
     * Cria e retorna uma copia deste prototipo.
     *
     * @return nova instancia equivalente (ou equivalente com modificacoes)
     */
    T clonar();
}

/**
 * Endereco eh um record imutavel.
 * Como eh imutavel, a copia pode compartilhar a mesma referencia com seguranca.
 */
public record Endereco(String rua, String cidade, String cep) {}

/**
 * ModeloDocumento e um record imutavel que implementa Prototipo.
 *
 * Como e imutavel, clonar e barato: basta retornar uma nova instancia
 * com a lista defensivamente copiada. Nao ha risco de aliasing.
 */
public record ModeloDocumento(String titulo, String corpo, List<String> tags)
        implements Prototipo<ModeloDocumento> {

    public ModeloDocumento {
        // copia defensiva da lista para nao expor a referencia interna
        tags = List.copyOf(Objects.requireNonNullElseGet(tags, ArrayList::new));
    }

    /**
     * Cria copia rasa-safe: campos imutaveis (String) sao compartilhados,
     * a lista de tags e copiada.
     */
    @Override
    public ModeloDocumento clonar() {
        return new ModeloDocumento(titulo, corpo, new ArrayList<>(tags));
    }

    /**
     * Wither: retorna um novo ModeloDocumento com o titulo alterado,
     * mantendo o restante. Estilo funcional, muito usado com records.
     */
    public ModeloDocumento comTitulo(String novoTitulo) {
        return new ModeloDocumento(novoTitulo, corpo, tags);
    }

    public ModeloDocumento comTag(String novaTag) {
        List<String> novasTags = new ArrayList<>(tags);
        novasTags.add(novaTag);
        return new ModeloDocumento(titulo, corpo, novasTags);
    }
}

/**
 * Comentario e um record imutavel usado dentro de DocumentoEditavel.
 */
public record Comentario(String autor, String texto) {}

/**
 * DocumentoEditavel e uma classe mutavel que ilustra copias rasa vs profunda.
 *
 * Nao implementa Cloneable de proposito: preferimos copia manual via
 * construtor de copia e metodo clonar(), mais expressivo e seguro.
 */
public sealed class DocumentoEditavel permits Relatório, Fatura {
    protected String id;
    protected String conteudo;
    protected List<Comentario> comentarios;
    protected Endereco endereco;

    protected DocumentoEditavel() {
        this.comentarios = new ArrayList<>();
    }

    /**
     * Construtor de copia: copia rasa por default.
     * Campos imutaveis (String, Endereco) sao compartilhados;
     * a lista de comentarios e copiada, mas os Comentario sao imutaveis,
     * entao eh seguro compartilhar as referencias.
     */
    protected DocumentoEditavel(DocumentoEditavel outro) {
        this.id = outro.id;
        this.conteudo = outro.conteudo;
        this.endereco = outro.endereco; // imutavel, compartilhamento seguro
        this.comentarios = new ArrayList<>(outro.comentarios); // copia da lista
    }

    /**
     * Clonagem profunda manual. Como Comentario e Endereco sao records imutaveis,
     * nao e necessario clonar seus campos internos.
     */
    public DocumentoEditavel clonar() {
        return copiar(this);
    }

    /**
     * Metodo fabricade copia estatico. Poderia retornar subtipos
     (Relatorio ou Fatura) com pattern matching for switch em Java 21.
     */
    public static DocumentoEditavel copiar(DocumentoEditavel original) {
        return switch (original) {
            case Relatório r -> new Relatório(r);
            case Fatura f -> new Fatura(f);
            default -> new DocumentoEditavel(original) {};
        };
    }

    // getters e setters
    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getConteudo() {
        return conteudo;
    }

    public void setConteudo(String conteudo) {
        this.conteudo = conteudo;
    }

    public List<Comentario> getComentarios() {
        return List.copyOf(comentarios); // devolve copia imutavel
    }

    public void adicionarComentario(Comentario comentario) {
        this.comentarios.add(Objects.requireNonNull(comentario));
    }

    public Endereco getEndereco() {
        return endereco;
    }

    public void setEndereco(Endereco endereco) {
        this.endereco = endereco;
    }
}

/**
 * Relatório e uma subclasse concreta de DocumentoEditavel.
 * Possui campo proprio e construtor de copia que chama super(outro).
 */
public final class Relatório extends DocumentoEditavel {
    private String sumarioExecutivo;

    public Relatório() {
        super();
    }

    protected Relatório(DocumentoEditavel outro) {
        super(outro);
        if (outro instanceof Relatório r) {
            this.sumarioExecutivo = r.sumarioExecutivo;
        }
    }

    @Override
    public Relatório clonar() {
        return new Relatório(this);
    }

    public String getSumarioExecutivo() {
        return sumarioExecutivo;
    }

    public void setSumarioExecutivo(String sumarioExecutivo) {
        this.sumarioExecutivo = sumarioExecutivo;
    }
}

/**
 * Fatura e outra subclasse concreta.
 */
public final class Fatura extends DocumentoEditavel {
    private String numeroFatura;
    private double valor;

    public Fatura() {
        super();
    }

    protected Fatura(DocumentoEditavel outro) {
        super(outro);
        if (outro instanceof Fatura f) {
            this.numeroFatura = f.numeroFatura;
            this.valor = f.valor;
        }
    }

    @Override
    public Fatura clonar() {
        return new Fatura(this);
    }

    public String getNumeroFatura() {
        return numeroFatura;
    }

    public void setNumeroFatura(String numeroFatura) {
        this.numeroFatura = numeroFatura;
    }

    public double getValor() {
        return valor;
    }

    public void setValor(double valor) {
        this.valor = valor;
    }
}
```

### 5.4 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    direction TB
    class Prototipo~T~ {
        <<interface>>
        +clonar() T
    }

    class Endereco {
        <<record>>
        +String rua
        +String cidade
        +String cep
    }

    class Comentario {
        <<record>>
        +String autor
        +String texto
    }

    class ModeloDocumento {
        <<record>>
        +String titulo
        +String corpo
        +List~String~ tags
        +clonar() ModeloDocumento
        +comTitulo(String) ModeloDocumento
        +comTag(String) ModeloDocumento
    }

    class DocumentoEditavel {
        <<sealed>>
        -String id
        -String conteudo
        -List~Comentario~ comentarios
        -Endereco endereco
        +DocumentoEditavel()
        +DocumentoEditavel(DocumentoEditavel)
        +clonar() DocumentoEditavel
        +static copiar(DocumentoEditavel) DocumentoEditavel
    }

    class Relatorio {
        <<final>>
        +String sumarioExecutivo
        +clonar() Relatorio
    }

    class Fatura {
        <<final>>
        +String numeroFatura
        +double valor
        +clonar() Fatura
    }

    Prototipo~T~ <|.. ModeloDocumento
    Prototipo~T~ <|.. DocumentoEditavel
    DocumentoEditavel <|-- Relatorio
    DocumentoEditavel <|-- Fatura
    DocumentoEditavel o-- Endereco
    DocumentoEditavel o-- Comentario : lista
```

### 5.5 Testes JUnit 5

```java
package br.livro.cap04.prototype;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

class ModeloDocumentoTest {

    @Test
    @DisplayName("clonar() deve criar instancia diferente com mesmo conteudo")
    void clonarCriaInstanciaDiferente() {
        ModeloDocumento original = new ModeloDocumento(
                "Relatorio Anual",
                "Conteudo inicial",
                List.of("financeiro", "2024")
        );

        ModeloDocumento copia = original.clonar();

        assertNotSame(original, copia, "Devem ser objetos diferentes");
        assertEquals(original.titulo(), copia.titulo());
        assertEquals(original.corpo(), copia.corpo());
        assertEquals(original.tags(), copia.tags());
    }

    @Test
    @DisplayName("Copia deve ser independente: alterar lista da copia nao afeta original")
    void copiaIndependenteDaLista() {
        ModeloDocumento original = new ModeloDocumento(
                "Doc", "corpo", List.of("tag1")
        );

        ModeloDocumento copia = original.clonar();
        copia = copia.comTag("tag2");

        assertEquals(1, original.tags().size());
        assertEquals(2, copia.tags().size());
    }

    @Test
    @DisplayName("comTitulo() deve retornar novo record com titulo alterado")
    void comTituloCriaNovoRecord() {
        ModeloDocumento original = new ModeloDocumento("Antigo", "corpo", List.of());
        ModeloDocumento modificado = original.comTitulo("Novo");

        assertNotSame(original, modificado);
        assertEquals("Novo", modificado.titulo());
        assertEquals("Antigo", original.titulo());
    }
}
```

```java
package br.livro.cap04.prototype;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class DocumentoEditavelTest {

    @Test
    @DisplayName("clonar() de DocumentoEditavel deve criar copia independente")
    void clonarCriaCopiaIndependente() {
        DocumentoEditavel original = new DocumentoEditavel();
        original.setId("1");
        original.setConteudo("Conteudo original");
        original.adicionarComentario(new Comentario("Ana", "Primeiro comentario"));

        DocumentoEditavel copia = original.clonar();
        copia.setConteudo("Conteudo alterado na copia");
        copia.adicionarComentario(new Comentario("Joao", "Comentario na copia"));

        assertNotSame(original, copia);
        assertEquals("Conteudo original", original.getConteudo());
        assertEquals("Conteudo alterado na copia", copia.getConteudo());
        assertEquals(1, original.getComentarios().size());
        assertEquals(2, copia.getComentarios().size());
    }

    @Test
    @DisplayName("Relatorio clonar preserva tipo e sumario executivo")
    void relatorioClonarPreservaTipoESumario() {
        Relatório original = new Relatório();
        original.setId("R1");
        original.setConteudo("Conteudo do relatorio");
        original.setSumarioExecutivo("Resumo executivo aqui");

        Relatório copia = (Relatório) original.clonar();

        assertInstanceOf(Relatório.class, copia);
        assertEquals("Resumo executivo aqui", copia.getSumarioExecutivo());
        assertNotSame(original, copia);
    }

    @Test
    @DisplayName("Metodo estatico copiar() com pattern matching for switch")
    void copiarEstaticoPreservaTipo() {
        DocumentoEditavel original = new Fatura();
        original.setId("F1");
        ((Fatura) original).setNumeroFatura("NF-001");
        ((Fatura) original).setValor(1500.0);

        DocumentoEditavel copia = DocumentoEditavel.copiar(original);

        assertInstanceOf(Fatura.class, copia);
        assertEquals("NF-001", ((Fatura) copia).getNumeroFatura());
        assertEquals(1500.0, ((Fatura) copia).getValor(), 0.001);
    }
}
```

---

## 6. Comparação: Singleton vs Projeto com Injeção de Dependência

O Singleton oferece acesso global fácil, mas esse é precisamente seu problema. Em aplicações modernas Java (Spring, Jakarta EE, Micronaut, etc.), a **injeção de dependência (DI)** é quase sempre preferível.

| Critério | Singleton | Injeção de Dependência |
|----------|-----------|------------------------|
| Escopo | Geralmente único por JVM | Configurável (singleton, request, prototype, etc.) |
| Testabilidade | Difícil: estado global persiste entre testes | Fácil: injete mocks ou stubs |
| Acoplamento | Classes dependem diretamente da classe Singleton | Classes dependem de interfaces/abstrações |
| Ciclo de vida | Controlado pela própria classe | Controlado pelo container DI |
| Substituibilidade | Difícil de trocar implementação | Fácil via configuração |

### Exemplo: logger com Singleton vs DI

Singleton (evite):

```java
public class MeuServico {
    private static final Logger LOG = Logger.getInstancia(); // acoplamento forte
    // ...
}
```

Problema: em teste unitário, você não consegue facilmente substituir `Logger` por um mock sem mexer no código-fonte ou usar reflexão.

Com DI:

```java
public interface Logger {
    void info(String mensagem);
}

public class MeuServico {
    private final Logger logger;

    public MeuServico(Logger logger) {
        this.logger = logger;
    }
}
```

No teste:

```java
Logger mock = mock(Logger.class);
MeuServico servico = new MeuServico(mock);
```

**Conclusão:** Use Singleton apenas quando a unicidade for uma exigência *intrínseca* do domínio (ex: realmente só pode existir um pool de conexões). Para tudo o mais, prefira DI e deixe o container gerenciar o escopo.

---

## 7. Consequências positivas de cada um

### Singleton
- Garante unicidade de instância (útil para pools, caches, hardware abstracto).
- Ponto de acesso global conveniente sem passar referência por parâmetro.
- Controle centralizado sobre inicialização e destruição.

### Prototype
- Evita custo de construção repetida de objetos complexos.
- Permite clonar em tempo de execução sem conhecer a classe concreta (depende de abstração).
- Records imutáveis tornam cópia barata e segura por natureza.
- Suporte a variações via withers (`comX(...)`) sem poluir construtores.

---

## 8. Consequências negativas de cada um

### Singleton (especialmente testabilidade e estado global)

- **Estado global:** qualquer parte do sistema pode modificar a instância, criando dependências ocultas e efeitos colaterais difíceis de rastrear.
- **Dificulta testes unitários:** testes não são isolados; o estado de um teste vazia para outro. Você precisa de mecanismos de "reset" entre testes, o que é frágil.
- **Viola o Princípio da Responsabilidade Única:** a classe gerencia o próprio ciclo de vida e a regra de negócio.
- **Dificulta paralelismo:** se o Singleton tem estado mutável, exige sincronização, gerando contention.
- **Difícil de estender:** substituir a implementação exige alterar chamadas diretas (`NomeDaClasse.INSTANCIA`).

### Prototype

- **Cópia rasa perigosa:** se não fizer cópia profunda dos campos mutáveis, original e cópia compartilham objetos, gerando bugs de ação à distância.
- **Complexidade de clone hierárquico:** subclasses precisam implementar cópia correta dos próprios campos, fácil de esquecer ao adicionar novos campos.
- **`Object.clone()` é problemático:** checked exception, retorno `Object`, sem garantia de contrato. Evite em código novo.
- **Performance:** cópia profunda de objetos grandes pode ser cara; avalie se um construtor direto não seria mais simples.

---

## 9. Quando NÃO usar cada um

### Não use Singleton quando:
- O objeto precisa de estado diferente por teste, por requisição ou por usuário (use DI com escopo apropriado).
- A classe tem estado mutável compartilhado (vira fonte de bugs de concorrência).
- Você está apenas querendo "acesso global fácil" sem pensar na arquitetura (esse é o sintoma mais comum de abuso).
- A unicidade não é uma exigência real de negócio (ex: um `Formatter` ou `Validator` sem estado pode ser instanciado à vontade).

### Não use Prototype quando:
- A construção do objeto é barata e simples (um construtor direto é mais claro).
- Você precisa de cópia rasa e não entende as implicações de aliasing.
- A hierarquia de classes muda constantemente e ninguém lembra de atualizar os construtores de cópia (manutenção frágil).
- A imutabilidade resolve o problema: um `record` com withers costuma ser suficiente, sem a necessidade de uma interface `Prototipo`.

---

## 10. Anti-padrões comuns

### Anti-padrão 1: Singleton com estado mutável

```java
// NÃO FAÇA ISSO em produção sem pensar duas vezes
public class ContadorGlobal {
    private static ContadorGlobal instancia;
    private int valor;

    private ContadorGlobal() {}

    public static ContadorGlobal getInstancia() {
        if (instancia == null) {
            instancia = new ContadorGlobal();
        }
        return instancia;
    }

    public int incrementarEObter() {
        return ++valor; // estado mutável global: pesadelo para testes e concorrência
    }
}
```

Por que é ruim: testes interferem uns nos outros, não há isolamento, e em ambiente multithread exige sincronização explícita.

**Alternativa:** remova o estado mutável ou injete o contador como dependência.

### Anti-padrão 2: Prototype com clone raso perigoso

```java
// NÃO FAÇA ISSO se a lista for mutável e compartilhada
public class RelatorioRaso implements Cloneable {
    private List<String> linhas;

    @Override
    protected Object clone() throws CloneNotSupportedException {
        return super.clone(); // copia a REFERENCIA da lista, nao a lista
    }
}
```

Se você clonar e adicionar uma linha na cópia, estará alterando a lista do original. Use cópia profunda:

```java
@Override
public RelatorioRaso clonar() {
    RelatorioRaso copia = new RelatorioRaso();
    copia.linhas = new ArrayList<>(this.linhas); // copia profunda da lista
    return copia;
}
```

### Anti-padrão 3: Esquecer de atualizar o construtor de cópia ao adicionar campos

Ao adicionar um novo campo a `DocumentoEditavel`, esquecer de copiá-lo no construtor `DocumentoEditavel(DocumentoEditavel outro)` resulta em cópias com campos nulos ou padrão, silenciosamente incorretos.

**Mitigação:** testar a cópia com todos os campos preenchidos e revisar código de clone em pull requests.

---

## 11. Exemplo prático adicional

Cenário: um sistema de editor de documentos onde o usuário pode criar um "modelo de fatura" (prototype) e gerar várias faturas a partir dele, enquanto uma única `ConfiguracaoImpressora` (Singleton) gerencia a impressora física da rede.

```java
package br.livro.cap04.exemplo;

import br.livro.cap04.prototype.*;
import br.livro.cap04.singleton.Configuracao;

import java.util.List;

public class EditorDeDocumentos {

    public static void main(String[] args) {
        // --- Singleton: configuracao da impressora ---
        Configuracao impressora = Configuracao.INSTANCIA;
        impressora.setAmbiente("escritorio");
        impressora.setTimeoutSegundos(60);

        // --- Prototype: modelo de fatura ---
        Fatura modeloFatura = new Fatura();
        modeloFatura.setNumeroFatura("MODELO-000");
        modeloFatura.setValor(0.0);
        modeloFatura.setConteudo("Fatura padrao da empresa");
        modeloFatura.adicionarComentario(new Comentario("Financeiro", "Verificar tabela de impostos"));

        // Gerar faturas clonando o prototipo
        Fatura faturaClienteA = (Fatura) modeloFatura.clonar();
        faturaClienteA.setNumeroFatura("NF-1001");
        faturaClienteA.setValor(1250.00);
        faturaClienteA.adicionarComentario(new Comentario("Cliente A", "Pagamento a vista"));

        Fatura faturaClienteB = (Fatura) modeloFatura.clonar();
        faturaClienteB.setNumeroFatura("NF-1002");
        faturaClienteB.setValor(890.50);

        System.out.println("Impressora: " + impressora.getAmbiente());
        System.out.println("Modelo: " + modeloFatura.getNumeroFatura() + " - " + modeloFatura.getValor());
        System.out.println("Fatura A: " + faturaClienteA.getNumeroFatura() + " - " + faturaClienteA.getValor());
        System.out.println("Fatura B: " + faturaClienteB.getNumeroFatura() + " - " + faturaClienteB.getValor());

        // Prova que clonagem eh independente
        System.out.println("Comentarios modelo: " + modeloFatura.getComentarios().size());
        System.out.println("Comentarios fatura A: " + faturaClienteA.getComentarios().size());
    }
}
```

**Saída esperada:**

```text
Impressora: escritorio
Modelo: MODELO-000 - 0.0
Fatura A: NF-1001 - 1250.0
Fatura B: NF-1002 - 890.5
Comentarios modelo: 1
Comentarios fatura A: 2
```

Note que o modelo continua com 1 comentário, enquanto a fatura A tem 2: a cópia profunda da lista de comentários evitou vazamento de estado entre cópias.

---

## 12. Resumo rápido

- **Singleton:** garante uma única instância e acesso global. Em Java 21, prefira `enum`; use `static final` com Holder se precisar de classe comum ou lazy initialization.
- **Prototype:** cria objetos clonando um modelo. Prefira cópia manual (construtor de cópia / fábrica) a `Object.clone()`. Use `record` imutável quando possível — cópia é barata e segura.
- **DI > Singleton:** para a maioria dos casos, injeção de dependência é mais testável e menos acoplada do que Singleton.
- **Estado global é perigoso:** Singleton com estado mutável dificulta testes e concorrência. Evite quando possível.
- **Cópia rasa mata:** no Prototype, copie profundamente campos mutáveis; senão, original e clone compartilharão objetos.
- **Nem sempre é preciso:** se a construção é barata, use construtor direto. Se imutabilidade basta, use `record` com withers.

---

## 13. Referências

- Bloch, J. *Effective Java*, 3ª ed. — Item 3 (Singleton via enum) e Item 11 (sobrescrever clone com cuidado).
- Gamma, E. et al. *Design Patterns: Elements of Reusable Object-Oriented Software* — Singleton e Prototype (GOF).
- Oracle. *Java Platform, Standard Edition 21 API Specification* — `java.lang.Cloneable`, `java.lang.Enum`, records.
- *Spring Framework Reference Documentation* — Injeção de dependência e escopos de bean.
