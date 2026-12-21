# Editora Revolute — site (livrarias + autores)

Site da Editora Revolute em produção em **https://editorarevolute.com.br** (versão oficial sem `www`; `www` redireciona 301). Repo: `revolutedigital/revoluteeditora`.

## Produto e público (desde 2026-12-07)
Pedido da Brenda: o foco do site é **vender os livros que a Revolute produziu**; captar autor vira secundário e sem "fazemos do zero". Dois públicos, dois lugares:
- **`/` (home) fala com livrarias e lojas.** Mostra só títulos produzidos pela Revolute: *Quatro caras entram em um bar* (Gustavo Perin, ISBN 978-65-978410-0-4, 156 p.) e *Uma cama para chamar de minha* (Brenda Rosso, ISBN 978-65-02-45163-2, 204 p., 14,8 × 21 cm). A coleção Coragi aparece como produção da editora, **não** está à venda pra lojista. Pedido da Brenda: o Coragi dá volume, pra não parecer que a editora só tem dois livros. Em `#titulos`, depois dos dois lançamentos, os 14 volumes e as 2 cartilhas *Férias protegidas* (guias pras famílias, A5; capas de `autoprotecao-landing/.../papelaria/cartilha ferias protegidas/assets`) aparecem como cards compactos, em grade 4 × 4 no desktop (3 colunas a partir de 900px, 2 abaixo) (`.book-card-compact`: série/volume, título, idade sugerida e ISBN, tirados de `autoprotecao-landing/.../livro-serie-e-idade-recomendada`). No celular viram fileira que desliza pro lado. Três volumes também aparecem no hero. A galeria em carrossel saiu da home (repetia as capas). Título da seção sem número fechado, por decisão do David. CTA: "Quero revender" → catálogo e condições pelo WhatsApp. Sem preço de repasse no site (o `/catalogo` continua privado, enviado pela equipe). A editora é quem envia os livros.
- **O leitor final compra na página de cada livro** (`gustavoperin.editorarevolute.com.br/livro`; a da Brenda ainda vai ao ar e, quando for, ganha o botão "Página do leitor" no card).
- **`/publique` fala com autor que já tem o texto pronto ou quase** (oferta "manuscrito pronto", copy recuperada do commit `22c4456`): leitura crítica, capa, registro, impressão, lançamento e marketing. ~3 meses. Sem preço.
- **Não prometer marketplace:** o Perin só está na Amazon em e-book (Kindle).
- **Pendente com a Brenda:** quais condições de revenda podem aparecer no site (pedido mínimo, consignação, prazo, frete). Até lá, nada de condição específica na home.
- A oferta "Sua história vira livro" (ghostwriting) saiu do ar; está na tag `oferta-sua-historia-2026-12-07`.
- **Tom:** informal e próximo, 2ª pessoa. Não acrescentar nome, número ou depoimento sem confirmação do Igor.

## Conversão
Os dois formulários usam o mesmo modal (`[data-open-modal]`), com `data-interesse` no `<form>`: `revenda` na home (com campo opcional "Loja") e `publicar` na `/publique`. No submit, [script.js](script.js):
1. dispara `POST /api/contato` sem esperar resposta (`keepalive`), com `interesse` e `loja`; o servidor muda o assunto do e-mail ("Revenda (lojista)" / "Publicação (autor)") e o `content_name` do Lead na Conversions API (`Revenda` / `Publicação`);
2. abre o WhatsApp `5515981828332` (mesmo número pros dois públicos, por enquanto) com a mensagem de cada interesse. **O WhatsApp é o canal principal**; o e-mail é só cópia.

`/bio` ([bio.html](bio.html)) é o cartão de visita digital (link do Instagram `@revolute_editora`), com WhatsApp, telefone, site, e-mail e Instagram. Fica fora do sitemap de propósito.

