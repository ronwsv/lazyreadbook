# PRD — Lazy - Book

2026-12-07 · Responsável: ron@zangari.com.br

*App de leitura de arquivos com narração (TTS) e grifo sincronizado · Projeto Firebase: `lazyreadbook-d3991` · Front-end: SvelteKit*

## 1. Resumo executivo

**Lazy - Book** é um app web que transforma PDFs e arquivos TXT em audiolivros com acompanhamento visual. O usuário envia um arquivo, o app narra o texto em voz alta (TTS) e **grifa cada palavra conforme ela é falada**, permitindo ler e ouvir ao mesmo tempo. O progresso de leitura é salvo automaticamente, retomando de onde parou em qualquer dispositivo.

O front-end é feito em **SvelteKit** (bundle leve, reatividade nativa) e o back-end usa **Firebase** — Authentication, Firestore e Cloud Storage — no projeto `lazyreadbook-d3991`. O piloto roda no plano **Spark (sem custo)**, processando os arquivos no próprio navegador, com caminho claro de evolução para vozes de alta qualidade via Google Cloud TTS quando a validação justificar o upgrade para o plano Blaze.

## 2. Problema e oportunidade

Quem quer consumir livros e documentos em áudio esbarra em dois limites: os apps de audiolivro não aceitam PDFs e TXTs próprios (apostilas, artigos, e-books, relatórios), e PDFs/TXTs não têm narração nem forma de acompanhar visualmente onde a leitura está.

**Oportunidade:** entregar uma experiência de "traga seu próprio arquivo" que une narração e grifo sincronizado — útil para quem estuda, quem lê no trajeto e quem tem dificuldade de leitura. É possível validar a experiência **sem custo de infraestrutura**, processando tudo no navegador, e só investir em back-end pago depois que o uso comprovar o valor.

## 3. Objetivos e métricas de sucesso

O piloto existe para responder a uma pergunta: *as pessoas sobem seus arquivos e realmente leem/ouvem com o grifo?*

| Objetivo | Métrica | Meta do piloto |
| --- | --- | --- |
| Upload funciona sem atrito | % de uploads que chegam ao leitor sem erro | ≥ 90% |
| Primeira narração é rápida | Tempo do upload até a primeira palavra falada | ≤ 15s (arquivo de até ~50 páginas) |
| O grifo acompanha a voz | Avaliação qualitativa de sincronização (amostra) | "aceitável ou melhor" em ≥ 80% dos trechos |
| As pessoas voltam | % de usuários que retomam uma leitura salva | ≥ 30% |
| Leitura real acontece | Minutos médios de narração por sessão | ≥ 5 min |

## 4. Público-alvo e personas

**Marina, leitora multitarefa (28).** Estuda para concursos e acumula pilhas de PDFs. Quer ouvir as apostilas no ônibus e revisar grifando no celular quando senta. Valoriza retomar de onde parou e ajustar a velocidade da narração.

**Carlos, leitura cansativa (45).** Lê muito no trabalho e cansa a vista; tem leve dislexia. O grifo palavra a palavra o ajuda a manter o ritmo e não se perder na linha. Prefere voz clara a voz bonita.

## 5. Escopo do MVP

O MVP (Semanas 1–4) entrega o fluxo completo de ponta a ponta, com **processamento no navegador** para caber no plano Spark:

- Login com Google (sem senhas a gerenciar)
- Upload de arquivo **PDF ou TXT** para o Cloud Storage
- Biblioteca com os arquivos do usuário (título + status)
- Leitor que renderiza o texto e o narra com **TTS do navegador**, grifando a palavra atual
- Controles de reprodução: play/pause, velocidade, pular
- **Salvar e retomar o progresso** de leitura

**No navegador (Fase 1):** extração de texto com `pdf.js`, narração com a Web Speech API (`speechSynthesis`) e grifo sincronizado pelos eventos de limite de palavra (`boundary`). Nada disso exige back-end pago.

