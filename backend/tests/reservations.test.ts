import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

const currentUser = vi.hoisted(() => ({
    value: { id: 2 } as { id: number } | undefined,
}));

vi.mock('../src/middlewares/auth.js', () => ({
    verifyJwt: (_req: any, _res: any, next: any) => next(),
    requireUser: (req: any, _res: any, next: any) => {
        req.user = currentUser.value;
        next();
    },
}));

import { app } from '../src/app.js';
import { sequelize } from '../src/config/database.js';
import { Listing, Reservation } from '../src/models/index.js';

const HOUR = 60 * 60 * 1000;

function mockTransaction() {
    vi.spyOn(sequelize, 'transaction').mockImplementation(
        (async (cb: any) => cb({ LOCK: { UPDATE: 'UPDATE' } })) as any,
    );
}

function fakeListing(overrides: object = {}) {
    return {
        id: 1,
        userId: 1,
        status: 'available',
        expiryDate: new Date(Date.now() + 72 * HOUR),
        update: vi.fn().mockResolvedValue(undefined),
        ...overrides,
    };
}

afterEach(() => {
    vi.restoreAllMocks();
    currentUser.value = { id: 2 };
});

describe('POST /listings/:id/reservation', () => {
    it('reserves an available listing and returns 201', async () => {
        mockTransaction();
        const listing = fakeListing();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);
        const created = { id: 5, listingId: 1, userId: 2 };
        const createSpy = vi
            .spyOn(Reservation, 'create')
            .mockResolvedValue(created as any);

        const res = await request(app).post('/listings/1/reservation');

        expect(res.status).toBe(201);
        expect(res.body).toEqual(created);
        expect(createSpy).toHaveBeenCalledWith(
            { listingId: 1, userId: 2 },
            expect.anything(),
        );
        expect(listing.update).toHaveBeenCalledWith(
            { status: 'reserved' },
            expect.anything(),
        );
    });

    it('returns 404 when the listing does not exist', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(null);

        const res = await request(app).post('/listings/999/reservation');

        expect(res.status).toBe(404);
    });

    it('returns 404 when the listing is removed', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(
            fakeListing({ status: 'removed' }) as any,
        );

        const res = await request(app).post('/listings/1/reservation');

        expect(res.status).toBe(404);
    });

    it('returns 403 when reserving your own listing', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(
            fakeListing({ userId: 2 }) as any,
        );
        const createSpy = vi.spyOn(Reservation, 'create');

        const res = await request(app).post('/listings/1/reservation');

        expect(res.status).toBe(403);
        expect(createSpy).not.toHaveBeenCalled();
    });

    it('returns 409 when the listing is already reserved', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(
            fakeListing({ status: 'reserved' }) as any,
        );

        const res = await request(app).post('/listings/1/reservation');

        expect(res.status).toBe(409);
    });

    it('returns 409 when the listing has expired', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(
            fakeListing({ expiryDate: new Date(Date.now() - HOUR) }) as any,
        );

        const res = await request(app).post('/listings/1/reservation');

        expect(res.status).toBe(409);
    });

    it('returns 400 for an invalid id', async () => {
        const res = await request(app).post('/listings/abc/reservation');

        expect(res.status).toBe(400);
    });

    it('returns 401 when there is no user', async () => {
        currentUser.value = undefined;

        const res = await request(app).post('/listings/1/reservation');

        expect(res.status).toBe(401);
    });
});

describe('DELETE /listings/:id/reservation', () => {
    it('cancels a reservation and returns 204', async () => {
        mockTransaction();
        const listing = fakeListing({ status: 'reserved' });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);
        const destroy = vi.fn().mockResolvedValue(undefined);
        vi.spyOn(Reservation, 'findOne').mockResolvedValue({
            userId: 2,
            destroy,
        } as any);

        const res = await request(app).delete('/listings/1/reservation');

        expect(res.status).toBe(204);
        expect(destroy).toHaveBeenCalledOnce();
        expect(listing.update).toHaveBeenCalledWith(
            { status: 'available' },
            expect.anything(),
        );
    });

    it('returns 404 when the listing does not exist', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(null);

        const res = await request(app).delete('/listings/999/reservation');

        expect(res.status).toBe(404);
    });

    it('returns 404 when there is no reservation', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(
            fakeListing() as any,
        );
        vi.spyOn(Reservation, 'findOne').mockResolvedValue(null);

        const res = await request(app).delete('/listings/1/reservation');

        expect(res.status).toBe(404);
    });

    it('returns 403 when the reservation belongs to someone else', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(
            fakeListing({ status: 'reserved' }) as any,
        );
        const destroy = vi.fn();
        vi.spyOn(Reservation, 'findOne').mockResolvedValue({
            userId: 3,
            destroy,
        } as any);

        const res = await request(app).delete('/listings/1/reservation');

        expect(res.status).toBe(403);
        expect(destroy).not.toHaveBeenCalled();
    });

    it('returns 409 when less than 24 hours are left', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(
            fakeListing({
                status: 'reserved',
                expiryDate: new Date(Date.now() + 23 * HOUR),
            }) as any,
        );
        const destroy = vi.fn();
        vi.spyOn(Reservation, 'findOne').mockResolvedValue({
            userId: 2,
            destroy,
        } as any);

        const res = await request(app).delete('/listings/1/reservation');

        expect(res.status).toBe(409);
        expect(destroy).not.toHaveBeenCalled();
    });

    it('returns 409 when the listing is already collected', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(
            fakeListing({ status: 'collected' }) as any,
        );
        vi.spyOn(Reservation, 'findOne').mockResolvedValue({
            userId: 2,
            destroy: vi.fn(),
        } as any);

        const res = await request(app).delete('/listings/1/reservation');

        expect(res.status).toBe(409);
    });
});
