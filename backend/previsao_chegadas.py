from __future__ import annotations

import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path
from typing import Any

from previsao import calcular_mae, deslocar_mes, projetar_meses


HORIZONTE = 3
MESES = {
    nome: numero
    for numero, nome in enumerate(
        "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(),
        start=1,
    )
}


def carregar_chegadas(arquivos: list[Path]) -> dict[tuple[int, int], int]:
    """Soma a coluna Chegadas dos arquivos anuais oficiais do MTur."""
    totais: dict[tuple[int, int], int] = defaultdict(int)
    anos_importados: set[int] = set()
    for arquivo in arquivos:
        dados_anuais: dict[tuple[int, int], int] = defaultdict(int)
        with arquivo.open(encoding="cp1252", newline="") as entrada:
            linhas = csv.DictReader(entrada, delimiter=";")
            colunas = set(linhas.fieldnames or [])
            if {"cod pais", "cod uf", "cod via", "cod mes", "ano", "Chegadas"} <= colunas:
                coluna_mes = "cod mes"
            elif {"nome_pais_correto", "UF", "Via_de_acesso", "mes", "ano", "Chegadas"} <= colunas:
                coluna_mes = "mes"
            else:
                raise ValueError(f"{arquivo}: formato de chegadas do MTur não reconhecido.")

            for linha in linhas:
                try:
                    if None in linha or None in linha.values():
                        raise ValueError
                    ano = int(linha["ano"])
                    mes = (
                        int(linha[coluna_mes])
                        if coluna_mes == "cod mes"
                        else MESES[linha[coluna_mes].strip().casefold()]
                    )
                    chegadas = int(linha["Chegadas"])
                    if ano < 2 or not 1 <= mes <= 12 or chegadas < 0:
                        raise ValueError
                except (KeyError, ValueError) as erro:
                    raise ValueError(
                        f"{arquivo}:{linhas.line_num}: ano, mês ou contagem inválida."
                    ) from erro
                dados_anuais[ano, mes] += chegadas

        anos = {ano for ano, _ in dados_anuais}
        if len(anos) != 1:
            raise ValueError(f"{arquivo}: o arquivo precisa conter dados de um único ano.")
        if anos & anos_importados:
            raise ValueError(f"{arquivo}: já foi fornecido um arquivo para {min(anos)}.")
        anos_importados.update(anos)
        totais.update(dados_anuais)
    return dict(totais)


def formatar_periodo(periodo: tuple[int, int]) -> str:
    ano, mes = periodo
    return f"{ano:04d}-{mes:02d}"


def gerar_relatorio(chegadas: dict[tuple[int, int], int]) -> dict[str, Any]:
    if not chegadas:
        raise ValueError("Forneça uma série com observações mensais.")
    primeiro, ultimo = min(chegadas), max(chegadas)
    corte_treino = deslocar_mes(ultimo, -HORIZONTE)
    if primeiro > corte_treino:
        raise ValueError("A série precisa conter histórico anterior ao trimestre de avaliação.")

    treino = {periodo: total for periodo, total in chegadas.items() if periodo <= corte_treino}
    comparacoes = []
    for estimativa in projetar_meses(treino, corte_treino, HORIZONTE):
        alvo = (estimativa["ano"], estimativa["mes"])
        real = chegadas.get(alvo)
        previsto = estimativa["previsto"]
        comparacoes.append(
            {
                "periodo": formatar_periodo(alvo),
                "referencia": formatar_periodo(deslocar_mes(alvo, -12)),
                "real": real,
                "previsto": previsto,
                "erro_absoluto": abs(real - previsto) if real is not None and previsto is not None else None,
            }
        )

    avaliadas = [linha for linha in comparacoes if linha["erro_absoluto"] is not None]
    serie = []
    periodo = primeiro
    while periodo <= ultimo:
        serie.append(
            {
                "periodo": formatar_periodo(periodo),
                "tipo": "observado" if periodo in chegadas else "lacuna",
                "chegadas": chegadas.get(periodo),
            }
        )
        periodo = deslocar_mes(periodo, 1)

    for estimativa in projetar_meses(chegadas, ultimo, HORIZONTE):
        alvo = (estimativa["ano"], estimativa["mes"])
        serie.append(
            {
                "periodo": formatar_periodo(alvo),
                "tipo": "estimado",
                "chegadas": estimativa["previsto"],
                "referencia": formatar_periodo(deslocar_mes(alvo, -12)),
            }
        )

    return {
        "indicador": "Chegadas de turistas internacionais ao Brasil",
        "fonte": "https://dados.turismo.gov.br/pt_BR/dataset/chegada-de-turistas-internacionais",
        "metodo": "Repetição do total observado no mesmo mês do ano anterior",
        "horizonte_meses": HORIZONTE,
        "avaliacao": {
            "treino_ate": formatar_periodo(corte_treino),
            "mae_chegadas_por_mes": calcular_mae(avaliadas) if avaliadas else None,
            "meses_avaliados": len(avaliadas),
            "comparacoes": comparacoes,
        },
        "projecao_com_dados_ate": formatar_periodo(ultimo),
        "serie": serie,
        "limitacoes": [
            "Meses ausentes e previsões sem referência sazonal recebem valor nulo.",
            "O método repete a sazonalidade e tende a errar quando o patamar de chegadas muda.",
            "O MAE descreve apenas o trimestre avaliado. A série nacional mede entradas no país.",
        ],
        "orientacao": (
            "Use a projeção como referência inicial para planejar equipes de atendimento "
            "nos períodos de maior fluxo. Revise o volume com dados recentes do ponto de entrada."
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Avalia e projeta as chegadas mensais do MTur.")
    parser.add_argument("arquivos", nargs="+", type=Path, help="Arquivos CSV anuais do MTur.")
    parser.add_argument("--saida", type=Path, help="Arquivo JSON. Por padrão, imprime no terminal.")
    args = parser.parse_args()
    try:
        relatorio = gerar_relatorio(carregar_chegadas(args.arquivos))
        conteudo = json.dumps(relatorio, indent=2, ensure_ascii=False) + "\n"
        if args.saida is None:
            print(conteudo, end="")
        else:
            args.saida.write_text(conteudo, encoding="utf-8")
    except (OSError, ValueError, csv.Error) as erro:
        parser.exit(1, f"Erro: {erro}\n")


if __name__ == "__main__":
    main()
