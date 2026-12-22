import { Router } from 'express';
import { UniqueConstraintError } from 'sequelize';
import { z } from 'zod';
import { requireUser, verifyJwt } from '../middlewares/auth.js';
import { User } from '../models/index.js';

export const usersRouter = Router();

const upsertUserSchema = z.object({
    name: z.string().trim().min(1).max(255),
    email: z.string().trim().toLowerCase().max(255).pipe(z.email()),
});

usersRouter.get('/me', verifyJwt, requireUser, (req, res) => {
    if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }

    res.json(req.user);
});

usersRouter.put('/me', verifyJwt, async (req, res) => {
    const auth0Id = req.auth?.payload.sub;
    if (!auth0Id) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }

    const body =
        req.body && typeof req.body === 'object' && !Array.isArray(req.body)
            ? (req.body as Record<string, unknown>)
            : {};

    const data = upsertUserSchema.parse({
        name: body.name !== undefined ? body.name : req.auth?.payload.name,
        email: body.email !== undefined ? body.email : req.auth?.payload.email,
    });

    const existing = await User.findOne({ where: { auth0Id } });
    if (existing) {
        await existing.update(data);
        res.status(200).json(existing);
        return;
    }

    try {
        const created = await User.create({ auth0Id, ...data });
        res.status(201).json(created);
    } catch (err) {
        if (err instanceof UniqueConstraintError) {
            const concurrent = await User.findOne({ where: { auth0Id } });
            if (concurrent) {
                await concurrent.update(data);
                res.status(200).json(concurrent);
                return;
            }
        }
        throw err;
    }
});
