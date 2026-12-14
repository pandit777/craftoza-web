import assert from 'node:assert/strict'
import test from 'node:test'
import { services } from '../server/services.js'
import { createAnswer, detectConversationLanguage, isQuoteRelevant } from './assistant-responses.js'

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
  assert.match(createAnswer('आप क्या क्या कर सकते हैं?', services, 'hi'), /मैं Craftoza की सेवाएँ, सूची में दी शुरुआती कीमतें/)
})

test('asks for project details before guessing a web project', () => {
  const unclear = createAnswer('Which service is best for me?', services, 'en')
  assert.match(unclear, /tell me what your business sells or does/)
})

test('explains that software development is not currently available', () => {
  const english = createAnswer('Does Craftoza do software development work?', services, 'en')
  assert.match(english, /not available as a current Craftoza feature/)
  assert.match(english, /introduced in the future/)
  assert.doesNotMatch(english, /\bSaaS\b/)

  const hinglish = createAnswer('Kya company software ka kam karti hai?', services, 'hinglish')
  assert.match(hinglish, /abhi Craftoza ki available feature nahi hai/)
  assert.match(hinglish, /Future mein/)

  const hindi = createAnswer('क्या कंपनी सॉफ्टवेयर का काम करती है?', services, 'hi')
  assert.match(hindi, /फिलहाल/)
  assert.match(hindi, /भविष्य/)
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
