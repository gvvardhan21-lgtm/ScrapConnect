import cloudinary, { isCloudinaryConfigured } from '../config/cloudinary.js'
import AppError from '../utils/AppError.js'

function uploadBuffer(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      folder: 'scrapconnect/listings',
      resource_type: 'image',
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    }, (error, result) => {
      if (error) return reject(error)
      return resolve({ url: result.secure_url, publicId: result.public_id })
    })
    stream.end(buffer)
  })
}

export async function uploadScrapImages(files = []) {
  if (files.length && !isCloudinaryConfigured) {
    throw new AppError('Image storage is not configured. Add the Cloudinary credentials to backend/.env.', 503)
  }

  const uploaded = []
  try {
    for (const file of files) uploaded.push(await uploadBuffer(file.buffer))
    return uploaded
  } catch {
    await Promise.allSettled(uploaded.map(({ publicId }) => cloudinary.uploader.destroy(publicId, { resource_type: 'image' })))
    throw new AppError('An image could not be uploaded. Please try again.', 502)
  }
}

export async function deleteScrapImages(images = []) {
  if (!images.length) return
  if (!isCloudinaryConfigured) throw new AppError('Image storage is not configured, so listing images cannot be removed safely.', 503)
  let results
  try {
    results = await Promise.all(images.map(({ publicId }) => cloudinary.uploader.destroy(publicId, { resource_type: 'image' })))
  } catch {
    throw new AppError('Some listing images could not be removed from image storage.', 502)
  }
  if (results.some((result) => result.result !== 'ok' && result.result !== 'not found')) {
    throw new AppError('Some listing images could not be removed from image storage.', 502)
  }
}
