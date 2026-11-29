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

1. **Baixar a base oficial:** extraia o arquivo `RAIS_Turismo_2025.csv` do ZIP publicado no Portal de Dados Abertos do Ministério do Turismo. [RAIS Turismo 2025](https://dados.turismo.gov.br/pt_PT/dataset/empregos-formais-no-turismo/resource/8aeb5b44-91e4-4762-8f1b-4285e6f44182)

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

### Projeção sazonal de admissões no turismo

A previsão usa a mesma base SQLite dos indicadores de emprego formal. A série mensal conta admissões nos vínculos da RAIS Turismo que estavam ativos em 31 de dezembro do respectivo ano. Registros sem mês de admissão válido ficam fora da série. O MTur classifica a publicação de 2024 como consolidada e a de 2025 como parcial, o que pode afetar a comparação entre os anos. [Metadados da RAIS Turismo](https://dados.turismo.gov.br/pt_PT/dataset/empregos-formais-no-turismo)

O método projeta, por padrão, os próximos três meses repetindo o valor observado no mesmo mês do ano anterior. Na avaliação temporal, cada mês realizado é comparado com o valor de 12 meses antes. O erro absoluto médio (MAE) é a média dos erros absolutos dos pares disponíveis, em admissões por mês. Meses sem referência ficam sem estimativa e sem comparação. Com dados de um único ano, é possível projetar os meses com referência sazonal e o MAE fica indisponível.

Para reproduzir a avaliação de 2025, extraia os CSVs oficiais de 2024 e 2025 em `dados/`. Carregue ambos em um SQLite exclusivo para a avaliação, em separado do banco usado para os indicadores de 2025. Execute a partir de `backend/` após instalar as dependências. [RAIS Turismo 2024](https://dados.turismo.gov.br/pt_PT/dataset/empregos-formais-no-turismo/resource/5bf8cead-e5e6-4391-8d37-c16f61a4ca90)

```bash
uv run python etl.py ../dados/RAIS_Turismo_2024.csv ../dados/turismo_previsao.db
uv run python etl.py ../dados/RAIS_Turismo_2025.csv ../dados/turismo_previsao.db
uv run python analise.py ../dados/turismo_previsao.db
```

O comando da análise regrava o relatório de indicadores e o JSON da aba **Previsão sazonal**. A avaliação dos 12 meses de 2025, usando como referência os mesmos meses de 2024, teve MAE de **3.281,67 admissões por mês**. O painel exibe o MAE do recorte avaliado selecionado, que pode conter menos de 12 meses. [Série observada, avaliação e projeção em JSON](frontend/public/previsao_sazonal.json)

Use a projeção como referência inicial para planejar períodos de recrutamento e verifique se mudanças de cobertura ou de atividade podem explicar diferenças entre os anos.

### API de indicadores

A API de leitura consulta o SQLite do ETL e disponibiliza filtros, indicadores do Explorador, tabela e CSV agregados, resultados das perguntas de negócio e previsão sazonal. Veja os comandos de execução, o contrato das rotas e a configuração de acesso no [guia da API](docs/api-indicadores.md).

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
