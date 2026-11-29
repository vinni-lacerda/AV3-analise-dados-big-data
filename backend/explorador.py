from sqlalchemy.engine import Connection

ORIGEM = """
    empregos_turismo e
    JOIN municipios m ON m.municipio_codigo = e.municipio_codigo
    JOIN atividades a ON a.cnae_subclasse = e.cnae_subclasse AND a.act_codigo = e.act_codigo
"""
MEDIA_REMUNERACAO = """
    ROUND(AVG(CASE WHEN e.remuneracao_dezembro_centavos > 0
                   THEN e.remuneracao_dezembro_centavos / 100.0 END), 2)
"""


def consultar(conexao: Connection, sql: str, parametros: tuple = ()) -> list[dict]:
    return [dict(linha) for linha in conexao.exec_driver_sql(sql, parametros).mappings()]


def filtros_sql(
    *,
    ano: int | None = None,
    mes_inicio: int | None = None,
    mes_fim: int | None = None,
    uf_codigo: str | None = None,
    regiao_codigo: str | None = None,
    act_codigo: str | None = None,
    sexo: str | None = None,
    escolaridade: str | None = None,
    busca: str | None = None,
) -> tuple[str, tuple]:
    condicoes = []
    parametros = []
    for expressao, valor in (
        ("e.ano_referencia = ?", ano),
        ("e.mes_admissao >= ?", mes_inicio),
        ("e.mes_admissao <= ?", mes_fim),
        ("m.uf_codigo = ?", uf_codigo),
        ("m.regiao_codigo = ?", regiao_codigo),
        ("e.act_codigo = ?", act_codigo),
        ("e.sexo = ?", sexo),
        ("e.escolaridade = ?", escolaridade),
    ):
        if valor is not None:
            condicoes.append(expressao)
            parametros.append(valor)
    termo = busca.strip().casefold() if busca else ""
    if termo:
        condicoes.append("""
            (instr(dobrar_caixa(m.municipio_nome), ?) > 0
             OR instr(dobrar_caixa(e.regiao_turistica), ?) > 0
             OR instr(a.cnae_classe, ?) > 0
             OR instr(e.cnae_subclasse, ?) > 0
             OR instr(dobrar_caixa(a.act_nome), ?) > 0)
        """)
        parametros.extend([termo] * 5)
    return " AND ".join(condicoes), tuple(parametros)


def agrupar_vinculos(
    conexao: Connection,
    condicoes: str,
    parametros: tuple,
    *,
    ordem: str,
    direcao: str,
    limite: int | None = None,
    deslocamento: int = 0,
) -> list[dict]:
    ordem_sql = {
        "municipio": "municipio_nome",
        "uf": "uf_nome",
        "act": "act_nome",
        "vinculos": "total_vinculos",
        "remuneracao": "remuneracao_media_reais",
    }[ordem]
    direcao_sql = {"asc": "ASC", "desc": "DESC"}[direcao]
    paginacao = ""
    if limite is not None:
        paginacao = "LIMIT ? OFFSET ?"
        parametros += (limite, deslocamento)
    return consultar(conexao, f"""
        SELECT m.municipio_codigo, m.municipio_nome, m.uf_codigo, m.uf_nome,
               e.act_codigo, MIN(a.act_nome) AS act_nome, COUNT(*) AS total_vinculos,
               {MEDIA_REMUNERACAO} AS remuneracao_media_reais
        FROM {ORIGEM}
        WHERE {condicoes}
        GROUP BY m.municipio_codigo, e.act_codigo
        ORDER BY {ordem_sql} {direcao_sql}, m.municipio_codigo, e.act_codigo
        {paginacao}
    """, parametros)
