// No object names, credentials or public storage endpoints in the client contract.
export const stagePath = '/api/private-upload/stage'
export const receiptField = 'privateUploadReceipt'
export const uploadLimit = 4 * 1024 * 1024
export type Purpose = 'face' | 'try-on'
export function imageFields(purpose: Purpose) {
  return purpose === 'face' ? ['userImage'] : ['userImage', 'itemImage']
}
export function validReceipt(value: unknown): value is string {
  return typeof value === 'string' && value.length > 32 && value.length <= 2048 &&
    /^[A-Za-z0-9_.-]+$/.test(value)
}