**Fora do MVP:** OCR de PDF escaneado, geração de áudio no servidor, tradução e app mobile nativo (ver §13).

## 6. Requisitos funcionais

### 6.1 Autenticação
- Login e cadastro com **Google** via Firebase Authentication.
- Rotas protegidas: usuário não autenticado é redirecionado para `/login`.
- Logout disponível em qualquer tela.

### 6.2 Upload e armazenamento
- Aceitar arquivos `.pdf` e `.txt`; rejeitar outros tipos com mensagem clara.
- Salvar o original em `books/{uid}/{timestamp}_{nome}` no Cloud Storage.
- Criar o metadado no Firestore com `status: 'processing'` e atualizar para `ready` ao terminar.
- Mostrar progresso de envio e tratar erro de rede sem perder o arquivo.

### 6.3 Biblioteca
- Listar apenas os livros do usuário logado, mais recentes primeiro.
- Cada item mostra título, status e data; clicar abre o leitor.
- Permitir excluir um livro (remove metadado e arquivo).

### 6.4 Leitor, TTS e grifo sincronizado
- Renderizar o texto extraído de forma legível e paginável.
- Narrar com `speechSynthesis`; **grifar a palavra corrente** usando o evento `boundary`.
- Controles: play/pause, velocidade (0.5×–2×), avançar/voltar parágrafo, escolher voz/idioma disponível.
- Rolagem automática acompanha a palavra grifada.

### 6.5 Progresso de leitura
- Salvar a posição (índice de palavra/parágrafo) no Firestore em tempo quase real.
- Ao reabrir, retomar exatamente de onde parou, em qualquer dispositivo.

### 6.6 Tradução (opcional, pós-MVP)
- Traduzir trechos sob demanda via LibreTranslate (open source, self-hospedável), sem serviço pago.

## 7. Requisitos não-funcionais

- **Custo:** permanecer no plano Spark (gratuito) do Firebase; nenhum serviço pago de nuvem. O TTS open source roda num worker self-hospedado (sua máquina ou VPS), sem Blaze e sem Google Cloud TTS.
- **Desempenho:** bundle enxuto (vantagem do Svelte); primeira narração em ≤ 15s para arquivos de até ~50 páginas.
- **Segurança:** regras de Firestore e Storage que restringem leitura/escrita a `ownerId == auth.uid`; nenhum dado de um usuário acessível a outro.
- **Privacidade:** arquivos enviados são privados ao usuário; nada público por padrão.
- **Acessibilidade:** contraste adequado no grifo, navegação por teclado nos controles, respeitar `prefers-reduced-motion` na rolagem.
- **Compatibilidade:** navegadores desktop e mobile modernos com Web Speech API; degradar com aviso onde `speechSynthesis` não existir.
- **Resiliência offline:** o leitor tolera perda momentânea de rede sem perder a posição de leitura.

## 8. Arquitetura e stack técnica

**Front-end:** SvelteKit, publicado via Firebase Hosting a partir do GitHub. **Back-end:** Firebase no plano gratuito (Spark) para auth, dados e storage — sem servidor próprio no MVP. O processamento de voz open source (Fase 2) roda num **worker self-hospedado** (sua máquina ou um VPS gratuito), fora da nuvem paga. Testes locais com o **Firebase Local Emulator Suite** (Auth, Firestore, Storage) antes de cada deploy.

| Necessidade | Serviço | Plano / custo |
| --- | --- | --- |
| Login Google | Firebase Authentication | Spark ($0) |
| Arquivos originais e áudio | Cloud Storage for Firebase | Spark ($0) |
| Metadados, progresso, timepoints | Cloud Firestore | Spark ($0) |
| Hospedagem web (SSL, CDN) | Firebase Hosting | Spark ($0) |
| Voz natural (livros em **inglês**) | **Kokoro 82M no navegador** (`kokoro-js`, WebGPU/WASM) | $0 (roda no cliente) |
| Voz natural em **português** | **Em aberto** — hoje voz neural do Edge (Web Speech); candidato offline: Piper (§16.4) | $0 |

