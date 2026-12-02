---
title: "Capítulo 5 — Estruturais I: Adapter e Bridge"
description: "Adaptar não é copiar: é traduzir com propósito. Desacoplar não é fragmentar: é dar liberdade para cada lado evoluir no seu próprio ritmo."
sidebar:
  order: 5
---

> "Adaptar não é copiar: é traduzir com propósito. Desacoplar não é fragmentar: é dar liberdade para cada lado evoluir no seu próprio ritmo."
> — Design Patterns 2.0 — On Steroids, Capítulo 5

## 2. Objetivo do capítulo

Neste capítulo você vai aprender dois padrões estruturais que lidam com a forma como classes e objetos se compõem para formar estruturas maiores:

- **Adapter**: como fazer duas interfaces incompatíveis trabalharem juntas sem alterar o código existente.
- **Bridge**: como separar uma abstração de sua implementação para que ambas possam variar independentemente.

Ao final do capítulo você será capaz de:

1. Identificar quando uma integração precisa de um Adapter.
2. Implementar Adapter de objeto (a abordagem viável em Java) com `record`, interfaces e composição.
3. Explicar por que o Adapter de classe (herança múltipla de implementação) não existe diretamente em Java.
4. Implementar Bridge com classes seladas (`sealed class`), interfaces de implementação e abstrações refinadas.
5. Distinguir Adapter de Bridge com clareza — adaptação de interface versus desacoplamento de abstração/implementação.
6. Avaliar trade-offs: quando usar, quando evitar e quais anti-padrões ficar de olho.

Todo o código é Java 21 LTS, com testes JUnit 5.

## 3. Contexto e problema

Em sistemas reais, raramente controlamos todo o código com o qual precisamos integrar. Duas dores são recorrentes:

### 3.1 Interfaces incompatíveis (Adapter)

Imagine que seu domínio define uma interface `ProcessadorPagamento`, mas precisa chamar um gateway de pagamento externo (`GatewayExterno`) fornecido por um parceiro. O gateway tem métodos com nomes, assinaturas e tipos de dados diferentes — e você não pode alterar a biblioteca de terceiros.

Sem um Adapter, você espalha chamadas ao gateway pelo domínio, acoplando seu código a uma API estranha e dificultando testes e trocas de fornecedor.

### 3.2 Abstração e implementação atreladas (Bridge)

Agora imagine um módulo de relatórios. Você tem tipos de relatório (vendas, faturamento, estoque) e tipos de saída (console, PDF, HTML). Se você cria uma classe para cada combinação (`RelatorioVendasPDF`, `RelatorioVendasHTML`, `RelatorioFaturamentoPDF`...), o número de classes explode e qualquer mudança na forma de imprimir força retoque em todos os relatórios.

Sem um Bridge, abstração (o que é um relatório) e implementação (como é impresso) estão coladas. Elas não podem evoluir sozinhas.

Ambos os problemas são estruturais: dizem respeito à organização das classes e objetos, não ao algoritmo de negócio em si. Adapter resolve **compatibilidade de interfaces**; Bridge resolve **desacoplamento de abstração e implementação**.

---

## 4. Adapter

### 4.1 Definição

O padrão **Adapter** converte a interface de uma classe em outra interface que os clientes esperam. Adapter permite que classes com interfaces incompatíveis trabalhem juntas.

No catálogo do GoF, existem duas variações:

- **Adapter de classe**: usa herança múltipla para adaptar. O adapter herda da interface alvo e da classe adaptee ao mesmo tempo.
- **Adapter de objeto**: usa composição. O adapter contém uma referência ao adaptee e implementa a interface alvo delegando a chamada.

Em **Java não existe herança múltipla de classes**, então o Adapter de classe, como descrito no GoF (herdar de uma classe adaptee e de uma interface alvo), não é diretamente viável quando o adaptee é uma classe concreta. A prática padrão em Java é o **Adapter de objeto**, que veremos adiante.

