---
title: "Capítulo 1 — Fundamentos e Filosofia"
description: "Padrões não são soluções prontas para copiar. São soluções consolidadas para problemas recorrentes, dentro de um contexto específico."
sidebar:
  order: 1
---

> “Padrões não são soluções prontas para copiar. São soluções consolidadas para problemas recorrentes, dentro de um contexto específico.”

## 2. Objetivo do capítulo

Ao final deste capítulo, você será capaz de:

- Explicar o que é um design pattern e o que não é
- Entender a diferença entre estrutura, contexto, problema e solução
- Avaliar trade-offs antes de aplicar qualquer padrão
- Reconhecer anti-padrões causados pelo uso inadequado de patterns
- Usar patterns como ferramenta de decisão, não como receita de bolo

---

## 3. O que é um design pattern?

Um **design pattern** (padrão de projeto) é uma solução geral e reutilizável para um problema comum que ocorre em determinado contexto no design de software.

Ele não é:
- Um algoritmo (não especifica passos exatos de computação)
- Uma biblioteca ou framework (não é código pronto para importar)
- Uma linguagem de programação
- Uma solução que funciona em todos os contextos

Ele é:
- Uma **descrição** de como resolver um problema recorrente
- Uma **estrutura** de classes e objetos (geralmente representada em diagrama UML)
- Um **conjunto de consequências** (positivas e negativas) que você precisa conhecer antes de decidir usá-lo

A ideia moderna de patterns em software veio do arquiteto Christopher Alexander, na área de construção civil, e foi popularizada no livro *Design Patterns: Elements of Reusable Object-Oriented Software* (aos conhecidos como “Gang of Four” ou GoF).

---

## 4. A anatomia de um pattern

Todo pattern bem descrito contém, no mínimo, estes elementos:

| Elemento | O que responde |
|----------|----------------|
| **Nome** | Um vocabulário curto para discutir a solução com o time |
| **Contexto** | Em que situação o problema surge |
| **Problema** | O que exatamente precisa ser resolvido |
| **Solução** | Estrutura de classes, objetos e colaborações |
| **Consequências** | O que ganha e o que perde ao aplicar |
| **Conhecido uso** | Onde esse pattern já foi aplicado com sucesso |
| **Padrões relacionados** | Quais outros patterns se complementam ou substituem |

> ⚠️ Muitos desenvolvedores acham que o pattern é apenas o diagrama de classes. O diagrama é apenas a estrutura. O contexto, o problema e as consequências são tão importantes quanto. Aplicar um pattern no contexto errado é criar sobre-engenharia.

---

## 5. O perigo do “martelo de ouro”

> Se a única ferramenta que você tem é um martelo, todos os problemas parecem pregos.

Aplicar patterns sem critério gera código mais complexo, mais difícil de manter e mais lento para evoluir. Cada pattern traz custos: mais classes, mais indireção, mais camadas de abstração.

**Regra de ouro:** só aplique um pattern quando você sentir dor real no código — duplicação, rigidez, dificuldade de testar, necessidade de alterar comportamento sem modificar classes existentes.

---

## 6. Exemplo prático: sem pattern vs. com pattern

Considere um sistema de frete que precisa calcular o valor do envio de acordo com o transportador escolhido.

### ❌ Sem pattern (condicionais espalhados)

```java
public class CalculadoraFrete {

    public double calcular(String transportador, double peso, double distancia) {
        if ("SEDEX".equalsIgnoreCase(transportador)) {
            return peso * 2.5 + distancia * 0.10;
        } else if ("PAC".equalsIgnoreCase(transportador)) {
            return peso * 1.8 + distancia * 0.08;
        } else if ("TransportadoraX".equalsIgnoreCase(transportador)) {
            return peso * 3.0 + distancia * 0.12;
        } else {
            throw new IllegalArgumentException("Transportador não suportado: " + transportador);
        }
    }
}
```

**Problemas deste código:**
- Toda vez que um novo transportador é adicionado, esta classe muda (viola o Princípio Aberto/Fechado)
- Difícil de testar: você precisa testar todos os transportadores em um único teste grande
- Não é fácil reutilizar a lógica de um transportador específico em outro lugar
- Viola o Princípio da Responsabilidade Única: esta classe sabe de tudo sobre todos os transportadores

### ✅ Com pattern Strategy

