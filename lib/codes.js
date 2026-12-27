const crypto = require('crypto');

const MIN_TEACHER_KEY_LENGTH = 12;
// Sin 0/O ni 1/I/L para que el código se pueda dictar o copiar a mano sin confusiones
const RESET_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const RESET_LENGTH = 8;

function digest(value) {
    return crypto.createHash('sha256').update(value).digest();
}

function safeEqual(a, b) {
    return crypto.timingSafeEqual(digest(a), digest(b));
}

function signupEnabled() {
    return Boolean((process.env.SIGNUP_CODE || '').trim());
}

function isValidSignupCode(input) {
    if (!signupEnabled() || typeof input !== 'string') return false;
    return safeEqual(input.trim().toLowerCase(), process.env.SIGNUP_CODE.trim().toLowerCase());
}

function teacherKeyConfigured() {
    return (process.env.TEACHER_KEY || '').trim().length >= MIN_TEACHER_KEY_LENGTH;
}

function isValidTeacherKey(input) {
    if (!teacherKeyConfigured() || typeof input !== 'string') return false;
    return safeEqual(input.trim(), process.env.TEACHER_KEY.trim());
}

function generateResetCode() {
    let code = '';
    for (let i = 0; i < RESET_LENGTH; i++) {
        code += RESET_ALPHABET[crypto.randomInt(RESET_ALPHABET.length)];
    }
    return `${code.slice(0, 4)}-${code.slice(4)}`;
}

// En la base se guarda solo este hash, nunca el código
function hashResetCode(code) {
    const secret = process.env.SESSION_SECRET;
    if (!secret) {
        throw new Error('Falta la variable de entorno SESSION_SECRET');
    }
    const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return crypto.createHmac('sha256', secret).update(`reset:${normalized}`).digest('hex');
}

module.exports = {
    safeEqual,
    signupEnabled,
    isValidSignupCode,
    teacherKeyConfigured,
    isValidTeacherKey,
    generateResetCode,
    hashResetCode,
};
