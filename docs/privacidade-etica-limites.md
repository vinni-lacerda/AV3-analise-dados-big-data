# Privacidade, Ética e Limites de Interpretação

**Projeto:** Smart Cities — Análise de Empregos Formais no Turismo (2025)

**Referência:** Issue 10 (`#11` — `[Documentação] Registrar privacidade, ética e limites de interpretação`)

**Fonte oficial:** Microdados da RAIS Turismo 2025 (Coordenação-Geral de Dados e Informações — CGDI / Ministério do Turismo)

---

## 1. Inventário de Campos, Granularidade e Avaliação de Identificabilidade

Embora o schema completo divulgado pelo Ministério do Turismo possua **21 colunas** (documentadas no dicionário de dados do frontend em `SCHEMA_COLUMNS`), o pipeline ETL (`backend/etl.py`) aplica minimização na origem: ingere apenas **17 colunas** (`COLUNAS_ORIGEM`) e persiste **16 atributos** (`COLUNAS_FINAIS`) no banco analítico `dados/turismo.db` (2.390.811 registros válidos).

### 1.1 Inventário dos Campos Utilizados

| Campo na Origem (CSV) | Campo no Banco (`turismo.db`) | Tabela | Tipo / Granularidade | Classificação LGPD |
| :--- | :--- | :--- | :--- | :--- |
| `Id` | *(usado apenas na deduplicação em memória)* | — | Identificador sequencial da linha no CSV | Dado técnico não pessoal (descartado antes da carga) |
| `Ano` | `ano_referencia` | `empregos_turismo` | Temporal (ano inteiro `2000`–`2100`) | Dado estatístico não pessoal |
| `Mes_Admissao` | `mes_admissao` | `empregos_turismo` | Temporal (no CSV bruto: `1` a `12` ou `0` = anterior a 2025; no banco persistido: inteiro `1` a `12` ou `NULL` após normalização no ETL) | Dado estatístico não pessoal |
| `Municipio_Codigo` / `Municipio` | `municipio_codigo` / `municipio_nome` | `municipios` | Territorial (código e nome IBGE) | Dado geográfico não pessoal |
| `UF_Codigo` / `UF` | `uf_codigo` / `uf_nome` | `municipios` | Territorial (unidade federativa) | Dado geográfico não pessoal |
| `Regiao_Codigo` / `Regiao_UF` | `regiao_codigo` / `regiao_nome` | `municipios` | Territorial (macrorregião) | Dado geográfico não pessoal |
| `Regiao_Turistica` | `regiao_turistica` | `empregos_turismo` | Territorial (regionalização turística MTur) | Dado geográfico não pessoal |
| `CNAE_2.0_Classe` / `Subclasse` | `cnae_classe` / `cnae_subclasse` | `atividades` | Setorial (atividade econômica CNAE 2.0) | Dado setorial não pessoal |
| `ACT_Codigo` / `ACT` | `act_codigo` / `act_nome` | `atividades` | Setorial (8 Atividades Características do Turismo) | Dado setorial não pessoal |
| `Remuneracao_Dezembro` | `remuneracao_dezembro_centavos` | `empregos_turismo` | Econômico (inteiro em centavos) | Dado estatístico anonimizado na fonte |
| `Sexo` | `sexo` | `empregos_turismo` | Demográfico (`Masculino` / `Feminino`) | Dado demográfico sem identificação individual |
| `Escolaridade_Rotulo` | `escolaridade` | `empregos_turismo` | Demográfico (faixa de instrução) | Dado demográfico sem identificação individual |

### 1.2 Confirmação de Granularidade e Avaliação de Identificabilidade

- **Granularidade:** Cada registro da tabela `empregos_turismo` representa um **vínculo empregatício formal** (CLT ou estatutário) ativo em 31/12 nas 8 Atividades Características do Turismo (ACTs), associado a um município, código CNAE e atributos demográficos/salariais, além da referência técnica `linha_origem`.
- **Identificação direta vs. indireta:** Os microdados públicos da RAIS Turismo (documentação oficial da CGDI/Ministério do Turismo) **não contêm identificadores diretos observados** (nome, CPF, PIS/PASEP, número de CTPS, data de nascimento, endereço residencial ou CNPJ do empregador). Contudo, como a base mantém registros individuais por vínculo combinando quase-identificadores (`municipio`, `cnae`, `remuneracao`, `sexo` e `escolaridade`), **o risco de identificação indireta (reidentificação por cruzamento de atributos em estratos pequenos) ainda não foi formalmente avaliado** neste MVP.

---

## 2. Minimização, Atribuição da Fonte, Retenção e Publicação

Em conformidade com os princípios da **Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD)** — finalidade, adequação e necessidade (art. 6º, I, II e III) — o sistema adota as seguintes salvaguardas:

