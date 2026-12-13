import { useEffect, useRef, useState } from 'react'
import { Bot, MessageCircle, Send, Sparkles, X } from 'lucide-react'

const quickQuestions = ['Website ka cost?', 'Software banne mein kitna time?', 'Video editing rates?']
const welcomeMessage = { role: 'assistant', text: 'Hi! Website, software ya video editing ki pricing aur timelines poochhiye.' }

function formatPrice(price) {
  return `₹${price.toLocaleString('en-IN')}`
}

function normalizeMessage(message) {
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

function matchingService(message, services) {
  const keywords = [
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

  const match = keywords.find(({ terms }) => includesAny(message, terms))
  return match ? match.slugs.map((slug) => services.find((service) => service.slug === slug)).filter(Boolean) : []
}

function getStartingPrice(service) {
  const prices = service.packages
    .map((item) => item.price)
    .filter((price) => typeof price === 'number')
  const price = prices.length ? Math.min(...prices) : service.startingPrice
  return typeof price === 'number' ? `${formatPrice(price)} per ${service.priceUnit}` : null
}

function createAnswer(rawMessage, services) {
  const message = normalizeMessage(rawMessage)
  const isPriceQuestion = /\b(cost|price|pricing|kitna|kitne|kharcha|kharche|rate|budget|charge|charges|rupee|rupees|rupaye|starting|estimate)\b/.test(message)
    || includesAny(message, ['कितना', 'कितने', 'खर्च', 'कीमत', 'मूल्य', 'रेट', 'लागत'])
  const isTimeQuestion = /\b(time|timeline|kitne din|kitna time|kab tak|duration|delivery|launch|days|weeks|how long|complete|complete hone)\b/.test(message)
    || includesAny(message, ['समय', 'कितने दिन', 'कितनी देर', 'कब तक', 'अवधि', 'दिन', 'हफ्ते', 'महीने', 'बनेगा', 'बनने में'])
  const isGreeting = /^(hi|hello|hey|namaste|namaskar|good morning|good evening)\b/.test(message) || message.startsWith('नमस्ते')
  const matchedServices = matchingService(message, services)
  const contactTip = ' Exact quote ke liye “Get a Free Quote” form se project details bhej sakte hain.'

  if (isGreeting) {
    return 'Hi! Main Craftoza ka quick assistant hoon. Website, software, video editing, pricing, timelines ya hamare process ke baare mein poochhiye.'
  }

  if (/\b(payment|advance|pay|payment terms|installment)\b/.test(message) || includesAny(message, ['भुगतान', 'अग्रिम'])) {
    return 'Payment terms: 50% advance kaam shuru hone se pehle, aur baaki 50% completion par final handover se pehle hota hai.'
  }

  if (/\b(process|how do you work|steps|kaise kaam|kaise banate)\b/.test(message) || includesAny(message, ['प्रक्रिया', 'कैसे काम'])) {
    return 'Hamari process simple hai: free consultation, UI/UX design, development, phir testing aur launch support. Pehle aapke goals aur scope samajhte hain.'
  }

  if (isTimeQuestion) {
    if (matchedServices.some((service) => service.slug === 'video-editing')) {
      return 'Video editing ka turnaround video length, edits aur add-ons par depend karta hai. Brief dekhkar team aapko realistic delivery date confirm karegi.'
    }
    if (matchedServices.some((service) => ['saas-software', 'mobile-apps'].includes(service.slug))) {
      return 'Software ya app ka timeline features, integrations aur platforms par depend karta hai. Simple website builds 5–10 din mein launch ho sakte hain; custom software ka schedule scope review ke baad confirm hota hai.'
    }
    return 'Simple website builds 5–10 din mein launch ho sakte hain. Custom features, content aur approvals timeline ko affect karte hain; exact schedule free consultation ke baad confirm hota hai.'
  }

  if (isPriceQuestion && matchedServices.length) {
    if (matchedServices.some((service) => ['business-website', 'web-development'].includes(service.slug))) {
      return 'Business website (up to 5 pages) ₹7,999 se start hoti hai. Custom web application ₹29,999 se start hoti hai; extra features ka final quote scope ke hisaab se hota hai.' + contactTip
    }
    const prices = matchedServices
      .map((service) => ({ service, price: getStartingPrice(service) }))
      .filter((item) => item.price)
    if (prices.length) {
      return `${prices.map(({ service, price }) => `${service.title} ${price} se start hota hai`).join('. ')}. Final quote features aur scope par depend karta hai.` + contactTip
    }
    return `${matchedServices.map((service) => service.title).join(' / ')} ka price requirements ke hisaab se scope hota hai. Free consultation mein team aapko exact quote degi.` + contactTip
  }

  if (isPriceQuestion) {
    const pricedServices = services
      .map((service) => ({ service, price: getStartingPrice(service) }))
      .filter((item) => item.price)
    const prices = pricedServices.map(({ service, price }) => `${service.title}: ${price}`).join('; ')
    return `Starting prices: ${prices}. Custom scope, digital marketing, redesign aur cybersecurity ke liye tailored quote diya jata hai.` + contactTip
  }

  if (matchedServices.length) {
    return matchedServices.map((service) => {
      const price = getStartingPrice(service)
      return `${service.title}: ${service.summary}${price ? ` Starting at ${price}.` : ''}`
    }).join('\n') + contactTip
  }

  if (/\b(service|services|what do you|kya karte|kya kya|build|banate)\b/.test(message) || includesAny(message, ['सेवाएं', 'सेवा', 'क्या बनाते', 'क्या करते'])) {
    return `Craftoza websites aur web apps, e-commerce stores, SaaS software, mobile apps, video editing, graphic design, digital marketing, redesign aur cybersecurity mein help karta hai. Kisi ek service ka naam batayein, main starting price share kar dunga.`
  }

  return 'Main Craftoza services, starting prices, timelines, payment terms aur process ke quick answers de sakta hoon. Aap kya build karna chahte hain—website, software/app, online store ya video?'
}

export default function Assistant({ services = [] }) {
  const [isOpen, setIsOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([welcomeMessage])
  const messagesEndRef = useRef(null)

  useEffect(() => {
    if (isOpen) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [isOpen, messages])

  const sendMessage = (text = question) => {
    const trimmed = text.trim()
    if (!trimmed) return
    setMessages((current) => [
      ...current,
      { role: 'user', text: trimmed },
      { role: 'assistant', text: createAnswer(trimmed, services) },
    ])
    setQuestion('')
  }

  const closeAssistant = () => {
    setIsOpen(false)
    setQuestion('')
    setMessages([welcomeMessage])
  }

  return (
    <div className={`assistant-widget ${isOpen ? 'assistant-widget-open' : ''}`}>
      {isOpen && (
        <section className="assistant-panel" aria-label="Craftoza quick assistant">
          <div className="assistant-header">
            <span className="assistant-avatar"><Sparkles size={17} /></span>
            <div><strong>Craftoza assistant</strong><small>Quick answers about our services</small></div>
            <button type="button" className="assistant-close" aria-label="Close assistant" onClick={closeAssistant}><X size={18} /></button>
          </div>
          <div className="assistant-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div className={`assistant-message assistant-message-${message.role}`} key={`${message.role}-${index}`}>
                {message.role === 'assistant' && <span className="assistant-message-icon"><Bot size={14} /></span>}
                <p>{message.text}</p>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
          {messages.length === 1 && (
            <div className="assistant-prompts" aria-label="Suggested questions">
              {quickQuestions.map((prompt) => (
                <button type="button" key={prompt} onClick={() => sendMessage(prompt)}>{prompt}</button>
              ))}
            </div>
          )}
          <form className="assistant-form" onSubmit={(event) => { event.preventDefault(); sendMessage() }}>
            <label className="sr-only" htmlFor="assistant-question">Ask about Craftoza services</label>
            <input id="assistant-question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Type your question..." maxLength={300} />
            <button type="submit" aria-label="Send question" disabled={!question.trim()}><Send size={16} /></button>
          </form>
          <p className="assistant-disclaimer">Instant FAQ answers. Final quote and timeline are confirmed by our team.</p>
        </section>
      )}
      <button
        className={`assistant-toggle ${isOpen ? 'assistant-toggle-open' : ''}`}
        type="button"
        aria-label={isOpen ? 'Close Craftoza assistant' : 'Open Craftoza assistant'}
        aria-expanded={isOpen}
        onClick={() => (isOpen ? closeAssistant() : setIsOpen(true))}
      >
        {isOpen ? <X size={21} /> : <><MessageCircle size={19} /><span>Ask Craftoza</span></>}
      </button>
    </div>
  )
}
