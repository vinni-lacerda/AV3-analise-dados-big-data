import csv
import io
import logging
import os
from collections import Counter
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Annotated, Any, Literal

from fastapi import FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy.engine import Connection
from sqlalchemy.exc import DBAPIError

from analise import (
    conectar,
    p1_cidades_mais_empregos,
    p2_meses_mais_admissoes_por_cidade,
    p3_cidades_maior_remuneracao,
    p4_cnaes_maior_remuneracao_mediana_dezembro,
    p5_priorizar_busca_trabalho,
    p6_cidades_por_cnae,
    p7_participacao_mulheres,
    p8_escolaridade_mais_comum,
)
from explorador import MEDIA_REMUNERACAO, ORIGEM, agrupar_vinculos, consultar, filtros_sql
from indicadores import contar_admissoes
from previsao import montar_resultado_previsao, obter_serie_mensal

BANCO_PADRAO = Path(__file__).resolve().parents[1] / "dados" / "turismo.db"
ORIGENS_PADRAO = "http://localhost:3000,http://127.0.0.1:3000"
CONSULTAS_NEGOCIO = {
    "q1": p1_cidades_mais_empregos,
    "q2": p2_meses_mais_admissoes_por_cidade,
    "q3": p3_cidades_maior_remuneracao,
    "q4": p4_cnaes_maior_remuneracao_mediana_dezembro,
    "q5": p5_priorizar_busca_trabalho,
    "q6": p6_cidades_por_cnae,
    "q7": p7_participacao_mulheres,
    "q8": p8_escolaridade_mais_comum,
}
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Observatório RAIS Turismo",
    description="Indicadores agregados de vínculos e admissões em atividades características do turismo.",
    responses={503: {"description": "Base analítica indisponível"}},
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origem.strip()
        for origem in os.getenv("TURISMO_ORIGENS_FRONTEND", ORIGENS_PADRAO).split(",")
        if origem.strip()
    ],
    allow_methods=["GET"],
    expose_headers=["Content-Disposition"],
)


class UF(BaseModel):
    uf_codigo: str
    uf_nome: str


class Regiao(BaseModel):
    regiao_codigo: str
    regiao_nome: str


class ACT(BaseModel):
    act_codigo: str
    act_nome: str


class Metadados(BaseModel):
    fonte: Literal["RAIS Turismo"] = "RAIS Turismo"
    unidade: Literal["admissoes"] = "admissoes"
    anos: list[int]
    ufs: list[UF]
    regioes: list[Regiao]
    atividades: list[ACT]
    sexos: list[str]
    escolaridades: list[str]


class FiltrosPainel(BaseModel):
    ano: int = Field(ge=2000, le=2100, description="Ano de referência na RAIS")
    mes_inicio: int | None = Field(None, ge=1, le=12, description="Primeiro mês, inclusive")
    mes_fim: int | None = Field(None, ge=1, le=12, description="Último mês, inclusive")
    uf_codigo: str | None = Field(None, pattern=r"^[0-9]{2}$")
    regiao_codigo: str | None = Field(None, min_length=1, max_length=12)
    act_codigo: str | None = Field(None, min_length=1, max_length=12)
    sexo: str | None = Field(None, min_length=1, max_length=80)
    escolaridade: str | None = Field(None, min_length=1, max_length=150)
    busca: str | None = Field(None, max_length=120)


class FiltrosTabela(FiltrosPainel):
    ordem: Literal["municipio", "uf", "act", "vinculos", "remuneracao"] = "vinculos"
    direcao: Literal["asc", "desc"] = "desc"


class Paginacao(FiltrosTabela):
    pagina: int = Field(1, ge=1, le=1_000_000)
    por_pagina: int = Field(25, ge=1, le=100)


class Periodo(BaseModel):
    ano: int
    mes_inicio: int
    mes_fim: int


class Mes(BaseModel):
    mes: int
    total_admissoes: int


class AdmissoesUF(UF):
    total_admissoes: int


class Indicadores(BaseModel):
    periodo: Periodo
    uf_codigo: str | None
    unidade: Literal["admissoes"] = "admissoes"
    total_admissoes: int
    serie_mensal: list[Mes]
    por_uf: list[AdmissoesUF]


class VinculosACT(ACT):
    total_vinculos: int
    remuneracao_media_reais: float | None


class MunicipioDestaque(UF):
    municipio_codigo: str
    municipio_nome: str
    total_vinculos: int


class GrupoVinculos(MunicipioDestaque, ACT):
    remuneracao_media_reais: float | None


