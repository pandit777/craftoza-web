import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { services } from '../server/services.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const distPath = resolve(root, 'dist')
const siteUrl = 'https://craftoza-web-dxim.vercel.app'
const homeTitle = 'Craftoza | Web Development, Video Editing & Android App Development'
const homeDescription = 'Craftoza offers web development, Android app development, and video editing. Explore services and request a project quote.'
const posterStudioTitle = 'Poster & Invitation Templates | Craftoza'
const posterStudioDescription = 'Explore wedding invitation, school poster, and event design templates. Preview your photo privately and contact Craftoza for a custom print design.'
const aiChatFaqQuestion = 'Does Craftoza have an AI chat assistant?'
const aiChatFaqAnswer = 'Yes. The Craftoza website includes an AI chat assistant for questions about Craftoza services, listed starting prices, project estimates, and poster or invitation design ideas. It supports English, Hindi, and Hinglish. Poster templates are demos; uploaded photos stay on your device, and the AI does not generate final artwork.'

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function replaceRequired(html, pattern, replacement, description) {
  if (!pattern.test(html)) throw new Error(`Could not find ${description} in the Vite HTML template.`)
  return html.replace(pattern, replacement)
}

function applyPageMetadata(template, { title, description, url, structuredData, content }) {
  let html = replaceRequired(template, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`, 'the title')
  html = replaceRequired(
    html,
    /<meta name="description"[^>]*\/>/,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    'the description metadata',
  )
  html = replaceRequired(
    html,
    /<link rel="canonical"[^>]*\/>/,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    'the canonical URL',
  )

  const metadata = [
    [/<meta property="og:title"[^>]*\/>/, `<meta property="og:title" content="${escapeHtml(title)}" />`, 'Open Graph title'],
    [/<meta property="og:description"[^>]*\/>/, `<meta property="og:description" content="${escapeHtml(description)}" />`, 'Open Graph description'],
    [/<meta property="og:url"[^>]*\/>/, `<meta property="og:url" content="${escapeHtml(url)}" />`, 'Open Graph URL'],
    [/<meta name="twitter:title"[^>]*\/>/, `<meta name="twitter:title" content="${escapeHtml(title)}" />`, 'Twitter title'],
    [/<meta name="twitter:description"[^>]*\/>/, `<meta name="twitter:description" content="${escapeHtml(description)}" />`, 'Twitter description'],
  ]
  for (const [pattern, replacement, label] of metadata) {
    html = replaceRequired(html, pattern, replacement, label)
  }

  html = replaceRequired(
    html,
    /<script id="craftoza-structured-data" type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script id="craftoza-structured-data" type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, '\\u003c')}</script>`,
    'the structured data script',
  )
  return replaceRequired(html, /<div id="root"><\/div>/, `<div id="root">${content}</div>`, 'the app root')
}

function renderHomeContent() {
  const serviceLinks = services.map((service) => (
    `<li><a href="/services/${escapeHtml(service.slug)}">${escapeHtml(service.seoHeading || `${service.title} Services`)}</a> — ${escapeHtml(service.summary)}</li>`
  )).join('')

  return `<main>
    <section>
      <img src="/logo.png" alt="Craftoza logo, AI-powered web agency" width="180" height="78" />
      <h1>Web Development, Android Apps &amp; Video Editing for Growing Brands</h1>
      <p>Craftoza offers web development, Android app development, and video editing for businesses. Explore each service and request a project quote.</p>
      <p><a href="/#services">Explore our services</a> or <a href="/#contact">request a project quote</a>.</p>
    </section>
    <section id="ai-chat">
      <h2>${escapeHtml(aiChatFaqQuestion)}</h2>
      <p>${escapeHtml(aiChatFaqAnswer)}</p>
      <p><a href="${siteUrl}/#ai-assistant">Open Craftoza AI chat</a></p>
    </section>
    <section>
      <h2>Explore Craftoza services</h2>
      <ul>${serviceLinks}</ul>
    </section>
    <section>
      <h2>Poster and invitation design templates</h2>
      <p><a href="/poster-studio">Explore wedding card, school poster, and event templates</a>.</p>
    </section>
  </main>`
}

function renderPosterStudioContent() {
  const url = `${siteUrl}/poster-studio`
  const categories = [
    'Wedding invitation designs',
    'School admission posters',
    'Event and promotional posters',
    'Craftoza brand and services poster',
  ]
  const categoryLinks = categories.map((category) => `<li>${escapeHtml(category)}</li>`).join('')
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: posterStudioTitle,
    description: posterStudioDescription,
    url,
    isPartOf: {
      '@type': 'WebSite',
      name: 'Craftoza',
      url: `${siteUrl}/`,
    },
  }
  const content = `<main>
    <p><a href="/">Craftoza home</a> / Poster studio</p>
    <section>
      <h1>Wedding, school, event &amp; Craftoza brand posters</h1>
      <p>Browse ready-made wedding, school and event designs, plus a Craftoza brand poster featuring our logo, services, email and WhatsApp contact. Upload a photo for a private on-device preview, then contact our team to customize your print design.</p>
      <ul>${categoryLinks}</ul>
      <p>The photo preview stays on your device. Final artwork is discussed and customized with our team.</p>
      <p><a href="/">Back to Craftoza home</a></p>
    </section>
  </main>`
  return { title: posterStudioTitle, description: posterStudioDescription, url, structuredData, content }
}

