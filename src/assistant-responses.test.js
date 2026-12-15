import assert from 'node:assert/strict'
import test from 'node:test'
import { services } from '../server/services.js'
import {
  calculateWebsiteEstimate,
  createAnswer,
  detectConversationLanguage,
  isQuoteRelevant,
  isWebsiteEstimateRequest,
} from './assistant-responses.js'
import { supportEmail, supportWhatsAppDisplayNumber } from './contact-details.js'

test('detects English, Hindi, and Hinglish from the current message', () => {
  assert.equal(detectConversationLanguage('How much does a website cost?').language, 'en')
  assert.equal(detectConversationLanguage('मुझे वेबसाइट बनानी है').language, 'hi')
  assert.equal(detectConversationLanguage('Mujhe website banwani hai').language, 'hinglish')
})

test('keeps an explicit language preference until the user changes it', () => {
  const hindiRequest = detectConversationLanguage('Hindi me baat kijiye')
  assert.equal(hindiRequest.language, 'hi')
  assert.equal(hindiRequest.languageChanged, true)
  assert.equal(detectConversationLanguage('What is the price?', hindiRequest.preference).language, 'hi')

  const englishRequest = detectConversationLanguage('Please speak English', hindiRequest.preference)
  assert.equal(englishRequest.language, 'en')
  assert.equal(englishRequest.preference, 'en')
})

test('keeps greeting replies short and matches the greeting language', () => {
  assert.equal(createAnswer('Hello!', services, 'en'), 'Hello! I am Craftoza AI. What can I help you with?')
  assert.match(createAnswer('Hii', services, 'hinglish'), /^Hi! Main Craftoza AI hoon\./)
  assert.match(createAnswer('नमस्ते', services, 'hi'), /^नमस्ते! मैं Craftoza AI हूँ/)
})

test('gives detailed service guidance, current starting prices, and scope terms', () => {
  const answer = createAnswer('website cost', services, 'en')
  assert.match(answer, /₹7,999/)
  assert.match(answer, /Web Development/)
  assert.match(answer, /final quote depends/)
  assert.match(answer, /Get a Free Quote/)
})

test('uses Hindi for detailed answers and states the cybersecurity authorization boundary', () => {
  const answer = createAnswer('cybersecurity service', services, 'hi')
  assert.match(answer, /अधिकृत systems/)
  assert.match(answer, /अनुमति/)
  assert.doesNotMatch(answer, /Defensive work is/)
  assert.doesNotMatch(createAnswer('वीडियो एडिटिंग सेवा', services, 'hi'), /Hum Reels/)
})

test('varies service answer phrasing instead of repeating an identical script', () => {
  const first = createAnswer('video editing service', services, 'hinglish', 0)
  const second = createAnswer('video editing service', services, 'hinglish', 1)
  assert.notEqual(first, second)
})

test('answers identity, developer, company, and capability questions', () => {
  assert.match(createAnswer('What is your name?', services, 'en'), /I am Craftoza AI/)
  assert.match(createAnswer('Aapko develop kisne kiya?', services, 'hinglish'), /individual developer/)
  assert.match(createAnswer('Craftoza kya hai?', services, 'hinglish'), /digital services studio/)
  assert.match(createAnswer('आप क्या क्या कर सकते हैं?', services, 'hi'), /मैं Web Development, अलग SEO pricing/)
})

test('shares the support email and clarifies that the contact number is WhatsApp-only', () => {
  const email = createAnswer('What is the support email?', services, 'en')
  assert.match(email, new RegExp(supportEmail))

  const phone = createAnswer('What is Craftoza contact number?', services, 'en')
  assert.match(phone, new RegExp(supportWhatsAppDisplayNumber.replace(/\+/u, '\\+')))
  assert.match(phone, /WhatsApp-only/)
  assert.match(phone, /voice calls cannot be received/)

  const hindi = createAnswer('Support ka phone number kya hai?', services, 'hinglish')
  assert.match(hindi, /WhatsApp-only support line/)
  assert.match(hindi, /normal voice calls receive nahi kar sakte/)
})

