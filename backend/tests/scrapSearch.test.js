import test from 'node:test'
import assert from 'node:assert/strict'
import Scrap from '../models/Scrap.js'
import { buildScrapListFilter, listScraps } from '../services/scrapService.js'
import { listScrapsQuerySchema } from '../validation/scrapValidation.js'

const customerId = '507f1f77bcf86cd799439011'

test('customer listing search covers title, full description, category, location, status and address', () => {
  const filter = buildScrapListFilter(customerId, { search: '  Electronic   components  ' })
  assert.equal(filter.customer, customerId)
  assert.equal(filter.$or.length, 7)
  for (const field of ['title', 'description', 'category', 'city', 'locality', 'pickupAddress', 'status']) {
    const condition = filter.$or.find((item) => Object.hasOwn(item, field))
    assert.ok(condition, `${field} should be searchable`)
    assert.equal(condition[field].flags, 'i')
    assert.match(condition[field].source, /Electronic\\s\+components/)
  }
})

test('category, city, locality and status text queries match case-insensitively', () => {
  for (const search of ['metal', 'bengaluru', 'ashok nagar', 'ACTIVE']) {
    const filter = buildScrapListFilter(customerId, { search })
    assert.ok(filter.$or.some((field) => Object.values(field).some((value) => value instanceof RegExp && value.test(search))))
  }
})

test('numeric weight searches with full or partial kg units match only the exact numeric weight', () => {
  for (const search of ['10 kg', '10kg', '10 k', '10']) {
    const filter = buildScrapListFilter(customerId, { search })
    assert.ok(filter.$or.some((item) => item.weightKg === 10), `${search} should match 10 kg`)
    assert.ok(!filter.$or.some((item) => item.weightKg === 100), `${search} must not match 100 kg`)
  }
  assert.ok(buildScrapListFilter(customerId, { search: '100kg' }).$or.some((item) => item.weightKg === 100))
  assert.ok(!buildScrapListFilter(customerId, { search: '1' }).$or.some((item) => item.weightKg === 10))
})

test('empty and whitespace-only search does not add a search clause', () => {
  for (const search of ['', '   ']) {
    const filter = buildScrapListFilter(customerId, { search })
    assert.equal(filter.customer, customerId)
    assert.equal(filter.$or, undefined)
  }
})

test('current listing view excludes completed records while completed history includes only completed records', () => {
  const current = buildScrapListFilter(customerId, { listingView: 'current', search: 'Metal' })
  assert.deepEqual(current.status, { $ne: 'completed' })
  assert.ok(current.$or.some((item) => Object.hasOwn(item, 'category')))

  const completed = buildScrapListFilter(customerId, { listingView: 'completed', search: 'Metal' })
  assert.equal(completed.status, 'completed')
  assert.ok(completed.$or.some((item) => Object.hasOwn(item, 'category')))
})

test('listing view query validates current and completed history options', () => {
  assert.equal(listScrapsQuerySchema.validate({ listingView: 'current' }).error, undefined)
  assert.equal(listScrapsQuerySchema.validate({ listingView: 'completed' }).error, undefined)
  assert.ok(listScrapsQuerySchema.validate({ listingView: 'all' }).error)
})

test('listing query validation trims search and preserves pagination', () => {
  const { value, error } = listScrapsQuerySchema.validate({ page: '2', limit: '8', search: '  Metal  ' })
  assert.equal(error, undefined)
  assert.equal(value.page, 2)
  assert.equal(value.limit, 8)
  assert.equal(value.search, 'Metal')
  for (const search of ['', '   ']) {
    const emptyResult = listScrapsQuerySchema.validate({ search })
    assert.equal(emptyResult.error, undefined)
    assert.equal(emptyResult.value.search, undefined)
  }
})

test('listing result count and page query use the same universal search filter', async (t) => {
  let findFilter
  let countFilter
  let skipValue
  const query = {
    sort() { return this },
    skip(value) { skipValue = value; return this },
    limit() { return Promise.resolve([{ _id: 'listing-2' }]) },
  }
  t.mock.method(Scrap, 'find', (filter) => { findFilter = filter; return query })
  t.mock.method(Scrap, 'countDocuments', async (filter) => { countFilter = filter; return 19 })
  const result = await listScraps(customerId, { page: 2, limit: 8, search: 'Metal' })
  assert.deepEqual(findFilter, countFilter)
  assert.equal(findFilter.$or.some((item) => Object.hasOwn(item, 'category')), true)
  assert.equal(skipValue, 8)
  assert.equal(result.pagination.total, 19)
  assert.equal(result.pagination.pages, 3)
})

test('completed history uses the same completed-only filter for page data and pagination totals', async (t) => {
  let findFilter
  let countFilter
  let skipValue
  const query = {
    sort() { return this },
    skip(value) { skipValue = value; return this },
    limit() { return Promise.resolve([{ _id: 'completed-listing-2', status: 'completed' }]) },
  }
  t.mock.method(Scrap, 'find', (filter) => { findFilter = filter; return query })
  t.mock.method(Scrap, 'countDocuments', async (filter) => { countFilter = filter; return 9 })
  const result = await listScraps(customerId, { page: 2, limit: 4, listingView: 'completed', search: 'Metal' })
  assert.deepEqual(findFilter, countFilter)
  assert.equal(findFilter.status, 'completed')
  assert.equal(findFilter.$or.some((item) => Object.hasOwn(item, 'category')), true)
  assert.equal(skipValue, 4)
  assert.equal(result.pagination.total, 9)
  assert.equal(result.pagination.pages, 3)
})