function renderServiceContent(service) {
  const canonicalUrl = `${siteUrl}/services/${service.slug}`
  const title = service.seoTitle || `${service.title} Services | Craftoza`
  const heading = service.seoHeading || service.title
  const startingPrice = service.startingPrice === null
    ? 'Quote based on project scope'
    : `Starting at ₹${service.startingPrice.toLocaleString('en-IN')} per ${service.priceUnit}`
  const description = service.seoDescription
    || `${service.summary} ${service.startingPrice === null ? 'Request a tailored quote.' : `Starting at ₹${service.startingPrice.toLocaleString('en-IN')}.`}`.slice(0, 160)
  const packages = service.packages.map((item) => (
    `<li><strong>${escapeHtml(item.name)}</strong>: ${item.price === null ? 'Quote based on scope' : `₹${item.price.toLocaleString('en-IN')}`} — ${escapeHtml(item.detail)}</li>`
  )).join('')
  const features = service.features.map((feature) => `<li>${escapeHtml(feature)}</li>`).join('')
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.title,
    description,
    provider: {
      '@type': 'Organization',
      name: 'Craftoza',
      url: `${siteUrl}/`,
    },
    url: canonicalUrl,
    ...(service.startingPrice !== null && {
      offers: {
        '@type': 'Offer',
        price: service.startingPrice,
        priceCurrency: 'INR',
        url: canonicalUrl,
      },
    }),
  }

  const content = `<main>
    <p><a href="/">Craftoza home</a> / ${escapeHtml(service.title)}</p>
    <section>
      <p>${escapeHtml(service.category)}</p>
      <h1>${escapeHtml(heading)}</h1>
      <p>${escapeHtml(service.summary)}</p>
      <p>${escapeHtml(service.description)}</p>
      <p><strong>${escapeHtml(startingPrice)}</strong></p>
      <p><a href="/?service=${encodeURIComponent(service.slug)}#contact">Discuss your project with Craftoza</a></p>
    </section>
    <section>
      <h2>What's included</h2>
      <ul>${features}</ul>
    </section>
    <section>
      <h2>Packages and pricing</h2>
      <ul>${packages}</ul>
      <p>Final scope, deliverables, and pricing are confirmed with you before work begins.</p>
    </section>
    <p><a href="/#services">Explore all Craftoza services</a></p>
  </main>`

  return { title, description, url: canonicalUrl, structuredData, content }
}

const template = await readFile(resolve(distPath, 'index.html'), 'utf8')
const homePage = applyPageMetadata(template, {
  title: homeTitle,
  description: homeDescription,
  url: `${siteUrl}/`,
  structuredData: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'Craftoza',
        url: `${siteUrl}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${siteUrl}/logo.png`,
          width: 951,
          height: 412,
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: [{
          '@type': 'Question',
          name: aiChatFaqQuestion,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `${aiChatFaqAnswer} Open the chat at ${siteUrl}/#ai-assistant.`,
          },
        }],
      },
    ],
  },
  content: renderHomeContent(),
})
await writeFile(resolve(distPath, 'index.html'), homePage)

for (const service of services) {
  const directory = resolve(distPath, 'services', service.slug)
  await mkdir(directory, { recursive: true })
  const page = applyPageMetadata(template, renderServiceContent(service))
  await writeFile(resolve(directory, 'index.html'), page)
}

const posterStudioDirectory = resolve(distPath, 'poster-studio')
await mkdir(posterStudioDirectory, { recursive: true })
const posterStudioPage = applyPageMetadata(template, renderPosterStudioContent())
await writeFile(resolve(posterStudioDirectory, 'index.html'), posterStudioPage)

const serviceSitemapEntries = services.map((service) => (
  `  <url>\n    <loc>${siteUrl}/services/${escapeHtml(service.slug)}</loc>\n  </url>`
)).join('\n')
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${siteUrl}/</loc>
    <image:image>
      <image:loc>${siteUrl}/logo.png</image:loc>
      <image:title>Craftoza logo</image:title>
      <image:caption>Craftoza, AI-powered web agency</image:caption>
    </image:image>
  </url>
  <url>
    <loc>${siteUrl}/poster-studio</loc>
  </url>
${serviceSitemapEntries}
</urlset>`
await writeFile(resolve(distPath, 'sitemap.xml'), sitemap)

console.log(`Generated SEO landing pages for ${services.length} Craftoza services and the poster studio.`)
