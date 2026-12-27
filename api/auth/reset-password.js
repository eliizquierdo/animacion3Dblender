const bcrypt = require('bcryptjs');
const { getSql, ensureSchema } = require('../../lib/db');
const { setSessionCookie } = require('../../lib/session');
const { safeEqual, hashResetCode } = require('../../lib/codes');

const MAX_ATTEMPTS = 5;

// Cambia la contraseña usando el código que entregó la docente
module.exports = async (req, res) => {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Método no permitido' });
    }

    try {
        const { email, code, password } = req.body || {};
        if (typeof email !== 'string' || typeof code !== 'string' || !email.trim() || !code.trim()) {
            return res.status(400).json({ error: 'Ingresar email y código de recuperación' });
        }
        if (typeof password !== 'string' || password.length < 6) {
            return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const codeHash = hashResetCode(code);
        const genericError = {
            error: 'Código incorrecto o vencido. Revisar el email y el código, o pedir uno nuevo.',
        };

        await ensureSchema();
        const sql = getSql();

        // Cada intento se cuenta antes de comparar, así los intentos simultáneos también suman
        const rows = await sql`
            UPDATE password_resets r SET attempts = r.attempts + 1
            FROM users u
            WHERE u.id = r.user_id
              AND u.email = ${normalizedEmail}
              AND r.expires_at > now()
              AND r.attempts < ${MAX_ATTEMPTS}
            RETURNING r.user_id, r.code_hash
        `;
        const reset = rows[0];
        if (!reset || !safeEqual(reset.code_hash, codeHash)) {
            return res.status(400).json(genericError);
        }

        const passwordHash = await bcrypt.hash(password, 10);

        // Borrar el código y cambiar la contraseña en una sola consulta: el código sirve una única vez
        const updated = await sql`
            WITH used AS (
                DELETE FROM password_resets
                WHERE user_id = ${reset.user_id} AND code_hash = ${codeHash}
                RETURNING user_id
            )
            UPDATE users SET password_hash = ${passwordHash}
            FROM used WHERE users.id = used.user_id
            RETURNING users.id
        `;
        if (updated.length === 0) {
            return res.status(400).json(genericError);
        }

        setSessionCookie(res, updated[0].id);
        return res.status(200).json({ email: normalizedEmail });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Error del servidor' });
    }
};
