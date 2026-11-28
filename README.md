<div align="center">

# 🏙️ Smart Cities

### Transformando dados urbanos em decisões mais inteligentes

**Arquitetura de dados · ETL · Big Data · Analytics · Visualização · Privacidade**

![Status](https://img.shields.io/badge/status-em%20planejamento-blue)
![Tema](https://img.shields.io/badge/foco-cidades%20inteligentes-0f766e)
![Projeto](https://img.shields.io/badge/projeto-an%C3%A1lise%20de%20dados-334155)

</div>

---

## 🌐 Visão geral

Como transformar grandes volumes de informações sobre uma cidade em decisões que realmente melhorem a vida das pessoas?

O **Smart Cities** é uma proposta de solução orientada a dados para apoiar a gestão urbana. O projeto explora como integrar diferentes fontes de informação, organizar dados históricos e produzir análises capazes de revelar padrões, antecipar cenários e apoiar decisões mais fundamentadas.

A solução será desenvolvida em torno de um **desafio realista de cidade inteligente**, a ser definido pelo grupo. O objetivo não é apenas apresentar gráficos, mas construir uma proposta coerente desde a origem dos dados até a comunicação dos insights, considerando qualidade, rastreabilidade e privacidade.

> **Nossa proposta:** transformar dados dispersos em informações úteis, acessíveis e orientadas à melhoria da qualidade de vida da população.

### 🎯 Desafio e recorte do projeto

| Definição | Descrição |
|---|---|
| **Eixo temático** | **Turismo** |
| **Problema central** | `[Descrever o problema urbano que será investigado]` |
| **Público beneficiado** | `[Ex.: gestores públicos, moradores, equipes de planejamento]` |
| **Dados utilizados** | `[Informar bases, fontes e períodos analisados]` |
| **Resultado esperado** | `[Descrever as decisões ou melhorias que as análises poderão apoiar]` |

## 💡 O que a solução propõe

O projeto será estruturado em quatro frentes complementares:

1. **Integração de dados:** reunir fontes estruturadas e não estruturadas relevantes para o problema escolhido.
2. **Preparação e confiabilidade:** definir um processo ETL para extrair, limpar, padronizar e organizar os dados antes da análise.
3. **Inteligência analítica:** propor análises descritivas e preditivas que ajudem a compreender tendências e apoiar decisões.
4. **Comunicação dos resultados:** desenhar um dashboard e construir uma narrativa de *data storytelling* compreensível para públicos não técnicos.

A proposta também deverá considerar riscos éticos e boas práticas de proteção de dados desde a concepção.

## 🏗️ Arquitetura conceitual

O desenho abaixo representa o **fluxo proposto**, sujeito a ajustes conforme o eixo temático e as fontes selecionadas.

```mermaid
flowchart TD
    A[Fontes de dados urbanos] --> B[Extração e ingestão]
    B --> C[(Data Lake)]
    C --> D[Transformação, limpeza e validação]
    D --> E[(Data Warehouse)]
    E --> F[Análises descritivas]
    E --> G[Análises preditivas]
    F --> H[Dashboard e indicadores]
    G --> H
    H --> I[Insights para tomada de decisão]
```

### Data Lake e Data Warehouse

- **Data Lake:** camada proposta para armazenar dados de diferentes origens e formatos, preservando informações que poderão ser preparadas e exploradas posteriormente.
- **Data Warehouse:** camada proposta para disponibilizar dados organizados, integrados e adequados a consultas, indicadores e análises.

### Processo ETL

O processo de **Extração, Transformação e Carga** deverá documentar a origem dos dados, os tratamentos necessários (como remoção de duplicidades, padronização e validação) e sua disponibilização na camada analítica. O fluxograma detalhado será incluído na documentação técnica.

## 📊 Análises e experiência de visualização

O painel será pensado para responder perguntas concretas sobre o cenário selecionado, combinando:

| Componente | Finalidade |
|---|---|
| **Indicadores principais (KPIs)** | Resumir o desempenho ou a situação do problema estudado |
| **Evolução histórica** | Identificar mudanças e tendências ao longo do tempo |
| **Comparações e recortes** | Explorar diferenças entre regiões, períodos ou categorias, conforme os dados disponíveis |
| **Análises preditivas** | Propor estimativas de cenários futuros, com limitações explicitadas |
| **Data storytelling** | Explicar o significado dos resultados e suas possíveis implicações para a gestão |

**Pergunta norteadora:** `[Qual decisão prática o dashboard deve ajudar a tomar?]`

> Os indicadores, modelos e visualizações finais serão definidos após a escolha do problema e a avaliação das fontes de dados. Este README descreve a proposta, não funcionalidades já implementadas.

## 🔐 Ética, privacidade e LGPD

A solução deverá identificar os riscos associados ao uso dos dados e documentar medidas adequadas ao contexto, incluindo minimização da coleta, definição de finalidade, controle de acesso, proteção de informações pessoais e uso responsável dos resultados. O tratamento de dados será avaliado à luz dos princípios da **Lei Geral de Proteção de Dados (LGPD)**.

## 🗺️ Etapas do projeto

- [ ] Definir o eixo temático e o problema urbano com validação do professor.
- [ ] Identificar fontes e necessidades de dados.
- [ ] Elaborar o modelo conceitual de Data Lake e Data Warehouse.
- [ ] Desenhar o fluxograma de ETL e as regras de preparação dos dados.
- [ ] Propor indicadores e análises descritivas e preditivas.
- [ ] Criar o protótipo do dashboard.
- [ ] Preparar o roteiro de *data storytelling*.
- [ ] Documentar riscos éticos e diretrizes de adequação à LGPD.
- [ ] Consolidar o documento técnico e a apresentação.

## 📁 Organização do repositório

O projeto React está em `frontend/` e utiliza Next.js:

```text
.
├── README.md
├── backend/              # Pipeline ETL (Polars/SQLAlchemy) e scripts de análise
│   ├── etl.py
│   ├── analise.py
│   ├── pyproject.toml
│   └── uv.lock
├── dados/                # Schema SQLite (CSV bruto e turismo.db ficam ignorados no Git)
│   └── schema.sql
├── frontend/             # Aplicação React / Next.js
│   ├── app/              # Rotas e layout da aplicação Next.js
│   ├── src/              # Componentes, dados e estilos
│   ├── package.json
│   └── package-lock.json
├── docs/                 # Relatório de indicadores JSON, arquitetura e LGPD
├── diagrams/             # Fluxogramas e diagramas conceituais
└── presentation/         # Material da apresentação
```
### ⚙️ Como executar o ETL e a análise de dados (Backend)

1. **Baixar a base oficial:** acesse o [Portal de Dados Abertos do Ministério do Turismo](https://dados.turismo.gov.br/dataset/empregos-formais-no-turismo/resource/5bf8cead-e5e6-4391-8d37-c16f61a4ca90) e baixe o arquivo CSV da RAIS Turismo 2025 (`RAIS_Turismo_2025.csv`).

2. **Posicionar o arquivo:** salve o arquivo baixado dentro da pasta `dados/` na raiz do projeto com o nome `dados/RAIS_Turismo_2025.csv` (ou informe o caminho completo como argumento ao rodar o script).

3. **Instalar as dependências com `uv`:**

   ```bash
   cd backend
   uv sync
   ```

4. **Executar o pipeline ETL (gera o banco `dados/turismo.db`):**

   ```bash
   uv run python etl.py
   # Ou passando um caminho customizado para o CSV:
   # uv run python etl.py "C:/caminho/para/RAIS_Turismo_2025.csv"
   ```

5. **Executar a análise exploratória (gera o relatório `docs/indicadores_turismo_2025.json`):**

   ```bash
   uv run python analise.py
   ```

- **Banco SQLite gerado:** `dados/turismo.db` (ignorado no versionamento via `.gitignore`).
- **Relatório JSON gerado:** `docs/indicadores_turismo_2025.json` (contém a validação de integridade e os resultados das 8 perguntas do MVP).

### Projeção sazonal de chegadas internacionais

A análise usa os 48 meses completos de janeiro de 2022 a dezembro de 2025. O indicador soma o campo `Chegadas` dos registros oficiais de entrada no Brasil, abrangendo todos os países de residência e vias de acesso. O recorte termina em dezembro de 2025 para comparar anos completos. [Base do Ministério do Turismo, sob licença ODbL](https://dados.turismo.gov.br/pt_BR/dataset/chegada-de-turistas-internacionais)

Baixe os CSVs de 2022 a 2025 na fonte, salve-os como `2022.csv`, `2023.csv`, `2024.csv` e `2025.csv` na pasta `dados/` e execute na raiz do repositório. O comando usa apenas a biblioteca padrão do Python.

```bash
python backend/previsao_chegadas.py dados/2022.csv dados/2023.csv dados/2024.csv dados/2025.csv --saida docs/previsao_chegadas_2022_2025.json
```

O script lê um arquivo por ano e respeita a agregação publicada pelo MTur. Algumas linhas têm dimensões visíveis idênticas. A soma das linhas publicadas reproduziu os totais nacionais de 3.630.031 em 2022, 5.908.341 em 2023, 6.773.619 em 2024 e 9.287.196 em 2025. [Anuário Estatístico do Turismo, tabela 1.1](https://www.gov.br/turismo/pt-br/anuario-estatistico-2025.pdf/) · [Atlas Socioeconômico do Rio Grande do Sul](https://atlassocioeconomico.rs.gov.br/estrutura-turistica)

O teste reserva outubro a dezembro de 2025 e usa apenas o histórico disponível até setembro de 2025 para gerar as três estimativas. A referência é o mesmo mês do ano anterior.

| Mês avaliado | Referência | Estimado | Realizado | Erro absoluto |
|---|---|---:|---:|---:|
| Out/2025 | Out/2024 | 508.738 | 587.312 | 78.574 |
| Nov/2025 | Nov/2024 | 560.732 | 704.159 | 143.427 |
| Dez/2025 | Dez/2024 | 806.478 | 896.488 | 90.010 |

O erro absoluto médio (MAE) foi de **104.003,67 chegadas por mês**, calculado por `(78.574 + 143.427 + 90.010) / 3`. O teste subestimou os três meses. Em 2025, o volume anual cresceu 37,1% sobre 2024, e o método repete o patamar do ano anterior. [Balanço da Secretaria de Comunicação Social](https://www.gov.br/secom/pt-br/acompanhe-a-secom/noticias/2026/11/brasil-amplia-presenca-no-mercado-internacional-e-registra-recordes-no-turismo)

O JSON inclui o histórico observado, a tabela de avaliação e a projeção de janeiro a março de 2026 a partir do corte em dezembro de 2025. O recorte observado tem todos os meses. Se um novo recorte tiver lacunas, o script registra esses meses com `null` e calcula o MAE apenas quando há valores observado e estimado para comparar. [Série e avaliação em JSON](docs/previsao_chegadas_2022_2025.json)

Use a projeção para antecipar períodos em que pode ser necessário reforçar o atendimento nos pontos de entrada. Revise o volume previsto com dados recentes do ponto de entrada antes de dimensionar equipes. O MAE descreve apenas o trimestre testado, e a série nacional mede entradas no país.

### ▶️ Como executar o frontend

É necessário ter o **Node.js 20.9 ou superior** instalado. No terminal, acesse a pasta do frontend, instale as dependências e inicie o servidor de desenvolvimento:

```bash
cd frontend
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) no navegador. Para encerrar o servidor, pressione `Ctrl+C` no terminal.

Para gerar e executar a versão de produção:

```bash
npm run build
npm start
```

## 👥 Equipe

| Integrante | Nome completo | RA |
|:--:|---|---|
| 1 | `Vinicius Lacerda Santos` | `12725210686` |
| 2 | `Rafael Pereira Grigorio de Lacerda` | `1272526033` |
| 3 | `Fausto Bento Torres` | `1272521583 ` |
| 4 | `José Felipe Amorim Gerez` | `12725158186` |
| 5 | `Yuri Cruz Torquato` | `12724219602` |

## 🎓 Contexto acadêmico e entregas

O projeto é desenvolvido para a avaliação **A3 da Unidade Curricular Análise de Dados e Big Data**. A atividade propõe uma solução de análise de dados voltada a cidades inteligentes, com apresentação em sala e entrega da documentação conforme os modelos disponibilizados pelo professor.

| Marco | Data |
|---|---|
| Formação das equipes e discussão dos eixos temáticos | **26/10/2026** |
| Apresentação do trabalho | **30/11/2026** |

**Entregáveis previstos:** documento técnico, arquitetura conceitual Lake/Warehouse, fluxograma ETL, protótipo do dashboard, roteiro de storytelling e diretrizes de LGPD.

A avaliação totaliza **40 pontos**: documento (20), apresentação (10) e avaliação individual da apresentação (10). A postagem no **Ulife** poderá ser realizada por um integrante da equipe.

---

<div align="center">

**Dados mais bem compreendidos. Decisões mais bem fundamentadas. Cidades melhores.**

*Projeto em planejamento — conteúdo sujeito à definição do eixo temático e à evolução da proposta.*

</div>
