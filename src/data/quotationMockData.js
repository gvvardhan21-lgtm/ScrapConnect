// Frontend-only fixtures. Replace this module with API responses when the backend is ready.
export const quotationListings = [
  { id: 'SC-1048', name: 'Aluminium cans', category: 'Metal', quantity: '12 kg' },
  { id: 'SC-1042', name: 'Old laptop & cables', category: 'Electronics', quantity: '2 items' },
  { id: 'SC-1029', name: 'Cardboard boxes', category: 'Paper & cardboard', quantity: '18 kg' },
  { id: 'SC-1014', name: 'Mixed plastic bottles', category: 'Plastic', quantity: '7 kg' },
]

export const quotationMockData = [
  { id:'QT-1048-1', listingId:'SC-1048', dealer:'GreenLoop Recyclers', avatar:'GL', color:'bg-cream text-deep-forest', rating:4.8, reviews:126, amount:840, unitPrice:70, unit:'kg', availability:'Today and tomorrow', pickupDate:'Nov 25, 2026', message:'We can collect the sorted cans tomorrow morning. We weigh everything on pickup.', submitted:'Nov 23, 2026', status:'Pending' },
  { id:'QT-1048-2', listingId:'SC-1048', dealer:'City Metals Co.', avatar:'CM', color:'bg-cream text-deep-forest', rating:4.6, reviews:89, amount:760, unitPrice:63.33, unit:'kg', availability:'Within 2 days', pickupDate:'Nov 26, 2026', message:'Our nearby team can arrange a quick doorstep pickup.', submitted:'Nov 23, 2026', status:'Pending' },
  { id:'QT-1048-3', listingId:'SC-1048', dealer:'EcoWaste Solutions', avatar:'EW', color:'bg-cream text-deep-forest', rating:4.9, reviews:204, amount:900, unitPrice:75, unit:'kg', availability:'Next available slot', pickupDate:'Nov 27, 2026', message:'Best value for clean aluminium. Please keep the material dry if possible.', submitted:'Nov 24, 2026', status:'Pending' },
  { id:'QT-1042-1', listingId:'SC-1042', dealer:'EcoTech Recovery', avatar:'ER', color:'bg-cream text-deep-forest', rating:4.9, reviews:173, amount:1550, unitPrice:null, unit:'item', availability:'Tomorrow afternoon', pickupDate:'Nov 25, 2026', message:'We handle electronics carefully and provide responsible e-waste processing.', submitted:'Nov 23, 2026', status:'Pending' },
  { id:'QT-1042-2', listingId:'SC-1042', dealer:'Green Electronics', avatar:'GE', color:'bg-cream text-deep-forest', rating:4.7, reviews:98, amount:1400, unitPrice:null, unit:'item', availability:'Within 3 days', pickupDate:'Nov 27, 2026', message:'We can collect both items together. Data removal is available on request.', submitted:'Nov 24, 2026', status:'Pending' },
  { id:'QT-1029-1', listingId:'SC-1029', dealer:'PaperCycle Partners', avatar:'PP', color:'bg-cream text-deep-forest', rating:4.5, reviews:61, amount:540, unitPrice:30, unit:'kg', availability:'Friday morning', pickupDate:'Nov 27, 2026', message:'Please flatten the cartons before collection if convenient.', submitted:'Nov 22, 2026', status:'Pending' },
]