**Fase 1 — tudo no navegador (Spark):** `pdf.js` extrai o texto, a Web Speech API (`speechSynthesis`) narra e o evento `boundary` dirige o grifo. Zero custo de back-end.

**Fase 2 — qualidade de voz:** o **Kokoro 82M** (Apache 2.0) roda **no cliente** via `kokoro-js` (WebGPU, fallback WASM) como motor opcional, **mas só para inglês** — o `kokoro-js` 1.2.1 registra apenas as 28 vozes em inglês; os `.bin` de outras línguas vêm no pacote mas `generate()` os rejeita (ver §16.4). O `kokoro-js` entrega áudio **por frase** e **não** expõe timestamps por palavra; o grifo é dirigido por uma **estimativa de tempo por palavra** (proporcional ao tamanho, sincronizada à posição do áudio) — aproximado, **sem** forced alignment. Para **português** a voz natural segue **em aberto**: hoje a voz neural do Edge (Web Speech) já agrada; o candidato offline é o **Piper** (vozes pt-BR reais). Ver §16.4.

**Servidor é opcional.** Com o Kokoro no navegador, a Fase 2 não exige um worker. Um worker self-hospedado (rodando o mesmo Kokoro) só entra se quisermos **cachear o áudio entre dispositivos** e aplicar a dedup por hash (§16.1) e o streaming por capítulo (§16.2) — otimizações, não pré-requisitos.

**Fluxo de desenvolvimento:** código no VS Code → Firebase CLI conecta ao projeto `lazyreadbook-d3991` → emuladores para testar local → `firebase deploy` (ou deploy automático pelo GitHub).

## 9. Modelo de dados (Firestore)

**Coleção `books`** — um documento por arquivo enviado:

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `ownerId` | string | `uid` do dono; base das regras de segurança |
| `title` | string | Nome do arquivo sem extensão |
| `status` | string | `ready` na Fase 1 (leitura no navegador); `processing` → `ready`/`error` na Fase 2 |
| `mimeType` | string | `application/pdf` ou `text/plain` |
| `fileSize` | number | Tamanho em bytes |
| `contentHash` | string | SHA-256 do conteúdo; chave de deduplicação (ver §16) |
| `createdAt` | timestamp | Data de envio (`serverTimestamp`) |

> **Armazenamento do arquivo:** na Fase 1 o conteúdo (PDF/TXT) fica no **navegador via IndexedDB** — o Cloud Storage do Firebase passou a exigir o plano Blaze (cartão), então ficou fora. Na Fase 2, o upload vai para o **worker self-hospedado**, que guarda o arquivo e os artefatos gerados (áudio + alinhamento).

**Subcoleção `books/{bookId}/progress/{uid}`** — posição de leitura: `wordIndex`, `paragraphIndex`, `updatedAt`.

**Fase 2 — timing do grifo:** como o `kokoro-js` não dá timestamps, o grifo usa uma **estimativa por palavra** calculada no navegador a partir da duração do áudio da frase — nada é persistido no Firestore. Só quando houver o worker de cache (§16), o áudio é guardado por `contentHash` (ver §16.1), não por usuário.

## 10. Fluxos de usuário

**A. Primeiro acesso**
1. Usuário abre o app e cai em `/login`.
2. Clica em "Entrar com Google" e autoriza.
3. É levado à biblioteca (vazia, com chamada para enviar o primeiro arquivo).

**B. Enviar e ler**
1. Na biblioteca, escolhe um PDF ou TXT.
2. O arquivo sobe ao Storage e aparece como `processing`.
3. O navegador extrai o texto (`pdf.js`); o status vira `ready`.
4. O leitor abre, começa a narração e grifa a palavra corrente.
5. O usuário ajusta velocidade e voz conforme quer.

**C. Retomar de onde parou**
1. O progresso é salvo continuamente durante a leitura.
2. Ao reabrir o livro (mesmo em outro dispositivo), a narração retoma na palavra exata onde parou.

