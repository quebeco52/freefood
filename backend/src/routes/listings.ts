import { Router } from 'express';
import { Op } from 'sequelize';
import type { WhereOptions } from 'sequelize';
import { z } from 'zod';
import { Listing } from '../models/index.js';

export const listingsRouter = Router();

const listQuerySchema = z.object({
    city: z.string().trim().min(1).optional(),
    tag: z.string().trim().min(1).optional(),
    q: z.string().trim().min(1).optional(),
});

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
    if (!listing) {
        res.status(404).json({ error: 'Listing not found' });
        return;
    }
    res.json(listing);
});
