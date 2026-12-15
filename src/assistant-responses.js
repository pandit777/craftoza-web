import { supportEmail, supportWhatsAppDisplayNumber } from './contact-details.js'

export function normalizeMessage(message) {
  return message
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function includesAny(message, terms) {
  return terms.some((term) => message.includes(term))
}

export function detectConversationLanguage(message, preference = null) {
  const normalized = normalizeMessage(message)
  let requestedLanguage = null

  if (includesAny(normalized, [
    'hindi me baat',
    'hindi mein baat',
    'hindi me jawab',
    'hindi mein jawab',
    'hindi me reply',
    'hindi mein reply',
    'reply in hindi',
    'answer in hindi',
    'use hindi',
    'talk in hindi',
    'speak hindi',
    'in hindi please',
    'hindi please',
    'हिंदी में बात',
    'हिंदी में जवाब',
    'हिंदी में बोलिए',
    'हिन्दी में बात',
    'हिन्दी में जवाब',
  ])) {
    requestedLanguage = 'hi'
  } else if (includesAny(normalized, [
    'hinglish me baat',
    'hinglish mein baat',
    'hinglish me jawab',
    'hinglish mein jawab',
    'reply in hinglish',
    'answer in hinglish',
    'speak hinglish',
  ])) {
    requestedLanguage = 'hinglish'
  } else if (includesAny(normalized, [
    'english me baat',
    'english mein baat',
    'english me jawab',
    'english mein jawab',
    'english me reply',
    'english mein reply',
    'reply in english',
    'answer in english',
    'use english',
    'talk in english',
    'speak english',
    'in english please',
    'english please',
    'अंग्रेजी में बात',
    'अंग्रेज़ी में बात',
    'अंग्रेजी में जवाब',
    'अंग्रेज़ी में जवाब',
    'अंग्रेजी में बोलिए',
    'अंग्रेज़ी में बोलिए',
  ])) {
    requestedLanguage = 'en'
  }

  const language = requestedLanguage || preference || (
    /[\u0900-\u097f]/u.test(message)
      ? 'hi'
      : includesAny(normalized, [
        'aap', 'aapki', 'apka', 'apko', 'kya', 'kaise', 'kitna',
        'kitne', 'chahiye', 'batao', 'bataye', 'hai', 'hain',
        'kaam', 'karte', 'banwana', 'banani', 'mujhe', 'mera',
        'meri', 'kharcha', 'lagat', 'kitne din', 'kab tak',
        'yaar', 'bhai', 'karna', 'karo', 'banega', 'bana do',
        'namaste', 'namaskar',
      ])
        ? 'hinglish'
        : 'en'
  )

  return {
    language,
    preference: requestedLanguage || preference,
    languageChanged: Boolean(requestedLanguage),
  }
}

const serviceKeywords = [
  { terms: ['video', 'reel', 'reels', 'shorts', 'editing', 'edit', 'वीडियो', 'रील', 'एडिटिंग'], slugs: ['video-editing'] },
  { terms: ['seo', 'search engine optimization', 'search engine optimisation', 'technical seo', 'on page seo'], slugs: ['seo'] },
  { terms: ['school website', 'college website', 'coaching website', 'institute website', 'education website', 'lms', 'student portal', 'शिक्षा वेबसाइट', 'स्कूल वेबसाइट', 'कॉलेज वेबसाइट'], slugs: ['web-development'] },
  { terms: ['ecommerce', 'e commerce', 'online store', 'shopify', 'woocommerce', 'ऑनलाइन स्टोर', 'ई कॉमर्स'], slugs: ['web-development'] },
  { terms: ['website', 'web site', 'web development', 'custom web', 'वेबसाइट', 'वेब साइट'], slugs: ['web-development'] },
  { terms: ['cybersecurity', 'security', 'secure', 'hacking', 'साइबर सिक्योरिटी', 'सुरक्षा'], slugs: ['cybersecurity'] },
]

function isNegatedServiceMention(message, term) {
  let position = message.indexOf(term)
  while (position !== -1) {
    const before = message.slice(Math.max(0, position - 80), position).trim()
    const after = message.slice(position + term.length, position + term.length + 50).trim()
    const negatedBefore = /\b(?:do not want|don t want|dont want|do not need|don t need|dont need|not interested in|not looking for|avoid|exclude|without|no|not)\s+(?:[\p{L}\p{N}]+\s+){0,2}[\p{L}\p{N}]*$/u.test(before)
    const negatedAfter = /^(?:(?:bilkul|abhi|filhaal)\s+)?(?:(?:is|are)\s+not\s+(?:needed|required|wanted|for me)|not\s+(?:needed|required|wanted)|(?:don t|do not|dont)\s+(?:want|need)|(?:ki\s+)?zaroorat\s+nahi|nahi|nahin|nhi|mat|नहीं|मत|न चाहिए)/u.test(after)
    if (negatedBefore || negatedAfter) return true
    position = message.indexOf(term, position + term.length)
  }
  return false
}

function excludedServiceSlugs(message) {
  const excluded = new Set()
  for (const { terms, slugs } of serviceKeywords) {
    if (terms.some((term) => isNegatedServiceMention(message, term))) {
      slugs.forEach((slug) => excluded.add(slug))
    }
  }
  return excluded
}

function matchingServiceOutsideExclusions(message, services, excluded) {
  const match = serviceKeywords.find(({ terms, slugs }) => (
    includesAny(message, terms) && slugs.some((slug) => !excluded.has(slug))
  ))
  return match
    ? match.slugs
      .filter((slug) => !excluded.has(slug))
      .map((slug) => services.find((service) => service.slug === slug))
      .filter(Boolean)
    : []
}

const guidance = {
  'web-development': {
    en: 'We can build frontend pages only, connect an existing frontend to a backend and database, or deliver a full-stack web app. Work can include responsive UI/UX, SEO-ready foundations, testing, and launch support.',
    hi: 'आप केवल frontend pages बनवा सकते हैं, मौजूदा frontend को backend और database से जुड़वा सकते हैं, या पूरा full-stack web app बनवा सकते हैं। काम में responsive UI/UX, SEO की बुनियाद, testing और launch support शामिल हो सकते हैं।',
    hinglish: 'Aap frontend-only build, existing frontend ke liye backend + database integration, ya complete full-stack web app choose kar sakte hain. Scope mein responsive UI/UX, SEO-ready setup, testing aur launch support include ho sakta hai.',
  },
  'video-editing': {
    en: 'We edit Reels/Shorts, long-form videos, ads, tutorials, and brand or event videos. Depending on the brief, the edit can include captions, motion titles, sound polish, color correction, and platform-ready versions; one revision is included in the listed single-video feature.',
    hi: 'हम Reels/Shorts, लंबे videos, ads, tutorials और brand/event videos edit करते हैं। Brief के अनुसार captions, motion titles, sound polish, color correction और अलग-अलग platforms के versions शामिल किए जा सकते हैं। सूची में दी single-video service में एक revision शामिल है।',
    hinglish: 'Hum Reels/Shorts, long-form videos, ads, tutorials aur brand/event videos edit karte hain. Brief ke according captions, motion titles, sound polish, color correction aur platform-ready versions add ho sakte hain. Listed single-video service mein one revision included hai.',
  },
  'cybersecurity': {
    en: 'This is defensive work for systems you own or are authorized to manage: a scoped review, safer configuration, access-control and dependency guidance, and backup/recovery planning. Permission and exact boundaries must be confirmed before work begins.',
    hi: 'यह सेवा केवल आपके स्वामित्व वाले या आपके द्वारा प्रबंधित करने के लिए अधिकृत systems पर defensive security के लिए है: तय दायरे में समीक्षा, सुरक्षित configuration, access-control/dependency संबंधी मार्गदर्शन और backup/recovery की योजना। काम शुरू होने से पहले अनुमति और सीमाएँ पक्की की जाती हैं।',
    hinglish: 'Yeh sirf aapke own ya authorized systems ke liye defensive review hai—secure configuration, access-control/dependency guidance aur backup/recovery planning ke saath. Kaam se pehle permission aur exact scope confirm karna zaroori hai.',
  },
}

const copy = {
  en: {
    greetings: ['Hi! I am Craftoza AI. How can I help you?', 'Hello! I am Craftoza AI. What can I help you with?'],
    answerOpeners: ['Here is the practical answer:', 'A quick breakdown:'],
    identity: 'I am Craftoza AI, Craftoza’s built-in automated service assistant. I use Craftoza’s service catalog and FAQs to answer questions and help you start a quote; I am not a human project manager.',
    creator: 'This assistant is part of the Craftoza website and is set up to answer from Craftoza’s service information. I do not have a verified individual developer or founder name to share.',
    supportEmail: `Craftoza support email: ${supportEmail}.`,
    supportWhatsApp: `For support, message us on WhatsApp at ${supportWhatsAppDisplayNumber}. This is a WhatsApp-only support line; regular voice calls cannot be received.`,
    externalContact: 'I don’t have verified contact details for third-party providers. Please use that provider’s official support channel.',
    otherWebsite: 'I’m Craftoza’s AI assistant. I can help with Craftoza’s services, pricing, and project questions, but I can’t verify details or provide support for another website. Ask me anything related to Craftoza and I’ll do my best to help. What would you like assistance with?',
    unableToHelp: 'I’m sorry I wasn’t able to help with that. You can ask me another question about Craftoza, and I’ll do my best to help.',
    company: 'Craftoza is a digital services studio offering Web Development, SEO, Cybersecurity, and Video Editing. Education websites and LMS projects are scoped under Web Development.',
    capabilities: 'I can explain Web Development, SEO, Cybersecurity, Video Editing, and education website/LMS scopes, including listed starting prices, payment terms, and indicative timelines; compare options; and collect details for a quote. A team member confirms custom pricing and schedule after reviewing your requirements.',
    recommendIntro: 'Based on what you have shared, this is the closest fit:',
    recommendAsk: 'To recommend accurately, tell me what your business sells or does, whether you need a website/e-commerce store, SEO, an education website or LMS, security hardening, or video content for Reels, YouTube, ads, or your brand story, plus your approximate budget.',
    preferenceNoted: 'Understood—I’ll leave that option out and won’t recommend it. Tell me what you are trying to build or which kind of help you need, and I’ll focus on other relevant options.',
    ecommerceRecommendation: 'If you plan to sell products online, an e-commerce store is a closer fit than a regular business website. Shopify e-commerce starts at ₹35,000; custom e-commerce starts at ₹75,000 for PHP, ₹85,000 for other stacks, and ₹1,00,000 for Node.js + React/Vite. These are starting estimates, not fixed quotes. A regular business website is a separate starter scope at ₹7,999 for up to 5 pages. Shopify vs custom should depend on your catalog, integrations, ongoing platform costs, and how you want to manage the store. How many products do you plan to sell, and which platform are you considering?',
    ecommerceDetails: `E-commerce scope can include:
- Storefront/UI/UX: responsive home, about, contact, product/category pages, search/filters, cart and checkout
- Content and trust: privacy, terms, shipping, returns/refunds policies, SEO foundations
- Buying and fulfilment: payment gateway setup, order confirmations, customer accounts, OTP verification, shipping and order tracking, returns/refunds
- Operations: product/stock/order/customer management, discounts and content controls in an admin dashboard; backend, APIs and database for a custom build
- Quality and launch: responsive/accessibility checks, API/payment-flow testing, security basics and deployment

Starting estimates (INR):
- Shopify: ₹35,000+ — theme/UI setup ₹8,000; catalog/store setup ₹8,000; pages/policies ₹5,000; payment/shipping setup ₹5,000; admin/order configuration ₹4,000; QA and launch ₹5,000. Shopify provides the hosted platform and standard admin; this is not a custom backend.
- WooCommerce: custom quote based on WordPress setup, theme/plugins, catalog and integrations; no fixed starting rate is listed.
- Custom PHP: ₹75,000+ — UI/UX ₹10,000; frontend ₹20,000; backend/API ₹18,000; database ₹7,000; payment integration ₹5,000; admin panel ₹8,000; QA/deployment ₹7,000.
- Other custom stacks: ₹85,000+ starting estimate.
- Node.js + React/Vite: ₹1,00,000+ — UI/UX ₹12,000; frontend ₹25,000; backend/API ₹25,000; database ₹8,000; payment integration ₹7,000; admin panel ₹10,000; QA/deployment ₹13,000. This option is priced higher and can be optimized for fast loading; actual speed depends on implementation, hosting and assets.

The estimate increases for extra pages/layouts, larger catalogs, custom OTP/SMS, shipping-provider or inventory integrations, advanced returns, or custom workflows. SEO is separate: setup starts at ₹4,999 one-time or ongoing SEO at ₹9,999/month. Paid ad campaigns and social content are also quoted separately. Gateway, SMS, hosting, domain and platform subscription charges are separate unless the written quote says otherwise. Share the product count, platform and must-have features for a scope-based estimate; the team confirms the final quote.`,
    seoDetails: `Yes, Craftoza provides SEO work as a separately priced service:
- One-time SEO foundation: from ₹4,999 for a scoped technical/on-page review, metadata/headings, indexability and sitemap checks, and basic structured-data recommendations.
- Ongoing SEO support: from ₹9,999/month for scoped keyword/content optimization, technical monitoring and progress reporting.

Final pricing depends on site size, target locations, competition, content needs and agreed deliverables. Ad spend, paid tools, extensive content production and link-building are not included unless the quote explicitly lists them. SEO can improve discoverability, but rankings, traffic and sales are not guaranteed. Tell me your website URL, target location and goal for a tailored scope.`,
    shiprocketDetails: 'Yes, Shiprocket integration can be scoped for a compatible Shopify, WooCommerce, or custom store. It may connect order details, shipment creation, labels, serviceability/rates, and tracking, depending on platform support and your workflow. It is not automatically included in the base e-commerce price; the team confirms the integration price after checking your platform, Shiprocket account/API access, and required flow. Shiprocket subscription and shipping charges are separate.',
    paymentGatewayDetails: 'Yes, payment gateway setup can be added. Basic setup is covered in the e-commerce estimates (Shopify payment/shipping setup ₹5,000; custom PHP payment integration ₹5,000; Node.js + React/Vite ₹7,000). Advanced checkout, multiple gateways, subscriptions, or custom workflows may cost extra. Provider approval, supported payment methods, KYC, and transaction fees depend on the gateway; provider fees are separate. Tell me your platform and preferred provider for a scoped quote.',
    integrationDetails: 'Yes, third-party services and APIs can be integrated when the platform/provider supports them and access is available. The quote depends on the provider, platform, data flow, and testing required; subscriptions or usage fees from that provider are separate. Tell me the integration name, your platform, and what it should do.',
    educationDetails: `Education website options:
- School, college, coaching or institute website: from ₹7,999 for a basic website of up to 5 pages. Scope can cover home/about, courses or programs, faculty, admissions/enquiry forms, contact details, notices and responsive design.
- LMS or student portal: custom scope from ₹75,000+ (PHP), ₹85,000+ (other stacks), or ₹1,00,000+ (Node.js + React/Vite). Depending on requirements, it can include student/teacher/admin accounts, course lessons, video access, quizzes, progress tracking, certificates, fees/payment integration and an admin dashboard.
- SEO is separate: one-time foundation from ₹4,999 or ongoing support from ₹9,999/month.

Advanced LMS modules, content migration, OTP/SMS, video hosting, payment fees and third-party subscriptions can increase the quote and may be charged separately. Share the institution type, number of courses/users and whether you need just admissions enquiries or a full learning portal for an accurate estimate.`,
    newBusinessPlan: 'If you are starting a business, begin with Web Development: launch a responsive business website or an e-commerce store on Shopify or WooCommerce. Starting scope for a business website is from ₹7,999. Share what your business offers and whether you need enquiries, bookings, online sales, SEO, or stronger security, and I can help scope the right service.',
    languageChanged: 'Sure — I will continue in English for this conversation. What would you like help with?',
    openers: ['Here is a useful overview:', 'Here is how this service works:'],
    starting: 'Starting price',
    scope: 'The final quote depends on the agreed features, content, integrations, and scope. We confirm exactly what is included before work starts.',
    contact: 'Share your requirements using “Get a Free Quote” for a tailored estimate.',
    payment: 'Payment terms are 50% advance before work starts and the remaining 50% on completion, before final handover.',
    process: 'Our process is: understand your goals and requirements → agree the scope and quote → collect the 50% advance → design/build → review and test → complete payment and hand over. Timeline and revision terms are confirmed in the project scope.',
    platform: 'Yes. Shopify, Wix, WordPress/WooCommerce, or a custom build may fit, depending on the project. We recommend a platform after checking your products/content, required features, integrations, budget, and who will maintain it.',
    extraPagePrice: 'The listed starter business website is ₹7,999 for up to 5 pages. More than 5 pages are outside that starter scope, and the catalog does not list a fixed per-page rate. The quote depends on the total page count, whether pages need unique layouts, and any added content or features such as forms and integrations. Tell us how many pages you need and which ones are unique, and the team can prepare an exact quote.',
    time: 'A simple website may take about 5–10 days. Video turnaround depends on footage length and edit requirements. Cybersecurity timelines depend on the systems and authorized scope. We confirm a realistic schedule after reviewing the scope; these are estimates, not a guaranteed deadline.',
    softwareAvailability: 'Custom standalone software development is not a standard listed Craftoza service. Craftoza offers Web Development, SEO, Cybersecurity, and Video Editing; education websites and LMS projects may be scoped under Web Development. Any custom app scope depends on team capacity and requirements.',
    revision: 'One revision is listed for the single video and single graphic offerings. For other services, the number of review rounds and what counts as a revision should be agreed in the quote before work begins.',
    hosting: 'Domain, hosting, paid platform plans, third-party subscriptions, ad spend, and paid licenses are not specified as included in every package. Please ask us to list any such costs explicitly in your quote before approving it.',
    generic: 'I can help with Craftoza services, starting prices, scope, timelines, payment terms, and the project process. Tell me what you are planning to build and any key features or deadline.',
    serviceList: 'Craftoza offers Web Development, SEO, Cybersecurity, and Video Editing. Education websites/LMS can be scoped under Web Development. Tell me what you need and I can explain the relevant scope and starting price.',
    priceIntro: 'Current listed starting prices',
    videoContactNote: 'For an exact professional editing price, please contact our video-editing team with the video length, footage, and deliverables.',
    unpriced: 'Paid digital marketing campaigns, redesign, and cybersecurity are quoted after the scope is reviewed.',
    securityNote: 'Cybersecurity work is limited to systems you own or are authorized to manage.',
    results: 'No ranking, sales, or other business result is guaranteed. We can define the work, channels, reporting, and measurable goals in the agreed scope.',
  },
  hi: {
    greetings: ['नमस्ते! मैं Craftoza AI हूँ। मैं आपकी किस तरह मदद कर सकता हूँ?', 'नमस्कार! मैं Craftoza AI हूँ। बताइए, मैं आपकी क्या मदद करूँ?'],
    answerOpeners: ['इसका सीधा जवाब:', 'संक्षेप में जानकारी:'],
    identity: 'मैं Craftoza AI हूँ—Craftoza की website पर मौजूद automated service assistant। मैं Craftoza की service list और FAQ के आधार पर जवाब देता हूँ और quote शुरू करने में मदद कर सकता हूँ; मैं इंसान या project manager नहीं हूँ।',
    creator: 'यह assistant Craftoza की website का हिस्सा है और Craftoza की सेवाओं की जानकारी के आधार पर जवाब देता है। किसी व्यक्ति विशेष developer या founder का verified नाम यहाँ उपलब्ध नहीं है।',
    supportEmail: `Craftoza support email: ${supportEmail}।`,
    supportWhatsApp: `Support के लिए WhatsApp पर ${supportWhatsAppDisplayNumber} पर message करें। यह केवल WhatsApp support line है; इस नंबर पर सामान्य voice call नहीं मिल सकती।`,
    externalContact: 'Third-party providers के verified contact details मेरे पास नहीं हैं। कृपया उस provider के official support channel का उपयोग करें।',
    otherWebsite: 'मैं Craftoza का AI assistant हूँ। मैं Craftoza की services, pricing और project questions में मदद कर सकता हूँ, लेकिन किसी दूसरी website की जानकारी verify या उसका support नहीं दे सकता। Craftoza से जुड़ा कोई भी सवाल पूछें—मैं मदद करने की पूरी कोशिश करूँगा। आपको किस चीज़ में मदद चाहिए?',
    unableToHelp: 'मुझे खेद है कि मैं इस बार आपकी मदद नहीं कर पाया। आप मुझसे Craftoza से जुड़ा कोई और सवाल पूछ सकते हैं; मैं पूरी कोशिश करूँगा।',
    company: 'Craftoza एक digital services studio है जो Web Development, SEO, Cybersecurity और Video Editing देता है। Education websites और LMS projects Web Development के scope में आते हैं।',
    capabilities: 'मैं Web Development, अलग SEO pricing, Cybersecurity, Video Editing और education website/LMS के scope व शुरुआती कीमतें बता सकता हूँ; options compare करने और quote के लिए details जुटाने में मदद कर सकता हूँ। Requirements देखने के बाद team custom कीमत और schedule confirm करेगी।',
    recommendIntro: 'आपकी बताई जानकारी के आधार पर यह सेवा सबसे उपयुक्त लगती है:',
    recommendAsk: 'सही सुझाव देने के लिए बताइए आपको website/e-commerce store, SEO, education website/LMS, security review/hardening या Reels, YouTube, ads के लिए video editing चाहिए। अनुमानित budget भी बताएँ।',
    preferenceNoted: 'समझ गया—मैं उस विकल्प को छोड़ दूँगा और आगे उसका सुझाव नहीं दूँगा। बताइए आप किस तरह का काम करना चाहते हैं; मैं बाकी उपयुक्त विकल्पों पर ध्यान दूँगा।',
    ecommerceRecommendation: 'अगर आप products online बेचना चाहते हैं, तो सामान्य business website की जगह e-commerce store ज़्यादा उपयुक्त है। Shopify e-commerce ₹35,000 से, PHP पर custom e-commerce ₹75,000 से, दूसरे custom stacks ₹85,000 से और Node.js + React/Vite पर ₹1,00,000 से शुरू होने का अनुमान है। ये शुरुआती estimates हैं, final quote नहीं। सामान्य business website अलग starter scope है: ₹7,999 में 5 तक pages। Shopify या custom का चुनाव catalog, integrations, आगे के platform खर्च और आप store कैसे manage करना चाहते हैं—इन बातों पर निर्भर करेगा। कितने products होंगे और कौन-सा platform सोच रहे हैं?',
    ecommerceDetails: `E-commerce में ये features scope के अनुसार शामिल हो सकते हैं:
- Storefront/UI/UX: responsive home, about, contact, product/category pages, search/filter, cart और checkout
- Content और भरोसा: privacy, terms, shipping, return/refund policies, SEO की बुनियाद
- खरीद और delivery: payment gateway setup, order confirmation, customer account, OTP verification, shipping/order tracking, returns/refunds
- संचालन: admin dashboard में products, stock, orders, customers, discounts और content; custom build में backend, APIs और database
- QA और launch: responsive/accessibility checks, API/payment-flow testing, basic security और deployment

शुरुआती अनुमान (INR):
- Shopify: ₹35,000+ — theme/UI ₹8,000; catalog/store setup ₹8,000; pages/policies ₹5,000; payment/shipping setup ₹5,000; admin/order setup ₹4,000; QA/launch ₹5,000। Shopify hosted platform और standard admin देता है; इसमें custom backend शामिल नहीं है।
- WooCommerce: WordPress setup, theme/plugins, catalog और integrations के अनुसार custom quote; अभी इसकी fixed starting rate सूचीबद्ध नहीं है।
- Custom PHP: ₹75,000+ — UI/UX ₹10,000; frontend ₹20,000; backend/API ₹18,000; database ₹7,000; payment integration ₹5,000; admin panel ₹8,000; QA/deployment ₹7,000।
- दूसरे custom stacks: ₹85,000+ शुरुआती अनुमान।
- Node.js + React/Vite: ₹1,00,000+ — UI/UX ₹12,000; frontend ₹25,000; backend/API ₹25,000; database ₹8,000; payment integration ₹7,000; admin panel ₹10,000; QA/deployment ₹13,000। इसकी कीमत अधिक है और इसे fast loading के लिए optimize किया जा सकता है; वास्तविक speed implementation, hosting और assets पर निर्भर करती है।

अतिरिक्त pages/layouts, बड़ा catalog, custom OTP/SMS, shipping/inventory integrations, advanced returns या custom workflows से estimate बढ़ेगा। SEO अलग है: setup ₹4,999 one-time से या ongoing SEO ₹9,999/month से। Paid ads और social content का quote भी अलग होगा। Gateway, SMS, hosting, domain और platform subscription charges अलग हैं, जब तक written quote में शामिल न हों। Products की संख्या, platform और ज़रूरी features बताएँ; team scope देखकर final quote confirm करेगी।`,
    seoDetails: `हाँ, Craftoza SEO work अलग service के रूप में करता है:
- One-time SEO foundation: ₹4,999 से — scoped technical/on-page review, metadata/headings, indexability और sitemap checks, basic structured-data recommendations.
- Ongoing SEO support: ₹9,999/month से — agreed scope के अनुसार keyword/content optimization, technical monitoring और progress report.

Final price website size, target location, competition, content needs और agreed deliverables पर निर्भर करेगी। Ad spend, paid tools, बड़ी मात्रा में content production और link-building शामिल नहीं हैं, जब तक quote में साफ़ न लिखा हो। SEO discoverability बेहतर कर सकता है, लेकिन ranking, traffic या sales की guarantee नहीं है। Tailored scope के लिए website URL, target location और goal बताएँ।`,
    shiprocketDetails: 'हाँ, compatible Shopify, WooCommerce या custom store के लिए Shiprocket integration scope किया जा सकता है। Platform और workflow के अनुसार order sync, shipment creation, labels, serviceability/rates और tracking जोड़े जा सकते हैं। यह base e-commerce price में अपने-आप शामिल नहीं है; platform, Shiprocket account/API access और required flow देखकर team integration price confirm करेगी। Shiprocket subscription और shipping charges अलग हैं।',
    paymentGatewayDetails: 'हाँ, payment gateway setup जोड़ा जा सकता है। Basic setup e-commerce estimates में शामिल है (Shopify payment/shipping setup ₹5,000; custom PHP payment integration ₹5,000; Node.js + React/Vite ₹7,000)। Advanced checkout, multiple gateways, subscriptions या custom workflows का खर्च बढ़ सकता है। Gateway approval, supported payment methods, KYC और transaction fees provider पर निर्भर हैं; provider fees अलग हैं। Platform और पसंदीदा provider बताएँ, team scoped quote देगी।',
    integrationDetails: 'हाँ, platform/provider support और access उपलब्ध होने पर third-party services और APIs integrate किए जा सकते हैं। Quote provider, platform, data flow और required testing पर निर्भर करेगा; provider subscription/usage fees अलग होंगी। Integration का नाम, platform और अपेक्षित काम बताएँ।',
    educationDetails: `Education website के विकल्प:
- School, college, coaching या institute website: 5 तक pages वाली basic site ₹7,999 से। Scope में home/about, courses/programs, faculty, admission/enquiry forms, contact, notices और responsive design आ सकते हैं।
- LMS/student portal: custom scope PHP में ₹75,000+, दूसरे stacks में ₹85,000+ या Node.js + React/Vite में ₹1,00,000+ से। ज़रूरत के अनुसार student/teacher/admin accounts, lessons, video access, quizzes, progress tracking, certificates, fees/payment integration और admin dashboard शामिल हो सकते हैं।
- SEO अलग है: one-time foundation ₹4,999 से या ongoing support ₹9,999/month से।

Advanced LMS modules, content migration, OTP/SMS, video hosting, payment fees और third-party subscriptions से quote बढ़ सकता है या अलग charge हो सकता है। सही estimate के लिए institution type, courses/users की संख्या और सिर्फ admission enquiries चाहिए या पूरा learning portal—यह बताएँ।`,
    newBusinessPlan: 'अगर आप नया business शुरू कर रहे हैं, तो मेरी पहली सलाह Web Development से शुरुआत है। Shopify या WooCommerce पर responsive business website या e-commerce store बनवाएँ। business website की शुरुआती कीमत ₹7,999 से है। बताइए आपको enquiries, bookings, online sales, SEO या security में से क्या चाहिए।',
    languageChanged: 'बिल्कुल — इस बातचीत में मैं हिंदी में ही जवाब दूँगा। बताइए, आपको किस चीज़ में मदद चाहिए?',
    openers: ['इस सेवा की जानकारी:', 'यह सेवा इस तरह काम करती है:'],
    starting: 'शुरुआती कीमत',
    scope: 'अंतिम कीमत तय सुविधाओं, content, integrations और काम के दायरे पर निर्भर करती है। काम शुरू होने से पहले हम स्पष्ट करेंगे कि quote में क्या-क्या शामिल है।',
    contact: 'अपनी ज़रूरत के अनुसार अनुमान पाने के लिए “मुफ्त quote पाएँ” विकल्प से जानकारी भेजें।',
    payment: 'भुगतान की शर्तें: काम शुरू होने से पहले 50% अग्रिम और बाकी 50% काम पूरा होने पर, अंतिम handover से पहले देना होगा।',
    process: 'काम के चरण: आपके लक्ष्य और ज़रूरतें समझना → काम का दायरा और quote तय करना → 50% अग्रिम → design/development → समीक्षा और testing → बाकी भुगतान और handover। समय-सीमा और revisions की शर्तें project scope में तय होंगी।',
    platform: 'हाँ। काम के अनुसार Shopify, Wix, WordPress/WooCommerce या custom build सही हो सकता है। सुझाव देने से पहले हम आपके products/content, ज़रूरी features, integrations, budget और आगे maintenance कौन करेगा—यह समझेंगे।',
    extraPagePrice: 'सूचीबद्ध starter business website ₹7,999 से शुरू होती है और इसमें 5 तक pages हैं। 5 से अधिक pages इस starter scope से बाहर हैं; catalog में हर अतिरिक्त page की fixed कीमत नहीं दी गई है। कुल pages, अलग-अलग layouts, content और forms/integrations जैसे features के अनुसार quote तय होगा। कितने pages चाहिए और उनमें से कितने अलग design वाले होंगे, यह बताएँ—team exact quote देगी।',
    time: 'एक साधारण website में लगभग 5–10 दिन लग सकते हैं। Video delivery footage की लंबाई और editing की ज़रूरतों पर निर्भर है। Cybersecurity का समय systems और authorized scope पर निर्भर करता है। Scope देखकर realistic schedule बताया जाएगा; यह अनुमान है, guaranteed deadline नहीं।',
    softwareAvailability: 'Custom standalone software development Craftoza की standard listed service नहीं है। Craftoza Web Development, SEO, Cybersecurity और Video Editing देता है; education websites/LMS को requirements के अनुसार Web Development के scope में रखा जा सकता है। Custom app का scope team capacity और requirements पर निर्भर करेगा।',
    revision: 'Single video और single graphic सेवाओं में एक revision शामिल है। दूसरी सेवाओं के लिए review rounds और revision में क्या शामिल होगा, यह काम शुरू होने से पहले quote में तय कर लें।',
    hosting: 'हर package में domain, hosting, paid platform plans, third-party subscriptions, ad spend या paid licenses शामिल हैं या नहीं—यह पहले से तय नहीं है। Quote मंज़ूर करने से पहले इन संभावित खर्चों की स्पष्ट जानकारी लें।',
    generic: 'मैं Craftoza की सेवाओं, शुरुआती कीमत, काम के दायरे, समय, भुगतान की शर्तों और काम करने के तरीके के बारे में बता सकता हूँ। आप क्या बनवाना चाहते हैं और उसमें कौन-से ज़रूरी features या deadline हैं?',
    serviceList: 'Craftoza Web Development, SEO, Cybersecurity और Video Editing देता है। Education websites/LMS को Web Development के scope में बना सकते हैं। बताइए आपको क्या चाहिए, मैं उसी service का scope और शुरुआती कीमत बताऊँगा।',
    priceIntro: 'मौजूदा सूची में शुरुआती कीमतें',
    videoContactNote: 'Professional editing की exact कीमत के लिए video की लंबाई, footage और deliverables के साथ हमारी video-editing team से संपर्क करें।',
    unpriced: 'Paid digital marketing campaigns, redesign और cybersecurity की कीमत काम का दायरा देखने के बाद तय होती है।',
    securityNote: 'Cybersecurity का काम केवल आपके अपने या आपके द्वारा अधिकृत systems तक सीमित है।',
    results: 'Ranking, sales या किसी business result की guarantee नहीं दी जाती। काम, channels, reporting और मापने योग्य goals को तय scope में स्पष्ट किया जा सकता है।',
  },
  hinglish: {
    greetings: ['Hi! Main Craftoza AI hoon. Aapki kis tarah madad kar sakta hoon?', 'Hello! Main Craftoza AI hoon. Bataiye, main aapki kya help karun?'],
    answerOpeners: ['Iska practical jawab:', 'Short breakdown:'],
    identity: 'Main Craftoza AI hoon—Craftoza website ka built-in automated service assistant. Main Craftoza ke service catalog aur FAQs se jawab deta hoon aur quote start karne mein help kar sakta hoon; main human project manager nahi hoon.',
    creator: 'Yeh assistant Craftoza website ka part hai aur Craftoza ki service information ke basis par answer karta hai. Kisi individual developer ya founder ka verified naam yahan available nahi hai.',
    supportEmail: `Craftoza support email: ${supportEmail}.`,
    supportWhatsApp: `Support ke liye WhatsApp par ${supportWhatsAppDisplayNumber} ko message karein. Yeh WhatsApp-only support line hai; normal voice calls receive nahi kar sakte.`,
    externalContact: 'Third-party providers ke verified contact details mere paas nahi hain. Please us provider ka official support channel use karein.',
    otherWebsite: 'Main Craftoza ka AI assistant hoon. Main Craftoza ki services, pricing aur project questions mein help kar sakta hoon, lekin kisi aur website ki details verify ya uska support nahi de sakta. Craftoza se related koi bhi sawal poochhein—main poori koshish karunga. Aapko kis cheez mein help chahiye?',
    unableToHelp: 'Mujhe khed hai ki main is baar aapki help nahi kar paya. Aap mujhse Craftoza se related koi aur question pooch sakte hain; main poori koshish karunga.',
    company: 'Craftoza ek digital services studio hai jo Web Development, SEO, Cybersecurity aur Video Editing offer karta hai. Education websites aur LMS projects Web Development scope mein aate hain.',
    capabilities: 'Main Web Development, separate SEO pricing, Cybersecurity, Video Editing aur education website/LMS scope aur starting prices explain kar sakta hoon; options compare karne aur quote details collect karne mein help karunga. Custom price aur schedule team requirements review ke baad confirm karegi.',
    recommendIntro: 'Aapki details ke hisaab se yeh service sabse suitable lagti hai:',
    recommendAsk: 'Accurate suggestion ke liye batayein aapko website/e-commerce store, SEO, education website/LMS, security review/hardening ya Reels, YouTube, ads ke liye video editing chahiye. Approx budget bhi share karein.',
    preferenceNoted: 'Samajh gaya—main us option ko hata dunga aur aage uski recommendation nahi dunga. Batayein aapko kis tarah ka kaam karwana hai; main baaki relevant options par focus karunga.',
    ecommerceRecommendation: 'Agar aap products online sell karna chahte hain, toh normal business website se e-commerce store better fit hai. Shopify e-commerce ₹35,000+, PHP custom e-commerce ₹75,000+, other custom stacks ₹85,000+, aur Node.js + React/Vite ₹1,00,000+ se start hone ka estimate hai—yeh final fixed quotes nahi hain. Normal business website alag starter scope hai: ₹7,999 mein up to 5 pages. Shopify ya custom ka choice catalog, integrations, ongoing platform costs aur aap store kaise manage karenge us par depend karega. Kitne products aur kaunsa platform plan kar rahe hain?',
    ecommerceDetails: `E-commerce scope mein yeh features aa sakte hain:
- Storefront/UI/UX: responsive home, about, contact, product/category pages, search/filters, cart aur checkout
- Content/trust: privacy, terms, shipping, returns/refund policies aur SEO foundations
- Orders/delivery: payment gateway setup, order confirmation, customer accounts, OTP verification, shipping/order tracking aur returns/refunds
- Operations: admin dashboard mein products, stock, orders, customers, discounts aur content; custom build ke liye backend, APIs aur database
- QA/launch: responsive/accessibility checks, API/payment-flow testing, basic security aur deployment

Starting estimates (INR):
- Shopify: ₹35,000+ — theme/UI ₹8,000; catalog/store setup ₹8,000; pages/policies ₹5,000; payment/shipping setup ₹5,000; admin/order setup ₹4,000; QA/launch ₹5,000. Shopify hosted platform aur standard admin deta hai; custom backend included nahi hai.
- WooCommerce: WordPress setup, theme/plugins, catalog aur integrations ke hisaab se custom quote; abhi iska fixed starting rate listed nahi hai.
- Custom PHP: ₹75,000+ — UI/UX ₹10,000; frontend ₹20,000; backend/API ₹18,000; database ₹7,000; payment integration ₹5,000; admin panel ₹8,000; QA/deployment ₹7,000.
- Other custom stacks: ₹85,000+ starting estimate.
- Node.js + React/Vite: ₹1,00,000+ — UI/UX ₹12,000; frontend ₹25,000; backend/API ₹25,000; database ₹8,000; payment integration ₹7,000; admin panel ₹10,000; QA/deployment ₹13,000. Iski pricing higher hai aur ise fast loading ke liye optimize kar sakte hain; actual speed implementation, hosting aur assets par depend karti hai.

Extra pages/layouts, large catalog, custom OTP/SMS, shipping/inventory integrations, advanced returns aur custom workflows se estimate badhega. SEO separate hai: setup ₹4,999 one-time se ya ongoing SEO ₹9,999/month se. Paid ads aur social content separately quote honge. Gateway, SMS, hosting, domain aur platform subscription charges alag hain unless written quote mein included hon. Products count, platform aur key features batayein; team scope ke hisaab se final quote confirm karegi.`,
    seoDetails: `Haan, Craftoza SEO work ko separately priced service ke roop mein karta hai:
- One-time SEO foundation: ₹4,999 se — scoped technical/on-page review, metadata/headings, indexability aur sitemap checks, basic structured-data recommendations.
- Ongoing SEO support: ₹9,999/month se — agreed scope ke according keyword/content optimization, technical monitoring aur progress report.

Final price website size, target location, competition, content needs aur agreed deliverables par depend karegi. Ad spend, paid tools, large-scale content production aur link-building included nahi hain unless quote mein clearly listed hon. SEO discoverability improve kar sakta hai, lekin ranking, traffic ya sales guarantee nahi hoti. Tailored scope ke liye website URL, target location aur goal share karein.`,
    shiprocketDetails: 'Haan, compatible Shopify, WooCommerce ya custom store ke liye Shiprocket integration scope ho sakta hai. Platform aur workflow ke hisaab se order sync, shipment creation, labels, serviceability/rates aur tracking connect kiye ja sakte hain. Yeh base e-commerce price mein automatically included nahi hai; platform, Shiprocket account/API access aur required flow check karke team integration price confirm karegi. Shiprocket subscription aur shipping charges alag hain.',
    paymentGatewayDetails: 'Haan, payment gateway setup add kiya ja sakta hai. Basic setup e-commerce estimates mein covered hai (Shopify payment/shipping setup ₹5,000; custom PHP payment integration ₹5,000; Node.js + React/Vite ₹7,000). Advanced checkout, multiple gateways, subscriptions ya custom workflows ka extra charge ho sakta hai. Provider approval, supported methods, KYC aur transaction fees gateway par depend karte hain; provider fees alag hain. Platform aur preferred provider batayein, team scoped quote degi.',
    integrationDetails: 'Haan, platform/provider support aur access available ho toh third-party services aur APIs integrate kar sakte hain. Quote provider, platform, data flow aur required testing par depend karega; provider subscription/usage fees alag hongi. Integration ka naam, platform aur expected workflow batayein.',
    educationDetails: `Education website options:
- School, college, coaching ya institute website: up to 5 pages wali basic site ₹7,999 se. Scope mein home/about, courses/programs, faculty, admission/enquiry forms, contact, notices aur responsive design aa sakte hain.
- LMS/student portal: custom scope PHP mein ₹75,000+, other stacks mein ₹85,000+ ya Node.js + React/Vite mein ₹1,00,000+ se. Requirements ke according student/teacher/admin accounts, lessons, video access, quizzes, progress tracking, certificates, fees/payment integration aur admin dashboard include ho sakte hain.
- SEO separate hai: one-time foundation ₹4,999 se ya ongoing support ₹9,999/month se.

Advanced LMS modules, content migration, OTP/SMS, video hosting, payment fees aur third-party subscriptions se quote badh sakta hai ya separate charge ho sakta hai. Accurate estimate ke liye institution type, courses/users count aur sirf admission enquiries chahiye ya full learning portal—yeh batayein.`,
    newBusinessPlan: 'Agar aap naya business start kar rahe hain, meri pehli recommendation Web Development se shuruaat hai. Shopify ya WooCommerce par responsive business website ya e-commerce store banayein. Business website ki starting scope ₹7,999 se hai. Batayein aapko enquiries, bookings, online sales, SEO ya security mein se kya chahiye.',
    languageChanged: 'Bilkul — is conversation mein main Hinglish mein hi reply karunga. Bataiye, aapko kis cheez mein help chahiye?',
    openers: ['Is service ka useful overview:', 'Yeh service is tarah kaam karti hai:'],
    starting: 'Starting price',
    scope: 'Final quote agreed features, content, integrations aur project scope par depend karta hai. Kaam start hone se pehle hum clearly confirm karte hain ki quote mein kya included hai.',
    contact: 'Tailored estimate ke liye “Get a Free Quote” se apni requirements share karein.',
    payment: 'Payment terms: kaam start hone se pehle 50% advance aur baaki 50% completion par, final handover se pehle.',
    process: 'Process: aapke goals aur requirements samajhna → scope aur quote agree karna → 50% advance → design/build → review aur testing → remaining payment aur handover. Timeline aur revision terms project scope mein confirm hote hain.',
    platform: 'Haan. Project ke hisaab se Shopify, Wix, WordPress/WooCommerce ya custom build suitable ho sakta hai. Recommendation se pehle products/content, required features, integrations, budget aur maintenance kaun karega—yeh check karte hain.',
    extraPagePrice: 'Listed starter business website ₹7,999 se hai aur ismein up to 5 pages hain. 5 se zyada pages starter scope se bahar hain; catalog mein per-page extra rate fixed nahi hai. Total pages, unique layouts, content aur forms/integrations jaise features ke hisaab se quote change hoga. Kitne pages chahiye aur kitne alag layouts honge, batayein—team exact quote de sakti hai.',
    time: 'Simple website mein around 5–10 din lag sakte hain. Video turnaround footage length aur edit requirements par depend karta hai. Cybersecurity ka timeline authorized scope aur systems par depend karega. Scope review ke baad realistic schedule confirm hoga; yeh estimate hai, guaranteed deadline nahi.',
    softwareAvailability: 'Custom standalone software development Craftoza ki standard listed service nahi hai. Craftoza Web Development, SEO, Cybersecurity aur Video Editing offer karta hai; education websites/LMS ko requirements ke hisaab se Web Development scope mein rakh sakte hain. Custom app ka scope team capacity aur requirements par depend karega.',
    revision: 'Single video aur single graphic offerings mein one revision listed hai. Baaki services ke liye review rounds aur revision ka scope quote mein work start hone se pehle agree karna chahiye.',
    hosting: 'Har package mein domain, hosting, paid platform plans, third-party subscriptions, ad spend ya paid licenses included hone ki guarantee nahi hai. Quote approve karne se pehle possible extra costs clearly confirm kar lein.',
    generic: 'Main Craftoza services, starting prices, scope, timelines, payment terms aur process explain kar sakta hoon. Aap kya build karna chahte hain aur kaunse key features ya deadline hain?',
    serviceList: 'Craftoza Web Development, SEO, Cybersecurity aur Video Editing offer karta hai. Education websites/LMS ko Web Development scope mein bana sakte hain. Batayein aapko kya chahiye, main usi service ka scope aur starting price bataunga.',
    priceIntro: 'Current listed starting prices',
    videoContactNote: 'Professional editing ki exact price ke liye video length, footage aur deliverables ke saath hamari video-editing team se contact karein.',
    unpriced: 'Paid digital marketing campaigns, redesign aur cybersecurity ka quote scope review ke baad diya jata hai.',
    securityNote: 'Cybersecurity work sirf aapke own ya authorized systems tak limited hai.',
    results: 'Rankings, sales ya kisi business result ki guarantee nahi hoti. Work, channels, reporting aur measurable goals ko agreed scope mein clear kar sakte hain.',
  },
}

const priceQuestion = /\b(cost|price|pricing|kitna|kitne|kharcha|kharche|rate|budget|charge|charges|rupee|rupees|rupaye|starting|estimate)\b/u
const timeQuestion = /\b(time|timeline|kitne din|kitna time|kab tak|duration|delivery|launch|days|weeks|how long|complete)\b/u
const priceQuestionHindi = ['कितना', 'कितनी', 'कितने', 'खर्च', 'कीमत', 'मूल्य', 'रेट', 'लागत']
const timeQuestionHindi = ['समय', 'कितने दिन', 'कितनी देर', 'कब तक', 'अवधि', 'दिन', 'हफ्ते', 'महीने', 'बनेगा', 'बनने में']

function isPriceQuestion(message) {
  return priceQuestion.test(message) || includesAny(message, priceQuestionHindi)
}

function isTimeQuestion(message) {
  return timeQuestion.test(message) || includesAny(message, timeQuestionHindi)
}

function isAdditionalPageQuestion(message) {
  const pageCount = message.match(/\b(\d+)\s*(?:pages?|पेज|पृष्ठ)\b/u)
  const morePages = includesAny(message, [
    'more page', 'extra page', 'additional page', 'over 5 page', 'above 5 page',
    'more than 5 page', '5 or more page', '5+ page', 'beyond 5 page',
    'jyada page', 'zyada page', 'adhik page', 'upar page', 'se jyada',
    'se zyada', 'se adhik', 'अधिक पेज', 'ज्यादा पेज', 'ज़्यादा पेज',
    'अतिरिक्त पेज', 'से अधिक पेज', 'से ज्यादा पेज', 'से ज़्यादा पेज',
  ])
  return Boolean(pageCount && Number(pageCount[1]) > 5)
    || (includesAny(message, ['page', 'pages', 'पेज', 'पृष्ठ']) && morePages)
}

function isSeoQuestion(message) {
  return includesAny(message, [
    'seo', 'search engine optimization', 'search engine optimisation',
    'organic search', 'keyword research', 'technical seo', 'on page seo',
    'search ranking', 'सर्च इंजन ऑप्टिमाइजेशन', 'एसईओ',
  ])
}

function isShiprocketQuestion(message) {
  return includesAny(message, ['shiprocket', 'ship rocket'])
}

function isPaymentGatewayQuestion(message) {
  return includesAny(message, [
    'payment gateway', 'payment integration', 'integrate payment',
    'add payment', 'payment provider', 'razorpay', 'payu', 'stripe',
    'paypal', 'cashfree', 'पेमेंट गेटवे', 'भुगतान गेटवे',
  ])
}

function isIntegrationQuestion(message) {
  return isShiprocketQuestion(message)
    || isPaymentGatewayQuestion(message)
    || includesAny(message, [
      'integration', 'integrate', 'api connection', 'connect an api',
      'connect api', 'third party app', 'third party service',
      'plugin', 'integrate kar', 'integration kar', 'जोड़ सकते',
      'जोड़ना', 'इंटीग्रेशन',
    ])
}

function isEducationWebsiteQuestion(message) {
  const educationTopic = includesAny(message, [
    'education', 'educational', 'school', 'college', 'coaching', 'institute',
    'academy', 'shiksha', 'शिक्षा', 'शैक्षणिक', 'स्कूल', 'कॉलेज', 'कोचिंग',
    'संस्थान', 'अकादमी',
  ])
  const educationProject = includesAny(message, [
    'website', 'web site', 'site', 'portal', 'lms', 'learning management',
    'online course', 'course platform', 'admission', 'enquiry', 'student',
    'teacher', 'build', 'create', 'price', 'pricing', 'rate', 'feature',
    'quote', 'banwana', 'banani', 'chahiye', 'कीमत', 'लागत', 'बनवाना',
    'वेबसाइट', 'पोर्टल', 'कोर्स', 'प्रवेश', 'विद्यार्थी',
  ])

  return educationTopic && educationProject
    || includesAny(message, ['learning management system', 'e learning platform', 'e learning website', 'admission portal', 'student portal'])
}

export function isQuoteRelevant(message, services) {
  const normalized = normalizeMessage(message)
  const excluded = excludedServiceSlugs(normalized)
  return includesAny(normalized, ['shopify', 'wix', 'wordpress', 'woocommerce', 'platform', 'प्लेटफॉर्म', 'प्लेटफार्म'])
    || isIntegrationQuestion(normalized)
    || (isSeoQuestion(normalized) && !excluded.has('seo'))
    || (isEducationWebsiteQuestion(normalized) && !excluded.has('web-development'))
    || matchingServiceOutsideExclusions(normalized, services, excluded).length > 0
    || isPriceQuestion(normalized)
    || isTimeQuestion(normalized)
    || isAdditionalPageQuestion(normalized)
}

export function isWebsiteEstimateRequest(message) {
  const normalized = normalizeMessage(message)
  const hasWebsiteProject = includesAny(normalized, [
    'website', 'web site', 'web development', 'ecommerce', 'e commerce',
    'online store', 'shopify', 'woocommerce', 'school website',
    'education website', 'lms', 'student portal', 'वेबसाइट', 'वेब साइट',
    'ऑनलाइन स्टोर', 'ई कॉमर्स',
  ])
  const wantsBuild = includesAny(normalized, [
    'need a website', 'need website', 'want a website', 'want website',
    'build a website', 'build website', 'create a website', 'make a website',
    'develop a website', 'website chahiye', 'site chahiye', 'website ban',
    'site ban', 'banwana', 'banani', 'बनवाना', 'बनानी', 'बनाना',
  ]) || /\b(?:need|want)\s+(?:an?\s+)?(?:[\p{L}\p{N}]+\s+){0,2}website\b/u.test(normalized)
  const asksWebsitePrice = isPriceQuestion(normalized) && hasWebsiteProject
  const asksPagePrice = isPriceQuestion(normalized) && isAdditionalPageQuestion(normalized)
  const serviceOnlyQuestion = !wantsBuild && (
    (isSeoQuestion(normalized) && !includesAny(normalized, ['website price', 'website cost', 'ecommerce website', 'website ban']))
    || (isIntegrationQuestion(normalized) && !includesAny(normalized, ['website price', 'website cost', 'ecommerce website', 'website ban']))
  )

  return !serviceOnlyQuestion && (wantsBuild && hasWebsiteProject || asksWebsitePrice || asksPagePrice)
}

function getStartingPrice(service) {
  const prices = service.packages
    .map((item) => item.price)
    .filter((price) => typeof price === 'number')
  const price = prices.length ? Math.min(...prices) : service.startingPrice
  return typeof price === 'number' ? `₹${price.toLocaleString('en-IN')}` : null
}

export function calculateWebsiteEstimate({ type, pages, stack, features = [] }, services) {
  const webService = services.find((service) => service.slug === 'web-development')
  const seoService = services.find((service) => service.slug === 'seo')
  const webPackages = webService?.packages || []
  const packageByName = (name) => webPackages.find((item) => item.name === name)
  const customPackageNames = {
    php: 'Custom e-commerce (PHP)',
    'other-stack': 'Custom e-commerce (other stack)',
    'node-react-vite': 'Custom e-commerce (Node.js + React/Vite)',
  }
  let basePackage

  if (type === 'ecommerce') {
    if (stack === 'shopify') basePackage = packageByName('Shopify e-commerce')
    else if (stack === 'woocommerce') basePackage = null
    else basePackage = packageByName(customPackageNames[stack])
  } else if (stack === 'standard') {
    basePackage = packageByName('Business website')
  } else {
    basePackage = packageByName(customPackageNames[stack])
  }

  const seoSetupPackage = seoService?.packages.find((item) => item.name === 'One-time SEO foundation')
  const monthlySeoPackage = seoService?.packages.find((item) => item.name === 'Ongoing SEO support')
  const selectedFeatures = new Set(features)
  const seoSetupPrice = selectedFeatures.has('seo-setup') && typeof seoSetupPackage?.price === 'number'
    ? seoSetupPackage.price
    : 0
  const monthlySeoPrice = selectedFeatures.has('seo-monthly') && typeof monthlySeoPackage?.price === 'number'
    ? monthlySeoPackage.price
    : null
  const includedPaymentGateway = type === 'ecommerce'
    && stack !== 'woocommerce'
    && Boolean(basePackage)
    && selectedFeatures.has('payment-gateway')
  const pricedFeatures = [
    ...(seoSetupPrice ? [{ id: 'seo-setup', price: seoSetupPrice }] : []),
    ...(monthlySeoPrice ? [{ id: 'seo-monthly', price: monthlySeoPrice, recurring: true }] : []),
    ...(includedPaymentGateway ? [{ id: 'payment-gateway', included: true }] : []),
  ]
  const unpricedFeatures = features.filter((feature) => (
    !['none', 'seo-setup', 'seo-monthly'].includes(feature)
    && !(feature === 'payment-gateway' && includedPaymentGateway)
  ))
  const basePrice = typeof basePackage?.price === 'number' ? basePackage.price : null
  const oneTimeStartingPrice = basePrice === null ? null : basePrice + seoSetupPrice
  const hasFivePageStarter = basePackage?.name === 'Business website'

  return {
    basePackageName: basePackage?.name || null,
    basePrice,
    oneTimeStartingPrice,
    monthlySeoPrice,
    pageCount: pages,
    extraPages: hasFivePageStarter ? Math.max(0, pages - 5) : null,
    pageCountNeedsScope: !hasFivePageStarter,
    pricedFeatures,
    unpricedFeatures,
    requiresManualQuote: basePrice === null,
  }
}

function getPriceUnit(service, language) {
  const units = language === 'hi'
    ? { project: 'प्रोजेक्ट', video: 'वीडियो', design: 'डिज़ाइन', store: 'स्टोर', website: 'वेबसाइट' }
    : { project: 'project', video: 'video', design: 'design', store: 'store', website: 'website' }
  return units[service.priceUnit] || service.priceUnit
}

function getServiceDetails(service, language, words) {
  const description = guidance[service.slug]?.[language] || guidance[service.slug]?.en || service.summary
  const price = getStartingPrice(service)
  const unit = getPriceUnit(service, language)
  return `${service.title}: ${description}${price ? ` ${words.starting}: ${price} / ${unit}.` : ''}`
}

function isRecommendationQuestion(message) {
  return includesAny(message, [
    'best for me', 'best service', 'which service', 'what should i choose',
    'recommend', 'recommendation', 'suggest a service', 'suitable for me',
    'mere liye', 'mere liye kya', 'kaunsa best', 'kaun sa best', 'kya sahi rahega',
    'kya behtar', 'kaunsi service', 'kaun si service', 'salah', 'sujhav',
    'मेरे लिए', 'कौन सी सेवा', 'कौन-सी सेवा', 'क्या चुनूँ', 'क्या सही रहेगा',
    'क्या बेहतर', 'सुझाव', 'सलाह',
  ])
}

function isEcommerceUseCase(message) {
  return includesAny(message, [
    'ecommerce', 'e commerce', 'online store', 'sell products', 'selling products',
    'online shop', 'product store', 'shopify', 'woocommerce',
    'products online', 'sell online', 'online selling', 'product bech',
    'samaan bech', 'online dukaan', 'ऑनलाइन स्टोर', 'ई कॉमर्स', 'उत्पाद बेच',
    'सामान बेच', 'ऑनलाइन बेचना',
  ])
}

function isEcommerceDetailsQuestion(message) {
  return isEcommerceUseCase(message) && includesAny(message, [
    'feature', 'features', 'include', 'included', 'milenge', 'milega', 'list',
    'what do i get', 'what comes', 'kya kya', 'kya milega', 'kya kya hoga',
    'क्या मिलेगा', 'क्या-क्या', 'सुविधा', 'फीचर', 'लिस्ट',
  ])
}

function isStartingBusinessQuestion(message) {
  return includesAny(message, [
    'start a business', 'starting a business', 'start my business',
    'starting my business', 'new business', 'business start', 'start business',
    'business shuru', 'business suru', 'naya business', 'naya vyapar',
    'vyapar shuru', 'business shuru kar', 'business start kar',
    'व्यवसाय शुरू', 'व्यापार शुरू', 'बिजनेस शुरू', 'बिज़नेस शुरू',
    'नया बिजनेस', 'नया व्यवसाय', 'नया व्यापार',
  ])
}

function isSoftwareQuestion(message) {
  return includesAny(message, [
    'software',
    'software work', 'software development', 'custom software', 'software ban', 'software bana',
    'software kaam', 'software kam', 'software project', 'software product', 'app development',
    'सॉफ्टवेयर का काम', 'सॉफ्टवेयर काम', 'सॉफ्टवेयर डेवलपमेंट', 'सॉफ्टवेयर बन', 'सॉफ्टवेयर प्रोजेक्ट',
  ])
}

function isGreetingOnly(message) {
  return /^(?:(?:hi+|hello+|hey+)(?:\s+(?:hi+|hello+|hey+))*|namaste|namaskar|good morning|good evening|नमस्ते|नमस्कार|हेलो|हाय)$/u.test(message)
}

function isSupportEmailQuestion(message) {
  const mentionsEmail = includesAny(message, ['email', 'e mail', 'mail id', 'ईमेल', 'मेल आईडी'])
  const asksForContact = includesAny(message, [
    'support', 'contact', 'craftoza', 'company', 'team', 'customer care',
    'your email', 'our email', 'aapka email', 'aapka mail', 'email kya',
    'email bata', 'email chahiye', 'email de do', 'ईमेल', 'मेल आईडी',
  ])
  const shorthandRequest = /^(?:(?:support|support team|contact|craftoza|company|team)\s+)?(?:e mail|email|mail)(?:\s+(?:id|address))?$/u.test(message)
  const unrelatedEmailUse = includesAny(message, [
    'email marketing', 'email campaign', 'email template', 'email field',
    'email form', 'email validation', 'email verification', 'email database',
    'email login', 'customer email',
  ])
  return mentionsEmail && !unrelatedEmailUse && (asksForContact || shorthandRequest)
}

function isSupportPhoneQuestion(message) {
  const mentionsPhone = includesAny(message, [
    'contact number', 'contact no', 'phone number', 'phone no', 'mobile number',
    'mobile no', 'whatsapp number', 'whatsapp no', 'number to contact', 'support number',
    'your phone', 'your number', 'phone', 'can i call', 'call you', 'call us', 'call kar',
    'contact no kya', 'phone kya', 'contact number kya', 'कॉन्टैक्ट नंबर',
    'संपर्क नंबर', 'फोन', 'फोन नंबर', 'मोबाइल नंबर', 'व्हाट्सएप नंबर', 'कॉल कर',
  ])
  const asksForContact = includesAny(message, [
    'support', 'contact', 'craftoza', 'company', 'team', 'customer care',
    'your phone', 'your number', 'can i call', 'call you', 'call us', 'call kar',
    'number chahiye', 'number bata', 'number de', 'number kya', 'कॉन्टैक्ट',
    'संपर्क', 'सपोर्ट', 'सहायता',
  ])
  const shorthandRequest = /^(?:(?:support|support team|contact|craftoza|company|team)\s+)?(?:phone|phone number|mobile number|contact number|contact no|whatsapp number|support number)$/u.test(message)
  const unrelatedPhoneUse = includesAny(message, [
    'phone field', 'number field', 'phone input', 'number input',
    'checkout', 'otp', 'database', 'login form', 'contact form field',
  ])
  return mentionsPhone && !unrelatedPhoneUse && (asksForContact || shorthandRequest)
}

function isThirdPartyContactQuestion(message) {
  const providerMentioned = includesAny(message, [
    'shopify', 'woocommerce', 'shiprocket', 'razorpay', 'payu',
    'stripe', 'paypal', 'cashfree', 'google', 'meta',
  ])
  const asksForContact = includesAny(message, [
    'email', 'mail id', 'phone', 'mobile', 'number', 'call',
    'contact', 'support', 'customer care', 'ईमेल', 'फोन', 'नंबर', 'संपर्क',
  ])
  const unrelatedFieldQuestion = includesAny(message, [
    'checkout', 'form field', 'email field', 'phone field', 'number field',
    'otp', 'database', 'login form', 'customer email',
  ])
  return providerMentioned
    && asksForContact
    && !unrelatedFieldQuestion
    && !includesAny(message, ['craftoza'])
}

function isOtherWebsiteQuestion(rawMessage, normalizedMessage) {
  const mentionsOtherSite = includesAny(normalizedMessage, [
    'other website', 'another website', 'third party website', 'their website',
    'that website', 'other site', 'another site', 'someone else s website',
    'website kisi aur ki', 'kisi aur website', 'kisi aur ki website',
    'dusri website', 'doosri website', 'दूसरी वेबसाइट', 'अन्य वेबसाइट',
    'किसी और की वेबसाइट', 'किसी दूसरी वेबसाइट',
  ])
  const knownExternalSiteNames = [
    'amazon', 'flipkart', 'myntra', 'meesho', 'ebay', 'walmart',
    'facebook', 'instagram', 'youtube', 'zomato', 'swiggy', 'netflix',
    'github', 'linkedin', 'wikipedia',
  ]
  const mentionsKnownExternalSite = knownExternalSiteNames.some((name) => normalizedMessage.includes(name))
    && includesAny(normalizedMessage, ['website', 'web site', 'site', 'homepage', 'home page'])
  const mentionsDomain = /(?:https?:\/\/|www\.)[^\s]+|\b[a-z0-9-]+\.(?:com|in|org|net|co|io|app|ai|gov|edu)(?:\.[a-z]{2})?\b/iu.test(rawMessage)
  const asksForInformation = includesAny(normalizedMessage, [
    'what is', 'what are', 'what does', 'which', 'how much', 'tell me',
    'show me', 'details', 'features', 'who owns', 'who made', 'review',
    'information', 'about', 'question', 'help', 'problem', 'issue',
    'price', 'cost', 'contact', 'support',
    'how does', 'how to access', 'is it', 'status', 'down', 'working',
    'kya hai', 'kaun', 'batao', 'bataiye', 'jankari', 'ke bare me',
    'की जानकारी', 'किसकी', 'क्या है', 'बताइए', 'बताओ', 'कीमत', 'कौन',
  ]) || isPriceQuestion(normalizedMessage)
  const asksToBuild = includesAny(normalizedMessage, [
    'build', 'create', 'make', 'develop', 'design', 'redesign', 'revamp',
    'need a website', 'want a website', 'website chahiye', 'site chahiye',
    'website ban', 'site ban', 'banwana', 'banani', 'bana do', 'बनवाना',
    'बनानी', 'बनाना',
  ])

  return (mentionsOtherSite || mentionsKnownExternalSite || mentionsDomain)
    && asksForInformation
    && !asksToBuild
}

function isSupportHelpQuestion(message) {
  return includesAny(message, [
    'how can i contact support', 'how do i contact support', 'contact customer support',
    'contact craftoza', 'how can i reach', 'how do i reach', 'talk to support',
    'speak to support', 'reach support', 'support team se baat',
    'support se baat', 'customer care se baat', 'support chahiye',
    'help chahiye', 'support kaise', 'contact kaise', 'craftoza se contact',
    'सहायता कैसे लें', 'संपर्क कैसे करें', 'सपोर्ट से बात', 'मदद चाहिए संपर्क',
  ])
}

function isHelpFailureFeedback(message) {
  return includesAny(message, [
    'you are not helping', 'you re not helping', 'you are not able to help',
    'you re not able to help', 'you cannot help me', 'you can t help me',
    'you cant help me', 'you are unable to help', 'you re unable to help',
    'you are not useful', 'you are not helpful', 'this is not helpful',
    'you did not answer', 'you didn t answer', 'you have not answered',
    'not able to help me', 'unable to help me', 'cannot answer my question',
    'aap meri help nahi kar pa', 'aap meri madad nahi kar pa',
    'aap meri help nhi kar pa', 'aap meri madad nhi kar pa',
    'aap help nahi kar pa', 'aap madad nahi kar pa',
    'help nahi kar pa rahe', 'madad nahi kar pa rahe',
    'help nhi kar pa rahe', 'madad nhi kar pa rahe',
    'aap se help nahi', 'aap meri help nahi kar rahe',
    'आप मेरी मदद नहीं कर पा रहे', 'आप मदद नहीं कर पा रहे',
    'आप मेरी सहायता नहीं कर पा रहे', 'आप मदद नहीं कर सकते',
    'आप जवाब नहीं दे पा रहे', 'आप मेरी मदद नहीं कर रहे',
  ])
}

function addAnswerOpener(answer, words, variant) {
  const opener = words.answerOpeners[variant % words.answerOpeners.length]
  return `${opener}\n${answer}`
}

export function createAnswer(rawMessage, services, language, variant = 0, languageChanged = false) {
  const message = normalizeMessage(rawMessage)
  const words = copy[language] || copy.en
  const excludedServices = excludedServiceSlugs(message)
  const matchedServices = matchingServiceOutsideExclusions(message, services, excludedServices)
  const asksForPrice = isPriceQuestion(message)
  const asksForTime = isTimeQuestion(message)
  const asksAboutResults = includesAny(message, ['guarantee', 'guaranteed', 'ranking', 'rank on google', 'roi', 'गारंटी', 'रैंकिंग'])
  const greetingVariant = variant % words.greetings.length
  const opener = words.openers[variant % words.openers.length]

  if (languageChanged) return words.languageChanged
  if (isGreetingOnly(message)) {
    const greeting = message.startsWith('hello') || message.startsWith('good ')
      ? words.greetings.length - 1
      : message.startsWith('namaskar') || message.startsWith('नमस्कार')
        ? 1
        : greetingVariant
    return words.greetings[greeting]
  }

  if (isHelpFailureFeedback(message)) return words.unableToHelp

  const asksSupportEmail = isSupportEmailQuestion(message)
  const asksSupportPhone = isSupportPhoneQuestion(message)
  if (isOtherWebsiteQuestion(rawMessage, message)) return words.otherWebsite
  if (isThirdPartyContactQuestion(message)) return words.externalContact
  if (asksSupportEmail && asksSupportPhone) return `${words.supportEmail}\n${words.supportWhatsApp}`
  if (asksSupportEmail) return words.supportEmail
  if (asksSupportPhone) return words.supportWhatsApp
  if (isSupportHelpQuestion(message)) return `${words.supportEmail}\n${words.supportWhatsApp}`

  if (includesAny(message, [
    'who made you', 'who created you', 'who developed you', 'your developer',
    'your creator', 'your founder', 'aapko kisne banaya', 'kisne develop kiya',
    'develop kisne kiya', 'aapko develop', 'kisne develop',
    'kisne banaya', 'aapka developer', 'आपको किसने बनाया', 'किसने बनाया',
    'किसने विकसित', 'आपका developer', 'आपके निर्माता',
  ])) {
    return words.creator
  }

  if (includesAny(message, [
    'who are you', 'your name', 'what is your name', 'what s your name',
    'what is craftoza ai', 'craftoza ai kya hai',
    'aapka naam', 'aap ka naam', 'naam kya hai', 'tum kaun ho',
    'aapka name', 'aap ka name', 'name kya hai',
    'आपका नाम', 'आप कौन हैं', 'आप कौन हो',
  ])) {
    return words.identity
  }

  if (includesAny(message, [
    'what is craftoza', 'about craftoza', 'tell me about craftoza',
    'craftoza kya hai', 'craftoza kya karta', 'craftoza kaun', 'craftoza क्या है',
    'क्राफ्टोज़ा क्या है', 'क्राफ्टोज़ा क्या है', 'क्राफ्टोज़ा क्या करता',
  ])) {
    return words.company
  }

  if (includesAny(message, [
    'what can you do', 'what all can you do', 'how can you help', 'your capabilities',
    'what do you help with', 'aap kya kar sakte', 'aap kya kya karte',
    'what can you help', 'what do you do',
    'aap kis tarah help', 'kya kya kar sakte', 'आप क्या कर सकते',
    'आप क्या क्या कर सकते', 'आप क्या-क्या कर सकते', 'आप कैसे मदद',
    'क्या-क्या कर सकते', 'क्या क्या कर सकते',
  ])) {
    return words.capabilities
  }

  if (excludedServices.size > 0 && matchedServices.length === 0) {
    return addAnswerOpener(words.preferenceNoted, words, variant)
  }

  if (isShiprocketQuestion(message)) {
    return words.shiprocketDetails
  }

  if (isPaymentGatewayQuestion(message)) {
    return words.paymentGatewayDetails
  }

  if (isIntegrationQuestion(message)) {
    return words.integrationDetails
  }

  if (isStartingBusinessQuestion(message) && !isEcommerceUseCase(message)) {
    return words.newBusinessPlan
  }

  if (isEcommerceUseCase(message) && (isEcommerceDetailsQuestion(message) || asksForPrice)) {
    return words.ecommerceDetails
  }

  if (isEcommerceUseCase(message)) {
    return words.ecommerceRecommendation
  }

  if (isEducationWebsiteQuestion(message)) {
    return words.educationDetails
  }

  if (isSoftwareQuestion(message)) {
    return addAnswerOpener(words.softwareAvailability, words, variant)
  }

  if (isRecommendationQuestion(message)) {
    if (isEcommerceUseCase(message)) return words.ecommerceRecommendation

    const recommendedService = matchingServiceOutsideExclusions(message, services, excludedServices)[0]
    if (recommendedService) {
      return `${words.recommendIntro}\n${getServiceDetails(recommendedService, language, words)}\n\n${words.scope}\n${words.contact}`
    }

    return words.recommendAsk
  }

  if (/\b(payment|advance|pay|installment)\b/u.test(message) || includesAny(message, ['भुगतान', 'अग्रिम'])) {
    return addAnswerOpener(`${words.payment}\n\n${words.scope}`, words, variant)
  }

  if (/\b(process|how do you work|steps|kaise kaam|kaise banate)\b/u.test(message) || includesAny(message, ['प्रक्रिया', 'कैसे काम'])) {
    return addAnswerOpener(`${words.process}\n\n${words.payment}`, words, variant)
  }

  if (includesAny(message, ['revision', 'revisions', 'change request', 'बदलाव', 'संशोधन', 'सुधार'])) {
    return addAnswerOpener(`${words.revision}\n\n${words.contact}`, words, variant)
  }

  if (includesAny(message, ['domain', 'hosting', 'extra cost', 'hidden fee', 'license', 'licence', 'खर्च', 'होस्टिंग', 'डोमेन'])) {
    return addAnswerOpener(`${words.hosting}\n\n${words.contact}`, words, variant)
  }

  if (asksAboutResults) {
    return addAnswerOpener(`${words.results}\n\n${words.scope}`, words, variant)
  }

  if (isSeoQuestion(message)) {
    return words.seoDetails
  }

  if (includesAny(message, ['shopify', 'wix', 'wordpress', 'woocommerce', 'platform', 'प्लेटफॉर्म', 'प्लेटफार्म'])) {
    return addAnswerOpener(`${words.platform}\n\n${words.contact}`, words, variant)
  }

  if (isAdditionalPageQuestion(message)) {
    return addAnswerOpener(words.extraPagePrice, words, variant)
  }

  if (asksForTime) {
    return addAnswerOpener(`${words.time}\n\n${words.contact}`, words, variant)
  }

  if (matchedServices.length > 0) {
    const details = matchedServices.map((service) => (
      `${getServiceDetails(service, language, words)}${asksForPrice && service.slug === 'video-editing' ? ` ${words.videoContactNote}` : ''}`
    ))
    const securityNote = matchedServices.some((service) => service.slug === 'cybersecurity')
      ? `\n\n${words.securityNote}`
      : ''
    return `${opener}\n${details.join('\n\n')}\n\n${words.scope}\n${words.contact}${securityNote}`
  }

  if (asksForPrice) {
    const prices = services
      .map((service) => ({ service, price: getStartingPrice(service) }))
      .filter(({ price }) => price)
      .map(({ service, price }) => `${service.title}: ${price} / ${getPriceUnit(service, language)}`)
    return addAnswerOpener(`${words.priceIntro}: ${prices.join('; ')}. ${words.unpriced}\n\n${words.scope}\n${words.contact}`, words, variant)
  }

  if (includesAny(message, ['service', 'services', 'what do you', 'what can you', 'kya karte', 'kya kya', 'build', 'banate', 'सेवाएं', 'सेवा', 'क्या बनाते', 'क्या करते'])) {
    return addAnswerOpener(words.serviceList, words, variant)
  }

  return addAnswerOpener(words.generic, words, variant)
}

const groupLabels = {
  'What kind of SEO support do you need?': { hi: 'आपको किस तरह की SEO सहायता चाहिए?', hinglish: 'Aapko kis type ki SEO support chahiye?' },
  'Which SEO areas should we review?': { hi: 'किन SEO क्षेत्रों की समीक्षा करनी है?', hinglish: 'Kin SEO areas ko review karna hai?' },
  'What kind of development do you need?': { hi: 'आपको किस तरह का development चाहिए?', hinglish: 'Aapko kis type ka development chahiye?' },
  'What type of website or app is it?': { hi: 'यह किस तरह की website या app है?', hinglish: 'Yeh kis type ki website ya app hai?' },
  'Preferred technology': { hi: 'आपकी पसंदीदा technology', hinglish: 'Aapki preferred technology' },
  'What are you creating?': { hi: 'आप क्या बनवा रहे हैं?', hinglish: 'Aap kya create kar rahe hain?' },
  'What would you like included?': { hi: 'आप इसमें क्या शामिल करवाना चाहेंगे?', hinglish: 'Aap ismein kya include karwana chahenge?' },
  'What are you building?': { hi: 'आप क्या बनवा रहे हैं?', hinglish: 'Aap kya build kar rahe hain?' },
  'Which capabilities do you need?': { hi: 'आपको कौन-सी सुविधाएँ चाहिए?', hinglish: 'Aapko kaun-se features chahiye?' },
  'What do you need designed?': { hi: 'आपको किस चीज़ का design चाहिए?', hinglish: 'Aapko kis cheez ka design chahiye?' },
  'Do you already have brand guidelines?': { hi: 'क्या आपके पास brand guidelines पहले से हैं?', hinglish: 'Kya aapke paas brand guidelines pehle se hain?' },
  'Which store platform do you prefer?': { hi: 'आप कौन-सा store platform पसंद करेंगे?', hinglish: 'Aap kaunsa store platform prefer karenge?' },
  'How many products do you plan to sell?': { hi: 'आप कितने products बेचने की योजना बना रहे हैं?', hinglish: 'Aap kitne products sell karne ka plan kar rahe hain?' },
  'What kind of business website do you need?': { hi: 'आपको किस तरह की business website चाहिए?', hinglish: 'Aapko kis type ki business website chahiye?' },
  'Do you have a preferred platform?': { hi: 'क्या आपका कोई पसंदीदा platform है?', hinglish: 'Kya aapka koi preferred platform hai?' },
  'Which product do you need?': { hi: 'आपको किस तरह का product चाहिए?', hinglish: 'Aapko kis type ka product chahiye?' },
  'Where are you in the process?': { hi: 'आप project के किस चरण में हैं?', hinglish: 'Aap project ke kis stage par hain?' },
  'What would you like to improve?': { hi: 'आप क्या बेहतर करना चाहते हैं?', hinglish: 'Aap kya improve karna chahte hain?' },
  'Which channels are you interested in?': { hi: 'आप किन channels में रुचि रखते हैं?', hinglish: 'Aap kin channels mein interested hain?' },
  'What is your main goal?': { hi: 'आपका मुख्य लक्ष्य क्या है?', hinglish: 'Aapka main goal kya hai?' },
  'What would you like us to help secure?': { hi: 'आप किस system को सुरक्षित करने में मदद चाहते हैं?', hinglish: 'Aap kis system ko secure karwana chahte hain?' },
  'Which defensive improvements are you looking for?': { hi: 'आप कौन-से defensive security सुधार चाहते हैं?', hinglish: 'Aap kaun-se defensive security improvements chahte hain?' },
  'Please confirm your authorization for this system': { hi: 'कृपया इस system के लिए अपनी अनुमति की पुष्टि करें', hinglish: 'Is system ke liye apni authorization confirm karein' },
}

const groupDescriptions = {
  'Choose all that apply; final deliverables depend on the site and agreed scope.': {
    hi: 'लागू होने वाले सभी विकल्प चुनें; अंतिम deliverables website और तय scope पर निर्भर होंगे।',
    hinglish: 'Jo apply hote hain woh select karein; final deliverables website aur agreed scope par depend honge.',
  },
  'Already have a frontend? Select backend integration to connect your APIs and database.': {
    hi: 'Frontend पहले से है? APIs और database जोड़ने के लिए backend integration चुनें।',
    hinglish: 'Frontend pehle se hai? APIs aur database connect karne ke liye backend integration choose karein.',
  },
  'Pick the closest fit; choose “Other” if you have a different idea.': {
    hi: 'जो विकल्प सबसे करीब हो, उसे चुनें। अलग idea हो तो “Other” चुनें।',
    hinglish: 'Jo option sabse close ho woh choose karein. Alag idea ho toh “Other” select karein.',
  },
  'For custom websites and apps, React + Node.js is our recommended stack. We can also scope hosted platforms when they suit the project better.': {
    hi: 'Custom websites और apps के लिए React + Node.js हमारा सुझाया stack है। Project के लिए बेहतर होने पर hosted platform भी चुना जा सकता है।',
    hinglish: 'Custom websites aur apps ke liye React + Node.js recommended stack hai. Project ko suit kare toh hosted platform bhi choose kar sakte hain.',
  },
  'Choose all that apply.': {
    hi: 'लागू होने वाले सभी विकल्प चुनें।',
    hinglish: 'Jo options apply hote hain, sab choose karein.',
  },
  'Choose the key features; we will confirm the detailed scope together.': {
    hi: 'ज़रूरी features चुनें; उनकी पूरी जानकारी और scope हम मिलकर तय करेंगे।',
    hinglish: 'Key features choose karein; detailed scope hum milkar confirm karenge.',
  },
  'Choose all goals that matter to your project.': {
    hi: 'अपने project के लिए ज़रूरी सभी लक्ष्य चुनें।',
    hinglish: 'Project ke liye relevant sabhi goals choose karein.',
  },
  'Choose any channels you would like to explore.': {
    hi: 'जिन channels पर काम करना चाहते हैं, उन्हें चुनें।',
    hinglish: 'Jin channels ko explore karna chahte hain, unhe choose karein.',
  },
  'Choose all that apply. We will agree the scope before starting.': {
    hi: 'लागू होने वाले सभी विकल्प चुनें। काम शुरू होने से पहले हम scope तय करेंगे।',
    hinglish: 'Jo options apply hote hain, sab choose karein. Start se pehle scope agree hoga.',
  },
}

export function localizeGroupLabel(label, language) {
  return groupLabels[label]?.[language] || label
}

export function localizeGroupDescription(description, language) {
  return groupDescriptions[description]?.[language] || description
}

export function conversationText(language, key, values = {}) {
  const text = {
    en: {
      websiteTypePrompt: 'What type of website or app do you need?',
      websitePagesPrompt: 'How many pages do you need? Enter a number, for example 5.',
      websiteStackPrompt: 'Which platform or technology do you prefer?',
      websiteFeaturesPrompt: 'Choose any features or integrations you need. Items without a listed rate will be flagged for a custom quote.',
      websiteDetailsPrompt: 'Any other required features or integrations? Type them here, or enter “none”.',
      websiteInvalidPages: 'Enter a page count as a positive whole number.',
      websiteEstimateResult: `Indicative starting estimate for ${values.type} (${values.stack}): ${values.price}.\n${values.baseLine}\n${values.pageLine}${values.seoLine}${values.featuresLine}${values.customLine}\nThis uses published starting prices only. Unpriced scope and third-party fees are not included; the team confirms the final quote after reviewing requirements.`,
      websiteEstimateManual: `I can’t give a numeric estimate for ${values.type} (${values.stack}) because there is no catalog starting rate for this platform. Your ${values.pages} requested pages and selected features need a custom scope review.\n${values.pageLine}${values.seoLine}${values.featuresLine}${values.customLine} Use “Get a Free Quote” to request a team estimate.`,
      quoteName: 'Sure! To prepare a free quote, what is your full name?',
      invalidName: 'Please enter a name between 2 and 100 characters.',
      thankName: `Thank you, ${values.name}! Which service do you need?`,
      whatsapp: 'What is your WhatsApp number? Include the country code, for example +91 98765 43210.',
      invalidWhatsapp: 'Please enter a valid WhatsApp number with country code, for example +91 98765 43210.',
      budget: 'What is your approximate budget? If you are unsure, choose “Need a recommendation.”',
      details: 'What would you like us to build? Describe the project and its key features.',
      detailsLimit: 'Please keep the project description under 1,200 characters.',
      choose: 'Please choose from the options above to continue.',
      select: 'Choose the options that best match your project.',
      quoteButton: 'Get a Free Quote',
      review: `Please review your inquiry:\nName: ${values.name}\nWhatsApp: ${values.whatsapp}\nService: ${values.service}\nBudget: ${values.budget}\nProject: ${values.message}${values.selections ? `\n${values.selections}` : ''}\n\nConfirm to share these details with Craftoza so our team can contact you on WhatsApp.`,
      confirm: 'Confirm & Send Inquiry',
      sending: 'Sending inquiry...',
      continue: 'Continue',
      sent: 'Your inquiry has been received. Our team will contact you on WhatsApp.',
      sentSynced: 'Thank you! Your inquiry has been sent to Craftoza. Our team will contact you on WhatsApp.',
      failed: `Your inquiry could not be sent: ${values.error}. Please try again.`,
    },
    hi: {
      websiteTypePrompt: 'आपको किस तरह की website या app चाहिए?',
      websitePagesPrompt: 'कितने pages चाहिए? संख्या लिखें, जैसे 5।',
      websiteStackPrompt: 'आप कौन-सा platform या technology पसंद करेंगे?',
      websiteFeaturesPrompt: 'ज़रूरी features या integrations चुनें। जिनकी कीमत सूची में नहीं है, उन्हें custom quote के लिए बताया जाएगा।',
      websiteDetailsPrompt: 'क्या कोई और ज़रूरी feature या integration है? लिखें, या “none” लिखें।',
      websiteInvalidPages: 'कृपया pages की संख्या सकारात्मक पूर्णांक में लिखें।',
      websiteEstimateResult: `${values.type} (${values.stack}) के लिए शुरुआती अनुमान: ${values.price}।\n${values.baseLine}\n${values.pageLine}${values.seoLine}${values.featuresLine}${values.customLine}\nयह केवल सूचीबद्ध शुरुआती कीमतों पर आधारित है। बिना सूचीबद्ध scope और third-party शुल्क शामिल नहीं हैं; requirements देखने के बाद team final quote बताएगी।`,
      websiteEstimateManual: `${values.type} (${values.stack}) के लिए numeric estimate नहीं दे सकता क्योंकि इस platform की शुरुआती कीमत सूची में नहीं है। आपके ${values.pages} pages और चुने हुए features के लिए custom scope review चाहिए।\n${values.pageLine}${values.seoLine}${values.featuresLine}${values.customLine} Team से estimate लेने के लिए “मुफ्त quote पाएँ” चुनें।`,
      quoteName: 'ज़रूर! मुफ्त quote तैयार करने के लिए आपका पूरा नाम क्या है?',
      invalidName: 'कृपया 2 से 100 अक्षरों के बीच अपना नाम लिखें।',
      thankName: `धन्यवाद, ${values.name}! आपको कौन-सी सेवा चाहिए?`,
      whatsapp: 'आपका WhatsApp नंबर क्या है? देश का code भी लिखें, जैसे +91 98765 43210।',
      invalidWhatsapp: 'कृपया देश के code सहित सही WhatsApp नंबर लिखें, जैसे +91 98765 43210।',
      budget: 'आपका अनुमानित budget कितना है? निश्चित न हों तो “Need a recommendation” चुनें।',
      details: 'आप क्या बनवाना चाहते हैं? Project और ज़रूरी features के बारे में लिखें।',
      detailsLimit: 'कृपया project का विवरण 1,200 अक्षरों से कम रखें।',
      choose: 'आगे बढ़ने के लिए ऊपर दिए गए विकल्पों में से चुनें।',
      select: 'अपने project से मेल खाने वाले विकल्प चुनें।',
      quoteButton: 'मुफ्त quote पाएँ',
      review: `कृपया अपनी inquiry जाँच लें:\nनाम: ${values.name}\nWhatsApp: ${values.whatsapp}\nसेवा: ${values.service}\nBudget: ${values.budget}\nProject: ${values.message}${values.selections ? `\n${values.selections}` : ''}\n\nपुष्टि करने पर ये जानकारी Craftoza को भेजी जाएगी और हमारी team WhatsApp पर आपसे संपर्क करेगी।`,
      confirm: 'पुष्टि करें और inquiry भेजें',
      sending: 'Inquiry भेजी जा रही है...',
      continue: 'आगे बढ़ें',
      sent: 'आपकी inquiry मिल गई है। हमारी team WhatsApp पर आपसे संपर्क करेगी।',
      sentSynced: 'धन्यवाद! आपकी inquiry Craftoza को भेज दी गई है। हमारी team WhatsApp पर आपसे संपर्क करेगी।',
      failed: `आपकी inquiry नहीं भेजी जा सकी: ${values.error}. कृपया फिर कोशिश करें।`,
    },
    hinglish: {
      websiteTypePrompt: 'Aapko kis type ki website ya app chahiye?',
      websitePagesPrompt: 'Kitne pages chahiye? Number likhein, jaise 5.',
      websiteStackPrompt: 'Aap kaunsa platform ya technology prefer karenge?',
      websiteFeaturesPrompt: 'Required features ya integrations choose karein. Jinki price listed nahi hai, unhe custom quote ke liye flag kiya jayega.',
      websiteDetailsPrompt: 'Koi aur required feature ya integration? Likhein, ya “none” type karein.',
      websiteInvalidPages: 'Pages ki count positive whole number mein dein.',
      websiteEstimateResult: `${values.type} (${values.stack}) ke liye indicative starting estimate: ${values.price}.\n${values.baseLine}\n${values.pageLine}${values.seoLine}${values.featuresLine}${values.customLine}\nYeh sirf published starting prices par based hai. Unpriced scope aur third-party fees included nahi hain; requirements review ke baad team final quote confirm karegi.`,
      websiteEstimateManual: `${values.type} (${values.stack}) ke liye numeric estimate nahi de sakta kyunki is platform ka catalog starting rate listed nahi hai. Aapke ${values.pages} pages aur selected features ke liye custom scope review chahiye.\n${values.pageLine}${values.seoLine}${values.featuresLine}${values.customLine} Team estimate ke liye “Free quote paayein” choose karein.`,
      quoteName: 'Zaroor! Free quote ke liye aapka full name kya hai?',
      invalidName: 'Please apna naam 2 se 100 characters ke beech likhein.',
      thankName: `Thank you, ${values.name}! Aapko kaunsi service chahiye?`,
      whatsapp: 'Aapka WhatsApp number kya hai? Country code bhi dein, jaise +91 98765 43210.',
      invalidWhatsapp: 'Please country code ke saath valid WhatsApp number dein, jaise +91 98765 43210.',
      budget: 'Aapka approx budget kya hai? Sure nahi hain toh “Need a recommendation” choose karein.',
      details: 'Aap kya build karwana chahte hain? Project aur key features describe karein.',
      detailsLimit: 'Project details 1,200 characters se chhote rakhein.',
      choose: 'Continue karne ke liye upar diye gaye options mein se choose karein.',
      select: 'Apne project se match karne wale options choose karein.',
      quoteButton: 'Free quote paayein',
      review: `Please apni inquiry review karein:\nName: ${values.name}\nWhatsApp: ${values.whatsapp}\nService: ${values.service}\nBudget: ${values.budget}\nProject: ${values.message}${values.selections ? `\n${values.selections}` : ''}\n\nConfirm karne par yeh details Craftoza ko share hongi aur hamari team WhatsApp par contact karegi.`,
      confirm: 'Confirm karein aur inquiry bhejein',
      sending: 'Inquiry send ho rahi hai...',
      continue: 'Continue karein',
      sent: 'Aapki inquiry mil gayi hai. Hamari team WhatsApp par contact karegi.',
      sentSynced: 'Thank you! Aapki inquiry Craftoza ko bhej di gayi hai. Hamari team WhatsApp par contact karegi.',
      failed: `Aapki inquiry send nahi ho saki: ${values.error}. Please phir try karein.`,
    },
  }
  return (text[language] || text.en)[key]
}
