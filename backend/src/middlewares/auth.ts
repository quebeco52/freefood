import type { RequestHandler } from 'express';
import { auth } from 'express-oauth2-jwt-bearer';
import { env } from '../config/env.js';
import { User } from '../models/index.js';

export const verifyJwt: RequestHandler = auth({
    issuerBaseURL: env.AUTH0_ISSUER_BASE_URL,
    audience: env.AUTH0_AUDIENCE,
    tokenSigningAlg: 'RS256',
});

export const requireUser: RequestHandler = async (req, res, next) => {
    const auth0Id = req.auth?.payload.sub;
    if (!auth0Id) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }

    const user = await User.findOne({ where: { auth0Id } });
    if (!user) {
        res.status(403).json({
            error: 'User profile not registered. Call PUT /users/me first.',
        });
        return;
    }

    req.user = user;
    next();
};