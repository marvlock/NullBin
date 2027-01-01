import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function generateId(): string {
  return crypto.randomUUID().replace(/-/g, '').substring(0, 12)
}

export function isExpired(expiresAt: number | null): boolean {
  return expiresAt !== null && Date.now() > expiresAt
}
