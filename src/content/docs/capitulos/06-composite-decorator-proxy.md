---
title: "Capítulo 6 — Estruturais II: Composite, Decorator e Proxy"
description: "O poder dos padrões estruturais não está em evitar classes, mas em organizar a relação entre elas para que o código continue simples de entender, testar e mudar."
sidebar:
  order: 6
---

> "O poder dos padrões estruturais não está em evitar classes, mas em organizar a relação entre elas para que o código continue simples de entender, testar e mudar."

---

## 2. Objetivo do capítulo

Ao final deste capítulo, você será capaz de:

- Entender quando usar **Composite**, **Decorator** e **Proxy**, três padrões estruturais do GoF.
- Construir árvores de objetos tratadas de forma uniforme pelo cliente (Composite).
- Acrescentar responsabilidades a um objeto **em tempo de execução** sem criar uma explosão de subclasses (Decorator).
- Controlar o acesso a um objeto, adiar sua criação (lazy loading) e cachear resultados (Proxy).
- Avaliar os trade-offs de cada padrão e reconhecer quando **não** aplicá-los.

Todos os exemplos usam **Java 21 LTS** (`record`, `sealed interface` / `permits`, pattern matching for `switch`, `var`, text blocks) e **JUnit 5** para os testes.

---

## 3. Contexto e problema

No dia a dia de desenvolvimento, esbarramos constantemente em três problemas relacionados à forma como organizamos e acessamos objetos:

1. **Estruturas recursivas de objetos.** Uma pasta contém arquivos e outras pastas; um menu contém itens e submenus; um componente de interface contém outros componentes. Tratar um objeto simples e um conjunto de objetos de formas diferentes espalha condicionais (`if (x instanceof Pasta)`) por todo o código.

2. **Adicionar responsabilidades dinamicamente.** Um produto base pode ganhar embalagem de presente, seguro e frete expresso; uma imagem pode receber filtros de sépia, preto-e-branco e brilho; um texto pode ficar em negrito, itálico e com cor. Criar uma subclasse para cada combinação (`ProdutoComSeguroEEmbalagem`, `ImagemSepiaEBrilho`, ...) gera uma explosão de classes.

3. **Controle de acesso a objetos.** Às vezes não queremos que o cliente acesse um objeto diretamente: precisamos verificar permissão, carregar o objeto apenas quando for realmente usado (lazy loading) ou evitar chamadas de rede repetidas com um cache.

Os três padrões deste capítulo resolvem esses problemas envolvendo ou organizando objetos, mas com intenções distintas:

| Padrão | Foco principal | Analogia rápida |
|--------|---------------|-----------------|
| **Composite** | Estrutura recursiva parte-todo | Uma pasta com arquivos e subpastas |
| **Decorator** | Responsabilidades em tempo de execução | Filtros empilhados sobre uma imagem |
| **Proxy** | Controle de acesso / indireção | Um crachá que libera ou nega entrada |

> ⚠️ Embora usem composição (um objeto referencia outro), eles não são intercambiáveis. Usar Composite onde basta um Decorator (ou vice-versa) adiciona complexidade sem benefício.

---

## 4. Composite

### 4.1 Definição

O **Composite** permite compor objetos em estruturas de árvore para representar hierarquias parte-todo. O cliente trata objetos individuais (folhas) e composições de objetos de forma **uniforme**, por meio de uma interface ou tipo comum.

No nosso exemplo, modelamos um sistema de arquivos simplificado: `ElementoSistema` é o tipo comum, `Arquivo` é a folha imutável e `Pasta` é o composto que pode conter outros elementos.

> 📌 **Nota sobre Java 21:** o componente do Composite é declarado como `sealed interface ElementoSistema permits Arquivo, Pasta` (e não uma `sealed class`). Isso acontece porque um `record` **não pode estender uma classe** — records só podem implementar interfaces. Usar uma interface selada permite que `Arquivo` seja um `record` imutável e, ao mesmo tempo, restrigir quem pode implementar o componente a apenas `Arquivo` e `Pasta`.

### 4.2 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class ElementoSistema {
        <<sealed interface>>
        +String nome()
        +long tamanho()
        +void listar(int profundidade)
        +Optional~ElementoSistema~ buscarPorNome(String nomeBusca)
    }
    class Arquivo {
        <<record>>
        +String nome
        +long tamanhoEmBytes
    }
    class Pasta {
        -List~ElementoSistema~ filhos
        +void adicionar(ElementoSistema)
        +void remover(ElementoSistema)
        +List~ElementoSistema~ filhos()
    }
    ElementoSistema <|.. Arquivo : implements
    ElementoSistema <|.. Pasta : implements
    Pasta o-- ElementoSistema : contém (0..*)
```

### 4.3 Código Java 21 completo

**Componente selado:**

```java
package br.exemplo.composite;

import java.util.Optional;

/**
 * Componente do Composite. É uma interface selada para que apenas
 * Arquivo e Pasta possam implementá-la, fechando a hierarquia com segurança.
 */
public sealed interface ElementoSistema permits Arquivo, Pasta {

    String nome();

    long tamanho();

    void listar(int profundidade);

    Optional<ElementoSistema> buscarPorNome(String nomeBusca);

