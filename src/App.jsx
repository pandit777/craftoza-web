import { useEffect, useLayoutEffect, useState } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  AlertTriangle,
  BarChart3,
  Check,
  ChevronDown,
  Code2,
  Film,
  GraduationCap,
  Globe,
  Heart,
  Image,
  Layers3,
  LoaderCircle,
  Menu,
  Megaphone,
  MessageCircle,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Smartphone,
  Timer,
  Upload,
  X,
  Zap,
} from 'lucide-react'
import { apiRequest } from './api.js'
import Assistant from './Assistant.jsx'
import { supportEmail, supportWhatsAppDisplayNumber, supportWhatsAppUrl } from './contact-details.js'
import { services as serviceCatalog } from '../server/services.js'
import { portfolioProjects as projects } from '../server/portfolio.js'

const emptyFormValues = {
  name: '',
  phone: '',
  service: '',
  details: '',
}

const navLinks = [
  ['Services', '#services'],
  ['Templates', '#poster-studio'],
  ['Why Us', '#why-us'],
  ['Process', '#process'],
  ['Portfolio', '#portfolio'],
  ['Pricing', '#pricing'],
]

const platforms = [
  { label: 'Shopify', icon: ShoppingBag },
  { label: 'WordPress', icon: Globe },
  { label: 'Wix', icon: Layers3 },
  { label: 'React & Next.js', icon: Code2 },
  { label: 'Tailwind CSS', icon: Palette },
]

const serviceIcons = { BarChart3, Code2, Film, Layers3, Megaphone, Palette, ShieldCheck, ShoppingBag, Smartphone, Store, Zap }
const projectIcons = { Layers3, ShoppingBag }

const advantages = [
  {
    icon: Timer,
    title: 'AI-accelerated speed',
    description:
      'Smart workflows help us move from idea to launch in as little as 5–10 days, without cutting corners.',
    note: 'Less waiting, more momentum',
  },
  {
    icon: Layers3,
    title: 'All-in-one flexibility',
    description:
      'Choose a no-code store or a fully custom application. We match the technology to your goals.',
    note: 'The right tools for your idea',
  },
  {
    icon: ShieldCheck,
    title: 'Mobile-first & SEO-ready',
    description:
      'Fast, responsive experiences with the essential on-page SEO foundations built in from day one.',
    note: 'Made for people and search',
  },
]

const steps = [
  {
    number: '01',
    title: 'Free consultation',
    description: 'We learn about your goals, audience, timeline, and budget.',
  },
  {
    number: '02',
    title: 'UI/UX design',
    description: 'You get a clear, thoughtful design direction before we build.',
  },
  {
    number: '03',
    title: 'Fast AI-powered build',
    description: 'We bring it to life with modern tools and careful craftsmanship.',
  },
  {
    number: '04',
    title: 'Launch & support',
    description: 'Go live with confidence, then keep growing with our support.',
  },
]

const plans = [
  {
    name: 'Web Development',
    detail: 'Business website starter pricing; e-commerce is priced by platform and scope.',
    price: '₹7,999',
    platform: 'Websites & E-commerce',
    service: 'web-development',
    features: [
      'Business website up to 5 pages',
      'Education websites and LMS by scope',
      'Shopify e-commerce from ₹35,000+',
      'Custom e-commerce from ₹75,000+',
      'Responsive redesigns',
      'Launch guidance',
    ],
  },
  {
    name: 'Android App Development',
    detail: 'Custom Android apps for businesses and customers.',
    price: '₹25,000',
    platform: 'Android Mobile Apps',
    service: 'android-app-development',
    popular: true,
    features: [
      'Custom app UI and navigation',
      'Login, payments, and notifications',
      'Admin dashboard and API integrations',
      'Testing and Play Store launch support',
    ],
  },
  {
    name: 'Video Editing',
    detail: 'For scroll-stopping short-form and brand content.',
    price: formatPrice(serviceCatalog.find((service) => service.slug === 'video-editing').startingPrice),
    platform: 'Reels, YouTube & Ads',
    service: 'video-editing',
    features: [
      'Reels and YouTube edits',
      'Captions and motion polish',
      'Ad-ready exports',
      'Brand story editing',
      'One revision included',
    ],
  },
]

function SectionHeading({ eyebrow, title, highlight, description, centered = true }) {
  return (
    <div className={`section-heading ${centered ? 'text-center' : ''}`}>
      <span className="eyebrow">{eyebrow}</span>
      <h2>
        {title} {highlight && <span className="gradient-text">{highlight}</span>}
      </h2>
      {description && <p>{description}</p>}
    </div>
  )
}

function formatPrice(price) {
  return price === null
    ? 'Contact for quote'
    : `₹${new Intl.NumberFormat('en-IN').format(price)}`
}

function readInitialSelections() {
  const rawSelections = new URLSearchParams(window.location.search).get('selections')
  if (!rawSelections) return {}

  try {
    const selections = JSON.parse(rawSelections)
    if (!selections || typeof selections !== 'object' || Array.isArray(selections)) return {}
    return Object.fromEntries(Object.entries(selections).filter(([, value]) =>
      typeof value === 'string' || (Array.isArray(value) && value.every((item) => typeof item === 'string')),
    ))
  } catch {
    return {}
  }
}

function resolveSelections(groups, selected) {
  return Object.fromEntries(groups.reduce((entries, group) => {
    const value = selected[group.id] ?? group.defaultValue
    if (value !== undefined) entries.push([group.id, value])
    return entries
  }, []))
}

function describeSelections(service, selected) {
  return service.selectionGroups.flatMap((group) => {
    const value = selected[group.id]
    if (!value) return []
    const values = Array.isArray(value) ? value : [value]
    const labels = values
      .map((item) => group.options.find((option) => option.value === item)?.label)
      .filter(Boolean)
    return labels.length ? [`${group.label}: ${labels.join(', ')}`] : []
  })
}

const publicSiteUrl = 'https://craftoza-web-dxim.vercel.app'

function upsertMeta(attribute, key, content) {
  let meta = document.head.querySelector(`meta[${attribute}="${key}"]`)
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute(attribute, key)
    document.head.append(meta)
  }
  meta.setAttribute('content', content)
}

