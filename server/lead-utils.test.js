import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateSelections } from './lead-utils.js'
import { services } from './services.js'

const service = services.find((item) => item.slug === 'web-development')
const seoService = services.find((item) => item.slug === 'seo')

test('does not require a custom stack for a hosted platform', () => {
  assert.deepEqual(validateSelections({ technology: 'shopify' }, service), {
    technology: 'shopify',
  })
})

test('requires a custom stack when the custom website platform is selected', () => {
  assert.throws(
    () => validateSelections({ technology: 'custom' }, service),
    /Please choose an option for "Which custom website stack do you prefer\?"/,
  )
})

test('rejects custom stack choices unless the custom website platform is selected', () => {
  assert.throws(
    () => validateSelections({ technology: 'shopify', customStack: 'php' }, service),
    /not valid for this service/,
  )
  assert.deepEqual(validateSelections({ technology: 'custom', customStack: 'php' }, service), {
    technology: 'custom',
    customStack: 'php',
  })
})

test('offers only Shopify, WooCommerce, and custom website as platforms', () => {
  const platformGroup = service.selectionGroups.find((group) => group.id === 'technology')
  assert.deepEqual(platformGroup.options.map((option) => option.value), ['shopify', 'woocommerce', 'custom'])
})

test('validates SEO quote selections for setup and monthly support', () => {
  assert.deepEqual(
    validateSelections({ seoPackage: 'seo-monthly', seoGoals: ['technical', 'monitoring'] }, seoService),
    { seoPackage: 'seo-monthly', seoGoals: ['technical', 'monitoring'] },
  )
})