    /**
     * Método de conveniência para exibir a árvore a partir da raiz.
     */
    default void exibir() {
        listar(0);
    }
}
```

**Folha imutável (`record`):**

```java
package br.exemplo.composite;

import java.util.Optional;

/**
 * Folha do Composite. Imutável: não possui filhos nem métodos de adição/remoção.
 */
public final record Arquivo(String nome, long tamanhoEmBytes) implements ElementoSistema {

    @Override
    public long tamanho() {
        return tamanhoEmBytes;
    }

    @Override
    public void listar(int profundidade) {
        String espaco = "  ".repeat(profundidade);
        System.out.println(espaco + "📄 " + nome() + " (" + tamanhoEmBytes + " bytes)");
    }

    @Override
    public Optional<ElementoSistema> buscarPorNome(String nomeBusca) {
        if (nome().equalsIgnoreCase(nomeBusca)) {
            return Optional.of((ElementoSistema) this);
        }
        return Optional.empty();
    }
}
```

**Composto:**

```java
package br.exemplo.composite;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Composto do Composite. Pode conter arquivos e outras pastas (estrutura recursiva).
 */
public final class Pasta implements ElementoSistema {

    private final String nome;
    private final List<ElementoSistema> filhos = new ArrayList<>();

    public Pasta(String nome) {
        this.nome = nome;
    }

    public void adicionar(ElementoSistema elemento) {
        filhos.add(elemento);
    }

    public void remover(ElementoSistema elemento) {
        filhos.remove(elemento);
    }

    @Override
    public String nome() {
        return nome;
    }

    @Override
    public long tamanho() {
        // A recursividade é o coração do Composite: o tamanho da pasta é a soma dos filhos.
        return filhos.stream()
                     .mapToLong(ElementoSistema::tamanho)
                     .sum();
    }

    @Override
    public void listar(int profundidade) {
        String espaco = "  ".repeat(profundidade);
        System.out.println(espaco + "📁 " + nome() + " (" + tamanho() + " bytes)");
        for (var filho : filhos) {
            filho.listar(profundidade + 1);
        }
    }

    @Override
    public Optional<ElementoSistema> buscarPorNome(String nomeBusca) {
        if (nome().equalsIgnoreCase(nomeBusca)) {
            return Optional.of(this);
        }
        for (var filho : filhos) {
            Optional<ElementoSistema> encontrado = filho.buscarPorNome(nomeBusca);
            if (encontrado.isPresent()) {
                return encontrado;
            }
        }
        return Optional.empty();
    }

    public List<ElementoSistema> filhos() {
        return List.copyOf(filhos);
    }

    /**
     * Demonstra pattern matching for switch (Java 21) sobre a hierarquia selada.
     * Como ElementoSistema é selado e cobrimos Arquivo e Pasta, não precisa de default.
     */
    public static String resumo(ElementoSistema elemento) {
        return switch (elemento) {
            case Arquivo a -> "Arquivo: " + a.nome() + " (" + a.tamanho() + " bytes)";
            case Pasta p   -> "Pasta: " + p.nome() + " com " + p.filhos().size() + " itens";
        };
    }
}
```

**Cliente que usa a árvore de forma uniforme:**

```java
package br.exemplo.composite;

public class SistemaArquivosCliente {

    public static void main(String[] args) {
        ElementoSistema documento = new Arquivo("contrato.pdf", 1_024L);
        ElementoSistema foto = new Arquivo("foto.jpg", 2_048L);

        Pasta pastaDocumentos = new Pasta("documentos");
        pastaDocumentos.adicionar(documento);
        pastaDocumentos.adicionar(foto);

        ElementoSistema relatorio = new Arquivo("relatorio.pdf", 512L);
        Pasta pastaRelatorios = new Pasta("relatorios");
        pastaRelatorios.adicionar(relatorio);

        Pasta raiz = new Pasta("raiz");
        raiz.adicionar(pastaDocumentos);
        raiz.adicionar(pastaRelatorios);

        // O cliente trata folha e composto da mesma maneira: pelo tipo ElementoSistema.
        System.out.println("Tamanho total da raiz: " + raiz.tamanho() + " bytes");
        raiz.exibir();

        System.out.println("\nBusca por 'relatorio.pdf':");
        raiz.buscarPorNome("relatorio.pdf")
            .ifPresentOrElse(
                e -> System.out.println("Encontrado: " + Pasta.resumo(e)),
                () -> System.out.println("Não encontrado.")
            );
    }
}
```

Saída esperada:

```text
Tamanho total da raiz: 3584 bytes
📁 raiz (3584 bytes)
  📁 documentos (3072 bytes)
    📄 contrato.pdf (1024 bytes)
    📄 foto.jpg (2048 bytes)
  📁 relatorios (512 bytes)
    📄 relatorio.pdf (512 bytes)