## 11. Roadmap por fases

| Fase | Foco | Entregas | Custo |
| --- | --- | --- | --- |
| **1 — MVP** | Validar a experiência | Login, upload, biblioteca, leitor com TTS e grifo no navegador, progresso salvo | Spark ($0) |
| **2 — Qualidade de voz** | Narração natural | **Kokoro 82M no navegador** (`kokoro-js`): voz natural offline **só para inglês**; grifo por estimativa (sem alignment). **PT natural em aberto** (Edge agora, Piper candidato — §16.4). Opcional: worker self-host p/ cache, **dedup por hash** e **streaming por capítulo** — ver §16 | Spark ($0); worker opcional ($0) |
| **3 — Extras** | Ampliar o alcance | Tradução (LibreTranslate), download de áudio offline, OCR de PDF escaneado (Tesseract), melhorias mobile | Spark + worker ($0) |

## 12. Riscos e mitigações

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Cloud Functions não existe no Spark | Sem back-end gerenciado para TTS no MVP | Fase 1 processa no navegador; Fase 2 usa worker open source self-hospedado, sem Blaze |
| Voz da Web Speech API é robótica | Experiência menos agradável | Voz neural do Edge já resolve em PT (Web Speech); **Kokoro** no navegador cobre inglês. PT natural offline (Piper) segue em aberto — §16.4 |
| Grifo sem timepoints pode dessincronizar | Palavra grifada atrasa/adianta | Fase 1 usa o evento `boundary`; Fase 2 **estima** o tempo por palavra pela duração do áudio da frase (sem forced alignment) — aproximado; refinar se a lib passar a expor timestamps reais |
| Inferência do Kokoro pesada em dispositivo fraco | Áudio lento/trava no celular | WebGPU quando disponível; gerar as próximas frases em buffer; cair pra Web Speech se o device não aguentar |
| PDF escaneado (imagem) não tem texto | Extração falha | Detectar e avisar; OCR (Tesseract, open source) fica para a Fase 3 |
| Arquivos grandes travam o navegador | Lentidão/erro | Limitar tamanho de upload (ex.: 20 MB) e paginar o texto |
| Worker self-hospedado fica offline | Arquivos param em `processing` | Fila via status no Firestore tolera o worker offline: processa quando voltar; rodar em VPS gratuito (ex.: Oracle Cloud Free) para uptime |

## 13. Fora de escopo (piloto)

- OCR de PDFs escaneados (imagens sem camada de texto)
- App mobile nativo (iOS/Android) — o piloto é web responsivo
- Compartilhamento social ou bibliotecas públicas
- Anotações, destaques manuais e marcadores do usuário
- Pagamentos, planos pagos e cobrança
- Edição colaborativa de documentos

## 14. Questões em aberto

- **Voz natural em português?** Kokoro não resolve (inglês-only via `kokoro-js` — §16.4). Decidir entre manter só a voz neural do Edge (Web Speech) ou investir no **Piper** (pt-BR real, offline, mas reabre o forced alignment para o grifo).
- **Precisa do worker?** Só se formos cachear áudio entre dispositivos (§16). Se sim: máquina local ou VPS always-free (ex.: Oracle Cloud Free Tier); o Kaggle **não** serve (sessões ~12h, desliga por inatividade, sem conexão de entrada, AUP proíbe "server farming").
- **Desempenho do Kokoro no cliente:** medir tempo de geração em CPU/WASM vs. WebGPU em celular mediano; definir quanto gerar em buffer à frente e o limiar para cair pra Web Speech.
- **Retenção de áudio gerado:** por quanto tempo guardar os `.mp3` no Storage para controlar espaço?
- **Limite de tamanho de upload:** confirmar o teto (sugerido 20 MB) e o número de páginas suportado no navegador.

## 15. Reuso de código (projeto Rbot)

O projeto **Rbot** já tem um extrator de documentos em Python (`app/rag/document_loader.py`) aproveitável no **worker da Fase 2** (mesma linguagem e runtime). O ganho principal é o **OCR de PDF escaneado**, que já está pronto e testado em português.

