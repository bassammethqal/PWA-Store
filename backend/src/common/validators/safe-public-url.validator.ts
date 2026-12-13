import * as dns from 'node:dns/promises';
import * as net from 'node:net';
import { registerDecorator, ValidationOptions, ValidatorConstraint, ValidatorConstraintInterface } from 'class-validator';

const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.lan', '.home.arpa'];

export function isValidSafePublicHttpsUrl(value: unknown): boolean {
  if (typeof value !== 'string' || value.length === 0 || value.length > 500) {
    return false;
  }

  if (/[\x00-\x1F\x7F\s]/.test(value) || value.includes('@')) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') {
    return false;
  }

  if (parsed.username || parsed.password) {
    return false;
  }

  if (parsed.port && parsed.port !== '443') {
    return false;
  }

  const host = parsed.hostname.toLowerCase();

  if (host.startsWith('[') || host.endsWith(']') || host.includes(':')) {
    return false;
  }

  if (/^\d+$/.test(host) || net.isIP(host) !== 0) {
    return false;
  }

  if (!host.includes('.') || host === 'localhost') {
    return false;
  }

  if (BLOCKED_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return false;
  }

  const labels = host.split('.');
  const tld = labels[labels.length - 1];
  if (!tld || /^\d+$/.test(tld)) {
    return false;
  }

  for (const label of labels) {
    if (!label || label.startsWith('0x') || (label.length > 1 && label.startsWith('0') && /^\d+$/.test(label))) {
      return false;
    }
  }

  return true;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }

  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(lower.slice(7));
    }
    return false;
  }

  return true;
}

export async function assertResolvesToPublicIp(urlString: string): Promise<void> {
  if (!isValidSafePublicHttpsUrl(urlString)) {
    throw new Error('Invalid or unsafe public HTTPS URL');
  }
  const { hostname } = new URL(urlString);
  const records = await dns.lookup(hostname, { all: true });
  if (records.length === 0) {
    throw new Error('Domain did not resolve to any IP address');
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Resolved IP address belongs to a private or reserved network');
    }
  }
}

@ValidatorConstraint({ name: 'isSafePublicUrl', async: false })
export class SafePublicUrlConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return isValidSafePublicHttpsUrl(value);
  }

  defaultMessage(): string {
    return 'URL must be a valid public HTTPS address without private hosts or custom ports';
  }
}

export function IsSafePublicUrl(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: SafePublicUrlConstraint,
    });
  };
}