test('handles support contact phrasing without mislabeling form fields or third-party support as Craftoza', () => {
  const hinglishEmail = createAnswer('Support team ka email id dijiye', services, 'hinglish')
  assert.match(hinglishEmail, new RegExp(supportEmail))

  const phoneRequest = createAnswer('Craftoza ka contact no chahiye', services, 'hinglish')
  assert.match(phoneRequest, /WhatsApp-only support line/)
  assert.match(phoneRequest, /normal voice calls receive nahi kar sakte/)

  const checkoutField = createAnswer('What phone number should users enter in the checkout form?', services, 'en')
  assert.doesNotMatch(checkoutField, new RegExp(supportWhatsAppDisplayNumber.replace(/\+/u, '\\+')))

  const providerSupport = createAnswer('What is Shopify support phone number?', services, 'en')
  assert.match(providerSupport, /don’t have verified contact details for third-party providers/)
  assert.doesNotMatch(providerSupport, new RegExp(supportWhatsAppDisplayNumber.replace(/\+/u, '\\+')))

  const providerField = createAnswer('What email address should I use in Shopify checkout?', services, 'en')
  assert.doesNotMatch(providerField, /verified contact details for third-party providers/)

  const supportHelp = createAnswer('How can I contact Craftoza support?', services, 'en')
  assert.match(supportHelp, new RegExp(supportEmail))
  assert.match(supportHelp, new RegExp(supportWhatsAppDisplayNumber.replace(/\+/u, '\\+')))

  const projectHelp = createAnswer('I need support with my checkout form', services, 'en')
  assert.doesNotMatch(projectHelp, /WhatsApp-only/)
})

test('redirects questions about unrelated websites while keeping website-build requests in scope', () => {
  const externalSite = createAnswer('What are the features of Amazon website?', services, 'en')
  assert.match(externalSite, /Craftoza’s AI assistant/)
  assert.match(externalSite, /can’t verify details or provide support for another website/)

  const domainQuestion = createAnswer('Tell me about example.com', services, 'en')
  assert.match(domainQuestion, /can’t verify details or provide support for another website/)

  const hinglish = createAnswer('Kisi aur website ke bare me batao', services, 'hinglish')
  assert.match(hinglish, /kisi aur website ki details verify/)

  const unrelatedHelp = createAnswer('I need help with another website', services, 'en')
  assert.match(unrelatedHelp, /can’t verify details or provide support for another website/)

  const buildRequest = createAnswer('I want to build a website like Amazon', services, 'en')
  assert.doesNotMatch(buildRequest, /another website/)
})

test('apologizes to help-failure feedback and invites another Craftoza question', () => {
  const english = createAnswer('You are not able to help me with this', services, 'en')
  assert.match(english, /I’m sorry I wasn’t able to help/)
  assert.match(english, /another question about Craftoza/)

  const hinglish = createAnswer('Aap meri help nahi kar pa rahe ho', services, 'hinglish')
  assert.match(hinglish, /Mujhe khed hai/)
  assert.match(hinglish, /Craftoza se related koi aur question/)

  const hindi = createAnswer('आप मेरी मदद नहीं कर पा रहे हैं', services, 'hi')
  assert.match(hindi, /मुझे खेद है/)
  assert.match(hindi, /Craftoza से जुड़ा कोई और सवाल/)

  const regularQuestion = createAnswer('Can you help me with SEO?', services, 'en')
  assert.doesNotMatch(regularQuestion, /I’m sorry I wasn’t able to help/)
})

test('asks for project details before guessing a web project', () => {
  const unclear = createAnswer('Which service is best for me?', services, 'en')
  assert.match(unclear, /tell me what your business sells or does/)
})

test('explains that software development is not currently available', () => {
  const english = createAnswer('Does Craftoza do software development work?', services, 'en')
  assert.match(english, /not a standard listed Craftoza service/)
  assert.match(english, /LMS projects may be scoped under Web Development/)
  assert.doesNotMatch(english, /\bSaaS\b/)

  const hinglish = createAnswer('Kya company software ka kam karti hai?', services, 'hinglish')
  assert.match(hinglish, /standard listed service nahi hai/)
  assert.match(hinglish, /LMS ko requirements ke hisaab se Web Development scope mein/)

  const hindi = createAnswer('क्या कंपनी सॉफ्टवेयर का काम करती है?', services, 'hi')
  assert.match(hindi, /standard listed service नहीं है/)
  assert.match(hindi, /LMS को requirements के अनुसार Web Development के scope में/)
})

