export class ValidationError extends Error {
  /**
   * @param {string} message
   * @param {Array<{path: string, message: string}>} issues
   */
  constructor(message, issues = []) {
    super(message);
    this.name = 'ValidationError';
    this.code = 'VALIDATION_ERROR';
    this.issues = issues;
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Strict, zero-dependency schema validator rejecting unknown fields by default.
 * @param {Record<string, any>} shape
 * @param {any} input
 * @param {{allowUnknown?: boolean}} [opts]
 */
export function validateObject(shape, input, opts = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Request body must be a JSON object', [
      { path: '$', message: 'Expected object' },
    ]);
  }
  const issues = [];
  const out = {};

  if (!opts.allowUnknown) {
    for (const key of Object.keys(input)) {
      if (!(key in shape)) {
        issues.push({ path: key, message: `Unknown field "${key}" is not allowed` });
      }
    }
  }

  for (const [key, rule] of Object.entries(shape)) {
    const raw = input[key];
    if (raw === undefined || raw === null || raw === '') {
      if (rule.required) {
        issues.push({ path: key, message: `${rule.label || key} is required` });
      } else if (rule.default !== undefined) {
        out[key] = typeof rule.default === 'function' ? rule.default() : rule.default;
      } else {
        out[key] = raw === '' ? null : (raw ?? null);
      }
      continue;
    }

    if (rule.type === 'string') {
      if (typeof raw !== 'string') {
        issues.push({ path: key, message: `${key} must be a string` });
        continue;
      }
      const val = rule.trim !== false ? raw.trim() : raw;
      if (rule.min && val.length < rule.min) {
        issues.push({ path: key, message: `${key} must be at least ${rule.min} characters` });
      }
      if (rule.max && val.length > rule.max) {
        issues.push({ path: key, message: `${key} must be at most ${rule.max} characters` });
      }
      if (rule.format === 'email' && !EMAIL_RE.test(val)) {
        issues.push({ path: key, message: `${key} must be a valid email address` });
      }
      if (rule.format === 'slug' && !SLUG_RE.test(val)) {
        issues.push({ path: key, message: `${key} must be a lowercase URL slug` });
      }
      if (rule.enum && !rule.enum.includes(val)) {
        issues.push({ path: key, message: `${key} must be one of: ${rule.enum.join(', ')}` });
      }
      if (rule.pattern && !rule.pattern.test(val)) {
        issues.push({ path: key, message: rule.patternMessage || `${key} has invalid format` });
      }
      out[key] = val;
    } else if (rule.type === 'number') {
      const num = typeof raw === 'number' ? raw : Number(raw);
      if (!Number.isFinite(num)) {
        issues.push({ path: key, message: `${key} must be a valid number` });
        continue;
      }
      if (rule.integer && !Number.isInteger(num)) {
        issues.push({ path: key, message: `${key} must be an integer` });
      }
      if (rule.min !== undefined && num < rule.min) {
        issues.push({ path: key, message: `${key} must be >= ${rule.min}` });
      }
      if (rule.max !== undefined && num > rule.max) {
        issues.push({ path: key, message: `${key} must be <= ${rule.max}` });
      }
      out[key] = num;
    } else if (rule.type === 'boolean') {
      if (typeof raw !== 'boolean') {
        issues.push({ path: key, message: `${key} must be a boolean` });
        continue;
      }
      out[key] = raw;
    } else if (rule.type === 'array') {
      if (!Array.isArray(raw)) {
        issues.push({ path: key, message: `${key} must be an array` });
        continue;
      }
      if (rule.maxItems !== undefined && raw.length > rule.maxItems) {
        issues.push({ path: key, message: `${key} cannot exceed ${rule.maxItems} items` });
      }
      if (rule.itemType === 'string') {
        const bad = raw.some((v) => typeof v !== 'string' || v.length > (rule.itemMax || 200));
        if (bad) {
          issues.push({ path: key, message: `${key} items must be valid strings` });
          continue;
        }
        out[key] = raw.map((v) => v.trim()).filter(Boolean);
      } else {
        out[key] = raw;
      }
    } else {
      out[key] = raw;
    }
  }

  if (issues.length > 0) {
    throw new ValidationError(issues[0].message, issues);
  }
  return out;
}

/**
 * Password strength scorer (0..4) ensuring min 10 chars and multi-class entropy.
 * @param {string} password
 */
export function evaluatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 10) {
    return { score: 1, valid: false, reason: 'Password must be at least 10 characters long' };
  }
  let classes = 0;
  if (/[a-z]/.test(password)) classes++;
  if (/[A-Z]/.test(password)) classes++;
  if (/[0-9]/.test(password)) classes++;
  if (/[^a-zA-Z0-9]/.test(password)) classes++;
  const uniqueChars = new Set(password).size;
  const commonBad = /(password|123456|qwerty|letmein|admin123)/i.test(password);
  if (commonBad) {
    return { score: 1, valid: false, reason: 'Password contains a common predictable pattern' };
  }
  const score = Math.min(4, (password.length >= 12 ? 1 : 0) + (uniqueChars >= 7 ? 1 : 0) + (classes >= 3 ? 2 : 1));
  return {
    score,
    valid: score >= 3,
    reason: score >= 3 ? 'Strong password' : 'Include upper/lowercase letters, numbers, or symbols',
  };
}
