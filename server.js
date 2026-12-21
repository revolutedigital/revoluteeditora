'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const nodemailer = require('nodemailer');

const { montarEventoLead, enviarEvento } = require('./meta');
const { carregarCatalogo, validarPedido, textoDoPedido } = require('./catalogo-pedido');

const app = express();
const PORT = process.env.PORT || 3000;

// Railway (e a maioria dos PaaS) termina o SSL na borda e repassa pro app
// por HTTP interno — sem isso, req.protocol sempre voltaria "http", errando
// o canonical/OG em produção mesmo com o site servido via HTTPS.
app.set('trust proxy', true);

// Domínios genéricos de hosting (ex: Railway) não devem ser indexados pelo
// Google — evita conteúdo duplicado quando o site migrar pro domínio final.
// A checagem é por host da requisição, então liga/desliga sozinha na migração.
function isTemporaryHost(hostname) {
  return /\.railway\.app$/.test(hostname);
}

// www.editorarevolute.com.br e editorarevolute.com.br respondem os dois,
// então sem isso o Google via as duas versões como páginas duplicadas
// (cada uma se autodeclarando canônica). Domínio sem "www" é a versão
// oficial (decisão do Igor) — "www" só redireciona (301) pra ela.
app.use((req, res, next) => {
  if (req.hostname === 'www.editorarevolute.com.br') {
    res.redirect(301, `${req.protocol}://editorarevolute.com.br${req.originalUrl}`);
    return;
  }
  next();
});

const indexTemplate = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const bioTemplate = fs.readFileSync(path.join(__dirname, 'bio.html'), 'utf8');
const privacidadeTemplate = fs.readFileSync(path.join(__dirname, 'privacidade.html'), 'utf8');
const catalogoTemplate = fs.readFileSync(path.join(__dirname, 'catalogo.html'), 'utf8');
const publiqueTemplate = fs.readFileSync(path.join(__dirname, 'publique.html'), 'utf8');

// Muda a cada deploy (o processo reinicia no Railway), então vira query
// string nos links de CSS/JS (?v=...) — invalida cache da Cloudflare e do
// navegador automaticamente a cada atualização, sem precisar de purge manual.
const ASSET_VERSION = Date.now();

// Pixel da Meta: o id (público) vem do Railway. A fila do fbq (init, PageView, Lead) existe desde o início, mas o
// fbevents.js (~210 KB, ~290 ms de CPU no celular) só baixa depois do load/ocioso ou na primeira interação.
// sem ele a página sai sem pixel, e o envio server-side também fica desligado.
const META_PIXEL_ID = /^\d{10,20}$/.test(process.env.META_PIXEL_ID || '') ? process.env.META_PIXEL_ID : null;
const META_CAPI_TOKEN = process.env.META_CAPI_TOKEN || null;
const META_TEST_EVENT_CODE = process.env.META_TEST_EVENT_CODE || null;
const metaPixelSnippet = META_PIXEL_ID
  ? `<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];function l(){if(l.d)return;l.d=1;t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}f.addEventListener('load',function(){f.requestIdleCallback?f.requestIdleCallback(l,{timeout:2500}):setTimeout(l,1500)});['pointerdown','keydown','touchstart'].forEach(function(x){f.addEventListener(x,l,{once:!0,passive:!0})})}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_PIXEL_ID}');fbq('track','PageView');</script>\n<noscript><img height="1" width="1" style="display:none" alt="" src="https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1"></noscript>`
  : '';
if (!META_PIXEL_ID) console.warn('[meta] META_PIXEL_ID não configurado — página sem Pixel e sem Conversions API.');
else if (!META_CAPI_TOKEN) console.warn('[meta] META_CAPI_TOKEN não configurado — Lead só pelo Pixel (sem Conversions API).');

function renderTemplate(template, req) {
  const siteUrl = `${req.protocol}://${req.get('host')}`;
  const indexable = !isTemporaryHost(req.hostname);
  const robotsContent = indexable ? 'index, follow' : 'noindex, nofollow';
  return template
    .replace(/{{SITE_URL}}/g, siteUrl)
    .replace(/{{ROBOTS_CONTENT}}/g, robotsContent)
    .replace(/{{META_PIXEL}}/g, metaPixelSnippet)
    .replace(/{{ASSET_VERSION}}/g, ASSET_VERSION);
}

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_SECURE = process.env.SMTP_SECURE
  ? process.env.SMTP_SECURE === 'true'
  : SMTP_PORT === 465;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const MAIL_TO = process.env.MAIL_TO;