Busca por 'relatorio.pdf':
Encontrado: Arquivo: relatorio.pdf (512 bytes)
```

### 4.4 Testes JUnit 5

```java
package br.exemplo.composite;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class CompositeTest {

    @Test
    @DisplayName("Deve calcular o tamanho total somando arquivos e subpastas recursivamente")
    void deveCalcularTamanhoTotalRecursivamente() {
        ElementoSistema contrato = new Arquivo("contrato.pdf", 1_024L);
        ElementoSistema foto = new Arquivo("foto.jpg", 2_048L);

        Pasta documentos = new Pasta("documentos");
        documentos.adicionar(contrato);
        documentos.adicionar(foto);

        ElementoSistema relatorio = new Arquivo("relatorio.pdf", 512L);
        Pasta relatorios = new Pasta("relatorios");
        relatorios.adicionar(relatorio);

        Pasta raiz = new Pasta("raiz");
        raiz.adicionar(documentos);
        raiz.adicionar(relatorios);

        assertEquals(3_584L, raiz.tamanho());
    }

    @Test
    @DisplayName("Deve buscar um arquivo aninhado em qualquer nível da árvore")
    void deveBuscarArquivoAninhado() {
        ElementoSistema alvo = new Arquivo("segredo.txt", 100L);
        Pasta interna = new Pasta("interna");
        interna.adicionar(alvo);

        Pasta media = new Pasta("media");
        media.adicionar(interna);

        Pasta raiz = new Pasta("raiz");
        raiz.adicionar(media);

        assertTrue(raiz.buscarPorNome("segredo.txt").isPresent());
        assertEquals("segredo.txt", raiz.buscarPorNome("segredo.txt").get().nome());
    }

    @Test
    @DisplayName("Deve retornar vazio ao buscar nome que não existe")
    void deveRetornarVazioQuandoNaoEncontrar() {
        Pasta raiz = new Pasta("raiz");
        raiz.adicionar(new Arquivo("a.txt", 10L));
        assertTrue(raiz.buscarPorNome("inexistente.txt").isEmpty());
    }

    @Test
    @DisplayName("Deve remover um filho e refletir na remoção da árvore")
    void deveRemoverFilho() {
        ElementoSistema temporario = new Arquivo("tmp.log", 50L);
        Pasta pasta = new Pasta("pasta");
        pasta.adicionar(temporario);
        assertEquals(50L, pasta.tamanho());

        pasta.remover(temporario);
        assertEquals(0L, pasta.tamanho());
        assertTrue(pasta.buscarPorNome("tmp.log").isEmpty());
    }

    @Test
    @DisplayName("Deve tratar folha e composto uniformemente via pattern matching")
    void deveTratarFolhaECompostoUniformemente() {
        ElementoSistema arquivo = new Arquivo("x.txt", 10L);
        ElementoSistema pasta = new Pasta("pasta");

        assertEquals("Arquivo: x.txt (10 bytes)", Pasta.resumo(arquivo));
        assertEquals("Pasta: pasta com 0 itens", Pasta.resumo(pasta));
    }
}
```

---

## 5. Decorator

### 5.1 Definição

O **Decorator** permite adicionar responsabilidades a um objeto **dinamicamente**, envolvendo-o em objetos decoradores que implementam a mesma interface. O cliente continua lidando com o mesmo tipo, enquanto o comportamento é enriquecido em tempo de execução.

É a alternativa orientada a objetos à criação de subclasses para cada combinação de funcionalidades. Em vez de `ImagemSepia`, `ImagemSepiaEBrilho`, `ImagemPretoEBranco`, etc., empilhamos filtros: `new FiltroBrilho(new FiltroSepia(imagem), 70)`.

### 5.2 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class Imagem {
        <<interface>>
        +String renderizar()
        +int largura()
        +int altura()
    }
    class ImagemFoto {
        <<record>>
        +String caminho
        +int largura
        +int altura
    }
    class FiltroImagem {
        <<abstract>>
        -Imagem imagem
    }
    class FiltroSepia
    class FiltroPretoEBranco
    class FiltroBrilho {
        -int intensidade
    }
    Imagem <|.. ImagemFoto : implements
    Imagem <|.. FiltroImagem : implements
    FiltroImagem <|.. FiltroSepia
    FiltroImagem <|.. FiltroPretoEBranco
    FiltroImagem <|.. FiltroBrilho
    FiltroImagem o-- Imagem : decora
```

### 5.3 Código Java 21 completo

**Interface do componente:**

```java
package br.exemplo.decorator;

public interface Imagem {

    String renderizar();

    int largura();

    int altura();
}
```

**Componente concreto (imutável, `record`):**

```java
package br.exemplo.decorator;

public final record ImagemFoto(String caminho, int largura, int altura) implements Imagem {

    @Override
    public String renderizar() {
        return "Renderizando imagem: " + caminho() + " [" + largura() + "x" + altura() + "]";
    }
}
```

**Decorador base abstrato:**

```java
package br.exemplo.decorator;

/**
 * Decorador base. Mantém uma referência ao componente decorado e delega
 * os métodos que não altera, permitindo que subclasses sobrescrevam só o necessário.
 */
public abstract class FiltroImagem implements Imagem {

    protected final Imagem imagem;

    protected FiltroImagem(Imagem imagem) {
        this.imagem = imagem;
    }

    @Override
    public int largura() {
        return imagem.largura();
    }

    @Override
    public int altura() {
        return imagem.altura();
    }
}
```

**Decoradores concretos:**

```java
package br.exemplo.decorator;

public final class FiltroSepia extends FiltroImagem {

    public FiltroSepia(Imagem imagem) {
        super(imagem);
    }

    @Override
    public String renderizar() {
        return imagem.renderizar() + " | filtro: sépia";
    }
}
```

