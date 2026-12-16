import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Bot, MessageCircle, Send, Sparkles, X } from 'lucide-react'
import { apiRequest } from './api.js'
import {
  conversationText,
  calculateWebsiteEstimate,
  createAnswer,
  detectConversationLanguage,
  isQuoteRelevant,
  isWebsiteEstimateRequest,
  localizeGroupDescription,
  localizeGroupLabel,
} from './assistant-responses.js'

const welcomeMessage = { role: 'assistant', text: 'Hi! Ask me about our services, pricing, or timelines.' }
const budgetOptions = ['₹4,000 – ₹8,000', '₹8,000 – ₹15,000', '₹15,000 – ₹35,000', '₹35,000 – ₹75,000', '₹75,000 – ₹1,00,000', '₹1,00,000+', 'Need a recommendation']
const websiteTypes = [
  { value: 'business', label: 'Business website' },
  { value: 'ecommerce', label: 'E-commerce store' },
  { value: 'education', label: 'Education website' },
  { value: 'lms', label: 'LMS / student portal' },
  { value: 'portfolio', label: 'Portfolio / blog' },
  { value: 'custom', label: 'Custom website / web app' },
]
const websiteFeatureChoices = [
  { value: 'none', label: 'No additional features' },
  { value: 'payment-gateway', label: 'Payment gateway' },
  { value: 'shiprocket', label: 'Shiprocket shipping / tracking' },
  { value: 'otp-verification', label: 'OTP verification' },
  { value: 'advanced-returns', label: 'Advanced returns / refunds' },
  { value: 'admin-api-database', label: 'Custom admin panel / backend / API / database' },
  { value: 'seo-setup', label: 'SEO setup (from ₹4,999 one-time)' },
  { value: 'seo-monthly', label: 'Ongoing SEO (from ₹9,999/month)' },
  { value: 'other', label: 'Other custom feature / integration' },
]

function websiteStackChoices(type) {
  const choices = [
    { value: 'standard', label: 'Standard / WordPress (basic site)' },
    { value: 'shopify', label: 'Shopify' },
    { value: 'woocommerce', label: 'WooCommerce (custom quote)' },
    { value: 'php', label: 'Custom PHP' },
    { value: 'other-stack', label: 'Other custom stack' },
    { value: 'node-react-vite', label: 'Node.js + React/Vite' },
  ]
  if (type === 'ecommerce') return choices.filter(({ value }) => value !== 'standard')
  if (type === 'lms' || type === 'custom') return choices.filter(({ value }) => !['standard', 'shopify', 'woocommerce'].includes(value))
  return choices.filter(({ value }) => !['shopify', 'woocommerce'].includes(value))
}

function formatRupees(amount) {
  return `₹${amount.toLocaleString('en-IN')}`
}

function scrollMessagesToBottom(container, behavior = 'smooth') {
  if (container) container.scrollTo({ top: container.scrollHeight, behavior })
}