| Peça do Rbot | Aproveita? | Onde / observação |
| --- | --- | --- |
| Extração de PDF nativo (pypdf) | Sim | Worker da Fase 2 |
| Fallback de OCR (Tesseract, `por+eng`) | **Sim — ganho grande** | Resolve o risco "PDF escaneado" (§12) e o OCR da Fase 3; padrão "tenta pypdf → se vier quase vazio (<50 chars), cai pro OCR" |
| Extração de TXT | Sim (trivial) | Worker |
| DOCX / XLSX | Bônus | Se aceitar mais formatos no futuro |
| `chunker.py` (RAG) | **Não** | Corta em janelas de 512 chars com overlap — bom para embeddings, péssimo para TTS (repetiria trechos e quebraria o grifo) |

**O que reaproveitar (mínimo):** copiar o método `_load_pdf_with_ocr` quase verbatim e a estratégia de fallback; chamar `pypdf` direto, **sem trazer o LangChain** (peso morto, já que o Lazy - Book não faz RAG).

**O que escrever do zero:** um splitter por **frase/parágrafo** para o grifo (não usar o chunker de RAG).

**Dependência de sistema:** o OCR exige `poppler-utils` + `tesseract-ocr` (com idioma `por`) no host — roda na VM self-hospedada, não em serverless magro.

**Não serve para o MVP (Fase 1):** é código Python server-side; o MVP extrai no navegador com `pdf.js`. O reaproveitamento é da Fase 2 em diante.

**A validar:** se o `pypdf` preserva a ordem de leitura em PDFs de 2+ colunas (layout acadêmico); nesses casos o texto pode sair embaralhado e o OCR às vezes acerta melhor — testar com um PDF real de 2 colunas.

## 16. Processamento do livro: deduplicação e streaming por capítulo (Fase 2)

Desenho do **worker opcional** da Fase 2. Com o Kokoro no navegador (§16.4), gerar voz **não** exige servidor; este pipeline só vale se quisermos **cachear o áudio entre dispositivos**. Na Fase 1 (e na Fase 2 sem worker) nada é gerado nem armazenado: a voz é feita no cliente na hora. O cache compensa quando o mesmo áudio seria regerado em vários aparelhos/usuários.

### 16.1 Deduplicação por hash de conteúdo

No upload, calcula-se o **SHA-256** do arquivo (`contentHash`, já gravado na ficha desde a Fase 1). Antes de processar, o worker consulta se já existe artefato (áudio + timepoints) para aquele hash:

- **Existe:** reaproveita — a nova ficha aponta para o mesmo artefato. Zero reprocessamento.
- **Não existe:** processa uma vez e guarda o artefato indexado pelo hash.

**Regra de segurança (não é biblioteca pública):** o usuário só recebe o artefato em cache se tiver enviado um arquivo **idêntico** (o upload prova a posse). Nunca se expõe conteúdo de um usuário a quem não possui o arquivo. Isso evita dois problemas:

- **Direito autoral:** distribuir obra protegida a terceiros é ilegal; dedup silencioso por hash não distribui — só evita refazer trabalho para quem já tem o arquivo.
- **Privacidade:** muitos uploads são documentos pessoais (contratos, apostilas), não livros publicados. Nada de catálogo navegável nem busca entre livros de outros usuários.

**Modelo de dados (Fase 2):** coleção `artifacts/{contentHash}` com o áudio, os timepoints e o status de processamento; a ficha em `books/{bookId}` passa a referenciar `contentHash`. O artefato é desacoplado do dono — vários `books` de usuários diferentes podem apontar para o mesmo `artifact`.

### 16.2 Processamento por capítulo (streaming)

Em vez de processar o livro inteiro antes de liberar, o worker divide em capítulos e entrega o **primeiro assim que fica pronto**, processando o resto de forma assíncrona:

