import { ForeignKeyConstraintError, Op } from 'sequelize';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

const currentUser = vi.hoisted(() => ({
    value: { id: 1 } as { id: number } | undefined,
}));

vi.mock('../src/middlewares/auth.js', () => ({
    verifyJwt: (_req: any, _res: any, next: any) => next(),
    requireUser: (req: any, _res: any, next: any) => {
        req.user = currentUser.value;
        next();
    },
}));

import { app } from '../src/app.js';
import { Listing } from '../src/models/index.js';

const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

const sampleListing = {
    id: 1,
    title: 'Sourdough bread',
    description: 'Half a loaf left over',
    city: 'Stockholm',
    tags: ['bröd', 'vegan'],
    expiryDate: futureDate,
    status: 'available' as const,
    userId: 1,
};

afterEach(() => {
    vi.restoreAllMocks();
    currentUser.value = { id: 1 };
});

describe('GET /listings', () => {
    it('returns available non-expired listings ordered by createdAt DESC', async () => {
        const listings = [
            { ...sampleListing, id: 2, title: 'Newer' },
            { ...sampleListing, id: 1, title: 'Older' },
        ];
        const findAllSpy = vi
            .spyOn(Listing, 'findAll')
            .mockResolvedValue(listings as any);

        const res = await request(app).get('/listings');

        expect(res.status).toBe(200);
        expect(res.body).toEqual(listings);
        expect(findAllSpy).toHaveBeenCalledOnce();
        const arg = findAllSpy.mock.calls[0]![0] as any;
        expect(arg.order).toEqual([['createdAt', 'DESC']]);
        expect(arg.where).toEqual({
            [Op.and]: expect.arrayContaining([
                { status: 'available' },
                { expiryDate: { [Op.gte]: expect.any(Date) } },
            ]),
        });
    });

    it('returns an empty array when nothing matches', async () => {
        vi.spyOn(Listing, 'findAll').mockResolvedValue([]);

        const res = await request(app).get('/listings');

        expect(res.status).toBe(200);
        expect(res.body).toEqual([]);
    });

    it('filters by city (case-insensitive)', async () => {
        const findAllSpy = vi
            .spyOn(Listing, 'findAll')
            .mockResolvedValue([{ ...sampleListing, city: 'Stockholm' }] as any);

        const res = await request(app).get('/listings').query({ city: 'Stockholm' });

        expect(res.status).toBe(200);
        expect(res.body).toHaveLength(1);
        const conditions = (findAllSpy.mock.calls[0]![0] as any).where[Op.and];
        expect(conditions).toEqual(
            expect.arrayContaining([
                { city: { [Op.iLike]: 'Stockholm' } },
            ]),
        );
    });

    it('filters by tag (array contains)', async () => {
        const findAllSpy = vi
            .spyOn(Listing, 'findAll')
            .mockResolvedValue([sampleListing] as any);

        const res = await request(app).get('/listings').query({ tag: 'vegan' });

        expect(res.status).toBe(200);
        const conditions = (findAllSpy.mock.calls[0]![0] as any).where[Op.and];
        expect(conditions).toEqual(
            expect.arrayContaining([
                { tags: { [Op.contains]: ['vegan'] } },
            ]),
        );
    });

    it('filters by text search q on title or description', async () => {
        const findAllSpy = vi
            .spyOn(Listing, 'findAll')
            .mockResolvedValue([sampleListing] as any);

        const res = await request(app).get('/listings').query({ q: 'sourdough' });

        expect(res.status).toBe(200);
        const conditions = (findAllSpy.mock.calls[0]![0] as any).where[Op.and];
        expect(conditions).toEqual(
            expect.arrayContaining([
                {
                    [Op.or]: [
                        { title: { [Op.iLike]: '%sourdough%' } },
                        { description: { [Op.iLike]: '%sourdough%' } },
                    ],
                },
            ]),
        );
    });

    it('escapes LIKE wildcards in q', async () => {
        const findAllSpy = vi.spyOn(Listing, 'findAll').mockResolvedValue([]);

        await request(app).get('/listings').query({ q: '100%_off' });

        const conditions = (findAllSpy.mock.calls[0]![0] as any).where[Op.and];
        expect(conditions).toEqual(
            expect.arrayContaining([
                {
                    [Op.or]: [
                        { title: { [Op.iLike]: '%100\\%\\_off%' } },
                        { description: { [Op.iLike]: '%100\\%\\_off%' } },
                    ],
                },
            ]),
        );
    });

    it('returns 400 for empty city query param', async () => {
        const findAllSpy = vi.spyOn(Listing, 'findAll');

        const res = await request(app).get('/listings').query({ city: '   ' });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Validation error');
        expect(findAllSpy).not.toHaveBeenCalled();
    });
});