class Resumo(BaseModel):
    filtros: FiltrosPainel
    total_vinculos: int
    remuneracao_media_reais: float | None
    municipio_destaque: MunicipioDestaque | None
    por_act: list[VinculosACT]


class TabelaVinculos(BaseModel):
    pagina: int
    por_pagina: int
    total_grupos: int
    itens: list[GrupoVinculos]


@contextmanager
def ler_banco(filtros: FiltrosPainel | None = None) -> Iterator[Connection]:
    if filtros is not None and (filtros.mes_inicio or 1) > (filtros.mes_fim or 12):
        raise HTTPException(422, "mes_inicio deve ser menor ou igual a mes_fim.")

    caminho = Path(os.getenv("TURISMO_DB_PATH", str(BANCO_PADRAO)))
    try:
        conexao = conectar(caminho)
        engine = conexao.engine
        try:
            with conexao:
                # Mantém as consultas da requisição no mesmo snapshot do SQLite.
                conexao.exec_driver_sql("BEGIN")
                registros = conexao.exec_driver_sql("SELECT 1 FROM empregos_turismo LIMIT 1")
                if registros.first() is None:
                    raise HTTPException(503, "Base analítica sem vínculos importados.")
                if filtros is not None and filtros.uf_codigo is not None:
                    uf = conexao.exec_driver_sql(
                        "SELECT 1 FROM municipios WHERE uf_codigo = ? LIMIT 1",
                        (filtros.uf_codigo,),
                    )
                    if uf.first() is None:
                        raise HTTPException(422, "UF indisponível nos metadados.")
                yield conexao
        finally:
            engine.dispose()
    except (OSError, DBAPIError) as erro:
        logger.warning("Falha de leitura do banco analítico: %s", erro)
        raise HTTPException(503, "Base analítica indisponível.") from erro


@app.get("/api/metadados", summary="Listar as opções dos filtros")
def obter_metadados() -> Metadados:
    with ler_banco() as conexao:
        anos = conexao.exec_driver_sql(
            "SELECT DISTINCT ano_referencia FROM empregos_turismo ORDER BY ano_referencia"
        ).scalars().all()
        ufs = consultar(
            conexao,
            "SELECT DISTINCT uf_codigo, uf_nome FROM municipios ORDER BY uf_nome, uf_codigo"
        )
        regioes = consultar(conexao, """
            SELECT DISTINCT regiao_codigo, regiao_nome FROM municipios ORDER BY regiao_nome, regiao_codigo
        """)
        atividades = consultar(conexao, """
            SELECT act_codigo, MIN(act_nome) AS act_nome FROM atividades
            GROUP BY act_codigo ORDER BY act_nome, act_codigo
        """)
        perfil = conexao.exec_driver_sql("SELECT DISTINCT sexo, escolaridade FROM empregos_turismo")
        sexos, escolaridades = set(), set()
        for sexo, escolaridade in perfil:
            if sexo is not None:
                sexos.add(sexo)
            if escolaridade is not None:
                escolaridades.add(escolaridade)
        return Metadados(
            anos=list(anos),
            ufs=[UF(**uf) for uf in ufs],
            regioes=[Regiao(**regiao) for regiao in regioes],
            atividades=[ACT(**atividade) for atividade in atividades],
            sexos=sorted(sexos),
            escolaridades=sorted(escolaridades),
        )


@app.get("/api/indicadores", summary="Consultar admissões por mês e UF")
def obter_indicadores(
    filtros: Annotated[FiltrosPainel, Query()],
) -> Indicadores:
    mes_inicio, mes_fim = filtros.mes_inicio or 1, filtros.mes_fim or 12
    with ler_banco(filtros) as conexao:
        linhas = contar_admissoes(
            conexao,
            mes_inicio=mes_inicio,
            mes_fim=mes_fim,
            por_uf=True,
            **filtros.model_dump(exclude={"mes_inicio", "mes_fim"}),
        )

    por_mes: Counter[int] = Counter()
    por_uf: Counter[tuple[str, str]] = Counter()
    for linha in linhas:
        total = linha["total_admissoes"]
        por_mes[linha["mes"]] += total
        por_uf[linha["uf_codigo"], linha["uf_nome"]] += total

    return Indicadores(
        periodo=Periodo(ano=filtros.ano, mes_inicio=mes_inicio, mes_fim=mes_fim),
        uf_codigo=filtros.uf_codigo,
        total_admissoes=sum(por_mes.values()),
        serie_mensal=[
            Mes(mes=mes, total_admissoes=total) for mes, total in sorted(por_mes.items())
        ],
        por_uf=[
            AdmissoesUF(uf_codigo=codigo, uf_nome=nome, total_admissoes=total)
            for (codigo, nome), total in sorted(
                por_uf.items(), key=lambda item: (-item[1], item[0])
            )
        ],
    )