```java
package br.exemplo.decorator;

public final class FiltroPretoEBranco extends FiltroImagem {

    public FiltroPretoEBranco(Imagem imagem) {
        super(imagem);
    }

    @Override
    public String renderizar() {
        return imagem.renderizar() + " | filtro: preto e branco";
    }
}
```

```java
package br.exemplo.decorator;

public final class FiltroBrilho extends FiltroImagem {

    private final int intensidade;

    public FiltroBrilho(Imagem imagem, int intensidade) {
        super(imagem);
        this.intensidade = intensidade;
    }

    @Override
    public String renderizar() {
        return imagem.renderizar() + " | filtro: brilho (" + intensidade + "%)";
    }
}
```

**Cliente montando filtros em tempo de execução:**

```java
package br.exemplo.decorator;

import java.util.Scanner;

public class EditorDeImagens {

    public static void main(String[] args) {
        Imagem base = new ImagemFoto("foto_perfil.jpg", 1920, 1080);

        // O cliente decide quais filtros aplicar e em que ordem, em tempo de execução.
        Imagem comFiltros = new FiltroBrilho(
                new FiltroSepia(
                        new FiltroPretoEBranco(base)),
                70);

        System.out.println(comFiltros.renderizar());
        // Saída:
        // Renderizando imagem: foto_perfil.jpg [1920x1080] |
        //   filtro: preto e branco | filtro: sépia | filtro: brilho (70%)

        System.out.println("Dimensões preservadas: " + comFiltros.largura() + "x" + comFiltros.altura());
    }
}
```

### 5.4 Testes JUnit 5

```java
package br.exemplo.decorator;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class DecoratorTest {

    @Test
    @DisplayName("Deve aplicar vários filtros em tempo de execução, preservando a interface")
    void deveAplicarVariosFiltrosEmTempoDeExecucao() {
        Imagem imagem = new ImagemFoto("foto.jpg", 1920, 1080);
        Imagem decorada = new FiltroBrilho(
                new FiltroSepia(
                        new FiltroPretoEBranco(imagem)),
                70);

        String resultado = decorada.renderizar();
        assertTrue(resultado.contains("foto.jpg"));
        assertTrue(resultado.contains("preto e branco"));
        assertTrue(resultado.contains("sépia"));
        assertTrue(resultado.contains("brilho (70%)"));
        // Dimensões são delegadas ao componente original
        assertEquals(1920, decorada.largura());
        assertEquals(1080, decorada.altura());
    }

    @Test
    @DisplayName("A ordem dos filtros afeta a string renderizada")
    void ordemDosFiltrosImporta() {
        Imagem base = new ImagemFoto("a.jpg", 100, 100);
        Imagem ordemA = new FiltroSepia(new FiltroBrilho(base, 50));
        Imagem ordemB = new FiltroBrilho(new FiltroSepia(base), 50);

        assertNotEquals(ordemA.renderizar(), ordemB.renderizar());
    }

    @Test
    @DisplayName("Um único filtro também deve funcionar")
    void umUnicoFiltroFunciona() {
        Imagem imagem = new ImagemFoto("solo.png", 800, 600);
        Imagem apenasSepia = new FiltroSepia(imagem);

        assertTrue(apenasSepia.renderizar().contains("sépia"));
        assertEquals(800, apenasSepia.largura());
    }
}
```

---

## 6. Proxy

### 6.1 Definição

O **Proxy** fornece um substituto ou representante de outro objeto para controlar o acesso a ele. O cliente interage com o proxy, que pode:

- **Proteção:** verificar permissões antes de encaminhar a chamada.
- **Virtual / Lazy loading:** criar o objeto real apenas quando for necessário (objeto caro de instanciar).
- **Cache:** devolver resultados armazenados, evitando chamadas repetidas (útil em serviços remotos).
- **Remoto:** encapsular a comunicação com um objeto em outra máquina/JVM.

No exemplo, `ServicoRemotoProxy` implementa **controle de acesso**, **lazy loading** e **cache** sobre um `ServicoRemotoReal` que simula uma chamada de rede cara.

### 6.2 Diagrama de classes (Mermaid)

```mermaid
classDiagram
    class ServicoRemoto {
        <<interface>>
        +DadosUsuario buscarDadosUsuario(String id)
    }
    class DadosUsuario {
        <<record>>
        +String id
        +String nome
        +String email
    }
    class ServicoRemotoReal {
        +static int chamadas
        +void simulaLatenciaDeRede()
    }
    class ServicoRemotoProxy {
        -ServicoRemoto real
        -String usuarioAutenticado
        -Map~String, DadosUsuario~ cache
        +boolean realFoiCriado()
        +int tamanhoCache()
    }
    ServicoRemoto <|.. ServicoRemotoReal : implements
    ServicoRemoto <|.. ServicoRemotoProxy : implements
    ServicoRemotoProxy ..> ServicoRemotoReal : usa (lazy)
    ServicoRemotoProxy --> DadosUsuario : devolve do cache ou real
```

### 6.3 Código Java 21 completo

**Interface do serviço:**

```java
package br.exemplo.proxy;

public interface ServicoRemoto {

    DadosUsuario buscarDadosUsuario(String id);
}
```