### 4.2 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class ProcessadorPagamento {
        <<interface>>
        +processar(Pagamento)
    }
    class Pagamento {
        -String id
        -BigDecimal valor
        -String moeda
        -LocalDate data
    }
    class GatewayExterno {
        +efetuarCobranca(String referencia, double quantia, String codigoMoeda)
    }
    class AdaptadorGatewayExterno {
        -GatewayExterno gateway
        +AdaptadorGatewayExterno(GatewayExterno)
        +processar(Pagamento)
    }
    ProcessadorPagamento <|.. AdaptadorGatewayExterno : implements
    AdaptadorGatewayExterno o-- GatewayExterno : compõe (adaptee)
    AdaptadorGatewayExterno ..> Pagamento : usa
```

Fluxo de execução (sequenceDiagram):

```mermaid
sequenceDiagram
    autonumber
    participant Cliente
    participant Adaptador as AdaptadorGatewayExterno
    participant Gateway as GatewayExterno
    Cliente->>Adaptador: processar(pagamento)
    Adaptador->>Gateway: efetuarCobranca(id, valor, moeda)
    Gateway-->>Adaptador: confirma cobrança
    Adaptador-->>Cliente: retorno (void)
```

### 4.3 Código Java 21 completo

```java
package adapter;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Dado imutável que representa um pagamento a ser processado pelo domínio.
 */
public record Pagamento(String id, BigDecimal valor, String moeda, LocalDate data) {}

/**
 * Interface alvo (target): o contrato que o nosso domínio já conhece e usa.
 */
public interface ProcessadorPagamento {
    void processar(Pagamento pagamento);
}

/**
 * Adaptee: gateway de pagamento externo de terceiros.
 * Interface incompatível com ProcessadorPagamento; não podemos alterá-lo
 * (biblioteca de terceiros / sistema legado).
 */
public class GatewayExterno {

    public void efetuarCobranca(String referencia, double quantia, String codigoMoeda) {
        System.out.printf(
                "[GatewayExterno] Cobrança efetuada: ref=%s valor=%.2f moeda=%s%n",
                referencia, quantia, codigoMoeda);
    }
}

/**
 * Adapter de objeto: compõe o GatewayExterno e expõe a interface ProcessadorPagamento.
 * Traduza a chamada do domínio para a chamada do gateway.
 */
public class AdaptadorGatewayExterno implements ProcessadorPagamento {

    private final GatewayExterno gateway;

    public AdaptadorGatewayExterno(GatewayExterno gateway) {
        this.gateway = gateway;
    }

    @Override
    public void processar(Pagamento pagamento) {
        // Tradução de tipos e nomes: BigDecimal -> double, id -> referencia, etc.
        gateway.efetuarCobranca(
                pagamento.id(),
                pagamento.valor().doubleValue(),
                pagamento.moeda());
    }
}
```

Por que **Adapter de objeto** e não de classe em Java? Porque Java não permite herdar de mais de uma classe. Se `GatewayExterno` é uma classe concreta, não podemos fazer `class Adaptador extends GatewayExterno implements ProcessadorPagamento`. Com composição, contornamos essa limitação e ainda ganhamos a possibilidade de trocar o gateway em tempo de execução.

### 4.4 Testes JUnit 5

```java
package adapter;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

class AdaptadorGatewayExternoTest {

    @Test
    void deveProcessarPagamentoAtravesDoAdapter() {
        GatewayExterno gateway = new GatewayExterno();
        ProcessadorPagamento processador = new AdaptadorGatewayExterno(gateway);

        Pagamento pagamento = new Pagamento(
                "PG-001",
                new BigDecimal("250.00"),
                "BRL",
                LocalDate.of(2026, 12, 1));

        // O domínio chama a interface conhecida; o adapter traduz para o gateway.
        assertDoesNotThrow(() -> processador.processar(pagamento));
    }

