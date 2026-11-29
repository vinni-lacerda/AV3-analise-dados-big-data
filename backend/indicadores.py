from sqlalchemy.engine import Connection

from explorador import ORIGEM, filtros_sql


def contar_admissoes(
    conexao: Connection,
    *,
    ano: int | None = None,
    mes_inicio: int = 1,
    mes_fim: int = 12,
    por_uf: bool = False,
    uf_codigo: str | None = None,
    regiao_codigo: str | None = None,
    act_codigo: str | None = None,
    sexo: str | None = None,
    escolaridade: str | None = None,
    busca: str | None = None,
) -> list[dict]:
    """Conta os vínculos com mês de admissão válido na granularidade solicitada."""
    colunas = "e.ano_referencia AS ano, e.mes_admissao AS mes"
    grupos = "e.ano_referencia, e.mes_admissao"
    origem = "empregos_turismo e"
    filtros = ["e.ano_referencia IS NOT NULL", "e.mes_admissao BETWEEN ? AND ?"]
    parametros: tuple = (mes_inicio, mes_fim)

    if por_uf or any((uf_codigo, regiao_codigo, act_codigo, sexo, escolaridade, busca)):
        origem = ORIGEM
    if por_uf:
        colunas += ", m.uf_codigo, m.uf_nome"
        grupos += ", m.uf_codigo, m.uf_nome"
    recorte, valores = filtros_sql(
        ano=ano, uf_codigo=uf_codigo, regiao_codigo=regiao_codigo, act_codigo=act_codigo,
        sexo=sexo, escolaridade=escolaridade, busca=busca,
    )
    if recorte:
        filtros.append(recorte)
        parametros += valores

    consulta = f"""
        SELECT {colunas}, COUNT(*) AS total_admissoes
        FROM {origem}
        WHERE {" AND ".join(filtros)}
        GROUP BY {grupos}
        ORDER BY {grupos}
    """
    return [
        dict(linha)
        for linha in conexao.exec_driver_sql(consulta, parametros).mappings()
    ]