const MAIL_CC = (process.env.MAIL_CC || '')
  .split(',')
  .map((address) => address.trim())
  .filter(Boolean);

const mailerReady = Boolean(SMTP_USER && SMTP_PASS && MAIL_TO);
const transporter = mailerReady
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_SECURE,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    })
  : null;

if (!mailerReady) {
  console.warn(
    '[contato] SMTP_USER, SMTP_PASS ou MAIL_TO não configurados — envio de e-mail desativado até as variáveis de ambiente serem definidas no Railway.'
  );
}

app.use(express.json());

app.get(['/', '/index.html'], (req, res) => {
  res.type('html').send(renderTemplate(indexTemplate, req));
});

// Página de links (cartão de visita digital) — não entra no sitemap.xml de
// propósito: é uma página de utilidade, não conteúdo pra competir em busca.
app.get(['/bio', '/bio.html'], (req, res) => {
  res.type('html').send(renderTemplate(bioTemplate, req));
});

// Política de privacidade: é a página que o modal do site e o formulário de anúncios da Meta apontam.
// Oferta pra autor com texto pronto (a home fala com lojista).
app.get(['/publique', '/publique.html'], (req, res) => {
  res.type('html').send(renderTemplate(publiqueTemplate, req));
});

app.get(['/privacidade', '/privacidade.html'], (req, res) => {
  res.type('html').send(renderTemplate(privacidadeTemplate, req));
});

// Catálogo de torres de livros (B2B, com preço de repasse): só quem recebe o link. Fora do sitemap e com noindex em
// três camadas (meta, cabeçalho e robots.txt).
app.get(['/catalogo', '/catalogo.html', '/catalogo/:cliente'], (req, res) => {
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.type('html').send(renderTemplate(catalogoTemplate, req));
});

app.get('/robots.txt', (req, res) => {
  const siteUrl = `${req.protocol}://${req.get('host')}`;
  const body = isTemporaryHost(req.hostname)
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\nDisallow: /catalogo\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
  res.type('text/plain').send(body);
});

app.get('/sitemap.xml', (req, res) => {
  if (isTemporaryHost(req.hostname)) {
    res.status(404).end();
    return;
  }
  const siteUrl = `${req.protocol}://${req.get('host')}`;
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url>',
    `    <loc>${siteUrl}/</loc>`,
    '    <changefreq>weekly</changefreq>',
    '    <priority>1.0</priority>',
    '  </url>',
    '  <url>',
    `    <loc>${siteUrl}/publique</loc>`,
    '    <changefreq>monthly</changefreq>',
    '    <priority>0.8</priority>',
    '  </url>',
    '  <url>',
    `    <loc>${siteUrl}/privacidade</loc>`,
    '    <changefreq>yearly</changefreq>',
    '    <priority>0.2</priority>',
    '  </url>',
    '</urlset>',
  ].join('\n');
  res.type('application/xml').send(body);
});

// Assets/ (capas, fontes, logos) quase nunca muda depois de publicado —
// cache longo direto no navegador ajuda LCP em visitas repetidas.
app.use(['/Assets/Mairinque-088209', '/catalogo-mairinque.json'], (_req, res, next) => {
  res.set('X-Robots-Tag', 'noindex, nofollow');
  next();
});
app.use('/Assets', express.static(path.join(__dirname, 'Assets'), { maxAge: '7d', immutable: true }));

// index:false porque a home já tem rota própria acima (com canonical/robots
// dinâmicos); sem isso o static tentaria servir o index.html cru pra "/".
// maxAge curto aqui (CSS/JS mudam com mais frequência que os Assets acima).
app.use(express.static(path.join(__dirname), { extensions: ['html'], index: false, maxAge: '1h' }));

const texto = (valor, max = 200) => String(valor || '').trim().slice(0, max);

