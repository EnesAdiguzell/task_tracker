import { Router } from 'express';
import { validate } from '../../middleware/validation.middleware.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { TasksController } from './tasks.controller.js';
import { TasksRepository } from './tasks.repository.js';
import { TasksService } from './tasks.service.js';
import { createTaskBodySchema, deleteTaskQuerySchema, kanbanQuerySchema, moveTaskBodySchema, reorderTaskBodySchema, taskIdParamSchema, updateTaskBodySchema, statusParamSchema, bulkReorderBodySchema } from './tasks.validation.js';

export function createTasksRouter(): Router {
  const router = Router();
  const repo = new TasksRepository();
  const service = new TasksService(repo);
  const controller = new TasksController(service);

  router.use(requireAuth);

  router.post('/', validate({ body: createTaskBodySchema }), controller.create);
  router.get('/roots', controller.listRoots);
  router.get('/tree', controller.listTree);
  router.get('/kanban', validate({ query: kanbanQuerySchema }), controller.listKanban);
  router.post('/columns/:status/bulk-reorder', validate({ params: statusParamSchema, body: bulkReorderBodySchema }), controller.bulkReorder);

  router.get('/:id', validate({ params: taskIdParamSchema }), controller.getById);
  router.get('/:id/children', validate({ params: taskIdParamSchema }), controller.listChildren);
  router.get('/:id/subtree', validate({ params: taskIdParamSchema }), controller.listSubtree);
  router.get('/:id/ancestors', validate({ params: taskIdParamSchema }), controller.listAncestors);
  router.patch('/:id', validate({ params: taskIdParamSchema, body: updateTaskBodySchema }), controller.update);
  router.post('/:id/move', validate({ params: taskIdParamSchema, body: moveTaskBodySchema }), controller.move);
  router.post('/:id/reorder', validate({ params: taskIdParamSchema, body: reorderTaskBodySchema }), controller.reorder);
  router.delete('/:id', validate({ params: taskIdParamSchema, query: deleteTaskQuerySchema }), controller.archive);

  return router;
}
