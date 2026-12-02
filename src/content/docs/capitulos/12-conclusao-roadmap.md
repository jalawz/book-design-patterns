---
title: "Capítulo 12 — Conclusão e Roadmap"
description: "Padrões são ferramentas, não regras. O melhor padrão é aquele que resolve seu problema real hoje, sem complicar o amanhã."
sidebar:
  order: 12
---

> “Padrões são ferramentas, não regras. O melhor padrão é aquele que resolve seu problema real hoje, sem complicar o amanhã.”

---

## 2. Objetivo do capítulo

Ao final deste capítulo, você será capaz de:

- Fazer uma síntese de tudo o que foi abordado nos capítulos anteriores
- Escolher o padrão certo com base no problema concreto que enfrenta
- Traçar um plano de estudos contínuo em design patterns
- Aplicar padrões no dia a dia de forma gradual e segura
- Conhecer padrões modernos que complementam o catálogo GoF
- Encerrar a leitura com confiança para evoluir como arquiteto de software

---

## 3. Resumo executivo de todos os padrões do livro

A tabela abaixo consolida os 21 padrões apresentados ao longo do livro, sua categoria, o problema que resolve, quando aplicá-lo e quando evitá-lo. Use-a como consulta rápida sempre que precisar decidir.

| Padrão | Categoria | Quando usar | Quando evitar |
|--------|-----------|-------------|---------------|
| **Singleton** | Criacional | Quando exatamente uma instância é necessária globalmente (ex.: logger, configuração, conexão com DB) e o controle de acesso é crítico | Em aplicações com muitos testes unitários, ambientes multitenant ou quando a instância única vira um gargalo de concorrência |
| **Factory Method** | Criacional | Quando uma classe não sabe exatamente qual objeto criar, delegando essa decisão a subclasses | Quando a criação é simples e direta, ou quando você só quer evitar `new` sem variação de tipo |
| **Abstract Factory** | Criacional | Quando famílias de produtos relacionados precisam ser criadas juntas (ex.: temas de UI, bancos diferentes) | Quando há apenas um tipo de produto ou a variação é mínima |
| **Builder** | Criacional | Quando um objeto tem muitos campos opcionais ou a criação envolve etapas complexas (ex.: DTOs, entidades com validação) | Quando o objeto é simples, com poucos atributos e construtor direto basta |
| **Prototype** | Criacional | Quando criar um objeto do zero é caro e é mais eficiente clonar um existente | Quando objetos são simples de instanciar ou quando cópias profundas são difíceis de implementar corretamente |
| **Adapter** | Estrutural | Quando duas interfaces incompatíveis precisam trabalhar juntas (ex.: biblioteca externa, API legacy) | Quando você controla ambas as interfaces e pode unificá-las diretamente |
| **Bridge** | Estrutural | Quando você precisa desacoplar abstração da implementação para que ambas variem independentemente | Quando a hierarquia é simples e não há variação independente de abstração e implementação |
| **Composite** | Estrutural | Quando você trata objetos individuais e grupos de objetos de forma uniforme (ex.: árvore de menus, arquivos e pastas) | Quando a estrutura é plana ou não há relação parte-todo |
| **Decorator** | Estrutural | Quando você adiciona responsabilidades a um objeto dinamicamente sem alterar sua classe (ex.: logs, cache, validação) | Quando o comportamento é estático ou quando a ordem de execução dos decoradores não importa |
| **Flyweight** | Estrutural | Quando você precisa de muitos objetos semelhantes e quer compartilhar estado intrínseco para economizar memória | Quando a memória não é restrita ou quando os objetos são muito diferentes entre si |
| **Proxy** | Estrutural | Quando você controla o acesso a um objeto (ex.: lazy loading, cache, remoto, proteção) | Quando o acesso direto já é suficiente e não há necessidade de intermediação |
| **Chain of Responsibility** | Comportamental | Quando vários objetos podem tratar uma requisição e você não sabe antecipadamente qual será (ex.: validação, middleware de auth) | Quando apenas um objeto trata a requisição ou quando a ordem de tratamento é rígida e pré-definida |
| **Command** | Comportamental | Quando você encapsula requisições como objetos (ex.: filas de tarefas, undo/redo, logs de operações) | Quando a ação é simples e não precisa ser enfileirada, desfeita ou logada |
| **Iterator** | Comportamental | Quando você percorre coleções sem expor a estrutura interna (ex.: listas, árvores, streams personalizadas) | Quando a coleção é simples e um `for-each` ou `Stream` já resolve |
| **Mediator** | Comportamental | Quando muitos objetos se comunicam diretamente e você quer centralizar a coordenação (ex.: chat, formulários complexos) | Quando a comunicação é simples e direta entre poucos objetos |
| **Memento** | Comportamental | Quando você salva e restaura estados anteriores sem expor a encapsulação (ex.: undo, checkpoints, snapshots) | Quando não há necessidade de histórico ou quando o estado é muito grande para armazenar |
| **Observer** | Comportamental | Quando vários objetos precisam reagir a mudanças de outro objeto (ex.: notificações, eventos, UI reativa) | Quando há apenas um observador ou quando o acoplamento direto é aceitável |
| **State** | Comportamental | Quando o comportamento de um objeto muda conforme seu estado interno (ex.: status de pedido, máquina de estados) | Quando há poucos estados e condicionais simples são suficientes e legíveis |
| **Strategy** | Comportamental | Quando você varia algoritmos em tempo de execução e quer trocá-los facilmente (ex.: cálculo de frete, formas de pagamento) | Quando há apenas um algoritmo ou quando a variação é inexistente |
| **Template Method** | Comportamental | Quando você define o esqueleto de um algoritmo e deixa etapas específicas para subclasses | Quando o algoritmo é fixo ou quando subclasses não precisam personalizar nenhuma etapa |
| **Visitor** | Comportamental | Quando você adiciona novas operações sobre uma estrutura de objetos estável sem alterar as classes (ex.: relatórios, exportação) | Quando a estrutura de objetos muda frequentemente ou quando poucas operações são necessárias |

