import { Router } from 'express';
import { Op } from 'sequelize';
import { Listing } from '../models/index.js';

export const listingsRouter = Router();

listingsRouter.get('/', async (_req, res) => {
    const listings = await Listing.findAll({
        where: {
            status: 'available',
            expiryDate: { [Op.gte]: new Date() },
        },
        order: [['createdAt', 'DESC']],
    });
    res.json(listings);
});