function updateSeoMetadata(service, isPosterStudioPage = false) {
  const title = isPosterStudioPage
    ? 'Poster & Invitation Templates | Craftoza'
    : service
    ? service.seoTitle || `${service.title} Services | Craftoza`
    : 'Craftoza | Web Development, Video Editing & Android App Development'
  const description = isPosterStudioPage
    ? 'Explore wedding invitation, school poster, and event design templates. Preview your photo privately and contact Craftoza for a custom print design.'
    : service
    ? service.seoDescription || `${service.summary}${service.startingPrice ? ` Starting at ₹${service.startingPrice.toLocaleString('en-IN')}.` : ' Request a tailored quote.'}`
    : 'Craftoza offers web development, video editing, and Android app development. Explore services and request a project quote.'
  const canonicalUrl = isPosterStudioPage
    ? `${publicSiteUrl}/poster-studio`
    : service
    ? `${publicSiteUrl}/services/${service.slug}`
    : `${publicSiteUrl}/`
  const shortDescription = description.length > 160
    ? `${description.slice(0, 157).trimEnd()}...`
    : description

  document.title = title
  upsertMeta('name', 'description', shortDescription)
  upsertMeta('property', 'og:title', title)
  upsertMeta('property', 'og:description', shortDescription)
  upsertMeta('property', 'og:url', canonicalUrl)
  upsertMeta('name', 'twitter:title', title)
  upsertMeta('name', 'twitter:description', shortDescription)

  let canonical = document.head.querySelector('link[rel="canonical"]')
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.rel = 'canonical'
    document.head.append(canonical)
  }
  canonical.href = canonicalUrl

  const structuredData = isPosterStudioPage
    ? {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description: shortDescription,
      url: canonicalUrl,
      isPartOf: {
        '@type': 'WebSite',
        name: 'Craftoza',
        url: `${publicSiteUrl}/`,
      },
    }
    : service
    ? {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: service.title,
      description: shortDescription,
      provider: {
        '@type': 'Organization',
        name: 'Craftoza',
        url: `${publicSiteUrl}/`,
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
    : {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          name: 'Craftoza',
          url: `${publicSiteUrl}/`,
          logo: {
            '@type': 'ImageObject',
            url: `${publicSiteUrl}/logo.png`,
            width: 951,
            height: 412,
          },
        },
        {
          '@type': 'FAQPage',
          mainEntity: [{
            '@type': 'Question',
            name: 'Does Craftoza have an AI chat assistant?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Yes. The Craftoza website includes an AI chat assistant for questions about Craftoza services, listed starting prices, project estimates, and poster or invitation design ideas. Poster templates are demos; uploaded photos stay on your device, and the AI does not generate final artwork. Open the chat at ${publicSiteUrl}/#ai-assistant.`,
            },
          }],
        },
      ],
    }

  const schemaScript = document.getElementById('craftoza-structured-data')
  if (schemaScript) schemaScript.textContent = JSON.stringify(structuredData)
}