@app.get("/api/resumo", summary="Consultar KPIs de vínculos e distribuição por ACT")
def obter_resumo(filtros: Annotated[FiltrosPainel, Query()]) -> Resumo:
    condicoes, valores = filtros_sql(**filtros.model_dump())
    with ler_banco(filtros) as conexao:
        total = conexao.exec_driver_sql(f"""
            SELECT COUNT(*) AS total_vinculos, {MEDIA_REMUNERACAO} AS remuneracao_media_reais
            FROM {ORIGEM} WHERE {condicoes}
        """, valores).mappings().one()
        destaque = conexao.exec_driver_sql(f"""
            SELECT m.municipio_codigo, m.municipio_nome, m.uf_codigo, m.uf_nome,
                   COUNT(*) AS total_vinculos
            FROM {ORIGEM} WHERE {condicoes}
            GROUP BY m.municipio_codigo
            ORDER BY total_vinculos DESC, m.municipio_codigo LIMIT 1
        """, valores).mappings().first()
        atividades = consultar(conexao, f"""
            SELECT e.act_codigo, MIN(a.act_nome) AS act_nome, COUNT(*) AS total_vinculos,
                   {MEDIA_REMUNERACAO} AS remuneracao_media_reais
            FROM {ORIGEM} WHERE {condicoes}
            GROUP BY e.act_codigo ORDER BY total_vinculos DESC, e.act_codigo
        """, valores)
    return Resumo(
        filtros=filtros,
        municipio_destaque=MunicipioDestaque(**destaque) if destaque is not None else None,
        por_act=[VinculosACT(**atividade) for atividade in atividades],
        **total,
    )


@app.get("/api/vinculos/agrupamentos", summary="Listar vínculos agrupados por município e ACT")
def obter_tabela(filtros: Annotated[Paginacao, Query()]) -> TabelaVinculos:
    condicoes, valores = filtros_sql(**filtros.model_dump(
        exclude={"ordem", "direcao", "pagina", "por_pagina"},
    ))
    with ler_banco(filtros) as conexao:
        total = conexao.exec_driver_sql(f"""
            SELECT COUNT(*) FROM (
                SELECT m.municipio_codigo, e.act_codigo
                FROM {ORIGEM} WHERE {condicoes}
                GROUP BY m.municipio_codigo, e.act_codigo
            )
        """, valores).scalar_one()
        itens = agrupar_vinculos(
            conexao, condicoes, valores, ordem=filtros.ordem, direcao=filtros.direcao,
            limite=filtros.por_pagina, deslocamento=(filtros.pagina - 1) * filtros.por_pagina,
        )
    return TabelaVinculos(
        pagina=filtros.pagina,
        por_pagina=filtros.por_pagina,
        total_grupos=total,
        itens=[GrupoVinculos(**item) for item in itens],
    )


@app.get(
    "/api/vinculos/agrupamentos.csv",
    summary="Exportar o recorte agrupado em CSV",
    response_class=Response,
    responses={200: {"content": {"text/csv": {"schema": {"type": "string"}}}}},
)
def exportar_tabela(filtros: Annotated[FiltrosTabela, Query()]) -> Response:
    condicoes, valores = filtros_sql(**filtros.model_dump(exclude={"ordem", "direcao"}))
    with ler_banco(filtros) as conexao:
        itens = agrupar_vinculos(
            conexao, condicoes, valores, ordem=filtros.ordem, direcao=filtros.direcao,
        )
    saida = io.StringIO()
    exportador = csv.DictWriter(saida, fieldnames=list(GrupoVinculos.model_fields), delimiter=";")
    exportador.writeheader()
    exportador.writerows(itens)
    return Response(
        content=saida.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="vinculos-agrupados.csv"'},
    )


@app.get("/api/perguntas/{pergunta}", summary="Consultar o resultado de uma pergunta de negócio")
def obter_pergunta(
    pergunta: Literal["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8"],
) -> dict[str, Any]:
    with ler_banco() as conexao:
        resultado = CONSULTAS_NEGOCIO[pergunta](conexao)
    return {"pergunta": pergunta, "resultado": resultado}


@app.get("/api/previsao", summary="Consultar a previsão sazonal baseada na série observada")
def obter_previsao(
    horizonte: Annotated[int, Query(ge=1, le=12)] = 3,
) -> dict[str, Any]:
    with ler_banco() as conexao:
        serie = obter_serie_mensal(conexao)
    return montar_resultado_previsao(serie, origem_dados="csv_real", horizonte=horizonte)
