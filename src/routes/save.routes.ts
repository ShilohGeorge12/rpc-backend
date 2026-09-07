import { Router } from 'express';

import { saveController } from '../controllers/save.controller';

const router = Router();

router.post('/save', saveController.save.bind(saveController));
router.get('/saves', saveController.getSaves.bind(saveController));
router.get('/saves/:saveId', saveController.getSave.bind(saveController));
router.put('/saves/:saveId', saveController.updateSave.bind(saveController));
router.delete('/saves/:saveId', saveController.deleteSave.bind(saveController));

export default router;