**Resultado (imutável, `record`):**

```java
package br.exemplo.proxy;

public final record DadosUsuario(String id, String nome, String email) {}
```

**Objeto real (caro / remoto):**

```java
package br.exemplo.proxy;

/**
 * Objeto real. Simula um serviço remoto caro: instanciação e chamada possuem latência.
 */
public class ServicoRemotoReal implements ServicoRemoto {

    public static int chamadas = 0;

    public ServicoRemotoReal() {
        // Simula conexão cara (ex.: handshake TCP/TLS, autenticação)
    }

    @Override
    public DadosUsuario buscarDadosUsuario(String id) {
        chamadas++;
        simulaLatenciaDeRede();
        return new DadosUsuario(id, "Usuário " + id, "usuario" + id + "@exemplo.com");
    }

    private void simulaLatenciaDeRede() {
        try {
            Thread.sleep(50);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
```

**Proxy (controle de acesso + lazy loading + cache):**

```java
package br.exemplo.proxy;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Proxy do ServicoRemoto.
 * Responsabilidades:
 *  1. Controle de acesso: só permite consultar dados do próprio usuário ou de administradores.
 *  2. Lazy loading: o ServicoRemotoReal só é criado na primeira chamada real.
 *  3. Cache: resultados são armazenados para evitar chamadas repetidas ao serviço real.
 */
public class ServicoRemotoProxy implements ServicoRemoto {

    private ServicoRemoto real; // nulo até o primeiro uso (lazy loading)
    private final String usuarioAutenticado;
    private final Map<String, DadosUsuario> cache = new ConcurrentHashMap<>();

    public ServicoRemotoProxy(String usuarioAutenticado) {
        this.usuarioAutenticado = usuarioAutenticado;
    }

    private ServicoRemoto real() {
        if (real == null) {
            real = new ServicoRemotoReal();
        }
        return real;
    }

    @Override
    public DadosUsuario buscarDadosUsuario(String id) {
        verificarAcesso(id);
        return cache.computeIfAbsent(id, chave -> real().buscarDadosUsuario(chave));
    }

    private void verificarAcesso(String id) {
        boolean eAdmin = "admin".equalsIgnoreCase(usuarioAutenticado);
        boolean eProprio = id.equals(usuarioAutenticado);
        if (!eAdmin && !eProprio) {
            throw new SecurityException(
                "Acesso negado: " + usuarioAutenticado + " não pode consultar dados de " + id);
        }
    }

    /** Para fins de teste: indica se o objeto real já foi instanciado. */
    public boolean realFoiCriado() {
        return real != null;
    }

    /** Para fins de teste: quantidade de entradas no cache. */
    public int tamanhoCache() {
        return cache.size();
    }
}
```

**Cliente:**

```java
package br.exemplo.proxy;

public class ClienteProxy {

    public static void main(String[] args) {
        ServicoRemoto servico = new ServicoRemotoProxy("paulo");

        // Lazy loading: o ServicoRemotoReal ainda NÃO foi criado.
        System.out.println("Real criado antes do uso? " + ((ServicoRemotoProxy) servico).realFoiCriado());

        // Primeira chamada: cria o real, consulta a rede e armazena no cache.
        DadosUsuario dados = servico.buscarDadosUsuario("paulo");
        System.out.println(dados);
        System.out.println("Real criado após o uso? " + ((ServicoRemotoProxy) servico).realFoiCriado());

        // Segunda chamada: vem do cache, não incrementa o contador de chamadas reais.
        DadosUsuario dadosNovamente = servico.buscarDadosUsuario("paulo");
        System.out.println("Mesmo objeto do cache? " + (dados == dadosNovamente));

        // Controle de acesso: paulo tentando consultar dados de outro usuário gera exceção.
        try {
            servico.buscarDadosUsuario("outro");
        } catch (SecurityException e) {
            System.out.println("Bloqueado: " + e.getMessage());
        }
    }
}
```

### 6.4 Testes JUnit 5

