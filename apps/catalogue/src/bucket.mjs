/** The screenshots, in the Railway bucket (S3-compatible): written and read through short-lived signed links. */
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

const env = (...names) => names.map((n) => process.env[n]).find(Boolean)

const BUCKET = env('BUCKET', 'AWS_S3_BUCKET_NAME')
const s3 = new S3Client({
  endpoint: env('ENDPOINT', 'AWS_ENDPOINT_URL'),
  region: env('REGION', 'AWS_DEFAULT_REGION') || 'auto',
  credentials: { accessKeyId: env('ACCESS_KEY_ID', 'AWS_ACCESS_KEY_ID'), secretAccessKey: env('SECRET_ACCESS_KEY', 'AWS_SECRET_ACCESS_KEY') },
  forcePathStyle: env('FORCE_PATH_STYLE') === 'true',
})

export const uploadUrl = (key, type) =>
  getSignedUrl(s3, new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: type }), { expiresIn: 15 * 60 })

export const downloadUrl = (key) => getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: 60 * 60 })