---

## 4. Matriz de decisão: qual pattern escolher?

Nem sempre é óbvio qual padrão aplicar. A tabela abaixo mapeia problemas comuns aos padrões que tendem a resolvê-los. Quando você identificar o problema, olhe os padrões sugeridos e avalie o contexto antes de decidir.

| Problema que você enfrenta | Padrão(s) sugerido(s) |
|----------------------------|----------------------|
| Preciso de uma única instância global de algo | Singleton |
| Preciso criar objetos sem expor a classe concreta | Factory Method, Abstract Factory |
| Um construtor tem muitos parâmetros opcionais | Builder |
| Duas interfaces não conversam entre si | Adapter |
| Quero simplificar um subsistema complexo | Facade |
| Quero adicionar comportamento a um objeto dinamicamente | Decorator |
| Quero tratar uma requisição em uma cadeia de handlers | Chain of Responsibility |
| Preciso desfazer ou enfileirar operações | Command, Memento |
| Vários objetos precisam ser notificados de mudanças | Observer |
| O comportamento muda conforme o estado | State |
| Quero trocar algoritmos em tempo de execução | Strategy |
| Tenho uma árvore de objetos e quero tratá-la uniformemente | Composite |
| Quero adicionar operações a objetos sem modificá-los | Visitor |
| Objetos se comunicam demais uns com os outros | Mediator |
| Preciso percorrer uma coleção sem expor sua estrutura | Iterator |
| Quero controlar o acesso a um objeto remoto, caro ou protegido | Proxy |

### Fluxo de decisão (Mermaid)

O diagrama abaixo é um guia rápido para chegar a uma decisão inicial. Lembre-se: ele não substitui o julgamento de contexto.