```java
package br.exemplo.proxy;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ProxyTest {

    @Test
    @DisplayName("Lazy loading: o serviço real só é criado na primeira chamada")
    void lazyLoadingRealSaoCriadoNaPrimeiraChamada() {
        ServicoRemotoReal.chamadas = 0;
        ServicoRemotoProxy proxy = new ServicoRemotoProxy("paulo");

        assertFalse(proxy.realFoiCriado(), "O real não deve existir antes de qualquer uso");

        proxy.buscarDadosUsuario("paulo");

        assertTrue(proxy.realFoiCriado(), "Após o uso, o real deve ter sido criado");
        assertEquals(1, ServicoRemotoReal.chamadas);
    }

    @Test
    @DisplayName("Cache: a segunda chamada para o mesmo id não consulta o serviço real")
    void cacheEvitaChamadasRepetidas() {
        ServicoRemotoReal.chamadas = 0;
        ServicoRemotoProxy proxy = new ServicoRemotoProxy("paulo");

        proxy.buscarDadosUsuario("paulo");
        proxy.buscarDadosUsuario("paulo");
        proxy.buscarDadosUsuario("paulo");

        assertEquals(1, ServicoRemotoReal.chamadas, "Apenas a primeira chamada deve atingir o real");
        assertEquals(1, proxy.tamanhoCache());
    }

    @Test
    @DisplayName("Controle de acesso: usuário não admin não pode consultar dados de outro")
    void controleDeAcessoNegaConsultaDeOutroUsuario() {
        ServicoRemotoProxy proxy = new ServicoRemotoProxy("paulo");

        SecurityException ex = assertThrows(SecurityException.class,
                () -> proxy.buscarDadosUsuario("outro"));
        assertTrue(ex.getMessage().contains("Acesso negado"));
    }

    @Test
    @DisplayName("Admin pode consultar dados de qualquer usuário")
    void adminPodeConsultarDadosDeQualquerUsuario() {
        ServicoRemotoProxy proxy = new ServicoRemotoProxy("admin");

        assertDoesNotThrow(() -> proxy.buscarDadosUsuario("qualquer"));
        assertEquals(1, proxy.tamanhoCache());
    }

    @Test
    @DisplayName("Usuário pode consultar os próprios dados")
    void usuarioConsultaPropriosDados() {
        ServicoRemotoProxy proxy = new ServicoRemotoProxy("paulo");

        DadosUsuario dados = proxy.buscarDadosUsuario("paulo");
        assertEquals("paulo", dados.id());
        assertEquals("Usuário paulo", dados.nome());
    }
}
```

---

## 7. Comparação: Composite vs Decorator vs Proxy

Embora os três usem composição (um objeto segura referência a outro), suas intenções e estruturas são diferentes:

| Dimensão | Composite | Decorator | Proxy |
|----------|-----------|-----------|-------|
| **Intenção** | Estrutura recursiva parte-todo | Acrescentar responsabilidades dinamicamente | Controlar acesso a um objeto |
| **Estrutura** | Árvore (composto contém vários filhos) | Cadeia (um decorador envolve um componente) | 1:1 (proxy representa um único real) |
| **Interface do cliente** | Trata folha e composto uniformemente | Mesma interface do componente decorado | Mesma interface do objeto real |
| **Recursividade** | Sim, inerente (pasta contém pastas) | Não necessária (pode empilhar, mas não é árvore parte-todo) | Não |
| **Quando o objeto real é criado** | Sempre (nó da árvore) | Sempre (o componente existe) | Pode ser adiado (lazy loading) |
| **Exemplo neste capítulo** | Sistema de arquivos | Filtros de imagem | Serviço remoto com cache/acesso |

**Regra prática para escolher:**

- Precisa tratar "um" e "muitos" da mesma forma? → **Composite**.
- Precisa adicionar comportamentos a um objeto já existente, sem alterá-lo? → **Decorator**.
- Precisa intermediar o acesso (permissão, lazy, cache, remoto)? → **Proxy**.

> 💡 Eles também podem se complementar: um sistema de arquivos (Composite) pode ter arquivos decorados com criptografia (Decorator) e acessados por um proxy que controla permissão de leitura (Proxy). Veja a seção 12.

---

## 8. Consequências positivas de cada um

### Composite

- **Uniformidade:** o cliente não precisa diferenciar folha de composto; o código fica mais simples e sem condicionais de tipo espalhados.
- **Facilidade para adicionar novos tipos de elementos:** basta implementar `ElementoSistema` (restrito pelo `permits`).
- **Recursividade natural:** operações como `tamanho()`, `buscarPorNome()` e `listar()` percorrem a árvore automaticamente.

### Decorator

- **Flexibilidade em tempo de execução:** responsabilidades são adicionadas e removidas ao envolver/desenvolver objetos, sem recompilar ou reiniciar.
- **Evita explosão de subclasses:** não é preciso uma classe para cada combinação de funcionalidades.
- **Princípio da responsabilidade única:** cada decorador faz uma coisa (um filtro, uma taxa, um log).

### Proxy

- **Controle centralizado:** segurança, cache e lazy loading ficam em um só lugar, sem espalhar lógica pelo cliente.
- **Lazy loading economiza recursos:** objetos caros só são instanciados quando realmente usados.
- **Cache reduz chamadas caras:** especialmente valioso em serviços remotos, I/O de disco e consultas a banco de dados.
- **O cliente não sabe que está falando com um proxy:** transparência de interface.

---

## 9. Consequências negativas de cada um

### Composite

- **Projeto mais geral pode ficar muito abstrato:** tornar o componente genérico demais para acomodar folha e composto pode dificultar métodos específicos de cada um.
- **Segurança em tempo de compilação limitada:** métodos de adição/remoção (`adicionar`, `remover`) só fazem sentido no composto; chamá-los em uma folha exige lançar exceção ou usar downcast. No nosso exemplo, `Pasta` expõe esses métodos diretamente, então o cliente precisa conhecer o tipo concreto para usá-los — o que quebra um pouco a transparência ideal do pattern.
- **Profundidade excessiva da árvore pode causar `StackOverflowError`** em operações recursivas mal cuidadas.

### Decorator

