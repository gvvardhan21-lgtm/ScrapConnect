import multer from 'multer'
import AppError from '../utils/AppError.js'

const allowed = new Set(['image/jpeg', 'image/png', 'image/webp'])
const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 5, parts: 6, fieldSize: 16 * 1024 },
  fileFilter(_req, file, callback) {
    if (!allowed.has(file.mimetype)) return callback(new AppError('Upload a valid JPG, PNG, or WebP image.', 400))
    return callback(null, true)
  },
}).single('file')

export function signatureValid(file) {
  const b = file?.buffer
  if (!Buffer.isBuffer(b) || b.length === 0) return false
  if (file.mimetype === 'image/jpeg') return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
  if (file.mimetype === 'image/png') return b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  if (file.mimetype === 'image/webp') return b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'
  return false
}

export default function uploadClassificationImage(req, res, next) {
  parser(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE'
        ? 'Image must be 8 MB or smaller.'
        : error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE'
          ? 'Upload one image using the file field.'
          : 'The image upload contains too many or oversized form fields.'
      return next(new AppError(message, 400))
    }
    if (error) return next(error)
    if (!req.file) return next(new AppError('An image is required using the file field.', 400))
    if (!allowed.has(req.file.mimetype) || !signatureValid(req.file)) return next(new AppError('Upload a valid JPG, PNG, or WebP image.', 400))
    return next()
  })
}