1. **Minimização de dados e descarte de atributos sensíveis (`backend/etl.py`):**
   - Alinhado ao recorte do MVP voltado aos **trabalhadores do setor de turismo** (Issue #2), o ETL seleciona apenas 17 colunas (`COLUNAS_ORIGEM`) e exclui deliberadamente atributos demográficos ou potencialmente sensíveis presentes na estrutura bruta da RAIS — como `raca_cor`, `Tipo_deficiencia`, `Indicacao_Deficiencia`, `Faixa_Etaria`, `Idade_Rotulo` e `Qtd_Horas_Contratadas` — reduzindo a exposição de dados nos termos dos arts. 6º (III) e 11 da LGPD.
   - O identificador `Id` é utilizado estritamente em memória para deduplicação (`CHAVE_DEDUP`) e descartado antes da gravação no SQLite (`COLUNAS_FINAIS`).
   - Atributos de localização e atividade são normalizados nas tabelas dimensionais `municipios` e `atividades`.
2. **Atribuição e rastreabilidade da fonte:**
   - A tabela `arquivos_importados` registra `nome_arquivo`, `sha256` e `importado_em`, assegurando rastreabilidade da origem (**Portal de Dados Abertos do Ministério do Turismo — RAIS 2025**) e idempotência na carga.
   - Descrições oficiais de classes e subclasses CNAE são consultadas exclusivamente na API pública do **IBGE** (`servicodados.ibge.gov.br/api/v2/cnae`).
3. **Controle de versionamento e limites de retenção local:**
   - O arquivo bruto (`dados/RAIS_Turismo_2025.csv`) e o banco SQLite (`dados/turismo.db`) são ignorados no controle de versão via `.gitignore`, o que apenas evita que sejam enviados acidentalmente ao repositório remoto.
   - **Limitação atual:** O `.gitignore` não restringe o acesso no sistema de arquivos local nem estabelece prazo ou rotina automatizada de descarte dos arquivos após a carga.
   - Na camada analítica (`backend/analise.py`), a conexão ao SQLite opera em modo somente leitura (`PRAGMA query_only = ON`).
   - No frontend (`ObservatoryDashboard.tsx`), o `localStorage` (`turismo_rais_2025_qa`) armazena apenas notas analíticas e queries editadas localmente pelo usuário, sem envio de dados pessoais a servidores externos.
4. **Publicação apenas das informações necessárias à análise:**
   - Os artefatos publicados (`docs/indicadores_turismo_2025.json` e `frontend/public/previsao_sazonal.json`) e os endpoints da API expõem exclusivamente **agregações estatísticas** por município, mês, CNAE/ACT, sexo e escolaridade.
   - **Filtros de amostra mínima (escopo restrito):** No backend, apenas as análises **Q3, Q4, Q5 e Q7** aplicam limiares mínimos (`minimo_vinculos = 500` para ranking salarial por cidade, `minimo_vinculos = 100` por CNAE, `minimo_vinculos = 200` para participação feminina e `minimo_admissoes_mes = 100` para priorização de busca de trabalho) para reduzir distorções estatísticas. As demais perguntas e os agrupamentos gerais da API não aplicam supressão automática de grupos pequenos.

---

## 3. Riscos Metodológicos e Limites de Interpretação

1. **Cobertura restrita ao emprego formal (RAIS):**
   - A base contempla exclusivamente vínculos formais declarados na RAIS. Trabalhadores informais, autônomos, MEIs sem empregados e trabalhadores temporários sem registro formal — parcelas relevantes da força de trabalho turística no Brasil — não estão incluídos nos totais.
2. **Dupla contagem de pessoas físicas (vínculos vs. trabalhadores únicos):**
   - A unidade de contagem da base é o **vínculo empregatício**, não o indivíduo. Um mesmo trabalhador contratado mais de uma vez ao longo de 2025 ou com dois vínculos simultâneos é contabilizado em cada contrato. Os indicadores medem **postos de trabalho formais**, não pessoas únicas empregadas.
   - *Nota:* Linhas duplicadas idênticas no CSV são eliminadas no ETL por `CHAVE_DEDUP`.
3. **Interpretação do local do estabelecimento vs. local de prestação do serviço:**
   - Alinhado aos metadados oficiais da RAIS e ao dicionário de campos do frontend (`SCHEMA_COLUMNS`), o campo `Municipio` reflete o **município do estabelecimento declarante** do vínculo. Em empresas multiestabelecimento ou operações centralizadas (como transporte aéreo, locação de veículos e operadoras de turismo), os registros podem concentrar-se nas capitais e hubs administrativos onde o estabelecimento está cadastrado (ex.: São Paulo, Rio de Janeiro, Guarulhos), diferindo do destino turístico onde o trabalhador atua efetivamente.
4. **Limites do modelo preditivo sazonal (`backend/previsao.py` e `ForecastSection.tsx`):**
   - A projeção de admissões utiliza o método **Naive Sazonal** (repetição do valor observado no mesmo mês do ano anterior, em horizonte de 1 a 12 meses), avaliado por **backtesting temporal** via **Erro Absoluto Médio (MAE)**.
   - **Restrições técnicas explícitas:** na versão atual de `backend/previsao.py`, a geração de projeções exige **pelo menos 12 observações históricas** e **continuidade entre o último ano observado e o ano seguinte** (sem validar continuidade entre todos os meses intermediários); caso contrário, a previsão é bloqueada (`disponivel: false`). O backtesting calcula o MAE sobre os pares anuais disponíveis na série, sem exigir 24 meses comparáveis.
   - **Uso fora de contexto:** por assumir estabilidade interanual, o modelo não captura choques exógenos (crises econômicas, eventos climáticos extremos, grandes eventos internacionais ou mudanças regulatórias) e, quando o banco real não está carregado, opera em modo `mock_fallback` (sinalizado visualmente no painel como *Valores simulados*). Deve ser usado apenas como referência exploratória de sazonalidade, nunca como meta determinística.
5. **Viés da remuneração de dezembro e estoque anterior a 2025:**
   - `Remuneracao_Dezembro` considera apenas vínculos ativos e remunerados em dezembro (excluindo desligados durante o ano) e incorpora parcelas sazonais de fim de ano. Por isso, o sistema apresenta a **mediana** ao lado da **média** para mitigar distorções causadas por salários extremos (como aviação comercial).
   - Registros que na origem possuem `Mes_Admissao = 0` (ou valores fora de `1`–`12`, representando vínculos admitidos em anos anteriores a 2025) são convertidos para `NULL` em `mes_admissao` durante o ETL e desconsiderados nas análises de sazonalidade mensal de contratações.

---

## 4. Cuidados LGPD para Eventuais Fontes Futuras com Dados Pessoais

Caso expansões futuras do **Smart Cities** incorporem bases com dados pessoais ou sensíveis (ex.: pesquisas de perfil de turistas, bilhetagem nominativa, check-ins hoteleiros ou geolocalização de dispositivos), deverão ser aplicadas as seguintes diretrizes:

1. **Definição de base legal e transparência (arts. 7º e 9º da LGPD):** enquadrar o tratamento em hipótese legal adequada (execução de políticas públicas, estudos por órgão de pesquisa com anonimização ou consentimento expresso) e disponibilizar aviso de privacidade claro aos titulares.
2. **Anonimização e pseudonimização na ingestão (art. 12):** eliminar identificadores diretos (nome, CPF, e-mail, telefone, placa de veículo) antes do armazenamento no Data Lake, utilizando hashes criptográficos com *salt* rotativo caso seja necessário acompanhar jornadas longitudinais sem identificar o indivíduo.
3. **K-anonimato e supressão de células pequenas:** suprimir ou agrupar cruzamentos multidimensionais (ex.: município + CNAE + sexo + escolaridade) com menos de `k = 10` registros para impedir a reidentificação indireta de trabalhadores ou turistas em localidades pequenas.
4. **Segregação de ambientes e controle de acesso:** manter os dados brutos em repositório restrito (controle de acesso baseado em papéis — RBAC, logs de auditoria e criptografia em repouso e em trânsito via TLS), expondo à API e ao frontend apenas visões agregadas.
5. **Temporalidade e descarte seguro (arts. 15 e 16):** definir política explícita de retenção para os microdados brutos e rotina automatizada de eliminação após a consolidação das tabelas analíticas.

---

## 5. Checklist de Verificação Cruzada (Critério de Aceite)

- [x] **CSV tratado e ETL (`backend/etl.py`):** verificado que `COLUNAS_ORIGEM` (17 colunas) e `COLUNAS_FINAIS` (16 colunas) descartam `Id` e não contêm nenhum identificador pessoal direto.
- [x] **Saídas analíticas e preditivas (`docs/indicadores_turismo_2025.json` e `backend/previsao.py`):** verificado que os arquivos exportados e endpoints retornam apenas métricas agregadas com limiares mínimos de amostra e travas explícitas para séries incompletas ou simuladas (`mock_fallback`).
- [x] **Gráficos e interface (`ObservatoryDashboard.tsx` e `ForecastSection.tsx`):** verificado que os KPIs, barras por ACT, histograma mensal de 2025, tabela de vínculos e tabela de backtesting refletem exatamente os campos e limites documentados neste documento.