```mermaid
flowchart TD
    A[Tenho um problema de design] --> B{O problema é de criação de objetos?}
    B -->|Sim| C{Quero uma única instância?}
    C -->|Sim| D[Singleton]
    C -->|Não| E{A criação varia por tipo/família?}
    E -->|Sim| F[Factory Method / Abstract Factory]
    E -->|Não| G{O objeto tem muitos campos opcionais?}
    G -->|Sim| H[Builder]
    G -->|Não| I[Construtor direto / Prototype]
    B -->|Não| J{O problema é de estrutura/organização?}
    J -->|Sim| K{Duas interfaces incompatíveis?}
    K -->|Sim| L[Adapter]
    K -->|Não| M{Quero simplificar um subsistema complexo?}
    M -->|Sim| N[Facade]
    M -->|Não| O{Quero adicionar comportamento dinamicamente?}
    O -->|Sim| P[Decorator]
    O -->|Não| Q{Estrutura parte-todo?}
    Q -->|Sim| R[Composite]
    Q -->|Não| S[Proxy / Flyweight / Bridge]
    J -->|Não| T{O problema é de comportamento/interação?}
    T -->|Sim| U{Vários objetos reagem a mudanças?}
    U -->|Sim| V[Observer]
    U -->|Não| W{Comportamento muda por estado?}
    W -->|Sim| X[State]
    W -->|Não| Y{Quero trocar algoritmos?}
    Y -->|Sim| Z[Strategy]
    Y -->|Não| AA{Preciso desfazer/enfileirar?}
    AA -->|Sim| AB[Command / Memento]
    AA -->|Não| AC{Muitos objetos se comunicam?}
    AC -->|Sim| AD[Mediator]
    AC -->|Não| AE[Iterator / Visitor / Template Method]

    style A fill:#e1f5fe
    style D fill:#c8e6c9
    style F fill:#c8e6c9
    style H fill:#c8e6c9
    style L fill:#c8e6c9
    style N fill:#c8e6c9
    style P fill:#c8e6c9
    style R fill:#c8e6c9
    style V fill:#c8e6c9
    style X fill:#c8e6c9
    style Z fill:#c8e6c9
    style AB fill:#c8e6c9
```

---

## 5. Próximos passos para o leitor

Ler sobre padrões é o primeiro passo. O aprendizado de verdade acontece quando você aplica, erra, refatora e reaplica. Abaixo está um roteiro prático para continuar evoluindo.

### 3.1. Comece pequeno

Não tente refatorar todo o sistema de uma vez. Escolha uma classe ou um método que cause dor real — duplicação, condicionais longas, dificuldade de testar — e aplique um único padrão ali. Depois de ver o benefício, expanda gradualmente.

**Exemplo em Java 21:** suponha que você tenha um cálculo de frete com vários `if/else`. O primeiro passo não é criar um framework completo, mas extrair uma interface e aplicar **Strategy**:

```java
public interface EstrategiaFrete {
    double calcular(double peso, double distancia);
}

public record FreteSedex(double peso, double distancia) implements EstrategiaFrete {
    @Override
    public double calcular(double peso, double distancia) {
        return peso * 2.5 + distancia * 0.10;
    }
}

public record FretePac(double peso, double distancia) implements EstrategiaFrete {
    @Override
    public double calcular(double peso, double distancia) {
        return peso * 1.8 + distancia * 0.08;
    }
}

public class CalculadoraFrete {
    private final EstrategiaFrete estrategia;

    public CalculadoraFrete(EstrategiaFrete estrategia) {
        this.estrategia = estrategia;
    }

    public double calcular() {
        return estrategia.calcular();
    }
}
```

Perceba: o uso de `record` (Java 14+, aperfeiçoado no Java 21) torna o código conciso e imutável por padrão.

### 3.2. Faça refactoring gradual

Patterns não nascem prontos no primeiro commit. Um fluxo saudável é:

1. Escreva o código simples primeiro (mesmo que tenha `if`s).
2. Quando a duplicação ou rigidez doer, identifique o padrão adequado.
3. Refatore em pequenos passos, com testes passando a cada passo.
4. Repita.

Não caia na armadilha do **sobre-engenharia**: aplicar um pattern em um problema simples cria mais complexidade do que resolve.

### 3.3. Use code review focado em patterns

Nas revisões de código do seu time, pergunte:

- Este `if/else` longo poderia ser um **Strategy** ou **State**?
- Essa classe cria muitos tipos diferentes de objetos? Precisa de um **Factory**?
- Dois sistemas incompatíveis estão conectados diretamente? Seria um **Adapter**?
- Estamos passando muitos parâmetros para um construtor? Um **Builder** ajuda?

O code review é o melhor lugar para divulgar o vocabulário de patterns no time.

### 3.4. Pratique com katas e exercícios

Resolva pequenos problemas focados em um padrão por vez. Exemplos:

- Implementar um carrinho de compras com **Composite** (itens e grupos de itens).
- Criar um sistema de notificações com **Observer** (email, SMS, push).
- Construir um editor de texto com **Command** (undo/redo).
- Montar um relatório de exportação com **Visitor** (PDF, CSV, Excel).

