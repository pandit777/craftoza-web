import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Bot, MessageCircle, Send, Sparkles, X } from 'lucide-react'
import { apiRequest } from './api.js'

const quickQuestions = ['Website ka cost?', 'Software banne mein kitna time?', 'Video editing rates?']
const welcomeMessage = { role: 'assistant', text: 'Hi! Website, software ya video editing ki pricing aur timelines poochhiye.' }
const budgetOptions = ['₹8,000 – ₹15,000', '₹15,000 – ₹30,000', '₹30,000 – ₹75,000', '₹75,000+', 'Need a recommendation']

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

function isPlatformQuestion(message) {
  const normalized = normalizeMessage(message)
  return includesAny(normalized, [
    'shopify',
    'wix',
    'wixsite',
    'wix site',
    'wordpress',
    'woocommerce',
    'platform',
    'प्लेटफॉर्म',
    'प्लेटफार्म',
  ])
}

function isQuoteRelevant(message, services) {
  const normalized = normalizeMessage(message)
  return isPlatformQuestion(message)
    || matchingService(normalized, services).length > 0
    || /\b(cost|price|pricing|kitna|kitne|kharcha|kharche|rate|budget|estimate|time|timeline|delivery|launch)\b/.test(normalized)
    || includesAny(normalized, ['कितना', 'कितने', 'खर्च', 'कीमत', 'लागत', 'समय', 'कब तक'])
}

