import multer from 'multer'
import AppError from '../utils/AppError.js'

const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5, fields: 10, parts: 15, fieldSize: 16 * 1024 },
  fileFilter(_req, file, callback) {
    if (!allowedMimeTypes.has(file.mimetype)) return callback(new AppError('Images must be JPG, PNG, or WebP files.', 400))
    return callback(null, true)
  },
}).array('images', 5)

export function hasValidSignature(file) {
  const bytes = file?.buffer
  if (!Buffer.isBuffer(bytes) || bytes.length === 0) return false
  if (file.mimetype === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (file.mimetype === 'image/png') return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (file.mimetype === 'image/webp') return bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  return false
}

export default function uploadScrapImages(req, res, next) {
  parser(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE'
        ? 'Each image must be 5 MB or smaller.'
        : error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE'
          ? 'Upload no more than 5 images using the images field.'
          : 'The image upload contains too many or oversized form fields.'
      return next(new AppError(message, 400))
    }
    if (error) return next(error)
    if ((req.files || []).some((file) => !hasValidSignature(file))) {
      return next(new AppError('An uploaded file does not match its declared image type.', 400))
    }
    return next()
  })
}