    @Test
    void mesmoGatewayPodeSerReutilizadoPorVariosAdapters() {
        GatewayExterno gateway = new GatewayExterno();
        ProcessadorPagamento p1 = new AdaptadorGatewayExterno(gateway);
        ProcessadorPagamento p2 = new AdaptadorGatewayExterno(gateway);

        Pagamento pagamento = new Pagamento("PG-002", new BigDecimal("100.00"), "USD", LocalDate.now());

        assertDoesNotThrow(() -> p1.processar(pagamento));
        assertDoesNotThrow(() -> p2.processar(pagamento));
    }
}
```

---

## 5. Bridge

### 5.1 Definição

O padrão **Bridge** desacopla uma abstração de sua implementação para que as duas possam variar independentemente.

Em vez de herdar comportamento, a abstração contém uma referência para um objeto de implementação (o "implementor"). O cliente programa contra a abstração; a implementação concreta é injetada, geralmente pelo construtor.

A separação é intencional:

- **Abstração**: define o domínio de alto nível (o que fazer), delegando o trabalho de baixo nível para o implementor.
- **Implementor**: define a interface de baixo nível (como fazer).
- **Abstrações refinadas**: especializam a abstração (tipos de relatório, tipos de janela, etc.).
- **Implementações concretas**: especializam o implementor (PDF, HTML, console, etc.).

### 5.2 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class Impressora {
        <<interface>>
        +imprimir(String conteudo)
    }
    class ImpressoraConsole {
        +imprimir(String)
    }
    class ImpressoraPDF {
        -String nomeArquivo
        +imprimir(String)
    }
    class ImpressoraHTML {
        -String arquivoSaida
        +imprimir(String)
    }
    class Relatorio {
        <<abstract>>
        -Impressora impressora
        -DadoRelatorio dado
        +Relatorio(Impressora, DadoRelatorio)
        +imprimir()
        #gerarConteudo()
    }
    class RelatorioVendas {
        +gerarConteudo()
    }
    class RelatorioFaturamento {
        +gerarConteudo()
    }
    class DadoRelatorio {
        -String titulo
        -List<LinhaRelatorio> linhas
    }
    class LinhaRelatorio {
        -String descricao
        -BigDecimal valor
    }

    Impressora <|.. ImpressoraConsole
    Impressora <|.. ImpressoraPDF
    Impressora <|.. ImpressoraHTML

    Relatorio o-- Impressora : referencia a implementação
    Relatorio o-- DadoRelatorio : usa dado
    Relatorio <|-- RelatorioVendas
    Relatorio <|-- RelatorioFaturamento
    DadoRelatorio o-- LinhaRelatorio
```

Fluxo de execução:

```mermaid
sequenceDiagram
    autonumber
    participant Cliente
    participant Relatorio as RelatorioVendas (abstração)
    participant Impressora as ImpressoraPDF (implementação)
    Cliente->>Relatorio: imprimir()
    Relatorio->>Relatorio: gerarConteudo()
    Relatorio->>Impressora: imprimir(conteudo)
    Impressora-->>Relatorio: conteúdo impresso
    Relatorio-->>Cliente: ok
```

### 5.3 Código Java 21 completo