test('recommends web development for a new business', () => {
  const hinglish = createAnswer(
    'M ek business start karna chahta hu, sabse pehle kis par kaam karu?',
    services,
    'hinglish',
  )
  assert.match(hinglish, /Web Development se shuruaat/)
  assert.doesNotMatch(hinglish, /later step|expanded/i)
  assert.match(hinglish, /₹7,999/)

  const hindi = createAnswer('मैं नया बिजनेस शुरू करना चाहता हूँ, सबसे पहले क्या करूँ?', services, 'hi')
  assert.match(hindi, /मेरी पहली सलाह Web Development/)
})

test('respects explicitly rejected services without repeating or recommending them', () => {
  const hindi = createAnswer('मुझे वेबसाइट नहीं चाहिए', services, 'hi')
  assert.doesNotMatch(hindi, /वेबसाइट/)

  const alternative = createAnswer(
    'I do not want a website; I need video editing.',
    services,
    'en',
  )
  assert.match(alternative, /Video Editing/)
  assert.doesNotMatch(alternative, /website/i)
})

test('explains that more than five website pages need a scoped quote', () => {
  const english = createAnswer('What would 7 pages cost?', services, 'en')
  assert.match(english, /₹7,999/)
  assert.match(english, /up to 5 pages/)
  assert.match(english, /does not list a fixed per-page rate/)
  assert.equal(isQuoteRelevant('I need 7 pages', services), true)

  const hinglish = createAnswer('Mujhe 5 se jyada page chahiye, price kya hoga?', services, 'hinglish')
  assert.match(hinglish, /₹7,999/)
  assert.match(hinglish, /per-page extra rate fixed nahi hai/)

  const hindi = createAnswer('मुझे 5 से ज्यादा पेज चाहिए, कीमत क्या होगी?', services, 'hi')
  assert.match(hindi, /₹7,999/)
  assert.match(hindi, /अतिरिक्त page की fixed कीमत नहीं/)
})

test('starts a guided estimate for website projects but keeps standalone SEO and integration questions direct', () => {
  assert.equal(isWebsiteEstimateRequest('How much does a Shopify website cost?'), true)
  assert.equal(isWebsiteEstimateRequest('I need an education website'), true)
  assert.equal(isWebsiteEstimateRequest('What would 7 pages cost?'), true)
  assert.equal(isWebsiteEstimateRequest('What does SEO cost for my website?'), false)
  assert.equal(isWebsiteEstimateRequest('How much does Shiprocket integration cost?'), false)
})

test('estimates only from catalog prices and flags extra scope without inventing rates', () => {
  const business = calculateWebsiteEstimate({
    type: 'business',
    pages: 8,
    stack: 'standard',
    features: ['seo-setup', 'seo-monthly', 'shiprocket'],
  }, services)

  assert.equal(business.basePrice, 7999)
  assert.equal(business.oneTimeStartingPrice, 12998)
  assert.equal(business.extraPages, 3)
  assert.equal(business.monthlySeoPrice, 9999)
  assert.deepEqual(business.unpricedFeatures, ['shiprocket'])

  const shopify = calculateWebsiteEstimate({
    type: 'ecommerce',
    pages: 6,
    stack: 'shopify',
    features: ['payment-gateway', 'otp-verification'],
  }, services)
  assert.equal(shopify.oneTimeStartingPrice, 35000)
  assert.equal(shopify.pageCountNeedsScope, true)
  assert.deepEqual(shopify.unpricedFeatures, ['otp-verification'])
  assert.equal(shopify.pricedFeatures.some((item) => item.included), true)

  const woocommerce = calculateWebsiteEstimate({
    type: 'ecommerce',
    pages: 5,
    stack: 'woocommerce',
  }, services)
  assert.equal(woocommerce.requiresManualQuote, true)
  assert.equal(woocommerce.oneTimeStartingPrice, null)
})