describe('GET /listings/:id', () => {
    it('returns the listing when found and not removed', async () => {
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(sampleListing as any);

        const res = await request(app).get('/listings/1');

        expect(res.status).toBe(200);
        expect(res.body).toEqual(sampleListing);
    });

    it('returns 404 when listing does not exist', async () => {
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(null);

        const res = await request(app).get('/listings/999');

        expect(res.status).toBe(404);
        expect(res.body).toEqual({ error: 'Listing not found' });
    });

    it('returns 404 for a removed listing', async () => {
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            status: 'removed',
        } as any);

        const res = await request(app).get('/listings/1');

        expect(res.status).toBe(404);
    });

    it('returns a reserved listing by id (detail is not limited to available)', async () => {
        const reserved = { ...sampleListing, status: 'reserved' };
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(reserved as any);

        const res = await request(app).get('/listings/1');

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('reserved');
    });

    it('returns 400 for an invalid id', async () => {
        const findSpy = vi.spyOn(Listing, 'findByPk');

        const res = await request(app).get('/listings/not-a-number');

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Validation error');
        expect(findSpy).not.toHaveBeenCalled();
    });

    it('returns 400 for a non-positive id', async () => {
        const findSpy = vi.spyOn(Listing, 'findByPk');

        const res = await request(app).get('/listings/0');

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Validation error');
        expect(findSpy).not.toHaveBeenCalled();
    });
});

describe('POST /listings', () => {
    it('creates a listing using the authenticated user and returns 201', async () => {
        const created = {
            id: 1,
            title: 'Sourdough bread',
            description: 'Half a loaf left over',
            city: 'Stockholm',
            tags: [],
            expiryDate: futureDate,
            status: 'available',
            userId: 1,
        };
        const createSpy = vi
            .spyOn(Listing, 'create')
            .mockResolvedValue(created as any);

        const res = await request(app).post('/listings').send({
            title: '  Sourdough bread  ',
            description: 'Half a loaf left over',
            city: 'Stockholm',
            expiryDate: futureDate,
        });

        expect(res.status).toBe(201);
        expect(res.body).toEqual(created);
        expect(createSpy).toHaveBeenCalledWith({
            title: 'Sourdough bread',
            description: 'Half a loaf left over',
            city: 'Stockholm',
            tags: [],
            expiryDate: new Date(futureDate),
            userId: 1,
        });
    });

    it('ignores userId in request body and uses authenticated user', async () => {
        currentUser.value = { id: 7 };
        const created = { ...sampleListing, userId: 7 };
        const createSpy = vi
            .spyOn(Listing, 'create')
            .mockResolvedValue(created as any);

        const res = await request(app).post('/listings').send({
            title: 'Sourdough bread',
            description: 'Half a loaf left over',
            city: 'Stockholm',
            expiryDate: futureDate,
            userId: 999,
        });

        expect(res.status).toBe(201);
        expect(createSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: 7,
            }),
        );
    });

    it('creates a listing with tags', async () => {
        const created = { ...sampleListing, tags: ['vegan', 'bröd'] };
        const createSpy = vi
            .spyOn(Listing, 'create')
            .mockResolvedValue(created as any);

        const res = await request(app).post('/listings').send({
            title: 'Sourdough bread',
            description: 'Half a loaf left over',
            city: 'Stockholm',
            tags: [' vegan ', 'bröd'],
            expiryDate: futureDate,
        });

        expect(res.status).toBe(201);
        expect(createSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                tags: ['vegan', 'bröd'],
            }),
        );
    });

    it('returns 401 when there is no authenticated user', async () => {
        currentUser.value = undefined;
        const createSpy = vi.spyOn(Listing, 'create');

        const res = await request(app).post('/listings').send({
            title: 'Bread',
            description: 'Left over',
            city: 'Stockholm',
            expiryDate: futureDate,
        });

        expect(res.status).toBe(401);
        expect(res.body).toEqual({ error: 'Unauthorized' });
        expect(createSpy).not.toHaveBeenCalled();
    });

    it('returns 400 when title is missing', async () => {
        const createSpy = vi.spyOn(Listing, 'create');

        const res = await request(app).post('/listings').send({
            description: 'No title',
            city: 'Stockholm',
            expiryDate: futureDate,
        });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Validation error');
        expect(createSpy).not.toHaveBeenCalled();
    });

    it('returns 400 when title is blank after trim', async () => {
        const createSpy = vi.spyOn(Listing, 'create');

        const res = await request(app).post('/listings').send({
            title: '   ',
            description: 'Blank title',
            city: 'Stockholm',
            expiryDate: futureDate,
        });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Validation error');
        expect(createSpy).not.toHaveBeenCalled();
    });

    it('returns 400 when description is missing', async () => {
        const createSpy = vi.spyOn(Listing, 'create');

        const res = await request(app).post('/listings').send({
            title: 'Bread',
            city: 'Stockholm',
            expiryDate: futureDate,
        });

        expect(res.status).toBe(400);
        expect(createSpy).not.toHaveBeenCalled();
    });

    it('returns 400 when expiryDate is in the past', async () => {
        const createSpy = vi.spyOn(Listing, 'create');

        const res = await request(app).post('/listings').send({
            title: 'Old milk',
            description: 'Probably fine',
            city: 'Stockholm',
            expiryDate: pastDate,
        });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Validation error');
        expect(createSpy).not.toHaveBeenCalled();
    });

    it('returns 400 when referenced user does not exist', async () => {
        vi.spyOn(Listing, 'create').mockRejectedValue(
            new ForeignKeyConstraintError({}),
        );

        const res = await request(app).post('/listings').send({
            title: 'Pasta',
            description: 'Freshly cooked',
            city: 'Stockholm',
            expiryDate: futureDate,
        });

        expect(res.status).toBe(400);
        expect(res.body).toEqual({
            error: 'Referenced resource does not exist',
        });
    });
});