// Quem preencheu o formulário: lojista (home) ou autor (/publique). Valor fora da lista vira "publicar", que era o
// único formulário antes da separação. O rótulo vai no assunto do e-mail e no content_name do Lead da Meta.
const INTERESSES = {
  revenda: { assunto: 'Revenda (lojista)', descricao: 'pedido de catálogo de revenda', evento: 'Revenda' },
  publicar: { assunto: 'Publicação (autor)', descricao: 'interesse em publicar um livro', evento: 'Publicação' },
};
const interesseDoLead = (valor) => (Object.hasOwn(INTERESSES, valor) ? INTERESSES[valor] : INTERESSES.publicar);
const OPCOES_UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid'];

function origemDoLead(corpo) {
  const ultimo = corpo?.utm && typeof corpo.utm === 'object' ? corpo.utm : {};
  const primeiro = corpo?.utmFirst && typeof corpo.utmFirst === 'object' ? corpo.utmFirst : {};
  const linhas = (rotulo, valores) => {
    const itens = OPCOES_UTM.filter((chave) => texto(valores[chave])).map((chave) => `${chave}=${texto(valores[chave])}`);
    return itens.length ? `${rotulo}: ${itens.join(' · ')}` : null;
  };
  return [
    linhas('Último toque', ultimo),
    linhas('Primeiro toque', primeiro),
    texto(corpo?.referrer) ? `Referrer: ${texto(corpo.referrer)}` : null,
  ].filter(Boolean);
}

app.post('/api/contato', async (req, res) => {
  const nome = texto(req.body?.nome, 120);
  const email = texto(req.body?.email, 160);
  const telefone = texto(req.body?.telefone, 40);
  const loja = texto(req.body?.loja, 120);
  const interesse = interesseDoLead(req.body?.interesse);

  if (!nome || !email || !telefone) {
    res.status(400).json({ ok: false, error: 'Preencha nome, e-mail e telefone.' });
    return;
  }
  const capiLigada = Boolean(META_PIXEL_ID && META_CAPI_TOKEN);
  if (!mailerReady && !capiLigada) {
    res.status(503).json({ ok: false, error: 'Envio de e-mail não configurado no servidor.' });
    return;
  }

  // As duas saídas são independentes: e-mail fora do ar não pode perder o evento da Meta, e vice-versa.
  const [email_, meta] = await Promise.all([enviarEmail({ nome, email, telefone, loja, interesse, origem: origemDoLead(req.body) }), enviarLeadParaMeta(req, { nome, email, telefone, interesse })]);
  if (!email_.ok && !meta.ok) {
    res.status(502).json({ ok: false, error: 'Falha ao registrar o contato.', email: email_.ok, meta: meta.ok });
    return;
  }
  res.json({ ok: true, email: email_.ok, meta: meta.ok });
});

// Pedido do catálogo: o navegador manda ids e quantidades; preço, nome e total são recalculados aqui. O WhatsApp é o
// canal principal e já foi aberto pelo navegador; esta rota confere o pedido e manda a cópia por e-mail.
let catalogo = null;
try {
  catalogo = carregarCatalogo();
} catch (error) {
  console.error('[catalogo] catalogo-dados.json ou catalogo-clientes.json inválido — pedidos do catálogo desativados:', error.message);
}
const pedidosPorIp = new Map();
const LIMITE_PEDIDOS_POR_HORA = 20;

function dentroDoLimite(ip) {
  const agora = Date.now();
  const recentes = (pedidosPorIp.get(ip) || []).filter((momento) => agora - momento < 3600 * 1000);
  recentes.push(agora);
  pedidosPorIp.set(ip, recentes);
  return recentes.length <= LIMITE_PEDIDOS_POR_HORA;
}

