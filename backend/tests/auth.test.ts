import { UnauthorizedError } from 'express-oauth2-jwt-bearer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { requireUser } from '../src/middlewares/auth.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';
import { User } from '../src/models/index.js';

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