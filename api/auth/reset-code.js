const { getSql, ensureSchema } = require('../../lib/db');
const {
    teacherKeyConfigured,
    isValidTeacherKey,
    generateResetCode,
    hashResetCode,
} = require('../../lib/codes');

// La docente genera un código de un solo uso para quien olvidó su contraseña
module.exports = async (req, res) => {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Método no permitido' });
    }

    try {
        const { teacherKey, email } = req.body || {};

        if (!teacherKeyConfigured()) {
            return res.status(503).json({
                error: 'Falta configurar TEACHER_KEY en Vercel (al menos 12 caracteres)',
            });
        }
        if (!isValidTeacherKey(teacherKey)) {
            return res.status(401).json({ error: 'Clave docente incorrecta' });
        }
        if (typeof email !== 'string' || !email.trim()) {
            return res.status(400).json({ error: 'Ingresar el email de la cuenta' });
        }

        const normalizedEmail = email.trim().toLowerCase();

        await ensureSchema();
        const sql = getSql();

        const code = generateResetCode();
        const rows = await sql`
            INSERT INTO password_resets (user_id, code_hash, expires_at, attempts)
            SELECT id, ${hashResetCode(code)}, now() + interval '24 hours', 0
            FROM users WHERE email = ${normalizedEmail}
            ON CONFLICT (user_id) DO UPDATE SET
                code_hash  = EXCLUDED.code_hash,
                expires_at = EXCLUDED.expires_at,
                attempts   = 0
            RETURNING expires_at
        `;
        if (rows.length === 0) {
            return res.status(404).json({ error: 'No hay ninguna cuenta con ese email' });
        }

        res.setHeader('Cache-Control', 'no-store');
        return res.status(200).json({ email: normalizedEmail, code, expiresAt: rows[0].expires_at });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Error del servidor' });
    }
};