- **Muitos objetos pequenos:** cada responsabilidade adicionada cria uma nova instância, aumentando a pressão sobre o GC e a memória.
- **Dificulta a inspeção:** depurar uma cadeia longa de decoradores é mais confuso; o stack trace fica maior e o `instanceof` se torna frágil.
- **A ordem dos decoradores importa:** `FiltroBrilho(FiltroSepia(img))` difere de `FiltroSepia(FiltroBrilho(img))`, o que pode gerar bugs sutis se o cliente não souber a ordem esperada.
- **Não é ideal para comportamentos que alteram a assinatura do método:** se um decorador precisa adicionar parâmetros, a interface comum não serve.

### Proxy

- **Indireção adiciona complexidade:** o cliente chama o proxy, não o real; rastrear quem é o "verdadeiro" requer cuidado.
- **Custo de desempenho:** cada chamada passa por uma camada extra (verificação, consulta ao cache).
- **Cache pode ficar desatualizado:** se o objeto real mudar sem avisar o proxy, o cliente recebe dados obsoletos (problema de invalidação de cache).
- **Lazy loading mascara lentidão:** o primeiro acesso pode ser inesperadamente lento porque acontece a criação/carregamento do real.

---

## 10. Quando NÃO usar cada um

### Não use Composite quando

- A estrutura é plana (não há hierarquia parte-todo). Uma lista simples de arquivos sem subpastas não precisa de Composite.
- Folha e composto têm interfaces tão diferentes que forçar um tipo comum gera métodos sem sentido em ambos.
- A profundidade da árvore é imprevisível e operações recursivas correm risco real de estourar a pilha; prefira iteração explícita.

### Não use Decorator quando

- O comportamento é estático e conhecido em tempo de compilação; uma subclasses direta é mais simples e performática.
- Você precisa adicionar parâmetros aos métodos (a interface comum impede isso).
- A ordem de aplicação não é controlada e pode gerar comportamento inconsistente.
- Só há uma responsabilidade adicional e nunca mudará: o pattern adiciona classes desnecessárias.

### Não use Proxy quando

- O cliente precisa acessar o objeto real diretamente sem nenhuma intermediação.
- Não há necessidade de controle de acesso, lazy loading, cache ou comunicação remota.
- A camada extra de indireção prejudica mais do que ajuda (ex.: latência crítica onde cada milissegundo conta e não há cache viável).

---

## 11. Anti-padrões comuns

1. **Composite como "caixa de tudo":** colocar métodos de todos os tipos possíveis no componente selado só para que folha e composto compilem, lançando `UnsupportedOperationException` na maioria. Isso viola o Princípio de Substituição de Liskov e torna o código frágil.

2. **Decorator com estado vazando entre instâncias:** usar campos estáticos ou compartilhados no decorador base, fazendo com que filtros aplicados a uma imagem afetem outra.

3. **Proxy que nunca delega:** criar um proxy que valida, loga e cacheia, mas esquece de encaminhar a chamada ao objeto real (ou cria um novo real a cada vez, anulando o lazy loading e o cache).

4. **Cache sem invalidação no Proxy:** armazenar resultados para sempre. Se os dados do serviço remoto mudam, o proxy continua devolvendo valores obsoletos. Sempre defina uma estratégia de expiração ou invalidação.

5. **Confundir Decorator com Proxy:** usar Decorator para controle de acesso (ele não foi feito para isso) ou Proxy para adicionar responsabilidades de negócio (ele não deve alterar a semântica do objeto real, só intermediar o acesso).

---

## 12. Exemplo prático adicional

Cenário: uma **galeria de mídia digital** que combina os três padrões:

- **Composite:** `Galeria` contém `Álbum` e `Mídia` (fotos/vídeos), tratados uniformemente.
- **Decorator:** `MarcaDagua` e `Legenda` enriquecem a renderização de uma mídia em tempo de execução.
- **Proxy:** `ProxyDownload` controla quem pode baixar, carrega o arquivo apenas quando solicitado (lazy) e cacheia o conteúdo.