```java
package bridge;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Dado imutável de entrada para geração de relatórios.
 */
public record DadoRelatorio(String titulo, List<LinhaRelatorio> linhas) {}

/**
 * Uma linha imutável de um relatório.
 */
public record LinhaRelatorio(String descricao, BigDecimal valor) {}

/**
 * Implementor: define a interface de implementação de baixo nível
 * (como o conteúdo é impresso/renderizado).
 */
public interface Impressora {
    void imprimir(String conteudo);
}

/**
 * Implementação concreta: impressão no console.
 */
public record ImpressoraConsole() implements Impressora {
    @Override
    public void imprimir(String conteudo) {
        System.out.println("=== IMPRESSORA CONSOLE ===");
        System.out.println(conteudo);
        System.out.println("========================");
    }
}

/**
 * Implementação concreta: geração de PDF.
 */
public record ImpressoraPDF(String nomeArquivo) implements Impressora {
    @Override
    public void imprimir(String conteudo) {
        System.out.printf(
                "[ImpressoraPDF] Gerando PDF '%s' com %d caracteres...%n",
                nomeArquivo, conteudo.length());
        System.out.println(conteudo);
    }
}

/**
 * Implementação concreta: geração de HTML.
 */
public record ImpressoraHTML(String arquivoSaida) implements Impressora {
    @Override
    public void imprimir(String conteudo) {
        System.out.printf("[ImpressoraHTML] Gerando HTML '%s'...%n", arquivoSaida);
        System.out.println("<html><body><pre>" + conteudo + "</pre></body></html>");
    }
}

/**
 * Abstração (Bridge): separa o relatório da forma como é impresso.
 * Classes seladas restringem quais tipos de relatório podem existir,
 * tornando o modelo mais explícito e seguro.
 */
public sealed abstract class Relatorio permits RelatorioVendas, RelatorioFaturamento {

    protected final Impressora impressora;
    protected final DadoRelatorio dado;

    protected Relatorio(Impressora impressora, DadoRelatorio dado) {
        this.impressora = impressora;
        this.dado = dado;
    }

    /**
     * Operação de alto nível: imprime o relatório usando a implementação injetada.
     * É final para garantir que o fluxo de delegação não seja alterado por subclasses.
     */
    public final void imprimir() {
        String conteudo = gerarConteudo();
        impressora.imprimir(conteudo);
    }

    protected abstract String gerarConteudo();
}

/**
 * Abstração refinada: relatório de vendas.
 */
public final class RelatorioVendas extends Relatorio {

    public RelatorioVendas(Impressora impressora, DadoRelatorio dado) {
        super(impressora, dado);
    }

    @Override
    protected String gerarConteudo() {
        var sb = new StringBuilder();
        sb.append("RELATÓRIO DE VENDAS\n");
        sb.append("Título: ").append(dado.titulo()).append("\n");
        sb.append("Itens:\n");
        for (var linha : dado.linhas()) {
            sb.append(" - ").append(linha.descricao()).append(": R$ ")
                    .append(linha.valor()).append("\n");
        }
        return sb.toString();
    }
}

/**
 * Abstração refinada: relatório de faturamento.
 */
public final class RelatorioFaturamento extends Relatorio {

    public RelatorioFaturamento(Impressora impressora, DadoRelatorio dado) {
        super(impressora, dado);
    }

    @Override
    protected String gerarConteudo() {
        var total = dado.linhas().stream()
                .map(LinhaRelatorio::valor)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        var sb = new StringBuilder();
        sb.append("RELATÓRIO DE FATURAMENTO\n");
        sb.append("Título: ").append(dado.titulo()).append("\n");
        sb.append("Total apurado: R$ ").append(total).append("\n");
        return sb.toString();
    }
}
```

### 5.4 Testes JUnit 5

