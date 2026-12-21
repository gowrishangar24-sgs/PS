const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cloudinary = require('cloudinary').v2;

const uploadDir = path.join(__dirname, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 20 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpe?g|png|webp)$/i.test(file.mimetype)) return cb(null, true);
    cb(new Error('Only JPG, PNG or WEBP images are allowed.'));
  },
});

const cloudinaryEnabled = () =>
  Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);

async function processUploadedFiles(files) {
  if (!files?.length) return [];
  if (cloudinaryEnabled()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
  }

  return Promise.all(files.map((file) => new Promise((resolve, reject) => {
    if (cloudinaryEnabled()) {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'planet-salvage/vehicles', quality: 'auto', fetch_format: 'auto' },
        (error, result) => error ? reject(error) : resolve(result.secure_url)
      );
      stream.end(file.buffer);
      return;
    }
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
    fs.writeFile(path.join(uploadDir, filename), file.buffer, (error) => {
      if (error) reject(error);
      else resolve(`/uploads/${filename}`);
    });
  })));
}

module.exports = { upload, uploadDir, processUploadedFiles };
