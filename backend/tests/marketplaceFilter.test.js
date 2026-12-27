import test from 'node:test'
import assert from 'node:assert/strict'
import { buildMarketplaceFilter } from '../services/quotationService.js'
import { marketplaceQuerySchema } from '../validation/quotationValidation.js'
import Scrap from '../models/Scrap.js'
import { browseMarketplace } from '../services/quotationService.js'

test('marketplace filter limits records to active listings not owned by requesting dealer',()=>{
 const id='507f1f77bcf86cd799439011';const q=buildMarketplaceFilter({dealerId:id})
 assert.equal(q.status,'active');assert.deepEqual(q.customer,{$ne:id})
})
test('marketplace filter applies category, city, locality and escaped search to database query',()=>{
 const q=buildMarketplaceFilter({category:'Metal',city:'Bengaluru',locality:'Ashok Nagar',search:'mixed.*scrap'})
 assert.equal(q.category,'Metal');assert.equal(q.city.source,'^Bengaluru$');assert.equal(q.locality.source,'^Ashok Nagar$');assert.equal(q.$or[0].title.source,'mixed\\.\\*scrap')
})
test('marketplace query accepts no filters and empty or whitespace-only filters',()=>{
 for(const input of [{},{category:'',city:'',locality:'',search:''},{category:'  ',city:' ',locality:'   ',search:'  '}]){
  const {error,value}=marketplaceQuerySchema.validate(input);assert.equal(error,undefined);assert.equal(value.category,undefined);assert.equal(value.city,undefined);assert.equal(value.locality,undefined);assert.equal(value.search,undefined)
 }
 const q=buildMarketplaceFilter({category:' ',city:'',locality:'  ',search:' '});assert.deepEqual(Object.keys(q),['status'])
})
test('marketplace query accepts category-only and filters only category',()=>{
 const {value,error}=marketplaceQuerySchema.validate({category:'Metal'});assert.equal(error,undefined);assert.equal(buildMarketplaceFilter(value).category,'Metal')
})
test('marketplace query accepts city-only and filters only city',()=>{
 const {value,error}=marketplaceQuerySchema.validate({city:'Bengaluru'});assert.equal(error,undefined);const q=buildMarketplaceFilter(value);assert.equal(q.city.source,'^Bengaluru$');assert.equal(q.category,undefined)
})
test('marketplace query accepts locality-only and filters only locality',()=>{
 const {value,error}=marketplaceQuerySchema.validate({locality:'Ashok Nagar'});assert.equal(error,undefined);assert.equal(buildMarketplaceFilter(value).locality.source,'^Ashok Nagar$')
})
test('marketplace query accepts search-only and filters title, description, city and locality',()=>{
 const {value,error}=marketplaceQuerySchema.validate({search:'components'});assert.equal(error,undefined);assert.equal(buildMarketplaceFilter(value).$or.length,4)
})
test('marketplace query combines multiple non-empty filters',()=>{
 const {value,error}=marketplaceQuerySchema.validate({category:'Metal',city:'Bengaluru',locality:'Ashok Nagar',search:'scrap'});assert.equal(error,undefined);const q=buildMarketplaceFilter(value);assert.equal(q.category,'Metal');assert.equal(q.city.source,'^Bengaluru$');assert.equal(q.locality.source,'^Ashok Nagar$');assert.ok(q.$or)
})
test('marketplace query rejects invalid non-empty category',()=>{
 const {error}=marketplaceQuerySchema.validate({category:'Ceramic'});assert.ok(error)
})

test('marketplace response includes listing status and full detail fields for the details view', async t => {
 let projection
 const record = { _id: '507f1f77bcf86cd799439012', title: 'Sorted paper', description: 'Full backend description.', category: 'Paper', weightKg: 5, city: 'Pune', locality: 'Aundh', images: [{ url: 'https://images.example.test/paper.jpg', publicId: 'paper' }], createdAt: new Date(), status: 'active', customer: { name: 'Customer' } }
 const query = { select(value) { projection = value; return this }, populate() { return this }, sort() { return this }, skip() { return this }, limit() { return this }, lean() { return Promise.resolve([record]) } }
 t.mock.method(Scrap, 'find', () => query)
 t.mock.method(Scrap, 'countDocuments', async () => 1)
 const result = await browseMarketplace({ page: 1, limit: 10 }, '507f1f77bcf86cd799439011')
 for (const field of ['description', 'category', 'weightKg', 'city', 'locality', 'images', 'createdAt', 'customer', 'status']) assert.ok(projection.includes(field))
 assert.equal(result.listings[0].description, 'Full backend description.')
 assert.equal(result.listings[0].status, 'active')
 assert.equal(result.listings[0].customer.name, 'Customer')
})
