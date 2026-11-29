# API de indicadores da RAIS Turismo

A API FastAPI consulta o SQLite gerado pelo ETL e fornece os dados do Explorador, das perguntas de negócio e da previsão sazonal. O ano do filtro é o ano de referência da RAIS. A unidade de cada métrica é especificada no contrato abaixo.

## Instalação e execução

Na raiz do repositório, com o [uv](https://docs.astral.sh/uv/) instalado e o CSV da RAIS em `dados/RAIS_Turismo_2025.csv`, execute:

```bash
cd backend
uv sync --locked
uv run --locked python etl.py
uv run --locked uvicorn api:app --host 127.0.0.1 --port 8000
```

Se o SQLite já tiver sido gerado pelo ETL, siga direto para o comando do Uvicorn após instalar as dependências. A API usa `dados/turismo.db` por padrão. Defina `TURISMO_DB_PATH` para usar outro banco. Caminhos relativos são interpretados a partir do diretório de execução do servidor.

Abra a [documentação interativa](http://127.0.0.1:8000/docs) ou consulte o [contrato OpenAPI](http://127.0.0.1:8000/openapi.json).

## Rotas do painel

| Área | Rota GET | Conteúdo |
| --- | --- | --- |
| Filtros | `/api/metadados` | Anos, UFs, regiões, ACTs, sexos e escolaridades carregados. |
| Explorador | `/api/resumo` | Total de vínculos, remuneração média, município com mais vínculos e distribuição por ACT. |
| Explorador | `/api/indicadores` | Admissões no período, série mensal e distribuição por UF. |
| Explorador | `/api/vinculos/agrupamentos` | Tabela paginada por município e ACT. |
| Explorador | `/api/vinculos/agrupamentos.csv` | Exportação de todos os grupos do recorte selecionado. |
| Perguntas de negócio | `/api/perguntas/{pergunta}` | Resultado da análise descritiva para uma pergunta entre `q1` e `q8`. |
| Projeção | `/api/previsao` | Série observada, projeção e avaliação quando o histórico permite. |

## `GET /api/metadados`

Sem parâmetros. Retorna os valores encontrados na base tratada para preencher os filtros do painel. Os códigos são strings. Este trecho da resposta usa uma amostra de 10 mil registros da RAIS Turismo 2025. A resposta também inclui `regioes` (objetos com `regiao_codigo` e `regiao_nome`), `atividades` (objetos com `act_codigo` e `act_nome`), `sexos` e `escolaridades` (listas de strings).

```json
{
  "fonte": "RAIS Turismo",
  "unidade": "admissoes",
  "anos": [2025],
  "ufs": [
    {"uf_codigo": "53", "uf_nome": "Distrito Federal"},
    {"uf_codigo": "52", "uf_nome": "Goiás"},
    {"uf_codigo": "51", "uf_nome": "Mato Grosso"},
    {"uf_codigo": "50", "uf_nome": "Mato Grosso do Sul"}
  ]
}
```

## Filtros do Explorador

| Parâmetro | Tipo | Valor padrão e regra |
| --- | --- | --- |
| `ano` | Inteiro | Obrigatório, de 2000 a 2100. |
| `mes_inicio` | Inteiro | Opcional. Primeiro mês de admissão no intervalo, inclusive. |
| `mes_fim` | Inteiro | Opcional. Último mês de admissão no intervalo, inclusive. |
| `uf_codigo` | String | Opcional. Código de dois dígitos listado nos metadados. Sem o parâmetro, a consulta inclui todas as UFs da base. |
| `regiao_codigo`, `act_codigo` | String | Opcionais. Códigos de região e atividade dos metadados. |
| `sexo`, `escolaridade` | String | Opcionais. Valores exatos dos metadados. |
| `busca` | String | Opcional. Busca parcial por município, região turística, código de classe ou subclasse CNAE, ou nome da ACT, sem distinção entre maiúsculas e minúsculas. |

Combine os mesmos parâmetros nas consultas do Explorador. Para um mês específico, envie o mesmo valor em `mes_inicio` e `mes_fim`. Os meses vão de 1 a 12 e o início deve ser menor ou igual ao fim. Em `/api/resumo` e nas rotas de agrupamentos, omitir ambos os meses inclui os vínculos cujo mês está ausente no SQLite. Enviar qualquer limite restringe a consulta aos vínculos com mês no intervalo, completando os limites omitidos com janeiro ou dezembro.

## `GET /api/indicadores`

Cada vínculo com mês de admissão de 1 a 12 conta uma vez, seguindo a regra da série mensal da análise. Sem limites explícitos, o intervalo vai de janeiro a dezembro. `serie_mensal` traz, em ordem cronológica, os meses com registros no recorte. Meses ausentes na série devem ser exibidos como lacunas. `por_uf` ordena as categorias do maior para o menor total e desempata pelo código. Com `uf_codigo`, a lista inclui somente a UF selecionada, quando houver admissões. As duas listas somam o mesmo `total_admissoes`.

Exemplo da mesma amostra para `GET /api/indicadores?ano=2025&mes_inicio=1&mes_fim=2`:

```json
{
  "periodo": {"ano": 2025, "mes_inicio": 1, "mes_fim": 2},
  "uf_codigo": null,
  "unidade": "admissoes",
  "total_admissoes": 381,
  "serie_mensal": [
    {"mes": 1, "total_admissoes": 188},
    {"mes": 2, "total_admissoes": 193}
  ],
  "por_uf": [
    {"uf_codigo": "52", "uf_nome": "Goiás", "total_admissoes": 127},
    {"uf_codigo": "53", "uf_nome": "Distrito Federal", "total_admissoes": 121},
    {"uf_codigo": "51", "uf_nome": "Mato Grosso", "total_admissoes": 68},
    {"uf_codigo": "50", "uf_nome": "Mato Grosso do Sul", "total_admissoes": 65}
  ]
}
```

## Resumo, tabela e CSV

`/api/resumo` retorna `filtros`, `total_vinculos`, `remuneracao_media_reais`, `municipio_destaque` e `por_act`. O destaque inclui município, UF e quantidade de vínculos. Cada ACT inclui código, nome, quantidade de vínculos e remuneração média. A média considera remunerações de dezembro positivas, seguindo a análise descritiva, e retorna `null` quando não há valores positivos. Um recorte vazio retorna total zero, destaque `null` e distribuição vazia.

`/api/vinculos/agrupamentos` retorna `pagina`, `por_pagina`, `total_grupos` e `itens`. Cada item reúne código e nome de município, UF e ACT, além de `total_vinculos` e `remuneracao_media_reais`. Use `pagina` a partir de 1 e `por_pagina` de 1 a 100 (padrão 25). A tabela e o CSV aceitam `ordem` (`municipio`, `uf`, `act`, `vinculos` ou `remuneracao`) e `direcao` (`asc` ou `desc`). O padrão é total de vínculos decrescente. O CSV usa UTF-8 e ponto e vírgula.

```text
GET /api/resumo?ano=2025&uf_codigo=53
GET /api/vinculos/agrupamentos?ano=2025&uf_codigo=53&pagina=1&por_pagina=10
GET /api/vinculos/agrupamentos.csv?ano=2025&uf_codigo=53
```

A tabela e o CSV usam agregações por município e ACT. O contrato acompanha os campos persistidos pelo ETL. A carga horária, a idade, a raça ou cor e o tempo de emprego dos exemplos do protótipo não estão disponíveis no banco tratado. O mês ausente agrega casos que o ETL não converteu para 1 a 12. A API não o interpreta como uma data de admissão em anos anteriores.

## Perguntas de negócio e projeção

`GET /api/perguntas/q1` a `GET /api/perguntas/q8` retornam `{"pergunta":"q1","resultado":[...]}` ou um objeto `resultado` com as listas `por_cidade` e `por_atividade`, conforme a pergunta. A ordem e o formato de cada resultado seguem as funções `p1` a `p8` do relatório descritivo. As consultas usam a base carregada inteira e preservam os limites mínimos de vínculos da análise.

`GET /api/previsao?horizonte=3` aceita projeções de 1 a 12 meses. Usa o histórico de admissões da base inteira e retorna `disponivel`, `origem_dados` e `anos_disponiveis`. Quando há histórico suficiente, também inclui `serie_observada`, `previsoes` e `backtesting`. Quando a análise sinaliza histórico insuficiente, retorna `disponivel: false` e `mensagem`, sem valores simulados.

## Estados da resposta

| Estado | Resposta |
| --- | --- |
| Filtro inválido | `422` com `detail`. Por exemplo, `{"detail":"mes_inicio deve ser menor ou igual a mes_fim."}`. Para parâmetros ausentes ou fora do formato, `detail` é a lista de erros de validação do FastAPI. |
| Recorte válido sem admissões | `200` com o período solicitado, `total_admissoes: 0`, `serie_mensal: []` e `por_uf: []`. Inclui anos válidos que ainda não constam no banco. |
| Base indisponível | `503` nas rotas de dados quando o banco estiver ausente, ilegível, com esquema incompatível com a consulta ou sem vínculos importados. O campo `detail` descreve a indisponibilidade. |

## Acesso pelo frontend

O painel consulta `/api/metadados`, `/api/indicadores` e `/api/resumo`; a aba de projeção consulta `/api/previsao`. Configure a URL base da API no arquivo `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Inicie o backend na pasta `backend/` e, em outro terminal, execute `npm run dev` na pasta `frontend/`. Se a URL da API mudar, reinicie o Next.js para carregar a nova variável. O backend já permite requisições de `http://localhost:3000` e `http://127.0.0.1:3000`. Para outra origem do frontend, defina `TURISMO_ORIGENS_FRONTEND` antes de iniciar a API, com a lista de origens completas (protocolo, host e porta) separadas por vírgula. O painel não usa dados de exemplo como fallback: se a API estiver indisponível, apresenta o erro e permite tentar novamente.

## Como conferir os resultados

Com o servidor em execução, consulte `/api/metadados` e selecione um ano carregado. Por exemplo, execute os comandos abaixo para 2025:

```bash
curl "http://127.0.0.1:8000/api/indicadores?ano=2025"
curl -i "http://127.0.0.1:8000/api/indicadores?ano=2025&mes_inicio=13"
curl -i "http://127.0.0.1:8000/api/indicadores?ano=2099"
```

Para conferir a série mensal com a análise aplicada ao mesmo banco, execute no diretório `backend/`:

```bash
uv run --locked python -c "from pathlib import Path; from analise import conectar; from previsao import obter_serie_mensal; c = conectar(Path('../dados/turismo.db')); print([m for m in obter_serie_mensal(c) if m['ano'] == 2025]); c.close()"
```

Os totais de cada mês devem coincidir e somar o total do JSON. O segundo comando HTTP deve retornar `422`. Para um ano ausente na base, como 2099 se a carga contiver somente 2025, o terceiro deve retornar `200` com o recorte vazio.