```java
package br.exemplo.galeria;

import java.util.*;
import java.util.Optional;

/* ---------- Composite: mídia ---------- */

sealed interface Midia permits Album, Foto, Video {
    String titulo();
    long tamanhoEmBytes();
    void renderizar(int profundidade);
    Optional<Midia> buscarPorTitulo(String titulo);
}

final record Foto(String titulo, long tamanhoEmBytes, String resolucao) implements Midia {
    @Override
    public void renderizar(int profundidade) {
        System.out.println("  ".repeat(profundidade) + "🖼️ " + titulo() + " [" + resolucao + "] (" + tamanhoEmBytes() + " bytes)");
    }
    @Override
    public Optional<Midia> buscarPorTitulo(String t) {
        return titulo().equalsIgnoreCase(t) ? Optional.of(this) : Optional.empty();
    }
}

final record Video(String titulo, long tamanhoEmBytes, int duracaoSegundos) implements Midia {
    @Override
    public void renderizar(int profundidade) {
        System.out.println("  ".repeat(profundidade) + "🎬 " + titulo() + " [" + duracaoSegundos + "s] (" + tamanhoEmBytes() + " bytes)");
    }
    @Override
    public Optional<Midia> buscarPorTitulo(String t) {
        return titulo().equalsIgnoreCase(t) ? Optional.of(this) : Optional.empty();
    }
}

final class Album implements Midia {
    private final String titulo;
    private final List<Midia> itens = new ArrayList<>();
    Album(String titulo) { this.titulo = titulo; }
    public void adicionar(Midia m) { itens.add(m); }
    @Override public String titulo() { return titulo; }
    @Override public long tamanhoEmBytes() { return itens.stream().mapToLong(Midia::tamanhoEmBytes).sum(); }
    @Override public void renderizar(int profundidade) {
        System.out.println("  ".repeat(profundidade) + "📚 " + titulo() + " (" + tamanhoEmBytes() + " bytes)");
        for (var i : itens) i.renderizar(profundidade + 1);
    }
    @Override
    public Optional<Midia> buscarPorTitulo(String t) {
        if (titulo().equalsIgnoreCase(t)) return Optional.of(this);
        for (var i : itens) {
            var r = i.buscarPorTitulo(t);
            if (r.isPresent()) return r;
        }
        return Optional.empty();
    }
}

/* ---------- Decorator: renderização com marca d'água e legenda ---------- */

interface Renderizavel {
    String renderizar();
}

final record RenderizacaoSimples(String conteudo) implements Renderizavel {
    @Override public String renderizar() { return conteudo; }
}

abstract class DecoradorRenderizavel implements Renderizavel {
    protected final Renderizavel renderizavel;
    protected DecoradorRenderizavel(Renderizavel r) { this.renderizavel = r; }
}

final class MarcaDagua extends DecoradorRenderizavel {
    private final String texto;
    MarcaDagua(Renderizavel r, String texto) { super(r); this.texto = texto; }
    @Override public String renderizar() { return renderizavel.renderizar() + " [@" + texto + "]"; }
}

final class Legenda extends DecoradorRenderizavel {
    private final String texto;
    Legenda(Renderizavel r, String texto) { super(r); this.texto = texto; }
    @Override public String renderizar() { return renderizavel.renderizar() + " — \"" + texto + "\""; }
}

/* ---------- Proxy: download controlado, lazy e cache ---------- */

interface Repositorio {
    byte[] baixar(String id);
}

final class RepositorioRemoto implements Repositorio {
    public static int downloads = 0;
    @Override
    public byte[] baixar(String id) {
        downloads++;
        return ("conteudo-do-arquivo-" + id).getBytes();
    }
}

final class ProxyDownload implements Repositorio {
    private Repositorio real; // lazy
    private final String usuario;
    private final Map<String, byte[]> cache = new ConcurrentHashMap<>();
    ProxyDownload(String usuario) { this.usuario = usuario; }
    private Repositorio real() { if (real == null) real = new RepositorioRemoto(); return real; }
    @Override
    public byte[] baixar(String id) {
        if (!"admin".equalsIgnoreCase(usuario) && !id.equals(usuario)) {
            throw new SecurityException(usuario + " não pode baixar " + id);
        }
        return cache.computeIfAbsent(id, chave -> real().baixar(chave));
    }
    boolean realFoiCriado() { return real != null; }
}

/* ---------- Uso integrado ---------- */

public class GaleriaApp {
    public static void main(String[] args) {
        // Composite
        Midia raiz = new Album("Férias");
        raiz.adicionar(new Foto("praia.jpg", 2_000_000L, "1920x1080"));
        Album noite = new Album("Noite");
        noite.adicionar(new Video("fogo-de-artificio.mp4", 50_000_000L, 120));
        raiz.adicionar(noite);
        raiz.renderizar(0);

        // Decorator
        Renderizavel r = new Legenda(new MarcaDagua(new RenderizacaoSimples("minha foto"), "paulo"), "Por do sol");
        System.out.println(r.renderizar());

        // Proxy
        Repositorio repo = new ProxyDownload("paulo");
        byte[] arquivo = repo.baixar("paulo"); // cria o real + cache na primeira vez
        byte[] novamente = repo.baixar("paulo"); // vem do cache
        System.out.println("Mesmo conteúdo em cache? " + java.util.Arrays.equals(arquivo, novamente));
    }
}
```

Este exemplo mostra que os três padrões resolvem problemas distintos e podem coexistir no mesmo domínio sem se sobrepor.

---

## 13. Resumo rápido

- **Composite:** árvore de objetos; folha e composto tratados uniformemente; use `sealed interface ... permits` + `record` para folhas imutáveis em Java 21. Ideal para parte-todo recursivo (pastas, menus, componentes de UI).
- **Decorator:** responsabilidades adicionadas em tempo de execução envolvendo o objeto; evita explosão de subclasses; a ordem dos decoradores importa.
- **Proxy:** substituto que controla acesso, faz lazy loading e cacheia; o cliente não sabe que está falando com um proxy; cuidado com cache desatualizado.
- Eles não são intercambiáveis: escolha pelo problema (estrutura recursiva vs responsabilidade vs controle de acesso).
- Use pattern matching for `switch` para navegar hierarquias seladas de forma segura e concisa.
- Não aplique nenhum dos três só porque "é um pattern"; aplique quando houver dor real (duplicação, rigidez, dificuldade de testar).

---

## 14. Referências

- Gamma, E. et al. *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley, 1994 (GoF).
- Oracle, *Java Language Specification, Java 21 Edition* — sealed classes and interfaces, records, pattern matching for switch.
- JUnit 5 User Guide — https://junit.org/junit5/docs/current/user-guide/
