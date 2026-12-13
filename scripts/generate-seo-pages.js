import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { services } from '../server/services.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const distPath = resolve(root, 'dist')
const siteUrl = 'https://craftoza-web-dxim.vercel.app'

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
  const store = services.find((service) => service.slug === 'ecommerce-store')
  const storePackage = store.packages.find((item) => typeof item.price === 'number')
  const serviceLinks = services.map((service) => (
    `<li><a href="/services/${escapeHtml(service.slug)}">${escapeHtml(service.title)}</a> — ${escapeHtml(service.summary)}</li>`
  )).join('')

  return `<main>
    <section>
      <img src="/logo.png" alt="Craftoza logo, AI-powered web agency" width="180" height="78" />
      <h1>Build a Digital Store, Website &amp; Apps with Craftoza</h1>
      <p>Craftoza helps businesses plan and build e-commerce stores, business websites, web apps, and mobile apps. Choose a service around your products, customers, and goals.</p>
      <p><a href="/services/ecommerce-store">Explore digital store development</a> or <a href="/#contact">request a project quote</a>.</p>
    </section>
    <section>
      <h2>Build a Digital Store with Shopify or WooCommerce</h2>
      <p>Launch a mobile-first online store with product pages, payment and shipping setup, and a platform suited to your requirements. The listed ${escapeHtml(storePackage.name)} package starts at ₹${storePackage.price.toLocaleString('en-IN')} and includes up to 25 products on Shopify. Larger catalogs and custom integrations are scoped separately.</p>
      <p><a href="/services/ecommerce-store">See e-commerce store features and pricing</a>.</p>
    </section>
    <section>
      <h2>Explore Craftoza services</h2>
      <ul>${serviceLinks}</ul>
    </section>
  </main>`
}

function renderServiceContent(service) {
  const canonicalUrl = `${siteUrl}/services/${service.slug}`
  const title = service.slug === 'ecommerce-store'
    ? 'Build a Digital Store | E-Commerce Services | Craftoza'
    : `${service.title} Services | Craftoza`
  const heading = service.slug === 'ecommerce-store' ? 'Build a Digital Store with Craftoza' : service.title
  const startingPrice = service.startingPrice === null
    ? 'Quote based on project scope'
    : `Starting at ₹${service.startingPrice.toLocaleString('en-IN')} per ${service.priceUnit}`
  const description = service.slug === 'ecommerce-store'
    ? 'Build a digital store with Shopify or WooCommerce. Get a mobile-first storefront, product setup, and payment and shipping configuration from Craftoza.'
    : `${service.summary} ${service.startingPrice === null ? 'Request a tailored quote.' : `Starting at ₹${service.startingPrice.toLocaleString('en-IN')}.`}`.slice(0, 160)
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
  title: 'Craftoza | Build a Digital Store, Website & Apps',
  description: 'Build a digital store with Craftoza: Shopify and WooCommerce e-commerce, business websites, and custom apps. Store packages start at ₹14,999.',
  url: `${siteUrl}/`,
  structuredData: {
    '@context': 'https://schema.org',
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
  content: renderHomeContent(),
})
await writeFile(resolve(distPath, 'index.html'), homePage)

for (const service of services) {
  const directory = resolve(distPath, 'services', service.slug)
  await mkdir(directory, { recursive: true })
  const page = applyPageMetadata(template, renderServiceContent(service))
  await writeFile(resolve(directory, 'index.html'), page)
}

console.log(`Generated SEO landing pages for ${services.length} Craftoza services.`)