```java
package bridge;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

class RelatorioTest {

    @Test
    void relatorioVendasComImpressoraConsole() {
        DadoRelatorio dado = new DadoRelatorio(
                "Vendas Dez/2026",
                List.of(
                        new LinhaRelatorio("Produto A", new BigDecimal("100.00")),
                        new LinhaRelatorio("Produto B", new BigDecimal("250.50"))
                )
        );
        Relatorio relatorio = new RelatorioVendas(new ImpressoraConsole(), dado);

        assertDoesNotThrow(relatorio::imprimir);
    }

    @Test
    void relatorioFaturamentoComImpressoraPDF() {
        DadoRelatorio dado = new DadoRelatorio(
                "Faturamento Dez/2026",
                List.of(new LinhaRelatorio("Serviço X", new BigDecimal("5000.00")))
        );
        Relatorio relatorio = new RelatorioFaturamento(new ImpressoraPDF("faturamento.pdf"), dado);

        assertDoesNotThrow(relatorio::imprimir);
    }

    @Test
    void mesmaAbstracaoFuncionaComDiferentesImplementacoes() {
        DadoRelatorio dado = new DadoRelatorio("Teste", List.of());
        Relatorio console = new RelatorioVendas(new ImpressoraConsole(), dado);
        Relatorio html = new RelatorioVendas(new ImpressoraHTML("saida.html"), dado);

        assertDoesNotThrow(() -> {
            console.imprimir();
            html.imprimir();
        });
    }

    @Test
    void hierarquiaSeladaFuncionaConformeEsperado() {
        // Documenta a intenção do sealed class: apenas RelatorioVendas e
        // RelatorioFaturamento podem estender Relatorio.
        assertDoesNotThrow(() -> {
            DadoRelatorio dado = new DadoRelatorio("X", List.of());
            Relatorio r = new RelatorioFaturamento(new ImpressoraConsole(), dado);
            r.imprimir();
        });
    }
}
```

---

## 6. Comparação: Adapter vs Bridge

| Critério | Adapter | Bridge |
|----------|---------|--------|
| **Intenção** | Fazer interfaces incompatíveis trabalharem juntas. | Desacoplar abstração de implementação para variarem independentemente. |
| **Foco** | Compatibilidade de interfaces (tradução). | Separação de responsabilidades / independência de evolução. |
| **Quando aparece** | Geralmente após o fato: integração de legado, bibliotecas de terceiros, APIs externas. | Geralmente de início no projeto: quando abstração e implementação vão evoluir sozinhas. |
| **Relação** | Composição (objeto) ou herança múltipla (classe, inviável em Java para classes). | Composição: a abstração referencia o implementor. |
| **Direção** | Cliente chama a interface alvo; o adapter chama o adaptee. | Cliente chama a abstração; a abstração delega ao implementor. |
| **Impacto no cliente** | O cliente nem percebe o adapter (usa a interface alvo). | O cliente conhece a abstração e injeta a implementação desejada. |
| **Analogia** | Tomada adaptadora: aparelho com pino diferente na tomada local. | Controle remoto (abstração) e aparelho de TV (implementação): troque a TV, o controle ainda funciona. |

Lembrete importante: Adapter e Bridge são **estruturais**, não comportamentais. Eles organizam classes e objetos; não definem algoritmos de negócio. Pode haver sobreposição visual (ambos usam composição e delegação), mas a intenção é distinta.

---

## 7. Consequências positivas

### Adapter

- **Integra sem alterar código existente**: você não precisa modificar o domínio nem a biblioteca de terceiros.
- **Reuso de legado**: sistemas antigos com interfaces estranhas podem ser reaproveitados.
- **Troca de fornecedor facilitada**: se o gateway muda, você cria um novo adapter sem tocar no cliente.
- **Testabilidade**: é fácil substituir o adapter por um mock ou stub em testes unitários.

### Bridge

- **Abstração e implementação variam sozinhas**: adicione um novo tipo de relatório sem criar novas impressoras, e vice-versa.
- **Evita explosão de classes**: em vez de `N tipos de relatório × M saídas = N×M classes`, você tem `N + M classes`.
- **Escolha da implementação em tempo de execução**: injetar `ImpressoraPDF` ou `ImpressoraConsole` no construtor muda o comportamento sem mudar o tipo do relatório.
- **Clareza de camadas**: separa o "o quê" (abstração) do "como" (implementação).

---

## 8. Consequências negativas

### Adapter

- **Mais uma camada de indireção**: chamadas passam pelo adapter, o que pode ser ligeiramente mais lento e mais difícil de depurar (pilha de chamadas mais longa).
- **Múltiplos adapters espalham tradução**: se você tem dez gateways, acaba com dez adapters; a lógica de tradução fica dispersa.
- **Adapter "mudo"**: se o adaptee muda de interface, todos os adapters que dependem dele quebram. O adapter acopla seu código ao adaptee, mesmo que indiretamente.
- **Pode mascarar má arquitetura**: usar adapter para integrar tudo sem nunca refatorar cria um "zoo de adapters".

