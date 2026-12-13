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
  { terms: ['saas', 'software', 'crm', 'erp', 'mvp', 'सॉफ्टवेयर', 'सास'], slugs: ['saas-software'] },
  { terms: ['ecommerce', 'e commerce', 'online store', 'shopify', 'woocommerce', 'ऑनलाइन स्टोर', 'ई-कॉमर्स'], slugs: ['ecommerce-store'] },
  { terms: ['mobile app', 'android app', 'ios app', 'iphone app', 'मोबाइल ऐप', 'मोबाइल एप'], slugs: ['mobile-apps'] },
  { terms: ['website', 'web site', 'web development', 'custom web', 'web app', 'वेबसाइट', 'वेब साइट'], slugs: ['business-website', 'web-development'] },
  { terms: ['graphic', 'logo', 'design', 'creative', 'ग्राफिक', 'लोगो', 'डिजाइन'], slugs: ['graphic-design'] },
  { terms: ['marketing', 'seo', 'social media', 'paid ads', 'advertising', 'मार्केटिंग'], slugs: ['digital-marketing'] },
  { terms: ['cybersecurity', 'security', 'secure', 'hacking', 'साइबर सिक्योरिटी', 'सुरक्षा'], slugs: ['cybersecurity'] },
  { terms: ['redesign', 'speed', 'optimization', 'optimisation', 'रीडिजाइन'], slugs: ['redesign-optimization'] },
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
  'business-website': {
    en: 'The starter scope is up to 5 polished, mobile-friendly pages with a contact form, map, and basic on-page SEO. WordPress, Wix, or a custom build can be considered based on your needs.',
    hi: 'शुरुआती website में 5 तक polished, mobile-friendly pages, contact form, map और basic on-page SEO शामिल हैं। ज़रूरत के अनुसार WordPress, Wix या custom build पर काम हो सकता है।',
    hinglish: 'Starter scope mein 5 tak polished, mobile-friendly pages, contact form, map aur basic on-page SEO shamil hain. Requirement ke hisaab se WordPress, Wix ya custom build choose kar sakte hain.',
  },
  'video-editing': {
    en: 'We edit Reels/Shorts, long-form videos, ads, tutorials, and brand or event videos. Depending on the brief, the edit can include captions, motion titles, sound polish, color correction, and platform-ready versions; one revision is included in the listed single-video feature.',
    hi: 'हम Reels/Shorts, लंबे videos, ads, tutorials और brand/event videos edit करते हैं। Brief के अनुसार captions, motion titles, sound polish, color correction और अलग-अलग platforms के versions शामिल किए जा सकते हैं। सूची में दी single-video service में एक revision शामिल है।',
    hinglish: 'Hum Reels/Shorts, long-form videos, ads, tutorials aur brand/event videos edit karte hain. Brief ke according captions, motion titles, sound polish, color correction aur platform-ready versions add ho sakte hain. Listed single-video service mein one revision included hai.',
  },
  'saas-software': {
    en: 'We help scope an MVP, design the product experience, and build core features such as accounts and roles, subscriptions, payments, dashboards, admin tools, integrations, or notifications. The final feature list is agreed before a quote.',
    hi: 'हम MVP का scope तय करने, product design बनाने और accounts/roles, subscriptions, payments, dashboards, admin tools, integrations या notifications जैसे मुख्य features develop करने में मदद करते हैं। Quote से पहले features की अंतिम सूची तय होती है।',
    hinglish: 'Hum MVP scope, product UX aur accounts/roles, subscriptions, payments, dashboards, admin tools, integrations ya notifications jaise core features par kaam karte hain. Quote se pehle exact feature list finalize hoti hai.',
  },
  'ecommerce-store': {
    en: 'The listed growth store covers Shopify with up to 25 products. The service features also include a mobile-first storefront and payment/shipping setup; larger catalogs or custom requirements need a tailored scope.',
    hi: 'सूची में दिए growth store में Shopify पर 25 तक products शामिल हैं। इसमें mobile-first storefront और payment/shipping setup भी शामिल हैं। बड़े catalog या custom requirements के लिए अलग scope और quote तय होगा।',
    hinglish: 'Listed growth store mein Shopify par up to 25 products shamil hain. Mobile-first storefront aur payment/shipping setup bhi features mein hain; larger catalog ya custom requirements ka scope alag quote hoga.',
  },
  'mobile-apps': {
    en: 'We can scope a custom web app, Android app, iOS app, or cross-platform product. Planning, UI/UX, API-ready architecture, and deployment support can be part of the build; platforms and features affect the estimate.',
    hi: 'हम custom web app, Android app, iOS app या cross-platform product बना सकते हैं। Build में planning, UI/UX, API-ready architecture और deployment support शामिल हो सकता है। Platform और features के अनुसार अनुमान बदलता है।',
    hinglish: 'Custom web app, Android, iOS ya cross-platform product scope kiya ja sakta hai. Planning, UI/UX, API-ready architecture aur deployment support include ho sakte hain; platforms aur features estimate ko affect karte hain.',
  },
  'graphic-design': {
    en: 'Design work includes logos/brand identity, social templates, campaign creatives, presentations, and print assets. The listed single-graphic feature includes one revision; a larger pack is scoped to the number and type of assets.',
    hi: 'Design में logo/brand identity, social templates, campaign creatives, presentations और print assets शामिल हैं। सूची में दिए single graphic में एक revision शामिल है; बड़े pack का scope assets की संख्या और प्रकार के अनुसार तय होता है।',
    hinglish: 'Logo/brand identity, social templates, campaign creatives, presentations aur print assets ban sakte hain. Listed single graphic mein one revision included hai; larger pack ka scope assets ke count aur type par depend karega.',
  },
  'digital-marketing': {
    en: 'A plan can cover SEO, social media, paid campaigns, content, or email marketing, with channel planning and performance reporting. Pricing depends on selected channels and monthly goals; results such as rankings or sales are not guaranteed.',
    hi: 'Plan में SEO, social media, paid campaigns, content या email marketing के साथ channel planning और performance reporting शामिल हो सकती है। कीमत चुने गए channels और monthly goals पर निर्भर है; ranking या sales जैसे results की guarantee नहीं दी जा सकती।',
    hinglish: 'Plan mein SEO, social media, paid campaigns, content ya email marketing ke saath channel planning aur performance reports aa sakte hain. Pricing selected channels aur monthly goals par depend karti hai; rankings ya sales guarantee nahi hoti.',
  },
  'cybersecurity': {
    en: 'This is defensive work for systems you own or are authorized to manage: a scoped review, safer configuration, access-control and dependency guidance, and backup/recovery planning. Permission and exact boundaries must be confirmed before work begins.',
    hi: 'यह सेवा केवल आपके स्वामित्व वाले या आपके द्वारा प्रबंधित करने के लिए अधिकृत systems पर defensive security के लिए है: तय दायरे में समीक्षा, सुरक्षित configuration, access-control/dependency संबंधी मार्गदर्शन और backup/recovery की योजना। काम शुरू होने से पहले अनुमति और सीमाएँ पक्की की जाती हैं।',
    hinglish: 'Yeh sirf aapke own ya authorized systems ke liye defensive review hai—secure configuration, access-control/dependency guidance aur backup/recovery planning ke saath. Kaam se pehle permission aur exact scope confirm karna zaroori hai.',
  },
  'redesign-optimization': {
    en: 'We can review the existing user journey and work on a visual refresh, mobile experience, page speed, conversions, or SEO foundations. The estimate depends on the current site and the specific improvements selected.',
    hi: 'हम मौजूदा website का user journey देखकर visual refresh, mobile experience, page speed, conversions या SEO की बुनियाद पर काम कर सकते हैं। अनुमान मौजूदा site और चुने गए सुधारों पर निर्भर है।',
    hinglish: 'Existing website review ke baad visual refresh, mobile experience, page speed, conversions ya SEO foundations par kaam ho sakta hai. Estimate current site aur selected improvements ke scope par depend karega.',
  },
}