## Catálogo de torres de livros (B2B)
Página `/catalogo` e `/catalogo/<cliente>` (ex.: `/catalogo/mairinque`): o comprador monta o pedido (mínimo geral de 10 un. por título, 1 na seleção Mairinque), vê repasse, venda sugerida, margem da loja, código de barras EAN-13, NCM e CFOP. O envio abre o WhatsApp com o pedido e manda cópia por e-mail em `POST /api/pedido-catalogo`.
- **Preço nunca vem do navegador:** o servidor recalcula tudo em [catalogo-pedido.js](catalogo-pedido.js) a partir de `catalogo-dados.json` ou do arquivo específico do cliente (testes em `catalogo-pedido.test.js`).
- **Público × interno:** `catalogo-dados.json` e as imagens de `Assets/Catalogo/` são públicos (a raiz inteira é servida como estática). Custo e fornecedor ficam só na planilha interna e **nunca** podem entrar neste repo.
- **Regra de preço:** repasse da proposta (R$ 4,99 / 9,99 / 15,00 / 19,99 / 25,99; *Quatro Caras* R$ 29,90); título novo entra no menor ponto de venda (R$ 9,90, 14,90, 19,90…) em que a loja fica com ~50% e a Revolute com pelo menos 25% do repasse.
- `catalogo-clientes.json`: nome e pedido sugerido por cliente (Mairinque 088209 = R$ 2.999,90). Sem `noindex` seria vitrine de atacado: manter `noindex` (meta, cabeçalho e robots.txt) e fora do sitemap.
- Para Mairinque, usar `catalogo-mairinque.json` e `Assets/Mairinque-088209/`. São 41 referências e 163 unidades de venda, incluindo 1 display Minecraft. A cada revisão, versionar o carrinho e trocar o caminho dos arquivos estáticos. Os downloads refletem a proposta fechada, sem as edições locais do visitante.
- NCM só aparece quando o fornecedor informou (páginas do Auge); senão a tela mostra "a confirmar". CFOP 5.102 (revenda dentro de SP) está a confirmar com a contabilidade. Livro é imune; brinquedo paga imposto e exige selo do Inmetro.

## Stack
- Node ≥18 + Express 4 ([server.js](server.js)) e Nodemailer. Sem banco, sem build, sem framework front: HTML, CSS e JS puros.
- `index.html` e `bio.html` são **templates** lidos na subida do servidor. Placeholders: `{{SITE_URL}}`, `{{ROBOTS_CONTENT}}`, `{{ASSET_VERSION}}`. Abrir o HTML direto no navegador quebra canonical/OG/cache-busting, então sempre rode pelo servidor.
- CSS e JS vão com `?v={{ASSET_VERSION}}` (timestamp do boot), o que invalida o cache da Cloudflare e do navegador a cada deploy. Arquivo novo de CSS/JS precisa do mesmo sufixo.
- Cache: `/Assets` com 7 dias + `immutable` (arquivo trocado precisa de **nome novo**); o restante com 1h.
- Fonte Hellix self-hosted (`Assets/Fonts`). Paleta em tokens no `:root` de [styles.css](styles.css) (âmbar `#FFC72C`, laranja `#C45500`, fundo creme `#FFFCF6`). Um CSS só, compartilhado entre `/` e `/bio`. Cuidado com seletor global (`nav` já causou colisão na /bio, ver `fca40b2`).
- SEO: `robots.txt` e `sitemap.xml` são gerados no server. Host `*.railway.app` recebe `noindex` automaticamente. JSON-LD na home: `@graph` com `Organization`, dois `Book` (ISBN, páginas) e `FAQPage` (mesmas perguntas da seção `#perguntas`; mudou uma, muda as duas). Na `/publique`: `Service` + `BreadcrumbList`. `/publique` entra no sitemap.

