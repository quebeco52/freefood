import { UnauthorizedError } from 'express-oauth2-jwt-bearer';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { sequelize } from '../src/config/database.js';
import { requireUser } from '../src/middlewares/auth.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';
import { Listing, User } from '../src/models/index.js';

function createMockRes() {
    const res: any = {
        set: vi.fn().mockReturnThis(),
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
    };
    return res;
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('requireUser middleware', () => {
    it('returns 401 when req.auth has no sub claim', async () => {
        const req: any = {};
        const res = createMockRes();
        const next = vi.fn();

        await requireUser(req, res, next);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    it('returns 403 when user does not exist in database', async () => {
        vi.spyOn(User, 'findOne').mockResolvedValue(null);
        const req: any = { auth: { payload: { sub: 'auth0|missing' } } };
        const res = createMockRes();
        const next = vi.fn();

        await requireUser(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });

    it('attaches user to req.user and calls next', async () => {
        const fakeUser = { id: 1, auth0Id: 'auth0|123', name: 'Ada' };
        vi.spyOn(User, 'findOne').mockResolvedValue(fakeUser as any);
        const req: any = { auth: { payload: { sub: 'auth0|123' } } };
        const res = createMockRes();
        const next = vi.fn();

        await requireUser(req, res, next);

        expect(req.user).toEqual(fakeUser);
        expect(next).toHaveBeenCalledOnce();
    });
});

describe('errorHandler Auth0 errors', () => {
    it('returns 401 and sets headers for UnauthorizedError', () => {
        const res = createMockRes();
        const err = new UnauthorizedError('Invalid token');

        errorHandler(err, {} as any, res, vi.fn());

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ error: 'Invalid token' });
    });
});

describe('API route protection with Auth0 JWT', () => {
    it.each([
        ['get', '/users/me'],
        ['put', '/users/me'],
        ['post', '/listings'],
        ['patch', '/listings/1'],
        ['delete', '/listings/1'],
        ['post', '/listings/1/reservation'],
        ['delete', '/listings/1/reservation'],
        ['post', '/listings/1/collected'],
        ['post', '/listings/1/not-collected'],
    ] as const)(
        'returns 401 on %s %s when no Authorization header is provided',
        async (method, path) => {
            const res = await request(app)[method](path);

            expect(res.status).toBe(401);
        },
    );

    it('returns 401 when an invalid Bearer token is provided', async () => {
        const res = await request(app)
            .post('/listings')
            .set('Authorization', 'Bearer not-a-valid-jwt')
            .send({
                title: 'Bread',
                description: 'Fresh',
                city: 'Stockholm',
                expiryDate: new Date(Date.now() + 86_400_000).toISOString(),
            });

        expect(res.status).toBe(401);
    });

    it('allows unauthenticated access to public routes', async () => {
        vi.spyOn(sequelize, 'authenticate').mockResolvedValue(undefined);
        vi.spyOn(Listing, 'findAll').mockResolvedValue([]);
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            status: 'available',
        } as any);

        const health = await request(app).get('/health');
        const list = await request(app).get('/listings');
        const detail = await request(app).get('/listings/1');

        expect(health.status).toBe(200);
        expect(list.status).toBe(200);
        expect(detail.status).toBe(200);
    });
});