describe('PATCH /listings/:id', () => {
    it('updates provided fields and returns 200', async () => {
        const fakeListing: any = {
            id: 1,
            userId: 1,
            title: 'Old title',
            status: 'available',
            update: vi.fn(async function (this: any, data: object) {
                Object.assign(this, data);
                return this;
            }),
        };
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(fakeListing);

        const res = await request(app)
            .patch('/listings/1')
            .send({ title: 'New title' });

        expect(res.status).toBe(200);
        expect(res.body.title).toBe('New title');
        expect(fakeListing.update).toHaveBeenCalledWith({ title: 'New title' });
    });

    it('updates multiple fields including tags and expiryDate', async () => {
        const fakeListing: any = {
            id: 1,
            userId: 1,
            status: 'available',
            update: vi.fn(async function (this: any, data: object) {
                Object.assign(this, data);
                return this;
            }),
        };
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(fakeListing);

        const res = await request(app).patch('/listings/1').send({
            description: 'Updated description',
            city: 'Malmö',
            tags: ['fest'],
            expiryDate: futureDate,
        });

        expect(res.status).toBe(200);
        expect(fakeListing.update).toHaveBeenCalledWith({
            description: 'Updated description',
            city: 'Malmö',
            tags: ['fest'],
            expiryDate: new Date(futureDate),
        });
    });

    it('returns 401 when there is no authenticated user', async () => {
        currentUser.value = undefined;
        const findSpy = vi.spyOn(Listing, 'findByPk');

        const res = await request(app)
            .patch('/listings/1')
            .send({ title: 'New title' });

        expect(res.status).toBe(401);
        expect(res.body).toEqual({ error: 'Unauthorized' });
        expect(findSpy).not.toHaveBeenCalled();
    });

    it('returns 403 when updating another user listing', async () => {
        const update = vi.fn();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            userId: 2,
            status: 'available',
            update,
        } as any);

        const res = await request(app)
            .patch('/listings/1')
            .send({ title: 'New title' });

        expect(res.status).toBe(403);
        expect(res.body).toEqual({ error: 'This is not your listing' });
        expect(update).not.toHaveBeenCalled();
    });

    it('returns 400 when no fields are provided', async () => {
        const findSpy = vi.spyOn(Listing, 'findByPk');

        const res = await request(app).patch('/listings/1').send({});

        expect(res.status).toBe(400);
        expect(findSpy).not.toHaveBeenCalled();
    });

    it('returns 400 when expiryDate is in the past', async () => {
        const findSpy = vi.spyOn(Listing, 'findByPk');

        const res = await request(app)
            .patch('/listings/1')
            .send({ expiryDate: pastDate });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Validation error');
        expect(findSpy).not.toHaveBeenCalled();
    });

    it('returns 404 when listing is missing', async () => {
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(null);

        const res = await request(app)
            .patch('/listings/999')
            .send({ title: 'New title' });

        expect(res.status).toBe(404);
        expect(res.body).toEqual({ error: 'Listing not found' });
    });

    it('returns 404 when listing is removed', async () => {
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            userId: 1,
            status: 'removed',
        } as any);

        const res = await request(app)
            .patch('/listings/1')
            .send({ title: 'New title' });

        expect(res.status).toBe(404);
    });

    it('returns 409 when listing is already collected', async () => {
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            userId: 1,
            status: 'collected',
        } as any);

        const res = await request(app)
            .patch('/listings/1')
            .send({ title: 'New title' });

        expect(res.status).toBe(409);
        expect(res.body).toEqual({
            error: 'Only available listings can be updated',
        });
    });

    it('returns 400 for an invalid id', async () => {
        const findSpy = vi.spyOn(Listing, 'findByPk');

        const res = await request(app)
            .patch('/listings/abc')
            .send({ title: 'New title' });

        expect(res.status).toBe(400);
        expect(findSpy).not.toHaveBeenCalled();
    });
});

