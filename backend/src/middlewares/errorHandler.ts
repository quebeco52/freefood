import type { ErrorRequestHandler } from 'express';
import {
    ForeignKeyConstraintError,
    UniqueConstraintError,
    ValidationError,
} from 'sequelize';
import { ZodError } from 'zod';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ZodError) {
        res.status(400).json({
            error: 'Validation error',
            issues: err.issues,
        });
        return;
    }

    if (err instanceof UniqueConstraintError) {
        res.status(409).json({ error: 'Resource already exists' });
        return;
    }

    if (err instanceof ForeignKeyConstraintError) {
        res.status(400).json({ error: 'Referenced resource does not exist' });
        return;
    }

    if (err instanceof ValidationError) {
        res.status(400).json({ error: 'Validation error' });
        return;
    }

    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
};