test('lists e-commerce features and itemized platform and custom-stack estimates', () => {
  const hinglish = createAnswer('Mujhe ecommerce website me kya kya features milenge?', services, 'hinglish')
  assert.match(hinglish, /privacy, terms, shipping, returns\/refund policies/)
  assert.match(hinglish, /OTP verification/)
  assert.match(hinglish, /admin dashboard/)
  assert.match(hinglish, /₹35,000/)
  assert.match(hinglish, /₹75,000/)
  assert.match(hinglish, /₹85,000/)
  assert.match(hinglish, /₹1,00,000/)
  assert.match(hinglish, /₹25,000/)
  assert.doesNotMatch(hinglish, /₹14,999/)
  assert.equal(isQuoteRelevant('E-commerce website ke features aur price?', services), true)

  const shopifyPrice = createAnswer('Shopify store price?', services, 'en')
  assert.match(shopifyPrice, /Shopify: ₹35,000/)
  assert.match(shopifyPrice, /not a custom backend/)

  const webService = services.find((service) => service.slug === 'web-development')
  assert.deepEqual(
    webService.selectionGroups.find((group) => group.id === 'customStack').options.map((option) => option.value),
    ['php', 'other-stack', 'node-react-vite'],
  )
})

test('gives a localized itemized e-commerce answer for price questions', () => {
  const answer = createAnswer('What is the price for a custom e-commerce website?', services, 'en')
  assert.match(answer, /payment integration ₹7,000/)
  assert.match(answer, /QA\/deployment ₹13,000/)
  assert.match(answer, /Paid ad campaigns and social content are also quoted separately/i)
  assert.match(answer, /actual speed depends on implementation/i)

  const hindi = createAnswer('मुझे ई-कॉमर्स वेबसाइट की कीमत बताइए', services, 'hi')
  assert.match(hindi, /payment integration/)
  assert.match(hindi, /Paid ads/)
  assert.match(hindi, /₹35,000/)
})

test('uses the catalog video starter price and directs exact-price questions to the editing team', () => {
  const answer = createAnswer('What is the exact video editing price?', services, 'en')
  assert.match(answer, /₹999/)
  assert.match(answer, /contact our video-editing team/)
  assert.doesNotMatch(answer, /live market|₹30/)
})

test('answers SEO requests with separate setup and monthly pricing', () => {
  const availability = createAnswer('Kya SEO ka kaam karte ho?', services, 'hinglish')
  assert.match(availability, /^Haan, Craftoza SEO work/)

  const english = createAnswer('What are your SEO services and prices?', services, 'en')
  assert.match(english, /provides SEO work as a separately priced service/)
  assert.match(english, /₹4,999/)
  assert.match(english, /₹9,999\/month/)
  assert.match(english, /rankings, traffic and sales are not guaranteed/)
  assert.equal(isQuoteRelevant('SEO setup quote', services), true)

  const hindi = createAnswer('SEO ka alag rate kya hai?', services, 'hinglish')
  assert.match(hindi, /₹4,999/)
  assert.match(hindi, /₹9,999\/month/)

  const seoService = services.find((service) => service.slug === 'seo')
  assert.equal(seoService.packages.find((item) => item.name === 'Ongoing SEO support').price, 9999)
})

test('answers education website and LMS questions with relevant features and pricing', () => {
  const hinglish = createAnswer(
    'Mujhe coaching institute ki website banwani hai, features aur price kya hoga?',
    services,
    'hinglish',
  )
  assert.match(hinglish, /admission\/enquiry forms/)
  assert.match(hinglish, /student\/teacher\/admin accounts/)
  assert.match(hinglish, /₹7,999/)
  assert.match(hinglish, /₹75,000/)
  assert.match(hinglish, /₹1,00,000/)
  assert.equal(isQuoteRelevant('School website quote', services), true)

  const hindi = createAnswer('LMS for a school price?', services, 'hi')
  assert.match(hindi, /LMS\/student portal/)
  assert.match(hindi, /₹85,000/)
})

test('answers Shiprocket, payment gateway, and other integration questions specifically', () => {
  const shiprocket = createAnswer('Shiprocket add kar sakte ho?', services, 'hinglish')
  assert.match(shiprocket, /Shiprocket integration/)
  assert.match(shiprocket, /tracking/)
  assert.match(shiprocket, /automatically included nahi hai/)
  assert.equal(isQuoteRelevant('Shiprocket ko meri store me add karna hai', services), true)

  const paymentGateway = createAnswer('Can you add Razorpay payment gateway to Shopify?', services, 'en')
  assert.match(paymentGateway, /payment gateway setup can be added/)
  assert.match(paymentGateway, /₹5,000/)
  assert.match(paymentGateway, /KYC/)
  assert.doesNotMatch(paymentGateway, /50% advance/)

  const otherIntegration = createAnswer('Can you integrate a CRM API?', services, 'en')
  assert.match(otherIntegration, /third-party services and APIs can be integrated/)
})