export default function Assistant({ services = [], whatsappUrl }) {
  const [isOpen, setIsOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([welcomeMessage])
  const [quoteFlow, setQuoteFlow] = useState(null)
  const [websiteEstimateFlow, setWebsiteEstimateFlow] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [responseLanguage, setResponseLanguage] = useState('en')
  const [languagePreference, setLanguagePreference] = useState(null)
  const widgetRef = useRef(null)
  const messagesContainerRef = useRef(null)
  const questionInputRef = useRef(null)
  const responseVariantRef = useRef(0)

  useEffect(() => {
    if (isOpen) scrollMessagesToBottom(messagesContainerRef.current)
  }, [isOpen, messages])

  useEffect(() => {
    const openFromAssistantLink = () => {
      if (window.location.hash === '#ai-assistant') setIsOpen(true)
    }

    openFromAssistantLink()
    window.addEventListener('hashchange', openFromAssistantLink)
    return () => window.removeEventListener('hashchange', openFromAssistantLink)
  }, [])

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

  const appendAssistantMessage = (text, extra = {}) => {
    setMessages((current) => [...current, { role: 'assistant', text, ...extra }])
  }

  const askWebsiteEstimateStep = (flow, language = responseLanguage) => {
    setWebsiteEstimateFlow(flow)

    if (flow.step === 'type') {
      appendAssistantMessage(conversationText(language, 'websiteTypePrompt'), {
        choices: websiteTypes,
        websiteEstimate: true,
      })
    } else if (flow.step === 'pages') {
      appendAssistantMessage(conversationText(language, 'websitePagesPrompt'))
    } else if (flow.step === 'stack') {
      appendAssistantMessage(conversationText(language, 'websiteStackPrompt'), {
        choices: websiteStackChoices(flow.data.type),
        websiteEstimate: true,
      })
    } else if (flow.step === 'features') {
      appendAssistantMessage(conversationText(language, 'websiteFeaturesPrompt'), {
        choices: websiteFeatureChoices,
        multiChoice: true,
        continueSelection: true,
        websiteEstimate: true,
      })
    } else if (flow.step === 'details') {
      appendAssistantMessage(conversationText(language, 'websiteDetailsPrompt'))
    }
  }

  const startWebsiteEstimate = (text, language) => {
    setMessages((current) => [...current, { role: 'user', text }])
    askWebsiteEstimateStep({ step: 'type', data: {} }, language)
  }

  const finishWebsiteEstimate = (flow, language) => {
    const estimate = calculateWebsiteEstimate({
      type: flow.data.type,
      pages: flow.data.pages,
      stack: flow.data.stack,
      features: flow.data.features,
    }, services)
    const featureLabels = flow.data.features
      .map((value) => websiteFeatureChoices.find((choice) => choice.value === value)?.label)
      .filter(Boolean)
    const includedGateway = estimate.pricedFeatures.some((item) => item.id === 'payment-gateway')
    const paidSeo = estimate.pricedFeatures.filter((item) => item.id !== 'payment-gateway')
    const unpricedFeatureLabels = estimate.unpricedFeatures
      .map((value) => websiteFeatureChoices.find((choice) => choice.value === value)?.label)
      .filter(Boolean)
    const customDetails = /^(?:none|no|nope|नहीं|नही|kuch nahi|kuch nahi chahiye)$/iu.test(flow.data.details.trim())
      ? ''
      : flow.data.details.trim()
    const languageLabels = {
      en: {
        base: (name, price) => `Starting package: ${name} — ${formatRupees(price)}.`,
        starterPages: (pages) => `Pages: ${pages}; within the listed starter scope of up to 5 pages.`,
        extraPages: (pages) => `${pages} page(s) are beyond the 5-page starter scope; no per-page rate is listed, so they need a custom quote.`,
        unspecifiedPages: (pages) => `Requested pages: ${pages}; the catalog does not specify the included page count for this platform/package.`,
        seoSetup: (price) => `SEO setup: add ${formatRupees(price)} one-time (listed starting price).`,
        monthlySeo: (price) => `Ongoing SEO: ${formatRupees(price)}/month separately; not included in the one-time estimate.`,
        includedGateway: 'One standard payment gateway is included in the listed e-commerce starting package.',
        unpriced: (items) => `Items needing custom pricing: ${items}.`,
        noExtras: 'No additional priced features selected.',
        details: (value) => `Other requested scope, not priced: ${value}.`,
      },
      hi: {
        base: (name, price) => `शुरुआती package: ${name} — ${formatRupees(price)}।`,
        starterPages: (pages) => `Pages: ${pages}; सूचीबद्ध starter scope में 5 तक pages शामिल हैं।`,
        extraPages: (pages) => `${pages} page(s) 5-page starter scope से अधिक हैं; प्रति page कीमत सूची में नहीं है, इसलिए custom quote चाहिए।`,
        unspecifiedPages: (pages) => `माँगे गए pages: ${pages}; इस platform/package में शामिल pages की संख्या सूची में नहीं है।`,
        seoSetup: (price) => `SEO setup: one-time ${formatRupees(price)} जोड़ें (सूचीबद्ध शुरुआती कीमत)।`,
        monthlySeo: (price) => `Ongoing SEO: अलग से ${formatRupees(price)}/month; one-time estimate में शामिल नहीं।`,
        includedGateway: 'एक standard payment gateway सूचीबद्ध e-commerce starting package में शामिल है।',
        unpriced: (items) => `जिनकी custom कीमत तय करनी होगी: ${items}।`,
        noExtras: 'कोई अतिरिक्त priced feature नहीं चुना।',
        details: (value) => `अन्य माँगा गया scope, जिसकी कीमत शामिल नहीं है: ${value}।`,
      },
      hinglish: {
        base: (name, price) => `Starting package: ${name} — ${formatRupees(price)}.`,
        starterPages: (pages) => `Pages: ${pages}; listed starter scope mein up to 5 pages included hain.`,
        extraPages: (pages) => `${pages} page(s) 5-page starter scope se extra hain; per-page rate listed nahi hai, isliye custom quote chahiye.`,
        unspecifiedPages: (pages) => `Requested pages: ${pages}; is platform/package mein kitne pages included hain, catalog mein specified nahi hai.`,
        seoSetup: (price) => `SEO setup: one-time ${formatRupees(price)} add hoga (listed starting price).`,
        monthlySeo: (price) => `Ongoing SEO: alag se ${formatRupees(price)}/month; one-time estimate mein included nahi.`,
        includedGateway: 'Ek standard payment gateway listed e-commerce starting package mein included hai.',
        unpriced: (items) => `Jinki custom pricing confirm karni hogi: ${items}.`,
        noExtras: 'Koi additional priced feature select nahi kiya.',
        details: (value) => `Other requested scope, jiska price include nahi hai: ${value}.`,
      },
    }
    const labels = languageLabels[language] || languageLabels.en
    const pageLine = estimate.extraPages === null
      ? labels.unspecifiedPages(estimate.pageCount)
      : estimate.extraPages > 0
        ? labels.extraPages(estimate.extraPages)
        : labels.starterPages(estimate.pageCount)
    const seoLine = paidSeo.map((item) => (
      item.id === 'seo-setup'
        ? labels.seoSetup(item.price)
        : labels.monthlySeo(item.price)
    )).join('\n')
    const featureLines = [
      ...(includedGateway ? [labels.includedGateway] : []),
      ...(unpricedFeatureLabels.length ? [labels.unpriced(unpricedFeatureLabels.join(', '))] : []),
      ...(!featureLabels.length ? [labels.noExtras] : []),
    ]
    const customLine = customDetails ? labels.details(customDetails) : ''
    const typeLabel = websiteTypes.find((item) => item.value === flow.data.type)?.label || flow.data.type
    const stackLabel = websiteStackChoices(flow.data.type).find((item) => item.value === flow.data.stack)?.label || flow.data.stack
    const values = {
      type: typeLabel,
      stack: stackLabel,
      pages: flow.data.pages,
      price: estimate.oneTimeStartingPrice === null ? '' : `${formatRupees(estimate.oneTimeStartingPrice)}+`,
      baseLine: estimate.basePrice === null ? '' : labels.base(estimate.basePackageName, estimate.basePrice),
      pageLine,
      seoLine: seoLine ? `\n${seoLine}` : '',
      featuresLine: featureLines.length ? `\n${featureLines.join('\n')}` : '',
      customLine: customLine ? `\n${customLine}` : '',
    }
    const answer = estimate.requiresManualQuote
      ? conversationText(language, 'websiteEstimateManual', values)
      : conversationText(language, 'websiteEstimateResult', values)

    setWebsiteEstimateFlow(null)
    appendAssistantMessage(answer, { showQuote: true })
  }

  const handleWebsiteEstimateText = (text, language) => {
    if (websiteEstimateFlow?.step === 'pages') {
      const pageCount = Number(text.match(/\d+/u)?.[0])
      if (!Number.isSafeInteger(pageCount) || pageCount < 1) {
        appendAssistantMessage(conversationText(language, 'websiteInvalidPages'))
        return
      }
      setMessages((current) => [...current, { role: 'user', text }])
      askWebsiteEstimateStep({
        ...websiteEstimateFlow,
        step: 'stack',
        data: { ...websiteEstimateFlow.data, pages: pageCount },
      }, language)
      return
    }

    if (websiteEstimateFlow?.step === 'details') {
      if (text.length > 1000) {
        appendAssistantMessage(conversationText(language, 'detailsLimit'))
        return
      }
      const flow = { ...websiteEstimateFlow, data: { ...websiteEstimateFlow.data, details: text } }
      setMessages((current) => [...current, { role: 'user', text }])
      finishWebsiteEstimate(flow, language)
    }
  }

  const chooseWebsiteEstimateOption = (value) => {
    if (!websiteEstimateFlow || isSubmitting) return
    const flow = websiteEstimateFlow
    const lastMessage = messages[messages.length - 1]
    const choice = lastMessage.choices?.find((item) => item.value === value)
    if (!choice) return

    if (flow.step === 'features') {
      let selectedValues
      if (value === 'none') {
        selectedValues = ['none']
      } else {
        selectedValues = (flow.selectedValues || []).filter((item) => item !== 'none')
        selectedValues = selectedValues.includes(value)
          ? selectedValues.filter((item) => item !== value)
          : [...selectedValues, value]
      }
      setWebsiteEstimateFlow({ ...flow, selectedValues })
      setMessages((current) => current.map((message, index) => (
        index === current.length - 1 ? { ...message, selectedValues, selectionError: undefined } : message
      )))
      return
    }

    setMessages((current) => [...current, { role: 'user', text: choice.label }])
    if (flow.step === 'type') {
      askWebsiteEstimateStep({
        step: 'pages',
        data: { type: value },
      })
    } else if (flow.step === 'stack') {
      askWebsiteEstimateStep({
        ...flow,
        step: 'features',
        data: { ...flow.data, stack: value },
        selectedValues: [],
      })
    }
  }

  const continueWebsiteEstimateSelection = () => {
    if (websiteEstimateFlow?.step !== 'features' || !websiteEstimateFlow.selectedValues?.length || isSubmitting) {
      setMessages((current) => current.map((message, index) => (
        index === current.length - 1
          ? { ...message, selectionError: conversationText(responseLanguage, 'select') }
          : message
      )))
      return
    }

    const features = websiteEstimateFlow.selectedValues.filter((value) => value !== 'none')
    const labels = features.map((value) => websiteFeatureChoices.find((choice) => choice.value === value)?.label).filter(Boolean)
    setMessages((current) => [...current, { role: 'user', text: labels.length ? labels.join(', ') : 'No additional features' }])
    askWebsiteEstimateStep({
      ...websiteEstimateFlow,
      step: 'details',
      data: { ...websiteEstimateFlow.data, features },
    })
  }

  const sendMessage = (text = question) => {
    const trimmed = text.trim()
    if (!trimmed) return

    const detected = detectConversationLanguage(trimmed, languagePreference)
    setResponseLanguage(detected.language)
    setLanguagePreference(detected.preference)

    if (detected.languageChanged) {
      setMessages((current) => [
        ...current,
        { role: 'user', text: trimmed },
        { role: 'assistant', text: createAnswer(trimmed, services, detected.language, responseVariantRef.current++, true) },
      ])
      setQuestion('')
      return
    }

    if (quoteFlow) {
      handleQuoteText(trimmed, detected.language)
      setQuestion('')
      return
    }

    if (websiteEstimateFlow) {
      handleWebsiteEstimateText(trimmed, detected.language)
      setQuestion('')
      return
    }

    if (isWebsiteEstimateRequest(trimmed)) {
      startWebsiteEstimate(trimmed, detected.language)
      setQuestion('')
      return
    }

    setMessages((current) => [
      ...current,
      { role: 'user', text: trimmed },
      {
        role: 'assistant',
        text: createAnswer(trimmed, services, detected.language, responseVariantRef.current++),
        showQuote: isQuoteRelevant(trimmed, services),
      },
    ])
    setQuestion('')
  }

  const beginQuoteFlow = () => {
    if (quoteFlow || isSubmitting) return
    setQuoteFlow({ step: 'name', data: { selections: {} } })
    appendAssistantMessage(conversationText(responseLanguage, 'quoteName'))
  }

  const askNextSelection = (flow, language = responseLanguage) => {
    const groups = flow.data.service.selectionGroups.filter((group) => group.required)
    if (flow.groupIndex >= groups.length) {
      const { name, whatsapp, service, budget, message, selections } = flow.data
      const selectionSummary = groups.flatMap((group) => {
        const values = selections[group.id]
        if (!values) return []
        const labels = (Array.isArray(values) ? values : [values])
          .map((value) => group.options.find((option) => option.value === value)?.label)
          .filter(Boolean)
        return labels.length ? [`${localizeGroupLabel(group.label, language)}: ${labels.join(', ')}`] : []
      })
      setQuoteFlow({ ...flow, step: 'review' })
      appendAssistantMessage(
        conversationText(language, 'review', {
          name,
          whatsapp,
          service: service.title,
          budget,
          message,
          selections: selectionSummary.join('\n'),
        }),
        { confirmQuote: true },
      )
      return
    }

    const group = groups[flow.groupIndex]
    setQuoteFlow({ ...flow, step: 'selection', selectedValues: [] })
    appendAssistantMessage(
      `${localizeGroupLabel(group.label, language)}${group.description ? `\n${localizeGroupDescription(group.description, language)}` : ''}`,
      {
        choices: group.options.map(({ label, value }) => ({ label, value })),
        multiChoice: group.type === 'multi',
        continueSelection: group.type === 'multi',
      },
    )
  }

  const handleQuoteText = (text, language) => {
    if (!quoteFlow) return
    const value = text.trim()

    if (quoteFlow.step === 'name') {
      if (value.length < 2 || value.length > 100) {
        appendAssistantMessage(conversationText(language, 'invalidName'))
        return
      }
      const data = { ...quoteFlow.data, name: value }
      setQuoteFlow({ ...quoteFlow, step: 'service', data })
      setMessages((current) => [
        ...current,
        { role: 'user', text: value },
        {
          role: 'assistant',
          text: conversationText(language, 'thankName', { name: value }),
          choices: services.map((service) => ({ label: service.title, value: service.slug })),
        },
      ])
      return
    }

    if (quoteFlow.step === 'whatsapp') {
      const digits = value.replace(/\D/g, '')
      if (value.length > 40 || digits.length < 8 || digits.length > 15) {
        appendAssistantMessage(conversationText(language, 'invalidWhatsapp'))
        return
      }
      setQuoteFlow({ ...quoteFlow, step: 'budget', data: { ...quoteFlow.data, whatsapp: value } })
      setMessages((current) => [
        ...current,
        { role: 'user', text: value },
        {
          role: 'assistant',
          text: conversationText(language, 'budget'),
          choices: budgetOptions.map((option) => ({ label: option, value: option })),
        },
      ])
      return
    }

    if (quoteFlow.step === 'details') {
      if (value.length > 1200) {
        appendAssistantMessage(conversationText(language, 'detailsLimit'))
        return
      }
      const data = { ...quoteFlow.data, message: value }
      setMessages((current) => [...current, { role: 'user', text: value }])
      askNextSelection({ ...quoteFlow, data, groupIndex: 0 }, language)
      return
    }

    appendAssistantMessage(conversationText(language, 'choose'))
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
        { role: 'assistant', text: conversationText(responseLanguage, 'whatsapp') },
      ])
      return
    }

    if (quoteFlow.step === 'budget') {
      setQuoteFlow({ ...quoteFlow, step: 'details', data: { ...quoteFlow.data, budget: value } })
      setMessages((current) => [
        ...current,
        { role: 'user', text: value },
        { role: 'assistant', text: conversationText(responseLanguage, 'details') },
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
      askNextSelection({ ...quoteFlow, data, groupIndex: quoteFlow.groupIndex + 1 }, responseLanguage)
    }
  }

  const continueMultiSelection = () => {
    if (quoteFlow?.step !== 'selection' || !quoteFlow.selectedValues?.length || isSubmitting) {
      setMessages((current) => current.map((message, index) => (
        index === current.length - 1 ? { ...message, selectionError: conversationText(responseLanguage, 'select') } : message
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
    askNextSelection({ ...quoteFlow, data, groupIndex: quoteFlow.groupIndex + 1, selectedValues: [] }, responseLanguage)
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
        ? conversationText(responseLanguage, 'sentSynced')
        : conversationText(responseLanguage, 'sent')
      setQuoteFlow(null)
      appendAssistantMessage(confirmation)
    } catch (error) {
      appendAssistantMessage(conversationText(responseLanguage, 'failed', { error: error.message }))
    } finally {
      setIsSubmitting(false)
    }
  }

  const closeAssistant = () => {
    setIsOpen(false)
    setQuestion('')
    setMessages([welcomeMessage])
    setQuoteFlow(null)
    setWebsiteEstimateFlow(null)
    setResponseLanguage('en')
    setLanguagePreference(null)
    responseVariantRef.current = 0
  }

  return (
    <div id="ai-assistant" ref={widgetRef} className={`assistant-widget ${isOpen ? 'assistant-widget-open' : ''}`}>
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
                    <button className="button button-primary assistant-quote-button" type="button" disabled={Boolean(quoteFlow || websiteEstimateFlow) || isSubmitting} onClick={beginQuoteFlow}>
                      {conversationText(responseLanguage, 'quoteButton')} <ArrowUpRight size={14} />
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
                            disabled={isSubmitting || index !== messages.length - 1}
                            onClick={() => (message.websiteEstimate ? chooseWebsiteEstimateOption(value) : chooseQuoteOption(value))}
                          >
                            {label}
                          </button>
                        )
                      })}
                      {message.selectionError && <span className="assistant-choice-error" role="alert">{message.selectionError}</span>}
                      {message.continueSelection && (
                        <button
                          className="button button-primary assistant-quote-button"
                          type="button"
                          disabled={isSubmitting || index !== messages.length - 1}
                          onClick={() => (message.websiteEstimate ? continueWebsiteEstimateSelection() : continueMultiSelection())}
                        >
                          {conversationText(responseLanguage, 'continue')} <ArrowUpRight size={14} />
                        </button>
                      )}
                    </div>
                  )}
                  {message.confirmQuote && (
                    <button className="button button-primary assistant-quote-button" type="button" disabled={isSubmitting} onClick={submitQuote}>
                      {conversationText(responseLanguage, isSubmitting ? 'sending' : 'confirm')} {!isSubmitting && <ArrowUpRight size={14} />}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <form className="assistant-form" onSubmit={(event) => { event.preventDefault(); sendMessage() }}>
            <label className="sr-only" htmlFor="assistant-question">{quoteFlow || websiteEstimateFlow ? 'Answer Craftoza project questions' : 'Ask about Craftoza services'}</label>
            <input
              ref={questionInputRef}
              id="assistant-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder={
                quoteFlow?.step === 'name' ? 'Your full name...'
                  : quoteFlow?.step === 'whatsapp' ? 'Your WhatsApp number...'
                    : quoteFlow?.step === 'details' ? 'Describe your project...'
                      : websiteEstimateFlow?.step === 'pages' ? 'e.g. 5'
                        : websiteEstimateFlow?.step === 'details' ? 'Type none or describe another feature...'
                          : 'Type your question...'
              }
              maxLength={quoteFlow?.step === 'details' ? 1200 : quoteFlow?.step === 'name' ? 100 : quoteFlow?.step === 'whatsapp' ? 40 : websiteEstimateFlow?.step === 'details' ? 1000 : 300}
              disabled={isSubmitting
                || ['service', 'budget', 'selection', 'review'].includes(quoteFlow?.step)
                || ['type', 'stack', 'features'].includes(websiteEstimateFlow?.step)}
            />
            <button
              type="submit"
              aria-label="Send question"
              disabled={!question.trim() || isSubmitting
                || ['service', 'budget', 'selection', 'review'].includes(quoteFlow?.step)
                || ['type', 'stack', 'features'].includes(websiteEstimateFlow?.step)}
            ><Send size={16} /></button>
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