## Desempenho e acessibilidade (2026-12-07)
- Logo em SVG (`Assets/Marca/logotipo-revolute-editora.svg`, viewBox recortado rente ao desenho, igual ao PNG). O PNG fica só pra OG/compartilhamento.
- Hero ocupa 100svh; tipografia escala por `min(vw, vh)`. Faixa de etapas some abaixo de 700px de altura.
- Hero da home (`.hero-split`): texto + os dois livros e três volumes do Coragi em leque (01, 05 e 09, no canto de baixo à direita, cobrindo só a parte de baixo das capas, nunca um título) em 3D (`.book3d`: capa = `<img>`, lombada = `::before` girado 90°, cor da lombada em `--spine`, tirada da borda da capa). Inclinação pelo mouse via `--px`/`--py` (script.js, só mouse de verdade) e flutuação pela propriedade `translate`. Nunca pôr `filter` num ancestral dos livros: achata o 3D. No celular, a faixa de etapas e o botão "Ver os títulos" saem pra caber; abaixo de 700px de altura os livros saem e o botão volta. A `/publique` usa o hero centralizado antigo.
- Capas do Coragi com `srcset` (240w/480w). Capa nova precisa das duas versões.
- Menu no celular (< 860px): botão `.nav-toggle` abre os mesmos `.nav-links` da nav num painel abaixo da pílula; fecha no link, no Esc (foco volta pro botão), tocando fora e ao virar desktop. Na `/publique` o CTA encurta pra "Quero publicar" abaixo de 420px pra caber. `scroll-padding-top: 76px` no `html` pra âncora não esconder a seção atrás da nav fixa.
- Galeria do Coragi (carrossel) saiu da home; o JS dela continua protegido por checagem e não roda sem o elemento.
- Texto laranja pequeno usa `--orange-text` (#A84800): o `--orange` dá 3,8:1 no creme, abaixo de 4,5.
- Formulário: máscara de telefone BR, validação por campo com `aria-invalid`, foco preso no modal.

## Rastreio (Meta)
- **Pixel** no `<head>` de `/` e `/bio` (placeholder `{{META_PIXEL}}`, preenchido pelo server): `PageView`. A fila do `fbq` existe desde o início, mas o `fbevents.js` só baixa depois do `load`/ocioso ou na primeira interação (custava ~290 ms de CPU no celular). Nenhum evento se perde: tudo entra na fila. **Lead** dispara em [script.js](script.js) no submit do modal, depois da validação (nunca no clique que abre o modal), com `eventID`.
- **Conversions API**: o mesmo `eventId` vai no `POST /api/contato`; [meta.js](meta.js) monta o `Lead` com e-mail, telefone (DDI 55), nome em SHA-256, `fbp`, `fbc`, IP (`cf-connecting-ip`) e user agent, e envia ao Graph. A Meta junta Pixel e API pelo `event_id` e conta um lead só. E-mail e Meta são independentes: um fora do ar não derruba o outro.
- [tracking.js](tracking.js) guarda UTMs e ids de clique (primeiro e último toque, 90 dias, `localStorage`) e monta o `fbc` quando o Pixel ainda não gravou o cookie. As UTMs seguem no e-mail do lead ("Origem do clique"); o texto do WhatsApp não leva UTM.
- Teste: `npm test` (lógica da Meta). Validar de verdade: `META_TEST_EVENT_CODE` + aba "Eventos de teste" do dataset, conferindo que Pixel e servidor aparecem com o mesmo event_id e "Desduplicado".
- UTM dos anúncios: `utm_source=meta&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_content={{ad.name}}` (minúsculas, sem espaço nem acento).

- **Privacidade:** `/privacidade` ([privacidade.html](privacidade.html), template como a home) é a política que o modal, o rodapé e o formulário de anúncios da Meta apontam. O modal tem uma linha de ciência acima do botão; não é caixa de marcar de propósito (atrito no mobile).

## Rodar local
```bash
npm install
npm start        # http://localhost:3000
```
Sem as variáveis SMTP, `/api/contato` responde 503 e o resto funciona normalmente.

## Deploy e variáveis
Railway, com deploy pelo push no GitHub (`npm start`). Variáveis: `SMTP_USER`, `SMTP_PASS`, `MAIL_TO` (obrigatórias pro e-mail), `MAIL_CC` (lista separada por vírgula), `SMTP_HOST`/`SMTP_PORT`/`SMTP_SECURE` (padrão Gmail 465). Rastreio da Meta: `META_PIXEL_ID` (id do dataset/pixel "Revolute Editora", público) e `META_CAPI_TOKEN` (token do dataset gerado no Gerenciador de Eventos; segredo, só no Railway), opcional `META_TEST_EVENT_CODE` (aba "Eventos de teste": manda o Lead como teste). Sem `META_PIXEL_ID` a página sai sem pixel; sem `META_CAPI_TOKEN` o Lead vai só pelo Pixel. `trust proxy` está ligado porque o Railway termina o SSL na borda. Não remover.

## Regras do projeto
- Mobile-first (390px). A maior parte do tráfego vem de Instagram e WhatsApp.
- Não trocar logo nem identidade visual (`Assets/Marca`). Mexer só em layout, CSS e UX.
- Toda mudança visual ou de fluxo é validada **em produção** com Playwright (home + modal + /bio, mobile e desktop) antes de dizer "pronto".
- Antes de editar, rode `git fetch && git status`. O repo é pequeno, mas pode ter push de outra máquina.
- Commits em português, no imperativo, descrevendo o efeito ("Reduz distância do topo na /bio…").