function SelectionFields({ groups, value, onChange }) {
  return (
    <div className="selection-fields">
      {groups.map((group) => {
        const conditionSatisfied = group.requiredWhen
          && value[group.requiredWhen.groupId] === group.requiredWhen.value
        if (group.requiredWhen && !conditionSatisfied) return null
        const isRequired = group.required || conditionSatisfied

        return (
          <fieldset className="selection-group" key={group.id}>
            <legend>{group.label}{isRequired && <span>Required</span>}</legend>
            {group.description && <p>{group.description}</p>}
            <div className="selection-options">
              {group.options.map((option) => {
                const isMulti = group.type === 'multi'
                const checked = isMulti
                  ? (value[group.id] || []).includes(option.value)
                  : (value[group.id] ?? group.defaultValue) === option.value
                return (
                  <label className="selection-option" key={option.value}>
                    <input
                      checked={checked}
                      name={group.id}
                      onChange={(event) => onChange(group.id, option.value, event.target.checked, isMulti)}
                      required={!isMulti && isRequired}
                      type={isMulti ? 'checkbox' : 'radio'}
                      value={option.value}
                    />
                    <span>
                      <strong>{option.label}</strong>
                      {option.description && <small>{option.description}</small>}
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}

function ServiceDetailPage({ service, selections, onSelectionChange, services }) {
  const Icon = serviceIcons[service.icon] || Sparkles
  const resolvedSelections = resolveSelections(service.selectionGroups, selections)
  const selectionQuery = encodeURIComponent(JSON.stringify(resolvedSelections))
  const contactUrl = `/?service=${encodeURIComponent(service.slug)}&selections=${selectionQuery}#contact`

  return (
    <>
      <header className="site-header">
        <nav className="navbar page-container" aria-label="Main navigation">
          <a className="brand" href="/" aria-label="Craftoza home">
            <img src="/logo.png" alt="Craftoza logo" />
          </a>
          <a className="button button-primary nav-cta" href={contactUrl}>Get a Free Quote <ArrowUpRight size={16} /></a>
        </nav>
      </header>
      <main className="service-page">
        <div className="page-container">
          <a className="service-back-link" href="/#services"><ArrowDownRight size={15} /> All services</a>
          <section className="service-detail-hero">
            <div className="service-detail-copy">
              <span className="eyebrow">{service.category}</span>
              <h1>{service.seoHeading || service.title}<span className="gradient-text">Built around your goals.</span></h1>
              <p>{service.description}</p>
              <a className="button button-primary button-large" href={contactUrl}>Discuss your project <ArrowRight size={16} /></a>
            </div>
            <div className="service-detail-price">
              <span className="service-icon"><Icon size={22} /></span>
              <small>STARTING FROM</small>
              <strong>{formatPrice(service.startingPrice)}</strong>
              {service.startingPrice !== null && <span>per {service.priceUnit}</span>}
              <p>Final quote tailored to your requirements.</p>
            </div>
          </section>
          <section className="service-detail-section">
            <SectionHeading
              eyebrow="PLAN YOUR PROJECT"
              title="Tell us what"
              highlight="you need."
              description="Choose the closest options. We’ll use these details to prepare a more relevant project discussion."
            />
            <SelectionFields groups={service.selectionGroups} value={selections} onChange={onSelectionChange} />
          </section>
          <section className="service-detail-section">
            <SectionHeading
              eyebrow="WHAT'S INCLUDED"
              title="A clear path from"
              highlight="idea to launch."
              description="Every project is planned around your needs, with clear deliverables and a real team to support you."
            />
            <div className="service-feature-grid">
              {service.features.map((feature) => (
                <div className="service-feature" key={feature}><Check size={16} />{feature}</div>
              ))}
            </div>
          </section>
          <section className="service-detail-section">
            <SectionHeading
              eyebrow="PACKAGES & PRICING"
              title="A useful starting"
              highlight="point."
              description="These starting prices help you plan. We confirm the final scope and quote before any work begins."
            />
            <div className="service-package-grid">
              {service.packages.map((plan) => (
                <article className="service-package" key={plan.name}>
                  <h3>{plan.name}</h3>
                  <strong>{formatPrice(plan.price)}</strong>
                  <p>{plan.detail}</p>
                  <a className="text-link" href={contactUrl}>Ask about this package <ArrowRight size={14} /></a>
                </article>
              ))}
            </div>
            <p className="pricing-note payment-terms-note"><ShieldCheck size={15} /> Payment terms: 50% advance before work starts; the remaining 50% is due on completion, before final handover.</p>
          </section>
        </div>
      </main>
      <footer className="service-page-footer">
        <div className="page-container"><a href="/">Craftoza</a><span>Have a different idea?</span><a href="/#services">Explore all services <ArrowRight size={14} /></a></div>
      </footer>
      <Assistant services={services} whatsappUrl={supportWhatsAppUrl} />
    </>
  )
}

function DashboardPreview() {
  return (
    <div className="dashboard-wrap" aria-label="Preview of a custom analytics dashboard">
      <div className="dashboard-glow" />
      <div className="dashboard-card">
        <div className="dashboard-topbar">
          <div className="window-dots" aria-hidden="true"><i /><i /><i /></div>
          <span>craftoza.studio</span>
          <div className="live-pill"><span /> Live preview</div>
        </div>
        <div className="dashboard-body">
          <aside className="dashboard-sidebar" aria-hidden="true">
            <div className="sidebar-mark"><Layers3 size={17} /></div>
            <span className="sidebar-active"><BarChart3 size={16} /></span>
            <span><ShoppingBag size={16} /></span>
            <span><MessageCircle size={16} /></span>
            <span><Palette size={16} /></span>
          </aside>
          <div className="dashboard-content">
            <div className="dashboard-heading">
              <div>
                <span className="dash-kicker">MONDAY, OCTOBER 21</span>
                <h3>Your business, at a glance.</h3>
              </div>
              <div className="avatar-stack" aria-hidden="true"><span>C</span><span>+</span></div>
            </div>
            <div className="metric-grid">
              <div className="metric-card">
                <span>Revenue</span>
                <strong>₹2,48,560</strong>
                <small className="metric-up">↗ 18.6% <span>this month</span></small>
              </div>
              <div className="metric-card">
                <span>Orders</span>
                <strong>1,284</strong>
                <small className="metric-up">↗ 12.4% <span>this month</span></small>
              </div>
            </div>
            <div className="chart-card">
              <div className="chart-header"><span>Store performance</span><span>Last 7 days <ChevronDown size={13} /></span></div>
              <div className="chart-values"><strong>₹84,240</strong><small>+14.8% <span>vs last week</span></small></div>
              <div className="chart-area" aria-hidden="true">
                <div className="chart-lines"><i /><i /><i /><i /></div>
                <svg viewBox="0 0 520 126" preserveAspectRatio="none">
                  <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity=".35" /><stop offset="100%" stopColor="#06b6d4" stopOpacity="0" /></linearGradient></defs>
                  <path d="M0 105 C35 98 50 83 80 91 S125 71 155 79 S198 62 225 72 S270 47 300 58 S344 34 370 47 S415 23 440 34 S484 12 520 18 L520 126 L0 126Z" fill="url(#chartFill)" />
                  <path d="M0 105 C35 98 50 83 80 91 S125 71 155 79 S198 62 225 72 S270 47 300 58 S344 34 370 47 S415 23 440 34 S484 12 520 18" fill="none" stroke="#38bdf8" strokeWidth="3" />
                </svg>
              </div>
              <div className="chart-labels"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div>
            </div>
            <div className="dashboard-footer"><span><span className="online-dot" /> All systems looking good</span><span>Updated just now</span></div>
          </div>
        </div>
      </div>
      <div className="floating-note"><span className="note-icon"><Zap size={16} fill="currentColor" /></span><span><strong>Built for growth</strong><small>Every detail, working harder.</small></span></div>
      <div className="floating-counter"><span>↗</span><strong>3x</strong><small>faster to launch</small></div>
    </div>
  )
}

function ProjectArtwork({ project }) {
  const Icon = projectIcons[project.icon] || Globe
  return (
    <div className={`project-art ${project.className} ${project.livePreview ? 'project-art-live' : ''}`}>
      {project.livePreview ? (
        <div className="project-live-preview">
          <iframe
            src={project.href}
            title={`${project.name} live website preview`}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin"
            aria-hidden="true"
            tabIndex="-1"
          />
          <a
            className="project-live-preview-link"
            href={project.href}
            rel="noopener noreferrer"
            target="_blank"
            aria-label={`Open ${project.name} website in a new tab`}
          >
            <span>Click to explore {project.name} <ArrowUpRight size={14} /></span>
          </a>
        </div>
      ) : (
        <div className="art-browser">
          <div className="art-browser-bar"><span /><span /><span /><i>{project.domain}</i></div>
          <div className="art-canvas">
            <div className="showcase-preview">
              <span>{project.previewEyebrow}</span>
              <strong>{project.previewTitle}</strong>
              <p>{project.previewDescription}</p>
              <b>{project.previewAction} <ArrowRight size={11} /></b>
            </div>
            <div className="showcase-mark"><Icon size={34} strokeWidth={1.5} /></div>
          </div>
          <a
            className="project-live-preview-link"
            href={project.href}
            rel="noopener noreferrer"
            target="_blank"
            aria-label={`Open ${project.name} website in a new tab`}
          >
            <span>Visit {project.name} <ArrowUpRight size={14} /></span>
          </a>
        </div>
      )}
      {!project.livePreview && (
        <div className={`art-label ${project.previewStatus ? 'art-label-unavailable' : ''}`}>
          <span><Icon size={15} /> {project.previewStatus || project.artCaption}</span>
          <ArrowUpRight size={17} />
        </div>
      )}
    </div>
  )
}

const posterTemplates = [
  {
    id: 'wedding-royal',
    category: 'wedding',
    categoryLabel: 'Wedding invitation',
    label: 'Royal Floral',
    style: 'Floral · Gold foil look',
    tag: 'WEDDING',
    title: 'Aarav & Ananya',
    subtitle: 'Together with our families',
    detail: 'INVITE YOU TO CELEBRATE',
    date: '18 FEBRUARY · JAIPUR',
    icon: Heart,
  },
  {
    id: 'wedding-minimal',
    category: 'wedding',
    categoryLabel: 'Wedding invitation',
    label: 'Minimal Gold',
    style: 'Clean · Elegant typography',
    tag: 'THE WEDDING OF',
    title: 'Aarav & Ananya',
    subtitle: 'A beautiful beginning',
    detail: 'JOYFULLY INVITE YOU',
    date: '18 FEBRUARY · JAIPUR',
    icon: Heart,
  },
  {
    id: 'wedding-photo',
    category: 'wedding',
    categoryLabel: 'Wedding invitation',
    label: 'Modern Photo',
    style: 'Photo-led · Contemporary',
    tag: 'SAVE THE DATE',
    title: 'Aarav & Ananya',
    subtitle: 'Two hearts, one story',
    detail: 'JOIN OUR CELEBRATION',
    date: '18 FEBRUARY · JAIPUR',
    icon: Heart,
  },
  {
    id: 'wedding-signature',
    category: 'wedding',
    categoryLabel: 'Wedding invitation',
    label: 'Craftoza Signature',
    style: 'Burgundy · Gold arch',
    tag: 'CRAFT OZA ORIGINAL',
    title: 'Aarav & Ananya',
    subtitle: 'A beautiful beginning, a day to remember',
    detail: 'TOGETHER WITH THEIR FAMILIES',
    date: '18 FEBRUARY · JAIPUR',
    icon: Heart,
  },
  {
    id: 'school-bright',
    category: 'school',
    categoryLabel: 'School poster',
    label: 'Bright Admissions',
    style: 'Bold · High-visibility',
    tag: 'SCHOOL',
    title: 'A bright future starts here',
    subtitle: 'Admissions now open',
    detail: 'PLAY · LEARN · GROW',
    date: 'ENROLLMENTS 2026–27',
    icon: GraduationCap,
  },
  {
    id: 'school-playful',
    category: 'school',
    categoryLabel: 'School poster',
    label: 'Playful Learning',
    style: 'Fun · Friendly shapes',
    tag: 'COME LEARN WITH US',
    title: 'Big dreams start small',
    subtitle: 'Discover, create, grow',
    detail: 'ADMISSIONS OPEN',
    date: 'ENROLLMENTS 2026–27',
    icon: GraduationCap,
  },
  {
    id: 'school-classic',
    category: 'school',
    categoryLabel: 'School poster',
    label: 'Classic Academy',
    style: 'Classic · Premium',
    tag: 'ADMISSIONS 2026–27',
    title: 'A tradition of excellence',
    subtitle: 'Inspiring tomorrow, today',
    detail: 'ENROLLMENTS NOW OPEN',
    date: 'VISIT OUR CAMPUS',
    icon: GraduationCap,
  },
  {
    id: 'event-launch',
    category: 'event',
    categoryLabel: 'Event & celebration',
    label: 'Grand Opening',
    style: 'Bold · Launch-ready',
    tag: 'YOU’RE INVITED',
    title: 'Make it memorable',
    subtitle: 'Your moment, your story',
    detail: 'GRAND OPENING',
    date: 'SAVE THE DATE',
    icon: Sparkles,
  },
  {
    id: 'event-birthday',
    category: 'event',
    categoryLabel: 'Event & celebration',
    label: 'Birthday Bash',
    style: 'Playful · Colorful',
    tag: 'LET’S CELEBRATE',
    title: 'Make it memorable',
    subtitle: 'Your moment, your story',
    detail: 'A DAY FULL OF JOY',
    date: 'YOU’RE INVITED',
    icon: Sparkles,
  },
  {
    id: 'event-festival',
    category: 'event',
    categoryLabel: 'Event & celebration',
    label: 'Festival Offer',
    style: 'Vibrant · Promotional',
    tag: 'SPECIAL CELEBRATION',
    title: 'Make it memorable',
    subtitle: 'Your moment, your story',
    detail: 'CELEBRATE WITH US',
    date: 'LIMITED-TIME OFFER',
    icon: Sparkles,
  },
  {
    id: 'craftoza-brand',
    category: 'craftoza',
    categoryLabel: 'Craftoza brand poster',
    label: 'Our Brand & Services',
    style: 'Logo · Services · Contact',
    tag: 'CRAFTOZA',
    title: 'Make your brand stand out',
    subtitle: 'Web · Android · Video',
    detail: 'YOUR DIGITAL PARTNER',
    date: 'FREE CONSULTATION',
    icon: Megaphone,
  },
]

const posterCategories = [
  { id: 'wedding', label: 'Wedding', icon: Heart },
  { id: 'school', label: 'School', icon: GraduationCap },
  { id: 'event', label: 'Events', icon: Sparkles },
  { id: 'craftoza', label: 'Our brand', icon: Megaphone },
]

function SignatureWeddingPoster({ photoUrl = '' }) {
  return (
    <div className="signature-poster">
      <div className="signature-poster-frame">
        <div className="signature-poster-brand"><span>CRAFT<span>OZA</span></span><small>CREATIVE STUDIO</small></div>
        <span className="signature-poster-kicker">TOGETHER WITH THEIR FAMILIES</span>
        <span className="signature-poster-emblem" aria-hidden={photoUrl ? undefined : 'true'}>
          {photoUrl ? <img src={photoUrl} alt="Your photo in the wedding invitation design" /> : <Heart size={20} strokeWidth={1.4} />}
          <i /><i />
        </span>
        <span className="signature-poster-invite">JOYFULLY INVITE YOU TO CELEBRATE</span>
        <strong className="signature-poster-names"><span>Aarav</span><i>&amp;</i><span>Ananya</span></strong>
        <span className="signature-poster-message">A beautiful beginning, a day to remember</span>
        <div className="signature-poster-details">
          <span><small>FRIDAY</small><strong>18</strong><small>FEBRUARY</small></span>
          <i />
          <span><strong>JAIPUR</strong><small>RAJASTHAN, INDIA</small></span>
        </div>
        <span className="signature-poster-footer">THOUGHTFULLY DESIGNED BY CRAFTOZA</span>
      </div>
    </div>
  )
}

function CraftozaBrandPoster() {
  const inquiryUrl = `${supportWhatsAppUrl}?text=${encodeURIComponent('Hi Craftoza! I saw your brand poster and would like a free, no-obligation project consultation.')}`

  return (
    <div className="brand-promo-poster">
      <div className="brand-promo-poster-frame">
        <span className="brand-promo-eyebrow"><Sparkles size={12} /> YOUR NEXT BIG IDEA STARTS HERE</span>
        <img className="brand-promo-logo" src="/logo.png" alt="Craftoza logo" />
        <div className="brand-promo-headline"><span>DESIGN. BUILD. GROW.</span><strong>MAKE YOUR</strong><strong>BRAND STAND OUT.</strong></div>
        <p className="brand-promo-description">Digital products, stories and visuals built around your goals.</p>
        <div className="brand-promo-services" aria-label="Craftoza services">
          <span><i><Code2 size={15} /></i><strong>WEB DEVELOPMENT</strong><small>Websites · E-commerce</small></span>
          <span><i><Smartphone size={15} /></i><strong>ANDROID APP DEVELOPMENT</strong><small>Apps · Business solutions</small></span>
          <span><i><Film size={15} /></i><strong>VIDEO EDITING</strong><small>Reels · YouTube · Brand films</small></span>
        </div>
        <span className="brand-promo-offer"><Sparkles size={11} /> FREE, NO-OBLIGATION CONSULTATION</span>
        <a className="brand-promo-cta" href={inquiryUrl} rel="noreferrer" target="_blank"><MessageCircle size={14} /> LET’S TALK ABOUT YOUR IDEA <ArrowUpRight size={13} /></a>
        <div className="brand-promo-contact">
          <span>OR REACH US DIRECTLY</span>
          <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
          <a href={supportWhatsAppUrl} rel="noreferrer" target="_blank">WhatsApp · {supportWhatsAppDisplayNumber}</a>
        </div>
        <span className="brand-promo-footer">WEB · APPS · VIDEO · CRAFTOZA</span>
      </div>
    </div>
  )
}

function PosterStudioDemo() {
  const [selectedCategory, setSelectedCategory] = useState(posterCategories[0].id)
  const [selectedTemplate, setSelectedTemplate] = useState(posterTemplates[0])
  const [photoUrl, setPhotoUrl] = useState('')
  const [photoName, setPhotoName] = useState('')
  const [uploadError, setUploadError] = useState('')

  useEffect(() => {
    if (!photoUrl) return undefined
    return () => URL.revokeObjectURL(photoUrl)
  }, [photoUrl])

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setUploadError('Please choose an image file.')
      event.target.value = ''
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Choose an image smaller than 10 MB.')
      event.target.value = ''
      return
    }

    setPhotoUrl(URL.createObjectURL(file))
    setPhotoName(file.name)
    setUploadError('')
  }

  const templatesForCategory = posterTemplates.filter((template) => template.category === selectedCategory)
  const inquiryUrl = `${supportWhatsAppUrl}?text=${encodeURIComponent(`Hi Craftoza! I saw the ${selectedTemplate.categoryLabel} - ${selectedTemplate.label} template demo and would like a custom design. I can share my photos and details.`)}`
  const TemplateIcon = selectedTemplate.icon

  return (
    <section className="section poster-studio-section" id="poster-studio">
      <div className="page-container">
        <div className="poster-studio-heading">
          <div>
            <span className="eyebrow">POPULAR PRINT-STYLE DESIGN IDEAS</span>
            <h2>Make your moment <span className="gradient-text">unforgettable.</span></h2>
            <p>Browse wedding, school and event concepts, plus our own Craftoza brand poster with logo, services and contact details.</p>
          </div>
          <span className="poster-studio-badge"><Sparkles size={14} /> DESIGN IDEAS, MADE PERSONAL</span>
        </div>

        <div className="poster-studio-layout">
          <div className="poster-template-panel">
            <div className="poster-template-heading"><span>01</span><div><strong>Choose a design category</strong><small>See ready-made ideas for your occasion</small></div></div>
            <div className="poster-category-tabs" role="group" aria-label="Poster template categories">
              {posterCategories.map(({ id, label, icon: Icon }) => (
                <button
                  className={`poster-category-tab ${selectedCategory === id ? 'poster-category-tab-active' : ''}`}
                  type="button"
                  key={id}
                  aria-pressed={selectedCategory === id}
                  onClick={() => {
                    setSelectedCategory(id)
                    setSelectedTemplate(posterTemplates.find((template) => template.category === id))
                  }}
                >
                  <Icon size={15} />{label}
                </button>
              ))}
            </div>
            <div className="poster-template-heading poster-template-heading-variants"><span>02</span><div><strong>Pick your favorite template</strong><small>{templatesForCategory.length} ready-made {templatesForCategory.length === 1 ? 'style' : 'styles'} · select to preview</small></div></div>
            <div className={`poster-template-list ${selectedCategory === 'craftoza' ? 'poster-template-list-single' : ''}`}>
              {templatesForCategory.map((template) => {
                const Icon = template.icon
                return (
                  <button
                    className={`poster-template-option ${selectedTemplate.id === template.id ? 'poster-template-option-active' : ''}`}
                    type="button"
                    key={template.id}
                    aria-pressed={selectedTemplate.id === template.id}
                    onClick={() => setSelectedTemplate(template)}
                  >
                    <span className={`poster-template-thumb poster-template-thumb-${template.id}`}>
                      <span>{template.tag}</span>
                      <Icon size={16} />
                      <strong>{template.title}</strong>
                      <small>{template.date}</small>
                    </span>
                    <strong className="poster-template-name">{template.label}</strong>
                    <small className="poster-template-style">{template.style}</small>
                    <span className="poster-template-trend">{template.category === 'craftoza' ? 'BRAND SHOWCASE' : 'POPULAR STYLE'}</span>
                  </button>
                )
              })}
            </div>
            {selectedCategory === 'craftoza'
              ? <p className="poster-privacy-note"><ShieldCheck size={14} /> This brand poster includes Craftoza’s logo, services and contact details.</p>
              : (
                <>
                  <label className="poster-upload-control">
                    <input type="file" accept="image/*" onChange={handlePhotoChange} />
                    <span className="poster-upload-icon"><Upload size={18} /></span>
                    <span><strong>{photoName ? 'Choose a different photo' : 'Add your photo to the preview'}</strong><small>{photoName || 'JPG, PNG or WebP · up to 10 MB'}</small></span>
                    <Image size={17} />
                  </label>
                  {uploadError && <p className="poster-upload-error" role="alert">{uploadError}</p>}
                  <p className="poster-privacy-note"><ShieldCheck size={14} /> Your photo stays on this device. It is not uploaded.</p>
                </>
              )}
          </div>

          <div className={`poster-preview poster-preview-${selectedTemplate.category}`} aria-live="polite">
            <div className="poster-preview-topline"><span><span className="poster-preview-dot" /> LIVE DEMO PREVIEW</span><span>NOT A FINAL DESIGN</span></div>
            {selectedTemplate.id === 'wedding-signature'
              ? <SignatureWeddingPoster photoUrl={photoUrl} />
              : selectedTemplate.id === 'craftoza-brand'
                ? <CraftozaBrandPoster />
                : (
                  <div className={`poster-artwork poster-artwork-${selectedTemplate.category} poster-artwork-${selectedTemplate.id}`}>
                    <div className="poster-artwork-frame">
                      <span className="poster-artwork-tag">{selectedTemplate.tag}</span>
                      <TemplateIcon className="poster-artwork-icon" size={22} strokeWidth={1.5} />
                      <span className="poster-artwork-kicker">{selectedTemplate.detail}</span>
                      <strong>{selectedTemplate.title}</strong>
                      <span className="poster-artwork-subtitle">{selectedTemplate.subtitle}</span>
                      <div className={`poster-photo-preview ${photoUrl ? 'poster-photo-preview-uploaded' : ''}`}>
                        {photoUrl
                          ? <img src={photoUrl} alt="Your photo in the poster preview" />
                          : <><Image size={21} /><span>Your photo</span></>}
                      </div>
                      <span className="poster-artwork-date">{selectedTemplate.date}</span>
                      <span className="poster-artwork-footer">CRAFTED AROUND YOUR STORY</span>
                    </div>
                  </div>
                )}
            <div className="poster-preview-footer">
              <span>Demo preview — wording and layout can be customized.</span>
              <a className="button button-primary" href={inquiryUrl} rel="noreferrer" target="_blank">Create yours with us <ArrowUpRight size={15} /></a>
            </div>
          </div>
        </div>
        <p className="poster-studio-footnote">Popular style concepts are for preview. Print size, colors, wording, language and your photos can be personalized with our team before the final artwork is prepared.</p>
      </div>
    </section>
  )
}

function PosterStudioTeaser() {
  return (
    <section className="section poster-teaser-section" id="poster-studio">
      <div className="page-container poster-teaser-layout">
        <div className="poster-teaser-copy">
          <span className="eyebrow">CUSTOM POSTERS &amp; INVITATIONS</span>
          <h2>One little preview.<br /><span className="gradient-text">Endless ways to celebrate.</span></h2>
          <p>Wedding cards, school and event designs, plus our own Craftoza services poster.</p>
          <div className="poster-teaser-facts">
            <span><Check size={14} /> {posterTemplates.length} design ideas to explore</span>
            <span><Image size={14} /> Preview with your own photo</span>
          </div>
          <a className="button button-primary button-large" href="/poster-studio">Explore poster templates <ArrowRight size={17} /></a>
        </div>
        <a className="poster-teaser-card" href="/poster-studio" aria-label="Explore Craftoza's original wedding invitation design and all poster templates">
          <span className="poster-teaser-card-label"><Sparkles size={13} /> CRAFTOZA ORIGINAL · DESIGN CONCEPT</span>
          <SignatureWeddingPoster />
          <span className="poster-teaser-card-action">Explore all {posterTemplates.length} design ideas <ArrowRight size={14} /></span>
        </a>
      </div>
    </section>
  )
}

function PosterStudioPage({ services }) {
  const inquiryUrl = `${supportWhatsAppUrl}?text=${encodeURIComponent('Hi Craftoza! I would like to discuss a custom poster, invitation, or school design.')}`

  return (
    <>
      <header className="site-header">
        <nav className="navbar page-container poster-page-navbar" aria-label="Poster studio navigation">
          <a className="brand" href="/" aria-label="Craftoza home">
            <img className="h-10 w-auto object-contain" src="/logo.png" alt="Craftoza logo" />
          </a>
          <div className="poster-page-actions">
            <a className="poster-page-home-link" href="/">← Back to Craftoza</a>
            <a className="button button-primary" href={inquiryUrl} rel="noreferrer" target="_blank">Talk to our design team <ArrowUpRight size={15} /></a>
          </div>
        </nav>
      </header>
      <main className="poster-studio-page"><PosterStudioDemo /></main>
      <footer className="poster-page-footer">
        <a href="/">← Back to Craftoza home</a>
        <span>Demo templates are starting points; final artwork is customized with our team.</span>
      </footer>
      <Assistant services={services} whatsappUrl={supportWhatsAppUrl} />
    </>
  )
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [formValues, setFormValues] = useState(() => ({
    ...emptyFormValues,
    service: new URLSearchParams(window.location.search).get('service') || '',
  }))
  const [selections, setSelections] = useState(readInitialSelections)
  const [services, setServices] = useState(serviceCatalog)
  const [servicesError, setServicesError] = useState('')
  const [unavailableProjectSlugs, setUnavailableProjectSlugs] = useState([])
  const [portfolioCheckError, setPortfolioCheckError] = useState('')
  const [serviceDetails, setServiceDetails] = useState(null)
  const [serviceDetailsError, setServiceDetailsError] = useState('')
  const [serviceDetailsLoading, setServiceDetailsLoading] = useState(true)
  const [inquiryLink, setInquiryLink] = useState('')
  const [sheetSyncStatus, setSheetSyncStatus] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const serviceSlug = window.location.pathname.match(/^\/services\/([a-z0-9-]+)\/?$/)?.[1] || ''
  const isPosterStudioPage = /^\/poster-studio\/?$/.test(window.location.pathname)

  useLayoutEffect(() => {
    document.documentElement.classList.add('app-ready')
  }, [])

  useEffect(() => {
    updateSeoMetadata(serviceDetails, isPosterStudioPage)
  }, [serviceDetails, isPosterStudioPage])

  useEffect(() => {
    if (isPosterStudioPage) return undefined

    apiRequest('/api/services')
      .then(({ services: catalog }) => setServices(catalog))
      .catch((error) => setServicesError(error.message))
  }, [isPosterStudioPage])

  useEffect(() => {
    if (serviceSlug || isPosterStudioPage) return undefined

    let active = true
    const refreshPortfolioStatus = async () => {
      try {
        const { projects: statuses } = await apiRequest('/api/portfolio')
        const expectedSlugs = new Set(projects.map((project) => project.slug))
        if (
          !Array.isArray(statuses)
          || statuses.length !== projects.length
          || statuses.some((status) => (
            !status
            || !expectedSlugs.has(status.slug)
            || typeof status.available !== 'boolean'
          ))
        ) {
          throw new Error('Portfolio status response is invalid.')
        }

        if (active) {
          setUnavailableProjectSlugs(statuses.filter((status) => !status.available).map((status) => status.slug))
          setPortfolioCheckError('')
        }
      } catch {
        if (active) setPortfolioCheckError('Project availability could not be checked. Some links may be temporarily unavailable.')
      }
    }

    refreshPortfolioStatus()
    const intervalId = window.setInterval(refreshPortfolioStatus, 120000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [isPosterStudioPage, serviceSlug])

  useEffect(() => {
    if (!serviceSlug) return undefined

    let active = true
    apiRequest(`/api/services/${encodeURIComponent(serviceSlug)}`)
      .then(({ service }) => {
        if (active) setServiceDetails(service)
      })
      .catch((error) => {
        if (active) setServiceDetailsError(error.message)
      })
      .finally(() => {
        if (active) setServiceDetailsLoading(false)
      })

    return () => { active = false }
  }, [serviceSlug])

  const closeMenu = () => setMenuOpen(false)

  const selectPlan = (service) => {
    setFormValues((current) => ({ ...current, service }))
    setSelections({})
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
  }

  const updateField = (event) => {
    const { name, value } = event.target
    setFormValues((current) => ({ ...current, [name]: value }))
    if (name === 'service') setSelections({})
    setInquiryLink('')
    setSheetSyncStatus('')
    setSubmitError('')
  }

  const updateSelection = (groupId, optionValue, checked, isMulti) => {
    setSelections((current) => {
      if (!isMulti) {
        const next = { ...current, [groupId]: optionValue }
        if (groupId === 'technology' && optionValue !== 'custom') delete next.customStack
        return next
      }
      const selected = current[groupId] || []
      return {
        ...current,
        [groupId]: checked
          ? [...new Set([...selected, optionValue])]
          : selected.filter((item) => item !== optionValue),
      }
    })
    setInquiryLink('')
    setSheetSyncStatus('')
    setSubmitError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setSubmitError('')

    const selectedService = services.find((service) => service.slug === formValues.service)
    if (!selectedService) {
      setSubmitError('Please choose a service before sending your inquiry.')
      setIsSubmitting(false)
      return
    }

    const selectedOptions = resolveSelections(selectedService.selectionGroups, selections)
    const missingGroup = selectedService.selectionGroups.find((group) => {
      const selected = selectedOptions[group.id]
      const requiredWhenMatched = group.requiredWhen
        && selectedOptions[group.requiredWhen.groupId] === group.requiredWhen.value
      const isRequired = group.required || requiredWhenMatched
      return isRequired && (group.type === 'multi'
        ? !Array.isArray(selected) || selected.length === 0
        : !selected)
    })
    if (missingGroup) {
      setSubmitError(`Please complete: ${missingGroup.label}`)
      setIsSubmitting(false)
      return
    }

    const payload = {
      name: formValues.name,
      whatsapp: formValues.phone,
      service: formValues.service,
      message: formValues.details,
      selections: selectedOptions,
    }
    const inquiry = [
      'Hi Craftoza! I would like to discuss a project.',
      `Name: ${payload.name}`,
      `WhatsApp: ${payload.whatsapp}`,
      `Service: ${selectedService?.title || payload.service}`,
      ...describeSelections(selectedService, selectedOptions),
      `Project details: ${payload.message}`,
    ].join('\n')

    try {
      const result = await apiRequest('/api/leads', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setSheetSyncStatus(result.sheetSync?.status || 'not_configured')
      setInquiryLink(`${supportWhatsAppUrl}?text=${encodeURIComponent(inquiry)}`)
      setFormValues(emptyFormValues)
      setSelections({})
    } catch (error) {
      setSubmitError(`We couldn’t save your inquiry: ${error.message}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (serviceSlug) {
    if (serviceDetailsLoading) return <main className="service-page page-container"><p className="service-page-status">Loading service details...</p></main>
    if (serviceDetailsError || !serviceDetails) {
      return (
        <main className="service-page page-container">
          <p className="service-page-status" role="alert">{serviceDetailsError || 'Service not found.'}</p>
          <a className="button button-outline" href="/#services">Back to services</a>
        </main>
      )
    }
    return <ServiceDetailPage service={serviceDetails} selections={selections} onSelectionChange={updateSelection} services={services} />
  }

  if (isPosterStudioPage) return <PosterStudioPage services={services} />

  const activeService = services.find((service) => service.slug === formValues.service)
  const preferredPlatformGroup = activeService?.slug === 'web-development'
    ? activeService.selectionGroups.find((group) => group.id === 'technology')
    : undefined
  const remainingSelectionGroups = activeService?.selectionGroups.filter(
    (group) => group.id !== preferredPlatformGroup?.id,
  ) || []
  const coreServices = services.filter((service) =>
    ['web-development', 'video-editing', 'android-app-development'].includes(service.slug),
  )
  const activeProjects = projects.filter((project) => !unavailableProjectSlugs.includes(project.slug))

  return (
    <>
      <header className="site-header">
        <nav className="navbar page-container" aria-label="Main navigation">
          <a className="brand" href="#home" aria-label="Craftoza home" onClick={closeMenu}>
            <img className="h-10 w-auto object-contain" src="/logo.png" alt="Craftoza logo" />
          </a>
          <div className={`nav-links ${menuOpen ? 'nav-links-open' : ''}`}>
            {navLinks.map(([label, href]) => (
              <a key={href} href={href} onClick={closeMenu}>{label}</a>
            ))}
            <a className="nav-mobile-cta" href="#contact" onClick={closeMenu}>Get a Free Quote <ArrowUpRight size={15} /></a>
          </div>
          <a className="button button-primary nav-cta" href="#contact">Get a Free Quote <ArrowUpRight size={16} /></a>
          <button
            className="menu-toggle"
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </nav>
      </header>

      <main>
        <section className="hero-section" id="home">
          <div className="hero-grid page-container">
            <div className="hero-copy">
              <div className="hero-badge"><span>⚡</span> Web, Mobile &amp; Video</div>
              <h1>Web Development, Android Apps &amp; Video Editing for Growing Brands</h1>
              <p className="hero-description">Craftoza offers web development, Android app development, and video editing for businesses. Explore each service and request a project quote.</p>
              <div className="hero-actions">
                <a className="button button-primary button-large" href="#contact">Start Your Project <ArrowRight size={17} /></a>
              </div>
              <div className="hero-proof">
                <div className="proof-avatars" aria-hidden="true"><span>C</span><span>W</span><span>A</span><span>+</span></div>
                <div><strong>Good ideas deserve great execution.</strong><span>Built around your business, from day one.</span></div>
              </div>
              <a className="hero-scroll" href="#services"><span>Scroll to explore</span><ArrowDownRight size={15} /></a>
            </div>
            <DashboardPreview />
          </div>
          <div className="hero-bottom-glow" />
        </section>

        <section className="platform-strip" aria-label="Platforms and technologies">
          <div className="page-container platform-row">
            <span className="platform-label">The right tech for<br />what you want to build</span>
            <div className="platform-list">
              {platforms.map(({ label, icon: Icon }) => (
                <span className="platform-badge" key={label}><Icon size={17} />{label}</span>
              ))}
            </div>
          </div>
        </section>

        <section className="section services-section" id="services">
          <div className="page-container">
            <SectionHeading
              eyebrow="WHAT WE DO"
              title="Explore Craftoza"
              highlight="services."
              description="Choose from our focused digital services."
            />
            {servicesError && <p className="form-error" role="alert">{servicesError}</p>}
            <div className="services-grid">
              {services.map((service, index) => {
                const Icon = serviceIcons[service.icon] || Sparkles
                return (
                  <a className="service-card service-card-link" href={`/services/${service.slug}`} key={service.slug}>
                    <div className="service-card-top"><span className="service-icon"><Icon size={21} /></span><span className="card-number">{String(index + 1).padStart(2, '0')}</span></div>
                    <h3>{service.title}</h3>
                    <p>{service.summary}</p>
                    <div className="tag-list"><span>{service.category}</span></div>
                    <span className="text-link">View service &amp; rates <ArrowRight size={14} /></span>
                  </a>
                )
              })}
            </div>
          </div>
        </section>

        <PosterStudioTeaser />

        <section className="section why-section" id="why-us">
          <div className="page-container">
            <SectionHeading
              eyebrow="THE CRAFTOZA DIFFERENCE"
              title="Big-agency thinking."
              highlight="Small-team care."
              description="No confusing hand-offs. No bloated timelines. Just a focused team that gets invested in your success."
            />
            <div className="advantages-grid">
              {advantages.map(({ icon: Icon, title, description, note }, index) => (
                <article className="advantage-card" key={title}>
                  <div className="advantage-top"><span className="advantage-icon"><Icon size={21} /></span><span className="advantage-index">0{index + 1}</span></div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                  <div className="advantage-note"><Check size={14} />{note}</div>
                </article>
              ))}
            </div>
            <div className="promise-banner">
              <div className="promise-icon"><Sparkles size={20} /></div>
              <div><strong>Your idea gets our full attention.</strong><span>Clear communication, thoughtful work, and a real person in your corner.</span></div>
              <a className="button button-outline" href="#contact">Meet your team <ArrowRight size={15} /></a>
            </div>
          </div>
        </section>

        <section className="section process-section" id="process">
          <div className="page-container">
            <SectionHeading
              eyebrow="A SIMPLE, CLEAR PROCESS"
              title="From “what if?”"
              highlight="to “we’re live.”"
              description="A collaborative, no-surprises process that keeps your project moving and you in the loop."
            />
            <div className="process-grid">
              {steps.map(({ number, title, description }, index) => (
                <article className="process-step" key={number}>
                  <div className="step-marker"><span>{number}</span>{index < steps.length - 1 && <i />}</div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section portfolio-section" id="portfolio">
          <div className="page-container">
            <div className="portfolio-heading">
              <SectionHeading
                centered={false}
                eyebrow="SELECTED WORK"
                title="Made to make"
                highlight="a difference."
                description="Explore completed Craftoza projects, visit each live website, and see the work behind the experience."
              />
              <a className="button button-outline portfolio-link" href="#contact">Have a project in mind? <ArrowUpRight size={15} /></a>
            </div>
            {portfolioCheckError && <p className="portfolio-check-message" role="status">{portfolioCheckError}</p>}
            <div className="projects-grid">
              {activeProjects.length > 0 ? activeProjects.map((project) => (
                <article className="project-card" key={project.name}>
                  <ProjectArtwork project={project} />
                  <div className="project-copy">
                    <span className="project-category">{project.category}</span>
                    <div className="project-title-row"><h3>{project.name}</h3><span><ArrowUpRight size={16} /></span></div>
                    <p>{project.description}</p>
                    <div className="project-highlights">
                      <span className="project-highlights-label">PROJECT HIGHLIGHTS</span>
                      <ul>{project.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}</ul>
                    </div>
                    <div className="project-actions">
                      <a className="project-visit" href={project.href} rel="noreferrer" target="_blank">
                        Explore live project <ArrowUpRight size={15} />
                      </a>
                      <a className="project-inquiry" href={`/?service=${project.service}#contact`}>
                        Discuss a similar project <ArrowRight size={14} />
                      </a>
                    </div>
                  </div>
                </article>
              )) : <p className="portfolio-empty-state" role="status">Our live project previews are temporarily unavailable. Please check back soon.</p>}
            </div>
          </div>
        </section>

        <section className="section pricing-section" id="pricing">
          <div className="page-container">
            <SectionHeading
              eyebrow="STRAIGHTFORWARD STARTING POINTS"
              title="A plan for your"
              highlight="next big step."
              description="Choose a starting point. We’ll shape the details around your goals, features, and timeline."
            />
            <div className="pricing-grid">
              {plans.map((plan) => (
                <article className={`pricing-card ${plan.popular ? 'pricing-popular' : ''}`} key={plan.name}>
                  {plan.popular && <div className="popular-ribbon"><Sparkles size={13} /> MOST POPULAR</div>}
                  <span className="plan-platform">{plan.platform}</span>
                  <h3>{plan.name}</h3>
                  <p className="plan-detail">{plan.detail}</p>
                  <div className="plan-price"><strong>{plan.price}</strong><span>onwards</span></div>
                  <span className="plan-includes">A thoughtful starting point includes:</span>
                  <ul>{plan.features.map((feature) => <li key={feature}><Check size={15} />{feature}</li>)}</ul>
                  <button className={`button ${plan.popular ? 'button-primary' : 'button-outline'} plan-button`} type="button" onClick={() => selectPlan(plan.service)}>
                    Select {plan.name} Service <ArrowRight size={16} />
                  </button>
                  <small>Final quote tailored to your project.</small>
                </article>
              ))}
            </div>
            <p className="pricing-note"><ShieldCheck size={15} /> No hidden fees. You’ll know exactly what’s included before we start.</p>
            <p className="pricing-note payment-terms-note"><ShieldCheck size={15} /> Payment terms: 50% advance before work starts; the remaining 50% is due on completion, before final handover.</p>
          </div>
        </section>

        <section className="section assistant-chat-info" aria-labelledby="ai-chat-title">
          <div className="page-container">
            <span className="eyebrow">QUICK ANSWERS</span>
            <h2 id="ai-chat-title">Does Craftoza have an AI chat assistant?</h2>
            <p>Yes. Ask the Craftoza AI chat about our services, listed starting prices, project estimates, or poster and invitation design ideas. Try the wedding, school, and event poster previews above; the photo upload is a private, on-device demo and the AI does not generate final artwork.</p>
            <a className="button button-outline" href="#ai-assistant">Open Craftoza AI chat <MessageCircle size={16} /></a>
          </div>
        </section>

        <section className="section contact-section" id="contact">
          <div className="page-container contact-layout">
            <div className="contact-copy">
              <span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span>
              <h2>Tell us what you’re <span className="gradient-text">dreaming up.</span></h2>
              <p>Share a few details and we’ll get back to you with thoughtful next steps. No pressure, no hard sell—just a real conversation.</p>
              <div className="contact-assurances">
                <span><Check size={15} /> Free, no-obligation consultation</span>
                <span><Check size={15} /> A reply within one business day</span>
                <span><Check size={15} /> Talk directly with your project team</span>
              </div>
              <a className="contact-email" href={`mailto:${supportEmail}`}><span className="email-icon">@</span><span><small>PREFER EMAIL?</small><strong>{supportEmail}</strong></span><ArrowUpRight size={17} /></a>
            </div>
            <div className="contact-form-card">
              <div className="form-heading"><span className="form-heading-icon"><MessageCircle size={18} /></span><div><h3>Let’s make it happen.</h3><p>Tell us a little about your project.</p></div></div>
              {inquiryLink && (
                <div className={`success-message ${sheetSyncStatus === 'synced' ? '' : 'success-message-pending'}`} role="status" aria-live="polite">
                  <span className={`success-check ${sheetSyncStatus === 'synced' ? '' : 'success-warning'}`}>
                    {sheetSyncStatus === 'synced' ? <Check size={16} /> : <AlertTriangle size={16} />}
                  </span>
                  <div><strong>
                    {sheetSyncStatus === 'synced'
                      ? 'Thank you! Your inquiry has been saved to our leads sheet.'
                      : 'Your inquiry was saved locally, but could not be sent to the Croftoza Leads sheet. Please also send it on WhatsApp so our team receives it.'}
                  </strong></div>
                  <a className="button button-whatsapp" href={inquiryLink} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Send on WhatsApp <ArrowUpRight size={14} /></a>
                </div>
              )}
              {submitError && <p className="form-error" role="alert">{submitError}</p>}
              <form className="lead-form" onSubmit={handleSubmit}>
                <div className="form-row">
                  <label>Full name<input autoComplete="name" name="name" onChange={updateField} placeholder="e.g. Priya Sharma" required value={formValues.name} /></label>
                  <label>WhatsApp number<input autoComplete="tel" inputMode="tel" name="phone" onChange={updateField} placeholder="+91 98765 43210" required type="tel" value={formValues.phone} /></label>
                </div>
                <div className="form-row">
                  <label>What can we help with?
                    <select name="service" onChange={updateField} required value={formValues.service}>
                      <option disabled value="">Choose a service</option>
                      {coreServices.map((service) => <option value={service.slug} key={service.slug}>{service.title}</option>)}
                    </select>
                  </label>
                  {preferredPlatformGroup && (
                    <label>{preferredPlatformGroup.label}
                      <select
                        name={preferredPlatformGroup.id}
                        onChange={(event) => updateSelection(preferredPlatformGroup.id, event.target.value, true, false)}
                        required={preferredPlatformGroup.required}
                        value={selections[preferredPlatformGroup.id] || ''}
                      >
                        <option disabled value="">Choose a platform</option>
                        {preferredPlatformGroup.options.map((option) => (
                          <option value={option.value} key={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                {activeService && (
                  <SelectionFields
                    groups={remainingSelectionGroups}
                    value={selections}
                    onChange={updateSelection}
                  />
                )}
                <label>Tell us about your project<textarea maxLength={1200} name="details" onChange={updateField} placeholder="What are you building? What would success look like?" required rows={4} value={formValues.details} /></label>
                <button className="button button-primary form-submit" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? <><LoaderCircle className="animate-spin" size={16} /> Sending...</> : <>Send my project details <ArrowRight size={16} /></>}
                </button>
                <span className="form-privacy"><ShieldCheck size={13} /> Your details stay private. We’ll only use them to get back to you.</span>
              </form>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="page-container">
          <div className="footer-main">
            <div className="footer-brand">
              <a href="#home" aria-label="Craftoza home"><img className="h-10 w-auto object-contain" src="/logo.png" alt="Craftoza logo" /></a>
              <p>Good ideas, thoughtfully made.<br />AI-accelerated web &amp; app development for businesses with big plans.</p>
              <a className="footer-email" href={`mailto:${supportEmail}`}>{supportEmail} <ArrowUpRight size={14} /></a>
            </div>
            <div className="footer-links"><strong>EXPLORE</strong>{navLinks.map(([label, href]) => <a key={href} href={href}>{label}</a>)}</div>
            <div className="footer-links"><strong>OUR SERVICES</strong><a href="/services/web-development">Web Development Services</a><a href="/services/android-app-development">Android App Development Services</a><a href="/services/video-editing">Video Editing Services</a></div>
            <div className="footer-cta"><span className="footer-cta-mark"><Sparkles size={16} /></span><strong>Have a good idea?</strong><p>Let’s give it a great home on the internet.</p><a href="#contact">Start a conversation <ArrowRight size={14} /></a></div>
          </div>
          <div className="footer-bottom"><span>© {new Date().getFullYear()} Craftoza. Made with care.</span><span>Designed for your next big thing <span className="footer-heart">✳</span></span><a href="#home">Back to top ↑</a></div>
        </div>
      </footer>

      <Assistant services={services} whatsappUrl={supportWhatsAppUrl} />
    </>
  )
}

export default App