describe('DELETE /listings/:id', () => {
    it('soft-deletes the listing by setting status to removed and returns 204', async () => {
        const update = vi.fn().mockResolvedValue(undefined);
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            userId: 1,
            status: 'available',
            expiryDate: new Date(futureDate),
            update,
        } as any);

        const res = await request(app).delete('/listings/1');

        expect(res.status).toBe(204);
        expect(res.body).toEqual({});
        expect(update).toHaveBeenCalledWith({ status: 'removed' });
    });

    it('returns 401 when there is no authenticated user', async () => {
        currentUser.value = undefined;
        const findSpy = vi.spyOn(Listing, 'findByPk');

        const res = await request(app).delete('/listings/1');

        expect(res.status).toBe(401);
        expect(res.body).toEqual({ error: 'Unauthorized' });
        expect(findSpy).not.toHaveBeenCalled();
    });

    it('returns 403 when deleting another user listing', async () => {
        const update = vi.fn();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            userId: 2,
            status: 'available',
            expiryDate: new Date(futureDate),
            update,
        } as any);

        const res = await request(app).delete('/listings/1');

        expect(res.status).toBe(403);
        expect(res.body).toEqual({ error: 'This is not your listing' });
        expect(update).not.toHaveBeenCalled();
    });

    it('returns 404 if listing does not exist', async () => {
        vi.spyOn(Listing, 'findByPk').mockResolvedValue(null);

        const res = await request(app).delete('/listings/999');

        expect(res.status).toBe(404);
        expect(res.body).toEqual({ error: 'Listing not found' });
    });

    it('returns 404 if listing is already removed', async () => {
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            userId: 1,
            status: 'removed',
        } as any);

        const res = await request(app).delete('/listings/1');

        expect(res.status).toBe(404);
    });

    it('returns 400 for an invalid id', async () => {
        const findSpy = vi.spyOn(Listing, 'findByPk');

        const res = await request(app).delete('/listings/-1');

        expect(res.status).toBe(400);
        expect(findSpy).not.toHaveBeenCalled();
    });
});

describe('DELETE then GET /listings/:id', () => {
    it('soft-deleted listing is no longer returned by GET', async () => {
        const update = vi.fn().mockResolvedValue(undefined);
        const findByPk = vi
            .spyOn(Listing, 'findByPk')
            .mockResolvedValueOnce({
                id: 1,
                userId: 1,
                status: 'available',
                expiryDate: new Date(futureDate),
                update,
            } as any)
            .mockResolvedValueOnce({
                id: 1,
                userId: 1,
                status: 'removed',
            } as any);

        const del = await request(app).delete('/listings/1');
        expect(del.status).toBe(204);

        const get = await request(app).get('/listings/1');
        expect(get.status).toBe(404);
        expect(findByPk).toHaveBeenCalledTimes(2);
    });
});

describe('DELETE /listings/:id (rules)', () => {
    it('returns 409 when the listing has expired', async () => {
        const update = vi.fn();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            userId: 1,
            status: 'available',
            expiryDate: new Date(pastDate),
            update,
        } as any);

        const res = await request(app).delete('/listings/1');

        expect(res.status).toBe(409);
        expect(update).not.toHaveBeenCalled();
    });

    it.each(['reserved', 'collected'])(
        'returns 409 when the listing is %s',
        async (status) => {
            const update = vi.fn();
            vi.spyOn(Listing, 'findByPk').mockResolvedValue({
                id: 1,
                userId: 1,
                status,
                expiryDate: new Date(futureDate),
                update,
            } as any);

            const res = await request(app).delete('/listings/1');

            expect(res.status).toBe(409);
            expect(update).not.toHaveBeenCalled();
        },
    );

    it('returns 409 when the listing is not_collected', async () => {
        const update = vi.fn();
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            userId: 1,
            status: 'not_collected',
            expiryDate: new Date(pastDate),
            update,
        } as any);

        const res = await request(app).delete('/listings/1');

        expect(res.status).toBe(409);
        expect(update).not.toHaveBeenCalled();
    });
});

describe('PATCH /listings/:id (only available)', () => {
    it.each(['reserved', 'not_collected'])(
        'returns 409 when the listing is %s',
        async (status) => {
            const update = vi.fn();
            vi.spyOn(Listing, 'findByPk').mockResolvedValue({
                id: 1,
                userId: 1,
                status,
                update,
            } as any);

            const res = await request(app)
                .patch('/listings/1')
                .send({ title: 'New title' });

            expect(res.status).toBe(409);
            expect(update).not.toHaveBeenCalled();
        },
    );
});
