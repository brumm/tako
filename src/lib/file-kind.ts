import binaryExtensions from 'binary-extensions'

export type FileKind = 'image' | 'svg' | 'markdown' | 'text' | 'binary'

const IMAGE_EXTENSIONS = [
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'avif',
  'ico',
  'bmp',
]
const MARKDOWN_EXTENSIONS = ['md', 'markdown', 'mdown', 'mkd', 'mkdn', 'mdx']

export const getFileKind = (path: string): FileKind => {
  const extension = getExtension(path).toLowerCase()
  if (extension === 'svg') {
    return 'svg'
  }
  if (IMAGE_EXTENSIONS.includes(extension)) {
    return 'image'
  }
  if (MARKDOWN_EXTENSIONS.includes(extension)) {
    return 'markdown'
  }
  return binaryExtensions.includes(extension) ? 'binary' : 'text'
}

export const hasText = (path: string) =>
  !['image', 'binary'].includes(getFileKind(path))

export const hasSourceMode = (path: string) =>
  ['svg', 'markdown'].includes(getFileKind(path))

// extensionless files (Makefile, Dockerfile) highlight by their name
export const getExtension = (path: string) => {
  const fileName = path.split('/').pop()!
  const dotIndex = fileName.lastIndexOf('.')
  return dotIndex === -1 ? fileName : fileName.slice(dotIndex + 1)
}
