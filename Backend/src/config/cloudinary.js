import { v2 as cloudinary } from 'cloudinary'
import dotenv from 'dotenv'

dotenv.config()

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
})

export const uploadFile = async (fileBuffer, folder, resourceType = 'auto') => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `krishigo/${folder}`,
        resource_type: resourceType
      },
      (error, result) => {
        if (error) reject(error)
        else resolve(result.secure_url)
      }
    )
    stream.end(fileBuffer)
  })
}

export const uploadPrivate = async (fileBuffer, folder, resourceType = 'auto') => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `krishigo/${folder}`,
        resource_type: resourceType,
        type: 'authenticated',
        access_mode: 'authenticated'
      },
      (error, result) => {
        if (error) reject(error)
        else resolve(`authenticated:${result.resource_type}:${result.public_id}`)
      }
    )
    stream.end(fileBuffer)
  })
}

export const deleteFile = async (publicId) => {
  return cloudinary.uploader.destroy(publicId)
}

export default cloudinary