1. **Segmentar** o livro em capítulos: usar o *outline*/marcadores do PDF (`pdf.js getOutline()` ou `pypdf`); sem marcadores, heurística de títulos (linhas curtas em maiúsculas / "Capítulo N" / quebras de página).
2. **Fila:** cada capítulo vira uma tarefa; processa em ordem (capítulo 1 primeiro).
3. **Status por capítulo:** subcoleção `artifacts/{contentHash}/chapters/{n}` com `status` (`queued`/`processing`/`ready`/`error`) e os ponteiros de áudio + timepoints. O app escuta via `onSnapshot` e libera cada capítulo assim que vira `ready`.
4. **UX:** a pessoa começa a ouvir o capítulo 1 enquanto os demais ainda processam; a barra de progresso mostra quais capítulos já estão prontos.

**Benefício:** tempo até o primeiro play cai de "o livro inteiro" para "um capítulo". Combina com a dedup — um capítulo já processado (mesmo hash) nem entra na fila.

**A validar:** qualidade da detecção de capítulos em PDFs sem *outline* (a heurística de títulos erra em layouts livres); custo de guardar áudio por capítulo vs. por livro; granularidade do grifo ao pular entre capítulos.

### 16.3 Limpeza de cabeçalhos/rodapés repetidos e marcação de página

**Problema:** PDFs trazem cabeçalho/rodapé repetidos em toda página (nome da obra, título do capítulo, autor). Lidos em voz alta, viram ruído constante — a cada página o leitor repete "Nome do Livro — Capítulo 3". O usuário quer **pular esse texto repetido** e, no máximo, ouvir o **número da página** para se localizar.

**Detecção (heurística por posição + repetição):** o `pdf.js getTextContent()` dá cada trecho com sua posição (`transform` → coordenada Y). A ideia:

1. Para cada página, isolar as linhas na **faixa de topo e de rodapé** (ex.: 8% superiores/inferiores da altura).
2. Normalizar essas linhas (minúsculas, sem números/espaços) e contar em quantas páginas cada uma aparece **na mesma faixa**.
3. Linha que se repete em **≥ ~60% das páginas** = cabeçalho/rodapé → **remove** do texto a ser narrado.
4. **Número de página:** trecho só-numérico (ou "Página N") na faixa de rodapé/topo que **incrementa** entre páginas → não é ruído; é tratado à parte (ver abaixo). Por variar a cada página, ele **não** é pego pela regra de repetição.

**Marcação de página (opcional, configurável):** em vez do cabeçalho, inserir um marcador falado discreto no limite de página — ex.: uma pausa + "página 12". Deve ser **ligável/desligável** (e talvez só a cada N páginas), porque ouvir "página X" o tempo todo também cansa. O número vem do índice da página no PDF, não do texto extraído.

**Riscos / cuidados:**
- **Falso positivo:** um título de seção legítimo que se repete (ou epígrafe recorrente) pode ser removido por engano. Manter o limiar conservador e a faixa estreita; permitir desligar a limpeza.
- **Layout livre:** PDFs sem margens consistentes (revistas, diagramação solta) confundem a detecção por faixa — nesses casos, não remover nada é mais seguro que remover conteúdo real.
- **TXT não tem páginas** — o recurso vale só para PDF.

**Onde:** versão leve possível já na **Fase 1** (o `pdf.js` no navegador expõe as posições que hoje descartamos em `extract.ts`); versão robusta na **Fase 2** (worker com `pypdf`, comparando páginas com mais contexto). Em ambos, entra **antes** do `buildChunks()` — limpa o texto cru, depois segmenta em frases.