```java
// Estratégia de cálculo de frete
public interface EstrategiaFrete {
    double calcular(double peso, double distancia);
}

// Estratégia concreta: SEDEX
public record SedexFrete() implements EstrategiaFrete {
    @Override
    public double calcular(double peso, double distancia) {
        return peso * 2.5 + distancia * 0.10;
    }
}

// Estratégia concreta: PAC
public record PacFrete() implements EstrategiaFrete {
    @Override
    public double calcular(double peso, double distancia) {
        return peso * 1.8 + distancia * 0.08;
    }
}

// Estratégia concreta: Transportadora X
public record TransportadoraXFrete() implements EstrategiaFrete {
    @Override
    public double calcular(double peso, double distancia) {
        return peso * 3.0 + distancia * 0.12;
    }
}

// Contexto que usa a estratégia
public class CalculadoraFrete {

    private final EstrategiaFrete estrategia;

    public CalculadoraFrete(EstrategiaFrete estrategia) {
        this.estrategia = Objects.requireNonNull(estrategia, "Estratégia não pode ser nula");
    }

    public double calcular(double peso, double distancia) {
        return estrategia.calcular(peso, distancia);
    }
}
```

**Vantagens desta abordagem:**
- Cada transportador está isolado em sua própria classe (responsabilidade única)
- Adicionar um novo transportador não altera classes existentes (aberto/fechado)
- Fácil de testar: cada estratégia pode ser testada isoladamente
- O comportamento pode ser trocado em tempo de execução

```mermaid
classDiagram
    class CalculadoraFrete {
        -EstrategiaFrete estrategia
        +CalculadoraFrete(estrategia)
        +calcular(peso, distancia) double
    }
    class EstrategiaFrete {
        <<interface>>
        +calcular(peso, distancia) double
    }
    class SedexFrete {
        +calcular(peso, distancia) double
    }
    class PacFrete {
        +calcular(peso, distancia) double
    }
    class TransportadoraXFrete {
        +calcular(peso, distancia) double
    }
    EstrategiaFrete <|.. SedexFrete
    EstrategiaFrete <|.. PacFrete
    EstrategiaFrete <|.. TransportadoraXFrete
    CalculadoraFrete --> EstrategiaFrete
```

---

## 7. Testes com JUnit 5

```java
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.DisplayName;
import static org.junit.jupiter.api.Assertions.*;

class CalculadoraFreteTest {

    @Test
    @DisplayName("Deve calcular frete SEDEX corretamente")
    void deveCalcularSedex() {
        EstrategiaFrete sedex = new SedexFrete();
        CalculadoraFrete calc = new CalculadoraFrete(sedex);
        double resultado = calc.calcular(10, 100);
        assertEquals(35.0, resultado);
    }

    @Test
    @DisplayName("Deve calcular frete PAC corretamente")
    void deveCalcularPac() {
        EstrategiaFrete pac = new PacFrete();
        CalculadoraFrete calc = new CalculadoraFrete(pac);
        double resultado = calc.calcular(10, 100);
        assertEquals(26.0, resultado);
    }

    @Test
    @DisplayName("Não deve aceitar estratégia nula")
    void naoDeveAceitarEstrategiaNula() {
        assertThrows(NullPointerException.class, () -> new CalculadoraFrete(null));
    }
}
```

---

## 8. Consequências positivas

- **Isolamento**: cada variante de comportamento fica em sua própria classe
- **Aberto/fechado**: novo comportamento não exige modificar código existente
- **Testabilidade**: cada estratégia pode ser testada isoladamente
- **Troca em tempo de execução**: o comportamento pode ser injetado dinamicamente

## 9. Consequências negativas

- **Mais classes**: cada variante gera uma nova classe (ou record)
- **Complexidade de criação**: o cliente precisa saber qual estratégia instanciar
- **Estado nulo**: se a estratégia não for configurada, o contexto pode falhar (mitigado com validação no construtor)

## 10. Quando NÃO usar Strategy

- Quando você tem apenas uma ou duas variantes que nunca mudarão — um simples `if` ou `switch` é mais direto
- Quando a variação de comportamento é mínima e não justifica uma classe separada
- Quando o custo de criar e gerenciar várias classes é maior que o benefício da flexibilidade

## 11. Anti-padrões comuns

| Anti-padrão | Descrição |
|-------------|-----------|
| **Strategy para tudo** | Criar estratégias para comportamentos que nunca variam, gerando classes inúteis |
| **Estratégia anêmica** | Estratégia que apenas chama outro objeto, sem adicionar comportamento real |
| **Construtor com 10 estratégias** | Passar todas as estratégias possíveis no construtor do contexto, poluindo a API |

## 12. Resumo rápido

- Patterns são vocabulário de design, não código copiado
- Sempre avalie contexto, problema e consequências antes de aplicar
- Mais classes nem sempre significa melhor código
- Strategy é útil quando comportamentos precisam ser trocados dinamicamente
- Não aplique pattern só porque “é o certo a fazer” — aplique porque resolve uma dor real

---

## 13. Referências

- Gamma, E., et al. *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley, 1994.
- Freeman, E., et al. *Head First Design Patterns*. O'Reilly, 2004.
- Documentação oficial do Java 21: records e sealed classes.