### 3.5. Estude os princípios por trás dos patterns

Patterns são aplicações concretas de princípios orientados a objetos. Invista tempo em:

- **SOLID** (responsabilidade única, aberto/fechado, substituição de Liskov, segregação de interface, inversão de dependência).
- **Composição sobre herança**.
- **Programação contra interfaces, não contra implementações**.

No Java 21, aproveite recursos como `record`, classes seladas (`sealed`), pattern matching para `switch` e classes de valor para implementar patterns com menos código boilerplate.

### 3.6. Referências em português

Para continuar estudando em português do Brasil:

- **Livros:**
  - *Head First Design Patterns* (edição em português, O'Reilly) — ótimo para iniciantes.
  - *Design Patterns — Elements of Reusable Object-Oriented Software* (GoF) — referência clássica, mais denso.
  - *Refactoring: Improving the Design of Existing Code* (Martin Fowler) — complementa o uso de patterns.
- **Cursos e comunidades:**
  - Alura e Caelum (cursos de Java e arquitetura).
  - Comunidades Java no Discord, Telegram e grupos locais (Java Users Groups — JUGs no Brasil).
  - Eventos como The Developers Conference (TDC) e JavaOne.
- **Canais e blogs:**
  - Blogs de arquitetura de software em português.
  - Repositórios públicos no GitHub com exemplos de patterns em Java 21.

---

## 6. Padrões modernos além do GoF

O catálogo original da Gang of Four (1994) é atemporal, mas o desenvolvimento de software evoluiu. Abaixo, padrões modernos que você encontrará em microsserviços, arquitetura de eventos e sistemas distribuídos. Eles complementam, não substituem, os padrões GoF.

| Padrão | Descrição |
|--------|-----------|
| **CQRS** | Separa operações de leitura (Query) de operações de gravação (Command), permitindo otimizar cada lado independentemente. |
| **Event Sourcing** | Armazena uma sequência de eventos de estado ao salvar apenas o estado atual, possibilitando auditoria e reconstrução de estados passados. |
| **Circuit Breaker** | Detecta falhas repetidas em chamadas externas e interrompe temporariamente as tentativas, evitando cascata de falhas. |
| **Repository** | Abstrai o acesso a dados, oferecendo uma interface de coleção para domínio sem expor detalhes de banco ou ORM. |
| **Unit of Work** | Coordena múltiplas alterações em objetos e as persiste como uma única transação, mantendo a consistência. |
| **Saga** | Gerencia transações distribuídas dividindo-as em etapas locais com lógica de compensação em caso de falha. |
| **Bulkhead** | Isola recursos (conexões, threads, memória) para que uma falha em uma parte do sistema não esgote todos os recursos. |
| **Strangler Fig** | Migra sistemas legais gradualmente, substituindo funcionalidades aos poucos por um novo sistema. |

---

## 7. Conclusão final

Parabéns! Você chegou ao final deste livro. Ao longo dos capítulos, você aprendeu que design patterns não são receitas de bolo, nem soluções prontas para copiar e colar. Eles são **ferramentas de pensamento** — vocabulários compartilhados que ajudam você e seu time a discutir, decidir e documentar o design de software com mais clareza.

O verdadeiro domínio de patterns não está em decorar os 23 padrões do GoF de cor. Está em saber:

- **Quando aplicar** cada padrão (e, mais importante, quando não aplicar).
- **Quais trade-offs** cada decisão traz.
- **Como refatorar gradualmente** sem quebrar o que já funciona.
- **Como evoluir** com a linguagem e com a arquitetura do seu sistema.

Java 21 oferece recursos poderosos para implementar patterns com menos cerimônia e mais expressão: `record`, classes seladas, pattern matching, variáveis locais implícitas (`var`) e muito mais. Use esses recursos a seu favor, mas nunca esqueça que o padrão mais importante é o bom senso.

Comece pequeno. Escolha um problema real do seu dia a dia. Aplique um pattern. Observe o resultado. Refatore. Repita. Com o tempo, escolher o padrão certo se tornará algo natural, quase instintivo.

Boa jornada como arquiteto de software. O próximo padrão está esperando você — no próximo desafio de código.

---

> Fim do Capítulo 12. Obrigado por ler "Design Patterns 2.0 — On Steroids".
