import { Router } from 'express';

import { saveController } from '../controllers/save.controller';
import { optionalAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createSaveSchema, updateSaveSchema } from '../validation/schemas';

const router = Router();

router.post('/save', optionalAuth, validateBody(createSaveSchema), saveController.save.bind(saveController));
router.get('/saves', optionalAuth, saveController.getSaves.bind(saveController));
router.get('/saves/:saveId', optionalAuth, saveController.getSave.bind(saveController));
router.put('/saves/:saveId', optionalAuth, validateBody(updateSaveSchema), saveController.updateSave.bind(saveController));
router.delete('/saves/:saveId', optionalAuth, saveController.deleteSave.bind(saveController));

export default router;