const copy = {
  en: {
    greetings: ['Hi! I am Craftoza AI. How can I help you?', 'Hello! I am Craftoza AI. What can I help you with?'],
    answerOpeners: ['Here is the practical answer:', 'A quick breakdown:'],
    identity: 'I am Craftoza AI, Craftoza’s built-in automated service assistant. I use Craftoza’s service catalog and FAQs to answer questions and help you start a quote; I am not a human project manager.',
    creator: 'This assistant is part of the Craftoza website and is set up to answer from Craftoza’s service information. I do not have a verified individual developer or founder name to share.',
    company: 'Craftoza is a digital services studio offering website and web-app development, e-commerce stores, custom software and apps, video editing, graphic design, digital marketing, redesign/performance work, and defensive cybersecurity.',
    capabilities: 'I can explain Craftoza’s services, listed starting prices, scope, process, payment terms, and indicative timelines; help compare services; and collect the details needed for a quote. A team member confirms custom pricing and schedule after reviewing your requirements.',
    recommendIntro: 'Based on what you have shared, this is the closest fit:',
    recommendAsk: 'To recommend accurately, tell me what your business sells or does, who your customers are, whether you need online payments, bookings, accounts, or other custom features, and your approximate budget. For example: selling products online points to an e-commerce store; presenting services and collecting enquiries usually fits a business website; complex user workflows may need a web app or SaaS product.',
    preferenceNoted: 'Understood—I’ll leave that option out and won’t recommend it. Tell me what you are trying to build or which kind of help you need, and I’ll focus on other relevant options.',
    ecommerceRecommendation: 'If you plan to sell products online, an e-commerce store is a closer fit than a regular business website. The listed starting scope is ₹14,999 for a Shopify store with up to 25 products, a mobile-first storefront, and payment/shipping setup. A larger catalog or custom checkout/inventory integrations can change the scope and quote. Shopify vs WooCommerce/custom should depend on your catalog, integrations, ongoing platform costs, and how you want to manage the store. If you only need to present your services and collect enquiries, a business website may be the better fit (starter: ₹7,999 for up to 5 pages). How many products do you plan to sell?',
    newBusinessPlan: 'If you are starting a business, my recommendation is to begin with Web Development: first launch a responsive business website or a focused web app to explain your offer and let customers enquire, book, or order. A starter business website is listed from ₹7,999 for up to 5 pages. If you will sell products online, choose the E-Commerce Store path instead (listed from ₹14,999 for a Shopify store with up to 25 products). Once you have regular customers and a clear need for mobile-specific features, you can expand to a mobile app. Share what your business will offer and whether you need enquiries, bookings, or online orders, and I can help scope the right first build.',
    languageChanged: 'Sure — I will continue in English for this conversation. What would you like help with?',
    openers: ['Here is a useful overview:', 'Here is how this service works:'],
    starting: 'Starting price',
    scope: 'The final quote depends on the agreed features, content, integrations, and scope. We confirm exactly what is included before work starts.',
    contact: 'Share your requirements using “Get a Free Quote” for a tailored estimate.',
    payment: 'Payment terms are 50% advance before work starts and the remaining 50% on completion, before final handover.',
    process: 'Our process is: understand your goals and requirements → agree the scope and quote → collect the 50% advance → design/build → review and test → complete payment and hand over. Timeline and revision terms are confirmed in the project scope.',
    platform: 'Yes. Shopify, Wix, WordPress/WooCommerce, or a custom build may fit, depending on the project. We recommend a platform after checking your products/content, required features, integrations, budget, and who will maintain it.',
    extraPagePrice: 'The listed starter business website is ₹7,999 for up to 5 pages. More than 5 pages are outside that starter scope, and the catalog does not list a fixed per-page rate. The quote depends on the total page count, whether pages need unique layouts, and any added content or features such as forms and integrations. Tell us how many pages you need and which ones are unique, and the team can prepare an exact quote.',
    time: 'A simple website may take about 5–10 days. Custom software and apps take longer depending on features, integrations, content readiness, feedback, and approvals. Video turnaround depends on footage length and edit requirements. We confirm a realistic schedule after reviewing the scope; these are estimates, not a guaranteed deadline.',
    revision: 'One revision is listed for the single video and single graphic offerings. For other services, the number of review rounds and what counts as a revision should be agreed in the quote before work begins.',
    hosting: 'Domain, hosting, paid platform plans, third-party subscriptions, ad spend, and paid licenses are not specified as included in every package. Please ask us to list any such costs explicitly in your quote before approving it.',
    generic: 'I can help with Craftoza services, starting prices, scope, timelines, payment terms, and the project process. Tell me what you are planning to build and any key features or deadline.',
    serviceList: 'Craftoza offers websites and web apps, e-commerce stores, SaaS software, mobile apps, video editing, graphic design, digital marketing, redesign/performance work, and defensive cybersecurity. Tell me which one you are exploring and I can explain its scope and starting price.',
    priceIntro: 'Current listed starting prices',
    unpriced: 'Digital marketing, redesign, and cybersecurity are quoted after the scope is reviewed.',
    securityNote: 'Cybersecurity work is limited to systems you own or are authorized to manage.',
    results: 'No ranking, sales, or other business result is guaranteed. We can define the work, channels, reporting, and measurable goals in the agreed scope.',
  },
  hi: {
    greetings: ['नमस्ते! मैं Craftoza AI हूँ। मैं आपकी किस तरह मदद कर सकता हूँ?', 'नमस्कार! मैं Craftoza AI हूँ। बताइए, मैं आपकी क्या मदद करूँ?'],
    answerOpeners: ['इसका सीधा जवाब:', 'संक्षेप में जानकारी:'],
    identity: 'मैं Craftoza AI हूँ—Craftoza की website पर मौजूद automated service assistant। मैं Craftoza की service list और FAQ के आधार पर जवाब देता हूँ और quote शुरू करने में मदद कर सकता हूँ; मैं इंसान या project manager नहीं हूँ।',
    creator: 'यह assistant Craftoza की website का हिस्सा है और Craftoza की सेवाओं की जानकारी के आधार पर जवाब देता है। किसी व्यक्ति विशेष developer या founder का verified नाम यहाँ उपलब्ध नहीं है।',
    company: 'Craftoza एक digital services studio है। यहाँ website और web-app development, e-commerce stores, custom software और apps, video editing, graphic design, digital marketing, redesign/performance और defensive cybersecurity सेवाएँ मिलती हैं।',
    capabilities: 'मैं Craftoza की सेवाएँ, सूची में दी शुरुआती कीमतें, scope, काम करने का तरीका, भुगतान की शर्तें और अनुमानित समय बता सकता हूँ; सेवाओं की तुलना और quote के लिए ज़रूरी जानकारी जुटाने में मदद कर सकता हूँ। आपकी requirements देखने के बाद team custom कीमत और schedule की पुष्टि करेगी।',
    recommendIntro: 'आपकी बताई जानकारी के आधार पर यह सेवा सबसे उपयुक्त लगती है:',
    recommendAsk: 'सही सुझाव देने के लिए बताइए कि आपका business क्या बेचता या करता है, आपके ग्राहक कौन हैं, और क्या online payment, booking, user accounts या custom features चाहिए। अनुमानित budget भी बताएँ। उदाहरण: online products बेचने के लिए e-commerce store, services दिखाकर enquiries लेने के लिए business website, और complex user workflows के लिए web app या SaaS product सही हो सकता है।',
    preferenceNoted: 'समझ गया—मैं उस विकल्प को छोड़ दूँगा और आगे उसका सुझाव नहीं दूँगा। बताइए आप किस तरह का काम करना चाहते हैं; मैं बाकी उपयुक्त विकल्पों पर ध्यान दूँगा।',
    ecommerceRecommendation: 'अगर आप products online बेचना चाहते हैं, तो सामान्य business website की जगह e-commerce store ज़्यादा उपयुक्त है। सूची में शुरुआती scope ₹14,999 है: Shopify store में 25 तक products, mobile-first storefront और payment/shipping setup। बड़ा catalog या custom checkout/inventory integration होने पर scope और quote बदल सकता है। Shopify, WooCommerce या custom store का चुनाव catalog, integrations, आगे के platform खर्च और आप store कैसे manage करना चाहते हैं—इन बातों पर निर्भर करेगा। अगर सिर्फ services दिखानी और enquiries लेनी हैं, तो business website बेहतर हो सकती है (शुरुआती package: ₹7,999 में 5 तक pages)। आप लगभग कितने products बेचेंगे?',
    newBusinessPlan: 'अगर आप नया business शुरू कर रहे हैं, तो मेरी पहली सलाह Web Development से शुरुआत करने की है। पहले एक responsive business website या ज़रूरत के अनुसार छोटा web app बनवाएँ, जहाँ ग्राहक आपकी सेवा समझ सकें और enquiry, booking या order कर सकें। शुरुआती business website की सूचीबद्ध कीमत ₹7,999 से है और इसमें 5 तक pages हैं। अगर आप products online बेचेंगे, तो E-Commerce Store विकल्प बेहतर रहेगा (₹14,999 से; Shopify पर 25 तक products)। जब नियमित ग्राहक हों और mobile-specific features की स्पष्ट ज़रूरत हो, तब mobile app की ओर बढ़ सकते हैं। बताइए आपका business क्या offer करेगा और आपको enquiries, bookings या online orders में से क्या चाहिए—मैं उसी अनुसार शुरुआती scope सुझाऊँगा।',
    languageChanged: 'बिल्कुल — इस बातचीत में मैं हिंदी में ही जवाब दूँगा। बताइए, आपको किस चीज़ में मदद चाहिए?',
    openers: ['इस सेवा की जानकारी:', 'यह सेवा इस तरह काम करती है:'],
    starting: 'शुरुआती कीमत',
    scope: 'अंतिम कीमत तय सुविधाओं, content, integrations और काम के दायरे पर निर्भर करती है। काम शुरू होने से पहले हम स्पष्ट करेंगे कि quote में क्या-क्या शामिल है।',
    contact: 'अपनी ज़रूरत के अनुसार अनुमान पाने के लिए “मुफ्त quote पाएँ” विकल्प से जानकारी भेजें।',
    payment: 'भुगतान की शर्तें: काम शुरू होने से पहले 50% अग्रिम और बाकी 50% काम पूरा होने पर, अंतिम handover से पहले देना होगा।',
    process: 'काम के चरण: आपके लक्ष्य और ज़रूरतें समझना → काम का दायरा और quote तय करना → 50% अग्रिम → design/development → समीक्षा और testing → बाकी भुगतान और handover। समय-सीमा और revisions की शर्तें project scope में तय होंगी।',
    platform: 'हाँ। काम के अनुसार Shopify, Wix, WordPress/WooCommerce या custom build सही हो सकता है। सुझाव देने से पहले हम आपके products/content, ज़रूरी features, integrations, budget और आगे maintenance कौन करेगा—यह समझेंगे।',
    extraPagePrice: 'सूचीबद्ध starter business website ₹7,999 से शुरू होती है और इसमें 5 तक pages हैं। 5 से अधिक pages इस starter scope से बाहर हैं; catalog में हर अतिरिक्त page की fixed कीमत नहीं दी गई है। कुल pages, अलग-अलग layouts, content और forms/integrations जैसे features के अनुसार quote तय होगा। कितने pages चाहिए और उनमें से कितने अलग design वाले होंगे, यह बताएँ—team exact quote देगी।',
    time: 'एक साधारण website में लगभग 5–10 दिन लग सकते हैं। Custom software और apps में features, integrations, content तैयार होने, feedback और approvals के अनुसार अधिक समय लग सकता है। Video delivery footage की लंबाई और editing पर निर्भर है। Scope देखकर वास्तविक समय बताया जाएगा; यह अनुमान है, पक्की deadline नहीं।',
    revision: 'Single video और single graphic सेवाओं में एक revision शामिल है। दूसरी सेवाओं के लिए review rounds और revision में क्या शामिल होगा, यह काम शुरू होने से पहले quote में तय कर लें।',
    hosting: 'हर package में domain, hosting, paid platform plans, third-party subscriptions, ad spend या paid licenses शामिल हैं या नहीं—यह पहले से तय नहीं है। Quote मंज़ूर करने से पहले इन संभावित खर्चों की स्पष्ट जानकारी लें।',
    generic: 'मैं Craftoza की सेवाओं, शुरुआती कीमत, काम के दायरे, समय, भुगतान की शर्तों और काम करने के तरीके के बारे में बता सकता हूँ। आप क्या बनवाना चाहते हैं और उसमें कौन-से ज़रूरी features या deadline हैं?',
    serviceList: 'Craftoza website और web apps, online stores, SaaS software, mobile apps, video editing, graphic design, digital marketing, redesign/performance और defensive cybersecurity सेवाएँ देता है। आप किस सेवा के बारे में जानना चाहते हैं? मैं उसका scope और शुरुआती कीमत बता सकता हूँ।',
    priceIntro: 'मौजूदा सूची में शुरुआती कीमतें',
    unpriced: 'Digital marketing, redesign और cybersecurity की कीमत काम का दायरा देखने के बाद तय होती है।',
    securityNote: 'Cybersecurity का काम केवल आपके अपने या आपके द्वारा अधिकृत systems तक सीमित है।',
    results: 'Ranking, sales या किसी business result की guarantee नहीं दी जाती। काम, channels, reporting और मापने योग्य goals को तय scope में स्पष्ट किया जा सकता है।',
  },
  hinglish: {
    greetings: ['Hi! Main Craftoza AI hoon. Aapki kis tarah madad kar sakta hoon?', 'Hello! Main Craftoza AI hoon. Bataiye, main aapki kya help karun?'],
    answerOpeners: ['Iska practical jawab:', 'Short breakdown:'],
    identity: 'Main Craftoza AI hoon—Craftoza website ka built-in automated service assistant. Main Craftoza ke service catalog aur FAQs se jawab deta hoon aur quote start karne mein help kar sakta hoon; main human project manager nahi hoon.',
    creator: 'Yeh assistant Craftoza website ka part hai aur Craftoza ki service information ke basis par answer karta hai. Kisi individual developer ya founder ka verified naam yahan available nahi hai.',
    company: 'Craftoza ek digital services studio hai. Yahan website/web-app development, e-commerce stores, custom software aur apps, video editing, graphic design, digital marketing, redesign/performance aur defensive cybersecurity services milti hain.',
    capabilities: 'Main services, listed starting prices, scope, process, payment terms aur indicative timelines explain kar sakta hoon; services compare karne aur quote ke liye details collect karne mein help karunga. Custom price aur schedule requirements review ke baad team confirm karegi.',
    recommendIntro: 'Aapki details ke hisaab se yeh service sabse suitable lagti hai:',
    recommendAsk: 'Accurate suggestion ke liye batayein business kya sell ya offer karta hai, customers kaun hain, aur online payment, booking, user accounts ya custom features chahiye ya nahi. Approx budget bhi share karein. Example: products online sell karne ke liye e-commerce store, services dikhakar enquiries lene ke liye business website, aur complex user workflows ke liye web app ya SaaS product fit hota hai.',
    preferenceNoted: 'Samajh gaya—main us option ko hata dunga aur aage uski recommendation nahi dunga. Batayein aapko kis tarah ka kaam karwana hai; main baaki relevant options par focus karunga.',
    ecommerceRecommendation: 'Agar aap products online sell karna chahte hain, toh normal business website se e-commerce store better fit hai. Listed starting scope ₹14,999 hai: Shopify store mein up to 25 products, mobile-first storefront aur payment/shipping setup. Larger catalog ya custom checkout/inventory integrations se scope aur quote change ho sakta hai. Shopify, WooCommerce ya custom store ka choice catalog, integrations, ongoing platform costs aur aap store kaise manage karenge us par depend karega. Sirf services dikhani aur enquiries leni hain toh business website better ho sakti hai (starter: ₹7,999, up to 5 pages). Aap kitne products sell karne ka plan kar rahe hain?',
    newBusinessPlan: 'Agar aap naya business start kar rahe hain, meri pehli recommendation Web Development se shuruaat karna hai. Pehle ek responsive business website ya focused web app banayein, jahan customers aapki offering samajh saken aur enquiry, booking ya order kar saken. Starter business website listed ₹7,999 se hai, up to 5 pages. Products online sell karne hain toh E-Commerce Store path choose karein (₹14,999 se; Shopify par up to 25 products). Jab regular customers aa jayein aur mobile-specific features ki clear need ho, tab mobile app ki taraf expand karein. Aapka business kya offer karega—enquiries, bookings ya online orders?',
    languageChanged: 'Bilkul — is conversation mein main Hinglish mein hi reply karunga. Bataiye, aapko kis cheez mein help chahiye?',
    openers: ['Is service ka useful overview:', 'Yeh service is tarah kaam karti hai:'],
    starting: 'Starting price',
    scope: 'Final quote agreed features, content, integrations aur project scope par depend karta hai. Kaam start hone se pehle hum clearly confirm karte hain ki quote mein kya included hai.',
    contact: 'Tailored estimate ke liye “Get a Free Quote” se apni requirements share karein.',
    payment: 'Payment terms: kaam start hone se pehle 50% advance aur baaki 50% completion par, final handover se pehle.',
    process: 'Process: aapke goals aur requirements samajhna → scope aur quote agree karna → 50% advance → design/build → review aur testing → remaining payment aur handover. Timeline aur revision terms project scope mein confirm hote hain.',
    platform: 'Haan. Project ke hisaab se Shopify, Wix, WordPress/WooCommerce ya custom build suitable ho sakta hai. Recommendation se pehle products/content, required features, integrations, budget aur maintenance kaun karega—yeh check karte hain.',
    extraPagePrice: 'Listed starter business website ₹7,999 se hai aur ismein up to 5 pages hain. 5 se zyada pages starter scope se bahar hain; catalog mein per-page extra rate fixed nahi hai. Total pages, unique layouts, content aur forms/integrations jaise features ke hisaab se quote change hoga. Kitne pages chahiye aur kitne alag layouts honge, batayein—team exact quote de sakti hai.',
    time: 'Simple website mein around 5–10 din lag sakte hain. Custom software/apps ka time features, integrations, content readiness, feedback aur approvals par depend karta hai. Video turnaround footage length aur edit requirements ke hisaab se hota hai. Scope review ke baad realistic schedule confirm hoga; yeh estimate hai, guaranteed deadline nahi.',
    revision: 'Single video aur single graphic offerings mein one revision listed hai. Baaki services ke liye review rounds aur revision ka scope quote mein work start hone se pehle agree karna chahiye.',
    hosting: 'Har package mein domain, hosting, paid platform plans, third-party subscriptions, ad spend ya paid licenses included hone ki guarantee nahi hai. Quote approve karne se pehle possible extra costs clearly confirm kar lein.',
    generic: 'Main Craftoza services, starting prices, scope, timelines, payment terms aur process explain kar sakta hoon. Aap kya build karna chahte hain aur kaunse key features ya deadline hain?',
    serviceList: 'Craftoza websites/web apps, e-commerce stores, SaaS software, mobile apps, video editing, graphic design, digital marketing, redesign/performance aur defensive cybersecurity offer karta hai. Kaunsi service explore kar rahe hain? Main scope aur starting price detail mein bataunga.',
    priceIntro: 'Current listed starting prices',
    unpriced: 'Digital marketing, redesign aur cybersecurity ka quote scope review ke baad diya jata hai.',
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

export function isQuoteRelevant(message, services) {
  const normalized = normalizeMessage(message)
  const excluded = excludedServiceSlugs(normalized)
  return includesAny(normalized, ['shopify', 'wix', 'wordpress', 'woocommerce', 'platform', 'प्लेटफॉर्म', 'प्लेटफार्म'])
    || matchingServiceOutsideExclusions(normalized, services, excluded).length > 0
    || isPriceQuestion(normalized)
    || isTimeQuestion(normalized)
    || isAdditionalPageQuestion(normalized)
}

function getStartingPrice(service) {
  const prices = service.packages
    .map((item) => item.price)
    .filter((price) => typeof price === 'number')
  const price = prices.length ? Math.min(...prices) : service.startingPrice
  return typeof price === 'number' ? `₹${price.toLocaleString('en-IN')}` : null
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
    'products online', 'sell online', 'online selling', 'product bech',
    'samaan bech', 'online dukaan', 'ऑनलाइन स्टोर', 'ई-कॉमर्स', 'उत्पाद बेच',
    'सामान बेच', 'ऑनलाइन बेचना',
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

function isGreetingOnly(message) {
  return /^(?:(?:hi+|hello+|hey+)(?:\s+(?:hi+|hello+|hey+))*|namaste|namaskar|good morning|good evening|नमस्ते|नमस्कार|हेलो|हाय)$/u.test(message)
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

  if (isStartingBusinessQuestion(message)) {
    return words.newBusinessPlan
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
    const details = matchedServices.map((service) => getServiceDetails(service, language, words))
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
