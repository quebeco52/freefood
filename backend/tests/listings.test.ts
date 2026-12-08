import { ForeignKeyConstraintError } from 'sequelize';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { Listing } from '../src/models/index.js';

const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

afterEach(() => {
    vi.restoreAllMocks();
});

describe('POST /listings', () => {
    it('creates a listing and returns 201', async () => {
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
            userId: 1,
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

    it('returns 400 when expiryDate is in the past', async () => {
        const createSpy = vi.spyOn(Listing, 'create');

        const res = await request(app).post('/listings').send({
            title: 'Old milk',
            description: 'Probably fine',
            city: 'Stockholm',
            expiryDate: pastDate,
            userId: 1,
        });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Validation error');
        expect(createSpy).not.toHaveBeenCalled();
    });

    it('returns 400 when userId does not exist', async () => {
        vi.spyOn(Listing, 'create').mockRejectedValue(
            new ForeignKeyConstraintError({}),
        );

        const res = await request(app).post('/listings').send({
            title: 'Pasta',
            description: 'Freshly cooked',
            city: 'Stockholm',
            expiryDate: futureDate,
            userId: 999,
        });

        expect(res.status).toBe(400);
        expect(res.body).toEqual({
            error: 'Referenced resource does not exist',
        });
    });
});

describe('GET /listings/:id', () => {
    it('returns 404 for a removed listing', async () => {
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            status: 'removed',
        } as any);

        const res = await request(app).get('/listings/1');

        expect(res.status).toBe(404);
    });
});

describe('PATCH /listings/:id', () => {
    it('updates provided fields and returns 200', async () => {
        const fakeListing: any = {
            id: 1,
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

    it('returns 400 when no fields are provided', async () => {
        const findSpy = vi.spyOn(Listing, 'findByPk');

        const res = await request(app).patch('/listings/1').send({});

        expect(res.status).toBe(400);
        expect(findSpy).not.toHaveBeenCalled();
    });

    it('returns 404 when listing is missing or removed', async () => {
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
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
            status: 'collected',
        } as any);

        const res = await request(app)
            .patch('/listings/1')
            .send({ title: 'New title' });

        expect(res.status).toBe(409);
    });
});

describe('DELETE /listings/:id', () => {
    it('soft-deletes the listing by setting status to removed and returns 204', async () => {
        const update = vi.fn().mockResolvedValue(undefined);
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            status: 'available',
            update,
        } as any);

        const res = await request(app).delete('/listings/1');

        expect(res.status).toBe(204);
        expect(update).toHaveBeenCalledWith({ status: 'removed' });
    });

    it('returns 404 if listing does not exist or is already removed', async () => {
        vi.spyOn(Listing, 'findByPk').mockResolvedValue({
            id: 1,
            status: 'removed',
        } as any);

        const res = await request(app).delete('/listings/1');

        expect(res.status).toBe(404);
    });
});