### Bridge

- **Mais complexidade para casos simples**: se abstração e implementação nunca vão variar independentemente, o Bridge é over-engineering.
- **Dupla hierarquia**: você precisa manter duas hierarquias (abstrações e implementações), o que exige mais atenção ao projetar.
- **O cliente precisa conhecer a abstração**: não elimina totalmente o acoplamento; move-o para a escolha da implementação injetada.
- **Risco de implementação vazia**: implementors que só existem para satisfazer a interface, sem comportamento real, indicam que o Bridge pode estar sendo forçado.

---

## 9. Quando NÃO usar cada um

### Não use Adapter quando

- As interfaces já são compatíveis: não crie adapters só "por via das dúvidas".
- Você controla ambos os lados: refatore para uma interface comum em vez de adaptar.
- A integração é pontual e descartável: um método privado de tradução pode ser suficiente; não vale a pena uma classe dedicada.

### Não use Bridge quando

- Abstração e implementação não vão variar independentemente: YAGNI (You Ain't Gonna Need It).
- Há apenas uma implementação concreta: a indireção é desnecessária.
- Você está iniciando e não sabe ainda quais são os eixos de variação: espere o padrão surgir naturalmente (refatore quando a duplicação aparecer).

---

## 10. Anti-padrões comuns

### Adapter

1. **Adapter para tudo**: criar adapters para integrações que poderiam ser resolvidas com uma interface bem projetada no próprio domínio.
2. **Lógica de negócio dentro do adapter**: o adapter deve apenas traduzir chamadas; colocar regras de negócio nele viola a responsabilidade única.
3. **Adapter que expõe o adaptee**: se o adapter retorna objetos do adaptee para o cliente, o cliente fica acoplado ao adaptee e o adapter perde o sentido.

### Bridge

1. **Bridge sem variação**: manter duas hierarquias quando apenas uma delas muda. Isso é complexidade sem benefício.
2. **Implementor "onipotente"**: uma interface de implementação com métodos demais para atender todas as abstrações refinadas, forçando implementações a lançar `UnsupportedOperationException`.
3. **Confundir Bridge com Strategy**: Strategy encapsula um algoritmo trocável; Bridge separa abstração de implementação. Se você está trocando algoritmos de negócio, pense em Strategy, não em Bridge.

---

## 11. Exemplo prático adicional

Vamos ver um cenário onde **Adapter e Bridge atuam juntos**. Sua empresa precisa exportar relatórios para serviços de armazenamento em nuvem. Cada provedor tem uma API diferente.

Primeiro, um **Adapter** une a interface do domínio `RepositorioDeBackups` à API estranha de um provedor:

```java
package adapterbridge;

import java.time.LocalDateTime;

/**
 * Interface alvo do domínio: onde os backups são armazenados.
 */
public interface RepositorioDeBackups {
    void salvar(String nomeArquivo, byte[] conteudo);
}

/**
 * Adaptee: API de terceiros de armazenamento em nuvem (interface incompatível).
 */
public class ArmazenamentoFake {
    public void enviarObjeto(String bucket, String chave, byte[] dados, LocalDateTime expiracao) {
        System.out.printf("[ArmazenamentoFake] bucket=%s chave=%s bytes=%d exp=%s%n",
                bucket, chave, dados.length, expiracao);
    }
}

/**
 * Adapter: traduz RepositorioDeBackups para ArmazenamentoFake.
 */
public class AdaptadorArmazenamentoFake implements RepositorioDeBackups {

    private final ArmazenamentoFake armazenamento;
    private final String bucket;

    public AdaptadorArmazenamentoFake(ArmazenamentoFake armazenamento, String bucket) {
        this.armazenamento = armazenamento;
        this.bucket = bucket;
    }

    @Override
    public void salvar(String nomeArquivo, byte[] conteudo) {
        armazenamento.enviarObjeto(bucket, nomeArquivo, conteudo, LocalDateTime.now().plusDays(7));
    }
}
```

Depois, um **Bridge** separa o tipo de exportação (relatório de vendas, balanço) do destino (nuvem, disco local):

```java
package adapterbridge;

/**
 * Implementor: onde o conteúdo do relatório pode ser enviado.
 */
public interface DestinoExportacao {
    void enviar(String nome, byte[] conteudo);
}

/**
 * Implementação concreta: usa o repositório de backups (via adapter).
 */
public record DestinoNuvem(RepositorioDeBackups repositorio) implements DestinoExportacao {
    @Override
    public void enviar(String nome, byte[] conteudo) {
        repositorio.salvar(nome, conteudo);
    }
}

/**
 * Abstração: exportação de relatórios.
 */
public sealed abstract class ExportadorRelatorio permits ExportadorVendas, ExportadorBalanço {
    protected final DestinoExportacao destino;

    protected ExportadorRelatorio(DestinoExportacao destino) {
        this.destino = destino;
    }

    public final void exportar() {
        byte[] conteudo = gerarConteudo();
        destino.enviar(nomeArquivo(), conteudo);
    }

    protected abstract byte[] gerarConteudo();
    protected abstract String nomeArquivo();
}

public final class ExportadorVendas extends ExportadorRelatorio {
    public ExportadorVendas(DestinoExportacao destino) {
        super(destino);
    }
    @Override protected byte[] gerarConteudo() {
        return "RELATÓRIO DE VENDAS em CSV...".getBytes();
    }
    @Override protected String nomeArquivo() {
        return "vendas.csv";
    }
}

public final class ExportadorBalanço extends ExportadorRelatorio {
    public ExportadorBalanço(DestinoExportacao destino) {
        super(destino);
    }
    @Override protected byte[] gerarConteudo() {
        return "BALANÇO PATRIMONIAL em PDF...".getBytes();
    }
    @Override protected String nomeArquivo() {
        return "balanco.pdf";
    }
}
```

Uso combinado:

```java
ArmazenamentoFake armazenamento = new ArmazenamentoFake();
RepositorioDeBackups repo = new AdaptadorArmazenamentoFake(armazenamento, "backup-empresa");
DestinoExportacao destino = new DestinoNuvem(repo);

ExportadorRelatorio exporter = new ExportadorVendas(destino);
exporter.exportar();
```

**O que ilustra este exemplo:**

- O **Adapter** resolve a incompatibilidade entre `RepositorioDeBackups` (domínio) e `ArmazenamentoFake` (terceiros).
- O **Bridge** deixa `ExportadorVendas` e `ExportadorBalanço` variarem independentemente do destino (nuvem, disco, e-mail...).
- Você pode injetar um `DestinoExportacao` diferente (disco local, por exemplo) sem alterar os exportadores.

---

## 12. Resumo rápido

- **Adapter**: converte uma interface em outra que o cliente espera. Usa composição em Java (herança múltipla de classes não existe). Útil para integrar legado e terceiros.
- **Bridge**: separa abstração de implementação para que ambas variem independentemente. Usa `sealed class` para fechar a hierarquia de abstrações e interfaces para as implementações.
- **Adapter = adaptação de interface**. **Bridge = desacoplamento de abstração/implementação**.
- Ambos adicionam indireção; use com propósito, não por hábito.
- Teste cada padrão isoladamente com JUnit 5 antes de combiná-los.

---

## 13. Referências

- Gamma, E., Helm, R., Johnson, R., Vlissides, J. *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley, 1994.
- Oracle. *Java Language Specification, Java 21 Edition*.
- JUnit 5 User Guide. https://junit.org/junit5/docs/current/user-guide/