app.post('/api/pedido-catalogo', async (req, res) => {
  if (!catalogo) {
    res.status(503).json({ ok: false, error: 'Catálogo indisponível.' });
    return;
  }
  if (!dentroDoLimite(req.get('cf-connecting-ip') || req.ip)) {
    res.status(429).json({ ok: false, error: 'Muitos pedidos em pouco tempo. Tente de novo mais tarde.' });
    return;
  }
  const pedido = validarPedido(req.body, catalogo);
  if (!pedido.ok) {
    res.status(400).json({ ok: false, error: pedido.erro });
    return;
  }
  const corpo = textoDoPedido(pedido, catalogo);
  if (!mailerReady) {
    console.warn('[catalogo] pedido válido recebido, mas o e-mail não está configurado');
    res.json({ ok: true, email: false, total: pedido.total });
    return;
  }
  try {
    await transporter.sendMail({
      from: `"Catálogo Torres de Livros" <${SMTP_USER}>`,
      to: MAIL_TO,
      cc: MAIL_CC.length ? MAIL_CC : undefined,
      replyTo: pedido.contato.email || undefined,
      subject: `Pedido do catálogo — ${pedido.contato.loja || pedido.contato.nome} (${pedido.unidades} un.)`,
      text: corpo,
    });
    res.json({ ok: true, email: true, total: pedido.total });
  } catch (error) {
    console.error('[catalogo] falha ao enviar e-mail do pedido:', error);
    res.status(502).json({ ok: false, error: 'Não foi possível registrar o pedido por e-mail.' });
  }
});

async function enviarEmail({ nome, email, telefone, loja, interesse, origem }) {
  if (!mailerReady) return { ok: false };
  try {
    await transporter.sendMail({
      from: `"Site Editora Revolute" <${SMTP_USER}>`,
      to: MAIL_TO,
      cc: MAIL_CC.length ? MAIL_CC : undefined,
      replyTo: email,
      subject: `Novo contato — ${interesse.assunto} — Editora Revolute`,
      text: [
        `Novo contato pelo site da Editora Revolute: ${interesse.descricao}.`,
        '',
        `Nome: ${nome}`,
        ...(loja ? [`Loja: ${loja}`] : []),
        `E-mail: ${email}`,
        `Telefone: ${telefone}`,
        ...(origem.length ? ['', 'Origem do clique:', ...origem] : []),
      ].join('\n'),
      html: `
        <p>Novo contato pelo site da Editora Revolute: ${escapeHtml(interesse.descricao)}.</p>
        <ul>
          <li><strong>Nome:</strong> ${escapeHtml(nome)}</li>
          ${loja ? `<li><strong>Loja:</strong> ${escapeHtml(loja)}</li>` : ''}
          <li><strong>E-mail:</strong> ${escapeHtml(email)}</li>
          <li><strong>Telefone:</strong> ${escapeHtml(telefone)}</li>
        </ul>
        ${origem.length ? `<p><strong>Origem do clique:</strong></p><ul>${origem.map((linha) => `<li>${escapeHtml(linha)}</li>`).join('')}</ul>` : ''}
      `,
    });
    return { ok: true };
  } catch (error) {
    console.error('[contato] falha ao enviar e-mail:', error);
    return { ok: false };
  }
}

// Lead na Conversions API, com o mesmo event_id do Pixel do navegador (a Meta conta um só).
async function enviarLeadParaMeta(req, { nome, email, telefone, interesse }) {
  if (!META_PIXEL_ID || !META_CAPI_TOKEN) return { ok: false };
  const siteUrl = `${req.protocol}://${req.get('host')}/`;
  const evento = montarEventoLead({
    eventId: req.body?.eventId,
    agora: new Date(),
    urlPadrao: siteUrl,
    sourceUrl: req.body?.sourceUrl,
    nome,
    email,
    telefone,
    fbp: req.body?.fbp,
    fbc: req.body?.fbc,
    ip: req.get('cf-connecting-ip') || req.ip,
    userAgent: req.get('user-agent'),
    contentName: interesse.evento,
  });
  const retorno = await enviarEvento({ pixelId: META_PIXEL_ID, token: META_CAPI_TOKEN, testEventCode: META_TEST_EVENT_CODE }, evento);
  // Sem dado pessoal no log: só o id do evento e o resultado.
  if (retorno.ok) console.log('[meta] Lead enviado', { eventId: evento.event_id, teste: Boolean(META_TEST_EVENT_CODE) });
  else console.error('[meta] Lead não enviado', { eventId: evento.event_id, status: retorno.status, erro: retorno.erro, passageira: retorno.passageira });
  return retorno;
}

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

app.listen(PORT, () => {
  console.log(`Editora Revolute LP rodando na porta ${PORT}`);
});
