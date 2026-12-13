import { Op } from 'sequelize';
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
        vi.spyOn(Reservation, 'findOne').mockResolvedValue(null);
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

describe('POST /listings/:id/reservation (blocked after missed pickup)', () => {
    it('returns 403 when the user has a recent missed pickup', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(fakeListing() as any);
        vi.spyOn(Reservation, 'findOne').mockResolvedValue({ id: 9 } as any);
        const createSpy = vi.spyOn(Reservation, 'create');

        const res = await request(app).post('/listings/1/reservation');

        expect(res.status).toBe(403);
        expect(createSpy).not.toHaveBeenCalled();
    });
});

describe('POST /listings/:id/collected', () => {
    it('marks a reserved listing as collected', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        const listing = fakeListing({ status: 'reserved' });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);

        const res = await request(app).post('/listings/1/collected');

        expect(res.status).toBe(200);
        expect(listing.update).toHaveBeenCalledWith(
            { status: 'collected' },
            expect.anything(),
        );
    });

    it('lets the owner undo a not_collected mark', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        const listing = fakeListing({ status: 'not_collected' });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);

        const res = await request(app).post('/listings/1/collected');

        expect(res.status).toBe(200);
        expect(listing.update).toHaveBeenCalledWith(
            { status: 'collected' },
            expect.anything(),
        );
    });

    it('returns 403 when you are not the owner', async () => {
        mockTransaction();
        const listing = fakeListing({ status: 'reserved' });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);

        const res = await request(app).post('/listings/1/collected');

        expect(res.status).toBe(403);
        expect(listing.update).not.toHaveBeenCalled();
    });

    it('returns 409 when the listing is not reserved', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(fakeListing() as any);

        const res = await request(app).post('/listings/1/collected');

        expect(res.status).toBe(409);
    });

    it('returns 404 when the listing does not exist', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(null);

        const res = await request(app).post('/listings/999/collected');

        expect(res.status).toBe(404);
    });
});

describe('POST /listings/:id/not-collected', () => {
    it('marks an expired reserved listing as not_collected', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        const listing = fakeListing({
            status: 'reserved',
            expiryDate: new Date(Date.now() - HOUR),
        });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);

        const res = await request(app).post('/listings/1/not-collected');

        expect(res.status).toBe(200);
        expect(listing.update).toHaveBeenCalledWith(
            { status: 'not_collected' },
            expect.anything(),
        );
    });

    it('returns 409 when the listing has not expired yet', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        const listing = fakeListing({ status: 'reserved' });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);

        const res = await request(app).post('/listings/1/not-collected');

        expect(res.status).toBe(409);
        expect(listing.update).not.toHaveBeenCalled();
    });

    it('returns 409 when the listing is not reserved', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(
            fakeListing({ expiryDate: new Date(Date.now() - HOUR) }) as any,
        );

        const res = await request(app).post('/listings/1/not-collected');

        expect(res.status).toBe(409);
    });

    it('returns 403 when you are not the owner', async () => {
        mockTransaction();
        const listing = fakeListing({
            status: 'reserved',
            expiryDate: new Date(Date.now() - HOUR),
        });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);

        const res = await request(app).post('/listings/1/not-collected');

        expect(res.status).toBe(403);
        expect(listing.update).not.toHaveBeenCalled();
    });
});

describe('time windows for marking', () => {
    it('returns 409 for not-collected more than 1 day after expiry', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        const listing = fakeListing({
            status: 'reserved',
            expiryDate: new Date(Date.now() - 25 * HOUR),
        });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);

        const res = await request(app).post('/listings/1/not-collected');

        expect(res.status).toBe(409);
        expect(listing.update).not.toHaveBeenCalled();
    });

    it('returns 409 for collected more than 7 days after expiry', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        const listing = fakeListing({
            status: 'not_collected',
            expiryDate: new Date(Date.now() - 8 * 24 * HOUR),
        });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);

        const res = await request(app).post('/listings/1/collected');

        expect(res.status).toBe(409);
        expect(listing.update).not.toHaveBeenCalled();
    });

    it('lets the owner undo not_collected 6 days after expiry', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        const listing = fakeListing({
            status: 'not_collected',
            expiryDate: new Date(Date.now() - 6 * 24 * HOUR),
        });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);

        const res = await request(app).post('/listings/1/collected');

        expect(res.status).toBe(200);
        expect(listing.update).toHaveBeenCalledWith(
            { status: 'collected' },
            expect.anything(),
        );
    });
});

describe('blocking query after a missed pickup', () => {
    it('looks for a not_collected listing from the last 7 days', async () => {
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(fakeListing() as any);
        const findOneSpy = vi
            .spyOn(Reservation, 'findOne')
            .mockResolvedValue(null);
        vi.spyOn(Reservation, 'create').mockResolvedValue({ id: 5 } as any);

        await request(app).post('/listings/1/reservation');

        const arg = findOneSpy.mock.calls[0]![0] as any;
        expect(arg.where).toEqual({ userId: 2 });
        const include = arg.include[0];
        expect(include.model).toBe(Listing);
        expect(include.required).toBe(true);
        expect(include.where.status).toBe('not_collected');
        const limit = include.where.expiryDate[Op.gt] as Date;
        const expected = Date.now() - 7 * 24 * HOUR;
        expect(Math.abs(limit.getTime() - expected)).toBeLessThan(5000);
    });
});

describe('new routes: validation and auth', () => {
    it.each(['collected', 'not-collected'])(
        'returns 400 for an invalid id on %s',
        async (path) => {
            const res = await request(app).post('/listings/abc/' + path);

            expect(res.status).toBe(400);
        },
    );

    it.each(['collected', 'not-collected'])(
        'returns 401 when there is no user on %s',
        async (path) => {
            currentUser.value = undefined;

            const res = await request(app).post('/listings/1/' + path);

            expect(res.status).toBe(401);
        },
    );

    it('returns 404 on not-collected when the listing does not exist', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(null);

        const res = await request(app).post('/listings/999/not-collected');

        expect(res.status).toBe(404);
    });
});

describe('collected window on a reserved listing', () => {
    it('returns 409 more than 7 days after expiry', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        const listing = fakeListing({
            status: 'reserved',
            expiryDate: new Date(Date.now() - 8 * 24 * HOUR),
        });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);

        const res = await request(app).post('/listings/1/collected');

        expect(res.status).toBe(409);
        expect(listing.update).not.toHaveBeenCalled();
    });

    it('returns 200 3 days after expiry', async () => {
        currentUser.value = { id: 1 };
        mockTransaction();
        const listing = fakeListing({
            status: 'reserved',
            expiryDate: new Date(Date.now() - 3 * 24 * HOUR),
        });
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(listing as any);

        const res = await request(app).post('/listings/1/collected');

        expect(res.status).toBe(200);
    });
});