function scrollMessagesToBottom(container, behavior = 'smooth') {
  if (container) container.scrollTo({ top: container.scrollHeight, behavior })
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

  if (isPlatformQuestion(rawMessage) && !isPriceQuestion && !isTimeQuestion) {
    return 'Haan! Craftoza aapki website Shopify, Wix, WordPress/WooCommerce ya custom-coded platform par bana sakta hai. Aapke business, features aur budget ke hisaab se hum sahi platform recommend karenge. Neeche button se free quote ke liye apni requirements bhejiye.'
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

export default function Assistant({ services = [], whatsappUrl }) {
  const [isOpen, setIsOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([welcomeMessage])
  const [quoteFlow, setQuoteFlow] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const widgetRef = useRef(null)
  const messagesContainerRef = useRef(null)
  const questionInputRef = useRef(null)

  useEffect(() => {
    if (isOpen) scrollMessagesToBottom(messagesContainerRef.current)
  }, [isOpen, messages])

  useEffect(() => {
    if (!isOpen) return undefined

    const viewport = window.visualViewport
    const updateViewport = () => {
      const height = viewport?.height || window.innerHeight
      const offsetTop = viewport?.offsetTop || 0
      widgetRef.current?.style.setProperty('--assistant-viewport-height', `${height}px`)
      widgetRef.current?.style.setProperty('--assistant-viewport-top', `${offsetTop}px`)
    }
    const resizeViewport = () => {
      updateViewport()
      if (document.activeElement === questionInputRef.current) {
        scrollMessagesToBottom(messagesContainerRef.current)
      }
    }

    updateViewport()
    window.addEventListener('resize', resizeViewport)
    viewport?.addEventListener('resize', resizeViewport)
    viewport?.addEventListener('scroll', updateViewport)
    return () => {
      window.removeEventListener('resize', resizeViewport)
      viewport?.removeEventListener('resize', resizeViewport)
      viewport?.removeEventListener('scroll', updateViewport)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen || !window.matchMedia('(max-width: 800px)').matches) return undefined

    const body = document.body
    const root = document.documentElement
    const scrollY = window.scrollY
    const originalBodyStyles = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    }
    const originalRootOverflow = root.style.overflow
    const originalRootScrollBehavior = root.style.scrollBehavior

    root.style.overflow = 'hidden'
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'
    body.style.overflow = 'hidden'

    return () => {
      root.style.overflow = originalRootOverflow
      Object.assign(body.style, originalBodyStyles)
      root.style.scrollBehavior = 'auto'
      window.scrollTo(0, scrollY)
      root.style.scrollBehavior = originalRootScrollBehavior
    }
  }, [isOpen])

  const sendMessage = (text = question) => {
    const trimmed = text.trim()
    if (!trimmed) return

    if (quoteFlow) {
      handleQuoteText(trimmed)
      setQuestion('')
      return
    }

    setMessages((current) => [
      ...current,
      { role: 'user', text: trimmed },
      { role: 'assistant', text: createAnswer(trimmed, services), showQuote: isQuoteRelevant(trimmed, services) },
    ])
    setQuestion('')
  }

  const appendAssistantMessage = (text, extra = {}) => {
    setMessages((current) => [...current, { role: 'assistant', text, ...extra }])
  }

  const beginQuoteFlow = () => {
    if (quoteFlow || isSubmitting) return
    setQuoteFlow({ step: 'name', data: { selections: {} } })
    appendAssistantMessage('Zaroor! Free quote ke liye sabse pehle aapka poora naam kya hai?')
  }

  const askNextSelection = (flow) => {
    const groups = flow.data.service.selectionGroups.filter((group) => group.required)
    if (flow.groupIndex >= groups.length) {
      const { name, whatsapp, service, budget, message, selections } = flow.data
      const selectionSummary = groups.flatMap((group) => {
        const values = selections[group.id]
        if (!values) return []
        const labels = (Array.isArray(values) ? values : [values])
          .map((value) => group.options.find((option) => option.value === value)?.label)
          .filter(Boolean)
        return labels.length ? [`${group.label}: ${labels.join(', ')}`] : []
      })
      setQuoteFlow({ ...flow, step: 'review' })
      appendAssistantMessage(
        `Please review your inquiry:\nName: ${name}\nWhatsApp: ${whatsapp}\nService: ${service.title}\nBudget: ${budget}\nProject: ${message}${selectionSummary.length ? `\n${selectionSummary.join('\n')}` : ''}\n\nPress “Confirm & Send Inquiry” to share these details with Craftoza so our team can contact you on WhatsApp.`,
        { confirmQuote: true },
      )
      return
    }

    const group = groups[flow.groupIndex]
    setQuoteFlow({ ...flow, step: 'selection', selectedValues: [] })
    appendAssistantMessage(
      `${group.label}${group.description ? `\n${group.description}` : ''}`,
      {
        choices: group.options.map(({ label, value }) => ({ label, value })),
        multiChoice: group.type === 'multi',
        continueSelection: group.type === 'multi',
      },
    )
  }

  const handleQuoteText = (text) => {
    if (!quoteFlow) return
    const value = text.trim()

    if (quoteFlow.step === 'name') {
      if (value.length < 2 || value.length > 100) {
        appendAssistantMessage('Naam 2 se 100 characters ke beech likhein, phir dobara bhejein.')
        return
      }
      const data = { ...quoteFlow.data, name: value }
      setQuoteFlow({ ...quoteFlow, step: 'service', data })
      setMessages((current) => [
        ...current,
        { role: 'user', text: value },
        {
          role: 'assistant',
          text: `Thank you, ${value}! Aapko kis service ki zaroorat hai?`,
          choices: services.map((service) => ({ label: service.title, value: service.slug })),
        },
      ])
      return
    }

    if (quoteFlow.step === 'whatsapp') {
      const digits = value.replace(/\D/g, '')
      if (value.length > 40 || digits.length < 8 || digits.length > 15) {
        appendAssistantMessage('Please ek valid WhatsApp number country code ke saath bhejein, jaise +91 98765 43210.')
        return
      }
      setQuoteFlow({ ...quoteFlow, step: 'budget', data: { ...quoteFlow.data, whatsapp: value } })
      setMessages((current) => [
        ...current,
        { role: 'user', text: value },
        {
          role: 'assistant',
          text: 'Aapka approximate budget kya hai? Agar abhi sure nahi hain, recommendation choose kar sakte hain.',
          choices: budgetOptions.map((option) => ({ label: option, value: option })),
        },
      ])
      return
    }

    if (quoteFlow.step === 'details') {
      if (value.length > 1200) {
        appendAssistantMessage('Project details 1200 characters se chhote rakhein, phir dobara bhejein.')
        return
      }
      const data = { ...quoteFlow.data, message: value }
      setMessages((current) => [...current, { role: 'user', text: value }])
      askNextSelection({ ...quoteFlow, data, groupIndex: 0 })
      return
    }

    appendAssistantMessage('Aage badhne ke liye upar diye gaye options mein se select karein.')
  }

  const chooseQuoteOption = (value) => {
    if (!quoteFlow || isSubmitting) return

    if (quoteFlow.step === 'service') {
      const service = services.find((item) => item.slug === value)
      if (!service) return
      setQuoteFlow({ ...quoteFlow, step: 'whatsapp', data: { ...quoteFlow.data, service } })
      setMessages((current) => [
        ...current,
        { role: 'user', text: service.title },
        { role: 'assistant', text: 'Aapka WhatsApp number kya hai? Country code ke saath bhejein, jaise +91 98765 43210.' },
      ])
      return
    }

    if (quoteFlow.step === 'budget') {
      setQuoteFlow({ ...quoteFlow, step: 'details', data: { ...quoteFlow.data, budget: value } })
      setMessages((current) => [
        ...current,
        { role: 'user', text: value },
        { role: 'assistant', text: 'Aapko kya banwana hai? Features ya project ka short description likhein.' },
      ])
      return
    }

    if (quoteFlow.step === 'selection') {
      const group = quoteFlow.data.service.selectionGroups.filter((item) => item.required)[quoteFlow.groupIndex]
      if (!group || !group.options.some((option) => option.value === value)) return

      if (group.type === 'multi') {
        const selectedValues = quoteFlow.selectedValues.includes(value)
          ? quoteFlow.selectedValues.filter((item) => item !== value)
          : [...quoteFlow.selectedValues, value]
        setQuoteFlow({ ...quoteFlow, selectedValues })
        setMessages((current) => current.map((message, index) => (
          index === current.length - 1 ? { ...message, selectedValues } : message
        )))
        return
      }

      const label = group.options.find((option) => option.value === value)?.label || value
      const data = { ...quoteFlow.data, selections: { ...quoteFlow.data.selections, [group.id]: value } }
      setMessages((current) => [...current, { role: 'user', text: label }])
      askNextSelection({ ...quoteFlow, data, groupIndex: quoteFlow.groupIndex + 1 })
    }
  }

  const continueMultiSelection = () => {
    if (quoteFlow?.step !== 'selection' || !quoteFlow.selectedValues?.length || isSubmitting) {
      setMessages((current) => current.map((message, index) => (
        index === current.length - 1 ? { ...message, selectionError: 'Please select at least one option.' } : message
      )))
      return
    }

    const group = quoteFlow.data.service.selectionGroups.filter((item) => item.required)[quoteFlow.groupIndex]
    const labels = quoteFlow.selectedValues
      .map((value) => group.options.find((option) => option.value === value)?.label)
      .filter(Boolean)
    const data = {
      ...quoteFlow.data,
      selections: { ...quoteFlow.data.selections, [group.id]: quoteFlow.selectedValues },
    }
    setMessages((current) => [...current, { role: 'user', text: labels.join(', ') }])
    askNextSelection({ ...quoteFlow, data, groupIndex: quoteFlow.groupIndex + 1, selectedValues: [] })
  }

  const submitQuote = async () => {
    if (quoteFlow?.step !== 'review' || isSubmitting) return
    setIsSubmitting(true)
    try {
      const { name, whatsapp, service, budget, message, selections } = quoteFlow.data
      const result = await apiRequest('/api/leads', {
        method: 'POST',
        body: JSON.stringify({ name, whatsapp, service: service.slug, budget, message, selections }),
      })
      const confirmation = result.sheetSync?.status === 'synced'
        ? 'Thank you! Your inquiry has been sent to Craftoza. Our team will contact you on WhatsApp.'
        : 'Your inquiry has been received. Our team will contact you on WhatsApp.'
      setQuoteFlow(null)
      appendAssistantMessage(confirmation)
    } catch (error) {
      appendAssistantMessage(`Inquiry send nahi ho saki: ${error.message}. Please try again.`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const closeAssistant = () => {
    setIsOpen(false)
    setQuestion('')
    setMessages([welcomeMessage])
    setQuoteFlow(null)
  }

  return (
    <div ref={widgetRef} className={`assistant-widget ${isOpen ? 'assistant-widget-open' : ''}`}>
      {isOpen && (
        <section className="assistant-panel" aria-label="Craftoza quick assistant">
          <div className="assistant-header">
            <span className="assistant-avatar"><Sparkles size={17} /></span>
            <div><strong>Craftoza assistant</strong><small>Quick answers about our services</small></div>
            <button type="button" className="assistant-close" aria-label="Close assistant" onClick={closeAssistant}><X size={18} /></button>
          </div>
          <div ref={messagesContainerRef} className="assistant-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div className={`assistant-message assistant-message-${message.role}`} key={`${message.role}-${index}`}>
                {message.role === 'assistant' && <span className="assistant-message-icon"><Bot size={14} /></span>}
                <div className="assistant-message-content">
                  <p>{message.text}</p>
                  {message.showQuote && (
                    <button className="button button-primary assistant-quote-button" type="button" disabled={Boolean(quoteFlow) || isSubmitting} onClick={beginQuoteFlow}>
                      Get a Free Quote <ArrowUpRight size={14} />
                    </button>
                  )}
                  {message.choices && (
                    <div className="assistant-choices">
                      {message.choices.map(({ label, value }) => {
                        const selected = message.selectedValues?.includes(value)
                        return (
                          <button
                            className={`assistant-choice ${selected ? 'assistant-choice-selected' : ''}`}
                            type="button"
                            key={value}
                            aria-pressed={message.multiChoice ? Boolean(selected) : undefined}
                            disabled={isSubmitting}
                            onClick={() => chooseQuoteOption(value)}
                          >
                            {label}
                          </button>
                        )
                      })}
                      {message.selectionError && <span className="assistant-choice-error" role="alert">{message.selectionError}</span>}
                      {message.continueSelection && (
                        <button className="button button-primary assistant-quote-button" type="button" onClick={continueMultiSelection}>
                          Continue <ArrowUpRight size={14} />
                        </button>
                      )}
                    </div>
                  )}
                  {message.confirmQuote && (
                    <button className="button button-primary assistant-quote-button" type="button" disabled={isSubmitting} onClick={submitQuote}>
                      {isSubmitting ? 'Sending inquiry...' : 'Confirm & Send Inquiry'} {!isSubmitting && <ArrowUpRight size={14} />}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          {messages.length === 1 && (
            <div className="assistant-prompts" aria-label="Suggested questions">
              {quickQuestions.map((prompt) => (
                <button type="button" key={prompt} onClick={() => sendMessage(prompt)}>{prompt}</button>
              ))}
            </div>
          )}
          <form className="assistant-form" onSubmit={(event) => { event.preventDefault(); sendMessage() }}>
            <label className="sr-only" htmlFor="assistant-question">{quoteFlow ? 'Answer Craftoza quote questions' : 'Ask about Craftoza services'}</label>
            <input
              ref={questionInputRef}
              id="assistant-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={quoteFlow?.step === 'name' ? 'Your full name...' : quoteFlow?.step === 'whatsapp' ? 'Your WhatsApp number...' : quoteFlow?.step === 'details' ? 'Describe your project...' : 'Type your question...'}
              maxLength={quoteFlow?.step === 'details' ? 1200 : quoteFlow?.step === 'name' ? 100 : quoteFlow?.step === 'whatsapp' ? 40 : 300}
              disabled={isSubmitting || ['service', 'budget', 'selection', 'review'].includes(quoteFlow?.step)}
            />
            <button type="submit" aria-label="Send question" disabled={!question.trim() || isSubmitting || ['service', 'budget', 'selection', 'review'].includes(quoteFlow?.step)}><Send size={16} /></button>
          </form>
          <p className="assistant-disclaimer">Instant FAQ answers. Final quote and timeline are confirmed by our team.</p>
          <a className="assistant-whatsapp-link" href={whatsappUrl} target="_blank" rel="noreferrer">
            <MessageCircle size={14} /> Prefer to talk directly? Chat on WhatsApp
          </a>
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
