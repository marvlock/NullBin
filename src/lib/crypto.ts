// Client-side encryption utilities using Web Crypto API

export interface EncryptionResult {
  encryptedData: string
  key: string
  iv: string
  salt?: string // For password-derived keys
}

export interface DecryptionParams {
  encryptedData: string
  key: string
  iv: string
  password?: string
  salt?: string
}

export interface PastePayload {
  title: string
  content: string
}

// Link format 2: the title is encrypted together with the content, as a JSON
// header line. Links without a version hold only the content.
export const PAYLOAD_VERSION = 2

export function packPayload({ title, content }: PastePayload): string {
  return `${JSON.stringify({ title })}\n${content}`
}

export function unpackPayload(text: string, version?: number): PastePayload {
  if (version !== PAYLOAD_VERSION) return { title: '', content: text }
  const end = text.indexOf('\n')
  return { title: JSON.parse(text.slice(0, end)).title, content: text.slice(end + 1) }
}

function bytesToBase64(bytes: Uint8Array): string {
  // Chunked: passing a large array as arguments overflows the call stack.
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

function base64ToBytes(base64: string) {
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0))
}

/**
 * Generate a random encryption key
 */
export async function generateKey(): Promise<CryptoKey> {
  return await crypto.subtle.generateKey(
    {
      name: 'AES-GCM',
      length: 256,
    },
    true,
    ['encrypt', 'decrypt']
  )
}

/**
 * Convert CryptoKey to base64 string for storage/transmission
 */
export async function exportKey(key: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey('raw', key)
  return bytesToBase64(new Uint8Array(exported))
}

/**
 * Convert base64 string back to CryptoKey
 */
export async function importKey(keyString: string): Promise<CryptoKey> {
  const keyData = base64ToBytes(keyString)
  
  return await crypto.subtle.importKey(
    'raw',
    keyData,
    {
      name: 'AES-GCM',
      length: 256,
    },
    true,
    ['encrypt', 'decrypt']
  )
}

/**
 * Generate a random IV (Initialization Vector)
 */
export function generateIV(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(12))
}

/**
 * Encrypt text data
 */
export async function encryptData(text: string, password?: string): Promise<EncryptionResult> {
  const encoder = new TextEncoder()
  const data = encoder.encode(text)
  
  // Generate encryption key
  let key: CryptoKey
  let salt: Uint8Array | undefined
  
  if (password) {
    // For password-protected content, we use the password directly for encryption
    // The key in the URL will be ignored during decryption
    const passwordKey = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits', 'deriveKey']
    )
    
    salt = crypto.getRandomValues(new Uint8Array(16))
    key = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations: 100000,
        hash: 'SHA-256',
      },
      passwordKey,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    )
  } else {
    key = await generateKey()
  }
  
  const iv = generateIV()
  
  // Encrypt the data
  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    key,
    data
  )
  
  const result: EncryptionResult = {
    encryptedData: bytesToBase64(new Uint8Array(encrypted)),
    key: await exportKey(key),
    iv: bytesToBase64(iv),
  }
  
  if (salt) {
    result.salt = bytesToBase64(salt)
  }
  
  return result
}

/**
 * Decrypt text data
 */
export async function decryptData(params: DecryptionParams): Promise<string> {
  const { encryptedData, key: keyString, iv: ivString, password, salt: saltString } = params
  
  // Convert base64 strings back to binary data
  const encrypted = base64ToBytes(encryptedData)
  
  const iv = base64ToBytes(ivString)
  
  let key: CryptoKey;
  
  if (password && saltString) {
    
    // Validate that we're using the placeholder for password-protected content
    if (keyString !== 'password-protected') {
      // For maximum security, we should enforce using the placeholder
      // This ensures we're not accidentally using the wrong key
      throw new Error('Invalid decryption parameters for password-protected content')
    }
    
    // For password-protected content, always derive key from password + salt
    // Ignore the key from URL as it's just a placeholder
    const encoder = new TextEncoder()
    const passwordKey = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits', 'deriveKey']
    )
    
    try {
      const salt = base64ToBytes(saltString)
      
      key = await crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt,
          iterations: 100000,
          hash: 'SHA-256',
        },
        passwordKey,
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );
    } catch (error) {
      console.error('❌ Error processing salt for password-based decryption:', error);
      throw new Error('Failed to process salt for password decryption');
    }
  } else if (keyString === 'password-protected') {
    // This is a password-protected paste but no password was provided
    throw new Error('Password required for decryption')
  } else {
    // Import the key directly for non-password-protected content
    key = await importKey(keyString)
  }
  // Decrypt the data
  try {
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      encrypted
    )
    
    const decoder = new TextDecoder()
    const result = decoder.decode(decrypted)
    return result
  } catch (error) {
    // If this is a password-protected paste, it's likely wrong password
    if (password && saltString) {
      throw new Error('Incorrect password')
    } else {
      console.error('❌ Decryption failed:', error)
      throw new Error('Failed to decrypt content')
    }
  }
}

/**
 * Generate a shareable link with encryption key in hash fragment
 */
export function generateShareableLink(pasteId: string, key: string, iv: string, salt?: string): string {
  const baseUrl = typeof window !== 'undefined' 
    ? `${window.location.origin}/paste/${pasteId}`
    : `/paste/${pasteId}`
    
  const fragmentData: {
    key: string;
    iv: string;
    salt?: string;
    v: number;
  } = { 
    v: PAYLOAD_VERSION,
    // For password-protected pastes, use a placeholder key since the real key
    // will be derived from the password during decryption
    key: salt ? 'password-protected' : key, 
    iv 
  }
  
  if (salt) {
    fragmentData.salt = salt
  }
  
  const fragment = btoa(JSON.stringify(fragmentData))
  return `${baseUrl}#${fragment}`
}

/**
 * Extract encryption data from URL hash fragment
 */
export function extractEncryptionFromHash(): { key: string; iv: string; salt?: string; v?: number } | null {
  if (typeof window === 'undefined') return null
  
  const hash = window.location.hash.substring(1)
  if (!hash) {
    return null
  }
  
  try {
    const decoded = atob(hash)
    const data = JSON.parse(decoded)
    return data
  } catch (err) {
    console.error('❌ Error extracting from hash:', err)
    return null
  }
}
