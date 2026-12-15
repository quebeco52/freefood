import { Router } from 'express';
import { Op } from 'sequelize';
import { z } from 'zod';
import { sequelize } from '../config/database.js';
import { requireUser, verifyJwt } from '../middlewares/auth.js';
import { Listing, Reservation } from '../models/index.js';
import type { ListingStatus } from '../models/Listing.js';

export const reservationsRouter = Router();

const CANCEL_LIMIT_MS = 24 * 60 * 60 * 1000;
const BLOCK_MS = 7 * 24 * 60 * 60 * 1000;
const NOT_COLLECTED_WINDOW_MS = 24 * 60 * 60 * 1000;
const COLLECTED_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

type Outcome = { status: number; body?: unknown };

const idParamSchema = z.object({
    id: z.coerce.number().int().positive(),
});

reservationsRouter.post(
    '/:id/reservation',
    verifyJwt,
    requireUser,
    async (req, res) => {
        const user = req.user;
        if (!user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }
        const { id } = idParamSchema.parse(req.params);

        const outcome = await sequelize.transaction(
            async (t): Promise<Outcome> => {
                const listing = await Listing.findByPk(id, {
                    transaction: t,
                    lock: t.LOCK.UPDATE,
                });
                if (!listing || listing.status === 'removed') {
                    return { status: 404, body: { error: 'Listing not found' } };
                }
                if (listing.userId === user.id) {
                    return {
                        status: 403,
                        body: { error: 'You cannot reserve your own listing' },
                    };
                }
                if (listing.status !== 'available') {
                    return {
                        status: 409,
                        body: { error: 'Listing is not available' },
                    };
                }
                if (listing.expiryDate <= new Date()) {
                    return { status: 409, body: { error: 'Listing has expired' } };
                }

                const missed = await Reservation.findOne({
                    where: { userId: user.id },
                    include: [
                        {
                            model: Listing,
                            as: 'listing',
                            required: true,
                            where: {
                                status: 'not_collected',
                                expiryDate: { [Op.gt]: new Date(Date.now() - BLOCK_MS) },
                            },
                        },
                    ],
                    transaction: t,
                });
                if (missed) {
                    return {
                        status: 403,
                        body: { error: 'You cannot reserve for 7 days after a missed pickup' },
                    };
                }

                const reservation = await Reservation.create(
                    { listingId: listing.id, userId: user.id },
                    { transaction: t },
                );
                await listing.update({ status: 'reserved' }, { transaction: t });
                return { status: 201, body: reservation };
            },
        );

        res.status(outcome.status).json(outcome.body);
    },
);

reservationsRouter.delete(
    '/:id/reservation',
    verifyJwt,
    requireUser,
    async (req, res) => {
        const user = req.user;
        if (!user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }
        const { id } = idParamSchema.parse(req.params);

        const outcome = await sequelize.transaction(
            async (t): Promise<Outcome> => {
                const listing = await Listing.findByPk(id, {
                    transaction: t,
                    lock: t.LOCK.UPDATE,
                });
                if (!listing || listing.status === 'removed') {
                    return { status: 404, body: { error: 'Listing not found' } };
                }

                const reservation = await Reservation.findOne({
                    where: { listingId: listing.id },
                    transaction: t,
                });
                if (!reservation) {
                    return {
                        status: 404,
                        body: { error: 'Reservation not found' },
                    };
                }
                if (reservation.userId !== user.id) {
                    return {
                        status: 403,
                        body: { error: 'This is not your reservation' },
                    };
                }
                if (listing.status === 'collected') {
                    return {
                        status: 409,
                        body: { error: 'Collected listings cannot be cancelled' },
                    };
                }
                if (listing.expiryDate.getTime() - Date.now() < CANCEL_LIMIT_MS) {
                    return {
                        status: 409,
                        body: {
                            error: 'Too late to cancel: less than 24 hours left',
                        },
                    };
                }

                await reservation.destroy({ transaction: t });
                await listing.update({ status: 'available' }, { transaction: t });
                return { status: 204 };
            },
        );

        if (outcome.status === 204) {
            res.status(204).send();
            return;
        }
        res.status(outcome.status).json(outcome.body);
    },
);

function markOwnListing(
    path: string,
    allowedFrom: ListingStatus[],
    mustBeExpired: boolean,
    maxAfterExpiryMs: number,
    newStatus: 'collected' | 'not_collected',
) {
    reservationsRouter.post(
        path,
        verifyJwt,
        requireUser,
        async (req, res) => {
            const user = req.user;
            if (!user) {
                res.status(401).json({ error: 'Unauthorized' });
                return;
            }
            const { id } = idParamSchema.parse(req.params);

            const outcome = await sequelize.transaction(
                async (t): Promise<Outcome> => {
                    const listing = await Listing.findByPk(id, {
                        transaction: t,
                        lock: t.LOCK.UPDATE,
                    });
                    if (!listing || listing.status === 'removed') {
                        return { status: 404, body: { error: 'Listing not found' } };
                    }
                    if (listing.userId !== user.id) {
                        return {
                            status: 403,
                            body: { error: 'This is not your listing' },
                        };
                    }
                    if (!allowedFrom.includes(listing.status)) {
                        return {
                            status: 409,
                            body: { error: 'Listing cannot be marked from its current status' },
                        };
                    }
                    if (mustBeExpired && listing.expiryDate > new Date()) {
                        return {
                            status: 409,
                            body: { error: 'Listing has not expired yet' },
                        };
                    }
                    if (Date.now() > listing.expiryDate.getTime() + maxAfterExpiryMs) {
                        return {
                            status: 409,
                            body: { error: 'Too late to mark this listing' },
                        };
                    }
                    await listing.update({ status: newStatus }, { transaction: t });
                    return { status: 200, body: listing };
                },
            );

            res.status(outcome.status).json(outcome.body);
        },
    );
}

markOwnListing('/:id/collected', ['reserved', 'not_collected'], false, COLLECTED_WINDOW_MS, 'collected');
markOwnListing('/:id/not-collected', ['reserved'], true, NOT_COLLECTED_WINDOW_MS, 'not_collected');
