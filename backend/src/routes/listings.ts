import { Router } from 'express';
import { Op } from 'sequelize';
import type { WhereOptions } from 'sequelize';
import { z } from 'zod';
import { requireUser, verifyJwt } from '../middlewares/auth.js';
import { Listing } from '../models/index.js';

export const listingsRouter = Router();

const listQuerySchema = z.object({
    city: z.string().trim().min(1).optional(),
    tag: z.string().trim().min(1).optional(),
    q: z.string().trim().min(1).optional(),
});

const futureDateSchema = z.coerce
    .date()
    .refine((date) => date > new Date(), 'Expiry date must be in the future');


const createListingSchema = z.object({
    title: z.string().trim().min(1).max(255),
    description: z.string().trim().min(1),
    city: z.string().trim().min(1).max(255),
    tags: z.array(z.string().trim().min(1).max(255)).default([]),
    expiryDate: futureDateSchema,
});

const updateListingSchema = z
    .object({
        title: z.string().trim().min(1).max(255).exactOptional(),
        description: z.string().trim().min(1).exactOptional(),
        city: z.string().trim().min(1).max(255).exactOptional(),
        tags: z.array(z.string().trim().min(1).max(255)).exactOptional(),
        expiryDate: futureDateSchema.exactOptional(),
    })
    .refine(
        (data) => Object.keys(data).length > 0,
        'At least one field must be provided',
    );


// % and _ are wildcards in LIKE, so escape them in user input
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

listingsRouter.get('/', async (req, res) => {
    const { city, tag, q } = listQuerySchema.parse(req.query);

    const conditions: WhereOptions[] = [
        { status: 'available' },
        { expiryDate: { [Op.gte]: new Date() } },
    ];

    if (city) {
        conditions.push({ city: { [Op.iLike]: escapeLike(city) } });
    }
    if (tag) {
        conditions.push({ tags: { [Op.contains]: [tag] } });
    }
    if (q) {
        const pattern = `%${escapeLike(q)}%`;
        conditions.push({
            [Op.or]: [
                { title: { [Op.iLike]: pattern } },
                { description: { [Op.iLike]: pattern } },
            ],
        });
    }

    const listings = await Listing.findAll({
        where: { [Op.and]: conditions },
        order: [['createdAt', 'DESC']],
    });
    res.json(listings);
});

const idParamSchema = z.object({
    id: z.coerce.number().int().positive(),
});

listingsRouter.get('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params);

    const listing = await Listing.findByPk(id);
    if (!listing || listing.status === 'removed') {
        res.status(404).json({ error: 'Listing not found' });
        return;
    }
    res.json(listing);
});

listingsRouter.post('/', verifyJwt, requireUser, async (req, res) => {
    const user = req.user;
    if (!user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }

    const data = createListingSchema.parse(req.body);

    const listing = await Listing.create({ ...data, userId: user.id });
    res.status(201).json(listing);
});

listingsRouter.patch('/:id', verifyJwt, requireUser, async (req, res) => {
    const user = req.user;
    if (!user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }

    const { id } = idParamSchema.parse(req.params);
    const data = updateListingSchema.parse(req.body);

    const listing = await Listing.findByPk(id);
    if (!listing || listing.status === 'removed') {
        res.status(404).json({ error: 'Listing not found' });
        return;
    }
    if (listing.userId !== user.id) {
        res.status(403).json({ error: 'This is not your listing' });
        return;
    }
    if (listing.status !== 'available') {
        res.status(409).json({ error: 'Only available listings can be updated' });
        return;
    }

    await listing.update(data);
    res.json(listing);
});

listingsRouter.delete('/:id', verifyJwt, requireUser, async (req, res) => {
    const user = req.user;
    if (!user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }

    const { id } = idParamSchema.parse(req.params);
    const listing = await Listing.findByPk(id);
    if (!listing || listing.status === 'removed') {
        res.status(404).json({ error: 'Listing not found' });
        return;
    }
    if (listing.userId !== user.id) {
        res.status(403).json({ error: 'This is not your listing' });
        return;
    }

    if (listing.expiryDate <= new Date()) {
        res.status(409).json({ error: 'Expired listings cannot be removed' });
        return;
    }
    if (listing.status === 'reserved' || listing.status === 'collected') {
        res.status(409).json({
            error: 'Reserved or collected listings cannot be removed',
        });
        return;
    }

    await listing.update({ status: 'removed' });
    res.status(204).send();
});
