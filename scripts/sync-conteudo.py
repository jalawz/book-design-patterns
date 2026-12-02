#!/usr/bin/env python3
"""Sincroniza o conteúdo do site a partir do projeto do livro.

Fonte única de verdade:  ../design_patterns_20/
Destino:                 src/content/docs/, src/assets/, public/downloads/

Uso:  python3 scripts/sync-conteudo.py
"""
from __future__ import annotations

import pathlib
import re
import shutil

RAIZ = pathlib.Path(__file__).resolve().parent.parent
LIVRO = RAIZ.parent / "design_patterns_20"
DOCS = RAIZ / "src" / "content" / "docs"

H1 = re.compile(r"^#\s+(.*)$")


def yaml_str(texto: str) -> str:
    return '"' + texto.replace("\\", "\\\\").replace('"', '\\"') + '"'


def descricao(texto: str, limite: int = 170) -> str:
    """A primeira citação do texto vira a meta description da página."""
    for linha in texto.splitlines():
        linha = linha.strip()
        if linha.startswith(">"):
            limpa = re.sub(r"^>\s*", "", linha).strip(" “”\"'")
            limpa = re.sub(r"[*_`]", "", limpa)
            limpa = re.sub(r"\s+", " ", limpa).strip()
            if len(limpa) > limite:
                limpa = limpa[:limite].rstrip() + "…"
            return limpa
    return ""


def converter(
    origem: pathlib.Path,
    destino: pathlib.Path,
    ordem: int,
    titulo: str | None = None,
    descricao_meta: str | None = None,
    estrofes: bool = False,
) -> None:
    bruto = origem.read_text(encoding="utf-8")
    linhas = bruto.splitlines()

    if titulo is None and linhas and (m := H1.match(linhas[0])):
        titulo = m.group(1).strip()
    if titulo:
        # Remove o H1 do corpo: o título já vem do frontmatter.
        linhas = [l for i, l in enumerate(linhas) if not (i == 0 and H1.match(l))]
        while linhas and not linhas[0].strip():
            linhas = linhas[1:]

    corpo = "\n".join(linhas).strip() + "\n"
    if not titulo:
        raise SystemExit(f"sem H1 de título: {origem}")

    if estrofes:
        # Dedicatória: estrofes centralizadas, como na edição impressa.
        partes = [p.strip() for p in corpo.split("\n\n") if p.strip()]
        corpo = (
            "\n\n".join(
                '<p align="center"><em>'
                + "<br>\n".join(l.rstrip() for l in p.splitlines()).strip()
                + "</em></p>"
                for p in partes
            )
            + "\n"
        )

    meta = (
        "---\n"
        f"title: {yaml_str(titulo)}\n"
        f"description: {yaml_str(descricao_meta or descricao(bruto))}\n"
        "sidebar:\n"
        f"  order: {ordem}\n"
        "---\n\n"
    )
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(meta + corpo, encoding="utf-8")
    print(f"  {destino.relative_to(RAIZ)}  ({titulo})")


def main() -> None:
    capitulos = sorted((LIVRO / "capitulos").glob("*.md"))
    if not capitulos:
        raise SystemExit(f"capítulos não encontrados em {LIVRO / 'capitulos'}")

    print("capítulos:")
    for indice, arquivo in enumerate(capitulos, start=1):
        converter(arquivo, DOCS / "capitulos" / arquivo.name, indice)

    print("abertura:")
    converter(
        LIVRO / "frontmatter" / "dedicatoria.md",
        DOCS / "dedicatoria.md",
        1,
        titulo="Dedicatória",
        descricao_meta="À Karen e à Agnes Valentina — a dedicatória de O Padrão Certo.",
        estrofes=True,
    )
    converter(LIVRO / "frontmatter" / "prefacio.md", DOCS / "prefacio.md", 2)

    print("assets:")
    capa = LIVRO / "capa" / "capa-final.png"
    if capa.exists():
        shutil.copy2(capa, RAIZ / "src" / "assets" / "cover.png")
        print("  src/assets/cover.png")

    pdf = LIVRO / "build" / "O Padrão Certo.pdf"
    if pdf.exists():
        shutil.copy2(pdf, RAIZ / "public" / "downloads" / "o-padrao-certo.pdf")
        print("  public/downloads/o-padrao-certo.pdf")


if __name__ == "__main__":
    main()