**Implementado (Fase 1, colaborativo — 2026-12-09):** `extractDoc()` agrupa os itens do `pdf.js` por coordenada Y em **linhas por página**; `findRepeatedEdges()` (pura, testada) acha as linhas que se repetem na **primeira ou última** linha de **≥50% das páginas** (≥3 páginas), colapsando dígitos (`lineKey`: "Página 2"/"3" → "página #") para pegar número de página. O leitor mostra os candidatos numa lista com checkbox — **marcados = pulados** por padrão; o usuário desmarca o que quiser ouvir e a narração é remontada na hora. A escolha **persiste entre sessões** (campo `skipHeaders` no doc do livro, via `saveHeaders()`); na próxima abertura ela é reaplicada. Simplificações atuais: detecta só a 1ª/última linha (cabeçalho/rodapé de 1 linha), e a **marcação de página falada** ("página 12") ainda não foi feita — o número de página entra como candidato a pular, não como marcador.

### 16.4 Decisão de voz (Fase 2): Kokoro é inglês-only; PT em aberto

**Correção (2026-12-09):** a avaliação anterior assumiu que o Kokoro via `kokoro-js` falava PT-BR. **Falso.** Testado em runtime: `kokoro-js` 1.2.1 registra só **28 vozes, todas em inglês** (`af_*`/`am_*` EUA, `bf_*`/`bm_*` Reino Unido). Os `.bin` pt (`pf_dora`, `pm_alex`, `pm_santa`) **existem na pasta do pacote**, mas não estão no registro `VOICES`, então `generate()` lança `Voice "pf_dora" not found`. Ou seja: **via `kokoro-js`, Kokoro não fala português.**

**Decisão:** o Kokoro entra como motor opcional **só para livros em inglês** (voz natural, offline). Já implementado (`kokoro.ts` + seletor no Reader), com 3 vozes en-US/en-GB.

**Para português (o caso principal), a voz natural fica em aberto:**
- **Agora:** voz neural do Edge via Web Speech — o usuário já a achou "excelente". Limitação: boa só no Edge/online, não no Chrome offline.
- **Candidato offline:** **Piper** (vozes pt-BR reais, MIT) rodando no navegador (WASM) — o plano original. Reabre a necessidade de forced alignment (aeneas/WhisperX) para o grifo, já que Piper também não dá timestamps por palavra. Não decidido.

**Grifo:** onde há Kokoro (inglês), o tempo por palavra é **estimado** (proporcional ao tamanho, sincronizado à reprodução) — `kokoro-js` não expõe timestamps. `shortcut` marcado em `kokoro.ts`.

**Riscos / a validar:**
- **Custo no cliente:** download do modelo (~300 MB em fp32/WebGPU, cacheado) e inferência pesada em CPU/WASM; usar WebGPU quando houver e gerar as próximas frases em buffer. Fallback pra Web Speech em device fraco.
- **PT natural ainda não resolvido** — definir entre manter só o Edge ou investir no Piper.

### 16.5 Paginação do leitor (Fase 1)

**Problema:** livros grandes travavam o frontend — o leitor renderizava **todos** os parágrafos/palavras do documento de uma vez (milhares de `<span>` no DOM).

**Implementado (2026-12-09):** o display mostra **uma página do documento por vez** (a página real do PDF; TXT = página única). `rebuild()` monta os chunks **por página**, numerando palavra/parágrafo continuamente e marcando `chunk.page`; o leitor filtra os parágrafos da `viewPage` e exibe um pager (← Anterior / Página X de Y / Próxima →). A **narração continua contínua** sobre o livro inteiro (não muda) e a página exibida **acompanha automaticamente**: um `$effect` sincroniza `viewPage` com a página do chunk narrado — só quando a narração **cruza** de página, para não atrapalhar quem folheia manualmente dentro da página atual.

**TXT:** como TXT não tem páginas, `paginateText()` (pura, testada) fatia em páginas de **~300 palavras** (≈ uma página de livro), quebrando de preferência numa **linha em branco** para não partir parágrafo; sem linhas em branco, força a quebra ao dobrar o limite. Detecção de cabeçalho/rodapé é desligada em TXT (as quebras são nossas, não cabeçalhos reais).

**Simplificações:** um TXT de **uma linha só gigante** (sem nenhuma quebra de linha) não é fatiável — vira uma página; raro. Página vazia (ex.: PDF digitalizado/branco) mostra "(sem texto nesta página)".
