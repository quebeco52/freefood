import { UniqueConstraintError } from 'sequelize';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

const authState = vi.hoisted(() => ({
    payload: { sub: 'auth0|user-1' } as Record<string, unknown> | undefined,
    user: {
        id: 1,
        auth0Id: 'auth0|user-1',
        name: 'Anna',
        email: 'anna@example.com',
    } as Record<string, unknown> | undefined,
}));

vi.mock('../src/middlewares/auth.js', () => ({
    verifyJwt: (req: any, _res: any, next: any) => {
        req.auth = authState.payload ? { payload: authState.payload } : undefined;
        next();
    },
    requireUser: (req: any, _res: any, next: any) => {
        req.user = authState.user;
        next();
    },
}));

import { app } from '../src/app.js';
import { User } from '../src/models/index.js';

afterEach(() => {
    vi.restoreAllMocks();
    authState.payload = { sub: 'auth0|user-1' };
    authState.user = {
        id: 1,
        auth0Id: 'auth0|user-1',
        name: 'Anna',
        email: 'anna@example.com',
    };
});

describe('GET /users/me', () => {
    it('returns the current user profile', async () => {
        const res = await request(app).get('/users/me');

        expect(res.status).toBe(200);
        expect(res.body).toEqual(authState.user);
    });

    it('returns 401 when req.user is missing', async () => {
        authState.user = undefined;

        const res = await request(app).get('/users/me');

        expect(res.status).toBe(401);
        expect(res.body).toEqual({ error: 'Unauthorized' });
    });
});

describe('PUT /users/me', () => {
    it('creates a new user and returns 201', async () => {
        vi.spyOn(User, 'findOne').mockResolvedValue(null);
        const created = {
            id: 1,
            auth0Id: 'auth0|user-1',
            name: 'Anna Andersson',
            email: 'anna@example.com',
        };
        const createSpy = vi
            .spyOn(User, 'create')
            .mockResolvedValue(created as any);

        const res = await request(app).put('/users/me').send({
            name: '  Anna Andersson  ',
            email: '  Anna@Example.com  ',
        });

        expect(res.status).toBe(201);
        expect(res.body).toEqual(created);
        expect(createSpy).toHaveBeenCalledWith({
            auth0Id: 'auth0|user-1',
            name: 'Anna Andersson',
            email: 'anna@example.com',
        });
    });

    it('updates an existing user and returns 200', async () => {
        const existing: any = {
            id: 1,
            auth0Id: 'auth0|user-1',
            name: 'Anna',
            email: 'anna@example.com',
            update: vi.fn(async function (this: any, data: object) {
                Object.assign(this, data);
                return this;
            }),
        };
        vi.spyOn(User, 'findOne').mockResolvedValue(existing);
        const createSpy = vi.spyOn(User, 'create');

        const res = await request(app).put('/users/me').send({
            name: 'Anna Ny',
            email: 'anna.ny@example.com',
        });

        expect(res.status).toBe(200);
        expect(res.body.name).toBe('Anna Ny');
        expect(res.body.email).toBe('anna.ny@example.com');
        expect(existing.update).toHaveBeenCalledWith({
            name: 'Anna Ny',
            email: 'anna.ny@example.com',
        });
        expect(createSpy).not.toHaveBeenCalled();
    });

    it('falls back to name and email claims from the Auth0 token payload', async () => {
        authState.payload = {
            sub: 'auth0|user-2',
            name: 'Erik',
            email: 'erik@example.com',
        };
        vi.spyOn(User, 'findOne').mockResolvedValue(null);
        const created = {
            id: 2,
            auth0Id: 'auth0|user-2',
            name: 'Erik',
            email: 'erik@example.com',
        };
        const createSpy = vi
            .spyOn(User, 'create')
            .mockResolvedValue(created as any);

        const res = await request(app).put('/users/me').send({});

        expect(res.status).toBe(201);
        expect(res.body).toEqual(created);
        expect(createSpy).toHaveBeenCalledWith({
            auth0Id: 'auth0|user-2',
            name: 'Erik',
            email: 'erik@example.com',
        });
    });

    it('returns 401 when the token has no sub claim', async () => {
        authState.payload = {};
        const findSpy = vi.spyOn(User, 'findOne');

        const res = await request(app).put('/users/me').send({
            name: 'Anna',
            email: 'anna@example.com',
        });

        expect(res.status).toBe(401);
        expect(res.body).toEqual({ error: 'Unauthorized' });
        expect(findSpy).not.toHaveBeenCalled();
    });

    it('returns 400 when name is blank', async () => {
        const findSpy = vi.spyOn(User, 'findOne');

        const res = await request(app).put('/users/me').send({
            name: '   ',
            email: 'anna@example.com',
        });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Validation error');
        expect(findSpy).not.toHaveBeenCalled();
    });

    it('returns 400 when email is invalid', async () => {
        const findSpy = vi.spyOn(User, 'findOne');

        const res = await request(app).put('/users/me').send({
            name: 'Anna',
            email: 'not-an-email',
        });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Validation error');
        expect(findSpy).not.toHaveBeenCalled();
    });

    it('returns 400 when name is explicitly null even if token has name claim', async () => {
        authState.payload = {
            sub: 'auth0|user-1',
            name: 'Fallback Name',
            email: 'anna@example.com',
        };
        const findSpy = vi.spyOn(User, 'findOne');

        const res = await request(app).put('/users/me').send({
            name: null,
            email: 'anna@example.com',
        });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Validation error');
        expect(findSpy).not.toHaveBeenCalled();
    });

    it('returns 409 when updating an existing user to an email taken by another user', async () => {
        const existing: any = {
            id: 1,
            auth0Id: 'auth0|user-1',
            name: 'Anna',
            email: 'anna@example.com',
            update: vi.fn().mockRejectedValue(new UniqueConstraintError({})),
        };
        vi.spyOn(User, 'findOne').mockResolvedValue(existing);

        const res = await request(app).put('/users/me').send({
            name: 'Anna',
            email: 'taken@example.com',
        });

        expect(res.status).toBe(409);
        expect(res.body).toEqual({ error: 'Resource already exists' });
    });

    it('returns 409 when email already belongs to another user', async () => {
        vi.spyOn(User, 'findOne')
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(null);
        vi.spyOn(User, 'create').mockRejectedValue(
            new UniqueConstraintError({}),
        );

        const res = await request(app).put('/users/me').send({
            name: 'Anna',
            email: 'taken@example.com',
        });

        expect(res.status).toBe(409);
        expect(res.body).toEqual({ error: 'Resource already exists' });
    });

    it('updates and returns 200 on a concurrent create race for the same auth0Id', async () => {
        const concurrent: any = {
            id: 1,
            auth0Id: 'auth0|user-1',
            name: 'Anna',
            email: 'anna@example.com',
            update: vi.fn(async function (this: any, data: object) {
                Object.assign(this, data);
                return this;
            }),
        };
        vi.spyOn(User, 'findOne')
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(concurrent);
        vi.spyOn(User, 'create').mockRejectedValue(
            new UniqueConstraintError({}),
        );

        const res = await request(app).put('/users/me').send({
            name: 'Anna Updated',
            email: 'anna@example.com',
        });

        expect(res.status).toBe(200);
        expect(res.body.name).toBe('Anna Updated');
        expect(concurrent.update).toHaveBeenCalledWith({
            name: 'Anna Updated',
            email: 'anna@example.com',
        });
    });
});
